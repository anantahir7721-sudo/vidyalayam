import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  deleteDoc,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import {
  AcademicArchiveStudentRecord,
  DropboxReasonType,
  DropboxStudentRecord,
  MarkRecord,
  PlatformPromotionSettings,
  PromotionDraft,
  School,
  Student,
  StudentPromotionDecision,
} from '../types';

export const DEFAULT_CURRENT_ACADEMIC_YEAR = '2026-27';
export const DEFAULT_NEXT_ACADEMIC_YEAR = '2027-28';

const PROMOTION_SETTINGS_DOC_ID = 'promotion';
const PROMOTION_SETTINGS_CACHE_KEY = 'vidyalayam_platform_promotion_settings';

/**
 * Normalize legacy academic year formats (e.g. '૨૦૨૬–૨૭', '2026-2027') to '2026-27'
 */
export function normalizeAcademicYear(year?: string): string {
  if (!year || !year.trim()) return DEFAULT_CURRENT_ACADEMIC_YEAR;
  const trimmed = year.trim();
  if (
    trimmed === '૨૦૨૬–૨૭' ||
    trimmed === '૨૦૨૬-૨૭' ||
    trimmed === '2026–27' ||
    trimmed === '2026-2027' ||
    trimmed === '2026-27'
  ) {
    return '2026-27';
  }
  if (trimmed === '૨૦૨૭–૨૮' || trimmed === '2027–28' || trimmed === '2027-2028') {
    return '2027-28';
  }
  return trimmed;
}

/**
 * Compute next standard when promoted
 */
export function getNextStandard(currentStd: string): string {
  const clean = String(currentStd || '')
    .replace(/^class\s*/i, '')
    .replace(/^ધોરણ\s*/i, '')
    .trim();
  if (clean === '9') return '10';
  if (clean === '10') return '11';
  if (clean === '11') return '12';
  if (clean === '12') return 'passed_out';
  const num = parseInt(clean, 10);
  if (!isNaN(num) && num >= 1 && num < 12) {
    return String(num + 1);
  }
  return clean || '10';
}

export function formatStandardLabel(std: string): string {
  if (std === 'passed_out') return 'ધો. 12 ઉત્તીર્ણ (Pass Out)';
  if (std === 'dropbox') return 'ડ્રોપબોક્સ (Dropbox)';
  const clean = String(std || '').replace(/^class\s*/i, '').trim();
  return `ધોરણ ${clean}`;
}

/**
 * Recursively strip undefined fields so Firestore write never fails
 */
function sanitizeForFirestore<T>(obj: T): any {
  if (obj === undefined) return null;
  if (obj === null || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) {
    return obj.map(sanitizeForFirestore).filter((v) => v !== undefined);
  }
  const cleaned: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj as Record<string, any>)) {
    if (value !== undefined) {
      cleaned[key] = sanitizeForFirestore(value);
    }
  }
  return cleaned;
}

export function getDefaultPromotionSettings(): PlatformPromotionSettings {
  return {
    id: PROMOTION_SETTINGS_DOC_ID,
    isPromotionEnabled: false,
    currentAcademicYear: DEFAULT_CURRENT_ACADEMIC_YEAR,
    targetAcademicYear: DEFAULT_NEXT_ACADEMIC_YEAR,
    noticeMessage: '',
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Real-time subscription to global Admin Promotion Settings (/platform_settings/promotion)
 */
export function subscribeToPromotionSettings(
  callback: (settings: PlatformPromotionSettings) => void
): () => void {
  if (typeof window !== 'undefined') {
    try {
      const cached = localStorage.getItem(PROMOTION_SETTINGS_CACHE_KEY);
      if (cached) {
        callback({ ...getDefaultPromotionSettings(), ...JSON.parse(cached) });
      }
    } catch {}
  }

  const ref = doc(db, 'platform_settings', PROMOTION_SETTINGS_DOC_ID);
  return onSnapshot(
    ref,
    (snap) => {
      const settings: PlatformPromotionSettings = snap.exists()
        ? {
            ...getDefaultPromotionSettings(),
            ...(snap.data() as Partial<PlatformPromotionSettings>),
            id: snap.id,
          }
        : getDefaultPromotionSettings();

      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(PROMOTION_SETTINGS_CACHE_KEY, JSON.stringify(settings));
        } catch {}
      }
      callback(settings);
    },
    (err) => {
      console.warn('[PromotionSettings] Subscription notice:', err?.message || err);
      callback(getDefaultPromotionSettings());
    }
  );
}

