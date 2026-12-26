package es.nido.hogar;
import android.content.*;
import android.content.pm.PackageInstaller;

public final class InstallResult extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent result) {
        int status = result.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        MainActivity a = MainActivity.foreground();
        SharedPreferences.Editor state=Updates.prefs(c).edit().remove("pendingAt");
        if(status==PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent confirm = result.getParcelableExtra(Intent.EXTRA_INTENT);
            if(a!=null && confirm!=null) {
                try {
                    state.putString("message","Esperando confirmación de Android").apply();
                    a.startActivity(confirm);
                    return;
                } catch(ActivityNotFoundException ignored){}
            }
            int id=result.getIntExtra(PackageInstaller.EXTRA_SESSION_ID,-1);
            if(id>=0) try { c.getPackageManager().getPackageInstaller().abandonSession(id); }
            catch(RuntimeException ignored){}
            state.putLong("last",0).putString("message","Abre Nido para confirmar la actualización.").apply();
            return;
        }
        String text=status==PackageInstaller.STATUS_SUCCESS?"Nido se ha actualizado.":"Instalación cancelada o rechazada por Android. Puedes intentarlo de nuevo en Ajustes.";
        state.putString("message",text).apply();
        if(a!=null) a.message(text);
    }
}
