export type SchoolStatus = 'pending' | 'approved' | 'rejected' | 'inactive';

export interface School {
  id: string; // Firebase Auth UID
  ownerUid: string; // Must match auth.currentUser.uid
  schoolName: string;
  diseCode: string; // 11-digit Gujarat DISE Code
  district: string;
  status?: SchoolStatus; // defaults to 'approved' for legacy schools, 'pending' for new registrations
  createdAt: string;
  updatedAt?: string;
  // Extended School Profile Information
  address?: string;
  pincode?: string;
  village?: string;
  taluka?: string;
  schoolType?: string; // 'માધ્યમિક' | 'ઉચ્ચતર માધ્યમિક' | 'પ્રાથમિક' | 'સંયુક્ત'
  medium?: string; // 'ગુજરાતી' | 'અંગ્રેજી' | 'હિન્દી'
  principalName?: string;
  principalPhone?: string;
  contactEmail?: string;
  contactPhone?: string;
  establishedYear?: string;
  logoUrl?: string;
  academicYear?: string; // e.g. '૨૦૨૬–૨૭' or '2026-2027'
  password?: string; // Stored securely for school credentials
  temporaryPassword?: string; // Admin-issued temporary password
  mustResetPassword?: boolean; // Set to true when temporary password is issued
  temporaryPasswordCreatedAt?: string;
  admissionSettings?: SchoolAdmissionSettings;
  dailyNewsEnabled?: boolean; // Toggle for students to see 5 AM Daily News
  dailyPrashnotariEnabled?: boolean; // Toggle for students to see 1 PM Daily Q&A (20 Questions)
  dailyJanvaJevuEnabled?: boolean; // Toggle for students to see 1 PM Daily Interesting Facts (12 Facts)
  dailyAbhivyaktiEnabled?: boolean; // Toggle for students to see Daily Abhivyakti (Assembly Ideas & AI)
  dailySuvicharEnabled?: boolean; // Toggle for students to see Daily Suvichar
  dailyPresentationEnabled?: boolean; // Toggle for Presentation mode
}

export type NewsCategory = 'kutch' | 'gujarat' | 'india' | 'world' | 'science_education' | 'sports';

export interface NewsItem {
  id: string;
  category: NewsCategory;
  categoryLabel: string;
  location?: string; // વિસ્તાર / શહેર / જિલ્લો (e.g. અમદાવાદ, કચ્છ (ભુજ), ગાંધીનગર)
  headline: string;
  summary: string;
  impact?: string;
  sourceDate?: string;
  source?: string;
}

export interface DailyNewsBulletin {
  id: string; // YYYY-MM-DD
  editionDate: string;
  dateKey: string;
  cycleTime: string;
  nextCycleTime: string;
  nextUpdateTimeTimestamp: number;
  items: NewsItem[];
  allLiveItems?: NewsItem[];
  morningPrayerShloka?: string;
}

export interface JanvaJevuQuestion {
  id: string;
  questionNumber: number;
  question: string;
  answer: string;
  explanation?: string;
  subject: string;
  classStandard: '9' | '10' | '11' | '12' | 'general';
  isWeeklyCoreRevision?: boolean;
}

// Alias for clarity
export type PrashnotariQuestion = JanvaJevuQuestion;

export interface DailyJanvaJevuBulletin {
  id: string; // YYYY-MM-DD
  editionDate: string;
  dateKey: string;
  cycleTime: string;
  nextCycleTime: string;
  nextUpdateTimeTimestamp: number;
  questions: JanvaJevuQuestion[];
  suvichar?: string;
}

export type DailyPrashnotariBulletin = DailyJanvaJevuBulletin;

/**
 * 12 Daily Interesting Facts (Std 9 to 12) - Updated daily at 1:00 PM
 */
export interface DailyInterestingFact {
  id: string;
  factNumber: number;
  title: string;
  fact: string;
  category: string;
  whyItMatters?: string;
  relatedClass?: string;
}

