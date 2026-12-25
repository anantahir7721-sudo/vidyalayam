import React, { useState, useEffect } from 'react';
import { Bell, ShieldCheck, Clock, Award, CheckCircle2 } from 'lucide-react';
import { requestNotificationPermission, sendNotification } from '../utils/notificationUtils';
import {
  AUTO_NOTIF_SLOT_ORDER,
  formatTimeDisplayGu,
  getCachedAutoNotificationSettings,
} from '../services/autoNotificationConfigService';

interface FirstLaunchPermissionModalProps {
  schoolName?: string;
  onComplete?: () => void;
}

export const FirstLaunchPermissionModal: React.FC<FirstLaunchPermissionModalProps> = ({
  schoolName = 'વિદ્યાલયમ',
  onComplete,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    try {
      const alreadyHandled = localStorage.getItem('vidyalayam_first_launch_done');
      if (!alreadyHandled) {
        const timer = setTimeout(() => {
          setIsOpen(true);
        }, 1200);
        return () => clearTimeout(timer);
      }
    } catch {}
  }, []);

  const handleAllowPermissions = async () => {
    setIsProcessing(true);
    try {
      const result = await requestNotificationPermission();
      localStorage.setItem('vidyalayam_first_launch_done', 'true');
      if (result === 'granted') {
        await sendNotification(
          'વિદ્યાલયમમાં આપનું સ્વાગત છે',
          `${schoolName} ની સૂચનાઓ સક્રિય થઈ ગઈ છે.`,
          'general'
        );
      }
      setIsOpen(false);
      onComplete?.();
    } catch {
      localStorage.setItem('vidyalayam_first_launch_done', 'true');
      setIsOpen(false);
      onComplete?.();
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDismiss = () => {
    try {
      localStorage.setItem('vidyalayam_first_launch_done', 'true');
    } catch {}
    setIsOpen(false);
    onComplete?.();
  };

  if (!isOpen) return null;

  const autoConfig = getCachedAutoNotificationSettings();
  const activeTimedSlots = AUTO_NOTIF_SLOT_ORDER
    .map((id) => autoConfig.slots[id])
    .filter((slot) => slot && slot.enabled && slot.hasTimePicker);

  return (
    <div className="fixed inset-0 z-[200] overflow-y-auto p-4 flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="relative w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl p-6 text-center space-y-5 text-slate-800 dark:text-slate-100">
        <div className="mx-auto w-12 h-12 rounded-2xl bg-[#9d512d]/10 dark:bg-[#9d512d]/20 flex items-center justify-center text-[#9d512d] dark:text-[#f59c73]">
          <Bell className="w-6 h-6" />
        </div>

        <div className="space-y-1">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            સૂચના પરવાનગી
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            શાળા પરિપત્રો અને પરીક્ષાની સમયસર માહિતી મેળવવા માટે પરવાનગી આપો.
          </p>
        </div>

        <div className="space-y-2 text-left bg-slate-50 dark:bg-slate-800/70 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80 text-xs">
          {activeTimedSlots.map((slot) => (
            <div key={slot.id} className="flex items-center gap-2.5 text-slate-700 dark:text-slate-300">
              <Clock className="w-3.5 h-3.5 text-[#9d512d] dark:text-[#f59c73] shrink-0" />
              <span className="tabular-nums">
                <strong>{formatTimeDisplayGu(slot.time)}:</strong> {slot.label}
              </span>
            </div>
          ))}
          {autoConfig.slots.exam_reminder?.enabled && (
            <div className="flex items-center gap-2.5 text-slate-700 dark:text-slate-300">
              <Award className="w-3.5 h-3.5 text-[#9d512d] dark:text-[#f59c73] shrink-0" />
              <span>પરીક્ષા શરૂ થતાં પહેલાં રિમાઇન્ડર</span>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <button
            type="button"
            onClick={handleAllowPermissions}
            disabled={isProcessing}
            className="w-full py-2.5 rounded-xl bg-[#9d512d] hover:bg-[#844123] text-white font-bold text-xs transition-colors disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{isProcessing ? 'પરવાનગી મેળવી રહ્યું છે...' : 'પરવાનગી આપો'}</span>
          </button>

          <button
            type="button"
            onClick={handleDismiss}
            className="w-full py-2 text-xs text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 transition-colors font-medium cursor-pointer"
          >
            પછીથી
          </button>
        </div>

        <div className="text-[11px] text-slate-400 dark:text-slate-500 flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
          <span>માહિતી સંપૂર્ણ સુરક્ષિત રહે છે</span>
        </div>
      </div>
    </div>
  );
};
