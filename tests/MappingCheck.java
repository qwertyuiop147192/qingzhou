package cn.qingzhou.studyplanner;
import org.json.*;
final class MappingCheck {
    public static void main(String[] args) throws Exception {
        String a="aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",b="bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
        String key="memo:adaptive:mode";
        Ledger old=new Ledger("");
        old.owner=a;old.initialized=true;old.cursor=900;
        old.items.put(key,Ledger.entry("1700000000001_legacy","base",true));
        old.items.put("memo:deleted",Ledger.entry("1700000000002_legacy",JSONObject.NULL,true));
        old.items.put("mark:1",Ledger.entry("1700000000003_legacy",new JSONObject("{\"x\":4,\"y\":[1,2]}"),false));
        JSONObject raw=new JSONObject(old.json());raw.remove("endpoint");
        old=new Ledger(raw.toString());
        String original=old.json();
        assert old.requiresMapping();
        Ledger remote=new Ledger("");
        remote.owner=b;remote.endpoint=CloudOrigin.BASE;remote.cursor=4;remote.initialized=true;
        assert old.verifyRestored(remote)==-1;
        try{old.mappedCopy(remote);throw new AssertionError();}catch(java.io.IOException expected){}
        remote.items.put(key,Ledger.entry("1700000000001_server","wrong",false));
        remote.items.put("mark:1",Ledger.entry("1700000000004_server",new JSONObject("{\"y\":[1,2],\"x\":4.0}"),false));
        assert old.verifyRestored(remote)==-1;
        remote.items.getJSONObject(key).put("value","base");
        assert old.verifyRestored(remote)==2;
        remote.items.put("memo:extra",Ledger.entry("1700000000005_server","extra",false));
        assert old.verifyRestored(remote)==-1;
        remote.items.remove("memo:extra");
        Ledger after=new Ledger(old.mappedCopy(remote).json());
        assert !after.requiresMapping()&&after.pending()==0&&after.owner.equals(b)&&after.cursor==4;
        assert !Ledger.live(after.items.getJSONObject("memo:deleted"));
        assert after.items.getJSONObject(key).getString("value").equals("base");
        assert original.equals(old.json())&&new Ledger(original).requiresMapping();
        after.endpoint="https://different.invalid";assert after.requiresMapping();
        assert !new Ledger("").requiresMapping();
        System.out.println("PASS legacy gate, empty/mismatch/extra, exact adoption, tombstone, origin and original preservation");
    }
}