/**
 * Admin action: Update Promotion Window ON/OFF and academic years
 */
export async function updatePromotionSettings(
  updates: Partial<Omit<PlatformPromotionSettings, 'id'>>,
  adminEmail?: string | null
): Promise<PlatformPromotionSettings> {
  const ref = doc(db, 'platform_settings', PROMOTION_SETTINGS_DOC_ID);
  const currentSnap = await getDoc(ref).catch(() => null);
  const base = currentSnap?.exists()
    ? ({ ...getDefaultPromotionSettings(), ...currentSnap.data() } as PlatformPromotionSettings)
    : getDefaultPromotionSettings();

  const next: PlatformPromotionSettings = {
    ...base,
    ...updates,
    id: PROMOTION_SETTINGS_DOC_ID,
    updatedAt: new Date().toISOString(),
    updatedBy: adminEmail || base.updatedBy || 'Admin',
  };

  await setDoc(ref, sanitizeForFirestore(next), { merge: true });

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(PROMOTION_SETTINGS_CACHE_KEY, JSON.stringify(next));
    } catch {}
  }
  return next;
}

// ============================================================================
// PERSISTENT PROMOTION DRAFT (NEVER LOSES TEACHER MARKINGS)
// ============================================================================

function getDraftCacheKey(schoolId: string, academicYear: string): string {
  return `vidyalayam_promo_draft_${schoolId}_${normalizeAcademicYear(academicYear)}`;
}

export function getCachedPromotionDraft(
  schoolId: string,
  academicYear: string
): Record<string, StudentPromotionDecision> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(getDraftCacheKey(schoolId, academicYear));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed?.decisions && typeof parsed.decisions === 'object' ? parsed.decisions : {};
  } catch {
    return {};
  }
}

export function subscribeToPromotionDraft(
  schoolId: string,
  academicYear: string,
  callback: (decisions: Record<string, StudentPromotionDecision>) => void
): () => void {
  const yearKey = normalizeAcademicYear(academicYear);
  const localDecisions = getCachedPromotionDraft(schoolId, yearKey);
  if (Object.keys(localDecisions).length > 0) {
    callback(localDecisions);
  }

  const ref = doc(db, 'schools', schoolId, 'promotion_drafts', yearKey);
  return onSnapshot(
    ref,
    (snap) => {
      const serverDecisions: Record<string, StudentPromotionDecision> =
        snap.exists() && snap.data()?.decisions ? snap.data().decisions : {};

      // Merge local & server by newest updatedAt so offline markings are preserved
      const cached = getCachedPromotionDraft(schoolId, yearKey);
      const merged: Record<string, StudentPromotionDecision> = { ...serverDecisions };
      for (const [sid, localDec] of Object.entries(cached)) {
        const srv = merged[sid];
        if (!srv || (localDec.updatedAt && srv.updatedAt && localDec.updatedAt > srv.updatedAt)) {
          merged[sid] = localDec;
        }
      }

      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(
            getDraftCacheKey(schoolId, yearKey),
            JSON.stringify({ schoolId, academicYear: yearKey, decisions: merged })
          );
        } catch {}
      }

      callback(merged);
    },
    (err) => {
      console.warn('[PromotionDraft] Subscription fallback to local:', err?.message || err);
      callback(getCachedPromotionDraft(schoolId, yearKey));
    }
  );
}

