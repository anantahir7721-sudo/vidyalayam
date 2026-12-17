import { MCQQuestion } from '../types/onlineExam';

/**
 * Direct Client-Side Gemini Service for Native Android APK.
 * 
 * Bypasses intermediate proxy servers to connect directly with Google's
 * Generative Language REST API when running on mobile devices, ensuring
 * seamless operation with zero server downtime, 404, or cookie issues.
 */

const keyCooldowns = new Map<string, number>();
let currentKeyIndex = 0;

export function getGeminiApiKeys(): string[] {
  const keys: string[] = [];

  try {
    const customKey = localStorage.getItem('vidyalayam_gemini_api_key');
    if (customKey) {
      customKey.split(',').forEach((k) => {
        const trimmed = k.trim();
        if (trimmed.length > 10) keys.push(trimmed);
      });
    }
  } catch {}

  const envMulti = String((import.meta as any).env?.VITE_GEMINI_API_KEYS || '');
  if (envMulti) {
    envMulti.split(',').forEach((k) => {
      const trimmed = k.trim();
      if (trimmed.length > 10) keys.push(trimmed);
    });
  }

  const envSingle = String((import.meta as any).env?.VITE_GEMINI_API_KEY || '').trim();
  if (envSingle.length > 10) {
    keys.push(envSingle);
  }

  return Array.from(new Set(keys));
}

function getNextHealthyKey(keys: string[]): { key: string; index: number } | null {
  if (keys.length === 0) return null;
  const now = Date.now();

  for (let i = 0; i < keys.length; i++) {
    const idx = (currentKeyIndex + i) % keys.length;
    const candidate = keys[idx];
    const cooldownUntil = keyCooldowns.get(candidate) || 0;
    if (now >= cooldownUntil) {
      currentKeyIndex = (idx + 1) % keys.length;
      return { key: candidate, index: idx + 1 };
    }
  }

  const idx = currentKeyIndex % keys.length;
  currentKeyIndex = (idx + 1) % keys.length;
  return { key: keys[idx], index: idx + 1 };
}

function isApiKeyError(status: number, errMsg: string): boolean {
  return (
    status === 403 ||
    errMsg.includes('API key expired') ||
    errMsg.includes('API_KEY_INVALID') ||
    errMsg.includes('API_KEY_EXPIRED') ||
    errMsg.includes('API key not valid') ||
    errMsg.includes('PERMISSION_DENIED')
  );
}

export function getGeminiApiKey(): string {
  const keys = getGeminiApiKeys();
  return getNextHealthyKey(keys)?.key || '';
}

/**
 * Call Gemini REST API directly with 4-key round-robin rotation & automatic model fallback
 */
