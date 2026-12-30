package cn.qingzhou.studyplanner;

import org.json.*;
import java.io.IOException;
import java.time.Instant;
import java.util.Iterator;
import java.util.UUID;
import java.util.regex.Pattern;

/** Durable per-key replica. A round operates on a private copy while UI edits remain writable. */
final class Ledger {
    static final Pattern KEY=Pattern.compile("(opt|done|task|skip|mood|goal|hit|book|note|mark|link|extra|review|memo|fit):[A-Za-z0-9:_-]{1,95}");
    static final Pattern STAMP=Pattern.compile("[0-9]{13}_[a-z0-9]{6,20}");
    private static final String SUFFIX="_"+UUID.randomUUID().toString().replace("-","").substring(0,12);
    JSONObject items;
    long cursor=0, last=0;
    String owner="",endpoint="";
    boolean initialized=false;
    Ledger(String raw) throws Exception {
        if(raw==null || raw.isEmpty()){items=new JSONObject();return;}
        JSONObject root=new JSONObject(raw);
        items=root.getJSONObject("items");
        owner=root.optString("owner","");endpoint=root.optString("endpoint","");
        initialized=!owner.isEmpty()&&root.optBoolean("initialized",false);
        if(!owner.isEmpty()&&!owner.matches("[0-9a-f]{32}"))throw new IOException("owner");
        if(initialized){cursor=root.optLong("cursor",0);last=root.optLong("last",0);}
        for(Iterator<String> it=items.keys();it.hasNext();){
            String k=it.next();
            JSONObject e=items.getJSONObject(k);
            verify(k,e);
            if(!initialized)e.put("unsent",true); // v1.0.1 had no network or upload queue
        }
    }
    String json() throws JSONException {
        return new JSONObject().put("items",items).put("cursor",cursor).put("owner",owner).put("endpoint",endpoint)
            .put("initialized",initialized).put("last",last).toString();
    }
    private static void verify(String k,JSONObject e) throws Exception {
        if(!KEY.matcher(k).matches()||!STAMP.matcher(e.getString("stamp")).matches()||!e.has("value"))
            throw new IOException("bad row");
    }
    // The page may replay an old snapshot when its WebView was paused. Never let it
    // replace native cursor, identity, upload flags or a newer row.
    boolean acceptDevice(String raw) throws Exception {
        JSONObject map=new JSONObject(raw).getJSONObject("items");
        boolean changed=false;
        for(Iterator<String> it=map.keys();it.hasNext();){
            String k=it.next();
            JSONObject e=map.getJSONObject(k);verify(k,e);
            JSONObject here=items.optJSONObject(k);
            if(here==null||stamp(e).compareTo(stamp(here))>0){
                items.put(k,entry(stamp(e),e.get("value"),true));changed=true;
            }
        }
        return changed;
    }
    static JSONObject entry(String s,Object value,boolean unsent) throws JSONException{
        return new JSONObject().put("stamp",s).put("value",value).put("unsent",unsent);
    }
    static String stamp(JSONObject e){return e==null?"":e.optString("stamp","");}
    static boolean live(JSONObject row){return row!=null&&!row.isNull("value");}
    int pending(){
        int n=0;for(Iterator<String> it=items.keys();it.hasNext();)if(items.optJSONObject(it.next()).optBoolean("unsent",false))n++;
        return n;
    }
    JSONArray pendingBatch() throws Exception{
        JSONArray out=new JSONArray();
        for(Iterator<String> it=items.keys();it.hasNext()&&out.length()<40;){
            String k=it.next();JSONObject e=items.getJSONObject(k);
            if(e.optBoolean("unsent",false))out.put(new JSONObject().put("key",k).put("stamp",stamp(e)).put("value",e.get("value")));
        }
        return out;
    }
    private static int importance(String k,JSONObject e){
        if(!live(e))return 0;
        if(k.startsWith("fit:"))return "done".equals(e.optString("value"))?3:2;
        if(k.startsWith("hit:")||k.startsWith("book:")||k.startsWith("review:"))
            return e.optBoolean("value")?3:1;
        return 1;
    }
    private static String later(JSONObject a,JSONObject b){
        long time=Math.max(System.currentTimeMillis(),Math.max(Long.parseLong(stamp(a).substring(0,13)),Long.parseLong(stamp(b).substring(0,13)))+1);
        return Long.toString(time)+SUFFIX;
    }
    private static String snapshot(JSONObject entries) throws Exception{
        JSONObject data=new JSONObject();
        for(Iterator<String> it=entries.keys();it.hasNext();){
            String k=it.next();JSONObject e=entries.getJSONObject(k);
            if(live(e))data.put(k,e.get("value"));
        }
        return new JSONObject().put("format","qingzhou.study/1").put("savedAt",Instant.now().toString()).put("data",data).toString();
    }
    void firstMerge(Ledger cloud,Notebook files) throws Exception{
        // Both sides are captured before any write. A failed first attempt never overwrites these files.
        files.snapshot(true,snapshot(items));
        files.snapshot(false,snapshot(cloud.items));
        for(Iterator<String> it=cloud.items.keys();it.hasNext();){
            String k=it.next();
            JSONObject local=items.optJSONObject(k),server=cloud.items.getJSONObject(k);
            if(local==null){items.put(k,server);continue;}
            int c=stamp(server).compareTo(stamp(local));
            int delta=importance(k,server)-importance(k,local);
            if(c==0){items.put(k,server);continue;}
            if(delta!=0){
                boolean useCloud=delta>0;
                JSONObject chosen=useCloud?server:local;
                if((useCloud&&c<0)||(!useCloud&&c>0))items.put(k,entry(later(server,local),chosen.get("value"),true));
                else items.put(k,chosen);
            }else if(c>0)items.put(k,server);
        }
        // A pre-link local deletion for an absent key should not delete anything in the cloud.
        for(Iterator<String> it=items.keys();it.hasNext();){
            String k=it.next();
            if(!cloud.items.has(k)&&!live(items.getJSONObject(k)))items.getJSONObject(k).put("unsent",false);
        }
        cursor=cloud.cursor;initialized=true;
    }
    boolean receive(JSONObject reply,JSONArray sent) throws Exception{
        long next=reply.getLong("cursor");boolean more=reply.getBoolean("more");
        if(next<cursor||(more&&next==cursor))throw new IOException("remote cursor");
        JSONArray rows=reply.getJSONArray("rows");
        for(int i=0;i<rows.length();i++){
            JSONObject e=rows.getJSONObject(i);
            String k=e.getString("key");verify(k,e);
            JSONObject known=items.optJSONObject(k);
            if(stamp(e).compareTo(stamp(known))>=0)items.put(k,entry(stamp(e),e.get("value"),false));
        }
        for(int i=0;i<sent.length();i++){
            JSONObject prev=sent.getJSONObject(i);
            JSONObject curr=items.getJSONObject(prev.getString("key"));
            if(curr.optBoolean("unsent",false)&&stamp(curr).equals(stamp(prev)))throw new IOException("missing ack");
        }
        cursor=next;return more;
    }
    boolean requiresMapping(){
        return !owner.isEmpty() && !CloudOrigin.BASE.equals(endpoint);
    }
    private static boolean equalValue(Object a,Object b) throws Exception{
        if(a instanceof JSONObject && b instanceof JSONObject){
            JSONObject x=(JSONObject)a,y=(JSONObject)b;
            if(x.length()!=y.length())return false;
            for(Iterator<String> it=x.keys();it.hasNext();){
                String k=it.next();
                if(!y.has(k)||!equalValue(x.get(k),y.get(k)))return false;
            }
            return true;
        }
        if(a instanceof JSONArray && b instanceof JSONArray){
            JSONArray x=(JSONArray)a,y=(JSONArray)b;
            if(x.length()!=y.length())return false;
            for(int i=0;i<x.length();i++)if(!equalValue(x.get(i),y.get(i)))return false;
            return true;
        }
        if(a instanceof Number && b instanceof Number)
            return new java.math.BigDecimal(a.toString()).compareTo(new java.math.BigDecimal(b.toString()))==0;
        return a.equals(b);
    }
    // Only adopt an independently restored account after validation. No upload or first-merge heuristic here.
    int verifyRestored(Ledger remote) throws Exception{
        if(!requiresMapping()||remote.owner.isEmpty()||remote.requiresMapping()||!remote.initialized)
            throw new IOException("invalid mapping");
        int count=0;
        for(Iterator<String> it=items.keys();it.hasNext();){
            String key=it.next(); JSONObject local=items.getJSONObject(key), other=remote.items.optJSONObject(key);
            if(!live(local))continue;
            if(!live(other)||!equalValue(local.get("value"),other.get("value")))return -1;
            count++;
        }
        for(Iterator<String> it=remote.items.keys();it.hasNext();){
            String key=it.next();
            if(live(remote.items.getJSONObject(key))&&!live(items.optJSONObject(key)))return -1;
        }
        return count;
    }
    Ledger mappedCopy(Ledger remote) throws Exception{
        if(verifyRestored(remote)<0)throw new IOException("changed records");
        Ledger out=new Ledger(json());
        out.owner=remote.owner;out.endpoint=remote.endpoint;out.cursor=remote.cursor;
        out.initialized=true;out.last=System.currentTimeMillis();
        for(Iterator<String> it=out.items.keys();it.hasNext();)out.items.getJSONObject(it.next()).put("unsent",false);
        for(Iterator<String> it=remote.items.keys();it.hasNext();){
            String k=it.next();JSONObject e=remote.items.getJSONObject(k);
            if(stamp(e).compareTo(stamp(out.items.optJSONObject(k)))>0)out.items.put(k,e);
        }
        return out;
    }
    void includeEdits(Ledger current,Ledger before) throws Exception{
        for(Iterator<String> it=current.items.keys();it.hasNext();){
            String k=it.next();JSONObject changed=current.items.getJSONObject(k);
            if(stamp(changed).equals(stamp(before.items.optJSONObject(k))))continue;
            JSONObject incoming=items.optJSONObject(k);
            if(incoming==null||stamp(changed).compareTo(stamp(incoming))>0)items.put(k,changed);
            else if(!before.initialized)items.put(k,entry(later(changed,incoming),changed.get("value"),true));
        }
    }
}