/**
 * Persist a single student's promotion decision immediately to localStorage + Firestore
 */
export async function saveSinglePromotionDecision(
  schoolId: string,
  academicYear: string,
  decision: StudentPromotionDecision,
  currentDecisionsMap: Record<string, StudentPromotionDecision>
): Promise<void> {
  const yearKey = normalizeAcademicYear(academicYear);
  const now = new Date().toISOString();
  const nextDecisions = {
    ...currentDecisionsMap,
    [decision.studentId]: { ...decision, updatedAt: now },
  };

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(
        getDraftCacheKey(schoolId, yearKey),
        JSON.stringify({ schoolId, academicYear: yearKey, decisions: nextDecisions, updatedAt: now })
      );
    } catch {}
  }

  const ref = doc(db, 'schools', schoolId, 'promotion_drafts', yearKey);
  await setDoc(
    ref,
    sanitizeForFirestore({
      id: yearKey,
      schoolId,
      academicYear: yearKey,
      decisions: {
        [decision.studentId]: { ...decision, updatedAt: now },
      },
      updatedAt: now,
    }),
    { merge: true }
  );
}

/**
 * Persist multiple promotion decisions (e.g. helper action) to localStorage + Firestore
 */
export async function saveBulkPromotionDecisions(
  schoolId: string,
  academicYear: string,
  decisionsToMerge: Record<string, StudentPromotionDecision>,
  existingMap: Record<string, StudentPromotionDecision>
): Promise<void> {
  const yearKey = normalizeAcademicYear(academicYear);
  const now = new Date().toISOString();
  const nextDecisions = { ...existingMap, ...decisionsToMerge };

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(
        getDraftCacheKey(schoolId, yearKey),
        JSON.stringify({ schoolId, academicYear: yearKey, decisions: nextDecisions, updatedAt: now })
      );
    } catch {}
  }

  const ref = doc(db, 'schools', schoolId, 'promotion_drafts', yearKey);
  await setDoc(
    ref,
    sanitizeForFirestore({
      id: yearKey,
      schoolId,
      academicYear: yearKey,
      decisions: decisionsToMerge,
      updatedAt: now,
    }),
    { merge: true }
  );
}

// ============================================================================
// 2026-27 DATA ARCHIVING & TAGGING
// ============================================================================

function buildArchiveRecord(
  schoolId: string,
  student: Student,
  academicYear: string,
  outcome: AcademicArchiveStudentRecord['outcome'],
  nextStandard?: string,
  outcomeNote?: string
): AcademicArchiveStudentRecord {
  const now = new Date().toISOString();
  const { id: _id, ...rest } = student;
  return sanitizeForFirestore({
    id: student.id,
    studentId: student.id,
    schoolId,
    academicYear,
    studentName: student.studentName,
    standard: String(student.standard || ''),
    section: student.section || student.division || '',
    grNumber: student.grNumber || '',
    rollNumber: student.rollNumber || '',
    dob: student.dob || '',
    gender: student.gender || '',
    fatherName: student.fatherName || '',
    motherName: student.motherName || '',
    contactNumber: student.contactNumber || student.mobileNumber || '',
    diseCode: student.diseCode || '',
    studentStateCode: student.studentStateCode || '',
    outcome,
    nextStandard: nextStandard || '',
    outcomeNote: outcomeNote || '',
    archivedAt: now,
    snapshot: { ...rest, academicYear },
  });
}

/**
 * Ensure all existing school students, marks, and school profile are cleanly tagged & archived under 2026-27
 */
