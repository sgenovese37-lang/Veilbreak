package it.veilbreak.gioco;

import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebView;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;

// Schermo intero: niente barra di stato né barra di navigazione (riappaiono scorrendo dal bordo),
// il gioco arriva fino ai bordi anche accanto alla fotocamera. Gli spazi occupati dalla fotocamera
// vengono passati alla pagina come variabili CSS (--cut-top, --cut-right, --cut-bottom, --cut-left).
public class MainActivity extends BridgeActivity {
    private Insets cutout = Insets.NONE;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        View root = getWindow().getDecorView();
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
            cutout = insets.getInsets(WindowInsetsCompat.Type.displayCutout());
            sendCutout();
            return ViewCompat.onApplyWindowInsets(v, insets);
        });
        hideSystemBars();
    }

    @Override
    public void onResume() {
        super.onResume();
        hideSystemBars();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            hideSystemBars();
            sendCutout();
        }
    }

    private void hideSystemBars() {
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        controller.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        controller.hide(WindowInsetsCompat.Type.systemBars());
    }

    // Spazi della fotocamera in pixel CSS; ripetuto dopo un attimo perché la pagina potrebbe non essere ancora pronta.
    private void sendCutout() {
        if (getBridge() == null) return;
        WebView web = getBridge().getWebView();
        if (web == null) return;
        float d = getResources().getDisplayMetrics().density;
        String js = "(function(){var s=document.documentElement.style;"
            + "s.setProperty('--cut-top','" + Math.round(cutout.top / d) + "px');"
            + "s.setProperty('--cut-right','" + Math.round(cutout.right / d) + "px');"
            + "s.setProperty('--cut-bottom','" + Math.round(cutout.bottom / d) + "px');"
            + "s.setProperty('--cut-left','" + Math.round(cutout.left / d) + "px');})();";
        web.post(() -> web.evaluateJavascript(js, null));
        web.postDelayed(() -> web.evaluateJavascript(js, null), 1500);
    }
}
