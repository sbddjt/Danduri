package kr.ohucollect.day;

import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.os.IBinder;
import java.util.function.Consumer;

public final class DanduriPushService extends Service {
    static boolean configured() { return false; }
    static void token(Context context, Consumer<String> callback) { callback.accept(""); }
    @Override public IBinder onBind(Intent intent) { return null; }
}
