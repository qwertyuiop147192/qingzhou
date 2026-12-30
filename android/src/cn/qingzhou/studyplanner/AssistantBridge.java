package cn.qingzhou.studyplanner;

import android.app.*;
import android.content.Intent;
import android.provider.Settings;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.*;

final class AssistantBridge {
    interface Sink {void accept(String action,String value);}
    private static final int POST=2703;
    private final Activity a;
    private final Sink sink;
    private static final ExecutorService net=Executors.newSingleThreadExecutor();
    private static final AtomicBoolean asking=new AtomicBoolean();
    private JSONObject waitingPermission;
    private String track="cpu";
    AssistantBridge(Activity owner,Sink sink){a=owner;this.sink=sink;}
    private void send(String kind,String data){a.runOnUiThread(()->{
        if(!a.isDestroyed()&&!a.isFinishing())sink.accept(kind,data);
    });}
    private void error(String s){send("assistError",s);}
    private void status(String text){
        try{
            send("assistState",new JSONObject().put("model",ModelClient.state(a)).put("reminders",Reminders.state(a))
                .put("feed",MaterialsJob.state(a,track)).put("note",text).toString());
        }catch(Exception e){error("读取本机配置失败，请关闭助理后重试。");}
    }
    void resume(){
        try{if(waitingPermission==null){Reminders.ensure(a);status("");}}catch(Exception e){error("提醒暂时无法调度，请检查设备的通知权限。");}
    }
    void permission(int code){
        if(code!=POST||waitingPermission==null)return;
        JSONObject proposed=waitingPermission;waitingPermission=null;
        if(Reminders.allowed(a))saveReminder(proposed);
        else{status("");error("通知权限未开启，提醒没有启用。可在系统设置中允许轻舟通知。");}
    }
    private void saveReminder(JSONObject proposed){
        try{Reminders.save(a,proposed);status(proposed.optBoolean("enabled")?"已保存本机提醒":"已关闭学习提醒");}
        catch(Exception e){error("没有保存提醒。请检查时间、免打扰时段和通知权限。");}
    }
    void handle(String input){
        try{
            if(input.length()>15000)throw new IllegalArgumentException();
            JSONObject req=new JSONObject(input);
            String target=req.optString("track",track);
            Admissions.forTrack(target);track=target;
            switch(req.getString("op")){
                case "status":status("");break;
                case "lookup":{
                    final String provider=req.getString("provider"),term=req.getString("term"),id=req.getString("id");
                    net.execute(()->{
                        try{send("lookupResult",new JSONObject().put("id",id).put("items",Lookup.search(provider,term)).toString());}
                        catch(Exception ex){send("lookupResult","{}");}
                    });
                    break;
                }
                case "configure":
                    ModelClient.dialog(a,req,()->status("已保存本机模型"));break;
                case "forget":ModelClient.clear(a);status("已移除模型配置与本机密钥");break;
                case "models": case "ask":{
                    if(!asking.compareAndSet(false,true)){error("上个模型请求还在处理。");break;}
                    String token=req.optString("token");
                    net.execute(()->{
                        try{
                            String response=ModelClient.request(a,req);
                            if("models".equals(req.optString("op")))send("modelList",response);else send("assistResponse",new JSONObject().put("token",token).put("body",response).toString());
                        }catch(ModelClient.Rejected e){
                            error(e.getMessage());
                        }catch(java.net.SocketTimeoutException ex){error("连接超时，服务可能已处理请求，请勿连续重发。");}
                        catch(java.net.UnknownHostException ex){error("无法解析域名，请检查网络和服务地址。");}
                        catch(Exception ex){error("连接中断或响应格式错误，请检查网络及服务兼容性。");}
                        finally{asking.set(false);}
                    });
                    break;
                }
                case "remind":{
                    JSONObject cfg=req.getJSONObject("config");
                    if(cfg.getBoolean("enabled")&&!Reminders.runtime(a)){
                        waitingPermission=cfg;a.requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},POST);
                    }else saveReminder(cfg);
                    break;
                }
                case "permissions":
                    a.startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,a.getPackageName()));break;
                case "subscribe":
                    int h=req.getInt("hours");MaterialsJob.configure(a,track,h);
                    status(h>0?"已开启定期检查":"已关闭定期检查");break;
                case "refresh":
                    MaterialsJob.refresh(a,track,true,()->a.runOnUiThread(()->status("已检查资料来源")));status("");break;
                default:throw new IllegalArgumentException();
            }
        }catch(Exception e){error("请检查模型名、HTTPS 地址或本机设置。未执行请求。");}
    }
}