export async function tagCurrentSchoolDataAs2026_27(
  schoolId: string,
  students: Student[],
  marks: MarkRecord[] = [],
  targetYear = DEFAULT_CURRENT_ACADEMIC_YEAR
): Promise<{ studentsTagged: number; marksTagged: number; archivedSnapshots: number }> {
  const yearKey = normalizeAcademicYear(targetYear);
  const now = new Date().toISOString();
  let studentsTagged = 0;
  let marksTagged = 0;
  let archivedSnapshots = 0;

  // Tag & snapshot students in chunks of 180 (2 writes each = 360 <= 500)
  const chunkSize = 180;
  for (let i = 0; i < students.length; i += chunkSize) {
    const chunk = students.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    let hasWrites = false;

    for (const st of chunk) {
      const normalized = st.academicYear ? normalizeAcademicYear(st.academicYear) : '';
      if (!st.academicYear || normalized === yearKey) {
        if (st.academicYear !== yearKey) {
          const stRef = doc(db, 'schools', schoolId, 'students', st.id);
          batch.update(stRef, { academicYear: yearKey, updatedAt: now });
          studentsTagged++;
          hasWrites = true;
        }
        const archRef = doc(db, 'schools', schoolId, 'academic_archives', yearKey, 'students', st.id);
        batch.set(archRef, buildArchiveRecord(schoolId, st, yearKey, 'snapshot'), { merge: true });
        archivedSnapshots++;
        hasWrites = true;
      }
    }

    if (hasWrites) {
      await batch.commit();
    }
  }

  // Tag marks missing normalized academicYear
  const markChunkSize = 350;
  const marksToTag = marks.filter(
    (m) => !m.academicYear || normalizeAcademicYear(m.academicYear) === yearKey && m.academicYear !== yearKey
  );
  for (let i = 0; i < marksToTag.length; i += markChunkSize) {
    const chunk = marksToTag.slice(i, i + markChunkSize);
    const batch = writeBatch(db);
    for (const m of chunk) {
      const mRef = doc(db, 'schools', schoolId, 'marks', m.id);
      batch.update(mRef, { academicYear: yearKey });
      marksTagged++;
    }
    await batch.commit();
  }

  await updateDoc(doc(db, 'schools', schoolId), {
    academicYear: yearKey,
    updatedAt: now,
  }).catch(() => {});

  return { studentsTagged, marksTagged, archivedSnapshots };
}

export async function getArchivedStudentsByYear(
  schoolId: string,
  academicYear = DEFAULT_CURRENT_ACADEMIC_YEAR
): Promise<AcademicArchiveStudentRecord[]> {
  const yearKey = normalizeAcademicYear(academicYear);
  const colRef = collection(db, 'schools', schoolId, 'academic_archives', yearKey, 'students');
  const snap = await getDocs(colRef);
  const list = snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<AcademicArchiveStudentRecord, 'id'>),
  }));
  list.sort((a, b) => (a.studentName || '').localeCompare(b.studentName || ''));
  return list;
}

// ============================================================================
// BULK SCHOOL PROMOTION EXECUTION
// ============================================================================

export interface PromotionExecutionSummary {
  promotedCount: number;
  passedOutCount: number;
  failedCount: number;
  dropboxCount: number;
  archivedYear: string;
  targetYear: string;
}

/**
 * Execute promotion for ALL students in the school once all students are marked.
 * Preserves 2026-27 snapshots in academic_archives, promotes/retains students, and sends dropbox-marked students to /dropbox.
 */
