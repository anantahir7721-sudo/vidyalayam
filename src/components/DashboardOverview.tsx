import React from 'react';
import { School, Student, MarkRecord, Staff } from '../types';
import {
  Users,
  Award,
  Building,
  ArrowRight,
  Sparkles,
  BookOpen,
  UserCheck,
  CreditCard,
  FileText,
  FileSpreadsheet,
  Settings,
  BarChart3,
  MessageSquare,
  UserPlus,
  Newspaper,
  Lightbulb,
  HelpCircle,
  Presentation,
  Cake,
  Send,
  ArrowRightLeft,
  ClipboardList,
  SlidersHorizontal,
  Edit3,
} from 'lucide-react';
import { ActiveTabType } from './Navbar';
import { UniversalStudentSearch } from './UniversalStudentSearch';
import { DailyKnowledgeModal } from './DailyKnowledgeModal';
import { updateSchoolProfile } from '../services/firestoreService';
import { getTodayBirthdays, getUpcomingBirthdays } from '../services/birthdayService';

interface DashboardOverviewProps {
  school: School;
  students: Student[];
  marks: MarkRecord[];
  staffList?: Staff[];
  onNavigate: (tab: ActiveTabType) => void;
  onStudentUpdated?: (updated: Student) => void;
  onSchoolUpdated?: (updated: Partial<School>) => void;
}

type CategoryFilter = 'all' | 'students' | 'academic' | 'staff_docs' | 'comms';

interface FeatureTile {
  id: ActiveTabType;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  iconBg: string;
  meta?: string;
}

interface FeatureCategory {
  id: Exclude<CategoryFilter, 'all'>;
  label: string;
  items: FeatureTile[];
}