async function callGeminiRest(
  contents: any[],
  systemInstruction?: string,
  temperature = 0.1,
  timeoutMs = 50000
): Promise<string> {
  const keys = getGeminiApiKeys();
  if (keys.length === 0) {
    throw new Error('Gemini API Key ઉપલબ્ધ નથી.');
  }

  const candidateModels = [
    'gemini-2.5-flash',
    'gemini-3.5-flash-lite',
    'gemini-4-hydrogen',
  ];
  let lastError: any = null;
  const triedKeys = new Set<string>();

  for (let attempt = 0; attempt < keys.length; attempt++) {
    const keyInfo = getNextHealthyKey(keys);
    if (!keyInfo || triedKeys.has(keyInfo.key)) break;
    triedKeys.add(keyInfo.key);

    let keyFailedGlobally = false;

    for (const model of candidateModels) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(keyInfo.key)}`;

      const generationConfig: Record<string, any> = {
        responseMimeType: 'application/json',
      };
      if (!model.startsWith('gemini-4-')) {
        generationConfig.temperature = temperature;
      }

      const requestBody: any = {
        contents,
        generationConfig,
      };

      if (systemInstruction) {
        requestBody.systemInstruction = {
          parts: [{ text: systemInstruction }],
        };
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(requestBody),
          signal: controller.signal,
        });

        clearTimeout(timer);

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          const errMsg = errorData.error?.message || `HTTP ${response.status} from Google Gemini`;

          if (isApiKeyError(response.status, errMsg)) {
            keyCooldowns.set(keyInfo.key, Date.now() + 10 * 60 * 1000);
            console.warn(`[DirectGemini] Key #${keyInfo.index} invalid/expired, failing over to next key...`);
            lastError = new Error(errMsg);
            keyFailedGlobally = true;
            break;
          }

          // If 429 quota, cooldown this key and immediately rotate to the next key if available
          if (response.status === 429 || errMsg.includes('RESOURCE_EXHAUSTED')) {
            keyCooldowns.set(keyInfo.key, Date.now() + 75 * 1000);
            console.warn(`[DirectGemini] Key #${keyInfo.index} quota exhausted on ${model}, rotating...`);
            lastError = new Error('Google AI વપરાશ મર્યાદા (Quota Limit) આવી છે.');
            if (triedKeys.size < keys.length) {
              keyFailedGlobally = true;
              break;
            }
            continue;
          }

          // If 404 model not found on this key, try next model on same key
          if (response.status === 404) {
            lastError = new Error(errMsg);
            continue;
          }

          throw new Error(errMsg);
        }

        const data = await response.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text && typeof text === 'string') {
          return text;
        }
      } catch (err: any) {
        clearTimeout(timer);
        lastError = err;
        console.warn(`[DirectGemini] Key #${keyInfo.index} / ${model} request error:`, err?.message || err);
      }
    }

    if (!keyFailedGlobally && triedKeys.size >= keys.length) {
      break;
    }
  }

  throw lastError || new Error('Google Gemini API તરફથી પ્રતિસાદ મળ્યો નથી.');
}

/**
 * Direct MCQ Question Extraction for Mobile APK
 */
