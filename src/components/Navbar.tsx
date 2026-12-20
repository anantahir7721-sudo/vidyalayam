import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { School } from '../types';
import {
  ArrowLeft,
  LogOut,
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
  UserCircle,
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

interface NavItem {
  id: ActiveTabType;
  label: string;
  icon: React.ReactNode;
}

interface NavCategory {
  id: string;
  label: string;
  items: NavItem[];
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
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [notificationSettingsOpen, setNotificationSettingsOpen] = useState(false);
  const [dropdownCoords, setDropdownCoords] = useState<{ top: number; left?: number; right?: number }>({ top: 0, left: 0 });
  const triggerRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const dropdownRef = useRef<HTMLDivElement>(null);

  const navCategories: NavCategory[] = [
    {
      id: 'students_group',
      label: 'વિદ્યાર્થીઓ',
      items: [
        { id: 'students', label: 'વિદ્યાર્થી યાદી', icon: <Users className="w-4 h-4" /> },
        { id: 'admissions', label: 'નવા પ્રવેશ', icon: <UserPlus className="w-4 h-4" /> },
        { id: 'promotion_dropbox', label: 'પ્રમોશન & ડ્રોપબોક્સ', icon: <ArrowRightLeft className="w-4 h-4" /> },
        { id: 'birthdays', label: 'જન્મદિવસ', icon: <Cake className="w-4 h-4" /> },
      ],
    },
    {
      id: 'academic_group',
      label: 'પરીક્ષા & પરિણામ',
      items: [
        { id: 'results', label: 'પરિણામ', icon: <Award className="w-4 h-4" /> },
        { id: 'exam_file', label: 'પરીક્ષા ફાઇલ', icon: <FileSpreadsheet className="w-4 h-4" /> },
        { id: 'online_exams', label: 'ઓનલાઇન MCQ', icon: <FileText className="w-4 h-4" /> },
        { id: 'exams', label: 'પરીક્ષાઓ & ગુણ', icon: <ClipboardList className="w-4 h-4" /> },
        { id: 'subjects', label: 'વિષયો', icon: <BookOpen className="w-4 h-4" /> },
      ],
    },
    {
      id: 'staff_docs_group',
      label: 'સ્ટાફ & દસ્તાવેજ',
      items: [
        { id: 'staff', label: 'સ્ટાફ', icon: <UserCheck className="w-4 h-4" /> },
        { id: 'idcards', label: 'ID Cards', icon: <CreditCard className="w-4 h-4" /> },
        { id: 'certificates', label: 'પ્રમાણપત્ર', icon: <FileText className="w-4 h-4" /> },
        { id: 'outward_letters', label: 'જાવક પત્ર', icon: <Send className="w-4 h-4" /> },
        { id: 'reports', label: 'અહેવાલો / Excel', icon: <BarChart3 className="w-4 h-4" /> },
      ],
    },
  ];

  const drawerOtherItems: NavItem[] = [
    { id: 'parent_messaging', label: 'વાલી સંચાર', icon: <MessageSquare className="w-4 h-4" /> },
    { id: 'profile', label: 'શાળા પ્રોફાઇલ', icon: <Building className="w-4 h-4" /> },
    { id: 'settings', label: 'સેટિંગ્સ', icon: <Settings className="w-4 h-4" /> },
  ];

  const positionDropdown = (id: string) => {
    const btn = triggerRefs.current[id];
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    if (id === 'account_menu') {
      setDropdownCoords({
        top: rect.bottom + 8,
        right: Math.max(12, window.innerWidth - rect.right),
      });
    } else {
      const estimatedWidth = 240;
      const clampedLeft = Math.min(rect.left, Math.max(12, window.innerWidth - estimatedWidth - 12));
      setDropdownCoords({
        top: rect.bottom + 8,
        left: clampedLeft,
      });
    }
  };

  const toggleMenu = (id: string) => {
    if (openMenuId === id) {
      setOpenMenuId(null);
    } else {
      positionDropdown(id);
      setOpenMenuId(id);
    }
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (dropdownRef.current && dropdownRef.current.contains(target)) return;
      const activeTrigger = openMenuId ? triggerRefs.current[openMenuId] : null;
      if (activeTrigger && activeTrigger.contains(target)) return;
      setOpenMenuId(null);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenMenuId(null);
        setMobileDrawerOpen(false);
      }
    };

    const handleReposition = () => {
      if (openMenuId) positionDropdown(openMenuId);
    };

    if (openMenuId) {
      document.addEventListener('mousedown', handleClickOutside);
      window.addEventListener('resize', handleReposition);
      window.addEventListener('scroll', handleReposition, true);
    }
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenuId]);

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

  const handleSelectTab = (tabId: ActiveTabType) => {
    setActiveTab(tabId);
    setOpenMenuId(null);
    setMobileDrawerOpen(false);
  };

  const activeCategory = navCategories.find((cat) => openMenuId === cat.id);

  return (
    <>
      <header
        style={{
          paddingTop: 'max(env(safe-area-inset-top, 0px), var(--system-status-bar-height, 0px))',
        }}
        className="app-header bg-white/95 dark:bg-[#121921]/95 border-b border-slate-200 dark:border-white/10 text-slate-900 dark:text-[#e4ded6] sticky top-0 z-40 backdrop-blur-xl transition-colors duration-200"
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-3 lg:gap-6">
          {/* Left: Brand */}
          <div className="flex items-center gap-2.5 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => handleSelectTab('overview')}
              className="flex items-center gap-2.5 cursor-pointer min-w-0 text-left"
              title="ડેશબોર્ડ"
            >
              <VidyalayamLogo size={34} />
              <div className="min-w-0">
                <div className="text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-[#e4ded6] whitespace-nowrap leading-tight">
                  Vidyalayam
                </div>
                {school?.schoolName && (
                  <div className="text-[11px] text-slate-500 dark:text-[#a99f91] truncate max-w-[150px] sm:max-w-[200px] lg:max-w-[180px] leading-tight">
                    {school.schoolName}
                  </div>
                )}
              </div>
            </button>
          </div>

          {school ? (
            <>
              {/* Center: Clean categorized desktop nav */}
              <nav className="hidden lg:flex items-center gap-1 text-sm font-medium shrink-0">
                <button
                  type="button"
                  onClick={() => handleSelectTab('overview')}
                  className={`px-3 py-2 rounded-xl whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    activeTab === 'overview'
                      ? 'bg-[#FBE9DF] text-[#C45A2D] dark:bg-[#9d512d]/25 dark:text-[#f59c73] font-semibold'
                      : 'text-slate-600 dark:text-[#a99f91] hover:text-slate-900 dark:hover:text-[#e4ded6] hover:bg-slate-100 dark:hover:bg-white/5'
                  }`}
                >
                  ડેશબોર્ડ
                </button>

                {navCategories.map((cat) => {
                  const isCatActive = cat.items.some((item) => item.id === activeTab);
                  const isOpen = openMenuId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      ref={(el) => { triggerRefs.current[cat.id] = el; }}
                      type="button"
                      onClick={() => toggleMenu(cat.id)}
                      aria-expanded={isOpen}
                      className={`px-3 py-2 rounded-xl whitespace-nowrap shrink-0 flex items-center gap-1 transition-colors cursor-pointer ${
                        isCatActive || isOpen
                          ? 'bg-[#FBE9DF] text-[#C45A2D] dark:bg-[#9d512d]/25 dark:text-[#f59c73] font-semibold'
                          : 'text-slate-600 dark:text-[#a99f91] hover:text-slate-900 dark:hover:text-[#e4ded6] hover:bg-slate-100 dark:hover:bg-white/5'
                      }`}
                    >
                      <span>{cat.label}</span>
                      <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`} />
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => handleSelectTab('parent_messaging')}
                  className={`px-3 py-2 rounded-xl whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    activeTab === 'parent_messaging'
                      ? 'bg-[#FBE9DF] text-[#C45A2D] dark:bg-[#9d512d]/25 dark:text-[#f59c73] font-semibold'
                      : 'text-slate-600 dark:text-[#a99f91] hover:text-slate-900 dark:hover:text-[#e4ded6] hover:bg-slate-100 dark:hover:bg-white/5'
                  }`}
                >
                  વાલી સંચાર
                </button>
              </nav>

              {/* Right: Desktop clean action controls */}
              <div className="hidden lg:flex items-center gap-2 shrink-0">
                {canGoBack && onBack && (
                  <button
                    type="button"
                    onClick={onBack}
                    className="flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-[#e4ded6] hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
                    title="પાછળ"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>પાછળ</span>
                  </button>
                )}

                <ThemeToggle compact />

                <button
                  type="button"
                  onClick={() => setNotificationSettingsOpen(true)}
                  className="p-2 rounded-xl text-slate-600 dark:text-[#a99f91] hover:text-slate-900 dark:hover:text-[#e4ded6] hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                  title="સૂચના સેટિંગ્સ"
                  aria-label="સૂચના સેટિંગ્સ"
                >
                  <Bell className="w-4 h-4" />
                </button>

                <button
                  ref={(el) => { triggerRefs.current['account_menu'] = el; }}
                  type="button"
                  onClick={() => toggleMenu('account_menu')}
                  aria-expanded={openMenuId === 'account_menu'}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    openMenuId === 'account_menu' || activeTab === 'settings' || activeTab === 'profile'
                      ? 'border-[#C45A2D]/40 bg-[#FBE9DF] text-[#C45A2D] dark:bg-[#9d512d]/25 dark:text-[#f59c73] dark:border-[#9d512d]/40'
                      : 'border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 text-slate-700 dark:text-[#e4ded6] hover:bg-slate-50 dark:hover:bg-white/10'
                  }`}
                >
                  <UserCircle className="w-4 h-4" />
                  <span>ખાતું</span>
                  {updateInfo?.updateAvailable && (
                    <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                  )}
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-150 ${openMenuId === 'account_menu' ? 'rotate-180' : ''}`} />
                </button>
              </div>

              {/* Mobile / Tablet compact header controls */}
              <div className="flex lg:hidden items-center gap-1.5 shrink-0">
                {canGoBack && onBack && (
                  <button
                    type="button"
                    onClick={onBack}
                    className="flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-white/10 text-slate-800 dark:text-[#e4ded6] cursor-pointer min-h-[38px]"
                    title="પાછળ"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span className="hidden xs:inline">પાછળ</span>
                  </button>
                )}

                <ThemeToggle compact />

                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 text-slate-800 dark:text-[#e4ded6] cursor-pointer min-h-[38px]"
                  aria-label="મેનુ ખોલો"
                >
                  <Menu className="w-4 h-4 text-[#C45A2D] dark:text-[#f59c73]" />
                  <span>મેનુ</span>
                </button>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2 shrink-0">
              <ThemeToggle />
            </div>
          )}
        </div>
      </header>

      {/* Desktop Category Dropdown Portal */}
      {school && activeCategory && typeof document !== 'undefined' && createPortal(
        <div
          ref={dropdownRef}
          style={{
            position: 'fixed',
            top: `${dropdownCoords.top}px`,
            left: dropdownCoords.left !== undefined ? `${dropdownCoords.left}px` : undefined,
            zIndex: 99999,
          }}
          className="w-60 bg-white dark:bg-[#16202c] rounded-2xl border border-slate-200 dark:border-white/15 p-2 shadow-xl space-y-0.5 animate-in fade-in zoom-in-95 duration-150"
        >
          {activeCategory.items.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`w-full px-3 py-2.5 rounded-xl text-sm font-medium text-left flex items-center gap-3 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#FBE9DF] text-[#C45A2D] dark:bg-[#9d512d]/25 dark:text-[#f59c73] font-semibold'
                    : 'text-slate-700 dark:text-[#e4ded6] hover:bg-slate-100 dark:hover:bg-white/10'
                }`}
              >
                <span className={isActive ? 'text-[#C45A2D] dark:text-[#f59c73]' : 'text-slate-500 dark:text-[#a99f91]'}>
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
                {item.id === 'admissions' && school?.admissionSettings?.isOpen && (
                  <span className="ml-auto text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                    ચાલુ
                  </span>
                )}
              </button>
            );
          })}
        </div>,
        document.body
      )}

      {/* Desktop Account Dropdown Portal */}
      {school && openMenuId === 'account_menu' && typeof document !== 'undefined' && createPortal(
        <div
          ref={dropdownRef}
          style={{
            position: 'fixed',
            top: `${dropdownCoords.top}px`,
            right: dropdownCoords.right !== undefined ? `${dropdownCoords.right}px` : 16,
            zIndex: 99999,
          }}
          className="w-60 bg-white dark:bg-[#16202c] rounded-2xl border border-slate-200 dark:border-white/15 p-2 shadow-xl space-y-1 animate-in fade-in zoom-in-95 duration-150"
        >
          <div className="px-3 py-2 border-b border-slate-100 dark:border-white/10">
            <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{school.schoolName}</div>
            {school.diseCode && (
              <div className="text-[11px] text-slate-500 dark:text-[#a99f91] font-mono">DISE: {school.diseCode}</div>
            )}
          </div>

          <button
            type="button"
            onClick={() => handleSelectTab('profile')}
            className="w-full px-3 py-2 rounded-xl text-sm font-medium text-left flex items-center gap-3 text-slate-700 dark:text-[#e4ded6] hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
          >
            <Building className="w-4 h-4 text-slate-500 dark:text-[#a99f91]" />
            <span>શાળા પ્રોફાઇલ</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectTab('settings')}
            className="w-full px-3 py-2 rounded-xl text-sm font-medium text-left flex items-center gap-3 text-slate-700 dark:text-[#e4ded6] hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
          >
            <Settings className="w-4 h-4 text-slate-500 dark:text-[#a99f91]" />
            <span>સેટિંગ્સ</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setOpenMenuId(null);
              setChangePasswordOpen(true);
            }}
            className="w-full px-3 py-2 rounded-xl text-sm font-medium text-left flex items-center gap-3 text-slate-700 dark:text-[#e4ded6] hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
          >
            <KeyRound className="w-4 h-4 text-slate-500 dark:text-[#a99f91]" />
            <span>પાસવર્ડ બદલો</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setOpenMenuId(null);
              window.dispatchEvent(new CustomEvent('check-app-update', { detail: { manual: true } }));
            }}
            className={`w-full px-3 py-2 rounded-xl text-sm font-medium text-left flex items-center gap-3 cursor-pointer ${
              updateInfo?.updateAvailable
                ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold'
                : 'text-slate-700 dark:text-[#e4ded6] hover:bg-slate-100 dark:hover:bg-white/10'
            }`}
          >
            <RefreshCw className={`w-4 h-4 ${updateInfo?.updateAvailable ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-[#a99f91]'}`} />
            <span>{updateInfo?.updateAvailable ? 'નવી અપડેટ ઉપલબ્ધ' : 'અપડેટ તપાસો'}</span>
          </button>

          {/* Compact Display Mode Toggle */}
          <div className="pt-1.5 mt-1 border-t border-slate-100 dark:border-white/10 px-1">
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-white/5 text-[11px] font-medium">
              {(['mobile', 'desktop', 'auto'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => device.setViewMode(mode)}
                  className={`py-1 rounded-lg transition-colors cursor-pointer ${
                    device.viewMode === mode
                      ? 'bg-white dark:bg-[#9d512d] text-slate-900 dark:text-white shadow-xs font-semibold'
                      : 'text-slate-600 dark:text-[#a99f91]'
                  }`}
                >
                  {mode === 'mobile' ? 'મોબાઇલ' : mode === 'desktop' ? 'ડેસ્કટોપ' : 'ઓટો'}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-1 mt-1 border-t border-slate-100 dark:border-white/10">
            <button
              type="button"
              onClick={() => {
                setOpenMenuId(null);
                onLogout();
              }}
              className="w-full px-3 py-2 rounded-xl text-sm font-medium text-left flex items-center gap-3 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>લોગ આઉટ</span>
            </button>
          </div>
        </div>,
        document.body
      )}

      {/* Mobile Full-Screen Categorized Drawer */}
      {school && mobileDrawerOpen && typeof document !== 'undefined' && createPortal(
        <div
          className="lg:hidden fixed inset-0 z-[99999] bg-black/50 backdrop-blur-xs flex justify-end animate-in fade-in duration-150"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileDrawerOpen(false);
          }}
        >
          <div className="w-full max-w-sm h-full max-h-[100dvh] bg-[#F8FAFC] dark:bg-[#0c1219] text-slate-900 dark:text-[#e4ded6] flex flex-col shadow-2xl">
            {/* Drawer Header */}
            <div className="bg-white dark:bg-[#121921] border-b border-slate-200 dark:border-white/10 px-4 pt-[max(14px,calc(var(--safe-area-top,env(safe-area-inset-top,0px))+8px))] pb-3 flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-900 dark:text-white truncate">{school.schoolName}</div>
                {school.diseCode && (
                  <div className="text-[11px] text-slate-500 dark:text-[#a99f91] font-mono">DISE: {school.diseCode}</div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="p-2 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-white cursor-pointer shrink-0"
                aria-label="બંધ કરો"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Categorized Links */}
            <div className="flex-1 overflow-y-auto p-4 space-y-5 pb-8">
              <button
                type="button"
                onClick={() => handleSelectTab('overview')}
                className={`w-full px-3.5 py-3 rounded-xl text-sm font-semibold flex items-center gap-3 transition-colors cursor-pointer ${
                  activeTab === 'overview'
                    ? 'bg-[#FBE9DF] text-[#C45A2D] dark:bg-[#9d512d]/25 dark:text-[#f59c73]'
                    : 'bg-white dark:bg-white/5 text-slate-800 dark:text-[#e4ded6] border border-slate-200 dark:border-white/10'
                }`}
              >
                <LayoutDashboard className="w-4 h-4" />
                <span>ડેશબોર્ડ</span>
              </button>

              {navCategories.map((cat) => (
                <div key={cat.id} className="space-y-1.5">
                  <div className="px-1 text-xs font-semibold text-slate-500 dark:text-[#a99f91]">
                    {cat.label}
                  </div>
                  <div className="bg-white dark:bg-[#121921] rounded-2xl border border-slate-200 dark:border-white/10 divide-y divide-slate-100 dark:divide-white/5 overflow-hidden">
                    {cat.items.map((item) => {
                      const isActive = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectTab(item.id)}
                          className={`w-full px-3.5 py-3 text-sm font-medium flex items-center justify-between transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-[#FBE9DF] text-[#C45A2D] dark:bg-[#9d512d]/25 dark:text-[#f59c73] font-semibold'
                              : 'text-slate-800 dark:text-[#e4ded6] hover:bg-slate-50 dark:hover:bg-white/5'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span className={isActive ? 'text-[#C45A2D] dark:text-[#f59c73]' : 'text-slate-500 dark:text-[#a99f91]'}>
                              {item.icon}
                            </span>
                            <span>{item.label}</span>
                          </div>
                          {item.id === 'admissions' && school?.admissionSettings?.isOpen && (
                            <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">ચાલુ</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              {/* Communication & Settings */}
              <div className="space-y-1.5">
                <div className="px-1 text-xs font-semibold text-slate-500 dark:text-[#a99f91]">
                  સંચાર & સેટિંગ્સ
                </div>
                <div className="bg-white dark:bg-[#121921] rounded-2xl border border-slate-200 dark:border-white/10 divide-y divide-slate-100 dark:divide-white/5 overflow-hidden">
                  {drawerOtherItems.map((item) => {
                    const isActive = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectTab(item.id)}
                        className={`w-full px-3.5 py-3 text-sm font-medium flex items-center gap-3 transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-[#FBE9DF] text-[#C45A2D] dark:bg-[#9d512d]/25 dark:text-[#f59c73] font-semibold'
                            : 'text-slate-800 dark:text-[#e4ded6] hover:bg-slate-50 dark:hover:bg-white/5'
                        }`}
                      >
                        <span className={isActive ? 'text-[#C45A2D] dark:text-[#f59c73]' : 'text-slate-500 dark:text-[#a99f91]'}>
                          {item.icon}
                        </span>
                        <span>{item.label}</span>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => {
                      setMobileDrawerOpen(false);
                      setNotificationSettingsOpen(true);
                    }}
                    className="w-full px-3.5 py-3 text-sm font-medium flex items-center gap-3 text-slate-800 dark:text-[#e4ded6] hover:bg-slate-50 dark:hover:bg-white/5 cursor-pointer"
                  >
                    <Bell className="w-4 h-4 text-slate-500 dark:text-[#a99f91]" />
                    <span>સૂચના સેટિંગ્સ</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMobileDrawerOpen(false);
                      setChangePasswordOpen(true);
                    }}
                    className="w-full px-3.5 py-3 text-sm font-medium flex items-center gap-3 text-slate-800 dark:text-[#e4ded6] hover:bg-slate-50 dark:hover:bg-white/5 cursor-pointer"
                  >
                    <KeyRound className="w-4 h-4 text-slate-500 dark:text-[#a99f91]" />
                    <span>પાસવર્ડ બદલો</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMobileDrawerOpen(false);
                      window.dispatchEvent(new CustomEvent('check-app-update', { detail: { manual: true } }));
                    }}
                    className={`w-full px-3.5 py-3 text-sm font-medium flex items-center gap-3 cursor-pointer ${
                      updateInfo?.updateAvailable
                        ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 font-semibold'
                        : 'text-slate-800 dark:text-[#e4ded6] hover:bg-slate-50 dark:hover:bg-white/5'
                    }`}
                  >
                    <RefreshCw className={`w-4 h-4 ${updateInfo?.updateAvailable ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-[#a99f91]'}`} />
                    <span>{updateInfo?.updateAvailable ? 'નવી અપડેટ ઉપલબ્ધ' : 'અપડેટ તપાસો'}</span>
                  </button>
                </div>
              </div>

              {/* Display Mode */}
              <div className="space-y-1.5">
                <div className="px-1 text-xs font-semibold text-slate-500 dark:text-[#a99f91]">
                  ડિસ્પ્લે મોડ
                </div>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-white/5 text-xs font-medium">
                  <button
                    type="button"
                    onClick={() => device.setViewMode('mobile')}
                    className={`py-2 rounded-lg flex items-center justify-center gap-1 cursor-pointer ${
                      device.viewMode === 'mobile'
                        ? 'bg-white dark:bg-[#9d512d] text-slate-900 dark:text-white shadow-xs font-semibold'
                        : 'text-slate-600 dark:text-[#a99f91]'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>મોબાઇલ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => device.setViewMode('desktop')}
                    className={`py-2 rounded-lg flex items-center justify-center gap-1 cursor-pointer ${
                      device.viewMode === 'desktop'
                        ? 'bg-white dark:bg-[#9d512d] text-slate-900 dark:text-white shadow-xs font-semibold'
                        : 'text-slate-600 dark:text-[#a99f91]'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    <span>ડેસ્કટોપ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => device.setViewMode('auto')}
                    className={`py-2 rounded-lg flex items-center justify-center gap-1 cursor-pointer ${
                      device.viewMode === 'auto'
                        ? 'bg-white dark:bg-[#9d512d] text-slate-900 dark:text-white shadow-xs font-semibold'
                        : 'text-slate-600 dark:text-[#a99f91]'
                    }`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>ઓટો</span>
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setMobileDrawerOpen(false);
                  onLogout();
                }}
                className="w-full py-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>લોગ આઉટ</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Mobile Bottom Navigation Bar */}
      {school && !mobileDrawerOpen && typeof document !== 'undefined' && createPortal(
        <nav className="mobile-bottom-nav lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#0e141c]/95 backdrop-blur-xl border-t border-slate-200 dark:border-white/10 py-1.5 px-2 flex items-center justify-around transition-colors duration-200">
          {([
            { id: 'overview' as ActiveTabType, label: 'ડેશબોર્ડ', icon: <LayoutDashboard className="w-5 h-5" /> },
            { id: 'students' as ActiveTabType, label: 'વિદ્યાર્થીઓ', icon: <Users className="w-5 h-5" /> },
            { id: 'results' as ActiveTabType, label: 'પરિણામ', icon: <Award className="w-5 h-5" /> },
            { id: 'staff' as ActiveTabType, label: 'સ્ટાફ', icon: <UserCheck className="w-5 h-5" /> },
          ]).map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`flex flex-col items-center gap-0.5 py-1 px-2.5 rounded-xl transition-colors cursor-pointer min-w-[56px] ${
                  isActive
                    ? 'text-[#C45A2D] dark:text-[#f59c73] font-semibold'
                    : 'text-slate-500 dark:text-[#a99f91] font-medium'
                }`}
              >
                {item.icon}
                <span className="text-[11px] leading-tight whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className="flex flex-col items-center gap-0.5 py-1 px-2.5 rounded-xl text-slate-500 dark:text-[#a99f91] font-medium cursor-pointer min-w-[56px]"
          >
            <Menu className="w-5 h-5" />
            <span className="text-[11px] leading-tight whitespace-nowrap">મેનુ</span>
          </button>
        </nav>,
        document.body
      )}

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
