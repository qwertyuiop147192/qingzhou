package cn.qingzhou.studyplanner;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.Handler;
import android.os.Looper;
import android.webkit.CookieManager;
import android.webkit.WebSettings;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;

/**
 * One writer protects the atomic file. HTTP runs on another executor, so a
 * slow connection cannot hold edits in RAM while the app is backgrounded.
 * All mutable sync state except "screen" is confined to writer.
 */
final class CloudSync {
    interface Screen{void deliver(String kind,String payload);}
    interface Completion{void finish(boolean retry);}
    private static CloudSync singleton;
    static synchronized CloudSync get(Context c){
        if(singleton==null)singleton=new CloudSync(c.getApplicationContext());
        return singleton;
    }
    private final Context context;
    private final Handler main=new Handler(Looper.getMainLooper());
    private final ExecutorService writer=Executors.newSingleThreadExecutor();
    private final ExecutorService network=Executors.newSingleThreadExecutor();
    private final ArrayList<Completion> waiters=new ArrayList<>();
    private final SharedPreferences prefs;
    private final Notebook files;
    private final CookieManager jar;
    private final String agent;
    private final ConnectivityManager cm;
    private volatile Screen screen;
    private Ledger state;
    private Transport current;
    private boolean enabled,needsLogin,visible,blocked=false;
    private String mode="local", hint="";
    private int attempts=0;
    private final Runnable trigger=()->request(false);
    private final Runnable ticker=new Runnable(){
        public void run(){
            if(screen!=null){
                request(false);
                main.postDelayed(this,CloudOrigin.LOCAL_TEST?10000:35000);
            }
        }
    };
    private CloudSync(Context c){
        context=c;
        files=new Notebook(c.getNoBackupFilesDir(),c.getContentResolver());
        prefs=c.getSharedPreferences("qingzhou-private-1",Context.MODE_PRIVATE);
        enabled=prefs.getBoolean("enabled",false);
        needsLogin=prefs.getBoolean("reauth",false);
        jar=CookieManager.getInstance();
        agent=WebSettings.getDefaultUserAgent(c);
        cm=c.getSystemService(ConnectivityManager.class);
        writer.execute(()->{
            try{
                state=new Ledger(files.load());
                if(state.requiresMapping()){
                    enabled=false;needsLogin=true;mode="local";
                    hint="旧版绑定已暂停。请先导出备份并在空白独立账号恢复，再登录核对。";
                    describe();return;
                }
                mode=!enabled?(state.owner.isEmpty()?"local":"paused"):(needsLogin?"signin":"pending");
            }catch(Exception e){blocked=true;mode="storage";hint="原始记录已保留，请先导出备份。";}
        });
        try{cm.registerDefaultNetworkCallback(new ConnectivityManager.NetworkCallback(){
            public void onAvailable(Network n){wake();}
            public void onLost(Network n){wake();}
            public void onCapabilitiesChanged(Network n,NetworkCapabilities cap){
                if(cap.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED))wake();
            }
            private void wake(){writer.execute(()->{
                if(enabled&&!needsLogin&&state!=null&&(visible||state.pending()>0||!state.initialized))schedule(550);
            });}
        });}catch(RuntimeException ignored){}
    }
    void attach(Screen s){
        screen=s;
        focus(true);
        writer.execute(()->{replica();describe();});
    }
    void detach(Screen s){
        if(screen==s){screen=null;focus(false);}
    }
    void focus(boolean active){
        main.removeCallbacks(ticker);
        if(active)main.postDelayed(ticker,CloudOrigin.LOCAL_TEST?10000:35000);
        writer.execute(()->{
            visible=active;
            if(state==null)return;
            if(active){
                if(enabled&&!needsLogin)schedule(500);
                replica();describe();
            }else if(enabled&&!needsLogin&&state.pending()>0){
                SyncJob.ensure(context);begin();
            }
        });
    }
    void job(Completion c){
        writer.execute(()->{waiters.add(c);begin();});
    }
    private void complete(boolean retry){
        if(waiters.isEmpty()){
            if(!retry&&(!enabled||needsLogin||state==null||state.pending()==0))SyncJob.clear(context);
            return;
        }
        ArrayList<Completion> done=new ArrayList<>(waiters);
        waiters.clear();
        main.post(()->{for(Completion c:done)c.finish(retry);});
    }
    private void schedule(long ms){
        main.removeCallbacks(trigger);
        main.postDelayed(trigger,ms);
    }
    private void post(String kind,String body){
        Screen owner=screen;
        if(owner!=null)main.post(()->{if(screen==owner)owner.deliver(kind,body);});
    }
    private void replica(){
        try{if(state!=null)post("replica",state.json());}catch(Exception e){warn();}
    }
    private void describe(){
        try{
            JSONObject message=new JSONObject().put("mode",mode).put("hint",hint)
                .put("enabled",enabled).put("bound",state!=null&&!state.owner.isEmpty())
                .put("pending",state==null?0:state.pending()).put("lastSync",state==null?0:state.last)
                .put("beforeLocal",files.hasSnapshot(true)).put("beforeCloud",files.hasSnapshot(false));
            post("cloud",message.toString());
        }catch(Exception ignored){}
    }
    private void warn(){
        mode="storage";hint="设备写入失败，请导出备份并检查可用空间。";describe();
    }
    void edits(String raw){
        writer.execute(()->{
            if(blocked||state==null){describe();return;}
            try{
                if(!state.acceptDevice(raw))return;
                files.mirror(state.json());
                if(enabled&&!needsLogin){
                    mode=online()?"pending":"offline";
                    SyncJob.ensure(context);
                    schedule(visible?480:50);
                }
                describe();
            }catch(Exception ex){warn();}
        });
    }
    private boolean online(){
        try{
            Network n=cm.getActiveNetwork();
            NetworkCapabilities cap=n==null?null:cm.getNetworkCapabilities(n);
            return cap!=null&&cap.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
        }catch(RuntimeException ignored){return true;}
    }
    void afterLogin(android.app.Activity activity){
        writer.execute(()->{
            if(blocked||state==null)return;
            if(!state.requiresMapping()){link();return;}
            final String original;
            try{original=state.json();}catch(Exception e){warn();return;}
            hint="正在核对独立账号，本机记录不会上传。";describe();
            network.execute(()->{
                try{
                    Ledger old=new Ledger(original);
                    Ledger remote=new Transport(jar,agent).inspectRestore();
                    int n=old.verifyRestored(remote);
                    String question=n<0?"两端记录不一致，绑定已取消。请先导出本机备份，在空白的独立账号中恢复，并核对导出结果。":
                        "两端 "+n+" 条有效记录逐项一致。确认后仅切换绑定，后续修改将自动同步。旧云端不变，本机保留切换前副本。";
                    writer.execute(()->{hint=n<0?"两端记录不同，未切换账号。":"未确认前保留原记录。";describe();});
                    main.post(()->{
                        if(activity.isDestroyed()||activity.isFinishing())return;
                        android.app.AlertDialog.Builder box=new android.app.AlertDialog.Builder(activity)
                            .setTitle("核对独立账号")
                            .setMessage("旧账号 ID\n"+old.owner+"\n新账号 ID\n"+remote.owner+"\n"+Transport.BASE+"\n\n"+question)
                            .setNegativeButton("暂不切换",null);
                        if(n>=0)box.setPositiveButton("确认切换并开启同步",(d,w)->writer.execute(()->{
                            try{
                                if(!original.equals(state.json())||!state.requiresMapping()){
                                    hint="本机记录已有变化，请重新核对。";describe();return;
                                }
                                Ledger next=state.mappedCopy(remote);
                                files.archiveLegacy(original);
                                files.mirror(next.json());
                                state=next;hint="";replica();link();
                            }catch(Exception e){warn();}
                        }));
                        box.show();
                    });
                }catch(Exception e){
                    writer.execute(()->{hint="无法完成只读核对，请检查网络与登录状态。原绑定未改。";describe();});
                }
            });
        });
    }
    void link(){
        writer.execute(()->{
            if(blocked||state==null||state.requiresMapping())return;
            enabled=true;needsLogin=false;
            prefs.edit().putBoolean("enabled",true).putBoolean("reauth",false).commit();
            attempts=0;SyncJob.ensure(context);begin();
        });
    }
    void pause(boolean signOut){
        writer.execute(()->{
            enabled=false;needsLogin=signOut;
            prefs.edit().putBoolean("enabled",false).putBoolean("reauth",signOut).commit();
            main.removeCallbacks(trigger);
            if(current!=null){Transport t=current;current=null;t.cancel();}
            mode=signOut?"signin":"paused";hint="";complete(false);SyncJob.clear(context);
            if(signOut)main.post(()->{
                String cookie=jar.getCookie(Transport.BASE+"/revoke");
                jar.removeAllCookies(removed->jar.flush());
                if(cookie!=null)network.execute(()->Transport.revoke(cookie));
            });
            describe();
        });
    }
    void request(boolean explicit){
        writer.execute(()->{
            if(explicit)attempts=0;
            if(explicit||visible||state!=null&&(state.pending()>0||!state.initialized))begin();
        });
    }
    private void begin(){
        if(current!=null)return;
        if(!enabled||needsLogin||state==null||blocked){complete(false);describe();return;}
        if(!online()){
            mode="offline";hint="";
            if(state.pending()>0||!state.initialized)SyncJob.ensure(context);
            complete(true);describe();return;
        }
        final String original;
        try{original=state.json();}
        catch(Exception e){warn();complete(true);return;}
        final Transport tx=new Transport(jar,agent);
        current=tx;mode="sync";hint="";describe();
        network.execute(()->{
            try{
                Ledger result=tx.exchange(original,files);
                writer.execute(()->{
                    if(current!=tx)return;
                    current=null;
                    try{
                        result.includeEdits(state,new Ledger(original));
                        files.mirror(result.json());
                        state=result;attempts=0;
                        boolean more=state.pending()>0;
                        mode=more?"pending":"synced";hint="";
                        replica();describe();complete(more);
                        if(more){SyncJob.ensure(context);schedule(180);}
                    }catch(Exception e){warn();complete(true);}
                });
            }catch(Exception ex){
                writer.execute(()->{
                    if(current!=tx)return;
                    current=null;
                    if(ex instanceof Transport.Auth||ex instanceof Transport.WrongOwner){
                        mode=ex instanceof Transport.WrongOwner?"mismatch":"signin";
                        needsLogin=true;prefs.edit().putBoolean("reauth",true).commit();
                        complete(false);
                    }else{
                        mode=online()?"retry":"offline";
                        attempts=Math.min(6,attempts+1);
                        if(state.pending()>0||!state.initialized)SyncJob.ensure(context);
                        if(visible)schedule(Math.min(60000L,1500L<<attempts));
                        complete(true);
                    }
                    describe();
                });
            }
        });
    }
}