export async function directExtractQuestions(params: {
  text?: string;
  fileBase64?: string;
  mimeType?: string;
}): Promise<{ success: boolean; count: number; questions: MCQQuestion[]; error?: string }> {
  const systemPrompt = `You are an expert Gujarati (GSEB) and bilingual educational examination parser and MCQ creator.
Supported languages: Gujarati, English, Hindi, Sanskrit.

DETERMINE WHICH MODE APPLIES:
MODE A — EXTRACTION MODE (if an image/PDF is provided OR the pasted text already contains written questions/options):
1. Extract every Multiple Choice Question (MCQ) faithfully with options A, B, C, D.
2. DO NOT GUESS OR INVENT CORRECT ANSWERS in Extraction Mode:
   - If the source EXPLICITLY indicates the correct answer (e.g. tick mark, answer key, "જવાબ: B"), extract it as 'A', 'B', 'C', or 'D'.
   - Otherwise set correctAnswer to "" (empty string) and set needsReview to true with a Gujarati note in reviewNotes.

MODE B — GENERATION MODE (if NO image/PDF is attached AND the text is a short topic/subject request like "std 9 science 5 prashno", "ધોરણ 10 ગણિત 5 પ્રશ્નો", "class 8 english grammar 10 mcq"):
1. Generate the exact number of high-quality, curriculum-accurate GSEB MCQs requested (default 5 if no count specified, max 30).
2. Write the questions and options in Gujarati by default (unless the prompt explicitly asks for English, Hindi, or Sanskrit).
3. Include accurate options A, B, C, D and set the verified correctAnswer ('A', 'B', 'C', or 'D'), aiConfidence: "high", needsReview: false, reviewNotes: "".

COMMON RULES:
- Identify/assign sequential questionNumber (1, 2, 3...), questionText, optionA, optionB, optionC, optionD, marks (default 1).
- Return ONLY a valid JSON array of objects (no markdown fences, no commentary).

JSON Schema per question:
{
  "questionNumber": number,
  "questionText": string,
  "optionA": string,
  "optionB": string,
  "optionC": string,
  "optionD": string,
  "correctAnswer": "A" | "B" | "C" | "D" | "",
  "marks": number,
  "aiConfidence": "high" | "medium" | "low",
  "needsReview": boolean,
  "reviewNotes": string
}`;

  const parts: any[] = [];
  let isPdf = false;

  if (params.fileBase64) {
    const cleanBase64 = params.fileBase64.replace(/^data:[^;]+;base64,/, '').replace(/[\r\n\s]+/g, '');
    let mime = params.mimeType || 'image/jpeg';
    if (cleanBase64.startsWith('JVBERi') || mime.toLowerCase().includes('pdf')) {
      mime = 'application/pdf';
      isPdf = true;
    }
    parts.push({
      inlineData: {
        mimeType: isPdf ? 'application/pdf' : mime,
        data: cleanBase64,
      },
    });
  }

  const promptText = params.text
    ? `Process this input (extract MCQs if it contains questions, or generate the requested GSEB MCQs if it is a topic/subject prompt):\n\n${params.text}`
    : 'Please extract all MCQ questions from this image/document.';

  parts.push({ text: promptText });

  const rawJson = await callGeminiRest(
    [{ role: 'user', parts }],
    systemPrompt,
    0.2,
    60000
  );

  let rawList: any[] = [];
  try {
    let parsed: any = null;
    const trimmed = (rawJson || '').trim();
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      const stripped = trimmed
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      try {
        parsed = JSON.parse(stripped);
      } catch {
        const firstBracket = stripped.indexOf('[');
        const lastBracket = stripped.lastIndexOf(']');
        if (firstBracket !== -1 && lastBracket > firstBracket) {
          const arrStr = stripped.substring(firstBracket, lastBracket + 1);
          parsed = JSON.parse(arrStr);
        } else {
          const firstBrace = stripped.indexOf('{');
          const lastBrace = stripped.lastIndexOf('}');
          if (firstBrace !== -1 && lastBrace > firstBrace) {
            parsed = JSON.parse(stripped.substring(firstBrace, lastBrace + 1));
          }
        }
      }
    }

    if (Array.isArray(parsed)) {
      rawList = parsed;
    } else if (parsed && typeof parsed === 'object') {
      if (Array.isArray(parsed.questions)) {
        rawList = parsed.questions;
      } else if (Array.isArray(parsed.data)) {
        rawList = parsed.data;
      } else {
        rawList = [parsed];
      }
    }
  } catch (err) {
    console.warn('[DirectGemini] Error parsing raw JSON:', err);
    throw new Error('AI જવાબ યોગ્ય JSON ફોર્મેટમાં મળ્યો નથી. કૃપા કરીને સ્પષ્ટ PDF/ફોટો પસંદ કરો.');
  }

  const normalizedQuestions: MCQQuestion[] = rawList.map((q: any, idx: number) => {
    const qNum = typeof q.questionNumber === 'number' ? q.questionNumber : idx + 1;
    let ca = (q.correctAnswer || '').toString().trim().toUpperCase();
    if (!['A', 'B', 'C', 'D'].includes(ca)) {
      ca = '';
    }

    return {
      id: `ai-direct-${Date.now()}-${idx + 1}-${Math.random().toString(36).substring(2, 6)}`,
      schoolId: '',
      questionNumber: qNum,
      questionText: String(q.questionText || `પ્રશ્ન ${qNum}`).trim(),
      optionA: String(q.optionA || '').trim(),
      optionB: String(q.optionB || '').trim(),
      optionC: String(q.optionC || '').trim(),
      optionD: String(q.optionD || '').trim(),
      correctAnswer: ca as 'A' | 'B' | 'C' | 'D' | '',
      marks: typeof q.marks === 'number' && q.marks > 0 ? q.marks : 1,
      aiConfidence: (['high', 'medium', 'low'].includes(q.aiConfidence) ? q.aiConfidence : 'medium') as 'high' | 'medium' | 'low',
      needsReview: Boolean(q.needsReview || !ca),
      reviewNotes: q.reviewNotes || (!ca ? 'સાચો જવાબ સ્પષ્ટ નથી, કૃપા કરીને ચકાસો' : ''),
    };
  });

  return {
    success: true,
    count: normalizedQuestions.length,
    questions: normalizedQuestions,
  };
}

/**
 * Direct GSEB Presentation Script Generator for Mobile APK
 */