export interface DailyInterestingFactsBulletin {
  id: string; // YYYY-MM-DD
  editionDate: string;
  dateKey: string;
  cycleTime: string;
  nextCycleTime: string;
  nextUpdateTimeTimestamp: number;
  facts: DailyInterestingFact[];
  dailyMotto?: string;
}

/**
 * Daily Abhivyakti - 5 Minute School Prayer Assembly Presentation Ideas & AI Coach
 */
export interface DailyAbhivyaktiIdea {
  id: string;
  title: string;
  category:
    | 'music_dhol'
    | 'ekpatriya_abhinay'
    | 'mimicry'
    | 'hindi_dialogue'
    | 'ramat'
    | 'koydo_ukhana'
    | 'varta'
    | 'mahan_purush'
    | 'dance'
    | 'kavya_pathan'
    | 'gyan_science';
  categoryLabel: string;
  duration: string;
  targetAudience: string;
  summary: string;
  timeBreakdown?: {
    timeRange: string;
    activity: string;
  }[];
  fullScript: string;
  deliveryTips: string;
  keyPropsOrRequirements?: string;
  aiGenerated?: boolean;
}

export interface DailyAbhivyaktiBulletin {
  id: string;
  editionDate: string;
  dateKey: string;
  cycleTime: string;
  ideas: DailyAbhivyaktiIdea[];
}

export interface DailySuvicharItem {
  id: string;
  thought: string; // The inspiring quote / thought
  authorOrSource: string; // Personality or source
  explanation: string; // વિસ્તૃત સમજૂતી (Speech / Explanation)
  example: string; // વ્યવહારિક ઉદાહરણ (Real-Life Example)
  moralValue: string; // પાયાનું મૂલ્ય (Moral Value)
  keyPoints?: string[]; // સભા વક્તવ્ય માટેના મુખ્ય મુદ્દાઓ
}

export interface DailySuvicharBulletin {
  id: string; // YYYY-MM-DD
  editionDate: string;
  dateKey: string;
  cycleTime: string;
  suvichar: DailySuvicharItem;
}

export interface SchoolAdmissionSettings {
  isOpen: boolean; // whether admission is currently open
  mode: 'open' | 'closed' | 'date_range';
  startDate?: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD (optional, if omitted open indefinitely)
  instructions?: string; // Instructions for parents/students
  allowedStandards?: string[]; // e.g. ['9', '10', '11', '12']
  updatedAt?: string;
}

export interface AdmissionApplication {
  id: string;
  schoolId: string;
  schoolDiseCode: string;
  schoolName: string;
  studentName: string; // As written in LC
  photoUrl?: string; // Base64 compressed photo
  admissionStandard: string; // 9, 10, 11, 12
  childUid: string; // 18-digit UDISE child UID / Student DISE (Required)
  dob: string; // Birthdate YYYY-MM-DD or DD/MM/YYYY (Required)
  motherName: string; // Mata nu naam
  gender: 'Boy' | 'Girl' | 'Other' | string;
  bloodGroup: string; // A+, A-, B+, B-, O+, O-, AB+, AB-, 'ખબર નથી' / "Don't know"
  category: 'OBC' | 'SC' | 'ST' | 'Others' | string;
  contactNumber: string; // Vaalina nambar (10 digits)
  address: string;
  // Academic & Physical details
  previousYearTotalDays?: string | number; // Gaya varshna Hajar divas: __ mathi ___ (kull divas)
  previousYearPresentDays?: string | number; // Gaya varshna Hajar divas: hajar divas
  previousYearPercentage?: string | number; // Gaya varshna Taka
  height?: string | number; // Height in cm
  weight?: string | number; // Weight in kg
  // Status and processing
  status: 'pending' | 'approved' | 'rejected';
  admissionDate?: string; // Entered by school on acceptance (DOA)
  createdStudentId?: string; // ID of student created upon acceptance
  rejectionReason?: string;
  createdAt: string;
  updatedAt?: string;
  reviewedAt?: string;
}

export interface AdminRecord {
  id: string;
  role: 'admin';
  createdAt?: string;
}