export async function executeSchoolPromotion(
  school: School,
  students: Student[],
  marks: MarkRecord[],
  decisions: Record<string, StudentPromotionDecision>,
  fromYear = DEFAULT_CURRENT_ACADEMIC_YEAR,
  toYear = DEFAULT_NEXT_ACADEMIC_YEAR
): Promise<PromotionExecutionSummary> {
  if (!students || students.length === 0) {
    throw new Error('શાળામાં પ્રમોટ કરવા માટે કોઈ વિદ્યાર્થી ઉપલબ્ધ નથી.');
  }

  const missingStudents = students.filter((s) => !decisions[s.id]?.action);
  if (missingStudents.length > 0) {
    throw new Error(
      `હજુ ${missingStudents.length} વિદ્યાર્થીઓ માર્ક કરવાના બાકી છે. બધા વિદ્યાર્થીઓને Promote / Fail / Dropbox માર્ક કર્યા પછી જ સબમિટ કરી શકાશે.`
    );
  }

  const archiveYear = normalizeAcademicYear(fromYear);
  const targetYear = normalizeAcademicYear(toYear);
  const now = new Date().toISOString();

  let promotedCount = 0;
  let passedOutCount = 0;
  let failedCount = 0;
  let dropboxCount = 0;

  // Tag any untagged marks in current year so historical marks stay linked to 2026-27
  const marksToTag = marks.filter((m) => !m.academicYear || normalizeAcademicYear(m.academicYear) === archiveYear && m.academicYear !== archiveYear);
  for (let i = 0; i < marksToTag.length; i += 350) {
    const chunk = marksToTag.slice(i, i + 350);
    const batch = writeBatch(db);
    for (const m of chunk) {
      batch.update(doc(db, 'schools', school.id, 'marks', m.id), { academicYear: archiveYear });
    }
    await batch.commit();
  }

  // Process students in safe batches of 120 (max ~360 ops per batch)
  const chunkSize = 120;
  for (let i = 0; i < students.length; i += chunkSize) {
    const chunk = students.slice(i, i + chunkSize);
    const batch = writeBatch(db);

    for (const student of chunk) {
      const dec = decisions[student.id];
      const studentRef = doc(db, 'schools', school.id, 'students', student.id);
      const archiveRef = doc(db, 'schools', school.id, 'academic_archives', archiveYear, 'students', student.id);
      const currentStd = String(student.standard || '').replace(/^class\s*/i, '').trim();

      if (dec.action === 'promote') {
        const nextStd = getNextStandard(currentStd);
        if (nextStd === 'passed_out') {
          batch.set(
            archiveRef,
            buildArchiveRecord(school.id, student, archiveYear, 'passed_out', 'passed_out', 'ધોરણ 12 ઉત્તીર્ણ (Pass Out)'),
            { merge: true }
          );
          batch.delete(studentRef);
          passedOutCount++;
        } else {
          batch.set(
            archiveRef,
            buildArchiveRecord(school.id, student, archiveYear, 'promoted', nextStd, `ધો. ${currentStd} → ધો. ${nextStd}`),
            { merge: true }
          );
          batch.update(studentRef, {
            standard: nextStd,
            previousStandard: currentStd,
            academicYear: targetYear,
            promotionResult: 'promoted',
            lastPromotedAt: now,
            updatedAt: now,
          });
          promotedCount++;
        }
      } else if (dec.action === 'fail') {
        batch.set(
          archiveRef,
          buildArchiveRecord(school.id, student, archiveYear, 'detained', currentStd, `નાપાસ / તે જ ધોરણમાં (${currentStd})`),
          { merge: true }
        );
        batch.update(studentRef, {
          standard: currentStd,
          previousStandard: currentStd,
          academicYear: targetYear,
          promotionResult: 'detained',
          lastPromotedAt: now,
          updatedAt: now,
        });
        failedCount++;
      } else if (dec.action === 'dropbox') {
        batch.set(
          archiveRef,
          buildArchiveRecord(
            school.id,
            student,
            archiveYear,
            'dropout',
            'dropbox',
            dec.reasonNote || 'વાર્ષિક પ્રમોશન દરમિયાન ડ્રોપઆઉટ (Dropbox)'
          ),
          { merge: true }
        );

        const dropboxRef = doc(collection(db, 'dropbox'));
        const dropboxPayload = buildDropboxPayload(
          school,
          student,
          'dropout',
          archiveYear,
          dec.reasonNote || 'વાર્ષિક પ્રમોશન દરમિયાન ડ્રોપઆઉટ'
        );
        batch.set(dropboxRef, dropboxPayload);
        batch.delete(studentRef);
        dropboxCount++;
      }
    }

    await batch.commit();
  }

  // Clear draft and advance school's active academicYear label
  await deleteDoc(doc(db, 'schools', school.id, 'promotion_drafts', archiveYear)).catch(() => {});
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem(getDraftCacheKey(school.id, archiveYear));
    } catch {}
  }

  await updateDoc(doc(db, 'schools', school.id), {
    academicYear: targetYear,
    updatedAt: now,
  }).catch(() => {});

  return {
    promotedCount,
    passedOutCount,
    failedCount,
    dropboxCount,
    archivedYear: archiveYear,
    targetYear,
  };
}