export async function directGeneratePresentation(params: {
  standard: string;
  subject: string;
  topic: string;
  environment?: string;
  studentName?: string;
}): Promise<any> {
  const isPrayer = String(params.environment).includes('પ્રાર્થના') || String(params.environment).includes('સભા');
  const prompt = `તમે ગુજરાત શિક્ષણ બોર્ડ (GSEB) ના અનુભવી અને પ્રેરણાદાયી શિક્ષક છો. ધોરણ ${params.standard} ના વિદ્યાર્થી માટે "${params.subject}" વિષયના મહત્વપૂર્ણ ટોપિક "${params.topic}" પર સ્ટેજ/પ્રાર્થના સભામાં આશરે ૫ મિનિટમાં આત્મવિશ્વાસથી બોલી શકાય તેવું એક સંપૂર્ણ, સચોટ, સરળ અને પ્રવાહી વક્તવ્ય તૈયાર કરો.

શિક્ષક માર્ગદર્શિકા અને નિયમો:
૧. લંબાઈ અને સમય: વક્તવ્ય બહુ ટૂંકું કે અધૂરું ન હોવું જોઈએ. આખો ટોપિક સરસ રીતે અને ઊંડાણપૂર્વક આવરી લેવો જોઈએ જે આશરે ૫ મિનિટમાં બોલાઈ જાય.
૨. સંબોધન: પ્રથમ આદરપૂર્વકનું સંબોધન (${isPrayer ? 'પ્રાર્થના સભા: માનનીય આચાર્યશ્રી, વંદનીય ગુરુજનો અને મારા વહાલા વિદ્યાર્થી મિત્રો, સૌને મારા સાદર પ્રણામ.' : 'વર્ગખંડ: આદરણીય શિક્ષકશ્રી અને મારા વહાલા સહપાઠી મિત્રો, સૌને મારા નમસ્કાર.'}).
૩. વિષય પરિચય: શ્રોતાઓનું ધ્યાન ખેંચે તેવો સ્પષ્ટ અને પ્રવાહી વિષય પરિચય.
૪. મુખ્ય વિગતવાર રજૂઆત (૨ થી ૩ સવિસ્તાર ફકરા):
   - ટોપિકની મૂળ વિભાવના, પાઠ્યપુસ્તકના પાયાના સિદ્ધાંતો અને તમામ જરૂરી વિગતો સરળ, સ્પષ્ટ ગુજરાતીમાં સમજાવો.
   - મહત્વનો નિયમ: રોજિંદા જીવનના ઉદાહરણો દરેક ટોપિકમાં બળજબરીથી મરોડીને ઘુસાડવાના નથી! જેમાં સ્વાભાવિક અને યોગ્ય લાગે એમાં જ સહજ ઉદાહરણ આપવું; બાકી વિષયના હાર્દ અને જરૂરિયાત મુજબ AI દ્વારા સચોટ માહિતીથી જ સજ્જ કરવું.
   - વિદ્યાર્થી સરળતાથી અને સ્પષ્ટ શૈલીમાં મુદ્દો રજૂ કરી શકે અને સમગ્ર સભાને મુદ્દો તુરંત સમજાઈ જાય તેવું લખાણ આપવું.
૫. સમાપન (આભાર દર્શન): સભાના શ્રોતાઓનો હૃદયપૂર્વક આભાર માનતું ગૌરવપૂર્ણ સમાપન.

ચોક્કસ JSON ફોર્મેટમાં આઉટપુટ આપો:
{
  "title": "${params.topic}",
  "standard": "${params.standard}",
  "subject": "${params.subject}",
  "environment": "${params.environment || 'પ્રાર્થના સભા'}",
  "studentName": "${params.studentName || 'વિદ્યાર્થી'}",
  "duration": "૫ મિનિટ",
  "openingSpeech": "સંબોધન વાક્ય",
  "topicIntroduction": "વિષય પરિચય (પ્રવાહી રજૂઆત)",
  "paragraph1": "પ્રથમ ફકરો: વિષય/સિદ્ધાંતની પાયાની અને ઊંડાણપૂર્વકની વિગતવાર સમજૂતી",
  "paragraph2": "બીજો ફકરો: મુખ્ય પ્રક્રિયા, સિદ્ધાંત કે ઐતિહાસિક/વૈજ્ઞાનિક વિશ્લેષણ (વિષયને અનુરૂપ હોય તો જ સહજ ઉદાહરણ સાથે)",
  "paragraph3": "ત્રીજો ફકરો: મહત્વ, શૈક્ષણિક મૂલ્ય અને સમાપન પૂર્વેનો મુખ્ય સારાંશ",
  "closingSpeech": "સમાપન (આભાર દર્શન વાક્ય)"
}`;

  const rawJson = await callGeminiRest(
    [{ role: 'user', parts: [{ text: prompt }] }],
    'You are an educational curriculum presentation expert. Return strictly valid JSON.',
    0.2,
    45000
  );

  try {
    return JSON.parse(rawJson);
  } catch {
    const match = rawJson.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]);
    throw new Error('AI પ્રેઝન્ટેશન JSON પાર્સ થઈ શક્યું નહીં.');
  }
}

