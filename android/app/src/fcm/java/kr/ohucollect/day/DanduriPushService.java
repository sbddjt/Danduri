package kr.ohucollect.day;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.messaging.FirebaseMessaging;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.Map;
import java.util.function.Consumer;

public final class DanduriPushService extends FirebaseMessagingService {
    static boolean configured() {
        return !BuildConfig.FIREBASE_APP_ID.isEmpty() && !BuildConfig.FIREBASE_API_KEY.isEmpty()
                && !BuildConfig.FIREBASE_PROJECT.isEmpty() && !BuildConfig.FIREBASE_SENDER.isEmpty();
    }

    static void token(Context context, Consumer<String> callback) {
        if (!configured() || !PushNotifications.allowed(context)) { callback.accept(""); return; }
        try {
            if (FirebaseApp.getApps(context).isEmpty())
                FirebaseApp.initializeApp(context, new FirebaseOptions.Builder()
                        .setApplicationId(BuildConfig.FIREBASE_APP_ID).setApiKey(BuildConfig.FIREBASE_API_KEY)
                        .setProjectId(BuildConfig.FIREBASE_PROJECT).setGcmSenderId(BuildConfig.FIREBASE_SENDER).build());
            FirebaseMessaging.getInstance().getToken().addOnCompleteListener(result ->
                    callback.accept(result.isSuccessful() ? result.getResult() : ""));
        } catch (IllegalStateException | IllegalArgumentException error) {
            callback.accept("");
        }
    }

    @Override public void onMessageReceived(RemoteMessage message) {
        Map<String, String> data = message.getData();
        String id = data.getOrDefault("id", "");
        String proposal = data.getOrDefault("proposal", "");
        String space = data.getOrDefault("space", "");
        String kind = data.getOrDefault("kind", "");
        if (!id.matches("[a-f0-9]{24}") || !proposal.matches("[a-f0-9]{64}")
                || !space.matches("[a-zA-Z0-9-]{2,80}") || !PushNotifications.allowed(this)
                || !space.equals(PushNotifications.settings(this).getString("space", ""))) return;
        long expires;
        long now = System.currentTimeMillis();
        try {
            expires = Long.parseLong(data.getOrDefault("expires", "0"));
            if (expires <= now) return;
        } catch (NumberFormatException error) { return; }
        String text;
        switch (kind) {
            case "proposal.new": text = "함께 가고 싶은 곳이 생겼어요"; break;
            case "proposal.accepted": text = "우리 둘 다 가고 싶은 곳이 생겼어요!"; break;
            case "feedback.new": text = "새 오류 및 개선 의견이 도착했어요"; break;
            default: return;
        }
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager == null) return;
        SharedPreferences receipts = getSharedPreferences("danduri_push_receipts", MODE_PRIVATE);
        if (receipts.getLong(id, 0) > now) return;
        manager.createNotificationChannel(new NotificationChannel(PushNotifications.CHANNEL, "단둘이 장소 제안",
                NotificationManager.IMPORTANCE_DEFAULT));
        Intent open = new Intent(this, MapActivity.class).setAction(PushNotifications.ACTION)
                .setData(Uri.parse(kind.equals("feedback.new") ? "danduri-push://feedback" :
                        "danduri-push://proposal/" + space + "/" + proposal))
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent tap = PendingIntent.getActivity(this, 0, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification notification = new Notification.Builder(this, PushNotifications.CHANNEL)
                .setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle("단둘이")
                .setContentText(text).setContentIntent(tap).setAutoCancel(true)
                .setVisibility(Notification.VISIBILITY_PRIVATE).setOnlyAlertOnce(true).build();
        manager.notify(id, 1, notification);
        SharedPreferences.Editor editor = receipts.edit();
        receipts.getAll().forEach((key, value) -> {
            if (value instanceof Long && (Long)value <= now) editor.remove(key);
        });
        editor.putLong(id, expires).apply();
    }
}
