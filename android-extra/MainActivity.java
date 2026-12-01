package com.housemates.rota;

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
        // Phones with a large system font size otherwise inflate all app text.
        try {
            WebView wv = getBridge().getWebView();
            if (wv != null) wv.getSettings().setTextZoom(100);
        } catch (Exception ignored) {}
        tintStatusBar();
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
