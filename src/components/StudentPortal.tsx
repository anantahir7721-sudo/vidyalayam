import React, { useState, useEffect } from 'react';
import {
  User,
  BookOpen,
  Award,
  Calendar,
  Clock,
  LogOut,
  FileText,
  CreditCard,
  Printer,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  ChevronRight,
  TrendingUp,
  Layers,
  HelpCircle,
  Phone,
  MapPin,
  Heart,
  FileCheck,
  RefreshCw,
  ExternalLink,
  History,
  Timer,
  Play,
  Newspaper,
  Lightbulb,
  Bell,
  Settings,
} from 'lucide-react';
import { StudentSession, OnlineExam, MarkRecord, AppNotification, ExamReleaseConfig } from '../types';
import {
  fetchStudentExams,
  fetchStudentMarks,
  getServerTime,
  getAuthoritativeNow,
  clearStudentSession,
} from '../services/onlineExamService';
import {
  isExamConcluded,
  isExamLive,
  isExamUpcoming,
  getEffectiveExamStatus,
  getExamStartTimestamp,
} from '../utils/onlineExamStatusUtils';
import {
  subscribeToStudentNotifications,
  checkUpcomingExamReminders,
} from '../services/notificationService';
import { subscribeExamReleaseConfigs, subscribeToMarks } from '../services/firestoreService';
import { ALL_CLASS_9_SUBJECTS } from '../utils/class9ResultCalculations';
import { getStd10StudentSubjects } from '../utils/multiStandardResultCalculations';
import { NotificationCenterModal } from './NotificationCenterModal';
import { StudentExamScreen } from './StudentExamScreen';
import { DailyNewsTab } from './DailyNewsTab';
import { DailyPrashnotariTab } from './DailyPrashnotariTab';
import { DailyJanvaJevuTab } from './DailyJanvaJevuTab';
import { DailyAbhivyaktiTab } from './DailyAbhivyaktiTab';
import { DailySuvicharTab } from './DailySuvicharTab';
import { DailyPresentationTab } from './DailyPresentationTab';
import { SchoolNoticeBoardTab } from './SchoolNoticeBoardTab';
import { ThemeToggle } from './ThemeToggle';
import { SettingsTab } from './SettingsTab';
import { subscribeToSchoolProfile } from '../services/authService';
import { calculateClassResults, calculateGsebGrade, getSubjectsForStandard } from '../utils/resultFormulaUtils';
import { getStudentDiseCode } from '../utils/idCardPdf';
import { VidyalayamLogo } from './VidyalayamLogo';

interface StudentPortalProps {
  session: StudentSession;
  onLogout: () => void;
  updateBannerNode?: React.ReactNode;
}

type StudentTab =
  | 'upcoming_exams'
  | 'samachar'
  | 'notice_board'
  | 'prashnotari'
  | 'janva_jevu'
  | 'abhivyakti'
  | 'suvichar'
  | 'presentation'
  | 'marks'
  | 'result'
  | 'idcard'
  | 'profile'
  | 'history'
  | 'settings';

