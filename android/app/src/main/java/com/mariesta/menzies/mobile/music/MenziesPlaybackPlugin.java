package com.mariesta.menzies.mobile.music;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * Starts/stops {@link MusicPlaybackService} so Capgo NativeAudio can keep playing
 * with backgroundPlayback while the screen is locked.
 */
@CapacitorPlugin(
	name = "MenziesPlayback",
	permissions = {
		@Permission(
			alias = "notifications",
			strings = { Manifest.permission.POST_NOTIFICATIONS }
		)
	}
)
public class MenziesPlaybackPlugin extends Plugin {

	@PluginMethod
	public void start(PluginCall call) {
		if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
			if (
				ContextCompat.checkSelfPermission(getContext(), Manifest.permission.POST_NOTIFICATIONS) !=
				PackageManager.PERMISSION_GRANTED
			) {
				requestPermissionForAlias("notifications", call, "notificationPermResult");
				return;
			}
		}
		startService(call);
	}

	@PermissionCallback
	private void notificationPermResult(PluginCall call) {
		// Start anyway: FGS may still work; Capgo MediaSession notification needs the grant.
		startService(call);
	}

	private void startService(PluginCall call) {
		try {
			String title = call.getString("title", "Menzies Music");
			String artist = call.getString("artist", "Playing");
			Intent intent = new Intent(getContext(), MusicPlaybackService.class);
			intent.setAction(MusicPlaybackService.ACTION_START);
			intent.putExtra(MusicPlaybackService.EXTRA_TITLE, title);
			intent.putExtra(MusicPlaybackService.EXTRA_ARTIST, artist);
			ContextCompat.startForegroundService(getContext(), intent);
			JSObject ret = new JSObject();
			ret.put("running", true);
			call.resolve(ret);
		} catch (Exception e) {
			call.reject("Failed to start playback service: " + e.getMessage(), e);
		}
	}

	@PluginMethod
	public void stop(PluginCall call) {
		try {
			Intent intent = new Intent(getContext(), MusicPlaybackService.class);
			intent.setAction(MusicPlaybackService.ACTION_STOP);
			getContext().startService(intent);
			JSObject ret = new JSObject();
			ret.put("running", false);
			call.resolve(ret);
		} catch (Exception e) {
			call.reject("Failed to stop playback service: " + e.getMessage(), e);
		}
	}
}
