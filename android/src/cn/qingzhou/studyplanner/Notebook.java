package cn.qingzhou.studyplanner;

import android.content.ContentResolver;
import android.net.Uri;
import android.util.AtomicFile;
import java.io.*;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

/** File IO runs on one worker. Only a user-selected document may cross the sandbox. */
final class Notebook {
    static final int EXPORT_LIMIT=4_000_000;
    private static final int MIRROR_LIMIT=12_000_000;
    private final AtomicFile journal;
    private final AtomicFile outbox;
    private final AtomicFile beforeLocal,beforeCloud;
    private final ContentResolver resolver;

    Notebook(File dir, ContentResolver resolver) {
        journal = new AtomicFile(new File(dir,"study-local.v1"));
        outbox = new AtomicFile(new File(dir,"pending-backup.json"));
        this.resolver=resolver;
        beforeLocal=new AtomicFile(new File(dir,"before-local.v1"));
        beforeCloud=new AtomicFile(new File(dir,"before-cloud.v1"));
    }
    private static String read(InputStream input,int max) throws IOException {
        if(input==null) throw new IOException("No document selected");
        try(InputStream in=input; ByteArrayOutputStream bytes=new ByteArrayOutputStream()) {
            byte[] part=new byte[16384];
            int n;
            while((n=in.read(part))!=-1) {
                if(n+bytes.size()>max)throw new IOException("Document exceeds limit");
                bytes.write(part,0,n);
            }
            String s=bytes.toString("UTF-8");
            return s.startsWith("\uFEFF") ? s.substring(1) : s;
        }
    }
    private static void commit(AtomicFile file,byte[] body) throws Exception {
        FileOutputStream out=file.startWrite();
        try{ out.write(body); file.finishWrite(out); }
        catch(Exception e){file.failWrite(out);throw e;}
    }
    private static void checkDocument(Uri uri) throws IOException {
        if(uri==null || !ContentResolver.SCHEME_CONTENT.equals(uri.getScheme()))
            throw new IOException("Only an Android content URI is accepted");
    }
    String load() throws Exception {
        try{return read(journal.openRead(),MIRROR_LIMIT);}
        catch(FileNotFoundException e){return "";}
    }
    void archiveLegacy(String original) throws Exception{
        byte[] data=original.getBytes(StandardCharsets.UTF_8);
        if(data.length>MIRROR_LIMIT)throw new IOException("archive size");
        String name="pre-mapping-"+java.util.UUID.randomUUID()+".v1";
        AtomicFile target=new AtomicFile(new File(journal.getBaseFile().getParentFile(),name));
        commit(target,data);
        if(!original.equals(read(target.openRead(),MIRROR_LIMIT)))throw new IOException("archive mismatch");
    }
    void mirror(String raw) throws Exception {
        byte[] body=raw.getBytes(StandardCharsets.UTF_8);
        if(body.length>MIRROR_LIMIT || !new JSONObject(raw).has("items"))
            throw new IOException("Invalid journal");
        commit(journal,body);
    }
    String pick(Uri uri) throws Exception {
        checkDocument(uri);
        // The shared JS schema validates each key before any state is changed.
        return read(resolver.openInputStream(uri),EXPORT_LIMIT);
    }
    void stage(String raw) throws Exception {
        byte[] buf=raw.getBytes(StandardCharsets.UTF_8);
        if(buf.length>EXPORT_LIMIT)throw new IOException("Export exceeds limit");
        JSONObject backup=new JSONObject(raw);
        if(!"qingzhou.study/1".equals(backup.optString("format")) || backup.optJSONObject("data")==null)
            throw new IOException("Bad export");
        commit(outbox,buf);
    }
    synchronized void snapshot(boolean local,String raw) throws Exception{
        AtomicFile f=local?beforeLocal:beforeCloud;
        if(f.getBaseFile().isFile())return;
        byte[] bytes=raw.getBytes(StandardCharsets.UTF_8);
        if(bytes.length>EXPORT_LIMIT)throw new IOException("Snapshot too large");
        commit(f,bytes);
    }
    boolean hasSnapshot(boolean local){return (local?beforeLocal:beforeCloud).getBaseFile().isFile();}
    synchronized String before(boolean local) throws IOException{
        return read((local?beforeLocal:beforeCloud).openRead(),EXPORT_LIMIT);
    }
    void release(){outbox.delete();}
    void save(Uri uri) throws Exception {
        checkDocument(uri);
        byte[] buf=read(outbox.openRead(),EXPORT_LIMIT).getBytes(StandardCharsets.UTF_8);
        if(buf.length==0)throw new IOException("Empty export");
        try(OutputStream out=resolver.openOutputStream(uri,"wt")){
            if(out==null)throw new IOException("No file provider");
            out.write(buf);out.flush();
        }
    }
}