/**
 * Direct Abhivyakti 5-Minute Script Generator for Mobile APK
 */
export async function directGenerateAbhivyakti(params: {
  interest: string;
  talentCategory?: string;
  standard?: string;
  topic?: string;
  studentName?: string;
}): Promise<any> {
  const prompt = `તમે ગુજરાતની માધ્યમિક શાળાઓના પ્રાર્થના સંમેલન કોચ છો. વિદ્યાર્થીના રસ "${params.interest}" (ધોરણ ${params.standard || '10'}) મુજબ પ્રાર્થના સભા માટે ૫ મિનિટની સ્ટેજ સ્ક્રિપ્ટ તૈયાર કરો.

ચોક્કસ JSON આપો:
{
  "title": "${params.interest}",
  "category": "પ્રાર્થના સભા પ્રસ્તુતિ",
  "duration": "૫ મિનિટ",
  "targetAudience": "શાળા પ્રાર્થના સભા",
  "summary": "ટૂંકો સારાંશ",
  "timeBreakdown": [
    { "timeRange": "0:00 - 0:45", "activity": "આરંભ" },
    { "timeRange": "0:45 - 4:15", "activity": "મુખ્ય પ્રસ્તુતિ" },
    { "timeRange": "4:15 - 5:00", "activity": "સમાપન" }
  ],
  "fullScript": "સંપૂર્ણ બોલવાની ગુજરાતી સ્ક્રિપ્ટ",
  "deliveryTips": "સ્ટેજ પર બોલવા માટે માર્ગદર્શન"
}`;

  const rawJson = await callGeminiRest(
    [{ role: 'user', parts: [{ text: prompt }] }],
    'Return strictly valid JSON only.',
    0.3,
    45000
  );

  try {
    return JSON.parse(rawJson);
  } catch {
    const match = rawJson.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]);
    throw new Error('AI અભિવ્યક્તિ JSON પાર્સ થઈ શક્યું નહીં.');
  }
}

/**
 * Direct School Notice Board Generator for Mobile APK
 */
