package com.housemates.rota;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import com.capacitorjs.plugins.pushnotifications.MessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.Map;

// Data-only pushes (rota=1) are shown natively here, with no web code running, so they work
// as soon as Android starts this service, even if the app process was killed.
public class RotaMessagingService extends MessagingService {
    @Override
    public void onMessageReceived(RemoteMessage m) {
        Map<String, String> d = m.getData();
        if (d != null && "1".equals(d.get("rota"))) {
            try { show(d); } catch (Exception ignored) {}
            return;
        }
        super.onMessageReceived(m);
    }

    private void show(Map<String, String> d) {
        String title = d.get("title");
        String body = d.get("body");
        Context c = getApplicationContext();
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && nm != null) {
            NotificationChannel ch = new NotificationChannel("rota_alerts", "Clean Rota reminders", NotificationManager.IMPORTANCE_HIGH);
            ch.enableVibration(true);
            nm.createNotificationChannel(ch);
        }
        String t = title == null ? "Clean Rota" : title;
        String b = body == null ? "" : body;
        NotificationCompat.Builder nb = new NotificationCompat.Builder(c, "rota_alerts")
            .setSmallIcon(R.drawable.ic_stat_rota)
            .setColor(0xFF0D9488)
            .setContentTitle(t)
            .setContentText(b)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(b))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setAutoCancel(true);
        Intent i = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        if (i != null) {
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            for (Map.Entry<String, String> e : d.entrySet()) {
                if (e.getValue() != null) i.putExtra("rota_" + e.getKey(), e.getValue());
            }
            int fl = Build.VERSION.SDK_INT >= 23 ? (PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE) : PendingIntent.FLAG_UPDATE_CURRENT;
            nb.setContentIntent(PendingIntent.getActivity(c, 0, i, fl));
        }
        if (nm != null) nm.notify((int) (System.currentTimeMillis() & 0x7fffffff), nb.build());
    }
}