export type AllowedStandard = '9' | '10' | '11' | '12';

export interface Student {
  id: string;
  schoolId: string; // Belongs to specific School UID
  studentName: string; // Name (As in GR)
  standard: AllowedStandard | string; // Allowed standards: 9, 10, 11, 12
  createdAt: string;
  updatedAt?: string;
  // Student Master Information fields
  diseCode?: string; // School DISE Code
  grNumber?: string; // GR No. (Searchable, unique school register no.)
  section?: string; // Section (વર્ગ / સેક્શન દા.ત. A, B, C)
  division?: string; // Legacy alias for section
  stream?: 'general' | 'science' | string; // સામાન્ય / વિજ્ઞાન પ્રવાહ
  rollNumber?: string; // Roll No.
  dob?: string; // Date of Birth (જન્મ તારીખ)
  doa?: string; // Date of Admission (પ્રવેશ તારીખ)
  address?: string; // Residential Address (સરનામું)
  motherName?: string; // Mother Name (માતાનું નામ)
  fatherName?: string; // Father Name (પિતાનું નામ)
  gender?: 'Boy' | 'Girl' | 'Other' | string; // Gender (જાતિ)
  caste?: string; // Caste / Category (દા.ત. General, SEBC, SC, ST)
  bloodGroup?: string; // Blood Group (A+, B+, O+, etc.)
  photoUrl?: string; // Student Photo (Base64 / URL)
  contactNumber?: string; // Mobile / Parent Contact Number
  mobileNumber?: string; // Alias for contact number
  fatherOccupation?: string; // Father's Occupation
  motherOccupation?: string; // Mother's Occupation
  placeOfBirth?: string; // Place of Birth (જન્મ સ્થળ)
  aadhaarNo?: string; // Aadhaar / Unique ID (Securely handled)
  studentId?: string; // Student ID
  academicYear?: string;
  studentStateCode?: string; // Col 61 in UDISE+ / AadhaarUID in CTS
  cwsnDisability?: string; // Disability details from Col 22, 23-25
  medium?: string; // Medium of instruction from Col 43
  // Extended Academic History & Physical Details (Admissions & UDISE+)
  previousYearTotalDays?: string | number; // ગત વર્ષના કુલ શાળા દિવસો
  previousYearPresentDays?: string | number; // ગત વર્ષના હાજર દિવસો
  previousYearPercentage?: string | number; // ગત વર્ષના ટકા
  height?: string | number; // ઊંચાઈ (cm)
  weight?: string | number; // વજન (kg)
  admissionApplicationId?: string; // Linked online admission application if admitted via portal
  previousStandard?: string;
  promotionResult?: 'promoted' | 'detained' | 'passed_out';
  lastPromotedAt?: string;
  transferredFromSchool?: string;
  transferredFromDise?: string;
  transferredAt?: string;
}

export interface Staff {
  id: string;
  schoolId: string;
  fullName: string;
  designation: string; // e.g. 'આચાર્ય (વર્ગ–2)', 'આચાર્ય (ઇન્ચાર્જ)', 'શિક્ષણ સહાયક', 'મદદનીશ શિક્ષક', 'Gyan Sahayak', 'Para Teacher', 'પટાવાળા', 'ક્લાર્ક', 'સફાઈ કર્મચારી', 'ચોકીદાર', 'Others'
  category?: 'teaching' | 'non_teaching'; // શૈક્ષણિક અથવા બિન-શૈક્ષણિક સ્ટાફ
  section?: 'માધ્યમિક' | 'ઉચ્ચતર માધ્યમિક' | string; // વિભાગ (Section / Department)
  vibhag?: 'માધ્યમિક' | 'ઉચ્ચતર માધ્યમિક' | string; // Alias for section (વિભાગ)
  subject?: string;
  qualification?: string;
  dob?: string;
  serviceJoiningDate?: string; // ખાતામાં દાખલ તારીખ (Date of Joining Department/Service)
  schoolJoiningDate?: string; // આ શાળામાં દાખલ તારીખ (Date of Joining This School)
  joiningDate?: string; // Legacy fallback
  mobile?: string;
  email?: string;
  address?: string;
  photoUrl?: string;
  bloodGroup?: string;
  // Teaching Specific Codes
  teacherCode?: string; // શિક્ષક કોડ (Teacher Code)
  hrpnNumber?: string; // HRPN નંબર (HRPN Number - Optional)
  // Aadhaar & Identity
  aadhaarNumber?: string; // આધાર કાર્ડ નંબર (12 digits)
  panNumber?: string; // PAN કાર્ડ નંબર
  // Bank details
  bankName?: string; // બેંકનું નામ
  bankAccountNo?: string; // બેંક ખાતા નંબર
  bankIfsc?: string; // IFSC કોડ
  bankBranch?: string; // શાખા (Branch)
  createdAt: string;
  updatedAt?: string;
}