// ============================================================================
// ALWAYS-ON TRANSFER & DROPOUT → GLOBAL DROPBOX
// ============================================================================

function buildDropboxPayload(
  school: School,
  student: Student,
  reason: DropboxReasonType,
  academicYear: string,
  reasonNote?: string,
  lcNumber?: string
): Omit<DropboxStudentRecord, 'id'> {
  const now = new Date().toISOString();
  return sanitizeForFirestore({
    studentId: student.id,
    studentName: student.studentName,
    standard: String(student.standard || '').replace(/^class\s*/i, '').trim(),
    section: student.section || student.division || '',
    grNumber: student.grNumber || '',
    rollNumber: student.rollNumber || '',
    dob: student.dob || '',
    doa: student.doa || '',
    gender: student.gender || '',
    caste: student.caste || '',
    bloodGroup: student.bloodGroup || '',
    fatherName: student.fatherName || '',
    motherName: student.motherName || '',
    contactNumber: student.contactNumber || student.mobileNumber || '',
    address: student.address || '',
    photoUrl: student.photoUrl || '',
    aadhaarNo: student.aadhaarNo || '',
    diseCode: student.diseCode || '',
    studentStateCode: student.studentStateCode || '',
    medium: student.medium || '',
    cwsnDisability: student.cwsnDisability || '',
    previousYearTotalDays: student.previousYearTotalDays ?? '',
    previousYearPresentDays: student.previousYearPresentDays ?? '',
    previousYearPercentage: student.previousYearPercentage ?? '',
    height: student.height ?? '',
    weight: student.weight ?? '',
    reason,
    reasonNote: reasonNote || (reason === 'transfer' ? 'અન્ય શાળામાં ટ્રાન્સફર (LC)' : 'શાળા છોડી દીધી (Dropout)'),
    lcNumber: lcNumber || '',
    academicYear: normalizeAcademicYear(academicYear),
    sourceSchoolId: school.id,
    sourceSchoolName: school.schoolName || '',
    sourceSchoolDise: school.diseCode || '',
    sourceSchoolDistrict: school.district || '',
    status: 'in_dropbox',
    createdAt: now,
    updatedAt: now,
  });
}

/**
 * Transfer or Dropout a single student → moves to Global /dropbox & archives their record under current academic year
 */
export async function sendStudentToDropbox(
  school: School,
  student: Student,
  reason: DropboxReasonType,
  options?: {
    reasonNote?: string;
    lcNumber?: string;
    academicYear?: string;
  }
): Promise<DropboxStudentRecord> {
  const yearKey = normalizeAcademicYear(options?.academicYear || student.academicYear || school.academicYear);
  const batch = writeBatch(db);

  const archiveRef = doc(db, 'schools', school.id, 'academic_archives', yearKey, 'students', student.id);
  batch.set(
    archiveRef,
    buildArchiveRecord(
      school.id,
      student,
      yearKey,
      reason,
      'dropbox',
      options?.reasonNote || (reason === 'transfer' ? 'શાળા બદલી (Transfer)' : 'ડ્રોપઆઉટ (Dropout)')
    ),
    { merge: true }
  );

  const dropboxRef = doc(collection(db, 'dropbox'));
  const payload = buildDropboxPayload(
    school,
    student,
    reason,
    yearKey,
    options?.reasonNote,
    options?.lcNumber
  );
  batch.set(dropboxRef, payload);

  const studentRef = doc(db, 'schools', school.id, 'students', student.id);
  batch.delete(studentRef);

  await batch.commit();

  return {
    id: dropboxRef.id,
    ...payload,
  };
}

