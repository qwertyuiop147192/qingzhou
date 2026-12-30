package cn.qingzhou.studyplanner;

import android.app.*;
import android.content.*;
import android.os.Build;
import android.content.pm.PackageManager;
import java.time.*;
import java.util.*;
import org.json.*;

public final class Reminders extends BroadcastReceiver {
    private static final String CHANNEL="qingzhou.study.1", ACTION="cn.qingzhou.studyplanner.REMIND";
    private static final int ID=2715;
    private static SharedPreferences store(Context c){return c.getSharedPreferences("study.reminders.v1",0);}
    private static NotificationManager manager(Context c){return c.getSystemService(NotificationManager.class);}
    static boolean runtime(Context c){return Build.VERSION.SDK_INT<33||c.checkSelfPermission("android.permission.POST_NOTIFICATIONS")==PackageManager.PERMISSION_GRANTED;}
    static boolean allowed(Context c){
        NotificationChannel ch=manager(c).getNotificationChannel(CHANNEL);
        return runtime(c)&&manager(c).areNotificationsEnabled()&&(ch==null||ch.getImportance()!=NotificationManager.IMPORTANCE_NONE);
    }
    static JSONObject state(Context c) throws JSONException {
        SharedPreferences p=store(c);
        return new JSONObject(p.getString("config","{\"enabled\":false,\"weekdays\":false,\"times\":[\"08:00\"],\"from\":\"22:00\",\"to\":\"07:00\",\"title\":\"打开轻舟，选一项小任务\"}"))
          .put("allowed",allowed(c)).put("next",p.getLong("next",0)).put("last",p.getLong("last",0));
    }
    private static long next(JSONObject cfg) throws JSONException {
        List<String> slots=new ArrayList<>();
        JSONArray dates=cfg.getJSONArray("times");
        for(int i=0;i<dates.length();i++)slots.add(dates.getString(i));
        return ReminderTimes.next(System.currentTimeMillis(),ZoneId.systemDefault(),cfg.getBoolean("weekdays"),slots,cfg.getString("from"),cfg.getString("to"));
    }
    private static PendingIntent alarm(Context c,long at){
        return PendingIntent.getBroadcast(c,ID,new Intent(c,Reminders.class).setAction(ACTION).putExtra("at",at),
            PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    }
    static synchronized void save(Context c,JSONObject config) throws Exception {
        boolean enabled=config.getBoolean("enabled");
        if(enabled&&!allowed(c))throw new SecurityException();
        JSONObject clean=new JSONObject();
        for(String k:new String[]{"enabled","weekdays","times","from","to","title"})clean.put(k,config.get(k));
        String title=clean.getString("title").trim();
        if(title.isEmpty()||title.length()>60||title.contains("\n"))throw new IllegalArgumentException();
        clean.put("title",title);
        if(enabled)next(clean);
        String old=store(c).getString("config",null);
        if(!store(c).edit().putString("config",clean.toString()).commit())throw new IllegalStateException();
        try{schedule(c);}
        catch(Exception e){store(c).edit().putString("config",old).commit();schedule(c);throw e;}
        if(!enabled)manager(c).cancel(ID);
    }
    static synchronized void ensure(Context c) throws JSONException {
        JSONObject cfg=state(c);
        long at=cfg.optLong("next",0);
        if(!cfg.getBoolean("enabled")&&at==0)return;
        if(allowed(c)&&cfg.getBoolean("enabled")&&at>System.currentTimeMillis()-3600000L&&
            PendingIntent.getBroadcast(c,ID,new Intent(c,Reminders.class).setAction(ACTION),
             PendingIntent.FLAG_NO_CREATE|PendingIntent.FLAG_IMMUTABLE)!=null)return;
        schedule(c);
    }
    static synchronized void schedule(Context c) throws JSONException {
        JSONObject cfg=state(c);
        AlarmManager am=c.getSystemService(AlarmManager.class);
        if(!cfg.getBoolean("enabled")||!allowed(c)){
            am.cancel(alarm(c,0));store(c).edit().remove("next").apply();return;
        }
        long at=next(cfg);
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at,alarm(c,at));
        store(c).edit().putLong("next",at).apply();
    }
    static void bulletin(Context c,int count){
        if(!allowed(c))return;
        java.time.LocalTime time=java.time.LocalTime.now();
        if(time.getHour()<8||time.getHour()>=21)return;
        post(c,"院校资料新增 "+count+" 条，打开助理资料页查看。",true);
    }
    private static void post(Context c,String body){post(c,body,false);}
    private static void post(Context c,String body,boolean news){
        NotificationManager m=manager(c);
        NotificationChannel ch=new NotificationChannel(CHANNEL,"学习提醒",NotificationManager.IMPORTANCE_DEFAULT);
        ch.setDescription("仅使用你设置的本机时间与提醒内容");
        ch.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
        m.createNotificationChannel(ch);
        Intent open=new Intent(c,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent tap=PendingIntent.getActivity(c,ID,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        int icon=c.getResources().getIdentifier("mono","drawable",c.getPackageName());
        Notification n=new Notification.Builder(c,CHANNEL).setSmallIcon(icon).setContentTitle(news?"轻舟 · 资料更新":"轻舟 · 学习提醒")
          .setCategory(Notification.CATEGORY_REMINDER).setVisibility(Notification.VISIBILITY_PRIVATE)
          .setContentText(body).setStyle(new Notification.BigTextStyle().bigText(body))
          .setContentIntent(tap).setAutoCancel(true).setTimeoutAfter(3600000).build();
        m.notify(news?ID+1:ID,n);
        store(c).edit().putLong("last",System.currentTimeMillis()).apply();
    }
    @Override public void onReceive(Context c,Intent i){
        try{
            JSONObject cfg=state(c);
            long at=i.getLongExtra("at",0),now=System.currentTimeMillis();
            if(ACTION.equals(i.getAction())&&cfg.getBoolean("enabled")&&allowed(c)&&at>0&&cfg.getLong("next")==at
                &&now>=at&&now-at<3600000&&!ReminderTimes.quiet(LocalTime.now(),ReminderTimes.parse(cfg.getString("from")),ReminderTimes.parse(cfg.getString("to")))
                &&(!cfg.getBoolean("weekdays")||LocalDate.now().getDayOfWeek().getValue()<=5)){
                post(c,cfg.getString("title"));
            }
        }catch(Exception ignored){/* No permission or corrupt preferences. Never log reminder text. */}
        finally{try{schedule(c);}catch(Exception ignored){}}
    }
}