export const DashboardOverview: React.FC<DashboardOverviewProps> = ({
  school,
  students,
  marks,
  staffList = [],
  onNavigate,
  onStudentUpdated,
  onSchoolUpdated,
}) => {
  const [selectedCategory, setSelectedCategory] = React.useState<CategoryFilter>('all');
  const [showDailySettings, setShowDailySettings] = React.useState(false);
  const [knowledgeModalOpen, setKnowledgeModalOpen] = React.useState(false);
  const [modalInitialTab, setModalInitialTab] = React.useState<
    'news' | 'prashnotari' | 'janva_jevu' | 'abhivyakti' | 'suvichar' | 'presentation'
  >('news');

  const [newsEnabled, setNewsEnabled] = React.useState(school.dailyNewsEnabled !== false);
  const [prashnotariEnabled, setPrashnotariEnabled] = React.useState(school.dailyPrashnotariEnabled !== false);
  const [janvaJevuEnabled, setJanvaJevuEnabled] = React.useState(school.dailyJanvaJevuEnabled !== false);
  const [abhivyaktiEnabled, setAbhivyaktiEnabled] = React.useState(school.dailyAbhivyaktiEnabled !== false);
  const [suvicharEnabled, setSuvicharEnabled] = React.useState(school.dailySuvicharEnabled !== false);
  const [presentationEnabled, setPresentationEnabled] = React.useState(
    school.dailyPresentationEnabled !== false &&
      (() => {
        try {
          return localStorage.getItem('vidyalayam_presentation_enabled') !== 'false';
        } catch {
          return true;
        }
      })()
  );

  React.useEffect(() => {
    setNewsEnabled(school.dailyNewsEnabled !== false);
    setPrashnotariEnabled(school.dailyPrashnotariEnabled !== false);
    setJanvaJevuEnabled(school.dailyJanvaJevuEnabled !== false);
    setAbhivyaktiEnabled(school.dailyAbhivyaktiEnabled !== false);
    setSuvicharEnabled(school.dailySuvicharEnabled !== false);
    setPresentationEnabled(
      school.dailyPresentationEnabled !== false &&
        (() => {
          try {
            return localStorage.getItem('vidyalayam_presentation_enabled') !== 'false';
          } catch {
            return true;
          }
        })()
    );
  }, [
    school.dailyNewsEnabled,
    school.dailyPrashnotariEnabled,
    school.dailyJanvaJevuEnabled,
    school.dailyAbhivyaktiEnabled,
    school.dailySuvicharEnabled,
    school.dailyPresentationEnabled,
  ]);

  const updateDailyToggle = async (
    field:
      | 'dailyNewsEnabled'
      | 'dailyPrashnotariEnabled'
      | 'dailyJanvaJevuEnabled'
      | 'dailyAbhivyaktiEnabled'
      | 'dailySuvicharEnabled'
      | 'dailyPresentationEnabled',
    nextVal: boolean
  ) => {
    const setters: Record<typeof field, React.Dispatch<React.SetStateAction<boolean>>> = {
      dailyNewsEnabled: setNewsEnabled,
      dailyPrashnotariEnabled: setPrashnotariEnabled,
      dailyJanvaJevuEnabled: setJanvaJevuEnabled,
      dailyAbhivyaktiEnabled: setAbhivyaktiEnabled,
      dailySuvicharEnabled: setSuvicharEnabled,
      dailyPresentationEnabled: setPresentationEnabled,
    };

    const nextState = {
      dailyNewsEnabled: newsEnabled,
      dailyPrashnotariEnabled: prashnotariEnabled,
      dailyJanvaJevuEnabled: janvaJevuEnabled,
      dailyAbhivyaktiEnabled: abhivyaktiEnabled,
      dailySuvicharEnabled: suvicharEnabled,
      dailyPresentationEnabled: presentationEnabled,
      [field]: nextVal,
    };

    setters[field](nextVal);
    try {
      localStorage.setItem(`school_toggles_${school.id}`, JSON.stringify({ ...nextState, updatedAt: Date.now() }));
      if (field === 'dailyPresentationEnabled') {
        localStorage.setItem('vidyalayam_presentation_enabled', String(nextVal));
      }
    } catch {}

    try {
      await updateSchoolProfile(school.id, { [field]: nextVal });
      onSchoolUpdated?.({ [field]: nextVal });
    } catch (e) {
      console.error(`Failed to toggle ${field}:`, e);
      setters[field](!nextVal);
    }
  };

  // Core counts (memoized for instant re-renders)
  const stats = React.useMemo(() => {
    let std9 = 0;
    let std10 = 0;
    let std11 = 0;
    let std12 = 0;
    for (const s of students) {
      const std = String(s.standard);
      if (std === '9') std9++;
      else if (std === '10') std10++;
      else if (std === '11') std11++;
      else if (std === '12') std12++;
    }

    let teaching = 0;
    let nonTeaching = 0;
    for (const st of staffList) {
      const isNonTeaching =
        st.category === 'non_teaching' ||
        st.designation?.toLowerCase().includes('peon') ||
        st.designation?.toLowerCase().includes('clerk');
      if (isNonTeaching) nonTeaching++;
      else teaching++;
    }

    let ekam = 0;
    for (const m of marks) {
      if (m.examType.includes('એકમ કસોટી')) ekam++;
    }

    return {
      std9,
      std10,
      std11,
      std12,
      teaching,
      nonTeaching,
      ekam,
      term: marks.length - ekam,
    };
  }, [students, staffList, marks]);

  const todayBirthdays = React.useMemo(
    () => getTodayBirthdays(students, staffList, new Date(), 'gu'),
    [students, staffList]
  );

  const upcomingBirthdays = React.useMemo(
    () => getUpcomingBirthdays(students, staffList, 5, new Date(), 'gu'),
    [students, staffList]
  );

  const categories: FeatureCategory[] = [
    {
      id: 'students',
      label: 'વિદ્યાર્થીઓ',
      items: [
        {
          id: 'students',
          title: 'વિદ્યાર્થી યાદી',
          subtitle: 'નોંધણી, GR અને Excel',
          icon: <Users className="w-5 h-5" />,
          iconBg: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
          meta: `${students.length}`,
        },
        {
          id: 'admissions',
          title: 'નવા પ્રવેશ',
          subtitle: 'ઓનલાઇન પ્રવેશ અરજીઓ',
          icon: <UserPlus className="w-5 h-5" />,
          iconBg: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
          meta: school.admissionSettings?.isOpen ? 'ચાલુ' : undefined,
        },
        {
          id: 'promotion_dropbox',
          title: 'પ્રમોશન & ડ્રોપબોક્સ',
          subtitle: 'ટ્રાન્સફર અને આયાત',
          icon: <ArrowRightLeft className="w-5 h-5" />,
          iconBg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
        },
        {
          id: 'birthdays',
          title: 'જન્મદિવસ',
          subtitle: 'શુભેચ્છા કાર્ડ અને યાદી',
          icon: <Cake className="w-5 h-5" />,
          iconBg: 'bg-pink-500/10 text-pink-600 dark:text-pink-400',
          meta: todayBirthdays.length > 0 ? `આજે ${todayBirthdays.length}` : undefined,
        },
      ],
    },
    {
      id: 'academic',
      label: 'પરીક્ષા & પરિણામ',
      items: [
        {
          id: 'results',
          title: 'પરિણામ',
          subtitle: 'ધો. ૯–૧૨ ગુણપત્રક',
          icon: <Award className="w-5 h-5" />,
          iconBg: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
        },
        {
          id: 'exam_file',
          title: 'પરીક્ષા ફાઇલ',
          subtitle: 'બ્લોક અને નિરીક્ષણ પત્રક',
          icon: <FileSpreadsheet className="w-5 h-5" />,
          iconBg: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
        },
        {
          id: 'online_exams',
          title: 'ઓનલાઇન MCQ',
          subtitle: 'કસોટી અને પરિણામ',
          icon: <FileText className="w-5 h-5" />,
          iconBg: 'bg-teal-500/10 text-teal-600 dark:text-teal-400',
        },
        {
          id: 'exams',
          title: 'પરીક્ષાઓ & ગુણ',
          subtitle: 'એકમ કસોટી અને સત્રાંત',
          icon: <ClipboardList className="w-5 h-5" />,
          iconBg: 'bg-orange-500/10 text-orange-600 dark:text-orange-400',
          meta: `${marks.length}`,
        },
        {
          id: 'subjects',
          title: 'વિષયો',
          subtitle: 'ધો. ૯–૧૨ વિષય ગોઠવણી',
          icon: <BookOpen className="w-5 h-5" />,
          iconBg: 'bg-[#C45A2D]/10 text-[#C45A2D] dark:text-[#f59c73]',
        },
      ],
    },
    {
      id: 'staff_docs',
      label: 'સ્ટાફ & દસ્તાવેજ',
      items: [
        {
          id: 'staff',
          title: 'સ્ટાફ',
          subtitle: 'શિક્ષક અને કર્મચારી યાદી',
          icon: <UserCheck className="w-5 h-5" />,
          iconBg: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
          meta: `${staffList.length}`,
        },
        {
          id: 'idcards',
          title: 'ID Cards',
          subtitle: 'ઓળખપત્ર A4 પ્રિન્ટ',
          icon: <CreditCard className="w-5 h-5" />,
          iconBg: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400',
        },
        {
          id: 'certificates',
          title: 'પ્રમાણપત્ર',
          subtitle: 'બોનાફાઈડ અને ચારિત્ર્ય',
          icon: <FileText className="w-5 h-5" />,
          iconBg: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
        },
        {
          id: 'outward_letters',
          title: 'જાવક પત્ર',
          subtitle: 'લેટરહેડ અને રજિસ્ટર',
          icon: <Send className="w-5 h-5" />,
          iconBg: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
        },
        {
          id: 'reports',
          title: 'અહેવાલો',
          subtitle: 'Excel નિકાસ',
          icon: <BarChart3 className="w-5 h-5" />,
          iconBg: 'bg-teal-500/10 text-teal-600 dark:text-teal-400',
        },
      ],
    },
    {
      id: 'comms',
      label: 'સંચાર & ખાતું',
      items: [
        {
          id: 'parent_messaging',
          title: 'વાલી સંચાર',
          subtitle: 'WhatsApp અને SMS',
          icon: <MessageSquare className="w-5 h-5" />,
          iconBg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
        },
        {
          id: 'profile',
          title: 'શાળા પ્રોફાઇલ',
          subtitle: 'DISE, લોગો અને સહી',
          icon: <Building className="w-5 h-5" />,
          iconBg: 'bg-[#C45A2D]/10 text-[#C45A2D] dark:text-[#f59c73]',
        },
        {
          id: 'settings',
          title: 'સેટિંગ્સ',
          subtitle: 'થીમ અને અપડેટ્સ',
          icon: <Settings className="w-5 h-5" />,
          iconBg: 'bg-slate-500/10 text-slate-600 dark:text-slate-300',
        },
      ],
    },
  ];

  const filterTabs: { id: CategoryFilter; label: string }[] = [
    { id: 'all', label: 'બધું' },
    { id: 'students', label: 'વિદ્યાર્થીઓ' },
    { id: 'academic', label: 'પરીક્ષા & પરિણામ' },
    { id: 'staff_docs', label: 'સ્ટાફ & દસ્તાવેજ' },
    { id: 'comms', label: 'સંચાર & ખાતું' },
  ];

  const visibleCategories =
    selectedCategory === 'all'
      ? categories
      : categories.filter((c) => c.id === selectedCategory);

  const dailyActions = [
    {
      tab: 'news' as const,
      field: 'dailyNewsEnabled' as const,
      label: 'સમાચાર',
      enabled: newsEnabled,
      icon: <Newspaper className="w-4 h-4" />,
      color: 'text-[#C45A2D] dark:text-[#f59c73]',
    },
    {
      tab: 'prashnotari' as const,
      field: 'dailyPrashnotariEnabled' as const,
      label: 'પ્રશ્નોત્તરી',
      enabled: prashnotariEnabled,
      icon: <HelpCircle className="w-4 h-4" />,
      color: 'text-sky-600 dark:text-sky-400',
    },
    {
      tab: 'janva_jevu' as const,
      field: 'dailyJanvaJevuEnabled' as const,
      label: 'જાણવા જેવું',
      enabled: janvaJevuEnabled,
      icon: <Lightbulb className="w-4 h-4" />,
      color: 'text-amber-600 dark:text-amber-400',
    },
    {
      tab: 'abhivyakti' as const,
      field: 'dailyAbhivyaktiEnabled' as const,
      label: 'અભિવ્યક્તિ',
      enabled: abhivyaktiEnabled,
      icon: <Sparkles className="w-4 h-4" />,
      color: 'text-purple-600 dark:text-purple-400',
    },
    {
      tab: 'suvichar' as const,
      field: 'dailySuvicharEnabled' as const,
      label: 'સુવિચાર',
      enabled: suvicharEnabled,
      icon: <Sparkles className="w-4 h-4" />,
      color: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      tab: 'presentation' as const,
      field: 'dailyPresentationEnabled' as const,
      label: 'પ્રેઝન્ટેશન',
      enabled: presentationEnabled,
      icon: <Presentation className="w-4 h-4" />,
      color: 'text-teal-600 dark:text-teal-400',
    },
  ];

  const metaParts: string[] = [];
  if (school.diseCode) metaParts.push(`DISE: ${school.diseCode}`);
  if (school.district) metaParts.push(school.district);
  metaParts.push(school.academicYear || '2026-27');
  if (school.principalName) metaParts.push(school.principalName);

  return (
    <div className="space-y-6">
      {/* 1. School Header + Universal Search */}
      <section className="bg-white dark:bg-[#121921] rounded-2xl border border-slate-200 dark:border-white/10 p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-2xl font-bold text-slate-900 dark:text-[#e4ded6] tracking-tight truncate">
              {school.schoolName}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-[#a99f91] mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
              {metaParts.map((part, idx) => (
                <React.Fragment key={idx}>
                  {idx > 0 && <span aria-hidden="true">·</span>}
                  <span>{part}</span>
                </React.Fragment>
              ))}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 hover:bg-slate-100 dark:bg-white/5 dark:hover:bg-white/10 text-xs font-semibold text-slate-700 dark:text-[#e4ded6] transition-colors cursor-pointer shrink-0 self-start sm:self-center"
          >
            <Edit3 className="w-3.5 h-3.5 text-[#C45A2D] dark:text-[#f59c73]" />
            <span>પ્રોફાઇલ</span>
          </button>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-white/10">
          <UniversalStudentSearch
            students={students}
            school={school}
            onNavigate={onNavigate}
            onStudentUpdated={onStudentUpdated}
          />
        </div>
      </section>

      {/* 2. Quick Stats Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => onNavigate('students')}
          className="text-left bg-white dark:bg-[#121921] rounded-2xl border border-slate-200 dark:border-white/10 p-4 hover:border-[#C45A2D]/40 transition-colors cursor-pointer"
        >
          <div className="text-xs font-medium text-slate-500 dark:text-[#a99f91]">વિદ્યાર્થીઓ</div>
          <div className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {students.length}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-[#a99f91] mt-1.5 tabular-nums truncate">
            ૯:{stats.std9} · ૧૦:{stats.std10} · ૧૧:{stats.std11} · ૧૨:{stats.std12}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('staff')}
          className="text-left bg-white dark:bg-[#121921] rounded-2xl border border-slate-200 dark:border-white/10 p-4 hover:border-[#C45A2D]/40 transition-colors cursor-pointer"
        >
          <div className="text-xs font-medium text-slate-500 dark:text-[#a99f91]">સ્ટાફ</div>
          <div className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {staffList.length}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-[#a99f91] mt-1.5 tabular-nums truncate">
            શૈક્ષણિક:{stats.teaching} · અન્ય:{stats.nonTeaching}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('results')}
          className="text-left bg-white dark:bg-[#121921] rounded-2xl border border-slate-200 dark:border-white/10 p-4 hover:border-[#C45A2D]/40 transition-colors cursor-pointer"
        >
          <div className="text-xs font-medium text-slate-500 dark:text-[#a99f91]">ગુણ રેકોર્ડ્સ</div>
          <div className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {marks.length}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-[#a99f91] mt-1.5 tabular-nums truncate">
            એકમ:{stats.ekam} · સત્રાંત:{stats.term}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('birthdays')}
          className="text-left bg-white dark:bg-[#121921] rounded-2xl border border-slate-200 dark:border-white/10 p-4 hover:border-pink-400/50 transition-colors cursor-pointer"
        >
          <div className="text-xs font-medium text-slate-500 dark:text-[#a99f91]">જન્મદિવસ</div>
          <div className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {todayBirthdays.length}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-[#a99f91] mt-1.5 truncate">
            {todayBirthdays.length > 0 ? 'આજે શુભેચ્છા મોકલો' : upcomingBirthdays.length > 0 ? `આગામી ${upcomingBirthdays.length}` : 'શુભેચ્છા કાર્ડ'}
          </div>
        </button>
      </section>

      {/* 3. Compact Birthday Strip (only if relevant) */}
      {(todayBirthdays.length > 0 || upcomingBirthdays.length > 0) && (
        <section className="rounded-2xl border border-pink-200 dark:border-pink-500/25 bg-pink-50/70 dark:bg-pink-950/20 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 text-xs sm:text-sm text-slate-800 dark:text-slate-200">
            <Cake className="w-4 h-4 text-pink-600 dark:text-pink-400 shrink-0" />
            <span className="truncate">
              {todayBirthdays.length > 0 ? (
                <>
                  <strong>આજે જન્મદિવસ:</strong>{' '}
                  {todayBirthdays.map((p) => p.name).slice(0, 3).join(', ')}
                  {todayBirthdays.length > 3 ? ` +${todayBirthdays.length - 3}` : ''}
                </>
              ) : (
                <>
                  <strong>આગામી જન્મદિવસ:</strong>{' '}
                  {upcomingBirthdays.slice(0, 3).map((p) => `${p.name} (${p.relativeLabel})`).join(', ')}
                </>
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('birthdays')}
            className="text-xs font-semibold text-pink-700 dark:text-pink-300 hover:underline whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1"
          >
            <span>કાર્ડ જુઓ</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </section>
      )}

      {/* 4. Categorized Features */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-[#e4ded6]">
            સુવિધાઓ
          </h2>

          {/* Segmented Category Filter */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-white/5 overflow-x-auto no-scrollbar">
            {filterTabs.map((tab) => {
              const active = selectedCategory === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedCategory(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-[#9d512d] text-slate-900 dark:text-white shadow-xs font-semibold'
                      : 'text-slate-600 dark:text-[#a99f91] hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-6">
          {visibleCategories.map((category) => (
            <div key={category.id} className="space-y-2.5">
              {selectedCategory === 'all' && (
                <h3 className="text-xs font-semibold text-slate-500 dark:text-[#a99f91] px-0.5">
                  {category.label}
                </h3>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {category.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate(item.id)}
                    className="group text-left bg-white dark:bg-[#121921] rounded-2xl border border-slate-200 dark:border-white/10 p-4 hover:border-[#C45A2D]/50 dark:hover:border-[#f59c73]/40 transition-colors cursor-pointer flex items-center gap-3.5"
                  >
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item.iconBg}`}>
                      {item.icon}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900 dark:text-[#e4ded6] truncate">
                          {item.title}
                        </span>
                        {item.meta && (
                          <span className="text-[11px] font-medium text-slate-500 dark:text-[#a99f91] tabular-nums shrink-0">
                            {item.meta}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-[#a99f91] truncate mt-0.5">
                        {item.subtitle}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Compact Daily Assembly Section */}
      <section className="bg-white dark:bg-[#121921] rounded-2xl border border-slate-200 dark:border-white/10 p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-[#e4ded6]">
            દૈનિક પ્રવૃત્તિઓ
          </h2>
          <button
            type="button"
            onClick={() => setShowDailySettings((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-[#a99f91] hover:bg-slate-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{showDailySettings ? 'બંધ કરો' : 'ચાલુ/બંધ'}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {dailyActions.map((act) => (
            <div key={act.tab} className="flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setModalInitialTab(act.tab);
                  setKnowledgeModalOpen(true);
                }}
                className={`w-full px-3 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  act.enabled
                    ? 'border-slate-200 dark:border-white/10 bg-slate-50 hover:bg-slate-100 dark:bg-white/5 dark:hover:bg-white/10 text-slate-800 dark:text-[#e4ded6]'
                    : 'border-dashed border-slate-200 dark:border-white/10 bg-transparent text-slate-400 dark:text-slate-500'
                }`}
              >
                <span className={act.enabled ? act.color : 'opacity-50'}>{act.icon}</span>
                <span className="truncate">{act.label}</span>
              </button>

              {showDailySettings && (
                <button
                  type="button"
                  onClick={() => updateDailyToggle(act.field, !act.enabled)}
                  className={`py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                    act.enabled
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                      : 'bg-slate-100 text-slate-500 dark:bg-white/5 dark:text-slate-400'
                  }`}
                >
                  {act.enabled ? 'ચાલુ' : 'બંધ'}
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      <DailyKnowledgeModal
        school={{ ...school, dailyPresentationEnabled: presentationEnabled }}
        isOpen={knowledgeModalOpen}
        onClose={() => setKnowledgeModalOpen(false)}
        initialTab={modalInitialTab}
        onSchoolUpdated={onSchoolUpdated}
      />
    </div>
  );
};
