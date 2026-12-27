package kr.ohucollect.day;

import android.app.NotificationManager;
import android.content.Context;
import android.content.SharedPreferences;

final class PushNotifications {
    static final String ACTION = "kr.ohucollect.day.OPEN_PROPOSAL_NOTIFICATION";
    static final String CHANNEL = "danduri_proposals";

    static SharedPreferences settings(Context context) {
        return context.getSharedPreferences("danduri_push", Context.MODE_PRIVATE);
    }

    static boolean allowed(Context context) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        return manager != null && manager.areNotificationsEnabled();
    }

    static void updateScope(Context context, String scope) {
        if (!scope.equals(settings(context).getString("space", ""))) {
            settings(context).edit().putString("space", scope).apply();
            NotificationManager manager = context.getSystemService(NotificationManager.class);
            if (manager != null) manager.cancelAll();
        }
    }
}
