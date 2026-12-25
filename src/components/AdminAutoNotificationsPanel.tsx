import React, { useEffect, useState } from 'react';
import { Bell, Clock, Check, RotateCcw, ChevronDown } from 'lucide-react';
import {
  AutoNotificationSlotConfig,
  AutoNotificationSlotId,
  PlatformAutoNotificationSettings,
} from '../types';
import {
  AUTO_NOTIF_SLOT_ORDER,
  formatTimeDisplayGu,
  getDefaultAutoNotificationSettings,
  subscribeToAutoNotificationSettings,
  updateAutoNotificationSettings,
} from '../services/autoNotificationConfigService';

interface AdminAutoNotificationsPanelProps {
  adminEmail?: string | null;
  onFeedback?: (fb: { type: 'success' | 'error'; message: string }) => void;
}

export const AdminAutoNotificationsPanel: React.FC<AdminAutoNotificationsPanelProps> = ({
  adminEmail,
  onFeedback,
}) => {
  const [savedSettings, setSavedSettings] = useState<PlatformAutoNotificationSettings>(
    getDefaultAutoNotificationSettings()
  );
  const [draftSlots, setDraftSlots] = useState<Record<AutoNotificationSlotId, AutoNotificationSlotConfig>>(
    getDefaultAutoNotificationSettings().slots
  );
  const [hasChanges, setHasChanges] = useState(false);
  const [saving, setSaving] = useState(false);
  const [expandedSlot, setExpandedSlot] = useState<AutoNotificationSlotId | null>(null);

  useEffect(() => {
    const unsub = subscribeToAutoNotificationSettings((incoming) => {
      setSavedSettings(incoming);
      setDraftSlots((prev) => (hasChanges ? prev : incoming.slots));
    });
    return () => unsub();
  }, [hasChanges]);

  const updateSlot = (id: AutoNotificationSlotId, patch: Partial<AutoNotificationSlotConfig>) => {
    setDraftSlots((prev) => ({
      ...prev,
      [id]: { ...prev[id], ...patch },
    }));
    setHasChanges(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await updateAutoNotificationSettings(draftSlots, adminEmail);
      setSavedSettings(updated);
      setDraftSlots(updated.slots);
      setHasChanges(false);
      onFeedback?.({
        type: 'success',
        message: 'ઓટો નોટિફિકેશન સેટિંગ્સ સાચવવામાં આવ્યા છે.',
      });
    } catch (err: any) {
      onFeedback?.({
        type: 'error',
        message: err?.message || 'નોટિફિકેશન સેટિંગ્સ સાચવવામાં ભૂલ આવી.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setDraftSlots(savedSettings.slots);
    setHasChanges(false);
  };

  const activeCount = AUTO_NOTIF_SLOT_ORDER.filter((id) => draftSlots[id]?.enabled).length;

  return (
    <section
      id="section-admin-auto-notifications"
      className="bg-white dark:bg-slate-800/90 rounded-2xl border border-slate-200 dark:border-slate-700/80 overflow-hidden"
    >
      {/* Clean Minimal Header */}
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#9d512d] dark:text-[#f59c73] shrink-0" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              ઓટો નોટિફિકેશન
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {activeCount} / {AUTO_NOTIF_SLOT_ORDER.length} ચાલુ · ભારતીય સમય (IST)
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {hasChanges && (
            <button
              type="button"
              onClick={handleReset}
              disabled={saving}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>રદ કરો</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !hasChanges}
            className="px-4 py-1.5 rounded-lg bg-[#9d512d] hover:bg-[#844123] disabled:opacity-45 text-white text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{saving ? 'સાચવાય છે...' : 'સાચવો'}</span>
          </button>
        </div>
      </div>

      {/* Simple Single-Level Rows */}
      <div className="divide-y divide-slate-200/80 dark:divide-slate-700/70">
        {AUTO_NOTIF_SLOT_ORDER.map((slotId) => {
          const slot = draftSlots[slotId];
          if (!slot) return null;
          const isExpanded = expandedSlot === slotId;

          return (
            <div key={slotId} className="px-5 py-4 transition-colors">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                {/* Label & Description */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {slot.label}
                    </span>
                    <span
                      className={`text-[11px] font-semibold ${
                        slot.enabled
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      · {slot.enabled ? 'ચાલુ' : 'બંધ'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {slot.description}
                    {slot.hasTimePicker && (
                      <span className="ml-1.5 text-slate-600 dark:text-slate-300 font-medium tabular-nums">
                        · {formatTimeDisplayGu(slot.time)}
                      </span>
                    )}
                  </p>
                </div>

                {/* Controls: Time Picker + Edit Message + Clean Toggle Switch */}
                <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                  {slot.hasTimePicker && (
                    <label className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs">
                      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <input
                        type="time"
                        value={slot.time}
                        aria-label={`${slot.label} સમય`}
                        onChange={(e) => updateSlot(slotId, { time: e.target.value })}
                        className="bg-transparent font-mono font-semibold text-slate-800 dark:text-slate-100 focus:outline-none cursor-pointer tabular-nums"
                      />
                    </label>
                  )}

                  <button
                    type="button"
                    onClick={() => setExpandedSlot(isExpanded ? null : slotId)}
                    title="સંદેશ બદલો"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  >
                    <ChevronDown
                      className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                    />
                  </button>

                  {/* Accessible Switch */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={slot.enabled}
                    aria-label={slot.label}
                    onClick={() => updateSlot(slotId, { enabled: !slot.enabled })}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9d512d] ${
                      slot.enabled
                        ? 'bg-emerald-600'
                        : 'bg-slate-300 dark:bg-slate-600'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                        slot.enabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Optional Collapsible Message Editor */}
              {isExpanded && (
                <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-700/60 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                      શીર્ષક (Title)
                    </label>
                    <input
                      type="text"
                      value={slot.title}
                      onChange={(e) => updateSlot(slotId, { title: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#9d512d]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                      સંદેશ (Message)
                    </label>
                    <input
                      type="text"
                      value={slot.body}
                      onChange={(e) => updateSlot(slotId, { body: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#9d512d]"
                    />
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Subtle Footer Note */}
      <div className="px-5 py-3 bg-slate-50/80 dark:bg-slate-900/40 border-t border-slate-200 dark:border-slate-700/80 text-[11px] text-slate-500 dark:text-slate-400">
        સેવ કર્યા પછી વેબ અને એન્ડ્રોઇડ એપમાં નવો સમય આપોઆપ લાગુ થશે.
      </div>
    </section>
  );
};
