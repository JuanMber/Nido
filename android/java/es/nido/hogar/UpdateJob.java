package es.nido.hogar;
import android.app.job.*;

public final class UpdateJob extends JobService {
    @Override public boolean onStartJob(JobParameters params) {
        Updates.check(this,false,()->jobFinished(params,false));
        return true;
    }
    @Override public boolean onStopJob(JobParameters params) { return false; }
}