export type RecognizedExamId = 'ekam_kasoti_1' | 'pratham_pariksha' | 'dwitiya_pariksha' | 'varshik_pariksha';

export interface ExamInfo {
  id: RecognizedExamId | string;
  titleGujarati: string;
  titleEnglish: string;
  standard: AllowedStandard | string;
  defaultMaxMarks: number;
  academicYear: string;
}

export interface SubjectSection {
  id: string;
  name: string; // e.g. "Section A", "વિભાગ A", "પ્રશ્ન ૧"
  label?: string; // Short code e.g. "Sec A"
  description?: string;
  maxMarks?: number | null; // Optional: if null/undefined, not specified yet (does NOT equal 0)
}

export interface StandardSubject {
  id: string;
  standard: AllowedStandard;
  subjectName: string;
  gujaratiName?: string;
  englishName?: string;
  totalMarks?: number | null;
  sections: SubjectSection[];
  isCustom?: boolean;
  schoolId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface SubjectMark {
  subjectName: string;
  marksObtained: number;
  maxMarks: number;
  grade?: string;
}

export interface MarkRecord {
  id: string;
  schoolId: string; // Belongs to specific School UID
  studentId: string;
  studentName: string;
  grNumber?: string;
  rollNumber?: string;
  standard: AllowedStandard | string; // '9' | '10' | '11' | '12'
  division?: string;
  examId?: string; // e.g. 'first_exam', 'second_exam', 'siddhi_krupa_grace'
  examType: string; // 'એકમ કસોટી – 1' | 'પ્રથમ પરીક્ષા' | 'દ્વિતીય પરીક્ષા' | 'વાર્ષિક પરીક્ષા'
  academicYear: string; // e.g. '૨૦૨૬–૨૭'
  subjectId?: string; // e.g. 'gujarati', 'maths'
  subjectName?: string;
  questionMarks?: Record<string, number>; // section/questionId -> marks
  subjects?: SubjectMark[];
  totalObtained: number;
  totalMax: number;
  percentage?: number;
  overallGrade?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface AuthState {
  user: { uid: string; email: string | null } | null;
  school: School | null;
  loading: boolean;
  error: string | null;
}

export interface PasswordResetRequest {
  id?: string;
  diseCode: string;
  schoolName?: string;
  contactNumber?: string;
  status: 'pending' | 'resolved' | 'rejected';
  createdAt: string;
  resolvedAt?: string;
  adminNotes?: string;
}

export interface RegisteredSchoolInfo {
  id: string;
  schoolName: string;
  diseCode: string;
  principalName?: string;
  principalPhone?: string;
  contactPhone?: string;
  contactEmail?: string;
  district?: string;
  taluka?: string;
  village?: string;
  address?: string;
}

export interface StudentUidConflict {
  studentId?: string;
  studentUid: string;
  studentName: string;
  standard: string;
  grNumber?: string;
  registeredSchoolId: string;
  registeredSchool: RegisteredSchoolInfo;
}

export interface ParentMessageRecipient {
  studentId: string;
  studentName: string;
  standard: string;
  grNumber?: string;
  rollNumber?: string;
  section?: string;
  parentName?: string;
  parentPhone: string;
  messageText: string;
  status: 'pending' | 'sent' | 'skipped' | 'no_phone';
  sentAt?: string;
  examScore?: {
    obtainedMarks: number;
    totalMarks: number;
    percentage: number;
    grade?: string;
    statusText?: string;
    subjectsSummary?: string;
  };
}

export interface ParentBroadcastRecord {
  id?: string;
  schoolId: string;
  broadcastType: 'exam_result' | 'general_notice';
  title: string;
  examId?: string;
  examType?: string;
  standard?: string;
  totalRecipients: number;
  sentCount: number;
  createdAt: string;
  previewMessage: string;
}

export * from './onlineExam';

export interface StorageCategoryItem {
  count: number;
  bytes: number;
  formatted: string;
}

export interface SchoolStorageBreakdown {
  students: StorageCategoryItem;
  marks: StorageCategoryItem;
  exams: StorageCategoryItem & { questionsCount?: number };
  staff: StorageCategoryItem;
  subjects: StorageCategoryItem;
  certificates: StorageCategoryItem;
  examAttempts: StorageCategoryItem;
  reports: StorageCategoryItem;
  profile: { bytes: number; formatted: string };
}

export interface SchoolStorageData {
  schoolId: string;
  schoolName: string;
  diseCode: string;
  district: string;
  status: SchoolStatus;
  totalBytes: number;
  formattedStorage: string;
  totalDocs: number;
  percentageOfTotal: number;
  breakdown: SchoolStorageBreakdown;
  lastCalculatedAt: string;
}

export interface SchoolsStorageSummary {
  totalServerStorageBytes: number;
  formattedTotalStorage: string;
  totalServerDocs: number;
  averageStoragePerSchool: string;
  schoolCount: number;
  highestStorageSchool?: {
    schoolId: string;
    schoolName: string;
    diseCode: string;
    bytes: number;
    formatted: string;
  };
  calculatedAt: string;
}

export interface NativeAndroidBridge {
  isAndroidApp: () => boolean;
  printHtml: (html: string, jobName: string) => void;
  print?: () => void;
  saveBase64Pdf: (base64Data: string, filename: string, mimeType: string) => void;
  downloadBase64Pdf?: (base64Data: string, filename: string, mimeType: string) => void;
  shareBase64Pdf?: (base64Data: string, filename: string, mimeType: string, shareText?: string) => void;
  hasNotificationPermission: () => boolean;
  requestNotificationPermission: () => void;
  openNotificationSettings: () => void;
  showNativeNotification: (title: string, body: string, type: string) => void;
  scheduleAllRoutineAlarms?: () => void;
  syncAutoNotificationSchedule?: (configJson: string) => void;
  isBatteryOptimizationIgnored?: () => boolean;
  requestDisableBatteryOptimization?: () => void;
  saveStudentSession?: (sessionJson: string) => void;
  getStudentSession?: () => string | null;
  clearStudentSession?: () => void;
}

export type NotificationTargetType = 'all' | 'school' | 'admin' | 'student';

export type AppNotificationCategory =
  | 'daily_news'
  | 'daily_knowledge'
  | 'daily_evening'
  | 'exam_scheduled'
  | 'exam_reminder_5min'
  | 'exam_result'
  | 'school_approval'
  | 'password_reset'
  | 'admission_update'
  | 'birthday'
  | 'general_notice'
  | 'github_update';

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  targetType: NotificationTargetType;
  targetId?: string; // studentId or schoolId or 'admin'
  schoolId?: string;
  schoolName?: string;
  studentName?: string;
  standard?: string;
  category: AppNotificationCategory;
  createdAt: string;
  timestamp: number;
  read?: boolean;
  actionUrl?: string;
  actionTab?: string;
  iconUrl?: string;
  metadata?: Record<string, any>;
}

export interface ExamReleaseConfig {
  id: string; // e.g. `${standard}_${examId}`
  schoolId: string;
  standard: string; // '9' | '10' | '11' | '12'
  examId: string; // 'first_exam' | 'second_exam' | 'annual_exam' | 'prelim' | 'board_exam'
  examName: string;
  isWholeExamReleased: boolean;
  releasedSubjectIds: string[]; // List of subject IDs released individually
  releasedAt?: string;
  subjectReleasedAt?: Record<string, string>; // subjectId -> ISO string
  updatedAt?: string;
}

// Outward Letter (જાવક પત્ર) Interfaces
export interface OutwardLetterSettings {
  letterheadUrl?: string; // Base64 data URL or uploaded image URL of A4 PNG letterhead
  topMarginMm?: number; // Distance in mm from top of A4 to start letter text (default ~48mm for pre-printed letterhead)
  bottomMarginMm?: number; // Distance in mm from bottom of A4 for footer (default ~25mm)
  leftMarginMm?: number; // Left margin in mm (default 20mm)
  rightMarginMm?: number; // Right margin in mm (default 20mm)
  principalSignUrl?: string; // Base64 or URL of transparent signature image
  principalSignWidthMm?: number; // Width of sign in mm on A4 (e.g. 20mm to 80mm, default 38mm)
  principalName?: string; // Name of principal / signatory
  principalDesignation?: string; // Designation e.g. "આચાર્યશ્રી"
  stampUrl?: string; // Optional school stamp image
  outwardPrefix?: string; // Prefix e.g. "સ.હા.લા/૨૦૨૬/" or "શાળા/જાવક/૨૦૨૬-૨૭/"
  outwardStartingNumber?: number; // Starting sequence counter (default 1)
  outwardPadDigits?: number; // Padding digits (default 3 for 001 / ૦૦૧)
  currentOutwardNumber?: number; // Auto increment counter
  digitFormat?: 'gujarati' | 'english'; // Option for Gujarati (૧, ૨, ૩) or English (1, 2, 3) digits
  showSignatoryName?: boolean; // Whether to display principal name text below signature (default true)
  showSignatoryDesignation?: boolean; // Whether to display designation text below signature (default true)
  showSchoolNameInSign?: boolean; // Whether to display school name below signature (default false)
}

export interface OutwardLetter {
  id: string; // Unique doc ID
  schoolId: string;
  outwardNumber: string; // જાવક નંબર (e.g. "શાળા/જાવક/૨૦૨૬-૨૭/૧૨૫")
  letterDate: string; // તારીખ (YYYY-MM-DD or DD/MM/YYYY)
  recipientDesignation?: string; // હોદ્દેદારશ્રી (દા.ત. "જિલ્લા શિક્ષણાધિકારીશ્રી,")
  recipientOffice?: string; // કચેરી (દા.ત. "જિલ્લા શિક્ષણાધિકારીશ્રીની કચેરી,")
  recipientAddress?: string; // સરનામું (દા.ત. "બહુમાળી ભવન, ભુજ - કચ્છ.")
  recipientName: string; // મેળવનાર પ્રાથમિક નામ / હોદ્દો (દા.ત. "જિલ્લા શિક્ષણાધિકારીશ્રી,")
  subject: string; // વિષય
  reference?: string; // સંદર્ભ (optional)
  content: string; // પત્રનું મુખ્ય લખાણ (Body text / paragraphs)
  copyTo?: string[]; // નકલ રવાના (optional)
  signatoryName?: string; // સહી કરનારનું નામ
  signatoryDesignation?: string; // સહી કરનારનો હોદ્દો
  digitFormat?: 'gujarati' | 'english'; // Format of digits used for this letter
  includeSignByDefault?: boolean;
  createdAt: string;
  updatedAt?: string;
}

declare global {
  interface Window {
    AndroidBridge?: NativeAndroidBridge;
  }
}

// ============================================================================
// PROMOTION, TRANSFER & GLOBAL DROPBOX INTERFACES
// ============================================================================

export type PromotionActionType = 'promote' | 'fail' | 'dropbox';

export interface PlatformPromotionSettings {
  id: string; // 'promotion'
  isPromotionEnabled: boolean; // Admin ON/OFF switch (Transfer & Dropbox always stay ON)
  currentAcademicYear: string; // Default '2026-27'
  targetAcademicYear: string; // Default '2027-28'
  noticeMessage?: string;
  updatedAt: string;
  updatedBy?: string;
}

// ============================================================================
// ADMIN AUTO-NOTIFICATION SCHEDULE CONFIGURATION
// ============================================================================

export type AutoNotificationSlotId =
  | 'morning_news'
  | 'afternoon_knowledge'
  | 'evening_bulletin'
  | 'birthday_alert'
  | 'exam_reminder';

export interface AutoNotificationSlotConfig {
  id: AutoNotificationSlotId;
  label: string;
  description: string;
  title: string;
  body: string;
  enabled: boolean;
  time: string; // HH:MM in 24-hour IST format (e.g. '06:00', '14:00', '18:00')
  hasTimePicker: boolean;
  nativeSlotKey?: 'morning_06am' | 'afternoon_02pm' | 'evening_06pm';
  category: 'daily' | 'birthday' | 'exam' | 'general';
}

export interface PlatformAutoNotificationSettings {
  id: string; // 'auto_notifications'
  slots: Record<AutoNotificationSlotId, AutoNotificationSlotConfig>;
  updatedAt: string;
  updatedBy?: string;
}

export interface StudentPromotionDecision {
  studentId: string;
  action: PromotionActionType;
  fromStandard: string;
  toStandard: string; // Next standard (e.g. '10'), same standard for 'fail', 'passed_out' for Std 12 promote, or 'dropbox'
  reasonNote?: string;
  updatedAt: string;
}

export interface PromotionDraft {
  id: string; // e.g. '2026-27'
  schoolId: string;
  academicYear: string;
  decisions: Record<string, StudentPromotionDecision>;
  updatedAt: string;
}

export type DropboxReasonType = 'transfer' | 'dropout';

export interface DropboxStudentRecord {
  id: string;
  // Core Student Snapshot
  studentId: string;
  studentName: string;
  standard: string; // Last studied standard
  section?: string;
  grNumber?: string;
  rollNumber?: string;
  dob?: string;
  doa?: string;
  gender?: string;
  caste?: string;
  bloodGroup?: string;
  fatherName?: string;
  motherName?: string;
  contactNumber?: string;
  address?: string;
  photoUrl?: string;
  aadhaarNo?: string;
  diseCode?: string;
  studentStateCode?: string; // 18-digit UDISE Child UID
  medium?: string;
  cwsnDisability?: string;
  previousYearTotalDays?: string | number;
  previousYearPresentDays?: string | number;
  previousYearPercentage?: string | number;
  height?: string | number;
  weight?: string | number;

