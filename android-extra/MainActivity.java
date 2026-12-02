package com.housemates.rota;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Intent;
import android.content.res.Configuration;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(BatteryPlugin.class);
        super.onCreate(savedInstanceState);
        BatteryPlugin.stashTap(getIntent());
        // Phones with a large system font size otherwise inflate all app text.
        try {
            WebView wv = getBridge().getWebView();
            if (wv != null) wv.getSettings().setTextZoom(100);
        } catch (Exception ignored) {}
        tintStatusBar();
        makeChannel();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        BatteryPlugin.stashTap(intent);
    }

    // High-importance channel so reminders pop up and sound even when the app is closed.
    private void makeChannel() {
        try {
            if (Build.VERSION.SDK_INT >= 26) {
                NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
                if (nm != null) {
                    NotificationChannel ch = new NotificationChannel("rota_alerts", "Clean Rota reminders", NotificationManager.IMPORTANCE_HIGH);
                    ch.setDescription("Reminders, swaps and updates");
                    ch.enableVibration(true);
                    nm.createNotificationChannel(ch);
                }
            }
        } catch (Exception ignored) {}
    }

    // Status bar takes the app's own background so there is no seam at the top.
    private void tintStatusBar() {
        try {
            boolean dark = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
            Window w = getWindow();
            w.setStatusBarColor(dark ? 0xFF0C1917 : 0xFFF1FAF8);
            if (Build.VERSION.SDK_INT >= 23) {
                View d = w.getDecorView();
                int f = d.getSystemUiVisibility();
                d.setSystemUiVisibility(dark ? (f & ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR) : (f | View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR));
            }
        } catch (Exception ignored) {}
    }
}
