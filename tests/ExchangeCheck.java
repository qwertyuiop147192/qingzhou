package cn.qingzhou.studyplanner;
import org.json.*;
import java.nio.charset.StandardCharsets;

class CloudOrigin {
    static final String BASE="http://127.0.0.1:17852";
    static final boolean LOCAL_TEST=true;
}
class Notebook {
    JSONObject local, remote;
    void snapshot(boolean isLocal,String raw) {
        JSONObject data=new JSONObject(raw).getJSONObject("data");
        if(isLocal)local=data;
        else remote=data;
    }
}
public class ExchangeCheck {
    public static void main(String[] args) throws Exception {
        JSONObject input=new JSONObject(new String(System.in.readAllBytes(),StandardCharsets.UTF_8));
        Ledger state=new Ledger(input.optString("state",""));
        if(input.has("mirror"))state.acceptDevice(input.getString("mirror"));
        String saved=state.json();
        Notebook files=new Notebook();
        Transport client=new Transport(new android.webkit.CookieManager(input.getString("cookie")),"QZ-Test");
        try {
            Ledger next=client.exchange(saved,files);
            if(input.optBoolean("wrong"))throw new AssertionError("owner mismatch accepted");
            if(next.pending()!=0)throw new AssertionError("unacknowledged edits");
            if(!state.initialized&&(files.local==null||files.remote==null||files.remote.length()!=161))
                throw new AssertionError("missing initial snapshot or second page");
            if(input.has("during")){
                Ledger edited=new Ledger(saved);
                edited.acceptDevice(input.getString("during"));
                next.includeEdits(edited,state);
                if(next.pending()!=1)throw new AssertionError("lost edit while syncing");
            }
            System.out.print(next.json());
        } catch(Transport.WrongOwner e){
            if(!input.optBoolean("wrong"))throw e;
            System.out.print("{}");
        }
    }
}
