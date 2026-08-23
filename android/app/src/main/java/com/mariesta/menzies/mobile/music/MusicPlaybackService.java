package com.mariesta.menzies.mobile.music;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import androidx.core.app.NotificationCompat;

/**
 * Media-playback foreground service so Android keeps the process alive while Capgo
 * NativeAudio plays with backgroundPlayback enabled (screen off / app backgrounded).
 *
 * Capgo posts its own MediaSession notification for transport controls; this service
 * notification is a low-importance keep-alive required by FOREGROUND_SERVICE_MEDIA_PLAYBACK.
 */
public class MusicPlaybackService extends Service {
	public static final String ACTION_START = "com.mariesta.menzies.mobile.music.START_PLAYBACK";
	public static final String ACTION_STOP = "com.mariesta.menzies.mobile.music.STOP_PLAYBACK";
	public static final String EXTRA_TITLE = "title";
	public static final String EXTRA_ARTIST = "artist";

	private static final String CHANNEL_ID = "menzies_media_playback";
	private static final int NOTIFICATION_ID = 2101;

	@Override
	public void onCreate() {
		super.onCreate();
		createChannel();
	}

	@Override
	public int onStartCommand(Intent intent, int flags, int startId) {
		if (intent != null && ACTION_STOP.equals(intent.getAction())) {
			stopForeground(STOP_FOREGROUND_REMOVE);
			stopSelf();
			return START_NOT_STICKY;
		}

		String title = intent != null ? intent.getStringExtra(EXTRA_TITLE) : null;
		String artist = intent != null ? intent.getStringExtra(EXTRA_ARTIST) : null;
		if (title == null || title.isEmpty()) title = "Menzies Music";
		if (artist == null) artist = "Playing";

		Notification notification = buildNotification(title, artist);
		if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
			startForeground(
				NOTIFICATION_ID,
				notification,
				ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
			);
		} else {
			startForeground(NOTIFICATION_ID, notification);
		}
		return START_STICKY;
	}

	@Override
	public IBinder onBind(Intent intent) {
		return null;
	}

	private void createChannel() {
		if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
		NotificationChannel channel = new NotificationChannel(
			CHANNEL_ID,
			"Background playback",
			NotificationManager.IMPORTANCE_LOW
		);
		channel.setDescription("Keeps music playing when the screen is off");
		channel.setShowBadge(false);
		NotificationManager nm = getSystemService(NotificationManager.class);
		if (nm != null) nm.createNotificationChannel(channel);
	}

	private Notification buildNotification(String title, String artist) {
		Intent launch = getPackageManager().getLaunchIntentForPackage(getPackageName());
		PendingIntent contentIntent = null;
		if (launch != null) {
			launch.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
			int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
			if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
				piFlags |= PendingIntent.FLAG_IMMUTABLE;
			}
			contentIntent = PendingIntent.getActivity(this, 0, launch, piFlags);
		}

		NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
			.setSmallIcon(android.R.drawable.ic_media_play)
			.setContentTitle(title)
			.setContentText(artist)
			.setOngoing(true)
			.setOnlyAlertOnce(true)
			.setCategory(NotificationCompat.CATEGORY_TRANSPORT)
			.setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
			.setPriority(NotificationCompat.PRIORITY_LOW)
			.setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE);

		if (contentIntent != null) {
			builder.setContentIntent(contentIntent);
		}
		return builder.build();
	}
}
