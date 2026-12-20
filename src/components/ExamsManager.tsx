import React, { useState } from 'react';
import { School, Student, MarkRecord, AllowedStandard } from '../types';
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  TrendingUp,
  FileSpreadsheet,
  Printer,
  Sparkles,
  Layers,
  Check,
} from 'lucide-react';
import { MarksManager } from './MarksManager';
import { TermExamMarksManager } from './TermExamMarksManager';

interface ExamsManagerProps {
  school: School;
  students: Student[];
  marks: MarkRecord[];
  onBack: () => void;
  onRefresh?: () => void;
  onNavigateToResults?: () => void;
  initialSubView?: 'overview' | 'ekam_kasoti' | 'term_exams';
}

interface ExamCard {
  id: string;
  subViewTarget: 'ekam_kasoti' | 'term_exams';
  titleGujarati: string;
  titleEnglish: string;
  maxMarks: number;
  weightage: string;
  description: string;
  term: string;
  badgeColor: string;
}

export const ExamsManager: React.FC<ExamsManagerProps> = ({
  school,
  students,
  marks,
  onBack,
  onRefresh = () => {},
  onNavigateToResults,
  initialSubView = 'overview',
}) => {
  const [subView, setSubView] = useState<'overview' | 'ekam_kasoti' | 'term_exams'>(initialSubView);
  const [selectedStandard, setSelectedStandard] = useState<AllowedStandard>('9');

  const EXAMS: ExamCard[] = [
    {
      id: 'ekam_kasoti_1',
      subViewTarget: 'ekam_kasoti',
      titleGujarati: 'એકમ કસોટી – ૧',
      titleEnglish: 'Unit Test - 1 (Ekam Kasoti)',
      maxMarks: 25,
      weightage: 'નિયમિત મૂલ્યાંકન',
      description: 'પ્રશ્નવાર ગુણ, કસ્ટમ વિષયો, GSEB ફોર્મેટ અને A4 સત્તાવાર ગુણપત્રક પ્રિન્ટ.',
      term: 'પ્રથમ સત્ર (First Term)',
      badgeColor: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
    },
    {
      id: 'pratham_pariksha',
      subViewTarget: 'term_exams',
      titleGujarati: 'પ્રથમ સત્રાંત પરીક્ષા',
      titleEnglish: 'First Terminal Examination',
      maxMarks: 50,
      weightage: '૧૦% ગુણભાર (વાર્ષિક)',
      description: 'પ્રથમ સત્રની સંપૂર્ણ સત્રાંત પરીક્ષા, તમામ વિષયોના ૫૦ ગુણમાંથી ગુણાંકન.',
      term: 'પ્રથમ સત્ર (ઓક્ટોબર/નવેમ્બર)',
      badgeColor: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
    },
    {
      id: 'dwitiya_pariksha',
      subViewTarget: 'term_exams',
      titleGujarati: 'દ્વિતીય સત્રાંત પરીક્ષા / પ્રિલિમ',
      titleEnglish: 'Second Terminal / Prelim Exam',
      maxMarks: 50,
      weightage: '૧૦% ગુણભાર (વાર્ષિક)',
      description: 'દ્વિતીય સત્રાંત કસોટી અને બોર્ડ ધોરણો માટે પ્રિલિમિનરી પરીક્ષા.',
      term: 'દ્વિતીય સત્ર (જાન્યુઆરી/ફેબ્રુઆરી)',
      badgeColor: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
    },
    {
      id: 'varshik_pariksha',
      subViewTarget: 'term_exams',
      titleGujarati: 'વાર્ષિક પરીક્ષા',
      titleEnglish: 'Annual Examination',
      maxMarks: 80,
      weightage: '૬૦% ગુણભાર + ૨૦% આંતરિક = ૧૦૦',
      description: 'વાર્ષિક પરિણામ તૈયાર કરવા માટેની આખરી પરીક્ષા (ધોરણ ૯ અને ૧૧ માટે GSEB પદ્ધતિ).',
      term: 'વાર્ષિક સત્ર (માર્ચ/એપ્રિલ)',
      badgeColor: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
    },
  ];

  // Count marks entered for this school
  const ekamKasotiMarksCount = marks.filter((m) => m.examType.includes('એકમ કસોટી')).length;
  const termMarksCount = marks.filter((m) => !m.examType.includes('એકમ કસોટી')).length;

  const handleBack = () => {
    if (subView !== 'overview') {
      setSubView('overview');
    } else {
      onBack();
    }
  };

  return (
    <div className="space-y-5">
      {/* Clean Top Header & Sub-Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={handleBack}
            className="p-2 rounded-xl glass-card text-slate-700 dark:text-[#e4ded6] hover:text-[#C45A2D] dark:hover:text-white transition-colors cursor-pointer active:scale-95"
            title={subView !== 'overview' ? 'ઝાંખી પર પાછા જાઓ' : 'પાછળ જાઓ'}
          >
            <ArrowLeft className="w-4 h-4 text-[#C45A2D] dark:text-[#f59c73]" />
          </button>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white leading-tight">
              પરીક્ષાઓ & ગુણ
            </h1>
          </div>
        </div>

        {/* Sub-view switcher tabs */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-white/10 shadow-xs text-xs overflow-x-auto max-w-full">
          <button
            onClick={() => setSubView('overview')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer whitespace-nowrap ${
              subView === 'overview'
                ? 'bg-[#9d512d] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 dark:text-[#a99f91] dark:hover:text-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>ઝાંખી</span>
          </button>

          <button
            onClick={() => setSubView('ekam_kasoti')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer whitespace-nowrap ${
              subView === 'ekam_kasoti'
                ? 'bg-[#9d512d] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 dark:text-[#a99f91] dark:hover:text-white'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            <span>એકમ કસોટી</span>
          </button>

          <button
            onClick={() => setSubView('term_exams')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer whitespace-nowrap ${
              subView === 'term_exams'
                ? 'bg-[#9d512d] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 dark:text-[#a99f91] dark:hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>સત્રાંત / વાર્ષિક</span>
          </button>
        </div>

        {onNavigateToResults && (
          <button
            onClick={onNavigateToResults}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-emerald-50 text-emerald-700 border border-slate-200 dark:bg-emerald-600/15 dark:hover:bg-emerald-600/25 dark:text-emerald-300 dark:border-emerald-500/30 text-xs font-semibold transition-all cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>પરિણામ જુઓ</span>
          </button>
        )}
      </div>

      {/* SUB-VIEW 1: OVERVIEW & EXAM CARDS */}
      {subView === 'overview' && (
        <div className="space-y-4">
          {/* Compact Summary Strip */}
          <div className="grid grid-cols-2 gap-3 max-w-md">
            <div className="bg-white dark:bg-white/[0.04] border border-stone-200 dark:border-white/10 px-4 py-3 rounded-xl">
              <div className="text-[11px] text-stone-500 dark:text-[#a99f91] font-medium">એકમ કસોટી રેકોર્ડ્સ</div>
              <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">{ekamKasotiMarksCount}</div>
            </div>
            <div className="bg-white dark:bg-white/[0.04] border border-stone-200 dark:border-white/10 px-4 py-3 rounded-xl">
              <div className="text-[11px] text-stone-500 dark:text-[#a99f91] font-medium">સત્રાંત / વાર્ષિક રેકોર્ડ્સ</div>
              <div className="text-xl font-bold text-blue-600 dark:text-blue-400 tabular-nums mt-0.5">{termMarksCount}</div>
            </div>
          </div>

          {/* 4 Official GSEB Exam Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {EXAMS.map((exam) => {
              const isEkam = exam.id === 'ekam_kasoti_1';

              return (
                <div
                  key={exam.id}
                  className="bg-white dark:bg-white/[0.03] rounded-2xl border border-stone-200 dark:border-white/10 p-5 flex flex-col justify-between hover:border-[#9d512d]/40 transition-colors"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span className="text-[11px] font-medium text-stone-500 dark:text-[#a99f91]">
                          {exam.term.split(' (')[0]}
                        </span>
                        <h3 className="text-base font-bold text-stone-900 dark:text-[#e4ded6] mt-0.5">
                          {exam.titleGujarati}
                        </h3>
                      </div>

                      <div className="px-2.5 py-1 rounded-lg bg-stone-50 dark:bg-white/5 border border-stone-200 dark:border-white/10 text-center shrink-0">
                        <div className="text-sm font-bold text-[#9d512d] dark:text-[#f59c73] tabular-nums leading-none">
                          {exam.maxMarks}
                        </div>
                        <div className="text-[10px] text-stone-500 dark:text-[#a99f91] mt-0.5">ગુણ</div>
                      </div>
                    </div>

                    <div className="mt-2 text-xs text-stone-600 dark:text-slate-300">
                      {exam.weightage}
                    </div>
                  </div>

                  <div className="mt-4 pt-3.5 border-t border-stone-100 dark:border-white/10 flex items-center justify-between">
                    <span className="text-xs text-stone-500 dark:text-[#a99f91]">
                      ધોરણ 9 થી 12
                    </span>

                    <button
                      onClick={() => setSubView(exam.subViewTarget)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-white text-xs font-bold transition-colors cursor-pointer ${
                        isEkam
                          ? 'bg-emerald-600 hover:bg-emerald-500'
                          : 'bg-[#9d512d] hover:bg-[#b55e34]'
                      }`}
                    >
                      <span>ગુણ દાખલ કરો</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SUB-VIEW 2: EKAM KASOTI - 1 (25 MARKS QUESTION-WISE) */}
      {subView === 'ekam_kasoti' && (
        <MarksManager
          school={school}
          students={students}
          marks={marks}
          onRefresh={onRefresh}
          defaultSystem="ekam_kasoti"
        />
      )}

      {/* SUB-VIEW 3: TERM & ANNUAL EXAMS (50/50/80/20 MARKS) */}
      {subView === 'term_exams' && (
        <TermExamMarksManager
          school={school}
          students={students}
          marks={marks}
          onRefresh={onRefresh}
          defaultStandard={selectedStandard}
        />
      )}
    </div>
  );
};
