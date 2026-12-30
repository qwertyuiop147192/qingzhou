package cn.qingzhou.studyplanner;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;

/** A single network-constrained, persisted catch-up request, never a permanent foreground service. */
public final class SyncJob extends JobService {
    private static final int ID=270115;
    private JobParameters pending;
    static void ensure(Context c) {
        try{
            JobScheduler scheduler=c.getSystemService(JobScheduler.class);
            if(scheduler==null||scheduler.getPendingJob(ID)!=null)return;
            JobInfo info=new JobInfo.Builder(ID,new ComponentName(c,SyncJob.class))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setMinimumLatency(9000).setPersisted(true)
                .setBackoffCriteria(30000,JobInfo.BACKOFF_POLICY_EXPONENTIAL).build();
            scheduler.schedule(info);
        }catch(RuntimeException ignored){/* onResume + network listener remain available */}
    }
    static void clear(Context c){
        try{c.getSystemService(JobScheduler.class).cancel(ID);}catch(RuntimeException ignored){}
    }
    @Override public boolean onStartJob(JobParameters job) {
        pending=job;
        CloudSync.get(this).job(retry->{
            if(pending==job){pending=null;jobFinished(job,retry);}
        });
        return true;
    }
    @Override public boolean onStopJob(JobParameters job){pending=null;return true;}
}
