package com.vidyalayam.school;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.graphics.Color;
import android.os.Build;
import android.os.PowerManager;
import android.util.Log;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.Calendar;

/**
 * Background Alarm Receiver for Vidyalayam.
 * Delivers Admin-configured routine notifications on time even when the app is closed.
 * Reads enabled flag, hour, minute, title, and body from SharedPreferences synced by the web app.
 * Note: evening_06pm is disabled by default unless explicitly enabled by Admin.
 */
public class NotificationAlarmReceiver extends BroadcastReceiver {

    private static final String TAG = "VidyalayamAlarm";
    public static final String PREFS_NAME = "vidyalayam_auto_notif_prefs";

    public static final String ACTION_ROUTINE_NOTIFICATION = "com.vidyalayam.school.ROUTINE_NOTIFICATION";
    public static final String EXTRA_SLOT = "extra_notification_slot";

    public static final String SLOT_MORNING_06AM = "morning_06am";
    public static final String SLOT_AFTERNOON_02PM = "afternoon_02pm";
    public static final String SLOT_EVENING_06PM = "evening_06pm";

    public static final int REQ_CODE_06AM = 2001;
    public static final int REQ_CODE_02PM = 2002;
    public static final int REQ_CODE_06PM = 2003;

    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null) return;

        String action = intent.getAction();
        Log.d(TAG, "NotificationAlarmReceiver received action: " + action);

        PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
        PowerManager.WakeLock wakeLock = null;
        if (pm != null) {
            wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "vidyalayam:routine_alarm_wakelock");
            wakeLock.acquire(10000);
        }

        try {
            if (Intent.ACTION_BOOT_COMPLETED.equals(action) ||
                Intent.ACTION_MY_PACKAGE_REPLACED.equals(action) ||
                "android.intent.action.QUICKBOOT_POWERON".equals(action) ||
                "com.htc.intent.action.QUICKBOOT_POWERON".equals(action)) {
                scheduleAllRoutineAlarms(context);
                return;
            }

            if (ACTION_ROUTINE_NOTIFICATION.equals(action)) {
                String slot = intent.getStringExtra(EXTRA_SLOT);
                if (slot == null) return;

                if (!isSlotEnabled(context, slot)) {
                    Log.d(TAG, "Slot " + slot + " is disabled by Admin. Cancelling and skipping.");
                    cancelRoutineAlarm(context, slot);
                    return;
                }

                dispatchSlotNotification(context, slot);

                // Re-arm for tomorrow using the latest Admin-configured time
                int hour = getSlotHour(context, slot);
                int minute = getSlotMinute(context, slot);
                scheduleRoutineAlarm(context, slot, hour, minute);
            }
        } catch (Exception e) {
            Log.e(TAG, "Error handling alarm event", e);
        } finally {
            if (wakeLock != null && wakeLock.isHeld()) {
                try {
                    wakeLock.release();
                } catch (Exception ignored) {}
            }
        }
    }

    /**
     * Save Admin-configured schedule JSON from JS bridge and immediately re-sync all alarms.
     */
    public static void saveConfigAndReschedule(Context context, String configJson) {
        if (context == null || configJson == null || configJson.trim().isEmpty()) return;
        try {
            JSONObject root = new JSONObject(configJson);
            JSONArray slots = root.optJSONArray("slots");
            if (slots == null) return;

            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            SharedPreferences.Editor editor = prefs.edit();

            for (int i = 0; i < slots.length(); i++) {
                JSONObject item = slots.optJSONObject(i);
                if (item == null) continue;
                String slot = item.optString("slot", "");
                if (slot.isEmpty()) continue;

                boolean enabled = item.optBoolean("enabled", getDefaultEnabled(slot));
                int hour = clamp(item.optInt("hour", getDefaultHour(slot)), 0, 23);
                int minute = clamp(item.optInt("minute", getDefaultMinute(slot)), 0, 59);
                String title = item.optString("title", "");
                String body = item.optString("body", "");

                editor.putBoolean(slot + "_enabled", enabled);
                editor.putInt(slot + "_hour", hour);
                editor.putInt(slot + "_minute", minute);
                if (!title.isEmpty()) editor.putString(slot + "_title", title);
                if (!body.isEmpty()) editor.putString(slot + "_body", body);
            }

            editor.apply();
            scheduleAllRoutineAlarms(context);
            Log.d(TAG, "Auto notification schedule synced from Admin config.");
        } catch (Exception e) {
            Log.e(TAG, "Failed to parse auto notification config JSON", e);
        }
    }

    private static int clamp(int value, int min, int max) {
        return Math.max(min, Math.min(max, value));
    }

    private static boolean getDefaultEnabled(String slot) {
        // Evening school bulletin notification is OFF by default
        if (SLOT_EVENING_06PM.equals(slot)) return false;
        if (SLOT_MORNING_06AM.equals(slot)) return true;
        if (SLOT_AFTERNOON_02PM.equals(slot)) return true;
        return false;
    }

    private static int getDefaultHour(String slot) {
        if (SLOT_MORNING_06AM.equals(slot)) return 6;
        if (SLOT_AFTERNOON_02PM.equals(slot)) return 14;
        if (SLOT_EVENING_06PM.equals(slot)) return 18;
        return 8;
    }

    private static int getDefaultMinute(String slot) {
        return 0;
    }

    public static boolean isSlotEnabled(Context context, String slot) {
        if (context == null || slot == null) return false;
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        return prefs.getBoolean(slot + "_enabled", getDefaultEnabled(slot));
    }

    public static int getSlotHour(Context context, String slot) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        return clamp(prefs.getInt(slot + "_hour", getDefaultHour(slot)), 0, 23);
    }

    public static int getSlotMinute(Context context, String slot) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        return clamp(prefs.getInt(slot + "_minute", getDefaultMinute(slot)), 0, 59);
    }

    private static String getSlotTitle(Context context, String slot) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String saved = prefs.getString(slot + "_title", "");
        if (saved != null && !saved.trim().isEmpty()) return saved;

        if (SLOT_MORNING_06AM.equals(slot)) {
            return "📰 દૈનિક તાજા સમાચાર • વિદ્યાલયમ";
        } else if (SLOT_AFTERNOON_02PM.equals(slot)) {
            return "💡 બપોરનું સામાન્ય જ્ઞાન & જાણવા જેવું • વિદ્યાલયમ";
        } else if (SLOT_EVENING_06PM.equals(slot)) {
            return "સાંજનું શાળા પરિપત્ર & બુલેટિન • વિદ્યાલયમ";
        }
        return "વિદ્યાલયમ સૂચના";
    }

    private static String getSlotBody(Context context, String slot) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String saved = prefs.getString(slot + "_body", "");
        if (saved != null && !saved.trim().isEmpty()) return saved;

        if (SLOT_MORNING_06AM.equals(slot)) {
            return "આજના શિક્ષણ અને સામાન્ય જ્ઞાનના તાજા સમાચાર તથા પ્રેરક સુવિચાર ઉપલબ્ધ છે.";
        } else if (SLOT_AFTERNOON_02PM.equals(slot)) {
            return "આજના રોચક તથ્યો, સુવિચાર અને પાઠ્યપુસ્તક પ્રશ્નોત્તરી અપડેટ થઈ ગઈ છે. સમયસર ચકાસો.";
        } else if (SLOT_EVENING_06PM.equals(slot)) {
            return "આવતીકાલના શૈક્ષણિક આયોજન, પરિપત્રો અને પરીક્ષાની વિગતો ઉપલબ્ધ છે.";
        }
        return "નવી શૈક્ષણિક વિગતો ઉપલબ્ધ છે.";
    }

    private void dispatchSlotNotification(Context context, String slot) {
        ensureNotificationChannel(context);

        String title = getSlotTitle(context, slot);
        String body = getSlotBody(context, slot);
        String navType = SLOT_EVENING_06PM.equals(slot) ? "general" : "daily";
        int notificationId;

        if (SLOT_MORNING_06AM.equals(slot)) {
            notificationId = 1006;
        } else if (SLOT_AFTERNOON_02PM.equals(slot)) {
            notificationId = 1014;
        } else if (SLOT_EVENING_06PM.equals(slot)) {
            notificationId = 1018;
        } else {
            notificationId = 1099;
        }

        try {
            Intent openIntent = new Intent(context, MainActivity.class);
            openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            openIntent.putExtra("notification_type", navType);

            int pendingFlags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                pendingFlags |= PendingIntent.FLAG_IMMUTABLE;
            }

            PendingIntent contentIntent = PendingIntent.getActivity(
                context,
                notificationId,
                openIntent,
                pendingFlags
            );

            ApplicationInfo appInfo = context.getApplicationInfo();
            int iconRes = appInfo.icon != 0 ? appInfo.icon : android.R.drawable.ic_dialog_info;

            NotificationCompat.Builder builder = new NotificationCompat.Builder(
                context,
                MainActivity.NOTIFICATION_CHANNEL_ID
            )
                .setSmallIcon(iconRes)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_EVENT)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setDefaults(NotificationCompat.DEFAULT_ALL)
                .setAutoCancel(true)
                .setColor(Color.parseColor("#9d512d"))
                .setContentIntent(contentIntent);

            NotificationManagerCompat manager = NotificationManagerCompat.from(context);
            manager.notify(notificationId, builder.build());
            Log.d(TAG, "Slot notification dispatched: " + slot);
        } catch (SecurityException secErr) {
            Log.w(TAG, "Notification permission missing when dispatching alarm: " + secErr.getMessage());
        } catch (Exception e) {
            Log.e(TAG, "Failed to display notification", e);
        }
    }

    /**
     * Schedule enabled routine alarms and explicitly cancel disabled ones.
     */
    public static void scheduleAllRoutineAlarms(Context context) {
        if (context == null) return;
        try {
            String[] slots = new String[]{SLOT_MORNING_06AM, SLOT_AFTERNOON_02PM, SLOT_EVENING_06PM};
            for (String slot : slots) {
                if (isSlotEnabled(context, slot)) {
                    scheduleRoutineAlarm(context, slot, getSlotHour(context, slot), getSlotMinute(context, slot));
                } else {
                    cancelRoutineAlarm(context, slot);
                }
            }
            Log.d(TAG, "Routine alarms synced according to Admin configuration.");
        } catch (Exception e) {
            Log.e(TAG, "Failed to schedule routine alarms", e);
        }
    }

    /**
     * Cancel an existing alarm for a slot and clear any active notification for it.
     */
    public static void cancelRoutineAlarm(Context context, String slot) {
        if (context == null || slot == null) return;
        try {
            AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (alarmManager == null) return;

            Intent intent = new Intent(context, NotificationAlarmReceiver.class);
            intent.setAction(ACTION_ROUTINE_NOTIFICATION);
            intent.putExtra(EXTRA_SLOT, slot);

            int pendingFlags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                pendingFlags |= PendingIntent.FLAG_IMMUTABLE;
            }

            PendingIntent pendingIntent = PendingIntent.getBroadcast(
                context,
                getRequestCode(slot),
                intent,
                pendingFlags
            );

            alarmManager.cancel(pendingIntent);

            if (SLOT_EVENING_06PM.equals(slot)) {
                try {
                    NotificationManagerCompat.from(context).cancel(1018);
                } catch (Exception ignored) {}
            }

            Log.d(TAG, "Cancelled alarm for slot: " + slot);
        } catch (Exception e) {
            Log.e(TAG, "Error cancelling alarm for " + slot, e);
        }
    }

    public static void scheduleRoutineAlarm(Context context, String slot, int hour, int minute) {
        if (context == null) return;

        try {
            if (!isSlotEnabled(context, slot)) {
                cancelRoutineAlarm(context, slot);
                return;
            }

            AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (alarmManager == null) return;

            Calendar calendar = Calendar.getInstance();
            long nowMs = System.currentTimeMillis();

            calendar.setTimeInMillis(nowMs);
            calendar.set(Calendar.HOUR_OF_DAY, clamp(hour, 0, 23));
            calendar.set(Calendar.MINUTE, clamp(minute, 0, 59));
            calendar.set(Calendar.SECOND, 0);
            calendar.set(Calendar.MILLISECOND, 0);

            if (calendar.getTimeInMillis() <= nowMs) {
                calendar.add(Calendar.DAY_OF_YEAR, 1);
            }

            long triggerAtMs = calendar.getTimeInMillis();

            Intent intent = new Intent(context, NotificationAlarmReceiver.class);
            intent.setAction(ACTION_ROUTINE_NOTIFICATION);
            intent.putExtra(EXTRA_SLOT, slot);

            int pendingFlags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                pendingFlags |= PendingIntent.FLAG_IMMUTABLE;
            }

            PendingIntent pendingIntent = PendingIntent.getBroadcast(
                context,
                getRequestCode(slot),
                intent,
                pendingFlags
            );

            alarmManager.cancel(pendingIntent);

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                if (alarmManager.canScheduleExactAlarms()) {
                    alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pendingIntent);
                } else {
                    alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pendingIntent);
                }
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pendingIntent);
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT) {
                alarmManager.setExact(AlarmManager.RTC_WAKEUP, triggerAtMs, pendingIntent);
            } else {
                alarmManager.set(AlarmManager.RTC_WAKEUP, triggerAtMs, pendingIntent);
            }

            Log.d(TAG, "Scheduled alarm for slot " + slot + " at " + calendar.getTime());
        } catch (Exception e) {
            Log.e(TAG, "Error scheduling alarm for " + slot, e);
        }
    }

    private static int getRequestCode(String slot) {
        if (SLOT_MORNING_06AM.equals(slot)) return REQ_CODE_06AM;
        if (SLOT_AFTERNOON_02PM.equals(slot)) return REQ_CODE_02PM;
        if (SLOT_EVENING_06PM.equals(slot)) return REQ_CODE_06PM;
        return 2000;
    }

    private static void ensureNotificationChannel(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            try {
                NotificationManager manager = context.getSystemService(NotificationManager.class);
                if (manager != null) {
                    NotificationChannel channel = manager.getNotificationChannel(MainActivity.NOTIFICATION_CHANNEL_ID);
                    if (channel == null) {
                        channel = new NotificationChannel(
                            MainActivity.NOTIFICATION_CHANNEL_ID,
                            MainActivity.NOTIFICATION_CHANNEL_NAME,
                            NotificationManager.IMPORTANCE_HIGH
                        );
                        channel.setDescription("શાળા સૂચનાઓ, દૈનિક પરિપત્ર, પરીક્ષા અને સ્ટાફ એલર્ટ્સ");
                        channel.enableLights(true);
                        channel.setLightColor(Color.parseColor("#9d512d"));
                        channel.enableVibration(true);
                        channel.setVibrationPattern(new long[]{0, 250, 150, 250});
                        manager.createNotificationChannel(channel);
                    }
                }
            } catch (Exception ignored) {}
        }
    }
}
