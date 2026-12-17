import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { School } from '../types';
import {
  ArrowLeft,
  School as SchoolIcon,
  LogOut,
  ShieldCheck,
  Award,
  BookOpen,
  Users,
  UserCheck,
  CreditCard,
  FileText,
  Building,
  BarChart3,
  ChevronDown,
  LayoutDashboard,
  Menu,
  X,
  Sparkles,
  ClipboardList,
  KeyRound,
  MessageSquare,
  UserPlus,
  Smartphone,
  Monitor,
  RotateCcw,
  RefreshCw,
  Bell,
  Settings,
  Cake,
  FileSpreadsheet,
  Send,
  ArrowRightLeft,
} from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import { ChangePasswordModal } from './ChangePasswordModal';
import { NotificationSettingsModal } from './NotificationSettingsModal';
import { VidyalayamLogo } from './VidyalayamLogo';
import { useDeviceType } from '../utils/useDeviceType';
import { GitHubUpdateInfo } from '../services/appUpdateService';

export type ActiveTabType =
  | 'overview'
  | 'notice_board'
  | 'students'
  | 'admissions'
  | 'staff'
  | 'birthdays'
  | 'marks'
  | 'exams'
  | 'exam_file'
  | 'online_exams'
  | 'results'
  | 'parent_messaging'
  | 'idcards'
  | 'certificates'
  | 'outward_letters'
  | 'promotion_dropbox'
  | 'reports'
  | 'profile'
  | 'subjects'
  | 'security'
  | 'settings';

interface NavbarProps {
  school: School | null;
  onLogout: () => void;
  activeTab: ActiveTabType;
  setActiveTab: (tab: ActiveTabType) => void;
  canGoBack?: boolean;
  onBack?: () => void;
  updateInfo?: GitHubUpdateInfo | null;
}

