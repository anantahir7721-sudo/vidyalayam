import { doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import {
  AutoNotificationSlotConfig,
  AutoNotificationSlotId,
  PlatformAutoNotificationSettings,
} from '../types';

export const AUTO_NOTIF_SETTINGS_DOC_ID = 'auto_notifications';
export const AUTO_NOTIF_CACHE_KEY = 'vidyalayam_auto_notification_settings';
export const AUTO_NOTIF_UPDATED_EVENT = 'vidyalayam_auto_notifications_updated';

export const AUTO_NOTIF_SLOT_ORDER: AutoNotificationSlotId[] = [
  'morning_news',
  'afternoon_knowledge',
  'evening_bulletin',
  'birthday_alert',
  'exam_reminder',
];

export function getDefaultAutoNotificationSettings(): PlatformAutoNotificationSettings {
  return {
    id: AUTO_NOTIF_SETTINGS_DOC_ID,
    slots: {
      morning_news: {
        id: 'morning_news',
        label: 'સવારના દૈનિક સમાચાર',
        description: 'તાજા શિક્ષણ સમાચાર અને પ્રાર્થના સંદેશ',
        title: '📰 દૈનિક તાજા સમાચાર • વિદ્યાલયમ',
        body: 'આજના શિક્ષણ અને સામાન્ય જ્ઞાનના તાજા સમાચાર તથા પ્રેરક સુવિચાર ઉપલબ્ધ છે.',
        enabled: true,
        time: '06:00',
        hasTimePicker: true,
        nativeSlotKey: 'morning_06am',
        category: 'daily',
      },
      afternoon_knowledge: {
        id: 'afternoon_knowledge',
        label: 'બપોરનું જાણવા જેવું અને પ્રશ્નોત્તરી',
        description: 'રોચક તથ્યો, સુવિચાર અને પાઠ્યપુસ્તક પ્રશ્નો',
        title: '💡 બપોરનું સામાન્ય જ્ઞાન & જાણવા જેવું • વિદ્યાલયમ',
        body: 'આજના રોચક તથ્યો, સુવિચાર અને પાઠ્યપુસ્તક પ્રશ્નોત્તરી અપડેટ થઈ ગઈ છે. સમયસર ચકાસો.',
        enabled: true,
        time: '14:00',
        hasTimePicker: true,
        nativeSlotKey: 'afternoon_02pm',
        category: 'daily',
      },
      evening_bulletin: {
        id: 'evening_bulletin',
        label: 'સાંજનું શાળા પરિપત્ર અને બુલેટિન',
        description: 'આવતીકાલના આયોજન, પરિપત્રો અને પરીક્ષા વિગતો',
        title: 'સાંજનું શાળા પરિપત્ર & બુલેટિન • વિદ્યાલયમ',
        body: 'આવતીકાલના શૈક્ષણિક આયોજન, પરિપત્રો અને પરીક્ષાની વિગતો ઉપલબ્ધ છે.',
        enabled: false, // Stopped by default per Admin preference
        time: '18:00',
        hasTimePicker: true,
        nativeSlotKey: 'evening_06pm',
        category: 'general',
      },
      birthday_alert: {
        id: 'birthday_alert',
        label: 'જન્મદિવસ સૂચનાઓ',
        description: 'આજના વિદ્યાર્થી અને સ્ટાફના જન્મદિવસ એલર્ટ',
        title: '🎂 આજના જન્મદિવસ',
        body: 'આજે શાળાના વિદ્યાર્થીઓ / સ્ટાફનો જન્મદિવસ છે.',
        enabled: true,
        time: '08:00',
        hasTimePicker: true,
        category: 'birthday',
      },
      exam_reminder: {
        id: 'exam_reminder',
        label: 'પરીક્ષા શરૂ થવાની ૫ મિનિટ પહેલાં એલર્ટ',
        description: 'ઓનલાઈન પરીક્ષાના સમય મુજબ આપોઆપ મોકલાય છે',
        title: '⏳ પરીક્ષા શરૂ થવામાં ૫ મિનિટ બાકી!',
        body: 'તમારી ઓનલાઈન પરીક્ષા ૫ મિનિટમાં શરૂ થશે.',
        enabled: true,
        time: '00:00',
        hasTimePicker: false,
        category: 'exam',
      },
    },
    updatedAt: new Date(0).toISOString(),
  };
}

/**
 * Validate and normalize HH:MM time string (24-hour format)
 */
export function normalizeTimeHHMM(raw?: string, fallback = '06:00'): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const match = raw.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return fallback;
  const hour = Math.min(23, Math.max(0, parseInt(match[1], 10)));
  const minute = Math.min(59, Math.max(0, parseInt(match[2], 10)));
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function parseTimeHHMM(raw?: string, fallback = '06:00'): { hour: number; minute: number } {
  const norm = normalizeTimeHHMM(raw, fallback);
  const [h, m] = norm.split(':').map((v) => parseInt(v, 10));
  return { hour: isNaN(h) ? 6 : h, minute: isNaN(m) ? 0 : m };
}

export function formatTimeDisplayGu(hhmm?: string): string {
  const { hour, minute } = parseTimeHHMM(hhmm, '06:00');
  const period = hour < 12 ? 'સવારે' : hour < 17 ? 'બપોરે' : hour < 20 ? 'સાંજે' : 'રાત્રે';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${period} ${String(h12).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/**
 * Deeply merge partial/saved config with defaults so new slots never break older Firestore documents
 */
export function mergeWithDefaultAutoNotificationSettings(
  raw?: Partial<PlatformAutoNotificationSettings> | null
): PlatformAutoNotificationSettings {
  const defaults = getDefaultAutoNotificationSettings();
  if (!raw || typeof raw !== 'object') return defaults;

  const mergedSlots = { ...defaults.slots };
  if (raw.slots && typeof raw.slots === 'object') {
    for (const slotId of AUTO_NOTIF_SLOT_ORDER) {
      const incoming = raw.slots[slotId];
      if (incoming && typeof incoming === 'object') {
        mergedSlots[slotId] = {
          ...defaults.slots[slotId],
          ...incoming,
          id: slotId,
          time: normalizeTimeHHMM(incoming.time, defaults.slots[slotId].time),
          enabled:
            typeof incoming.enabled === 'boolean'
              ? incoming.enabled
              : defaults.slots[slotId].enabled,
        };
      }
    }
  }

  return {
    id: AUTO_NOTIF_SETTINGS_DOC_ID,
    slots: mergedSlots,
    updatedAt: raw.updatedAt || defaults.updatedAt,
    updatedBy: raw.updatedBy,
  };
}

/**
 * Read cached settings synchronously for schedulers and Android sync
 */
export function getCachedAutoNotificationSettings(): PlatformAutoNotificationSettings {
  if (typeof window === 'undefined') return getDefaultAutoNotificationSettings();
  try {
    const raw = localStorage.getItem(AUTO_NOTIF_CACHE_KEY);
    if (!raw) return getDefaultAutoNotificationSettings();
    return mergeWithDefaultAutoNotificationSettings(JSON.parse(raw));
  } catch {
    return getDefaultAutoNotificationSettings();
  }
}

/**
 * Push current schedule config to Native Android AlarmManager via AndroidBridge
 */
export function pushScheduleToNativeAndroid(settings: PlatformAutoNotificationSettings): void {
  if (typeof window === 'undefined') return;
  try {
    const bridge = window.AndroidBridge;
    if (!bridge || !bridge.isAndroidApp?.()) return;

    const nativeSlots = [
      settings.slots.morning_news,
      settings.slots.afternoon_knowledge,
      settings.slots.evening_bulletin,
    ].map((slot) => {
      const { hour, minute } = parseTimeHHMM(slot.time, '06:00');
      return {
        slot: slot.nativeSlotKey,
        enabled: Boolean(slot.enabled),
        hour,
        minute,
        title: slot.title,
        body: slot.body,
      };
    });

    if (typeof bridge.syncAutoNotificationSchedule === 'function') {
      bridge.syncAutoNotificationSchedule(JSON.stringify({ slots: nativeSlots }));
    } else if (typeof bridge.scheduleAllRoutineAlarms === 'function') {
      bridge.scheduleAllRoutineAlarms();
    }
  } catch (err) {
    console.warn('[AutoNotifConfig] Native Android sync notice:', err);
  }
}

function cacheAndBroadcast(settings: PlatformAutoNotificationSettings): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(AUTO_NOTIF_CACHE_KEY, JSON.stringify(settings));
  } catch {}
  pushScheduleToNativeAndroid(settings);
  try {
    window.dispatchEvent(new CustomEvent(AUTO_NOTIF_UPDATED_EVENT, { detail: settings }));
  } catch {}
}

/**
 * Real-time subscription to /platform_settings/auto_notifications
 */
export function subscribeToAutoNotificationSettings(
  callback: (settings: PlatformAutoNotificationSettings) => void
): () => void {
  // Emit cached (or default where evening_bulletin is OFF) immediately
  const cached = getCachedAutoNotificationSettings();
  callback(cached);
  pushScheduleToNativeAndroid(cached);

  const ref = doc(db, 'platform_settings', AUTO_NOTIF_SETTINGS_DOC_ID);
  return onSnapshot(
    ref,
    (snap) => {
      const settings = snap.exists()
        ? mergeWithDefaultAutoNotificationSettings(snap.data() as Partial<PlatformAutoNotificationSettings>)
        : getDefaultAutoNotificationSettings();
      cacheAndBroadcast(settings);
      callback(settings);
    },
    (err) => {
      console.warn('[AutoNotifConfig] Subscription notice:', err?.message || err);
      const fallback = getCachedAutoNotificationSettings();
      pushScheduleToNativeAndroid(fallback);
      callback(fallback);
    }
  );
}

/**
 * Admin action: Save auto-notification settings to Firestore
 */
export async function updateAutoNotificationSettings(
  nextSlots: Record<AutoNotificationSlotId, AutoNotificationSlotConfig>,
  adminEmail?: string | null
): Promise<PlatformAutoNotificationSettings> {
  const ref = doc(db, 'platform_settings', AUTO_NOTIF_SETTINGS_DOC_ID);

  // Clean payload before saving
  const cleanedSlots = {} as Record<AutoNotificationSlotId, AutoNotificationSlotConfig>;
  const defaults = getDefaultAutoNotificationSettings().slots;

  for (const id of AUTO_NOTIF_SLOT_ORDER) {
    const src = nextSlots[id] || defaults[id];
    cleanedSlots[id] = {
      id,
      label: src.label || defaults[id].label,
      description: src.description || defaults[id].description,
      title: (src.title || defaults[id].title).trim(),
      body: (src.body || defaults[id].body).trim(),
      enabled: Boolean(src.enabled),
      time: normalizeTimeHHMM(src.time, defaults[id].time),
      hasTimePicker: defaults[id].hasTimePicker,
      ...(defaults[id].nativeSlotKey ? { nativeSlotKey: defaults[id].nativeSlotKey } : {}),
      category: defaults[id].category,
    };
  }

  const payload: PlatformAutoNotificationSettings = {
    id: AUTO_NOTIF_SETTINGS_DOC_ID,
    slots: cleanedSlots,
    updatedAt: new Date().toISOString(),
    updatedBy: adminEmail || 'Admin',
  };

  await setDoc(ref, payload, { merge: true });
  cacheAndBroadcast(payload);
  return payload;
}

/**
 * Fetch once (used if needed outside React subscriptions)
 */
export async function fetchAutoNotificationSettings(): Promise<PlatformAutoNotificationSettings> {
  try {
    const ref = doc(db, 'platform_settings', AUTO_NOTIF_SETTINGS_DOC_ID);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const merged = mergeWithDefaultAutoNotificationSettings(
        snap.data() as Partial<PlatformAutoNotificationSettings>
      );
      cacheAndBroadcast(merged);
      return merged;
    }
  } catch (err) {
    console.warn('[AutoNotifConfig] fetch error:', err);
  }
  return getCachedAutoNotificationSettings();
}

/**
 * Returns current minutes-from-midnight and YYYY-MM-DD date key in IST (Asia/Kolkata)
 */
export function getCurrentISTClock(refDate = new Date()): {
  hour: number;
  minute: number;
  totalMinutes: number;
  todayKey: string;
} {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(refDate);
    const get = (t: string) => parts.find((p) => p.type === t)?.value || '00';
    const year = get('year');
    const month = get('month');
    const day = get('day');
    let hour = parseInt(get('hour'), 10);
    if (hour === 24) hour = 0;
    const minute = parseInt(get('minute'), 10);
    return {
      hour,
      minute,
      totalMinutes: hour * 60 + minute,
      todayKey: `${year}-${month}-${day}`,
    };
  } catch {
    const hour = refDate.getHours();
    const minute = refDate.getMinutes();
    return {
      hour,
      minute,
      totalMinutes: hour * 60 + minute,
      todayKey: `${refDate.getFullYear()}-${String(refDate.getMonth() + 1).padStart(2, '0')}-${String(refDate.getDate()).padStart(2, '0')}`,
    };
  }
}