/**
 * Fetch all active Dropbox students (status == 'in_dropbox') and filter by search query client-side
 * Single-field equality query ensures zero Firestore composite index issues on Web and Android APK.
 */
export async function searchGlobalDropbox(searchQuery: string): Promise<DropboxStudentRecord[]> {
  const colRef = collection(db, 'dropbox');
  const q = query(colRef, where('status', '==', 'in_dropbox'));
  const snap = await getDocs(q);

  const allInDropbox = snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<DropboxStudentRecord, 'id'>),
  }));

  allInDropbox.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

  const cleanQuery = searchQuery.trim().toLowerCase();
  if (!cleanQuery) return allInDropbox;

  return allInDropbox.filter((rec) => {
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
    return haystack.includes(cleanQuery);
  });
}

/**
 * Subscribe to students sent to Dropbox by the current school (Outbox history)
 */
export function subscribeToSchoolDropboxOutbox(
  schoolId: string,
  callback: (records: DropboxStudentRecord[]) => void
): () => void {
  const colRef = collection(db, 'dropbox');
  const q = query(colRef, where('sourceSchoolId', '==', schoolId));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<DropboxStudentRecord, 'id'>),
      }));
      list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      callback(list);
    },
    (err) => {
      console.warn('[DropboxOutbox] Subscription error:', err?.message || err);
    }
  );
}

/**
 * Import a student from Global Dropbox into the current school's active students list
 */
export async function importStudentFromDropbox(
  targetSchool: School,
  dropboxRecord: DropboxStudentRecord,
  options: {
    standard: string;
    section?: string;
    grNumber?: string;
    rollNumber?: string;
    doa?: string;
    academicYear?: string;
  }
): Promise<Student> {
  if (dropboxRecord.status !== 'in_dropbox') {
    throw new Error('આ વિદ્યાર્થી પહેલેથી જ અન્ય શાળા દ્વારા આયાત (Import) થઈ ચૂક્યો છે.');
  }

  const now = new Date().toISOString();
  const targetYear = normalizeAcademicYear(
    options.academicYear || targetSchool.academicYear || DEFAULT_CURRENT_ACADEMIC_YEAR
  );
  const newStudentRef = doc(collection(db, 'schools', targetSchool.id, 'students'));

  const newStudentData: Omit<Student, 'id'> = sanitizeForFirestore({
    schoolId: targetSchool.id,
    studentName: dropboxRecord.studentName,
    standard: String(options.standard || dropboxRecord.standard || '9').trim(),
    section: options.section?.trim() || '',
    division: options.section?.trim() || '',
    grNumber: options.grNumber?.trim() || '',
    rollNumber: options.rollNumber?.trim() || '',
    dob: dropboxRecord.dob || '',
    doa: options.doa?.trim() || now.split('T')[0],
    gender: dropboxRecord.gender || '',
    caste: dropboxRecord.caste || '',
    bloodGroup: dropboxRecord.bloodGroup || '',
    fatherName: dropboxRecord.fatherName || '',
    motherName: dropboxRecord.motherName || '',
    contactNumber: dropboxRecord.contactNumber || '',
    mobileNumber: dropboxRecord.contactNumber || '',
    address: dropboxRecord.address || '',
    photoUrl: dropboxRecord.photoUrl || '',
    aadhaarNo: dropboxRecord.aadhaarNo || '',
    diseCode: dropboxRecord.diseCode || '',
    studentStateCode: dropboxRecord.studentStateCode || '',
    medium: dropboxRecord.medium || '',
    cwsnDisability: dropboxRecord.cwsnDisability || '',
    previousYearTotalDays: dropboxRecord.previousYearTotalDays ?? '',
    previousYearPresentDays: dropboxRecord.previousYearPresentDays ?? '',
    previousYearPercentage: dropboxRecord.previousYearPercentage ?? '',
    height: dropboxRecord.height ?? '',
    weight: dropboxRecord.weight ?? '',
    academicYear: targetYear,
    transferredFromSchool: dropboxRecord.sourceSchoolName,
    transferredFromDise: dropboxRecord.sourceSchoolDise,
    transferredAt: now,
    createdAt: now,
    updatedAt: now,
  });

  const batch = writeBatch(db);
  batch.set(newStudentRef, newStudentData);
  batch.update(doc(db, 'dropbox', dropboxRecord.id), {
    status: 'imported',
    importedBySchoolId: targetSchool.id,
    importedBySchoolName: targetSchool.schoolName || '',
    importedBySchoolDise: targetSchool.diseCode || '',
    importedIntoStandard: String(options.standard || dropboxRecord.standard),
    importedAt: now,
    updatedAt: now,
  });

  await batch.commit();

  return {
    id: newStudentRef.id,
    ...newStudentData,
  };
}