export const Navbar: React.FC<NavbarProps> = ({
  school,
  onLogout,
  activeTab,
  setActiveTab,
  canGoBack = false,
  onBack,
  updateInfo,
}) => {
  const device = useDeviceType();
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [notificationSettingsOpen, setNotificationSettingsOpen] = useState(false);
  const moreMenuBtnRef = useRef<HTMLButtonElement>(null);
  const moreMenuDropdownRef = useRef<HTMLDivElement>(null);
  const [dropdownCoords, setDropdownCoords] = useState<{ top: number; right: number }>({ top: 0, right: 0 });

  const updateDropdownCoords = () => {
    if (moreMenuBtnRef.current) {
      const rect = moreMenuBtnRef.current.getBoundingClientRect();
      setDropdownCoords({
        top: rect.bottom + 8,
        right: Math.max(16, window.innerWidth - rect.right),
      });
    }
  };

  const handleToggleMoreMenu = () => {
    if (!moreMenuOpen) {
      updateDropdownCoords();
      setMoreMenuOpen(true);
    } else {
      setMoreMenuOpen(false);
    }
  };

  // Close dropdowns on outside click or Escape
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        moreMenuBtnRef.current &&
        !moreMenuBtnRef.current.contains(target) &&
        moreMenuDropdownRef.current &&
        !moreMenuDropdownRef.current.contains(target)
      ) {
        setMoreMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMoreMenuOpen(false);
        setMobileDrawerOpen(false);
      }
    };

    const handleScrollOrResize = () => {
      if (moreMenuOpen) {
        updateDropdownCoords();
      }
    };

    if (moreMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      window.addEventListener('resize', handleScrollOrResize);
      window.addEventListener('scroll', handleScrollOrResize, true);
    }
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [moreMenuOpen]);

  // Lock body scroll when mobile drawer is open
  useEffect(() => {
    if (mobileDrawerOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileDrawerOpen]);

  const mainTabs: { id: ActiveTabType; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'ડેશબોર્ડ', icon: <LayoutDashboard className="w-3.5 h-3.5" /> },
    { id: 'students', label: 'વિદ્યાર્થીઓ', icon: <Users className="w-3.5 h-3.5" /> },
    { id: 'results', label: '📊 પરિણામ (Results)', icon: <Award className="w-3.5 h-3.5 text-amber-500" /> },
    { id: 'staff', label: 'સ્ટાફ', icon: <UserCheck className="w-3.5 h-3.5" /> },
    { id: 'exam_file', label: '📁 પરીક્ષા ફાઇલ', icon: <FileSpreadsheet className="w-3.5 h-3.5 text-indigo-500" /> },
    { id: 'admissions', label: 'નવા પ્રવેશ', icon: <UserPlus className="w-3.5 h-3.5 text-blue-500" /> },
    { id: 'birthdays', label: '🎂 જન્મદિવસ', icon: <Cake className="w-3.5 h-3.5 text-pink-500" /> },
    { id: 'online_exams', label: '📝 ઓનલાઇન MCQ', icon: <FileText className="w-3.5 h-3.5 text-emerald-400" /> },
    { id: 'parent_messaging', label: 'વાલી સંચાર', icon: <MessageSquare className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" /> },
    { id: 'idcards', label: 'ID Cards', icon: <CreditCard className="w-3.5 h-3.5" /> },
  ];

  const moreTabs: { id: ActiveTabType; label: string; icon: React.ReactNode }[] = [
    { id: 'promotion_dropbox', label: '🔄 પ્રમોશન & ડ્રોપબોક્સ (Promotion)', icon: <ArrowRightLeft className="w-3.5 h-3.5 text-emerald-500" /> },
    { id: 'outward_letters', label: '✉️ જાવક પત્ર (Outward Letter)', icon: <Send className="w-3.5 h-3.5 text-blue-500" /> },
    { id: 'exams', label: 'પરીક્ષાઓ & કસોટી', icon: <ClipboardList className="w-3.5 h-3.5 text-orange-500" /> },
    { id: 'certificates', label: 'બોનાફાઈડ / પ્રમાણપત્ર', icon: <FileText className="w-3.5 h-3.5" /> },
    { id: 'reports', label: 'શાળા અહેવાલો / Excel', icon: <BarChart3 className="w-3.5 h-3.5" /> },
    { id: 'profile', label: 'શાળા પ્રોફાઇલ', icon: <Building className="w-3.5 h-3.5" /> },
    { id: 'subjects', label: 'વિષય વ્યવસ્થાપન', icon: <BookOpen className="w-3.5 h-3.5" /> },
    { id: 'settings', label: '⚙️ સેટિંગ્સ (Settings)', icon: <Settings className="w-3.5 h-3.5 text-[#C45A2D] dark:text-[#f59c73]" /> },
  ];

  const allTabs = [...mainTabs, ...moreTabs];
  const isMoreActive = moreTabs.some((t) => t.id === activeTab);

  const handleSelectTab = (tabId: ActiveTabType) => {
    setActiveTab(tabId);
    setMoreMenuOpen(false);
    setMobileDrawerOpen(false);
  };

  return (
    <>
      <header
        style={{
          paddingTop: 'max(env(safe-area-inset-top, 0px), var(--system-status-bar-height, 0px))',
        }}
        className="app-header bg-white/85 dark:bg-[#121921]/95 border-b border-[#E2E8F0] dark:border-white/10 text-slate-900 dark:text-[#e4ded6] sticky top-0 z-40 shadow-xs dark:shadow-xl backdrop-blur-xl transition-colors duration-200"
      >
      {/* Top institutional strip: Visible on tablet & desktop (hidden on mobile to prevent status bar collision) */}
      <div className="top-strip hidden md:flex bg-[#F8FAFC]/90 dark:bg-[#090c10]/95 px-3 sm:px-4 py-1.5 border-b border-[#E2E8F0] dark:border-white/10 text-xs justify-between items-center text-slate-600 dark:text-[#a99f91] transition-colors duration-200">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <span className="inline-block w-2 h-2 rounded-full bg-[#C45A2D] animate-pulse"></span>
          <span className="font-bold text-slate-900 dark:text-[#e4ded6] text-[11px] sm:text-xs">Vidyalayam</span>
          <span className="text-slate-400 dark:text-[#a99f91]/40 hidden sm:inline">•</span>
          <span className="text-[#C45A2D] dark:text-[#f59c73] font-semibold text-[10px] sm:text-xs hidden sm:inline">by NRChad</span>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          {/* Active device indicator & manual toggle */}
          <button
            type="button"
            onClick={() => {
              const next =
                device.viewMode === 'mobile'
                  ? 'desktop'
                  : device.viewMode === 'desktop'
                  ? 'auto'
                  : device.isMobile
                  ? 'desktop'
                  : 'mobile';
              device.setViewMode(next);
            }}
            className="inline-flex items-center gap-1 bg-white/90 dark:bg-[#202d38] text-slate-800 dark:text-[#e4ded6] border border-[#E2E8F0] dark:border-white/15 px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-semibold shadow-xs cursor-pointer hover:border-[#C45A2D] transition-all"
            title={`મોડ: ${device.effectiveType === 'mobile' ? 'મોબાઇલ ઓપ્ટિમાઇઝ્ડ' : 'ડેસ્કટોપ મોડ'} (${device.viewMode === 'auto' ? 'ઓટો ડિવાઇસ' : 'મેન્યુઅલ'}). ક્લિક કરીને બદલો.`}
          >
            {device.effectiveType === 'mobile' ? (
              <>
                <Smartphone className="w-3 h-3 text-[#C45A2D] dark:text-[#f59c73]" />
                <span>મોબાઇલ</span>
              </>
            ) : (
              <>
                <Monitor className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                <span>ડેસ્કટોપ</span>
              </>
            )}
            {device.viewMode !== 'auto' && (
              <span className="w-1.5 h-1.5 rounded-full bg-[#C45A2D] animate-pulse"></span>
            )}
          </button>

          <span className="bg-white/90 dark:bg-[#202d38] text-slate-800 dark:text-[#e4ded6] border border-[#E2E8F0] dark:border-white/15 px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-mono shadow-xs hidden xs:inline">
            ગુજરાત શાળાઓ
          </span>
          <button
            type="button"
            onClick={() => setNotificationSettingsOpen(true)}
            className="p-1 sm:p-1.5 rounded-xl bg-white/90 dark:bg-[#202d38] text-slate-700 dark:text-[#e4ded6] border border-[#E2E8F0] dark:border-white/15 hover:text-amber-600 dark:hover:text-amber-400 shadow-xs cursor-pointer active:scale-95 transition-all flex items-center justify-center ml-1"
            title="સૂચના સેટિંગ્સ (Notification Settings)"
          >
            <Bell className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-600 dark:text-amber-400" />
          </button>
          <button
            type="button"
            onClick={() => handleSelectTab('settings')}
            className={`p-1 sm:p-1.5 rounded-xl border transition-all cursor-pointer shadow-xs ml-1 flex items-center justify-center ${
              activeTab === 'settings'
                ? 'bg-[#C45A2D] text-white border-[#C45A2D]'
                : 'bg-white/90 dark:bg-[#202d38] text-slate-700 dark:text-[#e4ded6] border-[#E2E8F0] dark:border-white/15 hover:text-[#C45A2D]'
            }`}
            title="સેટિંગ્સ (Settings - થીમ, ડિસ્પ્લે & અપડેટ્સ)"
          >
            <Settings className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
        </div>
      </div>

      {/* Main navigation bar */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2 sm:py-2.5 flex items-center justify-between gap-2 sm:gap-4">
        {/* Brand & School info: Heading is ALWAYS Vidyalayam as requested */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <button
            onClick={() => handleSelectTab('overview')}
            className="shrink-0 cursor-pointer transition-transform hover:scale-105"
            title="Dashboard Overview"
          >
            <VidyalayamLogo size={38} glow />
          </button>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base lg:text-lg font-black tracking-tight text-slate-900 dark:text-[#e4ded6] truncate" title="Vidyalayam">
              Vidyalayam
            </h1>
            <p className="text-[10px] sm:text-[11px] text-[#C45A2D] dark:text-[#f59c73] font-semibold tracking-wide truncate">
              {school ? (school.schoolName ? `${school.schoolName}${school.diseCode ? ` • DISE: ${school.diseCode}` : ''}` : 'વિદ્યાલયમ') : 'વિદ્યાલયમ • Created by NR Chad'}
            </p>
          </div>
        </div>

        {school ? (
          <>
            {/* Desktop Navigation Menu (Visible on lg screens >= 1024px) */}
            <div className="hidden lg:flex items-center gap-2 shrink-0">
              {canGoBack && onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-white/90 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-800 dark:text-[#e4ded6] border border-[#E2E8F0] dark:border-white/10 text-xs font-bold transition-all cursor-pointer shadow-xs active:scale-95 touch-manipulation min-h-[38px]"
                  title="પાછળના મેનુ પર જાઓ (Go Back)"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-[#C45A2D] dark:text-[#f59c73]" />
                  <span>પાછળ</span>
                </button>
              )}

              <nav className="flex items-center bg-white/80 dark:bg-white/5 backdrop-blur-xl p-1 rounded-2xl border border-[#E2E8F0] dark:border-white/10 text-xs shrink-0 shadow-xs">
                {mainTabs.map((tab) => {
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => handleSelectTab(tab.id)}
                      className={`px-2.5 py-2 rounded-xl font-bold transition-all touch-manipulation min-h-[38px] flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                        isActive
                          ? 'bg-[#FBE9DF] text-[#C45A2D] dark:bg-[#9d512d] dark:text-white shadow-xs'
                          : 'text-[#475569] dark:text-[#a99f91] hover:text-[#0F172A] dark:hover:text-[#e4ded6] hover:bg-slate-100/70 dark:hover:bg-white/5'
                      }`}
                    >
                      {tab.icon}
                      <span>{tab.label}</span>
                      {tab.id === 'admissions' && school?.admissionSettings?.isOpen && (
                        <span className="bg-emerald-500 text-white text-[9px] font-black px-1.5 py-0.5 rounded-full uppercase tracking-tighter animate-pulse shadow-xs">
                          OPEN
                        </span>
                      )}
                    </button>
                  );
                })}

                {/* More Dropdown */}
                <div className="relative inline-block">
                  <button
                    ref={moreMenuBtnRef}
                    type="button"
                    onClick={handleToggleMoreMenu}
                    aria-expanded={moreMenuOpen}
                    className={`px-2.5 py-2 rounded-xl font-bold transition-all touch-manipulation min-h-[38px] flex items-center gap-1 cursor-pointer ${
                      isMoreActive
                        ? 'bg-[#FBE9DF] text-[#C45A2D] dark:bg-[#9d512d] dark:text-white shadow-xs'
                        : 'text-[#475569] dark:text-[#a99f91] hover:text-[#0F172A] dark:hover:text-[#e4ded6] hover:bg-slate-100/70 dark:hover:bg-white/5'
                    }`}
                  >
                    <span>વધુ</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        moreMenuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {moreMenuOpen &&
                    createPortal(
                      <div
                        ref={moreMenuDropdownRef}
                        style={{
                          position: 'fixed',
                          top: `${dropdownCoords.top}px`,
                          right: `${dropdownCoords.right}px`,
                          zIndex: 99999,
                        }}
                        className="w-64 bg-white/95 dark:bg-[#16202c] rounded-2xl border border-[#E2E8F0] dark:border-white/20 p-2 shadow-2xl divide-y divide-[#E2E8F0] dark:divide-white/10 animate-in fade-in zoom-in-95 duration-150 backdrop-blur-xl"
                      >
                        <div className="px-3 py-1.5 text-[11px] font-bold text-[#C45A2D] dark:text-[#f59c73] uppercase tracking-wider flex items-center justify-between">
                          <span>વધુ વિકલ્પો (More Options)</span>
                          <span className="text-[10px] text-slate-400 font-normal">ESC બંધ કરવા</span>
                        </div>
                        <div className="pt-1 space-y-1">
                          {moreTabs.map((tab) => (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => {
                                setMoreMenuOpen(false);
                                handleSelectTab(tab.id);
                              }}
                              className={`w-full px-3 py-2.5 rounded-xl text-xs font-bold text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                                activeTab === tab.id
                                  ? 'bg-[#FBE9DF] text-[#C45A2D] dark:bg-[#9d512d] dark:text-white shadow-xs'
                                  : 'text-slate-700 dark:text-[#e4ded6] hover:bg-slate-100/80 dark:hover:bg-white/10'
                              }`}
                            >
                              <span className={`${activeTab === tab.id ? 'text-[#C45A2D] dark:text-white' : 'text-[#C45A2D] dark:text-[#f59c73]'}`}>
                                {tab.icon}
                              </span>
                              <span className="truncate">{tab.label}</span>
                            </button>
                          ))}
                        </div>
                        <div className="pt-1.5 border-t border-[#E2E8F0] dark:border-white/10">
                          <button
                            type="button"
                            onClick={() => {
                              setMoreMenuOpen(false);
                              window.dispatchEvent(new CustomEvent('check-app-update', { detail: { manual: true } }));
                            }}
                            className={`w-full px-3 py-2 rounded-xl text-xs font-bold text-left flex items-center justify-between transition-all cursor-pointer ${
                              updateInfo?.updateAvailable
                                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-xs animate-pulse'
                                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              {updateInfo?.updateAvailable ? (
                                <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                              ) : (
                                <RefreshCw className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              )}
                              <span>{updateInfo?.updateAvailable ? '🚀 નવી અપડેટ ઉપલબ્ધ છે!' : 'અપડેટ તપાસો (Check Update)'}</span>
                            </div>
                            {updateInfo?.updateAvailable && (
                              <span className="w-2 h-2 rounded-full bg-amber-300 animate-ping shrink-0" />
                            )}
                          </button>
                        </div>
                      </div>,
                      document.body
                    )}
                </div>
              </nav>

              {school && (
                <button
                  id="btn-nav-change-password"
                  onClick={() => setChangePasswordOpen(true)}
                  className="flex items-center gap-1.5 bg-amber-500/10 dark:bg-amber-500/20 hover:bg-amber-500/20 dark:hover:bg-amber-500/30 text-amber-700 dark:text-amber-300 border border-amber-400/40 dark:border-amber-500/30 px-3 py-2 rounded-2xl text-xs font-semibold transition-all shrink-0 touch-manipulation min-h-[38px] cursor-pointer shadow-xs"
                  title="શાળા પાસવર્ડ બદલો (Change Password)"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span className="hidden 2xl:inline">પાસવર્ડ</span>
                </button>
              )}

              <button
                id="btn-sign-out"
                onClick={onLogout}
                className="flex items-center gap-1.5 bg-white/90 dark:bg-transparent hover:bg-rose-50 dark:hover:bg-rose-950/60 text-slate-700 dark:text-[#a99f91] hover:text-rose-600 dark:hover:text-rose-300 border border-[#E2E8F0] dark:border-white/10 hover:border-rose-300 dark:hover:border-rose-800/60 px-3 py-2 rounded-2xl text-xs font-semibold transition-all shrink-0 touch-manipulation min-h-[38px] cursor-pointer shadow-xs"
                title="Sign out"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Logout</span>
              </button>
            </div>

            {/* Mobile / Tablet Header Controls (Visible on < lg screens) */}
            <div className="flex lg:hidden items-center gap-1 sm:gap-1.5 shrink-0">
              {canGoBack && onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-white/90 hover:bg-slate-100 dark:bg-white/10 dark:hover:bg-white/15 text-slate-800 dark:text-[#e4ded6] border border-[#E2E8F0] dark:border-white/15 transition-all cursor-pointer touch-manipulation min-h-[36px] active:scale-95 shadow-xs shrink-0"
                  title="પાછળના મેનુ પર જાઓ (Go Back)"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-[#C45A2D] dark:text-[#f59c73]" />
                  <span className="text-[11px] sm:text-xs">પાછળ</span>
                </button>
              )}

              {/* Quick Students button on tablets only (>= sm) */}
              <button
                type="button"
                onClick={() => handleSelectTab('students')}
                className={`hidden sm:flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer touch-manipulation min-h-[36px] ${
                  activeTab === 'students'
                    ? 'bg-[#FBE9DF] text-[#C45A2D] border-[#C45A2D]/30 dark:bg-[#9d512d] dark:text-white dark:border-[#9d512d] shadow-xs'
                    : 'bg-white/90 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-800 dark:text-white border-[#E2E8F0] dark:border-white/15'
                }`}
                title="વિદ્યાર્થીઓ"
              >
                <Users className={`w-3.5 h-3.5 ${activeTab === 'students' ? 'text-[#C45A2D] dark:text-white' : 'text-[#C45A2D] dark:text-[#f59c73]'}`} />
                <span className="text-[11px] sm:text-xs">વિદ્યાર્થીઓ</span>
              </button>

              {/* Settings button directly in mobile header */}
              <button
                type="button"
                onClick={() => handleSelectTab('settings')}
                className={`p-1.5 sm:p-2 rounded-xl text-xs font-bold border transition-all cursor-pointer touch-manipulation min-h-[36px] min-w-[36px] flex items-center justify-center shrink-0 ${
                  activeTab === 'settings'
                    ? 'bg-[#FBE9DF] text-[#C45A2D] border-[#C45A2D]/30 dark:bg-[#9d512d] dark:text-white dark:border-transparent shadow-xs'
                    : 'bg-white/90 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-800 dark:text-[#e4ded6] border border-[#E2E8F0] dark:border-white/15'
                }`}
                title="સેટિંગ્સ (Settings - થીમ, ડિવાઇસ & અપડેટ્સ)"
              >
                <Settings className="w-4 h-4 text-[#C45A2D] dark:text-[#f59c73]" />
              </button>

              {/* Mobile Drawer Menu Button */}
              <button
                type="button"
                onClick={() => setMobileDrawerOpen((prev) => !prev)}
                className={`flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer touch-manipulation min-h-[36px] ${
                  mobileDrawerOpen
                    ? 'bg-[#FBE9DF] text-[#C45A2D] border-[#C45A2D]/40 dark:bg-[#9d512d] dark:text-white dark:border-[#f59c73]/40 shadow-xs'
                    : 'bg-white/90 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-800 dark:text-white border-[#E2E8F0] dark:border-white/15'
                }`}
                aria-label="Navigation Menu"
              >
                {mobileDrawerOpen ? (
                  <X className="w-4 h-4 text-[#C45A2D] dark:text-white" />
                ) : (
                  <Menu className="w-4 h-4 text-[#C45A2D] dark:text-[#f59c73]" />
                )}
                <span className="text-[11px] sm:text-xs">મેનુ</span>
              </button>

              <button
                type="button"
                onClick={onLogout}
                className="p-1.5 sm:p-2 rounded-xl bg-white/90 dark:bg-white/5 hover:bg-rose-50 dark:hover:bg-rose-950/60 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-300 border border-[#E2E8F0] dark:border-white/15 transition-all cursor-pointer touch-manipulation min-h-[36px] min-w-[36px] flex items-center justify-center shadow-xs shrink-0"
                title="Logout"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </>
        ) : (
          <div className="flex items-center gap-2">
            <ThemeToggle />
          </div>
        )}
      </div>

      {/* Mobile Full-Screen Navigation Drawer via Portal to document.body */}
      {school && mobileDrawerOpen && typeof document !== 'undefined' && createPortal(
        <div
          className="lg:hidden fixed inset-0 z-[99999] bg-black/70 backdrop-blur-md flex flex-col justify-end sm:justify-center animate-in fade-in duration-200"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileDrawerOpen(false);
          }}
        >
          <div className="w-full h-full max-h-[100dvh] bg-[#F5F7FA] dark:bg-[#0c1219] text-slate-800 dark:text-[#e4ded6] flex flex-col shadow-2xl overflow-hidden">
            {/* Drawer Header with Close Button */}
            <div className="bg-white/90 dark:bg-[#121921] border-b border-[#E2E8F0] dark:border-white/15 px-4 pt-[max(12px,calc(var(--safe-area-top,env(safe-area-inset-top,0px))+8px))] pb-3 flex items-center justify-between shrink-0 shadow-xs backdrop-blur-xl">
              <div className="flex items-center gap-3 min-w-0">
                <VidyalayamLogo size={36} />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 dark:text-white truncate">{school.schoolName}</div>
                  <div className="text-xs text-[#C45A2D] dark:text-[#f59c73] font-mono mt-0.5">
                    DISE: {school.diseCode} {school.district ? `• ${school.district}` : ''}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <ThemeToggle compact />
                <button
                  onClick={() => setMobileDrawerOpen(false)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-800 dark:text-white text-xs font-bold transition-colors cursor-pointer touch-manipulation border border-[#E2E8F0] dark:border-transparent"
                  aria-label="Close menu"
                >
                  <X className="w-4 h-4" />
                  <span>બંધ કરો</span>
                </button>
              </div>
            </div>

            {/* Drawer Menu Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 pb-12 bg-[#F5F7FA] dark:bg-[#0c1219]">
              {/* Device Mode Switcher */}
              <div className="p-3 rounded-2xl bg-white/90 dark:bg-white/[0.04] border border-[#E2E8F0] dark:border-white/10 shadow-xs space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#C45A2D] dark:text-[#f59c73] uppercase tracking-wider text-[11px]">
                    ડિસ્પ્લે / ડિવાઇસ મોડ (Device View)
                  </span>
                  <span className="text-[10px] text-slate-500 font-mono">
                    {device.screenWidth}px ({device.deviceType})
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-black/40">
                  <button
                    type="button"
                    onClick={() => device.setViewMode('mobile')}
                    className={`py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition-all ${
                      device.viewMode === 'mobile'
                        ? 'bg-[#C45A2D] text-white shadow-xs dark:bg-[#9d512d]'
                        : 'text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>મોબાઇલ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => device.setViewMode('desktop')}
                    className={`py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition-all ${
                      device.viewMode === 'desktop'
                        ? 'bg-[#C45A2D] text-white shadow-xs dark:bg-[#9d512d]'
                        : 'text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    <span>ડેસ્કટોપ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => device.setViewMode('auto')}
                    className={`py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition-all ${
                      device.viewMode === 'auto'
                        ? 'bg-[#C45A2D] text-white shadow-xs dark:bg-[#9d512d]'
                        : 'text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>ઓટો</span>
                  </button>
                </div>
              </div>
              {/* Quick Profile Access */}
              <div className="p-3.5 rounded-2xl bg-white/90 dark:bg-white/[0.04] border border-[#E2E8F0] dark:border-white/10 flex items-center justify-between shadow-xs">
                <div className="min-w-0">
                  <div className="text-xs text-slate-500 dark:text-[#a99f91]">સક્રિય શાળા પ્રોફાઇલ</div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white truncate">{school.schoolName}</div>
                </div>
                <button
                  onClick={() => handleSelectTab('profile')}
                  className="px-3.5 py-1.5 rounded-xl bg-[#C45A2D] hover:bg-[#A8481F] dark:bg-[#9d512d] dark:hover:bg-[#b55e34] text-xs font-bold text-white shadow-xs cursor-pointer"
                >
                  પ્રોફાઇલ જુઓ
                </button>
              </div>

              {/* Main Tabs Group */}
              <div>
                <div className="text-[11px] font-bold text-[#C45A2D] dark:text-[#f59c73] uppercase tracking-wider px-1 mb-2">
                  મુખ્ય વિભાગો (Core Modules)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {mainTabs.map((tab) => {
                    const isActive = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => handleSelectTab(tab.id)}
                        className={`w-full px-4 py-3 rounded-2xl text-xs font-bold text-left flex items-center justify-between transition-all cursor-pointer min-h-[48px] border shadow-xs ${
                          isActive
                            ? 'bg-[#FBE9DF] text-[#C45A2D] border-[#C45A2D]/30 dark:bg-[#9d512d] dark:text-white dark:border-[#f59c73]/60 shadow-sm'
                            : 'bg-white/90 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-800 dark:text-slate-200 border-[#E2E8F0] dark:border-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className={`p-2 rounded-xl ${isActive ? 'bg-[#C45A2D]/15 text-[#C45A2D] dark:bg-white/20 dark:text-white' : 'bg-slate-100 dark:bg-white/5 text-[#C45A2D] dark:text-[#f59c73]'}`}>
                            {tab.icon}
                          </span>
                          <span className="text-sm font-semibold">{tab.label}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {tab.id === 'admissions' && school?.admissionSettings?.isOpen && (
                            <span className="bg-emerald-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider animate-pulse shadow-xs">
                              OPEN
                            </span>
                          )}
                          {isActive && <span className="w-2.5 h-2.5 rounded-full bg-[#C45A2D] dark:bg-white shadow-xs" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* School Tools & Reports Group */}
              <div>
                <div className="text-[11px] font-bold text-slate-500 dark:text-[#a99f91] uppercase tracking-wider px-1 mb-2">
                  શાળા સાધનો & અહેવાલો (Tools & Reports)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {moreTabs.map((tab) => {
                    const isActive = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => handleSelectTab(tab.id)}
                        className={`w-full px-4 py-3 rounded-2xl text-xs font-bold text-left flex items-center justify-between transition-all cursor-pointer min-h-[48px] border shadow-xs ${
                          isActive
                            ? 'bg-[#FBE9DF] text-[#C45A2D] border-[#C45A2D]/30 dark:bg-[#9d512d] dark:text-white dark:border-[#f59c73]/60 shadow-sm'
                            : 'bg-white/90 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-800 dark:text-slate-200 border-[#E2E8F0] dark:border-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className={`p-2 rounded-xl ${isActive ? 'bg-[#C45A2D]/15 text-[#C45A2D] dark:bg-white/20 dark:text-white' : 'bg-slate-100 dark:bg-white/5 text-[#C45A2D] dark:text-[#f59c73]'}`}>
                            {tab.icon}
                          </span>
                          <span className="text-sm font-semibold">{tab.label}</span>
                        </div>
                        {isActive && <span className="w-2.5 h-2.5 rounded-full bg-[#C45A2D] dark:bg-white shadow-xs" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Mobile Drawer Logout & Close Actions */}
              <div className="pt-3 border-t border-[#E2E8F0] dark:border-white/10 space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    handleSelectTab('settings');
                  }}
                  className={`w-full py-3 px-4 rounded-2xl border text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer min-h-[44px] shadow-xs ${
                    activeTab === 'settings'
                      ? 'bg-[#FBE9DF] text-[#C45A2D] border-[#C45A2D]/30 dark:bg-[#9d512d] dark:text-white'
                      : 'bg-white dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-800 dark:text-white border-[#E2E8F0] dark:border-white/10'
                  }`}
                >
                  <Settings className="w-4 h-4 text-[#C45A2D] dark:text-[#f59c73] shrink-0" />
                  <span>⚙️ સેટિંગ્સ & થીમ (Settings)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    setNotificationSettingsOpen(true);
                  }}
                  className="w-full py-3 px-4 rounded-2xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-900 dark:text-amber-300 border border-amber-400/30 text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer min-h-[44px] shadow-xs"
                >
                  <Bell className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>સૂચના સેટિંગ્સ (Notification Settings)</span>
                </button>

                {school && (
                  <button
                    onClick={() => {
                      setMobileDrawerOpen(false);
                      setChangePasswordOpen(true);
                    }}
                    className="w-full py-3 px-4 rounded-2xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-500/30 text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer min-h-[44px] shadow-xs"
                  >
                    <KeyRound className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                    <span>શાળા પાસવર્ડ બદલો (Change Password)</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    window.dispatchEvent(new CustomEvent('check-app-update', { detail: { manual: true } }));
                  }}
                  className={`w-full py-3 px-4 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer min-h-[44px] shadow-xs ${
                    updateInfo?.updateAvailable
                      ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md animate-pulse'
                      : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-900 dark:text-emerald-300 border border-emerald-400/30'
                  }`}
                >
                  {updateInfo?.updateAvailable ? (
                    <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                  ) : (
                    <RefreshCw className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  )}
                  <span>{updateInfo?.updateAvailable ? '🚀 નવી એપ અપડેટ ઉપલબ્ધ છે (ક્લિક કરો)' : '🔄 અપડેટ તપાસો (Check for Updates)'}</span>
                </button>

                <button
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    onLogout();
                  }}
                  className="w-full py-3 px-4 rounded-2xl bg-rose-100 hover:bg-rose-200 dark:bg-rose-500/20 dark:hover:bg-rose-500/30 text-rose-950 dark:text-rose-200 border-2 border-rose-300 dark:border-rose-500/30 text-xs font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer min-h-[48px] shadow-xs"
                >
                  <LogOut className="w-4 h-4 text-rose-800 dark:text-rose-300 shrink-0" />
                  <span className="text-rose-950 dark:text-rose-200 font-extrabold">શાળા લોગ આઉટ કરો (Logout)</span>
                </button>

                <button
                  onClick={() => setMobileDrawerOpen(false)}
                  className="w-full py-3 px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 text-slate-800 dark:text-slate-300 border border-[#E2E8F0] dark:border-white/10 text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer min-h-[44px]"
                >
                  <X className="w-4 h-4" />
                  <span>મેનુ બંધ કરો (Close)</span>
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Mobile Convenient Bottom Navigation Bar via Portal to document.body */}
      {school && !mobileDrawerOpen && typeof document !== 'undefined' && createPortal(
        <div className="mobile-bottom-nav lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/90 dark:bg-[#0e141c]/95 backdrop-blur-xl border-t border-[#E2E8F0] dark:border-white/10 py-1.5 px-3 flex items-center justify-around shadow-xl transition-colors duration-200">
          <button
            onClick={() => handleSelectTab('overview')}
            className={`flex flex-col items-center gap-0.5 py-1 px-3 rounded-2xl transition-all cursor-pointer ${
              activeTab === 'overview'
                ? 'bg-[#FBE9DF] text-[#C45A2D] dark:bg-[#9d512d] dark:text-white font-bold shadow-xs'
                : 'text-[#64748B] hover:text-[#0F172A] dark:text-[#a99f91] dark:hover:text-white font-medium'
            }`}
          >
            <div className={`p-1 rounded-xl ${activeTab === 'overview' ? 'text-[#C45A2D] dark:text-white' : 'bg-transparent'}`}>
              <SchoolIcon className="w-4 h-4" />
            </div>
            <span className="text-[10px]">ડેશબોર્ડ</span>
          </button>

          <button
            onClick={() => handleSelectTab('students')}
            className={`flex flex-col items-center gap-0.5 py-1 px-3 rounded-2xl transition-all cursor-pointer ${
              activeTab === 'students'
                ? 'bg-[#FBE9DF] text-[#C45A2D] dark:bg-[#9d512d] dark:text-white font-bold shadow-xs'
                : 'text-[#64748B] hover:text-[#0F172A] dark:text-[#a99f91] dark:hover:text-white font-medium'
            }`}
          >
            <div className={`p-1 rounded-xl ${activeTab === 'students' ? 'text-[#C45A2D] dark:text-white' : 'bg-transparent'}`}>
              <Users className="w-4 h-4" />
            </div>
            <span className="text-[10px]">વિદ્યાર્થીઓ</span>
          </button>

          <button
            onClick={() => handleSelectTab('staff')}
            className={`flex flex-col items-center gap-0.5 py-1 px-3 rounded-2xl transition-all cursor-pointer ${
              activeTab === 'staff'
                ? 'bg-[#FBE9DF] text-[#C45A2D] dark:bg-[#9d512d] dark:text-white font-bold shadow-xs'
                : 'text-[#64748B] hover:text-[#0F172A] dark:text-[#a99f91] dark:hover:text-white font-medium'
            }`}
          >
            <div className={`p-1 rounded-xl ${activeTab === 'staff' ? 'text-[#C45A2D] dark:text-white' : 'bg-transparent'}`}>
              <UserCheck className="w-4 h-4" />
            </div>
            <span className="text-[10px]">સ્ટાફ</span>
          </button>

          <button
            onClick={() => handleSelectTab('results')}
            className={`flex flex-col items-center gap-0.5 py-1 px-3 rounded-2xl transition-all cursor-pointer ${
              activeTab === 'results'
                ? 'bg-[#FBE9DF] text-[#C45A2D] dark:bg-[#9d512d] dark:text-white font-bold shadow-xs'
                : 'text-[#64748B] hover:text-[#0F172A] dark:text-[#a99f91] dark:hover:text-white font-medium'
            }`}
          >
            <div className={`p-1 rounded-xl ${activeTab === 'results' ? 'text-[#C45A2D] dark:text-white' : 'bg-transparent'}`}>
              <Award className="w-4 h-4 text-amber-500" />
            </div>
            <span className="text-[10px]">પરિણામ</span>
          </button>

          <button
            onClick={() => setMobileDrawerOpen(true)}
            className="flex flex-col items-center gap-0.5 py-1 px-3 rounded-2xl text-[#64748B] hover:text-[#0F172A] dark:text-[#f59c73] dark:hover:text-white transition-all cursor-pointer font-medium"
          >
            <div className="p-1 rounded-xl bg-slate-100 dark:bg-white/5 border border-[#E2E8F0] dark:border-white/10">
              <Menu className="w-4 h-4 text-[#C45A2D] dark:text-[#f59c73]" />
            </div>
            <span className="text-[10px]">મેનુ</span>
          </button>
        </div>,
        document.body
      )}
    </header>

    {/* School Change Password Modal */}
    {school && changePasswordOpen && (
      <ChangePasswordModal
        isOpen={changePasswordOpen}
        onClose={() => setChangePasswordOpen(false)}
        school={school}
      />
    )}

    {/* School Notification Settings Modal */}
    <NotificationSettingsModal
      isOpen={notificationSettingsOpen}
      onClose={() => setNotificationSettingsOpen(false)}
      schoolName={school?.schoolName}
    />
  </>
);
};