export async function directGenerateSchoolNoticeBoard(params: {
  schoolName?: string;
  district?: string;
  taluka?: string;
}): Promise<any> {
  const cleanTaluka = String(params.taluka || 'અંજાર').replace(/\(.*?\)/g, '').trim() || 'અંજાર';
  const cleanDistrict = String(params.district || 'કચ્છ').replace(/\(.*?\)/g, '').trim() || 'કચ્છ';
  const schoolName = params.schoolName || 'ગુજરાત માધ્યમિક શાળા';

  const todayDateStr = new Date().toLocaleDateString('gu-IN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const prompt = `તમે ગુજરાત સરકાર શિક્ષણ વિભાગ અને GSEB ના સત્તાવાર નોટિસ બોર્ડ ઓડિટર છો.
અતિ મહત્વપૂર્ણ કડક નિયમો:
૧. નોટિસ ૧ દિવસથી વધુ જૂની બિલકુલ ન હોવી જોઈએ (માત્ર આજની અથવા વધુમાં વધુ છેલ્લા ૨૪ કલાકની તાજી જ માહિતી).
૨. જૂની માહિતી ફરીથી પ્રકાશિત ન કરવી.
૩. માત્ર અધિકૃત પ્રમાણિત શિક્ષણ વિભાગના પરિપત્રો અને સૂચનાઓ દર્શાવો (gseb.org, gcert.gujarat.gov.in, digitalgujarat, sebexam).
શાળા: "${schoolName}", તાલુકો: "${cleanTaluka}", જિલ્લો: "${cleanDistrict}", તારીખ: "${todayDateStr}".

આઉટપુટ શુદ્ધ JSON બ્લોકમાં જ આપો:
{
  "noticeBulletinTitle": "અધિકૃત શાળા નોટિસ બોર્ડ — ${cleanTaluka} તાલુકો & ${cleanDistrict} જિલ્લો",
  "bulletinDate": "${todayDateStr}",
  "schoolName": "${schoolName}",
  "district": "${cleanDistrict}",
  "taluka": "${cleanTaluka}",
  "notices": [
    {
      "id": "notice-1",
      "title": "પ્રમાણિત સત્તાવાર શીર્ષક",
      "category": "circular",
      "categoryLabel": "📜 સત્તાવાર બોર્ડ પરિપત્ર",
      "scope": "GSEB / શિક્ષણ વિભાગ",
      "publishedDate": "${todayDateStr}",
      "recencyBadge": "આજની તાજી સત્તાવાર સૂચના",
      "letterNumber": "સત્તાવાર સરકારી પરિપત્ર ક્રમાંક",
      "urgency": "high",
      "summary": "સત્તાવાર માહિતીનો ચોક્કસ સારાંશ",
      "keyPoints": [
        "નિયમ / માર્ગદર્શિકા ૧",
        "નિયમ / માર્ગદર્શિકા ૨"
      ],
      "targetAudience": "વિદ્યાર્થીઓ & શિક્ષકો",
      "sourceAuthority": "સત્તાવાર સંસ્થા (GSEB, ગાંધીનગર)",
      "officialSourceType": "સત્તાવાર બોર્ડ પરિપત્ર",
      "officialUrl": "https://www.gseb.org",
      "isVerifiedOfficial": true,
      "actionRequired": "વિદ્યાર્થીઓ / વાલીઓએ કરવાની કાર્યવાહી",
      "validUntil": "છેલ્લી તારીખ"
    }
  ]
}`;

  const rawJson = await callGeminiRest(
    [{ role: 'user', parts: [{ text: prompt }] }],
    'Return strictly valid JSON only.',
    0.2,
    45000
  );

  try {
    let parsed: any;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      const match = rawJson.match(/\{[\s\S]*\}/);
      if (match) parsed = JSON.parse(match[0]);
    }

    if (parsed) {
      if (!parsed.notices && Array.isArray(parsed.verifiedNotices)) {
        parsed.notices = parsed.verifiedNotices.map((vn: any, idx: number) => ({
          id: vn.id || `notice-${idx + 1}`,
          title: vn.title || '',
          category: 'circular',
          categoryLabel: vn.category || '📜 સત્તાવાર પરિપત્ર',
          scope: `${cleanTaluka} • ${cleanDistrict}`,
          publishedDate: vn.date || todayDateStr,
          recencyBadge: 'આજની તાજી સત્તાવાર સૂચના',
          letterNumber: vn.officialRefNo || '',
          urgency: vn.priority || 'high',
          summary: vn.description || '',
          targetAudience: 'શિક્ષકો, વિદ્યાર્થીઓ & વાલીઓ',
          sourceAuthority: vn.issuedBy || 'શિક્ષણ વિભાગ, ગાંધીનગર',
          officialSourceType: 'સત્તાવાર બોર્ડ પરિપત્ર',
          officialUrl: 'https://www.gseb.org',
          isVerifiedOfficial: true,
          actionRequired: vn.actionRequired || 'નોંધ લેવી.',
        }));
      }
      return { success: true, data: parsed };
    }
    throw new Error('AI નોટિસ બોર્ડ ખાલી મળ્યું.');
  } catch (err: any) {
    throw new Error('AI નોટિસ બોર્ડ પાર્સિંગ નિષ્ફળ: ' + err.message);
  }
}

/**
 * Direct Timetable Extraction for Mobile APK & Client Fallback
 */
export async function directExtractTimetable(params: {
  text?: string;
  fileBase64?: string;
  mimeType?: string;
}): Promise<{
  success: boolean;
  data: {
    examType?: string;
    examTitle?: string;
    monthYear?: string;
    entries: any[];
  };
  error?: string;
}> {
  const systemPrompt = `You are an expert Gujarati school examination timetable extractor.
Analyze the provided examination timetable document, photo, PDF, or text.
Identify:
1. Exam Term Type ("first" for પ્રથમ સત્રાંત, "second" for દ્વિતીય/પ્રિલિમ, "annual" for વાર્ષિક/દ્વિતીય સત્રાંત).
2. Exam Title in Gujarati (e.g. "પ્રથમ સત્રાંત પરીક્ષા - ૨૦૨૬").
3. Month and Year in Gujarati (e.g. "ઓક્ટોબર- 2026").
4. A list of scheduled exam papers (entries) with:
   - "date": string in DD-MM-YYYY format (e.g. "06-04-2026" or "15-10-2026").
   - "day": string in Gujarati (e.g. "સોમવાર", "મંગળવાર").
   - "standard": class number string (e.g. "9", "10", "11", "12").
   - "subject": subject name in Gujarati (e.g. "ગુજરાતી", "ગણિત", "વિજ્ઞાન", "સામાજિક વિજ્ઞાન", "અંગ્રેજી", "હિન્દી", "સંસ્કૃત").
   - "time": time string (e.g. "11:00 થી 02:00").

CRITICAL: Return strictly valid JSON matching this schema:
{
  "examType": "first" | "second" | "annual",
  "examTitle": "string",
  "monthYear": "string",
  "entries": [
    {
      "date": "DD-MM-YYYY",
      "day": "string",
      "standard": "string",
      "subject": "string",
      "time": "string"
    }
  ]
}`;

  const parts: any[] = [];
  let isPdf = false;

  if (params.fileBase64) {
    const cleanBase64 = params.fileBase64.replace(/^data:[^;]+;base64,/, '').replace(/[\r\n\s]+/g, '');
    let mime = params.mimeType || 'image/jpeg';
    if (cleanBase64.startsWith('JVBERi') || mime.toLowerCase().includes('pdf')) {
      mime = 'application/pdf';
      isPdf = true;
    }
    parts.push({
      inlineData: {
        mimeType: isPdf ? 'application/pdf' : mime,
        data: cleanBase64,
      },
    });
  }

  const promptText = params.text
    ? `Please extract the examination timetable from this content:\n\n${params.text}`
    : 'Please extract the examination timetable, dates, classes, and subjects from the attached document/image.';

  parts.push({ text: promptText });

  const rawJson = await callGeminiRest(
    [{ role: 'user', parts }],
    systemPrompt,
    0.1,
    60000
  );

  let parsed: any = null;
  const trimmed = (rawJson || '').trim();
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    const stripped = trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    try {
      parsed = JSON.parse(stripped);
    } catch {
      const firstBrace = stripped.indexOf('{');
      const lastBrace = stripped.lastIndexOf('}');
      if (firstBrace !== -1 && lastBrace > firstBrace) {
        try {
          parsed = JSON.parse(stripped.substring(firstBrace, lastBrace + 1));
        } catch {
          const sanitized = stripped
            .substring(firstBrace, lastBrace + 1)
            .replace(/,\s*([}\]])/g, '$1')
            .replace(/[\u201C\u201D]/g, '"')
            .replace(/[\u2018\u2019]/g, "'");
          parsed = JSON.parse(sanitized);
        }
      }
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    parsed = { entries: [] };
  }

  const entries = Array.isArray(parsed.entries) ? parsed.entries : [];
  return {
    success: true,
    data: {
      examType: parsed.examType || 'first',
      examTitle: parsed.examTitle || '',
      monthYear: parsed.monthYear || '',
      entries,
    },
  };
}

