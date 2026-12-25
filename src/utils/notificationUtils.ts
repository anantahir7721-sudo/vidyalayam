/**
 * Unified Native & Web Notification Utilities for Vidyalayam
 * Supports:
 * 1. Native Android APK via AndroidBridge (Android 13+ POST_NOTIFICATIONS, System Channels & Intent)
 * 2. Progressive Web App / Modern Browser Notifications API
 */

export function isNativeAndroid(): boolean {
  try {
    return Boolean(typeof window !== 'undefined' && window.AndroidBridge && window.AndroidBridge.isAndroidApp?.());
  } catch (e) {
    return false;
  }
}

/**
 * Check whether notification permission is granted
 */
export async function checkNotificationPermission(): Promise<'granted' | 'denied' | 'default'> {
  if (isNativeAndroid()) {
    try {
      const granted = window.AndroidBridge!.hasNotificationPermission();
      return granted ? 'granted' : 'denied';
    } catch (e) {
      console.warn('[Notifications] AndroidBridge permission check failed:', e);
      return 'denied';
    }
  }

  if (typeof window !== 'undefined' && 'Notification' in window) {
    return Notification.permission;
  }

  return 'denied';
}

/**
 * Request notification permission from the user
 */
export async function requestNotificationPermission(): Promise<'granted' | 'denied' | 'default'> {
  if (isNativeAndroid()) {
    try {
      window.AndroidBridge!.requestNotificationPermission();
      // Wait briefly for system dialog to be handled
      await new Promise((r) => setTimeout(r, 600));
      const granted = window.AndroidBridge!.hasNotificationPermission();
      return granted ? 'granted' : 'denied';
    } catch (e) {
      console.warn('[Notifications] AndroidBridge request failed:', e);
      return 'denied';
    }
  }

  if (typeof window !== 'undefined' && 'Notification' in window) {
    try {
      const result = await Notification.requestPermission();
      return result;
    } catch (e) {
      console.warn('[Notifications] Web request failed:', e);
      return 'denied';
    }
  }

  return 'denied';
}

/**
 * Open the native Android notification settings screen directly
 */
export function openNotificationSettings(): void {
  if (isNativeAndroid()) {
    try {
      window.AndroidBridge!.openNotificationSettings();
      return;
    } catch (e) {
      console.warn('[Notifications] openNotificationSettings failed:', e);
    }
  }

}

/**
 * Check if the app is exempt from Android Battery Optimization (Doze mode)
 */
export function isBatteryOptimizationIgnored(): boolean {
  if (isNativeAndroid()) {
    try {
      return Boolean(window.AndroidBridge?.isBatteryOptimizationIgnored?.());
    } catch (e) {
      return true;
    }
  }
  return true;
}

/**
 * Request disabling Battery Optimization so alarms fire on time while app is closed
 */
export function requestDisableBatteryOptimization(): void {
  if (isNativeAndroid()) {
    try {
      window.AndroidBridge?.requestDisableBatteryOptimization?.();
      return;
    } catch (e) {
      console.warn('[Notifications] requestDisableBatteryOptimization failed:', e);
    }
  }
}

/**
 * Trigger native scheduling of routine background alarms using Admin-configured settings
 */
export function scheduleNativeRoutineAlarms(): void {
  if (isNativeAndroid()) {
    try {
      const bridge = window.AndroidBridge;
      if (bridge?.syncAutoNotificationSchedule) {
        const raw = typeof localStorage !== 'undefined'
          ? localStorage.getItem('vidyalayam_auto_notification_settings')
          : null;
        if (raw) {
          const parsed = JSON.parse(raw);
          const slotsObj = parsed?.slots || {};
          const slotList = [
            slotsObj.morning_news,
            slotsObj.afternoon_knowledge,
            slotsObj.evening_bulletin,
          ]
            .filter(Boolean)
            .map((s: any) => {
              const parts = String(s.time || '06:00').split(':');
              return {
                slot: s.nativeSlotKey,
                enabled: Boolean(s.enabled),
                hour: Math.min(23, Math.max(0, parseInt(parts[0], 10) || 0)),
                minute: Math.min(59, Math.max(0, parseInt(parts[1], 10) || 0)),
                title: s.title || '',
                body: s.body || '',
              };
            });
          bridge.syncAutoNotificationSchedule(JSON.stringify({ slots: slotList }));
          return;
        }
      }
      bridge?.scheduleAllRoutineAlarms?.();
    } catch (e) {
      console.warn('[Notifications] scheduleAllRoutineAlarms failed:', e);
    }
  }
}

/**
 * Send an immediate push notification
 */
export async function sendNotification(
  title: string,
  body: string,
  type: 'general' | 'exam' | 'daily' | 'attendance' | 'alert' | 'birthday' | 'github_update' = 'general'
): Promise<boolean> {
  // 1. Android APK Native Notification
  if (isNativeAndroid()) {
    try {
      window.AndroidBridge!.showNativeNotification(title, body, type);
      return true;
    } catch (e) {
      console.warn('[Notifications] AndroidBridge showNotification failed:', e);
    }
  }

  // 2. Web Notification API
  if (typeof window !== 'undefined' && 'Notification' in window) {
    try {
      const createAndAttachNotif = () => {
        const targetTab = type === 'birthday' ? 'birthdays' : type === 'github_update' ? 'settings' : type === 'exam' ? 'result' : 'overview';
        const notif = new Notification(title, {
          body,
          icon: '/icon-192.png',
          badge: '/favicon-32x32.png',
          tag: `vidyalayam-${type}-${Date.now()}`,
          data: { tab: targetTab },
        });

        notif.onclick = (event) => {
          event.preventDefault();
          window.focus();
          if (type === 'birthday') {
            window.location.hash = '#birthdays';
            window.dispatchEvent(new CustomEvent('vidyalayam_navigate_tab', { detail: { tab: 'birthdays' } }));
          } else if (type === 'github_update') {
            window.location.hash = '#settings';
            window.dispatchEvent(new CustomEvent('vidyalayam_navigate_tab', { detail: { tab: 'settings' } }));
          } else if (type === 'exam') {
            window.location.hash = '#result';
            window.dispatchEvent(new CustomEvent('vidyalayam_navigate_tab', { detail: { tab: 'result' } }));
          }
        };
      };

      if (Notification.permission === 'granted') {
        createAndAttachNotif();
        return true;
      } else if (Notification.permission !== 'denied') {
        const permission = await Notification.requestPermission();
        if (permission === 'granted') {
          createAndAttachNotif();
          return true;
        }
      }
    } catch (e) {
      console.warn('[Notifications] Web Notification dispatch failed:', e);
    }
  }

  return false;
}
