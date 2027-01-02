package cn.qingzhou.studyplanner;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;
import org.json.JSONException;

/** Offline-first shell. The signed local asset exclusively owns this message channel. */
public final class MainActivity extends Activity {
    private static final String ORIGIN="https://appassets.androidplatform.net";
    private static final String HOME=ORIGIN+"/assets/plan.html";
    private static final int EXPORT=60, IMPORT=61, AUTH=62;
    private CloudSync cloud;
    private final AssistantBridge assistant=new AssistantBridge(this,(kind,payload)->send(kind,payload));
    private final CloudSync.Screen receiver=(kind,payload)->send(kind,payload);
    private final ExecutorService io=Executors.newSingleThreadExecutor();
    private FrameLayout frame;
    private Notebook files;
    private WebView view;
    private WebMessagePort port;
    private boolean connected, editing, fileBusy;
    private String pendingImport;
    private Back33 gestures;
    private String theme="";
    private boolean isDark() {
        return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                ==Configuration.UI_MODE_NIGHT_YES;
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        files=new Notebook(getNoBackupFilesDir(),getContentResolver());
        frame=new FrameLayout(this);
        setContentView(frame);
        if(Build.VERSION.SDK_INT>=33)gestures=new Back33(this);
        layoutBars();
        applyTheme(isDark()?"dark":"light");
        if(state==null)io.execute(files::release);
        try{boot();cloud=CloudSync.get(this);}
        catch(RuntimeException | IOException e){
            if(CloudOrigin.LOCAL_TEST)android.util.Log.e("QZtest","boot",e);
            errorPage();
        }
    }
    private void errorPage(){
        if(isFinishing()||isDestroyed())return;
        new AlertDialog.Builder(this).setTitle("暂时打不开轻舟")
            .setMessage("请确认手机的系统 WebView 组件已启用并更新，再重新打开应用。已保存的打卡不会被清除。")
            .setPositiveButton("重试",(d,w)->recreate())
            .setNegativeButton("退出",(d,w)->finish()).setCancelable(false).show();
    }
    private void layoutBars(){
        final Window window=getWindow();
        if(Build.VERSION.SDK_INT>=30)window.setDecorFitsSystemWindows(false);
        else window.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN |
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        if(Build.VERSION.SDK_INT>=28) {
            WindowManager.LayoutParams lp=window.getAttributes();
            lp.layoutInDisplayCutoutMode=Build.VERSION.SDK_INT>=30
                ?WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                :WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            window.setAttributes(lp);
        }
        if(Build.VERSION.SDK_INT>=29) {
            window.setStatusBarContrastEnforced(false);
            window.setNavigationBarContrastEnforced(false);
        }
        window.setStatusBarColor(Color.TRANSPARENT);
        window.setNavigationBarColor(Color.TRANSPARENT);
        frame.setOnApplyWindowInsetsListener((v,insets)->{
            if(Build.VERSION.SDK_INT>=30){
                Insets safe=insets.getInsets(WindowInsets.Type.systemBars() |
                    WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(safe.left,safe.top,safe.right,safe.bottom);
                return WindowInsets.CONSUMED;
            }
            int l=insets.getSystemWindowInsetLeft(),t=insets.getSystemWindowInsetTop();
            int r=insets.getSystemWindowInsetRight(),b=insets.getSystemWindowInsetBottom();
            if(Build.VERSION.SDK_INT>=28 && insets.getDisplayCutout()!=null){
                DisplayCutout d=insets.getDisplayCutout();
                l=Math.max(l,d.getSafeInsetLeft());t=Math.max(t,d.getSafeInsetTop());
                r=Math.max(r,d.getSafeInsetRight());b=Math.max(b,d.getSafeInsetBottom());
            }
            v.setPadding(l,t,r,b);
            return insets.consumeSystemWindowInsets();
        });
        frame.requestApplyInsets();
    }
    private void applyTheme(String name) {
        if(name.equals(theme))return;
        theme=name;
        boolean dark=name.startsWith("dark"),plain=name.endsWith("plain");
        int color=Color.parseColor(dark ? (plain?"#102825":"#0A2538") : (plain?"#F5F8F7":"#E1F1F7"));
        frame.setBackgroundColor(color);
        if(view!=null)view.setBackgroundColor(color);
        if(Build.VERSION.SDK_INT>=30){
            WindowInsetsController c=getWindow().getInsetsController();
            int bits=WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS |
                WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            if(c!=null)c.setSystemBarsAppearance(dark?0:bits,bits);
        }else{
            View decor=getWindow().getDecorView();
            int bits=View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            int flags=decor.getSystemUiVisibility();
            decor.setSystemUiVisibility(dark?flags&~bits:flags|bits);
        }
    }
    private String page() throws IOException {
        try(InputStream input=getAssets().open("plan.html");
            ByteArrayOutputStream data=new ByteArrayOutputStream()){
            byte[] buf=new byte[16384];int n;
            while((n=input.read(buf))!=-1)data.write(buf,0,n);
            return data.toString("UTF-8");
        }
    }
    private void boot() throws IOException {
        final byte[] document=page().getBytes(java.nio.charset.StandardCharsets.UTF_8);
        WebView.setWebContentsDebuggingEnabled(false);
        view=new WebView(this);
        view.setBackgroundColor(isDark()?0xff0a2538:0xffe1f1f7);
        view.setOverScrollMode(View.OVER_SCROLL_NEVER);
        view.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        WebSettings s=view.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowContentAccess(false);
        s.setAllowFileAccess(false);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setBlockNetworkLoads(true);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setSupportMultipleWindows(false);
        s.setGeolocationEnabled(false);
        s.setDisplayZoomControls(false);
        if(Build.VERSION.SDK_INT>=33)s.setAlgorithmicDarkeningAllowed(false);
        else if(Build.VERSION.SDK_INT>=29)s.setForceDark(WebSettings.FORCE_DARK_OFF);
        CookieManager.getInstance().setAcceptThirdPartyCookies(view,false);
        view.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams params){
                if(documentCallback!=null){cb.onReceiveValue(null);return true;}
                documentCallback=cb;
                Intent pick=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                pick.putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"text/*","application/pdf","application/vnd.openxmlformats-officedocument.wordprocessingml.document","application/vnd.openxmlformats-officedocument.presentationml.presentation"});
                try{startActivityForResult(pick,724);}catch(Exception e){documentCallback=null;cb.onReceiveValue(null);}
                return true;
            }
        });
        view.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView web,WebResourceRequest req){
                if(HOME.equals(req.getUrl().toString()))return false;
                if(req.isForMainFrame()&&req.hasGesture())openBrowser(req.getUrl().toString());
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r){
                // Serve the app as an exact local HTTPS route, never as a data-URL navigation.
                if(HOME.equals(r.getUrl().toString()) && "GET".equals(r.getMethod())) {
                    return new WebResourceResponse("text/html","UTF-8",200,"OK",
                        java.util.Collections.singletonMap("Cache-Control","no-store"),
                        new ByteArrayInputStream(document));
                }
                if("data".equals(r.getUrl().getScheme()))return null;
                return new WebResourceResponse("text/plain","UTF-8",403,"Offline",null,
                           new ByteArrayInputStream(new byte[0]));
            }
            @Override public void onPageFinished(WebView w,String url){
                if(w==view && HOME.equals(url) && HOME.equals(w.getUrl()))connect(w);
            }
            @Override public boolean onRenderProcessGone(WebView w,RenderProcessGoneDetail d){
                if(w==view){
                    disconnect();frame.removeView(w);view=null;w.destroy();
                    if(!isFinishing()&&!isDestroyed())recreate();
                }
                return true;
            }
        });
        frame.addView(view,new FrameLayout.LayoutParams(-1,-1));
        view.loadUrl(HOME);
    }
    private void connect(WebView w){
        if(port!=null)return;
        WebMessagePort[] channel=w.createWebMessageChannel();
        port=channel[0];
        port.setWebMessageCallback(new WebMessagePort.WebMessageCallback(){
            @Override public void onMessage(WebMessagePort p,WebMessage m){
                if(p!=port||view==null||!HOME.equals(view.getUrl()))return;
                String data=m.getData();
                if(data==null||data.length()>16_000_000)return;
                try{receive(new JSONObject(data));}
                catch(JSONException bad){toast("消息格式有误，请重试。");}
            }
        });
        w.postWebMessage(new WebMessage("qingzhou.android/1",
                    new WebMessagePort[]{channel[1]}),Uri.parse(ORIGIN));
    }
    private void receive(JSONObject msg) throws JSONException {
        String value=msg.optString("value","");
        switch(msg.getString("action")){
            case "ready":
                if(connected)return;
                connected=true;
                cloud.attach(receiver);
                if(pendingImport!=null){send("file",pendingImport);pendingImport=null;}
                break;
            case "theme": applyTheme(value);break;
            case "backState": updateBack(msg.optBoolean("value"));break;
            case "home": moveTaskToBack(true);break;
            case "browse": openBrowser(value);break;
            case "import": if(!fileBusy)chooseFile();break;
            case "export": if(!fileBusy)prepareExport(value);break;
            case "assistant": assistant.handle(value);break;
            case "mirror": cloud.edits(value);break;
            case "link": startActivityForResult(new Intent(this,SignIn.class),AUTH);break;
            case "syncNow": cloud.request(true);break;
            case "pauseSync": cloud.pause(false); break;
            case "logout": cloud.pause(true); break;
            case "resumeSync": cloud.link();break;
            case "preMerge":
                if(fileBusy)return;
                io.execute(()->{
                    try{String backup=files.before("local".equals(value));runOnUiThread(()->prepareExport(backup));}
                    catch(Exception e){toast("无法读取合并前的快照。");}
                });break;
        }
    }
    private boolean send(String action,String value){
        if(!connected||port==null||view==null||isDestroyed())return false;
        try{
            String raw=new JSONObject().put("action",action).put("value",value).toString();
            port.postMessage(new WebMessage(raw));return true;
        }catch(JSONException | IllegalStateException e){return false;}
    }
    private void toast(String s){
        runOnUiThread(()->{
            if(!isDestroyed()&&!isFinishing())Toast.makeText(this,s,Toast.LENGTH_LONG).show();
        });
    }
    private void openBrowser(String url){
        if(url.length()>2400)return;
        Uri parsed=Uri.parse(url);
        String scheme=parsed.getScheme();
        if(!("http".equals(scheme)||"https".equals(scheme))||parsed.getHost()==null||
            parsed.getUserInfo()!=null||"appassets.androidplatform.net".equals(parsed.getHost()))return;
        try{
            Intent i=new Intent(Intent.ACTION_VIEW,parsed).addCategory(Intent.CATEGORY_BROWSABLE);
            startActivity(i);
        }catch(RuntimeException e){toast("找不到能打开该链接的浏览器。");}
    }

    private void chooseFile(){
        fileBusy=true;
        try{
            // Some ROMs classify .json as plain text or binary. Validate the body, not the provider's MIME guess.
            startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"),IMPORT);
        }catch(RuntimeException e){fileBusy=false;toast("请启用系统文件选择器后再导入。");}
    }
    private void prepareExport(String body){
        fileBusy=true;
        io.execute(()->{
            try{
                files.stage(body);
                runOnUiThread(()->{
                    if(isFinishing()||isDestroyed())return;
                    String date=new SimpleDateFormat("yyyyMMdd-HHmmss",Locale.US).format(new Date());
                    Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("application/json").putExtra(Intent.EXTRA_TITLE,"Qingzhou-"+date+".json");
                    try{startActivityForResult(intent,EXPORT);}
                    catch(RuntimeException e){
                        fileBusy=false;io.execute(files::release);
                        toast("请启用系统文件选择器后再导出。");
                    }
                });
            }catch(Exception e){runOnUiThread(()->fileBusy=false);toast("不能准备备份，请检查可用空间。");}
        });
    }
    private ValueCallback<Uri[]> documentCallback;
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        if(code==724){
            ValueCallback<Uri[]> cb=documentCallback;documentCallback=null;
            Uri file=result==RESULT_OK&&data!=null?data.getData():null;
            if(cb!=null)cb.onReceiveValue(file!=null&&"content".equals(file.getScheme())&&file.getAuthority()!=null&&!file.getAuthority().startsWith(getPackageName())?new Uri[]{file}:null);
            return;
        }
        if(code==AUTH){if(result==RESULT_OK&&cloud!=null)cloud.afterLogin(this);return;}
        if(code!=IMPORT&&code!=EXPORT)return;
        Uri uri=(data==null?null:data.getData());
        if(result!=RESULT_OK||uri==null){
            if(code==EXPORT)io.execute(files::release);
            fileBusy=false;return;
        }
        if(code==EXPORT){
            io.execute(()->{
                try{files.save(uri);toast("备份已导出");}
                catch(Exception e){toast("保存失败，请重新选择可写入的文件夹。");}
                finally{files.release();runOnUiThread(()->fileBusy=false);}
            });
            return;
        }
        io.execute(()->{
            try{
                String raw=files.pick(uri);
                runOnUiThread(()->{
                    fileBusy=false;
                    if(!send("file",raw))pendingImport=raw;
                });
            }catch(Exception e){
                runOnUiThread(()->fileBusy=false);
                toast("文件无法读取，请选择 4 MB 以内的轻舟 JSON 备份。");
            }
        });
    }
    private void updateBack(boolean wanted){
        if(editing==wanted)return;
        editing=wanted;
        if(gestures!=null)gestures.capture(wanted);
    }
    private void back(){
        if(!editing||!send("back",""))moveTaskToBack(true);
    }
    @Override public void onBackPressed(){back();}
    // Leave system back-to-home animations intact at the activity root on Android 13+.
    private static final class Back33 {
        private final android.window.OnBackInvokedDispatcher dispatcher;
        private final android.window.OnBackInvokedCallback callback;
        Back33(MainActivity activity){
            dispatcher=activity.getOnBackInvokedDispatcher();callback=activity::back;
        }
        void capture(boolean wanted){
            if(wanted)dispatcher.registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,callback);
            else dispatcher.unregisterOnBackInvokedCallback(callback);
        }
    }
    private void disconnect(){
        if(cloud!=null)cloud.detach(receiver);
        connected=false;updateBack(false);
        if(port!=null){port.close();port=null;}
    }
    @Override public void onConfigurationChanged(Configuration next){
        super.onConfigurationChanged(next);
        if(frame!=null)frame.requestApplyInsets();
    }
    @Override protected void onPause(){if(connected&&cloud!=null)cloud.focus(false);if(view!=null)view.onPause();super.onPause();}
    @Override public void onRequestPermissionsResult(int code,String[] perms,int[] results){super.onRequestPermissionsResult(code,perms,results);assistant.permission(code);}
    @Override protected void onResume(){super.onResume();assistant.resume();if(view!=null)view.onResume();if(connected&&cloud!=null)cloud.focus(true);}
    @Override protected void onDestroy(){
        disconnect();
        if(view!=null){frame.removeView(view);view.destroy();view=null;}
        io.shutdown();
        super.onDestroy();
    }
}
