package cn.qingzhou.studyplanner;

import android.app.job.*;
import android.content.*;
import org.json.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;

public final class MaterialsJob extends JobService {
    static final int ID=2717;
    private static final AtomicBoolean busy=new AtomicBoolean();
    private static final ExecutorService reader=Executors.newSingleThreadExecutor();
    private volatile JobParameters active;
    private static SharedPreferences prefs(Context c){return c.getSharedPreferences("admissions.local.v1",0);}
    static JSONObject state(Context c,String track)throws JSONException{
        SharedPreferences p=prefs(c);
        JSONArray sources=new JSONArray();
        for(String u:Admissions.forTrack(track))sources.put(new JSONObject().put("url",u).put("label",Admissions.label(u)));
        return new JSONObject(p.getString("feed."+track,"{}")).put("track",track).put("busy",busy.get())
             .put("hours",p.getInt("hours",0)).put("activeTrack",p.getString("activeTrack","")).put("sources",sources);
    }
    static synchronized void configure(Context c,String track,int hours)throws Exception{
        Admissions.forTrack(track);
        if(hours!=0&&hours!=6&&hours!=24&&hours!=72)throw new IllegalArgumentException();
        JobScheduler scheduler=c.getSystemService(JobScheduler.class);
        if(hours==0)scheduler.cancel(ID);
        else{
            JobInfo job=new JobInfo.Builder(ID,new ComponentName(c,MaterialsJob.class)).setPersisted(true)
               .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(hours*3600000L).build();
            if(scheduler.schedule(job)!=JobScheduler.RESULT_SUCCESS)throw new IllegalStateException();
        }
        if(!prefs(c).edit().putString("activeTrack",hours>0?track:"").putInt("hours",hours).commit()){
            scheduler.cancel(ID);throw new IllegalStateException();
        }
    }
    static void refresh(Context c,String track,boolean manual,Runnable done){
        Context app=c.getApplicationContext();
        if(!busy.compareAndSet(false,true)){done.run();return;}
        reader.execute(()->{
            try{
                SharedPreferences pref=prefs(app);
                JSONObject old=state(app,track);
                JSONArray cache=old.optJSONArray("items"),failed=new JSONArray();
                Set<String> seen=new HashSet<>();ArrayList<JSONObject> entries=new ArrayList<>();
                int ok=0;
                for(String url:Admissions.forTrack(track)){
                    if(!manual&&(pref.getInt("hours",0)==0||!track.equals(pref.getString("activeTrack",""))))return;
                    try{
                        List<Admissions.Article> result=Admissions.fetch(url,track);ok++;
                        for(Admissions.Article a:result){
                            if(!seen.add(a.url)||!seen.add(a.title.replace(" ","")))continue;
                            entries.add(new JSONObject().put("title",a.title).put("date",a.date).put("url",a.url)
                                .put("origin",a.source).put("source",Admissions.label(a.source)).put("fetched",System.currentTimeMillis()));
                        }
                    }catch(Exception e){failed.put(Admissions.label(url));}
                }
                long now=System.currentTimeMillis();
                if(cache!=null)for(int i=0;i<cache.length();i++){
                    JSONObject item=cache.getJSONObject(i);
                    if(now-item.optLong("fetched")<1000L*60*60*24*120&&seen.add(item.getString("url"))&&seen.add(item.getString("title").replace(" ","")))entries.add(item);
                }
                Collections.sort(entries,(a,b)->b.optString("date").compareTo(a.optString("date")));
                JSONArray list=new JSONArray();
                for(int i=0;i<Math.min(entries.size(),36);i++)list.put(entries.get(i));
                JSONObject feed=new JSONObject().put("items",list).put("failed",failed).put("checked",now).put("ok",ok)
                    .put("success",ok>0?now:old.optLong("success"));
                pref.edit().putString("feed."+track,feed.toString()).apply();
                if(!manual&&cache!=null&&cache.length()>0&&ok>0&&pref.getInt("hours",0)>0&&track.equals(pref.getString("activeTrack",""))){
                    Set<String> prior=new HashSet<>();
                    for(int i=0;i<cache.length();i++)prior.add(cache.getJSONObject(i).getString("url"));
                    int count=0;
                    for(int i=0;i<list.length();i++)if(!prior.contains(list.getJSONObject(i).getString("url")))count++;
                    if(count>0)Reminders.bulletin(app,count);
                }
            }catch(Exception ignored){/* Keep the last successful local snapshot. */}
            finally{busy.set(false);done.run();}
        });
    }
    @Override public boolean onStartJob(JobParameters job){
        SharedPreferences p=prefs(this);
        if(p.getInt("hours",0)==0)return false;
        active=job;refresh(this,p.getString("activeTrack",""),false,()->{
            if(active==job){active=null;jobFinished(job,false);}
        });
        return true;
    }
    @Override public boolean onStopJob(JobParameters job){active=null;return false;}
}
