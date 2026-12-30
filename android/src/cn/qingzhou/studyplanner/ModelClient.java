package cn.qingzhou.studyplanner;

import android.app.*;
import android.content.*;
import android.security.keystore.*;
import android.text.*;
import android.util.Base64;
import android.view.*;
import android.widget.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.security.GeneralSecurityException;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;
import org.json.*;

/** Only the native password field and network worker can ever see a provider secret. */
final class ModelClient {
    private static final String ALIAS="qingzhou.model.1";
    private static SharedPreferences prefs(Context c){return c.getSharedPreferences("model.local.v1",0);}
    static JSONObject state(Context c) throws JSONException{
        SharedPreferences p=prefs(c);
        return new JSONObject().put("base",p.getString("url","")).put("model",p.getString("model",""))
            .put("protected",p.contains("box"));
    }
    private static KeyStore store() throws Exception{
        KeyStore keys=KeyStore.getInstance("AndroidKeyStore");keys.load(null);return keys;
    }
    private static SecretKey key(boolean create) throws Exception{
        KeyStore ks=store();
        if(ks.containsAlias(ALIAS))return (SecretKey)ks.getKey(ALIAS,null);
        if(!create)throw new GeneralSecurityException();
        KeyGenerator kg=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
        kg.init(new KeyGenParameterSpec.Builder(ALIAS,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return kg.generateKey();
    }
    private static byte[] aad(String url,String name){return (url+"\n"+name).getBytes(StandardCharsets.UTF_8);}
    static synchronized void clear(Context c) throws Exception{
        if(!prefs(c).edit().clear().commit())throw new IOException();
        KeyStore ks=store();if(ks.containsAlias(ALIAS))ks.deleteEntry(ALIAS);
    }
    private static synchronized void save(Context c,String base,String name,String password) throws Exception{
        SharedPreferences.Editor edit=prefs(c).edit().clear().putString("url",base).putString("model",name);
        if(!password.isEmpty()){
            if(base.startsWith("http:")||!password.matches("[!-~]{1,2048}"))throw new IllegalArgumentException();
            Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE,key(true));cipher.updateAAD(aad(base,name));
            edit.putString("iv",Base64.encodeToString(cipher.getIV(),Base64.NO_WRAP))
                .putString("box",Base64.encodeToString(cipher.doFinal(password.getBytes(StandardCharsets.UTF_8)),Base64.NO_WRAP));
        }
        if(!edit.commit())throw new IOException();
    }
    static void dialog(Activity a,JSONObject value,Runnable refreshed) throws Exception{
        String base=ModelEndpoint.normalize(value.getString("base")),name=ModelEndpoint.model(value.getString("model"));
        boolean http=base.startsWith("http:");
        EditText field=new EditText(a);
        field.setSingleLine();field.setHint("API Key · 无需密钥可留空");
        field.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_PASSWORD);
        field.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        field.setImeOptions(android.view.inputmethod.EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING);
        field.setSaveEnabled(false);field.setFilterTouchesWhenObscured(true);
        field.setFilters(new InputFilter[]{new InputFilter.LengthFilter(2048)});
        AlertDialog.Builder b=new AlertDialog.Builder(a).setTitle("保存本机模型")
          .setMessage(base+"\n"+name+"\n\n"+(http?"本机 HTTP 仅限无密钥服务。请确认端口由可信模型占用。":
            "仅向以上地址发送你确认的内容。密钥由 Android 密钥库保护。留空会移除原有密钥。"))
          .setNegativeButton("取消",null).setPositiveButton("保存",null);
        if(!http){int dp=Math.round(a.getResources().getDisplayMetrics().density*20);
            FrameLayout box=new FrameLayout(a);box.setPadding(dp,0,dp,0);box.addView(field);b.setView(box);}
        AlertDialog dialog=b.create();
        dialog.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        dialog.setOnDismissListener(d->field.setText(""));
        dialog.show();
        dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->{
            try{save(a,base,name,field.getText().toString().trim());dialog.dismiss();refreshed.run();}
            catch(Exception e){Toast.makeText(a,"无法安全保存，请检查密钥和系统密钥库。",Toast.LENGTH_LONG).show();}
        });
    }
    static final class Rejected extends Exception{
        final int code;
        Rejected(int code){this(code,"");}
        Rejected(int code,String msg){super(ModelEndpoint.reason(code,msg));this.code=code;}
    }
    static String request(Context c,JSONObject msg) throws Exception{
        String url,name,authorization="";
        synchronized(ModelClient.class){
            SharedPreferences p=prefs(c);
            url=ModelEndpoint.normalize(p.getString("url",""));
            name=ModelEndpoint.model(p.getString("model",""));
            if(!url.equals(msg.getString("base"))||!name.equals(msg.getString("model")))throw new Rejected(0);
            if(p.contains("box")){
                if(!url.startsWith("https:"))throw new Rejected(0);
                Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
                cipher.init(Cipher.DECRYPT_MODE,key(false),new GCMParameterSpec(128,Base64.decode(p.getString("iv",""),Base64.NO_WRAP)));
                cipher.updateAAD(aad(url,name));
                authorization="Bearer "+new String(cipher.doFinal(Base64.decode(p.getString("box",""),Base64.NO_WRAP)),StandardCharsets.UTF_8);
            }
        }
        if("models".equals(msg.optString("op")))return exchange(url+"/models",authorization,null);
        String system=msg.getString("system"),input=msg.getString("input");
        if(system.length()>3500||input.length()>5000||input.trim().isEmpty())throw new Rejected(0);
        JSONArray messages=new JSONArray().put(new JSONObject().put("role","system").put("content",system))
            .put(new JSONObject().put("role","user").put("content",input));
        JSONObject payload=new JSONObject().put("model",name).put("messages",messages).put("stream",false);
        byte[] body=payload.toString().getBytes(StandardCharsets.UTF_8);
        return exchange(url+"/chat/completions",authorization,body);
    }
    static String exchange(String endpoint,String authorization,byte[] body) throws Exception{
        HttpURLConnection conn=(HttpURLConnection)new URL(endpoint).openConnection();
        try{
            conn.setInstanceFollowRedirects(false);conn.setUseCaches(false);conn.setConnectTimeout(10000);conn.setReadTimeout(45000);
            if(body!=null){conn.setRequestMethod("POST");conn.setDoOutput(true);conn.setFixedLengthStreamingMode(body.length);
            conn.setRequestProperty("Content-Type","application/json; charset=UTF-8");}conn.setRequestProperty("Accept","application/json");
            if(!authorization.isEmpty())conn.setRequestProperty("Authorization",authorization);
            if(body!=null)try(OutputStream out=conn.getOutputStream()){out.write(body);}
            int code=conn.getResponseCode();if(code!=200){
                String reason="";
                try(InputStream stream=conn.getErrorStream();ByteArrayOutputStream buf=new ByteArrayOutputStream()){
                    byte[] b=new byte[1024];int n;
                    while(buf.size()<8192&&(n=stream.read(b))>0)buf.write(b,0,n);
                    reason=new JSONObject(buf.toString("UTF-8")).getJSONObject("error").optString("message");
                }catch(Exception ignored){}
                throw new Rejected(code,reason);
            }
            try(InputStream in=conn.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
                byte[] chunk=new byte[4096];int len;
                while((len=in.read(chunk))!=-1){
                    if(out.size()+len>120000)throw new Rejected(0);out.write(chunk,0,len);
                }
                if(body==null){
                    JSONArray rows=new JSONObject(out.toString("UTF-8")).getJSONArray("data"),ids=new JSONArray();
                    for(int i=0;i<rows.length()&&ids.length()<80;i++){
                        try{ids.put(ModelEndpoint.model(rows.getJSONObject(i).getString("id")));}catch(Exception ignored){}
                    }
                    return ids.toString();
                }
                JSONObject first=new JSONObject(out.toString("UTF-8")).getJSONArray("choices").getJSONObject(0).getJSONObject("message");
                if(first.has("tool_calls")||first.has("function_call")||!(first.get("content") instanceof String))throw new Rejected(0);
                String text=first.getString("content");
                if(text.length()>5000)throw new Rejected(0);
                return text;
            }
        }finally{conn.disconnect();}
    }
}