  // Dropbox / Transfer Metadata
  reason: DropboxReasonType;
  reasonNote?: string;
  lcNumber?: string;
  academicYear: string; // e.g. '2026-27'
  sourceSchoolId: string;
  sourceSchoolName: string;
  sourceSchoolDise: string;
  sourceSchoolDistrict?: string;
  status: 'in_dropbox' | 'imported';

  // Claim / Import Tracking
  importedBySchoolId?: string;
  importedBySchoolName?: string;
  importedBySchoolDise?: string;
  importedIntoStandard?: string;
  importedAt?: string;

  createdAt: string;
  updatedAt: string;
}

export interface AcademicArchiveStudentRecord {
  id: string;
  studentId: string;
  schoolId: string;
  academicYear: string; // e.g. '2026-27'
  studentName: string;
  standard: string;
  section?: string;
  grNumber?: string;
  rollNumber?: string;
  dob?: string;
  gender?: string;
  fatherName?: string;
  motherName?: string;
  contactNumber?: string;
  diseCode?: string;
  studentStateCode?: string;
  outcome: 'promoted' | 'detained' | 'passed_out' | 'transfer' | 'dropout' | 'snapshot';
  nextStandard?: string;
  outcomeNote?: string;
  archivedAt: string;
  snapshot: Partial<Student>;
}