/**
 * Recall / restore a student from Dropbox back into their source school (only if not yet imported elsewhere)
 */
export async function recallStudentFromDropbox(
  school: School,
  dropboxRecord: DropboxStudentRecord
): Promise<void> {
  if (dropboxRecord.sourceSchoolId !== school.id) {
    throw new Error('તમે ફક્ત તમારી શાળાના જ ડ્રોપબોક્સ વિદ્યાર્થીને પાછા લાવી શકો છો.');
  }
  if (dropboxRecord.status !== 'in_dropbox') {
    throw new Error('આ વિદ્યાર્થી અન્ય શાળાએ પહેલેથી આયાત કરી લીધો હોવાથી પાછો લાવી શકાતો નથી.');
  }

  const now = new Date().toISOString();
  const restoreRef = doc(db, 'schools', school.id, 'students', dropboxRecord.studentId || doc(collection(db, 'schools', school.id, 'students')).id);
  const restoredStudent: Omit<Student, 'id'> = sanitizeForFirestore({
    schoolId: school.id,
    studentName: dropboxRecord.studentName,
    standard: dropboxRecord.standard,
    section: dropboxRecord.section || '',
    division: dropboxRecord.section || '',
    grNumber: dropboxRecord.grNumber || '',
    rollNumber: dropboxRecord.rollNumber || '',
    dob: dropboxRecord.dob || '',
    doa: dropboxRecord.doa || '',
    gender: dropboxRecord.gender || '',
    caste: dropboxRecord.caste || '',
    bloodGroup: dropboxRecord.bloodGroup || '',
    fatherName: dropboxRecord.fatherName || '',
    motherName: dropboxRecord.motherName || '',
    contactNumber: dropboxRecord.contactNumber || '',
    mobileNumber: dropboxRecord.contactNumber || '',
    address: dropboxRecord.address || '',
    photoUrl: dropboxRecord.photoUrl || '',
    aadhaarNo: dropboxRecord.aadhaarNo || '',
    diseCode: dropboxRecord.diseCode || '',
    studentStateCode: dropboxRecord.studentStateCode || '',
    medium: dropboxRecord.medium || '',
    cwsnDisability: dropboxRecord.cwsnDisability || '',
    academicYear: normalizeAcademicYear(dropboxRecord.academicYear || school.academicYear),
    createdAt: dropboxRecord.createdAt || now,
    updatedAt: now,
  });

  const batch = writeBatch(db);
  batch.set(restoreRef, restoredStudent, { merge: true });
  batch.delete(doc(db, 'dropbox', dropboxRecord.id));
  await batch.commit();
}
