package cn.qingzhou.studyplanner;

import android.app.Activity;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.util.Locale;

/** Isolated top-level login. No JS bridge, script injection, form inspection or credentials in the APK. */
public final class SignIn extends Activity {
    private WebView page;
    private LinearLayout root;
    private TextView origin,notice;
    private ProgressBar progress;
    private boolean complete;
    private static final String HOST=Uri.parse(Transport.BASE).getHost();
    private int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
    private LinearLayout.LayoutParams size(int w,int h,float weight){return new LinearLayout.LayoutParams(w,h,weight);}
    private Button button(String label,View.OnClickListener tap){
        Button b=new Button(this);b.setText(label);b.setTextColor(Color.rgb(0,93,103));b.setAllCaps(false);
        b.setTextSize(14);b.setMinWidth(0);b.setMinimumWidth(0);b.setPadding(dp(10),0,dp(10),0);
        b.setBackgroundColor(Color.TRANSPARENT);b.setOnClickListener(tap);return b;
    }
    private boolean trusted(Uri uri){
        if(uri==null||uri.getHost()==null||uri.getUserInfo()!=null)return false;
        if(CloudOrigin.LOCAL_TEST && uri.toString().startsWith(Transport.BASE+"/"))return true;
        if(!"https".equals(uri.getScheme())||(uri.getPort()!=-1&&uri.getPort()!=443))return false;
        String h=uri.getHost().toLowerCase(Locale.ROOT);
        if(h.equals(HOST))return true;
        return false;
    }
    private void retry(){
        notice.setVisibility(View.GONE);
        page.loadUrl(Transport.LOGIN);
    }
    private void detect(WebView w){
        String url=w.getUrl();
        if(complete||url==null||!url.startsWith(Transport.BASE+"/api/app-session")||
                !"轻舟登录完成".equals(w.getTitle()))return;
        complete=true;
        CookieManager.getInstance().flush();
        setResult(RESULT_OK);finish();
    }
    private void info(String message){notice.setText(message);notice.setVisibility(View.VISIBLE);}
    @Override public void onCreate(Bundle saved){
        super.onCreate(saved);
        setResult(RESULT_CANCELED);
        root=new LinearLayout(this);root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(0xffe6f4f6);
        setContentView(root);
        if(Build.VERSION.SDK_INT>=30){
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v,i)->{
                android.graphics.Insets safe=i.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(safe.left,safe.top,safe.right,safe.bottom);
                return WindowInsets.CONSUMED;
            });
            WindowInsetsController ctrl=getWindow().getInsetsController();
            int light=WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS|WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            if(ctrl!=null)ctrl.setSystemBarsAppearance(light,light);
            root.requestApplyInsets();
        }
        LinearLayout bar=new LinearLayout(this);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.addView(button("返回",v->finish()),size(-2,-1,0));
        LinearLayout name=new LinearLayout(this);name.setOrientation(LinearLayout.VERTICAL);name.setGravity(Gravity.CENTER);
        TextView label=new TextView(this);label.setText("轻舟 · 账号登录");label.setTextColor(0xff132f43);
        label.setTypeface(Typeface.DEFAULT_BOLD);label.setTextSize(16);
        name.addView(label);
        origin=new TextView(this);origin.setTextSize(11);origin.setMaxLines(2);
        origin.setTextColor(0xff365268);origin.setText(HOST);origin.setGravity(Gravity.CENTER);
        name.addView(origin);bar.addView(name,size(0,-2,1));
        bar.addView(button("重试",v->retry()),size(-2,-1,0));
        root.addView(bar,size(-1,dp(67),0));
        progress=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);
        progress.setMax(100);root.addView(progress,size(-1,dp(3),0));
        notice=new TextView(this);notice.setTextColor(0xff19475a);notice.setTextSize(14);
        notice.setPadding(dp(18),dp(10),dp(18),dp(14));notice.setVisibility(View.GONE);
        root.addView(notice,size(-1,-2,0));
        page=new WebView(this);
        WebSettings settings=page.getSettings();
        settings.setJavaScriptEnabled(true);settings.setDomStorageEnabled(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setAllowContentAccess(false);settings.setAllowFileAccess(false);
        settings.setGeolocationEnabled(false);settings.setSupportMultipleWindows(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        CookieManager.getInstance().setAcceptThirdPartyCookies(page,false);
        page.setWebChromeClient(new WebChromeClient(){
            @Override public void onProgressChanged(WebView w,int v){progress.setProgress(v);}
            @Override public void onReceivedTitle(WebView w,String t){if(w==page)detect(w);}
        });
        page.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest req){
                if(!req.isForMainFrame())return false;
                if(trusted(req.getUrl()))return false;
                info("已停止打开登录流程之外的链接。可点右上角重试，或返回继续离线学习。");
                return true;
            }
            @Override public void onPageStarted(WebView w,String url,android.graphics.Bitmap icon){
                Uri u=Uri.parse(url);origin.setText(u.getHost());
            }
            @Override public void onPageFinished(WebView w,String url){if(w==page)detect(w);}
            @Override public void onReceivedHttpError(WebView w,WebResourceRequest req,WebResourceResponse r){
                if(req.isForMainFrame()&&HOST.equals(req.getUrl().getHost())){
                    if(r.getStatusCode()==401)info("请使用轻舟独立账号登录，再回到轻舟。");
                    if(r.getStatusCode()==403)info("该账号暂时不能访问轻舟。请确认账号和网络，原有记录仍在手机上。");
                }
            }
            @Override public void onReceivedError(WebView w,WebResourceRequest req,WebResourceError err){
                if(req.isForMainFrame())info("登录页面暂时无法打开，请检查网络后重试。返回后仍可离线打卡。");
            }
        });
        root.addView(page,size(-1,0,1));
        retry();
    }
    @Override protected void onDestroy(){
        if(page!=null){root.removeView(page);page.stopLoading();page.destroy();page=null;}
        super.onDestroy();
    }
}
