import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Navbar, ActiveTabType } from './components/Navbar';
import { AuthScreen } from './components/AuthScreen';
import { AdminDashboard } from './components/AdminDashboard';
import { SchoolStatusScreen } from './components/SchoolStatusScreen';
import { DashboardOverview } from './components/DashboardOverview';
import { StudentsManager } from './components/StudentsManager';
import { MarksManager } from './components/MarksManager';
import { SubjectManager } from './components/SubjectManager';
import { SecurityAuditor } from './components/SecurityAuditor';
import { StaffManager } from './components/StaffManager';
import { IdCardsManager } from './components/IdCardsManager';
import { CertificatesManager } from './components/CertificatesManager';
import { ExamsManager } from './components/ExamsManager';
import { ResultsManager } from './components/ResultsManager';
import { Class9ResultManager } from './components/Class9ResultManager';
import { ParentMessagingManager } from './components/ParentMessagingManager';
import { ReportsManager } from './components/ReportsManager';
import { SchoolProfileManager } from './components/SchoolProfileManager';
import { OnlineExamManager } from './components/OnlineExamManager';
import { ExamFileTab } from './components/ExamFileTab';
import { AdmissionManager } from './components/AdmissionManager';
import { OutwardLetterManager } from './components/OutwardLetterManager';
import { PromotionDropboxManager, PromotionDropboxSubTab } from './components/PromotionDropboxManager';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SchoolNoticeBoardTab } from './components/SchoolNoticeBoardTab';
import { StudentPortal } from './components/StudentPortal';
import { VidyalayamLoadingScreen } from './components/VidyalayamLoadingScreen';
import { FirstLaunchPermissionModal } from './components/FirstLaunchPermissionModal';
import { TTSFloatingBar } from './components/TTSFloatingBar';
import { BirthdayTab } from './components/BirthdayTab';
import { SettingsTab } from './components/SettingsTab';
import { runScheduledNotificationCheck } from './services/notificationService';
import { checkAndDispatchBirthdayNotification } from './services/birthdayService';
import {
  checkForGitHubUpdate,
  applyAppUpdate,
  GitHubUpdateInfo,
  dismissUpdateBannerPermanently,
  subscribeToGitHubPushNotifications,
} from './services/appUpdateService';
import { AppUpdateModal } from './components/AppUpdateModal';
import { School, Student, MarkRecord, Staff, SchoolStatus, StudentSession } from './types';
import { checkIsAdmin } from './services/adminService';
import {
  subscribeToAuth,
  logoutSchool,
  subscribeToSchoolProfile,
  getSchoolByUid,
  AuthRoleStatus,
} from './services/authService';
import {
  subscribeToStudents,
  subscribeToMarks,
  getStudents,
  getMarks,
  flushPendingMarksQueue,
} from './services/firestoreService';
import { subscribeToStaff } from './services/staffService';
import {
  getStoredStudentSession,
  saveStudentSession,
  clearStudentSession,
} from './services/onlineExamService';
import { isAndroidNativeApp } from './utils/printAndPdfUtils';
import { Loader2, WifiOff, CheckCircle2, ArrowUpCircle, X } from 'lucide-react';

interface SafeAreaInsets {
  top: number;
  bottom: number;
  right: number;
  left: number;
}

interface SafeAreaPlugin {
  getSafeAreaInsets(): Promise<{ insets: SafeAreaInsets }>;
  getStatusBarHeight?(): Promise<{ height: number }>;
  addListener?(
    eventName: 'safeAreaChanged',
    listenerFunc: (data: { insets: SafeAreaInsets }) => void
  ): Promise<{ remove: () => void }>;
}

const SafeArea = registerPlugin<SafeAreaPlugin>('SafeArea');