export const StudentPortal: React.FC<StudentPortalProps> = ({ session, onLogout, updateBannerNode }) => {
  const [activeTab, setActiveTab] = useState<StudentTab>('upcoming_exams');
  const [exams, setExams] = useState<any[]>([]);
  const [marks, setMarks] = useState<MarkRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [serverTime, setServerTime] = useState<number>(0);
  const [isTimeSynced, setIsTimeSynced] = useState<boolean>(false);
  const [activeExamId, setActiveExamId] = useState<string | null>(null);
  const [startExamError, setStartExamError] = useState<string | null>(null);
  const [isVerifyingStart, setIsVerifyingStart] = useState<boolean>(false);
  const autoStartTriggeredRef = React.useRef<{ [examId: string]: boolean }>({});

  // Student In-App Notifications State
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [isNotifModalOpen, setIsNotifModalOpen] = useState(false);
  const unreadNotifCount = notifications.filter((n) => !n.read).length;

  // Selective Result Publishing & Exam Navigation
  const [selectedResultExam, setSelectedResultExam] = useState<'first_exam' | 'second_exam' | 'annual'>('first_exam');
  const [releaseConfigs, setReleaseConfigs] = useState<ExamReleaseConfig[]>([]);

  const student = session.student;
  const initialSchool = session.school || {
    id: session.schoolId || '',
    schoolName: session.schoolName || 'શાળા પોર્ટલ',
    diseCode: session.diseCode || '',
    logoUrl: session.schoolLogo || '',
  };

  const [school, setSchool] = useState<any>(() => {
    try {
      const cached = localStorage.getItem(`school_toggles_${initialSchool.id}`);
      if (cached) {
        const parsed = JSON.parse(cached);
        return { ...initialSchool, ...parsed };
      }
    } catch (e) {}
    return initialSchool;
  });

  // Real-time synchronization of school exam release configurations
  useEffect(() => {
    const schoolId = session.schoolId || session.school?.id;
    if (!schoolId) return;

    const unsub = subscribeExamReleaseConfigs(schoolId, (configs) => {
      setReleaseConfigs(configs);
      // When release configs update, refresh student marks so any newly released marks are instantly populated
      if (session.sessionToken) {
        fetchStudentMarks(session.sessionToken)
          .then((marksData) => {
            if (marksData?.marks && Array.isArray(marksData.marks)) {
              setMarks(marksData.marks);
            }
          })
          .catch(() => {});
      }
    });

    return () => unsub();
  }, [session.schoolId, session.school?.id, session.sessionToken]);

  // Deep-link navigation handler for Push Notifications & Custom Navigation Events
  useEffect(() => {
    const handleCustomNav = (e: any) => {
      const tab = e.detail?.tab;
      const metadata = e.detail?.metadata;
      if (tab === 'result' || tab === 'marks') {
        setActiveTab('result');
        const exId = (metadata?.examId || '').toLowerCase();
        if (exId.includes('second') || exId.includes('dwitiya') || exId.includes('prelim')) {
          setSelectedResultExam('second_exam');
        } else if (exId.includes('annual') || exId.includes('varshik') || exId.includes('board')) {
          setSelectedResultExam('annual');
        } else {
          setSelectedResultExam('first_exam');
        }
      } else if (tab) {
        setActiveTab(tab as StudentTab);
      }
    };

    window.addEventListener('vidyalayam_navigate_tab', handleCustomNav);
    return () => window.removeEventListener('vidyalayam_navigate_tab', handleCustomNav);
  }, []);

  // Real-time synchronization of student's marks from school collection & local cache
  useEffect(() => {
    const schoolId = session.schoolId || session.school?.id;
    if (!schoolId || !student) return;

    const unsub = subscribeToMarks(schoolId, (allMarks) => {
      const studentGr = (student.grNumber || '').toString().trim().toLowerCase();
      const studentName = (student.studentName || '').toString().trim().toLowerCase();
      const studentId = (student.id || '').toString().trim().toLowerCase();

      const myMarks = allMarks.filter((m) => {
        const mStudentId = (m.studentId || '').toString().trim().toLowerCase();
        const mGr = (m.grNumber || '').toString().trim().toLowerCase();
        const mName = (m.studentName || '').toString().trim().toLowerCase();

        if (studentId && mStudentId === studentId) return true;
        if (studentGr && (mGr === studentGr || mStudentId === studentGr)) return true;
        if (studentName && mName && (mName === studentName || mName.includes(studentName) || studentName.includes(mName))) return true;

        return false;
      });

      if (myMarks.length > 0) {
        setMarks(myMarks);
      }
    });

    return () => unsub();
  }, [session.schoolId, session.school?.id, student?.id, student?.grNumber, student?.studentName]);

  // Real-time synchronization of school toggles for student view
  useEffect(() => {
    const schoolId = session.schoolId || session.school?.id;
    if (!schoolId) return;

    const unsub = subscribeToSchoolProfile(schoolId, (updatedProfile) => {
      if (updatedProfile) {
        setSchool((prev: any) => ({ ...prev, ...updatedProfile }));
      }
    });

    return () => {
      unsub();
    };
  }, [session.schoolId, session.school?.id]);

  // Auto-switch away from tab if school principal disables it
  useEffect(() => {
    const isNews = school?.dailyNewsEnabled !== false;
    const isJanva = school?.dailyJanvaJevuEnabled !== false;
    const isSuv = school?.dailySuvicharEnabled !== false;

    if (activeTab === 'samachar' && !isNews) {
      setActiveTab('upcoming_exams');
    } else if (activeTab === 'janva_jevu' && !isJanva) {
      setActiveTab('upcoming_exams');
    } else if (activeTab === 'suvichar' && !isSuv) {
      setActiveTab('upcoming_exams');
    }
  }, [school?.dailyNewsEnabled, school?.dailyJanvaJevuEnabled, school?.dailySuvicharEnabled, activeTab]);

  // Strictly filter student in-app notifications to Exam and Result notifications only
  // (As per requirement: "app ma notification na joie ema khali result ni and exam ni notification j apvi")
  const isValidStudentNotification = (n: AppNotification) => {
    const cat = (n.category || '').toLowerCase();
    const t = (n.title || '').toLowerCase();
    const b = (n.body || '').toLowerCase();
    return (
      cat.includes('exam') ||
      cat.includes('result') ||
      t.includes('exam') ||
      t.includes('result') ||
      t.includes('પરીક્ષા') ||
      t.includes('પરિણામ') ||
      t.includes('ગુણ') ||
      t.includes('marks') ||
      b.includes('પરીક્ષા') ||
      b.includes('પરિણામ') ||
      b.includes('marks')
    );
  };

  // Real-time subscription to notifications tailored strictly for this student
  useEffect(() => {
    const schoolId = session.schoolId || session.school?.id;
    if (!schoolId || !student?.id) return;

    const unsub = subscribeToStudentNotifications(
      schoolId,
      student.id,
      (list) => {
        const filteredList = list.filter(isValidStudentNotification);
        setNotifications(filteredList);
      },
      {
        grNumber: student.grNumber,
        standard: student.standard,
        diseCode: student.diseCode,
      }
    );

    return () => unsub();
  }, [
    session.schoolId,
    session.school?.id,
    student?.id,
    student?.grNumber,
    student?.standard,
    student?.diseCode,
  ]);

  // Active 5-minute countdown monitor for student's upcoming exams
  useEffect(() => {
    if (!exams.length) return;
    checkUpcomingExamReminders(exams);
    const interval = setInterval(() => {
      checkUpcomingExamReminders(exams);
    }, 20000);
    return () => clearInterval(interval);
  }, [exams]);

  // Load Exams and Marks
  const loadPortalData = async (silent?: boolean | unknown) => {
    const isSilent = silent === true;
    if (!isSilent) setLoading(true);
    const safetyTimer = setTimeout(() => setLoading(false), 6000);
    try {
      const [examData, marksData, time] = await Promise.all([
        fetchStudentExams(session.sessionToken).catch(() => ({ exams: [] })),
        fetchStudentMarks(session.sessionToken).catch(() => ({ marks: [] })),
        getServerTime().catch(() => Date.now()),
      ]);

      if (Array.isArray(examData?.exams) && (examData.exams.length > 0 || !isSilent)) {
        setExams(examData.exams);
      }
      if (Array.isArray(marksData?.marks) && (marksData.marks.length > 0 || !isSilent)) {
        setMarks(marksData.marks);
      }
      setServerTime(time);
      setIsTimeSynced(true);
    } catch (e) {
      console.error('Error loading student data:', e);
    } finally {
      clearTimeout(safetyTimer);
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPortalData(false);

    const handleResumed = () => {
      loadPortalData(true);
    };
    window.addEventListener('vidyalayam_app_resumed', handleResumed);

    // Uses monotonic hardware clock - immune to mobile phone date/time adjustments
    const interval = setInterval(() => {
      setServerTime(getAuthoritativeNow());
    }, 1000);

    return () => {
      window.removeEventListener('vidyalayam_app_resumed', handleResumed);
      clearInterval(interval);
    };
  }, []);

  // Secure Start Exam Handler - Verifies with cloud server before starting
  const handleRequestStartExam = async (examId: string) => {
    setIsVerifyingStart(true);
    setStartExamError(null);
    try {
      // Query authoritative server time directly
      const trueServerNow = await getServerTime();
      const targetExam = exams.find((e) => e.id === examId);

      // Strict Check: Cannot start if exam is concluded or was scheduled yesterday
      if (isExamConcluded(targetExam, trueServerNow)) {
        setStartExamError(
          'પરીક્ષા પૂર્ણ થઈ ગઈ છે. પરીક્ષાનો સત્તાવાર સમય અને પ્રવેશ સમય સમાપ્ત થઈ ગયેલ હોવાથી હવે પરીક્ષા આપી શકાશે નહીં.'
        );
        return;
      }

      const startMs = getExamStartTimestamp(targetExam);
      if (startMs && trueServerNow < startMs) {
        setStartExamError(
          'પરીક્ષા હજુ શરૂ થઈ નથી. સત્તાવાર સમય પર જ શરૂ થશે. (મોબાઇલની તારીખ કે સમય બદલવાથી પરીક્ષા વહેલી શરૂ થશે નહીં.)'
        );
        return;
      }

      setActiveExamId(examId);
    } catch (err: any) {
      console.error('Error verifying exam start:', err);
      setStartExamError(err.message || 'પરીક્ષા શરૂ કરવામાં સમસ્યા થઈ.');
    } finally {
      setIsVerifyingStart(false);
    }
  };

  // Auto-start exam when scheduled countdown reaches 0 (verified against authoritative server time)
  useEffect(() => {
    if (!isTimeSynced || serverTime === 0 || activeExamId || !exams || exams.length === 0) return;

    for (const ex of exams) {
      if (ex.attempt && ex.attempt.status === 'submitted') continue;
      if (isExamConcluded(ex, serverTime)) continue;

      const startMs = getExamStartTimestamp(ex);
      if (!startMs) continue;

      const diff = startMs - serverTime;
      const durationMs = (Number(ex.durationMinutes) || 60) * 60 * 1000;
      const cutoffTime = startMs + durationMs + 10 * 60 * 1000;

      if (diff <= 0 && serverTime <= cutoffTime) {
        if (!autoStartTriggeredRef.current[ex.id]) {
          autoStartTriggeredRef.current[ex.id] = true;
          // Re-verify with live cloud server before launching
          getServerTime().then((trueNow) => {
            if (!isExamConcluded(ex, trueNow) && trueNow >= startMs) {
              setActiveExamId(ex.id);
            }
          });
          break;
        }
      }
    }
  }, [serverTime, isTimeSynced, exams, activeExamId]);


  // Helper: Find mark for a student by subject ID and exam
  const getStudentSubjectMark = (subjId: string, examType: 'first_exam' | 'second_exam' | 'annual') => {
    const cleanSubj = subjId.toLowerCase().trim();
    return marks.find((m) => {
      const mSubj = (m.subjectId || '').toLowerCase().trim();
      const mExId = ((m as any).examId || '').toLowerCase().trim();
      const mDocId = (m.id || '').toLowerCase().trim();

      let isSubMatch = false;
      if (cleanSubj === 'science') {
        if (mSubj === 'social_science' || mSubj === 'ss') return false;
        isSubMatch = mSubj === 'science' || mSubj === 'sci' || Boolean(m.subjectName && m.subjectName.includes('વિજ્ઞાન') && !m.subjectName.includes('સામાજિક'));
      } else if (cleanSubj === 'social_science') {
        if (mSubj === 'science' && !mSubj.includes('social')) return false;
        isSubMatch = mSubj === 'social_science' || mSubj === 'ss' || Boolean(m.subjectName && m.subjectName.includes('સામાજિક'));
      } else if (cleanSubj.includes('math')) {
        isSubMatch = mSubj.includes('math') || Boolean(m.subjectName && m.subjectName.includes('ગણિત'));
      } else if (cleanSubj === 'hindi') {
        isSubMatch = (mSubj === 'hindi' || Boolean(m.subjectName && m.subjectName.includes('હિન્દી'))) && !mSubj.includes('sanskrit');
      } else if (cleanSubj === 'sanskrit') {
        isSubMatch = mSubj === 'sanskrit' || Boolean(m.subjectName && m.subjectName.includes('સંસ્કૃત'));
      } else if (cleanSubj.includes('pe') || cleanSubj.includes('physical') || cleanSubj.includes('yoga')) {
        isSubMatch = mSubj.includes('pe') || mSubj.includes('physical') || mSubj.includes('yoga') || Boolean(m.subjectName && (m.subjectName.includes('શારીરિક') || m.subjectName.includes('યોગ')));
      } else if (cleanSubj.includes('comp')) {
        isSubMatch = mSubj.includes('comp') || Boolean(m.subjectName && m.subjectName.includes('કમ્પ્યુટર'));
      } else {
        isSubMatch = mSubj === cleanSubj || Boolean(m.subjectName && m.subjectName.toLowerCase().includes(cleanSubj)) || cleanSubj.includes(mSubj);
      }

      if (!isSubMatch) return false;

      if (examType === 'first_exam') {
        return mExId === 'first_exam' || mDocId.includes('_first_exam_') || mExId.includes('first') || mExId.includes('pratham') || Boolean(m.examType?.includes('First') || m.examType?.includes('પ્રથમ'));
      }
      if (examType === 'second_exam') {
        return mExId === 'second_exam' || mDocId.includes('_second_exam_') || mExId.includes('second') || mExId.includes('dwitiya') || mExId.includes('prelim') || Boolean(m.examType?.includes('Second') || m.examType?.includes('દ્વિતીય') || m.examType?.includes('પ્રિલિમ'));
      }
      return mExId === 'annual_exam' || mDocId.includes('_annual_exam_') || mExId.includes('annual') || mExId.includes('varshik') || mExId.includes('board') || Boolean(m.examType?.includes('Annual') || m.examType?.includes('વાર્ષિક') || m.examType?.includes('બોર્ડ'));
    });
  };

  // Compute calculated GSEB result for this student using the official calculation engine
  const calculatedResult = React.useMemo(() => {
    if (!student || marks.length === 0) return null;
    try {
      const allRes = calculateClassResults([student], marks, student.standard as any);
      return allRes.find((r) => r.student.id === student.id) || null;
    } catch (e) {
      console.error('Error calculating student result:', e);
      return null;
    }
  }, [student, marks]);

  // Handle Logout
  const handleSignOut = () => {
    clearStudentSession();
    onLogout();
  };

  // If inside an active exam screen, render StudentExamScreen
  if (activeExamId) {
    return (
      <StudentExamScreen
        session={session}
        examId={activeExamId}
        onExit={() => {
          setActiveExamId(null);
          loadPortalData();
        }}
      />
    );
  }

  // Helper to check if an exam has reached cutoff or is from a past date (e.g. yesterday)
  const isExamPastLateCutoff = (ex: any) => {
    return isExamConcluded(ex, serverTime);
  };

  // Filter Upcoming / Live exams vs History exams (all exams without arbitrary type separation)
  // Priority order:
  // 1. Live Now (within scheduled duration + 10m buffer on today's date)
  // 2. Upcoming (starting soonest first)
  // 3. Expired / Past Cutoff / Yesterday
  const upcomingExams = exams
    .filter((e) => !e.attempt || e.attempt.status !== 'submitted')
    .sort((a, b) => {
      const aExpired = isExamConcluded(a, serverTime);
      const bExpired = isExamConcluded(b, serverTime);
      if (aExpired !== bExpired) return aExpired ? 1 : -1;

      const aIsLive = isExamLive(a, serverTime);
      const bIsLive = isExamLive(b, serverTime);
      if (aIsLive !== bIsLive) return aIsLive ? -1 : 1;

      const aStart = getExamStartTimestamp(a) || 0;
      const bStart = getExamStartTimestamp(b) || 0;
      return aStart - bStart;
    });
  const historyExams = exams.filter((e) => e.attempt && e.attempt.status === 'submitted');

  // Format countdown string with seconds precision
  const getCountdownLabel = (startTimestamp: number) => {
    const diff = startTimestamp - serverTime;
    if (diff <= 0) return 'શરૂ થઈ ગઈ છે';
    const totalSecs = Math.floor(diff / 1000);
    const secs = totalSecs % 60;
    const totalMins = Math.floor(totalSecs / 60);
    const mins = totalMins % 60;
    const hrs = Math.floor(totalMins / 60);
    const days = Math.floor(hrs / 24);

    if (days > 0) {
      return `પરીક્ષા શરૂ થવામાં ${days} દિવસ, ${hrs % 24} કલાક ${mins} મિનિટ બાકી`;
    }
    if (hrs > 0) {
      return `પરીક્ષા શરૂ થવામાં ${hrs} કલાક, ${mins} મિનિટ અને ${secs} સેકન્ડ બાકી`;
    }
    if (mins > 0) {
      return `પરીક્ષા શરૂ થવામાં ${mins} મિનિટ અને ${secs} સેકન્ડ બાકી`;
    }
    return `પરીક્ષા શરૂ થવામાં ${secs} સેકન્ડ બાકી`;
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] dark:bg-[#090c10] text-slate-800 dark:text-[#e4ded6] font-['Anek_Gujarati'] transition-colors">
      {/* Top Glassmorphic Navigation Bar */}
      <header
        style={{
          paddingTop: 'max(env(safe-area-inset-top, 0px), var(--system-status-bar-height, 0px))',
        }}
        className="app-header sticky top-0 z-40 bg-white/90 dark:bg-[#121921]/90 backdrop-blur-xl border-b border-slate-200 dark:border-white/10 shadow-sm dark:shadow-lg"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          {/* Brand & School info with School Logo */}
          <div className="flex items-center gap-3">
            {school.logoUrl ? (
              <img
                src={school.logoUrl}
                alt={school.schoolName}
                className="w-10 h-10 rounded-xl object-contain bg-slate-100 dark:bg-white/10 p-1 border border-slate-200 dark:border-white/10 shadow-sm shrink-0"
              />
            ) : (
              <VidyalayamLogo size={40} />
            )}
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-black text-slate-900 dark:text-white tracking-wide">
                  Vidyalayam
                </h1>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/30 font-mono">
                  DISE: {school.diseCode}
                </span>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {school.schoolName} • વિદ્યાર્થી પોર્ટલ
              </div>
            </div>
          </div>

          {/* Student Profile snippet & Logout */}
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden sm:block text-right">
              <div className="text-xs font-bold text-slate-900 dark:text-white">{student.studentName}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                ધોરણ: {student.standard} {student.section ? `(${student.section})` : ''} • રોલ: {student.rollNumber || '-'} • GR: {student.grNumber || '-'}
              </div>
            </div>

            {/* Settings button */}
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`p-2 rounded-xl border transition-all cursor-pointer shrink-0 ${
                activeTab === 'settings'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                  : 'bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/10'
              }`}
              title="સેટિંગ્સ (Settings - થીમ & પસંદગીઓ)"
            >
              <Settings className="w-4 h-4" />
            </button>

            {/* Notification Bell */}
            <button
              type="button"
              onClick={() => setIsNotifModalOpen(true)}
              className="relative p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10 transition-all cursor-pointer shrink-0"
              title="પરીક્ષા & પરિણામ સૂચનાઓ (Exam & Result Alerts)"
            >
              <Award className="w-4 h-4 text-purple-600 dark:text-purple-400" />
              {unreadNotifCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center animate-pulse">
                  {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-rose-100 dark:bg-white/5 dark:hover:bg-rose-500/20 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-300 border border-slate-200 dark:border-white/10 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">લૉગ આઉટ</span>
            </button>
          </div>
        </div>
      </header>

      {updateBannerNode}

      {/* Hero Glass Student Card with Photo Support */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-2">
        <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-gradient-to-r dark:from-slate-900/90 dark:via-[#141d24] dark:to-slate-900/90 border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-2xl backdrop-blur-md flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {student.photoUrl ? (
              <img
                src={student.photoUrl}
                alt={student.studentName}
                className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border-2 border-emerald-500/40 shadow-md shrink-0"
              />
            ) : (
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 flex items-center justify-center text-white text-xl sm:text-2xl font-bold shadow-md border border-white/20 shrink-0">
                {student.studentName.charAt(0)}
              </div>
            )}
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                નમસ્તે, {student.studentName} 👋
              </h2>
              <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-slate-500 dark:text-slate-400">
                <span className="px-2.5 py-0.5 rounded-md bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300 font-semibold border border-slate-200 dark:border-white/5">
                  ધોરણ {student.standard} {student.section ? `(${student.section})` : ''}
                </span>
                <span>G.R. નં: <strong className="text-slate-800 dark:text-white">{student.grNumber || '-'}</strong></span>
                <span>•</span>
                <span>રોલ નં: <strong className="text-slate-800 dark:text-white">{student.rollNumber || '-'}</strong></span>
                <span>•</span>
                <span>જન્મ તારીખ: <strong className="text-slate-800 dark:text-white">{student.dob || '-'}</strong></span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('idcard')}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <CreditCard className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
              મારું ID Card
            </button>
            <button
              onClick={() => setActiveTab('result')}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm cursor-pointer"
            >
              <Award className="w-4 h-4" />
              પ્રગતિપત્રક (Result)
            </button>
          </div>
        </div>
      </div>

      {/* Prominent In-App Unread School / Exam / Result Notification Card */}
      {unreadNotifCount > 0 && (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-3 pb-1 animate-in fade-in slide-in-from-top-2">
          <div className="p-4 rounded-3xl bg-gradient-to-r from-purple-500/15 via-purple-500/10 to-indigo-500/15 border border-purple-500/30 dark:border-purple-500/20 shadow-md flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-purple-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-purple-600/20">
                <Award className="w-5 h-5 animate-bounce" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                    {(() => {
                      const firstUnread = notifications.find((n) => !n.read);
                      const cat = (firstUnread?.category || '').toLowerCase();
                      const t = (firstUnread?.title || '').toLowerCase();
                      if (cat.includes('result') || t.includes('પરિણામ')) return 'નવું પરીક્ષા પરિણામ ઉપલબ્ધ છે! 📊';
                      if (cat.includes('exam') || t.includes('પરીક્ષા')) return 'પરીક્ષા અંગેની નવી સૂચના ઉપલબ્ધ છે! ⏳';
                      return 'શાળા તરફથી નવી સૂચના ઉપલબ્ધ છે! 📢';
                    })()}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500 text-white shadow-xs">
                    {unreadNotifCount} નવી
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 truncate max-w-xl mt-0.5">
                  {notifications.find((n) => !n.read)?.title || 'શાળા એલર્ટ'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                const latestNotif = notifications.find((n) => !n.read) || notifications[0];
                if (latestNotif?.category === 'exam_result' || latestNotif?.metadata?.examId) {
                  setActiveTab('result');
                  const exId = (latestNotif.metadata?.examId || '').toLowerCase();
                  if (exId.includes('second') || exId.includes('dwitiya') || exId.includes('prelim')) {
                    setSelectedResultExam('second_exam');
                  } else if (exId.includes('annual') || exId.includes('varshik') || exId.includes('board')) {
                    setSelectedResultExam('annual');
                  } else {
                    setSelectedResultExam('first_exam');
                  }
                } else {
                  setIsNotifModalOpen(true);
                }
              }}
              className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 transition-all shadow-md cursor-pointer ml-auto"
            >
              <span>સૂચના જુઓ</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Prominent Live / Upcoming Exam Highlight Banner */}
      {(() => {
        const priorityExam = upcomingExams.find((ex) => !isExamConcluded(ex, serverTime));
        if (!priorityExam) return null;

        const isLive = isExamLive(priorityExam, serverTime);

        return (
          <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-4 pb-1">
            <div
              className={`p-4 sm:p-5 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm dark:shadow-xl ${
                isLive
                  ? 'bg-emerald-50 dark:bg-gradient-to-r dark:from-emerald-950/80 dark:via-teal-950/70 dark:to-slate-900 border-emerald-300 dark:border-emerald-500/50 ring-1 ring-emerald-500/20'
                  : 'bg-blue-50 dark:bg-gradient-to-r dark:from-blue-950/70 dark:via-slate-900 dark:to-[#121921] border-blue-200 dark:border-blue-500/40 ring-1 ring-blue-500/20'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  {isLive ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/40 flex items-center gap-1.5 animate-pulse">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      પરીક્ષા ચાલુ છે (Live Now)
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 dark:bg-blue-500/20 text-blue-800 dark:text-blue-300 border border-blue-300 dark:border-blue-500/30 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      આગામી પરીક્ષા (Upcoming Exam)
                    </span>
                  )}
                  <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/5">
                    {priorityExam.subject} • ધોરણ {priorityExam.standard}
                  </span>
                </div>

                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-wide">
                  {priorityExam.title}
                </h3>

                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
                  <span>તારીખ: <strong className="text-slate-800 dark:text-white">{priorityExam.scheduledDate}</strong></span>
                  <span>•</span>
                  <span>સમય: <strong className="text-slate-800 dark:text-white">{priorityExam.scheduledStartTime}</strong> ({priorityExam.durationMinutes} મિનિટ)</span>
                  <span>•</span>
                  <span>કુલ ગુણ: <strong className="text-emerald-600 dark:text-emerald-400">{priorityExam.totalMarks}</strong></span>
                </div>

                {!isLive && priorityExam.scheduledStartTimestamp && (
                  <div className="pt-1 text-xs font-bold text-amber-700 dark:text-amber-300 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                    <span>⏳ {getCountdownLabel(priorityExam.scheduledStartTimestamp)} (ઓટોમેટિક શરૂ થશે)</span>
                  </div>
                )}
              </div>

              <div className="sm:shrink-0">
                {isLive ? (
                  <button
                    type="button"
                    disabled={isVerifyingStart}
                    onClick={() => handleRequestStartExam(priorityExam.id)}
                    className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-white text-xs font-bold shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-95 disabled:opacity-50"
                  >
                    {isVerifyingStart ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>ચકાસી રહ્યા છીએ...</span>
                      </>
                    ) : (
                      <>
                        <span>પરીક્ષા આપો (Start Exam)</span>
                        <ChevronRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="w-full sm:w-auto px-5 py-3 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400 text-xs font-semibold cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    <Clock className="w-4 h-4 text-blue-500 dark:text-blue-400" />
                    <span>નિયત સમયે આપમેળે શરૂ થશે</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Start Exam Error Alert Banner if time tampering or early start detected */}
      {startExamError && (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-2 pb-2">
          <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/40 text-rose-800 dark:text-rose-300 text-xs font-semibold flex items-start gap-3 shadow-sm">
            <AlertCircle className="w-5 h-5 text-rose-500 dark:text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-bold text-rose-900 dark:text-white text-sm">સત્તાવાર પરીક્ષા સમય સૂચના</div>
              <p className="leading-relaxed">{startExamError}</p>
            </div>
          </div>
        </div>
      )}

      {/* Navigation Tabs (Direct Upcoming Exams, No Exam Type Tabs) */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {(() => {
            const isNewsEnabled = (school as any).dailyNewsEnabled !== false;
            const isPrashnotariEnabled = (school as any).dailyPrashnotariEnabled !== false;
            const isJanvaJevuEnabled = (school as any).dailyJanvaJevuEnabled !== false;
            const isAbhivyaktiEnabled = (school as any).dailyAbhivyaktiEnabled !== false;
            const isSuvicharEnabled = (school as any).dailySuvicharEnabled !== false;
            let isPresentationEnabled = (school as any).dailyPresentationEnabled !== false;
            try {
              if (localStorage.getItem('vidyalayam_presentation_enabled') === 'false') {
                isPresentationEnabled = false;
              }
            } catch {}

            const portalTabs = [
              { id: 'upcoming_exams', label: '📝 આગામી પરીક્ષાઓ (Upcoming Exams)', count: upcomingExams.length },
              { id: 'notice_board', label: '📌 શાળા નોટિસ બોર્ડ (Notice Board)' },
              ...(isNewsEnabled ? [{ id: 'samachar', label: '📰 આજના સમાચાર (Daily News)' }] : []),
              ...(isPrashnotariEnabled ? [{ id: 'prashnotari', label: '❓ આજની પ્રશ્નોત્તરી (Daily Q&A)' }] : []),
              ...(isJanvaJevuEnabled ? [{ id: 'janva_jevu', label: '💡 આજનું જાણવા જેવું (12 Facts)' }] : []),
              ...(isAbhivyaktiEnabled ? [{ id: 'abhivyakti', label: '🎭 અભિવ્યક્તિ (Assembly Ideas)' }] : []),
              ...(isSuvicharEnabled ? [{ id: 'suvichar', label: '✨ આજનો સુવિચાર (Daily Suvichar)' }] : []),
              ...(isPresentationEnabled ? [{ id: 'presentation', label: '🎤 પ્રેઝન્ટેશન (Presentation AI)' }] : []),
              { id: 'marks', label: '📊 મારા ગુણ (My Marks)' },
              { id: 'result', label: '📄 પ્રગતિપત્રક (My Result)' },
              { id: 'idcard', label: '🪪 ID Card' },
              { id: 'profile', label: '👤 પ્રોફાઇલ (Profile)' },
              { id: 'history', label: '📜 પરીક્ષા ઇતિહાસ (History)', count: historyExams.length },
              { id: 'settings', label: '⚙️ સેટિંગ્સ (Settings)' },
            ];

            return portalTabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as StudentTab)}
                  className={`px-4 py-2 rounded-2xl text-xs font-bold whitespace-nowrap flex items-center gap-2 transition-all shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-[#FBE9DF] text-[#C45A2D] border border-[#C45A2D]/30 dark:bg-[#9d512d] dark:text-white dark:border-transparent shadow-xs'
                      : 'bg-white/90 dark:bg-[#121921] border border-[#E2E8F0] dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white shadow-xs'
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                        isActive
                          ? 'bg-[#C45A2D]/15 text-[#C45A2D] dark:bg-black/20 dark:text-white font-bold'
                          : 'bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            });
          })()}
        </div>
      </div>

      {/* Main Content Pane */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 pb-16">
        {loading ? (
          <div className="text-center py-16 text-slate-500 dark:text-slate-400 text-xs flex flex-col items-center gap-3">
            <RefreshCw className="w-6 h-6 animate-spin text-emerald-500" />
            <span>તમારી વિગતો લોડ થઈ રહી છે...</span>
          </div>
        ) : activeTab === 'upcoming_exams' ? (
          /* Upcoming & Live Exams List View */
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  આગામી અને ચાલુ પરીક્ષાઓ (Upcoming & Live Exams)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  તમારા ધોરણ {student.standard} માટે નિર્ધારિત પરીક્ષાઓ
                </p>
              </div>
              <button
                type="button"
                onClick={loadPortalData}
                className="text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 hover:bg-slate-200 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> રિફ્રેશ કરો
              </button>
            </div>

            {upcomingExams.length === 0 ? (
              <div className="p-12 text-center rounded-3xl bg-white dark:bg-[#121921] border border-slate-200 dark:border-white/10 shadow-sm space-y-3">
                <BookOpen className="w-12 h-12 mx-auto text-emerald-500 opacity-60" />
                <div className="font-bold text-base text-slate-900 dark:text-white">હાલમાં કોઈ આગામી પરીક્ષા બાકી નથી</div>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  તમારી બધી પરીક્ષાઓ પૂર્ણ થઈ ચૂકી છે અથવા તમારી શાળા દ્વારા નવી પરીક્ષાનું આયોજન કરવામાં આવશે ત્યારે તે અહીં સીધી દર્શાવાશે.
                </p>
                {historyExams.length > 0 && (
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('history')}
                      className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 text-slate-700 dark:text-white text-xs font-semibold inline-flex items-center gap-2 transition-all cursor-pointer"
                    >
                      <History className="w-4 h-4 text-purple-500 dark:text-purple-400" />
                      પૂર્ણ કરેલ પરીક્ષાઓનો ઇતિહાસ જુઓ ({historyExams.length})
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {upcomingExams.map((ex) => {
                  const attempt = ex.attempt;
                  const hasSubmitted = attempt && attempt.status === 'submitted';
                  const isCutoff = isExamConcluded(ex, serverTime);
                  const isLive = !hasSubmitted && isExamLive(ex, serverTime);
                  const isScheduled = !hasSubmitted && !isLive && isExamUpcoming(ex, serverTime);

                  return (
                    <div
                      key={ex.id}
                      className={`p-5 rounded-3xl bg-white dark:bg-[#121921] border transition-all flex flex-col justify-between space-y-4 shadow-sm dark:shadow-lg ${
                        isLive
                          ? 'border-emerald-500 ring-1 ring-emerald-500/30'
                          : isCutoff
                          ? 'border-rose-300 dark:border-rose-500/20 opacity-75'
                          : 'border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20'
                      }`}
                    >
                      <div>
                        {/* Header: Subject & Status */}
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="px-2.5 py-0.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/5">
                            {ex.subject} • ધોરણ {ex.standard}
                          </span>

                          {isLive ? (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/40 flex items-center gap-1.5 animate-pulse">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              પરીક્ષા ચાલુ છે (Live Now)
                            </span>
                          ) : isCutoff ? (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-500/30">
                              પરીક્ષા પૂર્ણ થઈ ગઈ છે
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 dark:bg-blue-500/20 text-blue-800 dark:text-blue-300 border border-blue-300 dark:border-blue-500/30">
                              આગામી (Upcoming)
                            </span>
                          )}
                        </div>

                        {/* Title */}
                        <h4 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white mb-2">
                          {ex.title}
                        </h4>

                        {/* Exam Details */}
                        <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                          <div className="flex items-center gap-2">
                            <Calendar className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                            <span>તારીખ: <strong className="text-slate-800 dark:text-slate-200">{ex.scheduledDate}</strong></span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Clock className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                            <span>સમય: <strong className="text-slate-800 dark:text-slate-200">{ex.scheduledStartTime}</strong> ({ex.durationMinutes} મિનિટ)</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Award className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                            <span>કુલ ગુણ: <strong className="text-emerald-600 dark:text-emerald-400">{ex.totalMarks}</strong> • પ્રશ્નો: {ex.questionsCount}</span>
                          </div>
                        </div>

                        {/* Countdown if scheduled */}
                        {isScheduled && ex.scheduledStartTimestamp && (
                          <div className="mt-3 p-2.5 rounded-xl bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20 text-blue-800 dark:text-blue-300 text-xs font-semibold flex items-center gap-2">
                            <Clock className="w-4 h-4 text-blue-500 dark:text-blue-400 shrink-0" />
                            <span>{getCountdownLabel(ex.scheduledStartTimestamp)}</span>
                          </div>
                        )}

                        {/* Cutoff message if time exceeded */}
                        {isCutoff && (
                          <div className="mt-3 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-rose-800 dark:text-rose-300 text-xs font-semibold flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0" />
                            <span>પરીક્ષા પૂર્ણ થઈ ગઈ છે. સમય મર્યાદા સમાપ્ત થયેલ છે.</span>
                          </div>
                        )}
                      </div>

                      {/* Action Button */}
                      <div>
                        {isLive ? (
                          <button
                            type="button"
                            disabled={isVerifyingStart}
                            onClick={() => handleRequestStartExam(ex.id)}
                            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:brightness-110 text-white text-xs font-bold shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-95 disabled:opacity-50"
                          >
                            <span>પરીક્ષા આપો (Start Exam)</span>
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        ) : isCutoff ? (
                          <button
                            type="button"
                            disabled
                            className="w-full py-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-rose-700 dark:text-rose-400 text-xs font-semibold cursor-not-allowed"
                          >
                            પરીક્ષા પૂર્ણ થઈ ગઈ છે (સમાપ્ત)
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled
                            className="w-full py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-500 text-xs font-semibold cursor-not-allowed"
                          >
                            નિયત સમયે શરૂ થશે ({ex.scheduledStartTime})
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : activeTab === 'marks' ? (
          /* My Marks View */
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">મારા પરીક્ષા ગુણ (My Subject Marks)</h3>
            {marks.length === 0 ? (
              <div className="p-12 text-center rounded-3xl bg-white dark:bg-[#121921] border border-slate-200 dark:border-white/10 shadow-sm space-y-2">
                <Award className="w-10 h-10 mx-auto text-slate-400 dark:text-slate-500 opacity-40" />
                <div className="font-bold text-sm text-slate-900 dark:text-white">ગુણ હજુ ઉપલબ્ધ નથી</div>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                  ગુણ હજુ શાળા દ્વારા ઉપલબ્ધ કરાવવામાં આવ્યા નથી. વર્ગશિક્ષક દ્વારા ગુણ એન્ટ્રી થયા બાદ અહીં દેખાશે.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {marks.map((rec) => (
                  <div key={rec.id} className="p-5 rounded-3xl bg-white dark:bg-[#121921] border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-lg space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-white/10 text-xs">
                      <span className="font-bold text-slate-900 dark:text-white text-sm">
                        {rec.examType === 'first_term'
                          ? 'પ્રથમ સત્ર પરીક્ષા (First Term)'
                          : rec.examType === 'second_term'
                          ? 'દ્વિતીય સત્ર પરીક્ષા (Second Term)'
                          : rec.examType === 'annual'
                          ? 'વાર્ષિક પરીક્ષા (Annual Exam)'
                          : 'એકમ કસોટી (Ekam Kasoti)'}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-lg bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 font-bold border border-emerald-300 dark:border-transparent">
                        કુલ: {rec.totalObtained} / {rec.totalMax}
                      </span>
                    </div>

                    {(() => {
                      const cleanStd = String(student.standard || '9').trim().replace(/^class\s*/i, '');
                      const exKey = rec.examType === 'first_term' ? 'first_exam' : rec.examType === 'second_term' ? 'second_exam' : 'annual_exam';
                      const currentCfg = releaseConfigs.find((c) => {
                        const cStd = String(c.standard || '').trim().replace(/^class\s*/i, '');
                        const stdMatch = cStd === cleanStd || cStd === String(student.standard).trim() || String(c.standard).includes(cleanStd);
                        const examMatch =
                          c.examId === exKey ||
                          (exKey === 'first_exam' && (c.examId.includes('first') || c.examId.includes('pratham'))) ||
                          (exKey === 'second_exam' && (c.examId.includes('second') || c.examId.includes('prelim') || c.examId.includes('dwitiya'))) ||
                          (exKey === 'annual_exam' && (c.examId.includes('annual') || c.examId.includes('varshik')));
                        return stdMatch && examMatch;
                      });
                      const isWholeLive = Boolean(currentCfg?.isWholeExamReleased);
                      const releasedSubIds = currentCfg?.releasedSubjectIds || [];

                      const isSubLive = (subId: string, subName: string = '') => {
                        if (isWholeLive) return true;
                        const sId = subId.toLowerCase();
                        const sName = subName.toLowerCase();
                        return releasedSubIds.some((rId) => {
                          const cleanRId = rId.toLowerCase();
                          if (cleanRId === sId) return true;
                          if (sId.includes(cleanRId) || cleanRId.includes(sId)) return true;
                          if (cleanRId === 'science' && sId.includes('science') && !sId.includes('social')) return true;
                          if (cleanRId === 'social_science' && (sId.includes('social') || sId === 'ss')) return true;
                          if (cleanRId.includes('math') && sId.includes('math')) return true;
                          if (cleanRId === 'hindi' && (sId === 'hindi' || sId === 'hindi_sanskrit')) return true;
                          if (cleanRId === 'sanskrit' && (sId === 'sanskrit' || sId === 'hindi_sanskrit')) return true;
                          if ((cleanRId.includes('pe') || cleanRId.includes('physical') || cleanRId.includes('yoga')) && (sId.includes('pe') || sId.includes('physical') || sId.includes('yoga'))) return true;
                          if (cleanRId.includes('comp') && sId.includes('comp')) return true;
                          if (sName && (sName.includes(cleanRId) || cleanRId.includes(sName))) return true;
                          return false;
                        });
                      };

                      return (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 text-xs">
                          {rec.subjects?.map((sub, sIdx) => {
                            const subAny = sub as any;
                            const subId = (subAny.subjectId || subAny.id || '').toLowerCase();
                            const isLive = isSubLive(subId, sub.subjectName || '');

                            return (
                              <div key={sIdx} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/5 flex flex-col justify-between">
                                <div>
                                  <div className="text-slate-500 dark:text-slate-400 text-[11px] truncate">{sub.subjectName}</div>
                                  <div className="font-bold text-slate-900 dark:text-white text-sm mt-0.5">
                                    {isLive ? (
                                      <>
                                        <span className="text-emerald-600 dark:text-emerald-400">{sub.marksObtained}</span> / {sub.maxMarks}
                                      </>
                                    ) : (
                                      <span className="text-slate-400">- / {sub.maxMarks}</span>
                                    )}
                                  </div>
                                </div>
                                <div className="mt-1 text-[10px]">
                                  {isLive ? (
                                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">જાહેર થયેલ</span>
                                  ) : (
                                    <span className="text-slate-400">પ્રકાશન બાકી</span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : activeTab === 'result' ? (
          /* My Results View with Selective School Publishing Controls */
          <div className="space-y-4">
            {/* Header & Print Button */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <span>📄 પરીક્ષા પરિણામ પત્રક (Student Exam Results)</span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#C45A2D]/15 text-[#C45A2D] dark:bg-black/20 dark:text-white">
                    ધોરણ {student.standard}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  શાળા દ્વારા સત્તાવાર જાહેર થયેલ પરીક્ષાઓ અને વિષયોના ગુણ
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 text-slate-700 dark:text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer border border-slate-200 dark:border-transparent"
                >
                  <Printer className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  પ્રિન્ટ / PDF ડાઉનલોડ
                </button>
              </div>
            </div>

            {/* Exam Selector Tabs */}
            <div className="flex items-center gap-2 p-1.5 bg-slate-100 dark:bg-[#121921] rounded-2xl border border-slate-200 dark:border-white/10 overflow-x-auto max-w-full">
              <button
                type="button"
                onClick={() => setSelectedResultExam('first_exam')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                  selectedResultExam === 'first_exam'
                    ? 'bg-[#C45A2D] text-white shadow-xs ring-1 ring-[#C45A2D]/40'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>પ્રથમ પરીક્ષા પરિણામ</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedResultExam('second_exam')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                  selectedResultExam === 'second_exam'
                    ? 'bg-[#C45A2D] text-white shadow-xs ring-1 ring-[#C45A2D]/40'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>દ્વિતીય / પ્રિલિમ પરીક્ષા</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedResultExam('annual')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                  selectedResultExam === 'annual'
                    ? 'bg-[#C45A2D] text-white shadow-xs ring-1 ring-[#C45A2D]/40'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Award className="w-3.5 h-3.5" />
                <span>વાર્ષિક પ્રગતિપત્રક (GSEB Progress Card)</span>
              </button>
            </div>

            {/* Content for Selected Exam */}
            {(() => {
              const cleanStd = String(student.standard || '9').trim().replace(/^class\s*/i, '');
              const isStd10 = cleanStd === '10';
              const curriculumSubjects = isStd10
                ? getStd10StudentSubjects(student).allSubjects
                : cleanStd === '9'
                ? ALL_CLASS_9_SUBJECTS
                : getSubjectsForStandard(cleanStd);
              const defaultMax = isStd10 ? 80 : 50;

              if (selectedResultExam === 'first_exam' || selectedResultExam === 'second_exam') {
                const currentCfg = releaseConfigs.find((c) => {
                  const cStd = String(c.standard || '').trim().replace(/^class\s*/i, '');
                  const stdMatch = cStd === cleanStd || cStd === String(student.standard).trim() || String(c.standard).includes(cleanStd);
                  const examMatch =
                    c.examId === selectedResultExam ||
                    (selectedResultExam === 'first_exam' && (c.examId.includes('first') || c.examId.includes('pratham'))) ||
                    (selectedResultExam === 'second_exam' && (c.examId.includes('second') || c.examId.includes('prelim') || c.examId.includes('dwitiya')));
                  return stdMatch && examMatch;
                });
                const isWholeReleased = Boolean(currentCfg?.isWholeExamReleased);
                const releasedSubIds = currentCfg?.releasedSubjectIds || [];
                const hasAnyReleased = isWholeReleased || releasedSubIds.length > 0;

                const isSubjectReleased = (subId: string, subName: string = '') => {
                  if (isWholeReleased) return true;
                  const sId = subId.toLowerCase();
                  const sName = subName.toLowerCase();
                  return releasedSubIds.some((rId) => {
                    const cleanRId = rId.toLowerCase();
                    if (cleanRId === sId) return true;
                    if (sId.includes(cleanRId) || cleanRId.includes(sId)) return true;
                    if (cleanRId === 'science' && sId.includes('science') && !sId.includes('social')) return true;
                    if (cleanRId === 'social_science' && (sId.includes('social') || sId === 'ss')) return true;
                    if (cleanRId.includes('math') && sId.includes('math')) return true;
                    if (cleanRId === 'hindi' && (sId === 'hindi' || sId === 'hindi_sanskrit')) return true;
                    if (cleanRId === 'sanskrit' && (sId === 'sanskrit' || sId === 'hindi_sanskrit')) return true;
                    if ((cleanRId.includes('pe') || cleanRId.includes('physical') || cleanRId.includes('yoga')) && (sId.includes('pe') || sId.includes('physical') || sId.includes('yoga'))) return true;
                    if (cleanRId.includes('comp') && sId.includes('comp')) return true;
                    if (sName && (sName.includes(cleanRId) || cleanRId.includes(sName))) return true;
                    return false;
                  });
                };

                const examTitle =
                  selectedResultExam === 'first_exam'
                    ? 'પ્રથમ પરીક્ષા પરિણામ'
                    : isStd10
                    ? 'પ્રિલિમિનરી પરીક્ષા પરિણામ'
                    : 'દ્વિતીય પરીક્ષા પરિણામ';

                if (!hasAnyReleased) {
                  return (
                    <div className="p-12 text-center rounded-3xl bg-white dark:bg-[#121921] border border-slate-200 dark:border-white/10 shadow-sm space-y-3">
                      <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
                        <AlertCircle className="w-6 h-6" />
                      </div>
                      <div className="font-bold text-base text-slate-900 dark:text-white">{examTitle} હજુ જાહેર થયેલ નથી</div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                        શાળા દ્વારા આ પરીક્ષાનું પરિણામ હજુ સુધી સત્તાવાર જાહેર કરવામાં આવ્યું નથી.
                        શિક્ષક દ્વારા વિષયવાર ગુણ કે સમગ્ર પરિણામ જાહેર કરવામાં આવશે ત્યારે તમને એપ્લિકેશનમાં નોટિફિકેશન મળશે.
                      </p>
                    </div>
                  );
                }

                // Calculate summary across released main subjects
                let totalObtained = 0;
                let totalMax = 0;
                let releasedMainCount = 0;
                const totalMainCount = curriculumSubjects.filter((s) => s.isMainSubject !== false).length;

                curriculumSubjects.forEach((sub) => {
                  const isReleased = isSubjectReleased(sub.id, sub.nameGu);
                  if (isReleased && sub.isMainSubject !== false) {
                    releasedMainCount++;
                    const m = getStudentSubjectMark(sub.id, selectedResultExam);
                    if (m && m.totalObtained !== undefined && m.totalObtained !== null) {
                      totalObtained += Number(m.totalObtained) || 0;
                      totalMax += Number(m.totalMax) || defaultMax;
                    } else {
                      totalMax += defaultMax;
                    }
                  }
                });

                const percentage = totalMax > 0 ? Math.round((totalObtained / totalMax) * 1000) / 10 : 0;
                const overallGrade = calculateGsebGrade(totalObtained, totalMax);

                return (
                  <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-[#121921] border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-2xl space-y-6 print:border-none print:shadow-none print:p-0">
                    {/* School Header */}
                    <div className="text-center pb-4 border-b border-slate-200 dark:border-white/10 space-y-1">
                      <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white uppercase tracking-wide">
                        {school.schoolName}
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        DISE કોડ: {school.diseCode} • જિલ્લો: {school.district || '-'}
                      </p>
                      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 text-xs font-bold border border-emerald-300 dark:border-emerald-500/30 mt-1">
                        <span>{examTitle} • ધોરણ {student.standard}</span>
                      </div>
                    </div>

                    {/* Student Info Box */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-xs">
                      <div>
                        <span className="text-slate-500 dark:text-slate-400 text-[11px] block">વિદ્યાર્થીનું નામ:</span>
                        <strong className="text-slate-900 dark:text-white">{student.studentName}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500 dark:text-slate-400 text-[11px] block">G.R. નંબર:</span>
                        <strong className="text-slate-900 dark:text-white">{student.grNumber || '-'}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500 dark:text-slate-400 text-[11px] block">રોલ નંબર:</span>
                        <strong className="text-slate-900 dark:text-white">{student.rollNumber || '-'}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500 dark:text-slate-400 text-[11px] block">જન્મ તારીખ:</span>
                        <strong className="text-slate-900 dark:text-white">{student.dob || '-'}</strong>
                      </div>
                    </div>

                    {/* Status Alert Banner */}
                    {isWholeReleased ? (
                      <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-500/40 text-emerald-900 dark:text-emerald-200 text-xs font-semibold flex items-center gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>સત્તાવાર સમગ્ર પરીક્ષા પરિણામ શાળા દ્વારા જાહેર કરવામાં આવ્યું છે. ટકાવારી અને ગ્રેડ નીચે મુજબ છે.</span>
                      </div>
                    ) : (
                      <div className="p-3.5 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-500/40 text-blue-900 dark:text-blue-200 text-xs font-semibold flex items-center gap-2.5">
                        <AlertCircle className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                        <span>શાળા દ્વારા કેટલાક વિષયોના ગુણ જાહેર કરેલ છે. સમગ્ર પરીક્ષાનું આખરી પરિણામ અને ટકાવારી શાળા દ્વારા સત્તાવાર જાહેર થયા બાદ અહીં દેખાશે.</span>
                      </div>
                    )}

                    {/* Subjects Marks Table */}
                    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-400 border-b border-slate-200 dark:border-white/10 text-[11px]">
                            <th className="p-3 w-12 text-center">ક્રમ</th>
                            <th className="p-3">વિષયનું નામ</th>
                            <th className="p-3 text-center">કુલ ગુણ</th>
                            <th className="p-3 text-center">મેળવેલ ગુણ</th>
                            <th className="p-3 text-center">ગ્રેડ</th>
                            <th className="p-3 text-center">પ્રકાશન સ્થિતિ</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                          {curriculumSubjects.map((sub, sIdx) => {
                            const isReleased = isSubjectReleased(sub.id, sub.nameGu);
                            const markRec = getStudentSubjectMark(sub.id, selectedResultExam);
                            const maxM = markRec?.totalMax || defaultMax;
                            const obtainedVal = markRec && markRec.totalObtained !== undefined && markRec.totalObtained !== null ? markRec.totalObtained : null;
                            const gradeVal = obtainedVal !== null ? (markRec?.overallGrade || calculateGsebGrade(obtainedVal, maxM)) : '-';

                            return (
                              <tr key={sub.id || sIdx} className="hover:bg-slate-50 dark:hover:bg-white/[0.02]">
                                <td className="p-3 text-center text-slate-500 font-mono">{sIdx + 1}</td>
                                <td className="p-3 font-semibold text-slate-900 dark:text-white">
                                  <div>{sub.nameGu}</div>
                                  <div className="text-[10px] text-slate-500">{sub.nameEn}</div>
                                </td>
                                <td className="p-3 text-center text-slate-600 dark:text-slate-300 font-mono">{maxM}</td>
                                <td className="p-3 text-center font-bold text-sm">
                                  {isReleased ? (
                                    obtainedVal !== null ? (
                                      <span className="text-emerald-600 dark:text-emerald-400 font-mono">{obtainedVal}</span>
                                    ) : (
                                      <span className="text-slate-400">-</span>
                                    )
                                  ) : (
                                    <span className="text-slate-400 font-black text-base">-</span>
                                  )}
                                </td>
                                <td className="p-3 text-center">
                                  {isReleased && obtainedVal !== null ? (
                                    <span className="px-2 py-0.5 rounded font-bold text-[11px] bg-slate-100 dark:bg-white/10 text-emerald-700 dark:text-emerald-300">
                                      {gradeVal}
                                    </span>
                                  ) : (
                                    <span className="text-slate-400">-</span>
                                  )}
                                </td>
                                <td className="p-3 text-center">
                                  {isReleased ? (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/30 inline-flex items-center gap-1">
                                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                      જાહેર કરેલ
                                    </span>
                                  ) : (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-white/5">
                                      પ્રકાશન બાકી
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Grand Total & Final Percentage Card */}
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">સમગ્ર પરીક્ષા પરિણામ સ્થિતિ:</div>
                        <div className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                          {isWholeReleased ? (
                            <span className="text-emerald-600 dark:text-emerald-400">
                              {percentage >= 33 ? 'ઉત્તીર્ણ (PASS)' : 'સુધારણા જરૂરી (NEEDS IMPROVEMENT)'}
                            </span>
                          ) : (
                            <span className="text-slate-500 dark:text-slate-400">
                              આંશિક ગુણ જાહેર (આખરી પરિણામ બાકી)
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="text-xs text-slate-500 dark:text-slate-400">કુલ ગુણ / ટકાવારી:</div>
                        <div className="text-base sm:text-lg font-bold font-mono text-slate-900 dark:text-white mt-0.5">
                          {isWholeReleased ? (
                            <>
                              <span className="text-emerald-600 dark:text-emerald-400">{totalObtained}</span> / {totalMax} ({percentage}%)
                            </>
                          ) : (
                            <span className="text-slate-400">- / - (-)</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              }

              // Annual Progress Card View
              return calculatedResult ? (
                <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-[#121921] border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-2xl space-y-6 print:border-none print:shadow-none print:p-0">
                  {/* School Header on mark sheet */}
                  <div className="text-center pb-4 border-b border-slate-200 dark:border-white/10 space-y-1">
                    <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white uppercase tracking-wide">
                      {school.schoolName}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      DISE કોડ: {school.diseCode} • જિલ્લો: {school.district || '-'}
                    </p>
                    <div className="inline-block px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 text-xs font-bold border border-emerald-300 dark:border-emerald-500/30 mt-1">
                      વાર્ષિક પરિણામ પત્રક (Progress Card) • ધોરણ {student.standard}
                    </div>
                  </div>

                  {/* Student Info Box */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-xs">
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 text-[11px] block">વિદ્યાર્થીનું નામ:</span>
                      <strong className="text-slate-900 dark:text-white">{student.studentName}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 text-[11px] block">G.R. નંબર:</span>
                      <strong className="text-slate-900 dark:text-white">{student.grNumber || '-'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 text-[11px] block">રોલ નંબર:</span>
                      <strong className="text-slate-900 dark:text-white">{student.rollNumber || '-'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 text-[11px] block">જન્મ તારીખ:</span>
                      <strong className="text-slate-900 dark:text-white">{student.dob || '-'}</strong>
                    </div>
                  </div>

                  {/* Subjects Table */}
                  <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-400 border-b border-slate-200 dark:border-white/10 text-[11px]">
                          <th className="p-3">વિષય</th>
                          <th className="p-3 text-center">પ્રથમ સત્ર (50)</th>
                          <th className="p-3 text-center">દ્વિતીય સત્ર (50)</th>
                          <th className="p-3 text-center">વાર્ષિક (100)</th>
                          <th className="p-3 text-center">ગ્રેડ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                        {calculatedResult.subjectScores.map((sub, sIdx) => (
                          <tr key={sIdx} className="hover:bg-slate-50 dark:hover:bg-white/[0.02]">
                            <td className="p-3 font-semibold text-slate-900 dark:text-white">{sub.subjectNameGu || sub.subjectNameEn}</td>
                            <td className="p-3 text-center text-slate-700 dark:text-slate-300">{sub.prathamRaw ?? '-'}</td>
                            <td className="p-3 text-center text-slate-700 dark:text-slate-300">{sub.dwitiyaRaw ?? '-'}</td>
                            <td className="p-3 text-center font-bold text-slate-900 dark:text-white">{sub.finalMarkWithGrace ?? sub.total100 ?? '-'}</td>
                            <td className="p-3 text-center">
                              <span className="px-2 py-0.5 rounded font-bold text-[11px] bg-slate-100 dark:bg-white/10 text-emerald-700 dark:text-emerald-300">
                                {sub.grade || '-'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Final Result Status & Total */}
                  <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-500/40 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="text-xs text-slate-600 dark:text-slate-300">વાર્ષિક પરિણામ:</div>
                      <div className="text-lg font-bold text-emerald-700 dark:text-emerald-400">
                        {calculatedResult.resultStatus === 'PASS'
                          ? 'ઉત્તીર્ણ (PASS)'
                          : calculatedResult.resultStatus === 'PASS_WITH_SIDDHI'
                          ? 'સિદ્ધિ ગુણ સાથે ઉત્તીર્ણ (PASS WITH SIDDHI)'
                          : calculatedResult.resultStatus === 'PASS_WITH_KRUPA'
                          ? 'કૃપા ગુણ સાથે ઉત્તીર્ણ (PASS WITH KRUPA)'
                          : 'સુધારણા જરૂરી (NEEDS IMPROVEMENT)'}
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-xs text-slate-600 dark:text-slate-300">કુલ ગુણ / ટકાવારી:</div>
                      <div className="text-lg font-bold text-slate-900 dark:text-white">
                        {calculatedResult.totalObtained} / {calculatedResult.totalMax} ({calculatedResult.percentage}%)
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-12 text-center rounded-3xl bg-white dark:bg-[#121921] border border-slate-200 dark:border-white/10 shadow-sm space-y-2">
                  <FileText className="w-10 h-10 mx-auto text-slate-400 dark:text-slate-500 opacity-40" />
                  <div className="font-bold text-sm text-slate-900 dark:text-white">વાર્ષિક પરિણામ હજુ તૈયાર નથી</div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                    શાળા દ્વારા વાર્ષિક ગુણ નોંધાયા અને જાહેર થયા બાદ અહીં તમારું સત્તાવાર પ્રગતિપત્રક જોવા મળશે.
                  </p>
                </div>
              );
            })()}
          </div>
        ) : activeTab === 'idcard' ? (
          /* ID Card View */
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">મારું ઓળખપત્ર (Student ID Card)</h3>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 text-slate-700 dark:text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer border border-slate-200 dark:border-transparent"
              >
                <Printer className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                ID Card પ્રિન્ટ કરો
              </button>
            </div>

            <div className="flex justify-center p-4">
              {/* ID Card Box (Classic 86mm x 54mm portrait style) */}
              <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-gradient-to-b dark:from-[#141d24] dark:to-[#0d1318] border-2 border-emerald-500/50 p-6 shadow-xl dark:shadow-2xl space-y-4 relative overflow-hidden text-slate-800 dark:text-white">
                {/* Header with School Name & Logo */}
                <div className="bg-slate-900 -mx-6 -mt-6 p-3 border-b-2 border-emerald-500 flex items-center gap-2.5">
                  {school.logoUrl && (
                    <div className="w-10 h-10 flex items-center justify-center shrink-0 bg-transparent">
                      <img
                        src={school.logoUrl}
                        alt={school.schoolName}
                        className="w-full h-full object-contain"
                      />
                    </div>
                  )}
                  <div className="flex-1 min-w-0 text-left">
                    <h4
                      className="font-black text-white uppercase tracking-wide leading-tight whitespace-nowrap overflow-hidden text-ellipsis"
                      style={{
                        fontSize:
                          school.schoolName.length > 45
                            ? '10.5px'
                            : school.schoolName.length > 30
                            ? '12px'
                            : school.schoolName.length > 20
                            ? '13.5px'
                            : '15px',
                        letterSpacing: school.schoolName.length > 35 ? '-0.2px' : '0.1px',
                      }}
                      title={school.schoolName}
                    >
                      {school.schoolName}
                    </h4>
                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <p className="text-[10px] text-emerald-300 font-medium truncate">
                        DISE: {school.diseCode} {school.district ? `• ${school.district}` : ''}
                      </p>
                      <span className="inline-block px-2 py-0.2 rounded text-[8.5px] font-extrabold bg-emerald-500 text-slate-950 uppercase tracking-wider shrink-0 whitespace-nowrap">
                        વિદ્યાર્થી ID Card
                      </span>
                    </div>
                  </div>
                </div>

                {/* Photo & Name */}
                <div className="space-y-2 pt-1 text-center">
                  <div className="w-24 h-24 rounded-2xl mx-auto overflow-hidden border-2 border-emerald-500 bg-slate-100 dark:bg-slate-800 flex items-center justify-center shadow-md">
                    {student.photoUrl ? (
                      <img src={student.photoUrl} alt={student.studentName} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-3xl font-black text-emerald-600 dark:text-emerald-400">{student.studentName.charAt(0)}</span>
                    )}
                  </div>
                  <div>
                    <div className="text-base font-black text-slate-900 dark:text-white tracking-wide">{student.studentName}</div>
                    <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5">
                      ધોરણ: {student.standard} {student.section ? `(${student.section})` : ''} • રોલ નં: {student.rollNumber || '-'}
                    </div>
                  </div>
                </div>

                {/* Details Table */}
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/5 text-left text-[11px] space-y-1.5 text-slate-700 dark:text-slate-300">
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">G.R. નંબર:</span>
                    <strong className="text-amber-600 dark:text-amber-300 font-mono">{student.grNumber || '-'}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">વિદ્યાર્થી DISE કોડ:</span>
                    <strong className="text-blue-600 dark:text-cyan-300 font-mono font-bold">
                      {getStudentDiseCode(student)}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">જન્મ તારીખ (DOB):</span>
                    <strong className="text-slate-900 dark:text-white font-mono">{student.dob || '-'}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">બ્લડ ગ્રુપ:</span>
                    {student.bloodGroup ? (
                      <span className="px-1.5 py-0.2 rounded bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 font-bold border border-rose-300 dark:border-rose-500/30 text-[10px]">
                        {student.bloodGroup}
                      </span>
                    ) : (
                      <strong className="text-slate-900 dark:text-white">-</strong>
                    )}
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">વાલીનો સંપર્ક:</span>
                    <strong className="text-emerald-700 dark:text-emerald-400 font-mono">{student.contactNumber || '-'}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">સરનામું:</span>
                    <strong className="text-slate-800 dark:text-slate-300 truncate max-w-[180px]">
                      {student.address || school.address || school.district || '-'}
                    </strong>
                  </div>
                </div>

                {/* Principal Signature Area */}
                <div className="pt-2 flex justify-between items-end text-[10px] text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-white/5">
                  <div>વિદ્યાર્થી સહી</div>
                  <div className="font-bold text-slate-800 dark:text-white flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                    આચાર્યશ્રી સહી & સિક્કો
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : activeTab === 'profile' ? (
          /* Read-Only Profile View */
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <strong>સુરક્ષા નિયમ:</strong> આ પ્રોફાઇલ ફક્ત વાંચવા માટે છે. વિગતોમાં કોઈપણ ફેરફાર અથવા સુધારા માટે કૃપા કરીને તમારી શાળાના વર્ગશિક્ષક અથવા આચાર્યશ્રીનો સંપર્ક કરવો.
              </div>
            </div>

            <div className="p-6 rounded-3xl bg-white dark:bg-[#121921] border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-xl space-y-6">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white border-b border-slate-200 dark:border-white/10 pb-3">
                વિદ્યાર્થી વ્યક્તિગત વિગતો (Student Personal Details)
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/5">
                  <span className="text-slate-500 dark:text-slate-400 text-[11px] block">પૂરું નામ:</span>
                  <strong className="text-slate-900 dark:text-white text-sm">{student.studentName}</strong>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/5">
                  <span className="text-slate-500 dark:text-slate-400 text-[11px] block">ધોરણ અને વર્ગ:</span>
                  <strong className="text-slate-900 dark:text-white text-sm">ધોરણ {student.standard} {student.section ? `(${student.section})` : ''}</strong>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/5">
                  <span className="text-slate-500 dark:text-slate-400 text-[11px] block">G.R. નંબર:</span>
                  <strong className="text-slate-900 dark:text-white text-sm">{student.grNumber || '-'}</strong>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/5">
                  <span className="text-slate-500 dark:text-slate-400 text-[11px] block">રોલ નંબર:</span>
                  <strong className="text-slate-900 dark:text-white text-sm">{student.rollNumber || '-'}</strong>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/5">
                  <span className="text-slate-500 dark:text-slate-400 text-[11px] block">જન્મ તારીખ (DOB):</span>
                  <strong className="text-slate-900 dark:text-white text-sm">{student.dob || '-'}</strong>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/5">
                  <span className="text-slate-500 dark:text-slate-400 text-[11px] block">જાતિ (Gender):</span>
                  <strong className="text-slate-900 dark:text-white text-sm">{student.gender || '-'}</strong>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/5">
                  <span className="text-slate-500 dark:text-slate-400 text-[11px] block">પિતાનું નામ:</span>
                  <strong className="text-slate-900 dark:text-white text-sm">{student.fatherName || '-'}</strong>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/5">
                  <span className="text-slate-500 dark:text-slate-400 text-[11px] block">માતાનું નામ:</span>
                  <strong className="text-slate-900 dark:text-white text-sm">{student.motherName || '-'}</strong>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/5">
                  <span className="text-slate-500 dark:text-slate-400 text-[11px] block">બ્લડ ગ્રુપ:</span>
                  <strong className="text-slate-900 dark:text-white text-sm">{student.bloodGroup || '-'}</strong>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/5">
                  <span className="text-slate-500 dark:text-slate-400 text-[11px] block">મોબાઇલ / સંપર્ક:</span>
                  <strong className="text-slate-900 dark:text-white text-sm">{student.contactNumber || '-'}</strong>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/5 sm:col-span-2">
                  <span className="text-slate-500 dark:text-slate-400 text-[11px] block">સરનામું:</span>
                  <strong className="text-slate-900 dark:text-white text-sm">{student.address || '-'}</strong>
                </div>
              </div>
            </div>
          </div>
        ) : activeTab === 'samachar' ? (
          <DailyNewsTab
            schoolName={school.schoolName}
            diseCode={school.diseCode}
            district={school.district}
          />
        ) : activeTab === 'prashnotari' ? (
          <DailyPrashnotariTab
            schoolName={school.schoolName}
            diseCode={school.diseCode}
            district={school.district}
          />
        ) : activeTab === 'janva_jevu' ? (
          <DailyJanvaJevuTab
            schoolName={school.schoolName}
            diseCode={school.diseCode}
            district={school.district}
          />
        ) : activeTab === 'abhivyakti' ? (
          <DailyAbhivyaktiTab
            schoolName={school.schoolName}
            diseCode={school.diseCode}
            district={school.district}
          />
        ) : activeTab === 'suvichar' ? (
          <DailySuvicharTab
            schoolName={school.schoolName}
            diseCode={school.diseCode}
            district={school.district}
          />
        ) : activeTab === 'presentation' ? (
          <DailyPresentationTab
            schoolName={school.schoolName}
            diseCode={school.diseCode}
            district={school.district}
          />
        ) : activeTab === 'notice_board' ? (
          <SchoolNoticeBoardTab
            schoolName={school.schoolName}
            diseCode={school.diseCode}
            district={school.district}
            taluka={(school as any).taluka}
            isSchoolView={false}
          />
        ) : activeTab === 'settings' ? (
          <SettingsTab
            onBack={() => setActiveTab('upcoming_exams')}
          />
        ) : (
          /* Exam History View */
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">પરીક્ષા ઇતિહાસ (Exam Attempt History)</h3>
            {historyExams.length === 0 ? (
              <div className="p-12 text-center rounded-3xl bg-white dark:bg-[#121921] border border-slate-200 dark:border-white/10 shadow-sm space-y-2">
                <FileCheck className="w-10 h-10 mx-auto text-slate-400 dark:text-slate-500 opacity-40" />
                <div className="font-bold text-sm text-slate-900 dark:text-white">હજુ કોઈ પરીક્ષા આપેલ નથી</div>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                  તમે જે ઓનલાઇન પરીક્ષાઓ સબમિટ કરશો તેનો સંપૂર્ણ ઇતિહાસ અહીં સાચવવામાં આવશે.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {historyExams.map((ex) => (
                  <div
                    key={ex.id}
                    className="p-4 rounded-2xl bg-white dark:bg-[#121921] border border-slate-200 dark:border-white/10 shadow-sm flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/5">
                          {ex.subject}
                        </span>
                        <h4 className="font-bold text-sm text-slate-900 dark:text-white">{ex.title}</h4>
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        તારીખ: {ex.scheduledDate} • સમયગાળો: {ex.durationMinutes} મિનિટ
                      </div>
                    </div>

                    <div className="text-right flex flex-col items-end gap-1">
                      {ex.attempt?.score !== undefined ? (
                        <div className="font-bold text-emerald-600 dark:text-emerald-400 text-sm">
                          {ex.attempt.score} / {ex.attempt.totalMarks} ({ex.attempt.percentage}%)
                        </div>
                      ) : (
                        <div className="text-xs text-slate-500 dark:text-slate-400">સબમિટ કરેલ</div>
                      )}
                      <span className="text-[10px] text-slate-400 dark:text-slate-500">
                        {ex.attempt?.submittedAt ? new Date(ex.attempt.submittedAt).toLocaleTimeString('gu-IN') : ''}
                      </span>
                      {ex.resultVisibility === 'immediate' && (
                        <button
                          type="button"
                          onClick={() => setActiveExamId(ex.id)}
                          className="mt-1 px-2.5 py-1 rounded-lg bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-500/20 dark:hover:bg-emerald-500/30 text-emerald-800 dark:text-emerald-300 font-bold text-[11px] flex items-center gap-1 transition-all cursor-pointer shadow-2xs"
                        >
                          <span>📋 પ્રશ્નવાર પરિણામ જુઓ</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Student Notification Center Modal */}
      <NotificationCenterModal
        isOpen={isNotifModalOpen}
        onClose={() => setIsNotifModalOpen(false)}
        notifications={notifications}
        schoolId={session.schoolId || session.school?.id}
        title="પરીક્ષા & પરિણામ સૂચનાઓ"
        onNavigateTab={(tab, metadata) => {
          if (tab === 'result' || tab === 'marks') {
            setActiveTab('result');
            const exId = (metadata?.examId || '').toLowerCase();
            if (exId.includes('second') || exId.includes('dwitiya') || exId.includes('prelim')) {
              setSelectedResultExam('second_exam');
            } else if (exId.includes('annual') || exId.includes('varshik') || exId.includes('board')) {
              setSelectedResultExam('annual');
            } else {
              setSelectedResultExam('first_exam');
            }
          } else {
            setActiveTab(tab as StudentTab);
          }
        }}
      />
    </div>
  );
};
