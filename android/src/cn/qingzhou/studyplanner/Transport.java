package cn.qingzhou.studyplanner;

import android.webkit.CookieManager;
import org.json.*;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

/**
 * Only the app's own signed-in WebView profile is used. Cookies never enter the
 * offline page, data records, exports, logs or a third-party origin.
 */
final class Transport {
    static final String BASE=CloudOrigin.BASE;
    static final String ACCOUNT="/api/app-session";
    static final String LOGIN=BASE+ACCOUNT+"?view=1";
    static class Auth extends IOException{}
    static class WrongOwner extends IOException{}
    private final CookieManager cookies;
    private final String ua;
    private final long stopAt=android.os.SystemClock.elapsedRealtime()+95000;
    private volatile HttpURLConnection open;
    private volatile boolean cancelled=false;
    Transport(CookieManager cm,String agent){cookies=cm;ua=agent;}
    void cancel(){
        cancelled=true;
        HttpURLConnection c=open;
        if(c!=null)new Thread(c::disconnect,"qz-stop").start();
    }
    static void revoke(String cookie){
        HttpURLConnection conn=null;
        try{
            conn=(HttpURLConnection)new URL(BASE+"/revoke").openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(5000);conn.setReadTimeout(5000);
            conn.setRequestMethod("POST");
            conn.setRequestProperty("Cookie",cookie);
            conn.setRequestProperty("Origin",BASE);
            conn.setRequestProperty("X-QZ-Client","android");
            conn.setDoOutput(true);conn.setFixedLengthStreamingMode(0);
            conn.getOutputStream().close();conn.getResponseCode();
        }catch(IOException ignored){}finally{if(conn!=null)conn.disconnect();}
    }
    private JSONObject send(String route,String scope,JSONArray entries) throws Exception{
        if(cancelled||android.os.SystemClock.elapsedRealtime()>stopAt)throw new IOException("later");
        URL url=new URL(BASE+route);
        if(!CloudOrigin.LOCAL_TEST&&!"https".equals(url.getProtocol()))throw new IOException("https only");
        String address=url.toExternalForm();
        String jar=cookies.getCookie(address);
        if(jar==null||jar.isEmpty())throw new Auth();
        HttpURLConnection c=(HttpURLConnection)url.openConnection();
        try{
            open=c;
            if(cancelled)throw new IOException("stopped");
            c.setConnectTimeout(10000);c.setReadTimeout(15500);
            c.setUseCaches(false);c.setInstanceFollowRedirects(false);
            c.setRequestProperty("Cookie",jar);
            c.setRequestProperty("User-Agent",ua);
            c.setRequestProperty("Accept","application/json");
            c.setRequestProperty("Cache-Control","no-store");
            if(scope!=null)c.setRequestProperty("X-Plan-Owner",scope);
            if(entries.length()>0){
                if(scope==null||cancelled)throw new IOException("no session");
                byte[] bytes=new JSONObject().put("entries",entries).toString().getBytes(StandardCharsets.UTF_8);
                c.setRequestMethod("POST");c.setDoOutput(true);c.setFixedLengthStreamingMode(bytes.length);
                c.setRequestProperty("Content-Type","application/json; charset=utf-8");
                try(OutputStream out=c.getOutputStream()){out.write(bytes);}
            }
            int status=c.getResponseCode();
            if(status==401||status==403||(status>=300&&status<400))throw new Auth();
            if(status!=200)throw new IOException("request failed");
            if(c.getContentType()==null||!c.getContentType().startsWith("application/json"))throw new Auth();
            for(Map.Entry<String,List<String>> h:c.getHeaderFields().entrySet())
                if("Set-Cookie".equalsIgnoreCase(h.getKey())&&h.getValue()!=null)
                    for(String cookie:h.getValue())cookies.setCookie(address,cookie);
            try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
                int n;byte[] b=new byte[16384];
                while((n=in.read(b))!=-1){
                    if(out.size()+n>3200000||cancelled)throw new IOException("response");
                    out.write(b,0,n);
                }
                return new JSONObject(out.toString("UTF-8"));
            }
        }finally{open=null;c.disconnect();}
    }
    private boolean page(Ledger state,String scope,JSONArray edits) throws Exception{
        return state.receive(send("/api/progress?since="+state.cursor,scope,edits),edits);
    }
    Ledger inspectRestore() throws Exception{
        Ledger remote=new Ledger("");
        remote.owner=send(ACCOUNT,null,new JSONArray()).getString("scope");
        if(!remote.owner.matches("[0-9a-f]{32}"))throw new Auth();
        while(page(remote,remote.owner,new JSONArray())){}
        remote.endpoint=BASE;remote.initialized=true;
        return remote;
    }
    Ledger exchange(String original,Notebook files) throws Exception{
        Ledger next=new Ledger(original);
        // Check owner before sending even the first pending edit. The server repeats this
        // check on each batch, so a session change mid-flight cannot redirect an upload.
        String scope=send(ACCOUNT,null,new JSONArray()).getString("scope");
        if(!scope.matches("[0-9a-f]{32}"))throw new Auth();
        if(!next.owner.isEmpty()&&!next.owner.equals(scope))throw new WrongOwner();
        if(next.requiresMapping())throw new WrongOwner();
        next.owner=scope;next.endpoint=BASE;
        if(!next.initialized){
            Ledger remote=new Ledger("");
            while(page(remote,scope,new JSONArray())){}
            if(cancelled)throw new IOException("stopped");
            next.firstMerge(remote,files);
        }
        boolean more=true;
        while(more||next.pending()>0)more=page(next,scope,next.pendingBatch());
        next.last=System.currentTimeMillis();
        cookies.flush();
        return next;
    }
}
