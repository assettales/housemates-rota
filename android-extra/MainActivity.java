package com.housemates.rota;

import android.os.Bundle;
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
    }
}
