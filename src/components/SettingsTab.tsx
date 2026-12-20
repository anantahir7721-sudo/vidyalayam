import React, { useState } from 'react';
import {
  Sun,
  Moon,
  Laptop,
  CheckCircle2,
  Sparkles,
  ArrowUpCircle,
  Bell,
  KeyRound,
  Building,
  Monitor,
  Smartphone,
  Info,
  ShieldCheck,
  RefreshCw,
  Copy,
  Check,
  ExternalLink,
  GitBranch,
  Send,
  Radio,
} from 'lucide-react';
import { useTheme, ThemeMode } from '../context/ThemeContext';
import { School } from '../types';
import {
  GitHubUpdateInfo,
  getAppVersion,
  getGitHubWebhookUrl,
  sendTestGitHubPushNotification,
} from '../services/appUpdateService';
import {
  checkNotificationPermission,
  requestNotificationPermission,
  sendNotification,
} from '../utils/notificationUtils';
import { VidyalayamLogo } from './VidyalayamLogo';
import { haptic } from '../utils/haptics';
import { useDeviceType } from '../utils/useDeviceType';

interface SettingsTabProps {
  school?: School | null;
  updateInfo?: GitHubUpdateInfo | null;
  onOpenChangePassword?: () => void;
  onOpenNotificationSettings?: () => void;
  onNavigateToProfile?: () => void;
  onBack?: () => void;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({
  school,
  updateInfo,
  onOpenChangePassword,
  onOpenNotificationSettings,
  onNavigateToProfile,
  onBack,
}) => {
  const { theme, themeMode, setThemeMode } = useTheme();
  const device = useDeviceType();
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [testStatus, setTestStatus] = useState<string | null>(null);
  const [showWebhookGuide, setShowWebhookGuide] = useState(false);

  const webhookUrl = getGitHubWebhookUrl();

  const handleCopyWebhook = () => {
    try {
      navigator.clipboard.writeText(webhookUrl);
      setCopiedWebhook(true);
      haptic.success();
      setTimeout(() => setCopiedWebhook(false), 3000);
    } catch {
      // Fallback
    }
  };

  const handleSendTestPush = async () => {
    setSendingTest(true);
    setTestStatus('ટેસ્ટ નોટિફિકેશન મોકલી રહ્યા છીએ...');
    haptic.medium();

    try {
      const perm = await requestNotificationPermission();
      if (perm === 'denied') {
        setTestStatus('⚠️ નોટિફિકેશન પરવાનગી બંધ છે. બ્રાઉઝર સેટિંગ્સમાંથી ચાલુ કરો.');
        setSendingTest(false);
        return;
      }

      const res = await sendTestGitHubPushNotification(
        'તપાસ: GitHub પર નવો કોડ પુશ થયો છે! (ટેસ્ટ નોટિફિકેશન સફળ)'
      );

      if (res.success) {
        setTestStatus('✅ ટેસ્ટ પુશ નોટિફિકેશન મોકલી દેવાયું છે! તમારા ફોન/સ્ક્રીન પર ચેક કરો.');
        haptic.success();
      } else {
        setTestStatus(`⚠️ ${res.message}`);
      }
    } catch (e: any) {
      setTestStatus(`⚠️ ભૂલ: ${e.message || 'Error'}`);
    } finally {
      setSendingTest(false);
      setTimeout(() => setTestStatus(null), 5000);
    }
  };

  const handleSelectMode = (mode: ThemeMode) => {
    haptic.light();
    setThemeMode(mode);
  };

  const handleManualCheckUpdate = async () => {
    setCheckingUpdate(true);
    haptic.medium();
    window.dispatchEvent(new CustomEvent('check-app-update', { detail: { manual: true } }));
    setTimeout(() => {
      setCheckingUpdate(false);
    }, 1500);
  };

  const systemIsDark =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;

  return (
    <div className="max-w-3xl mx-auto space-y-5 pb-12 animate-in fade-in duration-200">
      {/* Clean Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-gradient-to-br from-[#C45A2D] to-[#9d512d] text-white shadow-sm">
            <VidyalayamLogo size={28} />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white leading-tight">
              સેટિંગ્સ
            </h2>
            {school && (
              <p className="text-xs text-slate-500 dark:text-[#a99f91] truncate max-w-[260px]">
                {school.schoolName} · <span className="font-mono">{school.diseCode}</span>
              </p>
            )}
          </div>
        </div>
      </div>

      {/* SECTION 1: THEME */}
      <div className="bg-white dark:bg-white/[0.03] p-4 sm:p-5 rounded-2xl border border-[#E2E8F0] dark:border-white/10 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sun className="w-4 h-4 text-amber-500" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">થીમ</h3>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {themeMode === 'light' ? 'લાઇટ' : themeMode === 'dark' ? 'ડાર્ક' : `ઓટો (${systemIsDark ? 'ડાર્ક' : 'લાઇટ'})`}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => handleSelectMode('light')}
            className={`px-3 py-3 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1.5 ${
              themeMode === 'light'
                ? 'bg-amber-50 border-[#C45A2D] text-[#9d512d] dark:bg-amber-950/30 dark:text-amber-300 ring-1 ring-[#C45A2D]/30 font-bold'
                : 'bg-slate-50 dark:bg-[#121921] border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-white/20'
            }`}
          >
            <Sun className="w-4 h-4" />
            <span className="text-xs font-semibold">લાઇટ</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectMode('dark')}
            className={`px-3 py-3 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1.5 ${
              themeMode === 'dark'
                ? 'bg-slate-900 border-indigo-500 text-white ring-1 ring-indigo-500/30 font-bold'
                : 'bg-slate-50 dark:bg-[#121921] border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-white/20'
            }`}
          >
            <Moon className="w-4 h-4" />
            <span className="text-xs font-semibold">ડાર્ક</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectMode('auto')}
            className={`px-3 py-3 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1.5 ${
              themeMode === 'auto'
                ? 'bg-emerald-50 border-emerald-600 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300 ring-1 ring-emerald-600/30 font-bold'
                : 'bg-slate-50 dark:bg-[#121921] border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-white/20'
            }`}
          >
            <Laptop className="w-4 h-4" />
            <span className="text-xs font-semibold">ઓટો</span>
          </button>
        </div>
      </div>

      {/* SECTION 2: DISPLAY MODE */}
      <div className="bg-white dark:bg-white/[0.03] p-4 sm:p-5 rounded-2xl border border-[#E2E8F0] dark:border-white/10 space-y-3">
        <div className="flex items-center gap-2">
          <Monitor className="w-4 h-4 text-blue-500" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">ડિસ્પ્લે મોડ</h3>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => device.setViewMode('mobile')}
            className={`px-3.5 py-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-center gap-2 text-xs font-semibold ${
              device.viewMode === 'mobile'
                ? 'bg-[#C45A2D] text-white border-[#C45A2D]'
                : 'bg-slate-50 dark:bg-[#121921] border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300'
            }`}
          >
            <Smartphone className="w-4 h-4 shrink-0" />
            <span>મોબાઇલ</span>
          </button>

          <button
            type="button"
            onClick={() => device.setViewMode('desktop')}
            className={`px-3.5 py-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-center gap-2 text-xs font-semibold ${
              device.viewMode === 'desktop'
                ? 'bg-[#C45A2D] text-white border-[#C45A2D]'
                : 'bg-slate-50 dark:bg-[#121921] border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300'
            }`}
          >
            <Monitor className="w-4 h-4 shrink-0" />
            <span>ડેસ્કટોપ</span>
          </button>
        </div>
      </div>

      {/* SECTION 3: QUICK SHORTCUTS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {onOpenNotificationSettings && (
          <button
            type="button"
            onClick={onOpenNotificationSettings}
            className="p-4 rounded-2xl bg-white dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 hover:border-amber-500/50 transition-colors text-left cursor-pointer flex items-center gap-3"
          >
            <div className="p-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <Bell className="w-4 h-4" />
            </div>
            <div className="text-xs font-bold text-slate-900 dark:text-white">સૂચના સેટિંગ્સ</div>
          </button>
        )}

        {school && onOpenChangePassword && (
          <button
            type="button"
            onClick={onOpenChangePassword}
            className="p-4 rounded-2xl bg-white dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 hover:border-blue-500/50 transition-colors text-left cursor-pointer flex items-center gap-3"
          >
            <div className="p-2 rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400">
              <KeyRound className="w-4 h-4" />
            </div>
            <div className="text-xs font-bold text-slate-900 dark:text-white">પાસવર્ડ બદલો</div>
          </button>
        )}

        {school && onNavigateToProfile && (
          <button
            type="button"
            onClick={onNavigateToProfile}
            className="p-4 rounded-2xl bg-white dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 hover:border-emerald-500/50 transition-colors text-left cursor-pointer flex items-center gap-3"
          >
            <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <Building className="w-4 h-4" />
            </div>
            <div className="text-xs font-bold text-slate-900 dark:text-white">શાળા પ્રોફાઇલ</div>
          </button>
        )}
      </div>

      {/* SECTION 4: APP UPDATE */}
      <div className="bg-white dark:bg-white/[0.03] p-4 sm:p-5 rounded-2xl border border-[#E2E8F0] dark:border-white/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-emerald-500 shrink-0" />
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">એપ અપડેટ</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                વર્ઝન {updateInfo?.currentVersion || getAppVersion()}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleManualCheckUpdate}
            disabled={checkingUpdate}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10 cursor-pointer transition-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checkingUpdate ? 'animate-spin text-emerald-600' : ''}`} />
            <span>{checkingUpdate ? 'તપાસી રહ્યું છે...' : 'તપાસો'}</span>
          </button>
        </div>

        {updateInfo?.updateAvailable ? (
          <div className="p-3.5 rounded-xl bg-emerald-600 text-white flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ArrowUpCircle className="w-5 h-5 shrink-0" />
              <div className="text-xs font-bold">
                નવું વર્ઝન ({updateInfo.latestVersion || 'લેટેસ્ટ'}) ઉપલબ્ધ છે
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                window.dispatchEvent(new CustomEvent('check-app-update', { detail: { manual: true } }));
              }}
              className="px-4 py-1.5 bg-white text-emerald-800 rounded-lg text-xs font-bold hover:bg-slate-100 cursor-pointer"
            >
              અપડેટ કરો
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>તમે લેટેસ્ટ વર્ઝન વાપરી રહ્યા છો.</span>
          </div>
        )}
      </div>

      {/* SECTION 5: COLLAPSIBLE DEVELOPER & WEBHOOK TOOLS */}
      <details className="group bg-white dark:bg-white/[0.03] rounded-2xl border border-[#E2E8F0] dark:border-white/10 overflow-hidden">
        <summary className="px-4 sm:px-5 py-3.5 flex items-center justify-between cursor-pointer list-none select-none text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/[0.02]">
          <span className="flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-slate-500" />
            <span>એડવાન્સ્ડ & GitHub વેબહુક સેટિંગ્સ</span>
          </span>
          <span className="text-[11px] text-slate-400 group-open:rotate-180 transition-transform">▼</span>
        </summary>

        <div className="p-4 sm:p-5 border-t border-slate-100 dark:border-white/10 bg-slate-900 text-white space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <Radio className="w-4 h-4 text-amber-400 shrink-0" />
              <h4 className="text-sm font-bold text-white">GitHub પુશ નોટિફિકેશન</h4>
            </div>

            <button
              type="button"
              onClick={handleSendTestPush}
              disabled={sendingTest}
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-all cursor-pointer flex items-center gap-1.5 shrink-0 disabled:opacity-50"
            >
              <Send className={`w-3.5 h-3.5 ${sendingTest ? 'animate-spin' : ''}`} />
              <span>{sendingTest ? 'મોકલી રહ્યું છે...' : 'ટેસ્ટ પુશ'}</span>
            </button>
          </div>

          {testStatus && (
            <div className="p-2.5 rounded-xl bg-slate-800 border border-slate-700 text-xs text-amber-300">
              {testStatus}
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span className="font-semibold">Webhook URL</span>
              <button
                type="button"
                onClick={() => setShowWebhookGuide(!showWebhookGuide)}
                className="text-[11px] text-amber-400 hover:underline cursor-pointer"
              >
                {showWebhookGuide ? 'માર્ગદર્શિકા છુપાવો' : 'સેટઅપ માર્ગદર્શિકા'}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex-1 p-2.5 rounded-xl bg-black/50 border border-slate-700 font-mono text-[11px] text-amber-300 truncate select-all">
                {webhookUrl}
              </div>
              <button
                type="button"
                onClick={handleCopyWebhook}
                className="px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs font-bold cursor-pointer flex items-center gap-1.5 shrink-0"
              >
                {copiedWebhook ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-400">કૉપિ</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>કૉપિ</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {showWebhookGuide && (
            <div className="p-3.5 rounded-xl bg-slate-800/90 border border-amber-500/30 text-xs text-slate-300 space-y-2.5">
              <div className="flex items-center justify-between pb-2 border-b border-slate-700">
                <span className="font-bold text-amber-300">Webhook સેટઅપ</span>
                <a
                  href="https://github.com/anantahir7721-sudo/Vidyalayam-releases/settings/hooks/new"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-[11px] font-bold flex items-center gap-1"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>GitHub Webhooks</span>
                </a>
              </div>
              <ol className="list-decimal list-inside space-y-1.5 text-[11.5px] text-slate-200 leading-relaxed">
                <li>GitHub રિપોઝીટરીના <strong>Settings &gt; Webhooks &gt; Add webhook</strong> ખોલો.</li>
                <li><strong>Payload URL:</strong> ઉપરની વેબહુક લિંક પેસ્ટ કરો.</li>
                <li><strong>Content type:</strong> <strong>application/json</strong> પસંદ કરો.</li>
                <li><strong>Secret:</strong> ખાલી રાખો.</li>
                <li><strong>Just the push event</strong> અને <strong>Active</strong> પસંદ કરીને <strong>Add webhook</strong> દબાવો.</li>
              </ol>
            </div>
          )}

          {updateInfo?.latestCommitMessage && (
            <div className="p-2.5 rounded-xl bg-slate-800/50 border border-slate-700/50 text-[11px] text-slate-300 flex items-center justify-between gap-2">
              <span className="truncate">છેલ્લો કમિટ: {updateInfo.latestCommitMessage}</span>
              {updateInfo.latestCommitSha && (
                <span className="font-mono text-amber-400 font-bold shrink-0">
                  #{updateInfo.latestCommitSha.slice(0, 7)}
                </span>
              )}
            </div>
          )}
        </div>
      </details>
    </div>
  );
};
