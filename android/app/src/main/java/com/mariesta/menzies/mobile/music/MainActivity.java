package com.mariesta.menzies.mobile.music;

import android.os.Bundle;
import android.view.View;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

/**
 * Immersive sticky system navigation: hide the nav / gesture bar by default.
 * Swipe from the edge temporarily reveals it; it auto-hides again.
 * Status bar stays visible so the WebView AppBar can keep top safe padding.
 */
public class MainActivity extends BridgeActivity {
	@Override
	public void onCreate(Bundle savedInstanceState) {
		registerPlugin(MenziesPlaybackPlugin.class);
		super.onCreate(savedInstanceState);
		applyImmersiveNavigation();
	}

	@Override
	public void onWindowFocusChanged(boolean hasFocus) {
		super.onWindowFocusChanged(hasFocus);
		if (hasFocus) {
			applyImmersiveNavigation();
		}
	}

	private void applyImmersiveNavigation() {
		View decor = getWindow().getDecorView();
		WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(getWindow(), decor);
		if (controller == null) {
			return;
		}
		// Transient reveal on swipe, then auto-hide (immersive sticky).
		controller.setSystemBarsBehavior(
			WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
		);
		controller.hide(WindowInsetsCompat.Type.navigationBars());
	}
}