export default function App() {
  const [authStatus, setAuthStatus] = useState<AuthRoleStatus>('loading');
  const [minSplashElapsed, setMinSplashElapsed] = useState(false);
  const [user, setUser] = useState<{ uid: string; email: string | null } | null>(null);

  // Dynamically detect and apply real system status bar height using Capacitor SafeArea plugin
  useEffect(() => {
    let removeListener: (() => void) | null = null;
    let isMounted = true;

    const applyStatusBarHeight = (heightPx: number) => {
      if (typeof document === 'undefined') return;
      if (typeof heightPx === 'number' && !isNaN(heightPx) && heightPx > 0) {
        document.documentElement.style.setProperty('--system-status-bar-height', `${heightPx}px`);
      }
    };

    const detectStatusBarHeight = async () => {
      let detectedTop = 0;

      // 1. Query Capacitor SafeArea plugin
      try {
        if (Capacitor.isPluginAvailable('SafeArea')) {
          const res = await SafeArea.getSafeAreaInsets();
          if (res?.insets?.top && res.insets.top > 0) {
            detectedTop = res.insets.top;
          }
        }
      } catch (err) {}

      // 2. Query Native Android Bridge interface (injected via BridgeActivity in WebView)
      if (detectedTop === 0) {
        try {
          const androidBridge = (window as any).AndroidBridge;
          if (androidBridge && typeof androidBridge.getStatusBarHeight === 'function') {
            const bridgeH = Number(androidBridge.getStatusBarHeight());
            if (!isNaN(bridgeH) && bridgeH > 0) {
              detectedTop = bridgeH;
            }
          }
        } catch (err) {}
      }

      // 3. Fallback for mobile devices and notches
      if (detectedTop === 0) {
        try {
          const isNative = Capacitor.isNativePlatform() || (window as any).AndroidBridge !== undefined;
          const isMobileDevice =
            window.innerWidth < 768 ||
            'ontouchstart' in window ||
            navigator.maxTouchPoints > 0 ||
            /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

          if (isNative || isMobileDevice) {
            const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent);
            detectedTop = isIos ? 44 : 36;
          }
        } catch (err) {}
      }

      if (isMounted && detectedTop > 0) {
        applyStatusBarHeight(detectedTop);
      }
    };

    // Immediate detection on mount
    detectStatusBarHeight();

    // Listen for real-time status bar / safe area changes (device orientation, window resizing, notch posture)
    try {
      if (Capacitor.isPluginAvailable('SafeArea') && typeof SafeArea.addListener === 'function') {
        SafeArea.addListener('safeAreaChanged', (data: { insets: SafeAreaInsets }) => {
          if (isMounted && data?.insets?.top !== undefined && data.insets.top > 0) {
            applyStatusBarHeight(data.insets.top);
          }
        }).then((handle) => {
          if (!isMounted) {
            handle?.remove?.();
          } else {
            removeListener = () => handle?.remove?.();
          }
        }).catch(() => {});
      }
    } catch (err) {}

    // Listen to resize and orientation changes
    const handleViewportChange = () => {
      detectStatusBarHeight();
    };

    window.addEventListener('resize', handleViewportChange, { passive: true });
    window.addEventListener('orientationchange', handleViewportChange, { passive: true });

    return () => {
      isMounted = false;
      if (removeListener) {
        removeListener();
      }
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('orientationchange', handleViewportChange);
    };
  }, []);

  // Minimum splash display duration for smooth meditative animation
  useEffect(() => {
    const timer = setTimeout(() => {
      setMinSplashElapsed(true);
    }, 1800);
    return () => clearTimeout(timer);
  }, []);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [school, setSchool] = useState<School | null>(null);
  const [statusRefreshing, setStatusRefreshing] = useState(false);

  // Student Portal State
  const [studentSession, setStudentSession] = useState<StudentSession | null>(() =>
    getStoredStudentSession()
  );

  // Ensure student session is reliably restored on Android app relaunch even if bridge binds post-render
  useEffect(() => {
    if (!studentSession) {
      const sess = getStoredStudentSession();
      if (sess) {
        setStudentSession(sess);
      }
    }
  }, [studentSession]);

  // Active School Data (hydrated instantaneously from local cache to avoid cold-start spinners)
  const [students, setStudents] = useState<Student[]>(() => {
    try {
      if (typeof window !== 'undefined') {
        const cached = localStorage.getItem('vidyalayam_school_students_last');
        if (cached) return JSON.parse(cached);
      }
    } catch {}
    return [];
  });
  const [marks, setMarks] = useState<MarkRecord[]>(() => {
    try {
      if (typeof window !== 'undefined') {
        const cached = localStorage.getItem('vidyalayam_school_marks_last');
        if (cached) return JSON.parse(cached);
      }
    } catch {}
    return [];
  });
  const [staffList, setStaffList] = useState<Staff[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [resultsViewMode, setResultsViewMode] = useState<'class9' | 'general'>('class9');
  const [promoInitialSubTab, setPromoInitialSubTab] = useState<PromotionDropboxSubTab>('promotion');

  // Active Navigation Tab History Stack with LocalStorage persistence to survive network reloads
  const [tabHistory, setTabHistory] = useState<ActiveTabType[]>(() => {
    try {
      const savedHistory = localStorage.getItem('vidyalayam_tab_history');
      if (savedHistory) {
        const parsed = JSON.parse(savedHistory);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed as ActiveTabType[];
        }
      }
      const lastTab = localStorage.getItem('vidyalayam_last_active_tab') as ActiveTabType;
      if (lastTab && lastTab !== 'overview') {
        return ['overview', lastTab];
      }
    } catch (e) {
      console.warn('Could not restore tabHistory from localStorage:', e);
    }
    return ['overview'];
  });
  const activeTab: ActiveTabType = tabHistory[tabHistory.length - 1] || 'overview';
  const isInternalPopRef = useRef(false);

  // Network connectivity status
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [showOnlineRestored, setShowOnlineRestored] = useState(false);

  const schoolIdRef = useRef<string | null>(null);
  schoolIdRef.current = school?.id ?? null;

  useEffect(() => {
    let onlineTimer: ReturnType<typeof setTimeout> | null = null;

    const handleOnline = () => {
      setIsOnline(true);
      setShowOnlineRestored(true);
      if (schoolIdRef.current) {
        flushPendingMarksQueue(schoolIdRef.current).catch(() => {});
      }
      if (onlineTimer) clearTimeout(onlineTimer);
      onlineTimer = setTimeout(() => setShowOnlineRestored(false), 3500);
    };
    const handleOffline = () => {
      setIsOnline(false);
      setShowOnlineRestored(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      if (onlineTimer) clearTimeout(onlineTimer);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Automated 06:00 AM, 02:00 PM, 06:00 PM Scheduled Notifications Engine
  useEffect(() => {
    runScheduledNotificationCheck();
    const schedInterval = setInterval(() => {
      runScheduledNotificationCheck();
    }, 30000);
    return () => clearInterval(schedInterval);
  }, []);

  // Real-time Check for updates pushed to GitHub
  const [appUpdate, setAppUpdate] = useState<GitHubUpdateInfo | null>(null);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [dismissUpdateBanner, setDismissUpdateBanner] = useState(false);
  const [updateToastMessage, setUpdateToastMessage] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    const checkUpdate = async (event?: Event) => {
      const isManual = Boolean((event as CustomEvent)?.detail?.manual);
      if (isManual) {
        setUpdateToastMessage('🔄 નવી એપ અપડેટ તપાસી રહ્યા છીએ...');
      }

      try {
        const info = await checkForGitHubUpdate(isManual);
        if (!isMounted) return;

        if (info) {
          setAppUpdate(info);
          if (info.updateAvailable) {
            const isNative = isAndroidNativeApp();
            if (isNative || isManual) {
              setShowUpdateModal(true);
            }
            if (isManual) {
              setUpdateToastMessage(null);
            }
          } else if (isManual) {
            setUpdateToastMessage(`✅ આપની વિદ્યાલયમ એપ અદ્યતન (Up-to-Date) છે. કોઈ નવી અપડેટ નથી. (વર્ઝન ${info.currentVersion})`);
            setTimeout(() => {
              if (isMounted) setUpdateToastMessage(null);
            }, 3500);
          }
        }
      } catch (e) {
        if (isManual && isMounted) {
          setUpdateToastMessage('⚠️ અપડેટ તપાસવામાં ક્ષતિ આવી છે. કૃપા કરીને થોડી વાર પછી પ્રયાસ કરો.');
          setTimeout(() => {
            if (isMounted) setUpdateToastMessage(null);
          }, 3500);
        }
      }
    };

    // 1. Initial check smoothly 2 seconds after launch
    let lastAutoCheckAt = 0;
    const runThrottledCheck = () => {
      const now = Date.now();
      if (now - lastAutoCheckAt < 120000) return;
      lastAutoCheckAt = now;
      checkUpdate();
    };
    const timer = setTimeout(() => {
      lastAutoCheckAt = Date.now();
      checkUpdate();
    }, 2000);

    // 2. Allow explicit manual checks (from Navbar, Settings, or Profile)
    window.addEventListener('check-app-update', checkUpdate as EventListener);
    window.addEventListener('vidyalayam_app_resumed', runThrottledCheck);
    const periodicTimer = setInterval(runThrottledCheck, 15 * 60 * 1000);

    // 3. Real-Time GitHub Push Notification Subscriber (SSE + Firestore)
    const unsubPushes = subscribeToGitHubPushNotifications((info) => {
      if (!isMounted) return;
      setAppUpdate(info);
      setUpdateToastMessage(
        `🚀 નવી અપડેટ પુશ થઈ (${info.latestVersion || 'લેટેસ્ટ'}): ${info.latestCommitMessage || 'નવા સુધારાઓ ઉપલબ્ધ છે'}`
      );
      setShowUpdateModal(true);
    });

    return () => {
      isMounted = false;
      clearTimeout(timer);
      clearInterval(periodicTimer);
      window.removeEventListener('check-app-update', checkUpdate as EventListener);
      window.removeEventListener('vidyalayam_app_resumed', runThrottledCheck);
      unsubPushes();
    };
  }, []);

  // Persist tabHistory and activeTab across browser and app reloads
  useEffect(() => {
    try {
      localStorage.setItem('vidyalayam_tab_history', JSON.stringify(tabHistory));
      const current = tabHistory[tabHistory.length - 1] || 'overview';
      localStorage.setItem('vidyalayam_last_active_tab', current);
    } catch (e) {}
  }, [tabHistory]);

  // Synchronize with browser / mobile hardware Back Button (popstate)
  useEffect(() => {
    try {
      const current = tabHistory[tabHistory.length - 1] || 'overview';
      window.history.replaceState({ tab: current }, '');
    } catch (e) {
      // ignore in environments where history API might be restricted
    }

    const handlePopState = (event: PopStateEvent) => {
      if (isInternalPopRef.current) {
        isInternalPopRef.current = false;
        return;
      }
      setTabHistory((prev) => {
        if (prev.length > 1) {
          return prev.slice(0, -1);
        }
        return prev;
      });
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateToTab = useCallback((newTab: ActiveTabType, replace = false) => {
    setTabHistory((prev) => {
      const current = prev[prev.length - 1];
      if (current === newTab) return prev; // Do not push consecutive duplicate tabs

      if (newTab === 'overview') {
        try {
          window.history.replaceState({ tab: 'overview' }, '');
        } catch (e) {}
        return ['overview'];
      }

      if (replace) {
        const next = [...prev.slice(0, -1), newTab];
        try {
          window.history.replaceState({ tab: newTab }, '');
        } catch (e) {}
        return next;
      }

      const next = [...prev, newTab];
      try {
        window.history.pushState({ tab: newTab }, '');
      } catch (e) {}
      return next;
    });
  }, []);

  const navigateBack = useCallback(() => {
    setTabHistory((prev) => {
      if (prev.length <= 1) {
        return ['overview'];
      }
      try {
        isInternalPopRef.current = true;
        window.history.back();
      } catch (e) {}
      const next = prev.slice(0, -1);
      return next.length > 0 ? next : ['overview'];
    });
  }, []);

  // Support opening Birthday tab (or other tabs) via URL hash, query param, or notification click event
  useEffect(() => {
    const handleCheckRoute = () => {
      try {
        const hash = window.location.hash.replace('#', '').trim();
        const params = new URLSearchParams(window.location.search);
        const tab = (params.get('tab') || hash) as ActiveTabType;
        if (tab === 'birthdays' || (tab as any) === 'birthday') {
          navigateToTab('birthdays');
        }
      } catch {}
    };

    handleCheckRoute();
    window.addEventListener('hashchange', handleCheckRoute);

    const handleCustomNav = (e: any) => {
      if (e.detail?.tab) {
        navigateToTab(e.detail.tab as ActiveTabType);
      }
    };
    window.addEventListener('vidyalayam_navigate_tab', handleCustomNav);

    return () => {
      window.removeEventListener('hashchange', handleCheckRoute);
      window.removeEventListener('vidyalayam_navigate_tab', handleCustomNav);
    };
  }, [navigateToTab]);

  // Automated birthday check & notification dispatch for today's celebrants
  useEffect(() => {
    if (school?.id && (students.length > 0 || staffList.length > 0)) {
      checkAndDispatchBirthdayNotification(school, students, staffList).catch((err) => {
        console.warn('Birthday check failed:', err);
      });
    }
  }, [school?.id, students.length, staffList.length]);

  // Expose native back button handler for Android hardware back and edge swipe
  useEffect(() => {
    (window as any).__handleNativeBack = () => {
      const current = tabHistory[tabHistory.length - 1] || 'overview';
      if (current !== 'overview' || tabHistory.length > 1) {
        navigateBack();
        return true;
      }
      return false;
    };
    return () => {
      delete (window as any).__handleNativeBack;
    };
  }, [tabHistory, navigateBack]);

  // Listen for Firebase Auth state changes and determine Admin vs School role
  useEffect(() => {
    const unsubscribe = subscribeToAuth(({ status, user: fbUser, isAdmin: userIsAdmin, school: schoolProfile }) => {
      setAuthStatus(status);
      if (fbUser) {
        setUser({ uid: fbUser.uid, email: fbUser.email });
        setIsAdmin(userIsAdmin);
        setSchool(schoolProfile);
      } else {
        setUser(null);
        setIsAdmin(false);
        setSchool(null);
        setStudents([]);
        setMarks([]);
        setStaffList([]);
      }
    });

    return () => unsubscribe();
  }, []);

  // Real-time listener for current school's document
  // Enables instant access unlock as soon as an Admin approves the school
  useEffect(() => {
    if (!school?.id || isAdmin) return;

    const unsubProfile = subscribeToSchoolProfile(school.id, (updatedProfile) => {
      if (updatedProfile) {
        setSchool(updatedProfile);
      }
    });

    return () => unsubProfile();
  }, [school?.id, isAdmin]);

  // Real-time synchronization of school records (Students, Marks, Staff)
  const isSchoolApproved = school && (school.status === 'approved' || !school.status);

  useEffect(() => {
    if (!isSchoolApproved || !school) {
      setStudents([]);
      setMarks([]);
      setStaffList([]);
      setDataLoading(false);
      return;
    }

    let isMounted = true;
    let studentsLoaded = false;
    let marksLoaded = false;

    // Immediately hydrate school-specific cached students/marks so UI never stares at an empty loader
    let hasCachedData = false;
    try {
      const cachedStudentsRaw = localStorage.getItem(`vidyalayam_school_students_${school.id}`);
      if (cachedStudentsRaw) {
        const parsed = JSON.parse(cachedStudentsRaw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setStudents(parsed);
          hasCachedData = true;
        }
      }
      const cachedMarksRaw = localStorage.getItem(`vidyalayam_school_marks_${school.id}`);
      if (cachedMarksRaw) {
        const parsed = JSON.parse(cachedMarksRaw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMarks(parsed);
          hasCachedData = true;
        }
      }
    } catch {}

    setDataLoading(!hasCachedData);

    const markLoadedIfReady = () => {
      if (isMounted && (studentsLoaded || marksLoaded)) {
        if (studentsLoaded && marksLoaded) {
          setDataLoading(false);
        }
      }
    };

    const unsubStudents = subscribeToStudents(school.id, (fetchedStudents) => {
      if (!isMounted) return;
      setStudents(fetchedStudents);
      try {
        localStorage.setItem(`vidyalayam_school_students_${school.id}`, JSON.stringify(fetchedStudents));
        localStorage.setItem('vidyalayam_school_students_last', JSON.stringify(fetchedStudents));
      } catch {}
      studentsLoaded = true;
      markLoadedIfReady();
    });

    const unsubMarks = subscribeToMarks(school.id, (fetchedMarks) => {
      if (!isMounted) return;
      setMarks(fetchedMarks);
      marksLoaded = true;
      markLoadedIfReady();
    });

    const unsubStaff = subscribeToStaff(school.id, (fetchedStaff) => {
      if (!isMounted) return;
      setStaffList(fetchedStaff);
    });

    // Active silent fetch helper for mobile stalls or app resume (never resets Watch stream)
    const withFetchTimeout = <T,>(promise: Promise<T>, ms = 8000): Promise<T | null> =>
      Promise.race([
        promise.catch(() => null),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), ms)),
      ]);

    const silentFetchFromServer = async () => {
      if (!isMounted) return;
      try {
        const [fetchedStudents, fetchedMarks] = await Promise.all([
          withFetchTimeout(getStudents(school.id)),
          withFetchTimeout(getMarks(school.id)),
        ]);
        if (!isMounted) return;
        if (Array.isArray(fetchedStudents)) {
          setStudents(fetchedStudents);
          studentsLoaded = true;
          try {
            localStorage.setItem(`vidyalayam_school_students_${school.id}`, JSON.stringify(fetchedStudents));
            localStorage.setItem('vidyalayam_school_students_last', JSON.stringify(fetchedStudents));
          } catch {}
        }
        if (Array.isArray(fetchedMarks)) {
          setMarks(fetchedMarks);
          marksLoaded = true;
        }
      } finally {
        if (isMounted) setDataLoading(false);
      }
    };

    // If real-time snapshot hasn't responded within 3.5s (e.g. mobile handover), actively fetch without tearing down listeners
    const stallKickTimer = setTimeout(() => {
      if (isMounted && (!studentsLoaded || !marksLoaded)) {
        silentFetchFromServer();
      }
    }, 3500);

    // Hard safety cap: NEVER leave dataLoading spinner stuck past 6 seconds
    const maxSpinnerTimer = setTimeout(() => {
      if (isMounted) setDataLoading(false);
    }, 6000);

    // Seamless auto-sync when app returns from background or regains internet
    const handleAppResumed = () => {
      if (!isMounted) return;
      silentFetchFromServer();
      flushPendingMarksQueue(school.id).catch(() => {});
    };
    window.addEventListener('vidyalayam_app_resumed', handleAppResumed);

    return () => {
      isMounted = false;
      clearTimeout(stallKickTimer);
      clearTimeout(maxSpinnerTimer);
      window.removeEventListener('vidyalayam_app_resumed', handleAppResumed);
      unsubStudents();
      unsubMarks();
      unsubStaff();
    };
  }, [school?.id, isSchoolApproved]);

  // Manual fallback refresh for school data
  const loadSchoolData = useCallback(async () => {
    if (!school) return;
    setDataLoading(true);
    try {
      const [fetchedStudents, fetchedMarks] = await Promise.all([
        getStudents(school.id),
        getMarks(school.id),
      ]);
      setStudents(fetchedStudents);
      setMarks(fetchedMarks);
    } catch (err) {
      console.error('Error manually refreshing school data:', err);
    } finally {
      setDataLoading(false);
    }
  }, [school]);

  // Manual refresh button on pending screen
  const handleRefreshStatus = async () => {
    if (!user?.uid) return;
    setStatusRefreshing(true);
    try {
      const freshSchool = await getSchoolByUid(user.uid);
      if (freshSchool) {
        setSchool(freshSchool);
      }
    } catch (err) {
      console.error('Error refreshing school approval status:', err);
    } finally {
      setStatusRefreshing(false);
    }
  };

  const handleLogout = async () => {
    try {
      try {
        localStorage.removeItem('vidyalayam_tab_history');
        localStorage.setItem('vidyalayam_last_active_tab', 'overview');
      } catch (e) {}
      setAuthStatus('loading');
      await logoutSchool();
      setUser(null);
      setIsAdmin(false);
      setSchool(null);
      setAuthStatus('unauthenticated');
    } catch (err) {
      console.error('Logout error:', err);
      setAuthStatus('unauthenticated');
    }
  };

  const handleSchoolAuthSuccess = (newSchool: School) => {
    setSchool(newSchool);
    setIsAdmin(false);
    setAuthStatus('school');
  };

  const handleAdminAuthSuccess = () => {
    setIsAdmin(true);
    setSchool(null);
    setAuthStatus('admin');
  };

  // Common App Update Banner & Modal Components
  const renderUpdateBanner = () => {
    if (!appUpdate?.updateAvailable || dismissUpdateBanner) return null;
    // Never show banner on login/unauthenticated screen
    if (authStatus === 'unauthenticated' || (!user && !studentSession)) return null;

    const sha = appUpdate.latestCommitSha || '';
    if (sha && localStorage.getItem(`vidyalayam_dismissed_banner_${sha}`) === 'true') {
      return null;
    }

    const handleDismiss = (e: React.MouseEvent) => {
      e.stopPropagation();
      setDismissUpdateBanner(true);
      if (sha) {
        dismissUpdateBannerPermanently(sha);
      }
    };

    return (
      <div className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white px-3 sm:px-4 py-2 sm:py-2.5 text-xs font-bold flex items-center justify-between shadow-md shrink-0 z-30 border-b border-emerald-700/30 animate-in slide-in-from-top-1 duration-200">
        <div 
          onClick={() => setShowUpdateModal(true)}
          className="flex items-center gap-2 cursor-pointer hover:opacity-90 min-w-0 flex-1 truncate"
        >
          <ArrowUpCircle className="w-4 h-4 shrink-0 text-amber-300 animate-bounce" />
          <span className="truncate">
            🚀 વિદ્યાલયમ એપની નવી અપડેટ ({appUpdate.latestVersion?.startsWith('v') ? appUpdate.latestVersion : `v${appUpdate.latestVersion || 'લેટેસ્ટ'}`}) ઉપલબ્ધ છે!
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0 ml-2">
          <button
            type="button"
            onClick={() => setShowUpdateModal(true)}
            className="px-2.5 py-1 bg-white text-emerald-800 rounded-lg text-[11px] font-black hover:bg-slate-100 transition-all cursor-pointer shadow-xs shrink-0 active:scale-95"
          >
            જુઓ / અપડેટ
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            className="p-1 hover:bg-white/20 rounded-md cursor-pointer shrink-0 active:scale-95"
            title="છુપાવો"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  };

  const renderToast = () => {
    if (!updateToastMessage) return null;
    return (
      <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[10000] px-4 py-2.5 rounded-2xl bg-slate-900/95 dark:bg-slate-800/95 text-white border border-emerald-500/40 shadow-2xl backdrop-blur-md text-xs font-bold flex items-center gap-3 animate-in fade-in slide-in-from-top-2 duration-200 max-w-[92vw]">
        <span>{updateToastMessage}</span>
        <button
          type="button"
          onClick={() => setUpdateToastMessage(null)}
          className="p-1 hover:bg-white/20 rounded-full cursor-pointer shrink-0"
          title="બંધ કરો"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  };

  const renderUpdateComponents = () => {
    // If user is logging in or unauthenticated, NEVER show the update screen or modal
    if (authStatus === 'unauthenticated' || (!user && !studentSession)) {
      return null;
    }
    return (
      <>
        {renderToast()}
        {renderUpdateBanner()}
        <AppUpdateModal
          updateInfo={appUpdate}
          isOpen={showUpdateModal}
          onClose={() => setShowUpdateModal(false)}
        />
      </>
    );
  };

  // 0. Active Student Session: Render dedicated Student Portal
  if (studentSession) {
    return (
      <>
        {renderToast()}
        <StudentPortal
          session={studentSession}
          onLogout={() => {
            clearStudentSession();
            setStudentSession(null);
          }}
          updateBannerNode={renderUpdateBanner()}
        />
        <AppUpdateModal
          updateInfo={appUpdate}
          isOpen={showUpdateModal}
          onClose={() => setShowUpdateModal(false)}
        />
        <FirstLaunchPermissionModal schoolName={studentSession.schoolName} />
        <TTSFloatingBar />
      </>
    );
  }

  // 1. Initial Auth Loading Screen & Role Verification + Splash Animation
  if (authStatus === 'loading' || !minSplashElapsed) {
    return <VidyalayamLoadingScreen />;
  }

  // 2. Unauthenticated: Show AuthScreen (School Login / Register or Admin Login or Student Login)
  if (authStatus === 'unauthenticated' || !user) {
    return (
      <div className="min-h-screen app-container flex flex-col">
        <Navbar
          school={null}
          onLogout={() => {}}
          activeTab="overview"
          setActiveTab={() => {}}
        />
        {renderUpdateComponents()}
        <main className="flex-1 flex flex-col justify-center">
          <AuthScreen
            onSchoolAuthSuccess={handleSchoolAuthSuccess}
            onAdminAuthSuccess={handleAdminAuthSuccess}
            onStudentAuthSuccess={(sess) => {
              saveStudentSession(sess);
              setStudentSession(sess);
            }}
          />
        </main>
        <footer className="bg-white/95 dark:bg-[#0e141b]/90 border-t border-slate-200 dark:border-white/10 py-4 text-center text-xs text-slate-600 dark:text-slate-400 space-y-1 transition-colors">
          <div className="font-bold text-slate-900 dark:text-white tracking-wide">
            Vidyalayam (વિદ્યાલયમ)
          </div>
          <div className="text-emerald-600 dark:text-emerald-400 font-medium">
            Created by NR Chad
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            General School Management System • Powered by Google Firebase
          </div>
        </footer>
        <FirstLaunchPermissionModal />
        <TTSFloatingBar />
      </div>
    );
  }

  // 3. Authenticated as System Administrator: Show Admin Dashboard
  if (authStatus === 'admin' || isAdmin) {
    return (
      <>
        <AdminDashboard
          adminEmail={user.email}
          onLogout={handleLogout}
          updateBannerNode={renderUpdateBanner()}
        />
        <AppUpdateModal
          updateInfo={appUpdate}
          isOpen={showUpdateModal}
          onClose={() => setShowUpdateModal(false)}
        />
        <FirstLaunchPermissionModal />
        <TTSFloatingBar />
      </>
    );
  }

  // 4. Authenticated as a School
  if (school) {
    const status: SchoolStatus = school.status || 'approved';

    // Pending, Rejected, or Inactive status notice screens
    if (status !== 'approved') {
      return (
        <div className="min-h-screen bg-[#F5F7FA] dark:bg-slate-900 text-slate-900 dark:text-white flex flex-col transition-colors">
          <Navbar
            school={school}
            onLogout={handleLogout}
            activeTab="overview"
            setActiveTab={() => {}}
          />
          {renderUpdateComponents()}
          <main className="flex-1 flex flex-col justify-center">
            <SchoolStatusScreen
              school={school}
              status={status}
              onLogout={handleLogout}
              onRefresh={handleRefreshStatus}
              refreshing={statusRefreshing}
            />
          </main>
          <footer className="bg-white/90 dark:bg-slate-950/90 border-t border-slate-200 dark:border-white/10 pt-4 pb-24 lg:pb-4 text-center text-xs text-slate-600 dark:text-slate-400 space-y-1">
            <div className="font-bold text-slate-900 dark:text-white tracking-wide">
              Vidyalayam (વિદ્યાલયમ)
            </div>
            <div className="text-emerald-600 dark:text-emerald-400 font-medium">
              Created by NR Chad
            </div>
          </footer>
        </div>
      );
    }

    // Status is 'approved': Render the full General School Management Application!
    return (
      <div className="min-h-screen app-container flex flex-col">
        <Navbar
          school={school}
          onLogout={handleLogout}
          activeTab={activeTab}
          setActiveTab={(tab) => navigateToTab(tab)}
          canGoBack={activeTab !== 'overview'}
          onBack={navigateBack}
          updateInfo={appUpdate}
        />
        {renderUpdateComponents()}

        {/* Seamless Network Status Notification */}
        {!isOnline && (
          <div className="bg-amber-500/15 border-b border-amber-500/30 px-4 py-2 text-xs font-semibold text-amber-800 dark:text-amber-200 flex items-center justify-center gap-2 animate-in fade-in duration-200">
            <WifiOff className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>📡 લાઇવ ક્લાઉડ સિંક માટે ઇન્ટરનેટ કનેક્શન જરૂરી છે (હાલ ઑફલાઇન છે).</span>
          </div>
        )}
        {showOnlineRestored && isOnline && (
          <div className="bg-emerald-500/15 border-b border-emerald-500/30 px-4 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center justify-center gap-2 animate-in fade-in duration-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>ઇન્ટરનેટ કનેક્શન પુનઃસ્થાપિત થયું છે • વિદ્યાલયમ ઓનલાઇન છે.</span>
          </div>
        )}

        <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 pb-28 lg:pb-8">
          {dataLoading && (
            <div className="mb-4 glass-card border border-[#E2E8F0] dark:border-white/10 px-4 py-2 rounded-2xl text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Syncing records with Cloud Firestore...</span>
            </div>
          )}

          <ErrorBoundary>

          {activeTab === 'overview' && (
            <DashboardOverview
              school={school}
              students={students}
              marks={marks}
              staffList={staffList}
              onNavigate={(tab) => navigateToTab(tab)}
              onStudentUpdated={() => loadSchoolData()}
              onSchoolUpdated={(updated) =>
                setSchool((prev) => (prev ? { ...prev, ...updated } : prev))
              }
            />
          )}

          {activeTab === 'students' && (
            <StudentsManager
              school={school}
              schoolId={school.id}
              students={students}
              onRefresh={loadSchoolData}
              onBack={navigateBack}
              onOpenPromotionDropbox={(subTab = 'promotion') => {
                setPromoInitialSubTab(subTab);
                navigateToTab('promotion_dropbox');
              }}
            />
          )}

          {activeTab === 'admissions' && (
            <AdmissionManager
              school={school}
              onBack={navigateBack}
              onRefresh={loadSchoolData}
              onNavigateToStudents={() => navigateToTab('students')}
            />
          )}

          {activeTab === 'staff' && (
            <StaffManager
              schoolId={school.id}
              school={school}
              onBack={navigateBack}
              onGenerateIdCard={() => navigateToTab('idcards')}
            />
          )}

          {activeTab === 'birthdays' && (
            <BirthdayTab
              school={school}
              students={students}
              staff={staffList}
            />
          )}

          {activeTab === 'marks' && (
            <ExamsManager
              school={school}
              students={students}
              marks={marks}
              onBack={navigateBack}
              onRefresh={loadSchoolData}
              onNavigateToResults={() => navigateToTab('results')}
              initialSubView="ekam_kasoti"
            />
          )}

          {activeTab === 'exams' && (
            <ExamsManager
              school={school}
              students={students}
              marks={marks}
              onBack={navigateBack}
              onRefresh={loadSchoolData}
              onNavigateToResults={() => navigateToTab('results')}
              initialSubView="overview"
            />
          )}

          {activeTab === 'exam_file' && (
            <ExamFileTab
              school={school}
              students={students}
              staff={staffList}
              onBack={navigateBack}
            />
          )}

          {activeTab === 'online_exams' && (
            <OnlineExamManager
              school={school}
              students={students}
              onBack={navigateBack}
            />
          )}

          {activeTab === 'results' && (
            resultsViewMode === 'class9' ? (
              <Class9ResultManager
                school={school}
                students={students}
                marks={marks}
                onBack={navigateBack}
                onRefresh={loadSchoolData}
                onSwitchToGeneralResults={() => setResultsViewMode('general')}
              />
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-gradient-to-r from-amber-500/10 to-orange-500/10 border border-amber-500/30 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-amber-900 dark:text-amber-200">
                      ✨ ધોરણ ૯ માટે વિશેષ GSEB પરિણામ સિસ્ટમ (700/1000 ગુણ, 200→100 રૂપાંતરણ, આંતરિક 20 ગુણ બ્રેકડાઉન) ઉપલબ્ધ છે.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setResultsViewMode('class9')}
                    className="px-3.5 py-1.5 rounded-xl bg-[#C45A2D] text-white font-bold hover:bg-[#a84a22] transition-all cursor-pointer shadow-xs"
                  >
                    ધોરણ ૯ Result Tab
                  </button>
                </div>
                <ResultsManager
                  school={school}
                  students={students}
                  marks={marks}
                  onBack={navigateBack}
                  onRefresh={loadSchoolData}
                  initialView="gazette"
                />
              </div>
            )
          )}

          {activeTab === 'parent_messaging' && (
            <ParentMessagingManager
              school={school}
              students={students}
              marks={marks}
              onBack={navigateBack}
              onRefresh={loadSchoolData}
            />
          )}

          {activeTab === 'idcards' && (
            <IdCardsManager
              school={school}
              students={students}
              staffList={staffList}
              onBack={navigateBack}
            />
          )}

          {activeTab === 'certificates' && (
            <CertificatesManager
              school={school}
              students={students}
              onBack={navigateBack}
            />
          )}

          {activeTab === 'outward_letters' && (
            <OutwardLetterManager
              school={school}
              onBack={navigateBack}
            />
          )}

          {activeTab === 'promotion_dropbox' && (
            <PromotionDropboxManager
              school={school}
              students={students}
              marks={marks}
              onRefresh={loadSchoolData}
              onBack={navigateBack}
              initialSubTab={promoInitialSubTab}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsManager
              school={school}
              students={students}
              marks={marks}
              staffList={staffList}
              onBack={navigateBack}
            />
          )}

          {activeTab === 'profile' && (
            <SchoolProfileManager
              school={school}
              onProfileUpdated={(updated) => setSchool((prev) => prev ? { ...prev, ...updated } : prev)}
              onBack={navigateBack}
            />
          )}

          {activeTab === 'subjects' && (
            <SubjectManager
              school={school}
              onBack={navigateBack}
            />
          )}

          {activeTab === 'security' && (
            <SecurityAuditor
              school={school}
              onBack={navigateBack}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsTab
              school={school}
              updateInfo={appUpdate}
              onNavigateToProfile={() => navigateToTab('profile')}
              onBack={navigateBack}
            />
          )}
          </ErrorBoundary>
        </main>

        <footer className="bg-white/90 dark:bg-[#0e141b]/90 border-t border-slate-200 dark:border-white/10 pt-5 pb-24 lg:pb-6 text-center text-xs text-slate-600 dark:text-slate-400 space-y-1">
          <div className="font-bold text-slate-900 dark:text-white tracking-wide">
            Vidyalayam (વિદ્યાલયમ)
          </div>
          <div className="text-emerald-600 dark:text-emerald-400 font-medium">
            Created by NR Chad
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            General School Management System • Gujarat Education Department Reference Standard
          </div>
        </footer>
        <FirstLaunchPermissionModal schoolName={school?.schoolName || ''} />
        <TTSFloatingBar />
      </div>
    );
  }

  // 5. Authenticated user without Admin or School profile (Unrecognized user)
  return (
    <div className="min-h-screen bg-[#F5F7FA] dark:bg-[#080b0f] text-slate-900 dark:text-[#e4ded6] flex flex-col transition-colors">
      <Navbar
        school={null}
        onLogout={handleLogout}
        activeTab="overview"
        setActiveTab={() => {}}
        updateInfo={appUpdate}
      />
      <main className="flex-1 flex flex-col justify-center">
        <SchoolStatusScreen
          school={null}
          status="unrecognized"
          userUid={user?.uid}
          userEmail={user?.email}
          onLogout={handleLogout}
          onRefresh={async () => {
            if (!user?.uid) return;
            const isAdm = await checkIsAdmin(user.uid);
            if (isAdm) {
              setIsAdmin(true);
              setAuthStatus('admin');
            }
          }}
        />
      </main>
      <footer className="bg-white/90 dark:bg-slate-950/90 border-t border-[#E2E8F0] dark:border-white/10 pt-4 pb-24 lg:pb-4 text-center text-xs text-slate-500 dark:text-slate-400 space-y-1">
        <div className="font-bold text-slate-900 dark:text-white tracking-wide">
          Vidyalayam (વિદ્યાલયમ)
        </div>
        <div className="text-emerald-600 dark:text-emerald-400 font-medium">
          Created by NR Chad
        </div>
      </footer>
      <TTSFloatingBar />
    </div>
  );
}
