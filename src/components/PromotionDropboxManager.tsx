import React, { useEffect, useMemo, useState } from 'react';
import {
  AcademicArchiveStudentRecord,
  DropboxReasonType,
  DropboxStudentRecord,
  MarkRecord,
  PlatformPromotionSettings,
  PromotionActionType,
  School,
  Student,
  StudentPromotionDecision,
} from '../types';
import {
  DEFAULT_CURRENT_ACADEMIC_YEAR,
  DEFAULT_NEXT_ACADEMIC_YEAR,
  executeSchoolPromotion,
  formatStandardLabel,
  getArchivedStudentsByYear,
  getDefaultPromotionSettings,
  getNextStandard,
  importStudentFromDropbox,
  normalizeAcademicYear,
  PromotionExecutionSummary,
  recallStudentFromDropbox,
  saveBulkPromotionDecisions,
  saveSinglePromotionDecision,
  searchGlobalDropbox,
  sendStudentToDropbox,
  subscribeToPromotionDraft,
  subscribeToPromotionSettings,
  subscribeToSchoolDropboxOutbox,
  tagCurrentSchoolDataAs2026_27,
} from '../services/promotionDropboxService';
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  CheckCircle2,
  Download,
  GraduationCap,
  History,
  Inbox,
  Loader2,
  Lock,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Unlock,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';

export type PromotionDropboxSubTab = 'promotion' | 'transfer_dropout' | 'import_dropbox' | 'archive';

interface PromotionDropboxManagerProps {
  school: School;
  students: Student[];
  marks: MarkRecord[];
  onRefresh: () => void;
  onBack?: () => void;
  initialSubTab?: PromotionDropboxSubTab;
}

