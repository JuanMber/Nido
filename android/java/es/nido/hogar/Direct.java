package es.nido.hogar;

import android.app.*;
import android.content.*;
import android.content.pm.*;
import android.webkit.*;
import android.widget.*;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;

final class Direct {
    private final Activity host;
    private final WebView web;
    private final Vault vault;
    private final Samsung tv;
    private final ExecutorService queue=Executors.newSingleThreadExecutor();
    private volatile boolean closed;
    Direct(Activity a,WebView w){ host=a;web=w;vault=new Vault(a);tv=new Samsung(vault); }
    void close(){closed=true;queue.execute(tv::close);queue.shutdown();}
    private void reply(int id,Object result,String error){
        host.runOnUiThread(()->{
            if(closed)return;
            String value=result==null?"null":result.toString();
            web.evaluateJavascript("window.nidoReply?.("+id+","+JSONObject.quote(value)+","+JSONObject.quote(error)+")",null);
        });
    }
    private void pick(int id){
        PackageManager pm=host.getPackageManager();
        List<ResolveInfo> apps=pm.queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER),0);
        apps.sort(new ResolveInfo.DisplayNameComparator(pm));
        List<String> names=new ArrayList<>(),pkgs=new ArrayList<>();
        for(ResolveInfo info:apps){
            String pkg=info.activityInfo.packageName;
            if(pkg.equals(host.getPackageName())||pkgs.contains(pkg))continue;
            names.add(info.loadLabel(pm).toString());pkgs.add(pkg);
        }
        new AlertDialog.Builder(host).setTitle("Añadir acceso a una app")
            .setItems(names.toArray(new String[0]),(dialog,i)->{
                try{
                    String pkg=pkgs.get(i);
                    vault.prefs.edit().putBoolean("app:"+pkg,true).apply();
                    reply(id,new JSONObject().put("kind","app").put("pkg",pkg).put("name",names.get(i)),"");
                }catch(Exception e){reply(id,null,"No se pudo guardar el acceso.");}
            }).setOnCancelListener(d->reply(id,null,"")).show();
    }
    private void askKey(int id){
        EditText key=new EditText(host);
        key.setHint("Clave API de Govee");
        key.setInputType(129);
        key.setImportantForAutofill(android.view.View.IMPORTANT_FOR_AUTOFILL_NO);
        new AlertDialog.Builder(host).setTitle("Vincular Govee")
            .setMessage("Pega la clave API de Govee Home. Se guarda cifrada en este móvil y solo se envía a Govee.")
            .setView(key).setNegativeButton("Cancelar",(d,i)->reply(id,null,""))
            .setOnCancelListener(d->reply(id,null,""))
            .setPositiveButton("Vincular",(d,i)->{
                String value=key.getText().toString().trim();key.setText("");
                queue.execute(()->{
                    try{
                        JSONArray list=Lights.list(value);
                        vault.save("govee",value);
                        reply(id,list,"");
                    }catch(Exception e){reply(id,null,"Comprueba la clave de Govee y tu conexión a Internet.");}
                });
            }).show();
    }
    @JavascriptInterface public void request(int id,String action,String args){
        if(closed||args==null||args.length()>8192)return;
        if("pick".equals(action)||"link".equals(action)){
            host.runOnUiThread(()->{
                if(closed)return;
                if("pick".equals(action))pick(id);else askKey(id);
            });
            return;
        }
        queue.execute(()->{
            if(closed)return;
            try{
                JSONObject d=new JSONObject(args);
                String ip=d.optString("ip"),pkg=d.optString("pkg");
                Object result=null;
                switch(action){
                    case "find": result=Lights.find(host);break;
                    case "tv": tv.use(ip,d.optString("key"));break;
                    case "lan": Lights.lan(ip,d.getString("cmd"),d.getInt("n"));break;
                    case "list": result=Lights.list(vault.read("govee"));break;
                    case "cloud": Lights.control(vault.read("govee"),d,d.getString("cmd"),d.getInt("n"));break;
                    case "unlink":vault.prefs.edit().remove("govee").apply();break;
                    case "forget":
                        if("tv".equals(d.optString("kind"))){tv.close();vault.prefs.edit().remove("tv:"+ip).apply();}
                        if(!pkg.isEmpty())vault.prefs.edit().remove("app:"+pkg).apply();
                        break;
                    case "open":
                        if(!vault.prefs.getBoolean("app:"+pkg,false))throw new SecurityException();
                        Intent launch=host.getPackageManager().getLaunchIntentForPackage(pkg);
                        if(launch==null)throw new ActivityNotFoundException();
                        host.startActivity(launch);break;
                    default:throw new SecurityException();
                }
                reply(id,result,"");
            }catch(Exception e){
                String msg="Revisa que el móvil y el aparato estén en la misma red wifi.";
                if("tv".equals(action))msg="No se ha podido enlazar. Enciende la TV, revisa su IP y acepta Nido en pantalla. Si cambió el televisor, elimina el mando y vuelve a vincularlo.";
                if("list".equals(action)||"cloud".equals(action))msg="Govee no confirmó la petición. Revisa la conexión y la clave API.";
                if("open".equals(action))msg="No se pudo abrir la app. Vuelve a añadir el acceso.";
                reply(id,null,msg);
            }
        });
    }
}
