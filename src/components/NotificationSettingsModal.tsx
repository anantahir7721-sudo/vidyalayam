import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Bell,
  CheckCircle2,
  AlertCircle,
  Settings,
  Smartphone,
  Clock,
  RefreshCw,
} from 'lucide-react';
import {
  checkNotificationPermission,
  requestNotificationPermission,
  openNotificationSettings,
  sendNotification,
  isNativeAndroid,
  isBatteryOptimizationIgnored,
  requestDisableBatteryOptimization,
  scheduleNativeRoutineAlarms,
} from '../utils/notificationUtils';
import { apiUrl } from '../utils/apiConfig';
import { sendTestGitHubPushNotification } from '../services/appUpdateService';
import {
  AUTO_NOTIF_SLOT_ORDER,
  formatTimeDisplayGu,
  getCachedAutoNotificationSettings,
  subscribeToAutoNotificationSettings,
} from '../services/autoNotificationConfigService';
import { PlatformAutoNotificationSettings } from '../types';

interface NotificationSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  schoolName?: string;
}

export const NotificationSettingsModal: React.FC<NotificationSettingsModalProps> = ({
  isOpen,
  onClose,
  schoolName = 'વિદ્યાલયમ',
}) => {
  const [permission, setPermission] = useState<'granted' | 'denied' | 'default'>('default');
  const [isNative, setIsNative] = useState(false);
  const [batteryOptIgnored, setBatteryOptIgnored] = useState(true);
  const [alarmSynced, setAlarmSynced] = useState(false);
  const [autoSchedule, setAutoSchedule] = useState<PlatformAutoNotificationSettings>(
    getCachedAutoNotificationSettings()
  );

  const [prefs, setPrefs] = useState(() => {
    try {
      const saved = localStorage.getItem('vidyalayam_notification_prefs');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      dailyBulletin: true,
      examAlerts: true,
      attendanceAlerts: true,
      systemUpdates: true,
    };
  });

  useEffect(() => {
    if (!isOpen) return;
    const native = isNativeAndroid();
    setIsNative(native);
    if (native) {
      setBatteryOptIgnored(isBatteryOptimizationIgnored());
    }
    checkNotificationPermission().then((status) => setPermission(status));
    const unsub = subscribeToAutoNotificationSettings((settings) => {
      setAutoSchedule(settings);
    });
    return () => unsub();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleTogglePref = (key: keyof typeof prefs) => {
    const updated = { ...prefs, [key]: !prefs[key] };
    setPrefs(updated);
    try {
      localStorage.setItem('vidyalayam_notification_prefs', JSON.stringify(updated));
    } catch {}
  };

  const handleRequestPermission = async () => {
    const result = await requestNotificationPermission();
    setPermission(result);
    if (result === 'granted') {
      sendNotification(
        'વિદ્યાલયમ • સૂચનાઓ સક્રિય',
        `${schoolName} માટે સૂચનાઓ ચાલુ થઈ ગઈ છે.`,
        'general'
      );
    }
  };

  const [activeTestKey, setActiveTestKey] = useState<string | null>(null);

  const handleTestNews = async () => {
    setActiveTestKey('news');
    try {
      const res = await fetch(apiUrl('/api/daily-news'));
      if (res.ok) {
        const json = await res.json();
        const topItem = json?.bulletin?.items?.[0];
        if (topItem) {
          await sendNotification('📰 દૈનિક તાજા સમાચાર', topItem.headline, 'daily');
          setTimeout(() => setActiveTestKey(null), 2000);
          return;
        }
      }
    } catch {}
    await sendNotification('📰 દૈનિક તાજા સમાચાર', 'આજના મહત્વના શિક્ષણ સમાચાર ઉપલબ્ધ છે.', 'daily');
    setTimeout(() => setActiveTestKey(null), 2000);
  };

  const handleTestCircular = async () => {
    setActiveTestKey('circular');
    await sendNotification('📜 GSEB પરિપત્ર એલર્ટ', 'નવીનતમ બોર્ડ પરિપત્રો અને માર્ગદર્શિકા ચકાસો.', 'general');
    setTimeout(() => setActiveTestKey(null), 2000);
  };

  const handleTestThought = async () => {
    setActiveTestKey('thought');
    await sendNotification('✨ આજનો સુવિચાર', 'વિદ્યા વિનયેન શોભતે — આપનો દિવસ શુભ રહે.', 'general');
    setTimeout(() => setActiveTestKey(null), 2000);
  };

  const handleTestGitHub = async () => {
    setActiveTestKey('github');
    try {
      await sendTestGitHubPushNotification('ટેસ્ટ અપડેટ સૂચના');
    } catch {
      await sendNotification('🚀 નવી અપડેટ', 'નવી એપ આવૃત્તિ ઉપલબ્ધ છે.', 'github_update');
    }
    setTimeout(() => setActiveTestKey(null), 2000);
  };

  if (!isOpen || typeof document === 'undefined') return null;

  const activeAutoSlots = AUTO_NOTIF_SLOT_ORDER
    .map((id) => autoSchedule.slots[id])
    .filter((s) => s && s.enabled);

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-sm overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="relative w-full max-w-md max-h-[88dvh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col text-slate-800 dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="notification-settings-title"
      >
        {/* Minimal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Bell className="w-4 h-4 text-[#9d512d] dark:text-[#f59c73] shrink-0" />
            <h3 id="notification-settings-title" className="text-base font-bold text-slate-900 dark:text-white truncate">
              સૂચના સેટિંગ્સ
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="બંધ કરો"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 space-y-5 flex-1 min-h-0 overflow-y-auto">
          {/* Permission Row */}
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2.5 min-w-0">
              {permission === 'granted' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              )}
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  {permission === 'granted' ? 'સૂચનાઓ ચાલુ છે' : 'સૂચના પરવાનગી જરૂરી છે'}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {isNative ? 'Android એપ' : 'વેબ બ્રાઉઝર'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {permission !== 'granted' && (
                <button
                  type="button"
                  onClick={handleRequestPermission}
                  className="px-3 py-1.5 rounded-lg bg-[#9d512d] hover:bg-[#844123] text-white font-semibold text-xs cursor-pointer whitespace-nowrap"
                >
                  ચાલુ કરો
                </button>
              )}
              <button
                type="button"
                onClick={openNotificationSettings}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                title="ફોન સેટિંગ્સ"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Native Android Background Sync (compact) */}
          {isNative && (
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5 min-w-0">
                <Smartphone className="w-4 h-4 text-slate-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    બેકગ્રાઉન્ડ એલાર્મ
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {batteryOptIgnored ? 'બેટરી મર્યાદા બંધ છે' : 'સમયસર સૂચના માટે બેટરી મર્યાદા બંધ કરો'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {!batteryOptIgnored && (
                  <button
                    type="button"
                    onClick={() => {
                      requestDisableBatteryOptimization();
                      setTimeout(() => setBatteryOptIgnored(isBatteryOptimizationIgnored()), 2000);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-[#9d512d] text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                  >
                    સુધારો
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    scheduleNativeRoutineAlarms();
                    setAlarmSynced(true);
                    setTimeout(() => setAlarmSynced(false), 2500);
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>{alarmSynced ? 'સિંક થયું' : 'સિંક'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Category Preferences */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              સૂચનાના પ્રકાર
            </h4>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              {[
                { key: 'dailyBulletin' as const, label: 'દૈનિક સમાચાર અને જાણવા જેવું' },
                { key: 'examAlerts' as const, label: 'પરીક્ષા અને પરિણામ એલર્ટ' },
                { key: 'attendanceAlerts' as const, label: 'પત્રક અને હાજરી રિમાઇન્ડર' },
                { key: 'systemUpdates' as const, label: 'એપ અપડેટ સૂચનાઓ' },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between px-3.5 py-3 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer gap-3"
                >
                  <span className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200">
                    {item.label}
                  </span>
                  <input
                    type="checkbox"
                    checked={prefs[item.key] !== false}
                    onChange={() => handleTogglePref(item.key)}
                    className="w-4 h-4 rounded accent-[#9d512d] cursor-pointer shrink-0"
                  />
                </label>
              ))}
            </div>
          </div>

          {/* Active Admin Schedule (read-only summary) */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              સક્રિય સમયપત્રક (એડમિન દ્વારા)
            </h4>
            {activeAutoSlots.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                હાલમાં કોઈ ઓટો નોટિફિકેશન ચાલુ નથી.
              </p>
            ) : (
              <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                {activeAutoSlots.map((slot) => (
                  <div key={slot.id} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 min-w-0 truncate">
                      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{slot.label}</span>
                    </span>
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
                      {slot.hasTimePicker ? formatTimeDisplayGu(slot.time) : 'પરીક્ષા સમયે'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Collapsible Test Triggers */}
          <details className="group border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5">
            <summary className="text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer select-none list-none flex items-center justify-between">
              <span>ટેસ્ટ સૂચના મોકલો</span>
              <span className="text-slate-400 group-open:rotate-180 transition-transform">▾</span>
            </summary>
            <div className="grid grid-cols-2 gap-2 pt-3">
              {[
                { key: 'news', label: 'સમાચાર', fn: handleTestNews },
                { key: 'circular', label: 'પરિપત્ર', fn: handleTestCircular },
                { key: 'thought', label: 'સુવિચાર', fn: handleTestThought },
                { key: 'github', label: 'અપડેટ', fn: handleTestGitHub },
              ].map((btn) => (
                <button
                  key={btn.key}
                  type="button"
                  onClick={btn.fn}
                  disabled={activeTestKey !== null}
                  className="py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {activeTestKey === btn.key ? 'મોકલાયું' : btn.label}
                </button>
              ))}
            </div>
          </details>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 font-bold text-xs cursor-pointer"
          >
            બંધ કરો
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