export const PromotionDropboxManager: React.FC<PromotionDropboxManagerProps> = ({
  school,
  students,
  marks,
  onRefresh,
  onBack,
  initialSubTab = 'promotion',
}) => {
  const [subTab, setSubTab] = useState<PromotionDropboxSubTab>(initialSubTab);

  // Global promotion settings controlled by Admin
  const [promoSettings, setPromoSettings] = useState<PlatformPromotionSettings>(
    getDefaultPromotionSettings()
  );

  // Persistent promotion draft decisions per student
  const [decisions, setDecisions] = useState<Record<string, StudentPromotionDecision>>({});
  const [savingStudentId, setSavingStudentId] = useState<string | null>(null);
  const [executingPromotion, setExecutingPromotion] = useState(false);
  const [confirmPromoteModalOpen, setConfirmPromoteModalOpen] = useState(false);
  const [promotionResultSummary, setPromotionResultSummary] = useState<PromotionExecutionSummary | null>(null);

  // Filters for Promotion Tab
  const [promoStdFilter, setPromoStdFilter] = useState<string>('ALL');
  const [promoSearch, setPromoSearch] = useState('');
  const [showUnmarkedOnly, setShowUnmarkedOnly] = useState(false);

  // Transfer / Dropout Tab State
  const [tdSearch, setTdSearch] = useState('');
  const [tdStdFilter, setTdStdFilter] = useState<string>('ALL');
  const [tdModalState, setTdModalState] = useState<{
    student: Student;
    reason: DropboxReasonType;
  } | null>(null);
  const [tdNote, setTdNote] = useState('');
  const [tdLcNumber, setTdLcNumber] = useState('');
  const [tdSubmitting, setTdSubmitting] = useState(false);
  const [outboxRecords, setOutboxRecords] = useState<DropboxStudentRecord[]>([]);
  const [recallingId, setRecallingId] = useState<string | null>(null);

  // Import from Global Dropbox Tab State
  const [dropboxQuery, setDropboxQuery] = useState('');
  const [dropboxResults, setDropboxResults] = useState<DropboxStudentRecord[]>([]);
  const [loadingDropbox, setLoadingDropbox] = useState(false);
  const [importModalRecord, setImportModalRecord] = useState<DropboxStudentRecord | null>(null);
  const [importStd, setImportStd] = useState('9');
  const [importSection, setImportSection] = useState('');
  const [importGrNo, setImportGrNo] = useState('');
  const [importRollNo, setImportRollNo] = useState('');
  const [importDoa, setImportDoa] = useState(() => new Date().toISOString().split('T')[0]);
  const [importingStudent, setImportingStudent] = useState(false);

  // Archive & 2026-27 Tagging State
  const [archiveYear, setArchiveYear] = useState<string>(DEFAULT_CURRENT_ACADEMIC_YEAR);
  const [archivedStudents, setArchivedStudents] = useState<AcademicArchiveStudentRecord[]>([]);
  const [loadingArchive, setLoadingArchive] = useState(false);
  const [archiveSearch, setArchiveSearch] = useState('');
  const [taggingYear, setTaggingYear] = useState(false);

  // Feedback banner
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const currentAcademicYear = normalizeAcademicYear(
    promoSettings.currentAcademicYear || school.academicYear || DEFAULT_CURRENT_ACADEMIC_YEAR
  );
  const targetAcademicYear = normalizeAcademicYear(
    promoSettings.targetAcademicYear || DEFAULT_NEXT_ACADEMIC_YEAR
  );

  // Subscribe to global Admin Promotion Settings
  useEffect(() => {
    const unsub = subscribeToPromotionSettings((settings) => {
      setPromoSettings(settings);
    });
    return () => unsub();
  }, []);

  // Subscribe to persistent Promotion Draft
  useEffect(() => {
    const unsub = subscribeToPromotionDraft(school.id, currentAcademicYear, (loaded) => {
      setDecisions(loaded);
    });
    return () => unsub();
  }, [school.id, currentAcademicYear]);

  // Subscribe to School's Dropbox Outbox (students sent from this school)
  useEffect(() => {
    const unsub = subscribeToSchoolDropboxOutbox(school.id, (records) => {
      setOutboxRecords(records);
    });
    return () => unsub();
  }, [school.id]);

  // Load Dropbox list whenever user opens Import tab
  const handleLoadDropbox = async (searchText = dropboxQuery) => {
    setLoadingDropbox(true);
    try {
      const list = await searchGlobalDropbox(searchText);
      setDropboxResults(list);
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || 'ડ્રોપબોક્સ ડેટા લોડ કરવામાં સમસ્યા આવી.',
      });
    } finally {
      setLoadingDropbox(false);
    }
  };

  useEffect(() => {
    if (subTab === 'import_dropbox') {
      handleLoadDropbox('');
    }
  }, [subTab]);

  // Load Archive records when Archive tab is selected
  const handleLoadArchive = async (year = archiveYear) => {
    setLoadingArchive(true);
    try {
      const list = await getArchivedStudentsByYear(school.id, year);
      setArchivedStudents(list);
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || 'આર્કાઇવ ડેટા લોડ કરવામાં ભૂલ આવી.',
      });
    } finally {
      setLoadingArchive(false);
    }
  };

  useEffect(() => {
    if (subTab === 'archive') {
      handleLoadArchive(archiveYear);
    }
  }, [subTab, archiveYear, school.id]);

  // Sort students nicely by standard then roll number/name
  const sortedStudents = useMemo(() => {
    return [...students].sort((a, b) => {
      const stdA = parseInt(String(a.standard || '99').replace(/\D/g, ''), 10) || 99;
      const stdB = parseInt(String(b.standard || '99').replace(/\D/g, ''), 10) || 99;
      if (stdA !== stdB) return stdA - stdB;
      const rollA = parseInt(String(a.rollNumber || '9999').replace(/\D/g, ''), 10) || 9999;
      const rollB = parseInt(String(b.rollNumber || '9999').replace(/\D/g, ''), 10) || 9999;
      if (rollA !== rollB) return rollA - rollB;
      return (a.studentName || '').localeCompare(b.studentName || '');
    });
  }, [students]);

  // Promotion Stats across ALL active students of the school
  const promoStats = useMemo(() => {
    let promoteCount = 0;
    let failCount = 0;
    let dropboxCount = 0;
    let markedCount = 0;

    for (const s of students) {
      const act = decisions[s.id]?.action;
      if (act === 'promote') {
        promoteCount++;
        markedCount++;
      } else if (act === 'fail') {
        failCount++;
        markedCount++;
      } else if (act === 'dropbox') {
        dropboxCount++;
        markedCount++;
      }
    }

    const total = students.length;
    const unmarkedCount = Math.max(0, total - markedCount);
    const percent = total > 0 ? Math.round((markedCount / total) * 100) : 0;

    return {
      total,
      markedCount,
      unmarkedCount,
      promoteCount,
      failCount,
      dropboxCount,
      percent,
    };
  }, [students, decisions]);

  // Per-standard breakdown for quick pills
  const stdBreakdown = useMemo(() => {
    const map: Record<string, { total: number; marked: number }> = {
      '9': { total: 0, marked: 0 },
      '10': { total: 0, marked: 0 },
      '11': { total: 0, marked: 0 },
      '12': { total: 0, marked: 0 },
    };
    for (const s of students) {
      const std = String(s.standard || '').replace(/^class\s*/i, '').trim();
      if (!map[std]) map[std] = { total: 0, marked: 0 };
      map[std].total++;
      if (decisions[s.id]?.action) map[std].marked++;
    }
    return map;
  }, [students, decisions]);

  // Filtered students for Promotion list
  const filteredPromoStudents = useMemo(() => {
    const q = promoSearch.trim().toLowerCase();
    return sortedStudents.filter((s) => {
      const std = String(s.standard || '').replace(/^class\s*/i, '').trim();
      if (promoStdFilter !== 'ALL' && std !== promoStdFilter) return false;
      if (showUnmarkedOnly && decisions[s.id]?.action) return false;
      if (q) {
        const match =
          (s.studentName || '').toLowerCase().includes(q) ||
          (s.grNumber || '').toLowerCase().includes(q) ||
          (s.rollNumber || '').toLowerCase().includes(q) ||
          (s.fatherName || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [sortedStudents, promoStdFilter, showUnmarkedOnly, promoSearch, decisions]);

  // Filtered students for Transfer / Dropout tab
  const filteredTdStudents = useMemo(() => {
    const q = tdSearch.trim().toLowerCase();
    return sortedStudents.filter((s) => {
      const std = String(s.standard || '').replace(/^class\s*/i, '').trim();
      if (tdStdFilter !== 'ALL' && std !== tdStdFilter) return false;
      if (q) {
        const match =
          (s.studentName || '').toLowerCase().includes(q) ||
          (s.grNumber || '').toLowerCase().includes(q) ||
          (s.rollNumber || '').toLowerCase().includes(q) ||
          (s.studentStateCode || '').toLowerCase().includes(q) ||
          (s.diseCode || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [sortedStudents, tdStdFilter, tdSearch]);

  // Filtered Dropbox search results (client-side instant filtering too)
  const visibleDropboxResults = useMemo(() => {
    const q = dropboxQuery.trim().toLowerCase();
    if (!q) return dropboxResults;
    return dropboxResults.filter((rec) => {
      const haystack = [
        rec.studentName,
        rec.grNumber,
        rec.diseCode,
        rec.studentStateCode,
        rec.aadhaarNo,
        rec.fatherName,
        rec.motherName,
        rec.dob,
        rec.contactNumber,
        rec.sourceSchoolName,
        rec.sourceSchoolDise,
        rec.lcNumber,
        rec.standard,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [dropboxResults, dropboxQuery]);

  // Mark a single student immediately & persist to localStorage + Firestore
  const handleMarkStudent = async (student: Student, action: PromotionActionType) => {
    const currentStd = String(student.standard || '').replace(/^class\s*/i, '').trim();
    const toStd =
      action === 'promote'
        ? getNextStandard(currentStd)
        : action === 'fail'
        ? currentStd
        : 'dropbox';

    const newDecision: StudentPromotionDecision = {
      studentId: student.id,
      action,
      fromStandard: currentStd,
      toStandard: toStd,
      updatedAt: new Date().toISOString(),
    };

    const updatedMap = {
      ...decisions,
      [student.id]: newDecision,
    };
    // Optimistic UI update immediately
    setDecisions(updatedMap);
    setSavingStudentId(student.id);

    try {
      await saveSinglePromotionDecision(school.id, currentAcademicYear, newDecision, decisions);
    } catch (err: any) {
      console.warn('Draft save warning:', err);
    } finally {
      setSavingStudentId((prev) => (prev === student.id ? null : prev));
    }
  };

  // Helper: Mark remaining unmarked in current filter as Promote
  const handleMarkFilteredUnmarkedAsPromote = async () => {
    const unmarkedInView = filteredPromoStudents.filter((s) => !decisions[s.id]?.action);
    if (unmarkedInView.length === 0) return;

    const batchMap: Record<string, StudentPromotionDecision> = {};
    const now = new Date().toISOString();
    for (const s of unmarkedInView) {
      const currentStd = String(s.standard || '').replace(/^class\s*/i, '').trim();
      batchMap[s.id] = {
        studentId: s.id,
        action: 'promote',
        fromStandard: currentStd,
        toStandard: getNextStandard(currentStd),
        updatedAt: now,
      };
    }

    const merged = { ...decisions, ...batchMap };
    setDecisions(merged);
    try {
      await saveBulkPromotionDecisions(school.id, currentAcademicYear, batchMap, decisions);
      setFeedback({
        type: 'success',
        message: `${unmarkedInView.length} બાકી રહેલા વિદ્યાર્થીઓને Promote માર્ક કરવામાં આવ્યા છે. જરૂર જણાય તો Fail અથવા Dropbox બદલી શકો છો.`,
      });
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || 'માર્કિંગ સેવ કરવામાં ભૂલ આવી.',
      });
    }
  };

  // Final Bulk Promotion Submission
  const handleSubmitPromotions = async () => {
    if (promoStats.unmarkedCount > 0) return;
    setExecutingPromotion(true);
    setFeedback(null);
    try {
      const summary = await executeSchoolPromotion(
        school,
        students,
        marks,
        decisions,
        currentAcademicYear,
        targetAcademicYear
      );
      setConfirmPromoteModalOpen(false);
      setPromotionResultSummary(summary);
      setDecisions({});
      onRefresh();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || 'પ્રમોશન સબમિટ કરવામાં નિષ્ફળતા આવી.',
      });
    } finally {
      setExecutingPromotion(false);
    }
  };

  // Send single student to Dropbox (Transfer / Dropout)
  const handleConfirmTransferOrDropout = async () => {
    if (!tdModalState) return;
    setTdSubmitting(true);
    setFeedback(null);
    try {
      await sendStudentToDropbox(school, tdModalState.student, tdModalState.reason, {
        reasonNote: tdNote.trim() || undefined,
        lcNumber: tdLcNumber.trim() || undefined,
        academicYear: currentAcademicYear,
      });
      setFeedback({
        type: 'success',
        message:
          tdModalState.reason === 'transfer'
            ? `✅ ${tdModalState.student.studentName} ને સફળતાપૂર્વક ટ્રાન્સફર કરી ગ્લોબલ ડ્રોપબોક્સમાં મૂકવામાં આવ્યા છે.`
            : `✅ ${tdModalState.student.studentName} ને ડ્રોપઆઉટ તરીકે ડ્રોપબોક્સમાં મૂકવામાં આવ્યા છે.`,
      });
      setTdModalState(null);
      setTdNote('');
      setTdLcNumber('');
      onRefresh();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || 'ડ્રોપબોક્સમાં મૂકવામાં ભૂલ આવી.',
      });
    } finally {
      setTdSubmitting(false);
    }
  };

  // Recall a student from Dropbox back to school
  const handleRecallFromDropbox = async (rec: DropboxStudentRecord) => {
    setRecallingId(rec.id);
    try {
      await recallStudentFromDropbox(school, rec);
      setFeedback({
        type: 'success',
        message: `✅ ${rec.studentName} ને ડ્રોપબોક્સમાંથી પાછા શાળાના સક્રિય લિસ્ટમાં લાવવામાં આવ્યા છે.`,
      });
      onRefresh();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || 'વિદ્યાર્થીને પાછા લાવવામાં ભૂલ આવી.',
      });
    } finally {
      setRecallingId(null);
    }
  };

  // Open Import Modal for a student in Global Dropbox
  const openImportModal = (rec: DropboxStudentRecord) => {
    setImportModalRecord(rec);
    const prevStdClean = String(rec.standard || '9').replace(/\D/g, '');
    setImportStd(prevStdClean === '9' || prevStdClean === '10' || prevStdClean === '11' || prevStdClean === '12' ? prevStdClean : '9');
    setImportSection('');
    setImportGrNo('');
    setImportRollNo('');
    setImportDoa(new Date().toISOString().split('T')[0]);
  };

  const handleConfirmImportFromDropbox = async () => {
    if (!importModalRecord) return;
    setImportingStudent(true);
    setFeedback(null);
    try {
      await importStudentFromDropbox(school, importModalRecord, {
        standard: importStd,
        section: importSection,
        grNumber: importGrNo,
        rollNumber: importRollNo,
        doa: importDoa,
        academicYear: normalizeAcademicYear(school.academicYear || currentAcademicYear),
      });
      setFeedback({
        type: 'success',
        message: `🎉 ${importModalRecord.studentName} સફળતાપૂર્વક તમારી શાળાના ધોરણ ${importStd} માં આયાત (Import) થઈ ગયા છે!`,
      });
      setDropboxResults((prev) => prev.filter((r) => r.id !== importModalRecord.id));
      setImportModalRecord(null);
      onRefresh();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || 'વિદ્યાર્થી આયાત કરવામાં ભૂલ આવી.',
      });
    } finally {
      setImportingStudent(false);
    }
  };

  // Tag all current school students & marks under 2026-27
  const handleTagCurrentDataAs2026_27 = async () => {
    setTaggingYear(true);
    setFeedback(null);
    try {
      const res = await tagCurrentSchoolDataAs2026_27(
        school.id,
        students,
        marks,
        DEFAULT_CURRENT_ACADEMIC_YEAR
      );
      setFeedback({
        type: 'success',
        message: `✅ 2026-27 રેકોર્ડ સુરક્ષિત! ${res.archivedSnapshots} વિદ્યાર્થીઓના 2026-27 સ્નેપશોટ આર્કાઇવ થયા (${res.studentsTagged} વિદ્યાર્થી અને ${res.marksTagged} ગુણ અપડેટ થયા).`,
      });
      await handleLoadArchive(DEFAULT_CURRENT_ACADEMIC_YEAR);
      onRefresh();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || '2026-27 ડેટા સેટ કરવામાં ભૂલ આવી.',
      });
    } finally {
      setTaggingYear(false);
    }
  };

  const filteredArchivedStudents = useMemo(() => {
    const q = archiveSearch.trim().toLowerCase();
    if (!q) return archivedStudents;
    return archivedStudents.filter(
      (a) =>
        (a.studentName || '').toLowerCase().includes(q) ||
        (a.grNumber || '').toLowerCase().includes(q) ||
        (a.standard || '').toLowerCase().includes(q)
    );
  }, [archivedStudents, archiveSearch]);

  return (
    <div className="space-y-5 pb-20 sm:pb-8">
      {/* Header Card */}
      <div className="glass-card border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-6 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="p-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-[#C45A2D] dark:text-[#f59c73] border border-slate-200 dark:border-white/10 transition-all cursor-pointer shadow-xs active:scale-95 shrink-0 mt-0.5"
                title="પાછળ જાઓ"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FBE9DF] text-[#C45A2D] border border-[#C45A2D]/30 dark:bg-[#9d512d]/25 dark:text-[#f59c73] dark:border-[#9d512d]/40">
                  શૈક્ષણિક વર્ષ: {currentAcademicYear} → {targetAcademicYear}
                </span>
                {promoSettings.isPromotionEnabled ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/30">
                    <Unlock className="w-3 h-3" />
                    પ્રમોશન ચાલુ છે
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/30">
                    <Lock className="w-3 h-3" />
                    પ્રમોશન બંધ (Admin)
                  </span>
                )}
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-100 text-sky-800 border border-sky-300 dark:bg-sky-500/20 dark:text-sky-300 dark:border-sky-500/30">
                  <ArrowRightLeft className="w-3 h-3" />
                  ટ્રાન્સફર & ડ્રોપબોક્સ હંમેશા ચાલુ
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
                <GraduationCap className="w-6 h-6 text-[#C45A2D] dark:text-[#f59c73] shrink-0" />
                <span>પ્રમોશન, ટ્રાન્સફર અને ડ્રોપબોક્સ</span>
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                વિદ્યાર્થીઓને આગલા ધોરણમાં પ્રમોટ કરો, શાળા બદલતા વિદ્યાર્થીઓને ટ્રાન્સફર કરો અથવા અન્ય શાળાના ડ્રોપબોક્સમાંથી આયાત કરો.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-bold shadow-xs cursor-pointer self-start lg:self-center"
          >
            <RefreshCw className="w-4 h-4 text-[#C45A2D] dark:text-[#f59c73]" />
            <span>ડેટા રિફ્રેશ</span>
          </button>
        </div>

        {/* 4 Simple Sub-Tabs */}
        <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => setSubTab('promotion')}
            className={`px-3.5 py-3 rounded-2xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 border transition-all cursor-pointer ${
              subTab === 'promotion'
                ? 'bg-[#C45A2D] text-white border-[#C45A2D] shadow-md'
                : 'bg-white dark:bg-slate-900/70 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-white/10 hover:border-[#C45A2D]/50'
            }`}
          >
            {promoSettings.isPromotionEnabled ? (
              <GraduationCap className="w-4 h-4 shrink-0" />
            ) : (
              <Lock className="w-4 h-4 shrink-0 opacity-80" />
            )}
            <span>૧. પ્રમોશન ({students.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('transfer_dropout')}
            className={`px-3.5 py-3 rounded-2xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 border transition-all cursor-pointer ${
              subTab === 'transfer_dropout'
                ? 'bg-rose-600 text-white border-rose-600 shadow-md'
                : 'bg-white dark:bg-slate-900/70 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-white/10 hover:border-rose-400'
            }`}
          >
            <Send className="w-4 h-4 shrink-0" />
            <span>૨. ટ્રાન્સફર / ડ્રોપબોક્સ</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('import_dropbox')}
            className={`px-3.5 py-3 rounded-2xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 border transition-all cursor-pointer ${
              subTab === 'import_dropbox'
                ? 'bg-emerald-600 text-white border-emerald-600 shadow-md'
                : 'bg-white dark:bg-slate-900/70 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-white/10 hover:border-emerald-400'
            }`}
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>૩. ડ્રોપબોક્સમાંથી આયાત</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('archive')}
            className={`px-3.5 py-3 rounded-2xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 border transition-all cursor-pointer ${
              subTab === 'archive'
                ? 'bg-indigo-600 text-white border-indigo-600 shadow-md'
                : 'bg-white dark:bg-slate-900/70 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-white/10 hover:border-indigo-400'
            }`}
          >
            <Archive className="w-4 h-4 shrink-0" />
            <span>૪. 2026-27 રેકોર્ડ</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-3.5 rounded-2xl text-xs sm:text-sm font-semibold flex items-center justify-between gap-3 border shadow-sm ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-900 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-700'
              : 'bg-rose-50 text-rose-900 border-rose-300 dark:bg-rose-950/70 dark:text-rose-200 dark:border-rose-700'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Promotion Completed Celebration Banner */}
      {promotionResultSummary && (
        <div className="rounded-3xl border-2 border-emerald-400 dark:border-emerald-600 bg-gradient-to-r from-emerald-50 via-teal-50 to-sky-50 dark:from-emerald-950/60 dark:via-teal-950/50 dark:to-slate-900 p-5 sm:p-6 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-600 text-white text-xs font-extrabold">
                <Sparkles className="w-3.5 h-3.5" />
                પ્રમોશન સફળતાપૂર્વક પૂર્ણ થયું!
              </div>
              <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
                {promotionResultSummary.archivedYear} નો તમામ ડેટા આર્કાઇવ થઈ ગયો છે અને વિદ્યાર્થીઓ {promotionResultSummary.targetYear} માં પ્રમોટ થઈ ગયા છે.
              </h2>
              <div className="flex flex-wrap gap-2 text-xs font-bold pt-1">
                <span className="px-3 py-1 rounded-xl bg-emerald-100 text-emerald-900 dark:bg-emerald-900/50 dark:text-emerald-200">
                  ✅ આગલા ધોરણમાં પ્રમોટ: {promotionResultSummary.promotedCount}
                </span>
                {promotionResultSummary.passedOutCount > 0 && (
                  <span className="px-3 py-1 rounded-xl bg-indigo-100 text-indigo-900 dark:bg-indigo-900/50 dark:text-indigo-200">
                    🎓 ધો. 12 પાસ (Pass Out): {promotionResultSummary.passedOutCount}
                  </span>
                )}
                <span className="px-3 py-1 rounded-xl bg-amber-100 text-amber-900 dark:bg-amber-900/50 dark:text-amber-200">
                  🔁 તે જ ધોરણમાં (Fail): {promotionResultSummary.failedCount}
                </span>
                <span className="px-3 py-1 rounded-xl bg-rose-100 text-rose-900 dark:bg-rose-900/50 dark:text-rose-200">
                  📤 ડ્રોપબોક્સમાં મૂકેલ: {promotionResultSummary.dropboxCount}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPromotionResultSummary(null)}
              className="px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer self-start"
            >
              બંધ કરો
            </button>
          </div>
        </div>
      )}

      {/* =====================================================================
          SUB-TAB 1: PROMOTION (Admin-Controlled Lock/Unlock)
          ===================================================================== */}
      {subTab === 'promotion' && (
        <div className="space-y-4">
          {!promoSettings.isPromotionEnabled ? (
            <div className="bg-white dark:bg-slate-900/90 border border-amber-300 dark:border-amber-700/60 rounded-3xl p-6 sm:p-10 text-center shadow-lg max-w-3xl mx-auto space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-400 flex items-center justify-center mx-auto">
                <Lock className="w-8 h-8" />
              </div>
              <h2 className="text-xl font-black text-slate-900 dark:text-white">
                વાર્ષિક પ્રમોશન વિન્ડો હાલમાં બંધ છે (Promotion Locked)
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 max-w-xl mx-auto leading-relaxed">
                જ્યારે <strong>Admin</strong> દ્વારા પ્રમોશન વિન્ડો <strong>ON</strong> કરવામાં આવશે, ત્યારે અહીં શાળાના તમામ વિદ્યાર્થીઓની યાદી સાથે{' '}
                <strong>Promote</strong>, <strong>Fail</strong> અને <strong>Dropbox</strong> બટનો ખૂલી જશે.
              </p>
              <div className="p-4 rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/60 text-xs text-sky-900 dark:text-sky-200 max-w-xl mx-auto">
                <strong>💡 નોંધ:</strong> જો કોઈ વિદ્યાર્થી અત્યારે શાળા છોડીને જઈ રહ્યો હોય (Transfer / Dropout) અથવા અન્ય શાળામાંથી આવતો હોય, તો{' '}
                <strong>ટ્રાન્સફર અને ડ્રોપબોક્સ હંમેશા ચાલુ</strong> રહે છે!
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setSubTab('transfer_dropout')}
                  className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs sm:text-sm font-bold flex items-center gap-2 cursor-pointer shadow-sm"
                >
                  <Send className="w-4 h-4" />
                  <span>ટ્રાન્સફર / ડ્રોપબોક્સમાં મૂકો</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab('import_dropbox')}
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold flex items-center gap-2 cursor-pointer shadow-sm"
                >
                  <Download className="w-4 h-4" />
                  <span>ડ્રોપબોક્સમાંથી વિદ્યાર્થી આયાત કરો</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Promotion Progress Summary Card */}
              <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-5 shadow-md space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-emerald-500" />
                      <span>
                        વિદ્યાર્થી પ્રમોશન ({currentAcademicYear} → {targetAcademicYear})
                      </span>
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                      દરેક વિદ્યાર્થી માટે <strong>Promote</strong>, <strong>Fail</strong> અથવા <strong>Dropbox</strong> પસંદ કરો.{' '}
                      <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                        દરેક ક્લિક તરત જ સેવ થાય છે (એપ બંધ થાય તો પણ સેવ જ રહેશે).
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap text-xs font-bold">
                    <span className="px-2.5 py-1 rounded-xl bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                      ✅ Promote: {promoStats.promoteCount}
                    </span>
                    <span className="px-2.5 py-1 rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                      🔁 Fail: {promoStats.failCount}
                    </span>
                    <span className="px-2.5 py-1 rounded-xl bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                      📤 Dropbox: {promoStats.dropboxCount}
                    </span>
                    <span
                      className={`px-2.5 py-1 rounded-xl border ${
                        promoStats.unmarkedCount === 0
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-100 text-slate-800 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
                      }`}
                    >
                      ⏳ બાકી: {promoStats.unmarkedCount} / {promoStats.total}
                    </span>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-slate-600 dark:text-slate-300">
                      પૂર્ણ થયેલ માર્કિંગ: {promoStats.markedCount} / {promoStats.total} વિદ્યાર્થીઓ
                    </span>
                    <span className="font-mono text-[#C45A2D] dark:text-[#f59c73]">{promoStats.percent}%</span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 rounded-full ${
                        promoStats.unmarkedCount === 0 ? 'bg-emerald-500' : 'bg-[#C45A2D]'
                      }`}
                      style={{ width: `${promoStats.percent}%` }}
                    />
                  </div>
                </div>

                {/* Class Filter Pills & Search */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setPromoStdFilter('ALL')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        promoStdFilter === 'ALL'
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 border-transparent'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      બધા ({promoStats.markedCount}/{promoStats.total})
                    </button>
                    {['9', '10', '11', '12'].map((std) => {
                      const info = stdBreakdown[std] || { total: 0, marked: 0 };
                      return (
                        <button
                          key={std}
                          type="button"
                          onClick={() => setPromoStdFilter(promoStdFilter === std ? 'ALL' : std)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                            promoStdFilter === std
                              ? 'bg-[#C45A2D] text-white border-[#C45A2D]'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          ધો. {std} ({info.marked}/{info.total})
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setShowUnmarkedOnly((prev) => !prev)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        showUnmarkedOnly
                          ? 'bg-amber-500 text-slate-950 border-amber-500'
                          : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                      }`}
                    >
                      ફક્ત બાકી બતાવો ({promoStats.unmarkedCount})
                    </button>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="relative flex-1 sm:w-56">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        value={promoSearch}
                        onChange={(e) => setPromoSearch(e.target.value)}
                        placeholder="નામ, GR અથવા રોલ નં..."
                        className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#C45A2D]"
                      />
                    </div>
                    {filteredPromoStudents.some((s) => !decisions[s.id]?.action) && (
                      <button
                        type="button"
                        onClick={handleMarkFilteredUnmarkedAsPromote}
                        className="px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 text-xs font-bold cursor-pointer whitespace-nowrap"
                        title="હાલ દેખાતા બાકી વિદ્યાર્થીઓને Promote માર્ક કરો"
                      >
                        ✓ બાકીને Promote કરો
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Students Promotion List */}
              <div className="space-y-2.5">
                {students.length === 0 ? (
                  <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-white/10 rounded-2xl p-10 text-center">
                    <Users className="w-10 h-10 text-slate-400 mx-auto mb-2" />
                    <p className="text-sm font-bold text-slate-800 dark:text-white">
                      શાળામાં કોઈ સક્રિય વિદ્યાર્થી નથી.
                    </p>
                  </div>
                ) : filteredPromoStudents.length === 0 ? (
                  <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-white/10 rounded-2xl p-8 text-center space-y-2">
                    <p className="text-sm font-bold text-slate-800 dark:text-white">
                      ફિલ્ટર મુજબ કોઈ વિદ્યાર્થી મળ્યા નથી.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setPromoStdFilter('ALL');
                        setShowUnmarkedOnly(false);
                        setPromoSearch('');
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-[#C45A2D] dark:text-[#f59c73] cursor-pointer"
                    >
                      બધા વિદ્યાર્થીઓ બતાવો
                    </button>
                  </div>
                ) : (
                  filteredPromoStudents.map((st, index) => {
                    const currentStd = String(st.standard || '').replace(/^class\s*/i, '').trim();
                    const nextStd = getNextStandard(currentStd);
                    const dec = decisions[st.id]?.action;
                    const isSaving = savingStudentId === st.id;

                    return (
                      <div
                        key={st.id}
                        className={`rounded-2xl border p-3.5 sm:p-4 transition-all shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                          dec === 'promote'
                            ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-700/60'
                            : dec === 'fail'
                            ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-300 dark:border-amber-700/60'
                            : dec === 'dropbox'
                            ? 'bg-rose-50/70 dark:bg-rose-950/20 border-rose-300 dark:border-rose-700/60'
                            : 'bg-white dark:bg-slate-900/90 border-slate-200 dark:border-white/10'
                        }`}
                      >
                        {/* Student Info */}
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="text-xs font-mono font-bold text-slate-400 w-6 text-center shrink-0">
                            {index + 1}
                          </span>
                          <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 overflow-hidden flex items-center justify-center shrink-0">
                            {st.photoUrl ? (
                              <img src={st.photoUrl} alt={st.studentName} className="w-full h-full object-cover" />
                            ) : (
                              <span className="font-bold text-sm text-slate-600 dark:text-slate-300">
                                {(st.studentName || 'S').charAt(0)}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-sm sm:text-base text-slate-900 dark:text-white truncate">
                                {st.studentName}
                              </span>
                              {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C45A2D]" />}
                            </div>
                            <div className="flex items-center gap-1.5 flex-wrap mt-0.5 text-[11px]">
                              <span className="px-2 py-0.5 rounded-md font-bold bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                                હાલ: ધો. {currentStd} {st.section || st.division ? `(${st.section || st.division})` : ''}
                              </span>
                              {st.grNumber && (
                                <span className="px-2 py-0.5 rounded-md font-mono font-bold bg-amber-50 dark:bg-slate-950 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-slate-800">
                                  GR: {st.grNumber}
                                </span>
                              )}
                              {st.rollNumber && (
                                <span className="text-slate-500 dark:text-slate-400 font-mono">
                                  રોલ: {st.rollNumber}
                                </span>
                              )}

                              {/* Result Preview Pill */}
                              {dec === 'promote' && (
                                <span className="px-2 py-0.5 rounded-md font-extrabold bg-emerald-600 text-white">
                                  {nextStd === 'passed_out' ? '✓ ધો. 12 પાસ (Pass Out)' : `✓ → ધોરણ ${nextStd} માં જશે`}
                                </span>
                              )}
                              {dec === 'fail' && (
                                <span className="px-2 py-0.5 rounded-md font-extrabold bg-amber-500 text-slate-950">
                                  🔁 → ધોરણ {currentStd} માં જ રહેશે
                                </span>
                              )}
                              {dec === 'dropbox' && (
                                <span className="px-2 py-0.5 rounded-md font-extrabold bg-rose-600 text-white">
                                  📤 → ડ્રોપબોક્સમાં જશે
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* 3 Clear Action Buttons: Promote | Fail | Dropbox */}
                        <div className="grid grid-cols-3 gap-2 shrink-0 lg:w-[390px]">
                          <button
                            type="button"
                            onClick={() => handleMarkStudent(st, 'promote')}
                            className={`py-2.5 px-2.5 rounded-xl text-xs font-extrabold border transition-all cursor-pointer flex flex-col items-center justify-center leading-tight active:scale-95 ${
                              dec === 'promote'
                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-md ring-2 ring-emerald-400/50'
                                : 'bg-white hover:bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-slate-800 dark:hover:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-700/60'
                            }`}
                          >
                            <span>✓ Promote</span>
                            <span className="text-[10px] font-semibold opacity-90 mt-0.5">
                              {nextStd === 'passed_out' ? '12 પાસ' : `→ ધો. ${nextStd}`}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleMarkStudent(st, 'fail')}
                            className={`py-2.5 px-2.5 rounded-xl text-xs font-extrabold border transition-all cursor-pointer flex flex-col items-center justify-center leading-tight active:scale-95 ${
                              dec === 'fail'
                                ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-md ring-2 ring-amber-400/50'
                                : 'bg-white hover:bg-amber-50 text-amber-700 border-amber-300 dark:bg-slate-800 dark:hover:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700/60'
                            }`}
                          >
                            <span>✕ Fail</span>
                            <span className="text-[10px] font-semibold opacity-90 mt-0.5">
                              ધો. {currentStd} જ
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleMarkStudent(st, 'dropbox')}
                            className={`py-2.5 px-2.5 rounded-xl text-xs font-extrabold border transition-all cursor-pointer flex flex-col items-center justify-center leading-tight active:scale-95 ${
                              dec === 'dropbox'
                                ? 'bg-rose-600 text-white border-rose-600 shadow-md ring-2 ring-rose-400/50'
                                : 'bg-white hover:bg-rose-50 text-rose-700 border-rose-300 dark:bg-slate-800 dark:hover:bg-rose-950/50 dark:text-rose-300 dark:border-rose-700/60'
                            }`}
                          >
                            <span>📤 Dropbox</span>
                            <span className="text-[10px] font-semibold opacity-90 mt-0.5">
                              ડ્રોપઆઉટ
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Sticky Bottom Submit Gate Bar */}
              {students.length > 0 && (
                <div className="sticky bottom-16 lg:bottom-4 z-20 rounded-2xl border-2 border-slate-300 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl p-4 shadow-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    {promoStats.unmarkedCount > 0 ? (
                      <>
                        <div className="text-sm font-black text-amber-700 dark:text-amber-400">
                          હજુ {promoStats.unmarkedCount} વિદ્યાર્થીઓને માર્ક કરવાના બાકી છે
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-300">
                          બધા વિદ્યાર્થીઓને Promote / Fail / Dropbox માર્ક કર્યા પછી જ Submit બટન ખૂલશે.
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="text-sm font-black text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>બધા {promoStats.total} વિદ્યાર્થીઓ માર્ક થઈ ગયા છે!</span>
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-300">
                          {currentAcademicYear} નો ડેટા આર્કાઇવ થશે અને બધા વિદ્યાર્થીઓ {targetAcademicYear} માં સેટ થશે.
                        </div>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {promoStats.unmarkedCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setPromoStdFilter('ALL');
                          setPromoSearch('');
                          setShowUnmarkedOnly(true);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="px-3.5 py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 dark:bg-amber-950/60 dark:hover:bg-amber-900/70 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700 text-xs font-bold cursor-pointer"
                      >
                        બાકી જુઓ ({promoStats.unmarkedCount})
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={promoStats.unmarkedCount > 0 || executingPromotion}
                      onClick={() => setConfirmPromoteModalOpen(true)}
                      className={`px-5 py-3 rounded-xl font-extrabold text-xs sm:text-sm flex items-center gap-2 transition-all shadow-md ${
                        promoStats.unmarkedCount === 0
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer active:scale-95'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {executingPromotion ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <ShieldCheck className="w-4 h-4" />
                      )}
                      <span>સબમિટ અને પ્રમોટ કરો (Submit All)</span>
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* =====================================================================
          SUB-TAB 2: TRANSFER & DROPOUT → GLOBAL DROPBOX (Always ON)
          ===================================================================== */}
      {subTab === 'transfer_dropout' && (
        <div className="space-y-6">
          {/* Active Students Transfer / Dropout Card */}
          <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-5 shadow-md space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Send className="w-5 h-5 text-rose-500" />
                  <span>વિદ્યાર્થી ટ્રાન્સફર અથવા ડ્રોપઆઉટ (Send to Dropbox)</span>
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  વિદ્યાર્થી શાળા બદલે ત્યારે <strong>Transfer</strong> કરો (અન્ય શાળા તેને ડ્રોપબોક્સમાંથી આયાત કરી શકશે), અથવા અભ્યાસ છોડે ત્યારે <strong>Dropout</strong> તરીકે ડ્રોપબોક્સમાં મૂકો.
                </p>
              </div>
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 self-start">
                હંમેશા ચાલુ (Always ON)
              </span>
            </div>

            {/* Search & Std Filter */}
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={tdSearch}
                  onChange={(e) => setTdSearch(e.target.value)}
                  placeholder="વિદ્યાર્થીનું નામ, GR નં અથવા Child UID લખો..."
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>
              <select
                value={tdStdFilter}
                onChange={(e) => setTdStdFilter(e.target.value)}
                className="bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
              >
                <option value="ALL">બધા ધોરણ</option>
                <option value="9">ધોરણ 9</option>
                <option value="10">ધોરણ 10</option>
                <option value="11">ધોરણ 11</option>
                <option value="12">ધોરણ 12</option>
              </select>
            </div>

            {/* Student Rows */}
            <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
              {filteredTdStudents.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  કોઈ સક્રિય વિદ્યાર્થી મળ્યા નથી.
                </div>
              ) : (
                filteredTdStudents.map((st) => {
                  const std = String(st.standard || '').replace(/^class\s*/i, '').trim();
                  return (
                    <div
                      key={st.id}
                      className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-slate-950/60 p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 overflow-hidden flex items-center justify-center shrink-0">
                          {st.photoUrl ? (
                            <img src={st.photoUrl} alt={st.studentName} className="w-full h-full object-cover" />
                          ) : (
                            <span className="font-bold text-sm text-slate-600 dark:text-slate-300">
                              {(st.studentName || 'S').charAt(0)}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-slate-900 dark:text-white truncate">
                            {st.studentName}
                          </div>
                          <div className="flex items-center gap-2 flex-wrap text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                            <span className="font-bold text-slate-800 dark:text-slate-200">
                              ધો. {std} {st.section || st.division ? `(${st.section || st.division})` : ''}
                            </span>
                            {st.grNumber && <span className="font-mono">• GR: {st.grNumber}</span>}
                            {(st.studentStateCode || st.diseCode) && (
                              <span className="font-mono">• UID: {st.studentStateCode || st.diseCode}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setTdModalState({ student: st, reason: 'transfer' });
                            setTdNote('');
                            setTdLcNumber('');
                          }}
                          className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
                        >
                          <ArrowRightLeft className="w-3.5 h-3.5" />
                          <span>ટ્રાન્સફર (Transfer)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTdModalState({ student: st, reason: 'dropout' });
                            setTdNote('');
                            setTdLcNumber('');
                          }}
                          className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                          <span>ડ્રોપઆઉટ (Dropbox)</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Sent Dropbox Outbox History */}
          <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-5 shadow-md space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <History className="w-4 h-4 text-[#C45A2D] dark:text-[#f59c73]" />
                <span>અમારી શાળામાંથી ડ્રોપબોક્સમાં મોકલેલા વિદ્યાર્થીઓ ({outboxRecords.length})</span>
              </h3>
            </div>

            {outboxRecords.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                હજુ સુધી તમારી શાળામાંથી કોઈ વિદ્યાર્થી ડ્રોપબોક્સમાં મોકલવામાં આવ્યા નથી.
              </p>
            ) : (
              <div className="space-y-2">
                {outboxRecords.map((rec) => (
                  <div
                    key={rec.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-950/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-slate-900 dark:text-white">{rec.studentName}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                            rec.reason === 'transfer'
                              ? 'bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-300'
                              : 'bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-300'
                          }`}
                        >
                          {rec.reason === 'transfer' ? '🔄 ટ્રાન્સફર' : '📤 ડ્રોપઆઉટ'}
                        </span>
                        <span className="text-slate-600 dark:text-slate-400 font-semibold">
                          ધો. {rec.standard} • વર્ષ {rec.academicYear}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {rec.reasonNote || '-'} {rec.lcNumber ? `• LC No: ${rec.lcNumber}` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {rec.status === 'imported' ? (
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 font-bold text-[11px]">
                          ✓ {rec.importedBySchoolName || 'અન્ય શાળા'} માં આયાત થયેલ
                        </span>
                      ) : (
                        <>
                          <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 font-bold text-[11px]">
                            ડ્રોપબોક્સમાં છે
                          </span>
                          <button
                            type="button"
                            disabled={recallingId === rec.id}
                            onClick={() => handleRecallFromDropbox(rec)}
                            className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                            title="ભૂલથી ગયેલ હોય તો પાછા શાળામાં લાવો"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>પાછા લાવો</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          SUB-TAB 3: IMPORT FROM GLOBAL DROPBOX (Always ON)
          ===================================================================== */}
      {subTab === 'import_dropbox' && (
        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-6 shadow-md space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Inbox className="w-5 h-5 text-emerald-500" />
                <span>ગ્લોબલ ડ્રોપબોક્સમાંથી વિદ્યાર્થી શોધો અને આયાત કરો</span>
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                ગુજરાતની કોઈપણ શાળામાંથી ટ્રાન્સફર થયેલ કે ડ્રોપઆઉટ થયેલ વિદ્યાર્થીને નામ, 18-અંકના UID, GR નં અથવા જૂની શાળાના નામથી શોધી સીધા તમારી શાળામાં દાખલ કરો.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleLoadDropbox(dropboxQuery)}
              disabled={loadingDropbox}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer self-start"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingDropbox ? 'animate-spin' : ''}`} />
              <span>ડ્રોપબોક્સ રિફ્રેશ</span>
            </button>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={dropboxQuery}
              onChange={(e) => setDropboxQuery(e.target.value)}
              placeholder="વિદ્યાર્થીનું નામ, Child UID (18 અંક), આધાર નં, GR નં, પિતાનું નામ અથવા જૂની શાળા લખો..."
              className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl pl-10 pr-9 py-3 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            {dropboxQuery && (
              <button
                type="button"
                onClick={() => setDropboxQuery('')}
                className="absolute right-3 top-3 text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {loadingDropbox ? (
            <div className="py-12 text-center space-y-2">
              <Loader2 className="w-8 h-8 animate-spin text-emerald-500 mx-auto" />
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                ગ્લોબલ ડ્રોપબોક્સ શોધી રહ્યા છીએ...
              </p>
            </div>
          ) : visibleDropboxResults.length === 0 ? (
            <div className="py-12 text-center space-y-2 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
              <Inbox className="w-10 h-10 text-slate-400 mx-auto" />
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                ડ્રોપબોક્સમાં કોઈ મેળ ખાતા વિદ્યાર્થી મળ્યા નથી
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                અન્ય શાળા જ્યારે કોઈ વિદ્યાર્થીને Transfer અથવા Dropout તરીકે ડ્રોપબોક્સમાં મૂકશે ત્યારે તે અહીં દેખાશે.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {visibleDropboxResults.map((rec) => (
                <div
                  key={rec.id}
                  className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-slate-950/70 p-4 flex flex-col justify-between gap-3 shadow-xs hover:border-emerald-400 transition-all"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-12 h-12 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 overflow-hidden flex items-center justify-center shrink-0">
                      {rec.photoUrl ? (
                        <img src={rec.photoUrl} alt={rec.studentName} className="w-full h-full object-cover" />
                      ) : (
                        <span className="font-bold text-base text-slate-600 dark:text-slate-300">
                          {(rec.studentName || 'S').charAt(0)}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white truncate">
                          {rec.studentName}
                        </h3>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                            rec.reason === 'transfer'
                              ? 'bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-300'
                              : 'bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-300'
                          }`}
                        >
                          {rec.reason === 'transfer' ? '🔄 ટ્રાન્સફર' : '📤 ડ્રોપઆઉટ'}
                        </span>
                      </div>

                      <div className="text-xs text-slate-600 dark:text-slate-300 space-y-0.5">
                        <div>
                          જૂનું ધોરણ: <strong>ધો. {rec.standard}</strong> • વર્ષ: <strong className="font-mono">{rec.academicYear}</strong>
                          {rec.dob ? ` • DOB: ${rec.dob}` : ''}
                        </div>
                        <div className="truncate">
                          જૂની શાળા: <strong>{rec.sourceSchoolName}</strong> ({rec.sourceSchoolDise})
                        </div>
                        {(rec.studentStateCode || rec.diseCode || rec.grNumber) && (
                          <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            {rec.grNumber ? `GR: ${rec.grNumber} ` : ''}
                            {rec.studentStateCode || rec.diseCode ? `• UID: ${rec.studentStateCode || rec.diseCode}` : ''}
                          </div>
                        )}
                        {rec.reasonNote && (
                          <div className="text-[11px] italic text-slate-500 dark:text-slate-400">
                            નોંધ: {rec.reasonNote} {rec.lcNumber ? `(LC: ${rec.lcNumber})` : ''}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openImportModal(rec)}
                    className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-xs active:scale-95"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>અમારી શાળામાં આયાત કરો (Import Student)</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          SUB-TAB 4: 2026-27 ARCHIVE & DATA PRESERVATION
          ===================================================================== */}
      {subTab === 'archive' && (
        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-6 shadow-md space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-white/10">
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Archive className="w-5 h-5 text-indigo-500" />
                <span>2026-27 શૈક્ષણિક વર્ષ રેકોર્ડ અને આર્કાઇવ</span>
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                તમારો હાલનો બધો ડેટા <strong>2026-27</strong> વર્ષમાં સુરક્ષિત રહે છે. પ્રમોશન બાદ પણ જૂના વર્ષના વિદ્યાર્થીઓનો રેકોર્ડ અહીં જોઈ શકાય છે.
              </p>
            </div>

            <button
              type="button"
              disabled={taggingYear}
              onClick={handleTagCurrentDataAs2026_27}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold flex items-center gap-2 cursor-pointer shadow-sm disabled:opacity-60 self-start"
            >
              {taggingYear ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
              <span>બધો વર્તમાન ડેટા 2026-27 માં સેવ/આર્કાઇવ કરો</span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-400">વર્ષ પસંદ કરો:</span>
              <select
                value={archiveYear}
                onChange={(e) => setArchiveYear(e.target.value)}
                className="bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white"
              >
                <option value="2026-27">2026-27</option>
                <option value="2027-28">2027-28</option>
                <option value="2025-26">2025-26</option>
              </select>
            </div>
            <div className="relative sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={archiveSearch}
                onChange={(e) => setArchiveSearch(e.target.value)}
                placeholder="આર્કાઇવમાં શોધો..."
                className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {loadingArchive ? (
            <div className="py-10 text-center">
              <Loader2 className="w-7 h-7 animate-spin text-indigo-500 mx-auto" />
            </div>
          ) : filteredArchivedStudents.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
              વર્ષ {archiveYear} માટે હજુ કોઈ આર્કાઇવ સ્નેપશોટ નથી. ઉપરના બટન પર ક્લિક કરીને વર્તમાન ડેટા 2026-27 માં સેવ કરી શકો છો.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800 font-bold">
                    <th className="py-2.5 px-3">વિદ્યાર્થીનું નામ</th>
                    <th className="py-2.5 px-3">GR નં</th>
                    <th className="py-2.5 px-3">{archiveYear} ધોરણ</th>
                    <th className="py-2.5 px-3">પરિણામ / સ્થિતિ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {filteredArchivedStudents.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">{item.studentName}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-300">{item.grNumber || '-'}</td>
                      <td className="py-2.5 px-3">ધો. {item.standard}</td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            item.outcome === 'promoted' || item.outcome === 'passed_out'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                              : item.outcome === 'detained'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                              : item.outcome === 'transfer' || item.outcome === 'dropout'
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300'
                              : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300'
                          }`}
                        >
                          {item.outcomeNote || item.outcome}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          MODAL 1: CONFIRM BULK PROMOTION SUBMISSION
          ===================================================================== */}
      {confirmPromoteModalOpen && (
        <div className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <GraduationCap className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  પ્રમોશન સબમિટની ખાતરી કરો
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  શૈક્ષણિક વર્ષ {currentAcademicYear} → {targetAcademicYear}
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <div className="flex justify-between font-bold text-slate-700 dark:text-slate-300">
                <span>કુલ વિદ્યાર્થીઓ:</span>
                <span>{promoStats.total}</span>
              </div>
              <div className="flex justify-between font-bold text-emerald-700 dark:text-emerald-400">
                <span>✓ Promote (આગલા ધોરણમાં):</span>
                <span>{promoStats.promoteCount}</span>
              </div>
              <div className="flex justify-between font-bold text-amber-700 dark:text-amber-400">
                <span>✕ Fail (તે જ ધોરણમાં રહેશે):</span>
                <span>{promoStats.failCount}</span>
              </div>
              <div className="flex justify-between font-bold text-rose-700 dark:text-rose-400">
                <span>📤 Dropbox (ડ્રોપઆઉટમાં જશે):</span>
                <span>{promoStats.dropboxCount}</span>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              સબમિટ કરતા પહેલા તમામ {currentAcademicYear} નો ડેટા આર્કાઇવમાં સુરક્ષિત રીતે સેવ થઈ જશે. શું તમે આગળ વધવા માંગો છો?
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={executingPromotion}
                onClick={() => setConfirmPromoteModalOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold cursor-pointer"
              >
                રદ કરો
              </button>
              <button
                type="button"
                disabled={executingPromotion}
                onClick={handleSubmitPromotions}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-2 cursor-pointer shadow-md"
              >
                {executingPromotion ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                <span>હા, બધાને પ્રમોટ કરો</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 2: TRANSFER / DROPOUT TO DROPBOX MODAL
          ===================================================================== */}
      {tdModalState && (
        <div className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  {tdModalState.reason === 'transfer'
                    ? '🔄 વિદ્યાર્થી ટ્રાન્સફર (Transfer → Dropbox)'
                    : '📤 ડ્રોપઆઉટ (Dropout → Dropbox)'}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  <strong>{tdModalState.student.studentName}</strong> (ધો. {tdModalState.student.standard})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTdModalState(null)}
                className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {tdModalState.reason === 'transfer' && (
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  LC નંબર (વૈકલ્પિક - Leaving Certificate No.)
                </label>
                <input
                  type="text"
                  value={tdLcNumber}
                  onChange={(e) => setTdLcNumber(e.target.value)}
                  placeholder="દા.ત. LC/2026-27/105"
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 dark:text-white"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                કારણ / નોંધ (વૈકલ્પિક)
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {(tdModalState.reason === 'transfer'
                  ? ['અન્ય શાળામાં પ્રવેશ', 'પરિવાર સ્થળાંતર', 'ઉચ્ચ અભ્યાસ']
                  : ['અભ્યાસ છોડી દીધો', 'પરિવારિક કારણ', 'રોજગાર / અન્ય']
                ).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setTdNote(preset)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                      tdNote === preset
                        ? 'bg-[#C45A2D] text-white border-[#C45A2D]'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={tdNote}
                onChange={(e) => setTdNote(e.target.value)}
                placeholder="નોંધ લખો..."
                className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 dark:text-white"
              />
            </div>

            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-900 dark:text-amber-200">
              આ વિદ્યાર્થીનો <strong>{currentAcademicYear}</strong> નો રેકોર્ડ સુરક્ષિત રહેશે, અને વિદ્યાર્થી ગ્લોબલ ડ્રોપબોક્સમાં જશે જેથી જરૂર પડ્યે અન્ય શાળા તેને આયાત કરી શકે.
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={tdSubmitting}
                onClick={() => setTdModalState(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold cursor-pointer"
              >
                રદ કરો
              </button>
              <button
                type="button"
                disabled={tdSubmitting}
                onClick={handleConfirmTransferOrDropout}
                className={`px-4 py-2 rounded-xl text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
                  tdModalState.reason === 'transfer' ? 'bg-sky-600 hover:bg-sky-500' : 'bg-rose-600 hover:bg-rose-500'
                }`}
              >
                {tdSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserCheck className="w-4 h-4" />}
                <span>ડ્રોપબોક્સમાં મૂકો</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 3: IMPORT STUDENT FROM DROPBOX MODAL
          ===================================================================== */}
      {importModalRecord && (
        <div className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  📥 ડ્રોપબોક્સમાંથી વિદ્યાર્થી આયાત કરો
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  <strong>{importModalRecord.studentName}</strong> • જૂની શાળા: {importModalRecord.sourceSchoolName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportModalRecord(null)}
                className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  નવું ધોરણ (Target Standard) *
                </label>
                <select
                  value={importStd}
                  onChange={(e) => setImportStd(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2.5 text-slate-900 dark:text-white font-bold"
                >
                  <option value="9">ધોરણ 9</option>
                  <option value="10">ધોરણ 10</option>
                  <option value="11">ધોરણ 11</option>
                  <option value="12">ધોરણ 12</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  વર્ગ / સેક્શન (Section)
                </label>
                <input
                  type="text"
                  value={importSection}
                  onChange={(e) => setImportSection(e.target.value)}
                  placeholder="દા.ત. A"
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2.5 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  નવો G.R. નંબર
                </label>
                <input
                  type="text"
                  value={importGrNo}
                  onChange={(e) => setImportGrNo(e.target.value)}
                  placeholder="શાળાનો GR નં."
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2.5 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  રોલ નંબર
                </label>
                <input
                  type="text"
                  value={importRollNo}
                  onChange={(e) => setImportRollNo(e.target.value)}
                  placeholder="દા.ત. 1"
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2.5 text-slate-900 dark:text-white"
                />
              </div>

              <div className="col-span-2">
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  પ્રવેશ તારીખ (Date of Admission)
                </label>
                <input
                  type="date"
                  value={importDoa}
                  onChange={(e) => setImportDoa(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2.5 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={importingStudent}
                onClick={() => setImportModalRecord(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold cursor-pointer"
              >
                રદ કરો
              </button>
              <button
                type="button"
                disabled={importingStudent}
                onClick={handleConfirmImportFromDropbox}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                {importingStudent ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                <span>શાળામાં દાખલ કરો</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
