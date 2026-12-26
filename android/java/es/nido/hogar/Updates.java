package es.nido.hogar;

import android.app.PendingIntent;
import android.app.job.*;
import android.content.*;
import android.content.pm.*;
import android.os.*;
import org.json.*;
import java.io.*;
import java.net.*;
import java.security.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;

final class Updates {
    private static final Handler ui=new Handler(Looper.getMainLooper());
    private static final ExecutorService worker=Executors.newSingleThreadExecutor();
    private static final AtomicBoolean checking=new AtomicBoolean(false);
    private static final int JOB=404, MAX_APK=48*1024*1024;
    private static final long HOUR=3600000L;
    static SharedPreferences prefs(Context c){ return c.getSharedPreferences("updates",Context.MODE_PRIVATE); }
    static boolean automatic(Context c){ return prefs(c).getBoolean("automatic",true); }

    static void schedule(Context c) {
        JobScheduler jobs=c.getSystemService(JobScheduler.class);
        if (!automatic(c)) { jobs.cancel(JOB); return; }
        if(jobs.getPendingJob(JOB)!=null) return;
        try {
            jobs.schedule(new JobInfo.Builder(JOB,new ComponentName(c,UpdateJob.class))
                .setPeriodic(24*HOUR).setPersisted(true)
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).build());
        } catch(RuntimeException ignored) { /* onResume still checks for releases */ }
    }

    static void check(Context context,boolean manual,Runnable finished) {
        Context c=context.getApplicationContext();
        long elapsed=System.currentTimeMillis()-prefs(c).getLong("last",0);
        if((!manual && (!automatic(c)||(elapsed>=0 && elapsed<6*HOUR))) || !checking.compareAndSet(false,true)){
            if(manual && MainActivity.foreground()!=null) MainActivity.foreground().message("Ya hay una comprobación en curso.");
            if(finished!=null) ui.post(finished);
            return;
        }
        worker.execute(()->{
            String result;
            try { result=run(c,manual); }
            catch(FileNotFoundException e) { result="No hay una versión pública disponible en GitHub. Comprueba el repositorio."; }
            catch(SecurityException e) { result="No se pudo verificar el APK o Android denegó el permiso. Instalación detenida."; }
            catch(Exception e) { result="No se ha podido actualizar. Comprueba la red y vuelve a intentarlo."; }
            finally { checking.set(false); }
            String text=result;
            prefs(c).edit().putString("message",text).apply();
            ui.post(()->{
                MainActivity a=MainActivity.foreground();
                if(a!=null && (manual || text.startsWith("Versión"))) a.message(text);
                if(finished!=null) finished.run();
            });
        });
    }

    private static String run(Context c,boolean manual) throws Exception {
        SharedPreferences store=prefs(c);
        long now=System.currentTimeMillis();
        long pending=now-store.getLong("pendingAt",0);
        if(pending>=0&&pending<120000) return "Android está procesando la instalación.";
        String root="https://api.github.com/repos/"+BuildInfo.REPO+"/releases/";
        ByteArrayOutputStream body=new ByteArrayOutputStream();
        download(root+"latest","application/vnd.github+json",body,1024*1024,null);
        JSONObject release=new JSONObject(body.toString("UTF-8"));
        if(release.getBoolean("draft")||release.getBoolean("prerelease")) throw new SecurityException();
        String tag=release.getString("tag_name");
        int code=Version.code(tag);
        if(code<0) throw new SecurityException();
        PackageManager pm=c.getPackageManager();
        PackageInfo own=pm.getPackageInfo(c.getPackageName(),PackageManager.GET_SIGNING_CERTIFICATES);
        if(code<=own.getLongVersionCode()){
            store.edit().putLong("last",now).remove("pendingAt").apply();
            return "Nido "+BuildInfo.VERSION+" está al día.";
        }
        JSONArray assets=release.getJSONArray("assets");
        JSONObject apk=null;
        for(int i=0;i<assets.length();i++){
            JSONObject item=assets.getJSONObject(i);
            if("Nido.apk".equals(item.getString("name")) && "uploaded".equals(item.getString("state"))) apk=item;
        }
        if(apk==null) return "Versión "+tag+" pendiente de publicación del APK.";
        long size=apk.getLong("size");
        if(size<1 || size>MAX_APK) throw new SecurityException();
        File file=new File(c.getCacheDir(),"candidate.apk");
        try {
            MessageDigest sha=MessageDigest.getInstance("SHA-256");
            try(OutputStream out=new FileOutputStream(file)){
                download(root+"assets/"+apk.getLong("id"),"application/octet-stream",out,(int)size,sha);
            }
            String digest=apk.isNull("digest")?"":apk.getString("digest");
            if(file.length()!=size || (!digest.isEmpty() && !digest.equals("sha256:"+hex(sha.digest()))))
                throw new SecurityException();
            PackageInfo candidate=pm.getPackageArchiveInfo(file.getPath(),PackageManager.GET_SIGNING_CERTIFICATES);
            if(candidate==null || !own.packageName.equals(candidate.packageName)
                || candidate.getLongVersionCode()!=code || !tag.equals("v"+candidate.versionName)
                || candidate.signingInfo==null || own.signingInfo==null
                || candidate.signingInfo.getApkContentsSigners().length!=1
                || own.signingInfo.getApkContentsSigners().length!=1
                || !candidate.signingInfo.getApkContentsSigners()[0].equals(own.signingInfo.getApkContentsSigners()[0]))
                throw new SecurityException();
            if(!manual&&!automatic(c))return "Actualización automática desactivada.";
            if(!pm.canRequestPackageInstalls()){
                store.edit().putLong("last",now).apply();
                ui.post(()->{
                    MainActivity active=MainActivity.foreground();
                    if(active!=null)active.askPermission();
                    else store.edit().putLong("last",0).apply();
                });
                return "Versión "+tag+" disponible. Falta el permiso de instalación.";
            }
            if(Build.VERSION.SDK_INT<31 && MainActivity.foreground()==null){
                store.edit().putLong("last",0).apply();
                return "Versión "+tag+" disponible al abrir Nido.";
            }
            store.edit().putLong("last",now).putLong("pendingAt",now).apply();
            try { install(c,file); }
            catch(Exception e){ store.edit().remove("pendingAt").remove("last").apply(); throw e; }
            return "Versión "+tag+" verificada. Instalando…";
        } finally { file.delete(); }
    }

    private static void download(String endpoint,String accept,OutputStream out,int limit,MessageDigest sha)
        throws IOException {
        URL url=new URL(endpoint);
        for(int redirect=0;redirect<5;redirect++){
            if(!"https".equals(url.getProtocol()) || !Version.trustedHost(url.getHost())
                || url.getUserInfo()!=null || (url.getPort()!=-1 && url.getPort()!=443)) throw new SecurityException();
            HttpURLConnection conn=(HttpURLConnection)url.openConnection();
            try {
                conn.setInstanceFollowRedirects(false);
                conn.setConnectTimeout(12000);
                conn.setReadTimeout(25000);
                conn.setRequestProperty("Accept",accept);
                conn.setRequestProperty("User-Agent","Nido-Android/"+BuildInfo.VERSION);
                int http=conn.getResponseCode();
                if(http==404)throw new FileNotFoundException();
                if(http==301||http==302||http==303||http==307||http==308){
                    url=new URL(url,conn.getHeaderField("Location"));
                    continue;
                }
                if(http!=200) throw new IOException("HTTP "+http);
                try(InputStream in=conn.getInputStream()){
                    byte[] buf=new byte[32768];
                    int n,total=0;
                    while((n=in.read(buf))!=-1) {
                        total+=n;
                        if(total>limit)throw new IOException("Respuesta demasiado grande");
                        if(sha!=null)sha.update(buf,0,n);
                        out.write(buf,0,n);
                    }
                }
                return;
            } finally { conn.disconnect(); }
        }
        throw new IOException("Demasiadas redirecciones");
    }

    private static String hex(byte[] bytes) {
        StringBuilder text=new StringBuilder();
        for(byte b:bytes)text.append(String.format(java.util.Locale.ROOT,"%02x",b&255));
        return text.toString();
    }

    private static void install(Context c,File apk) throws IOException {
        PackageInstaller installer=c.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params=new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(c.getPackageName());
        params.setSize(apk.length());
        if(Build.VERSION.SDK_INT>=31)
            params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        int sessionId=installer.createSession(params);
        boolean committed=false;
        try(PackageInstaller.Session session=installer.openSession(sessionId)){
            try(InputStream in=new FileInputStream(apk);OutputStream out=session.openWrite("base.apk",0,apk.length())){
                byte[] buf=new byte[32768];
                int n;
                while((n=in.read(buf))!=-1)out.write(buf,0,n);
                session.fsync(out);
            }
            Intent reply=new Intent(c,InstallResult.class);
            int flags=PendingIntent.FLAG_UPDATE_CURRENT;
            if(Build.VERSION.SDK_INT>=31) flags|=PendingIntent.FLAG_MUTABLE;
            session.commit(PendingIntent.getBroadcast(c,sessionId,reply,flags).getIntentSender());
            committed=true;
        } finally { if(!committed)installer.abandonSession(sessionId); }
    }
}
