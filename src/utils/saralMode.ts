import { RequiredFieldSpec, OFFICE_ROUTING_TABLE } from '../data/officeRouting';
import {
  CaseField,
  CaseState,
  DOC_TYPE_LABELS,
  DocType,
  LANGUAGE_OPTIONS_BY_CODE,
  LanguageCode,
  LetterSource,
} from '../types';
import {
  getMissingRequiredFields,
  isFilledFieldValue,
  mergeCaseFields,
  resolveRoutedAuthority,
} from './caseEngine';
import { buildTemplateLetter } from './templates';

export const SARAL_SESSION_STORAGE_KEY = 'arzi_saral_mode_v1';

export function loadSaralMode(): boolean {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return false;
    return window.sessionStorage.getItem(SARAL_SESSION_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveSaralMode(enabled: boolean): void {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    window.sessionStorage.setItem(
      SARAL_SESSION_STORAGE_KEY,
      enabled ? 'true' : 'false'
    );
  } catch {
    // Ignore sessionStorage errors in restricted browser contexts
  }
}

export interface YesNoParseResult {
  answer: 'yes' | 'no';
  remainder: string;
}

const YES_EXACT_TOKENS = new Set([
  'yes',
  'yeah',
  'yep',
  'yup',
  'correct',
  'right',
  'thats right',
  "that's right",
  'ok',
  'okay',
  'sure',
  'true',
  'haan',
  'han',
  'ha',
  'haa',
  'hanji',
  'haan ji',
  'ha ji',
  'ji',
  'ji haan',
  'ji ha',
  'sahi',
  'sahi hai',
  'theek',
  'theek hai',
  'thik',
  'thik hai',
  'ho',
  'hoy',
  'barobar',
  'barobar ahe',
  'aamaam',
  'amam',
  'aam',
  'aama',
  'ama',
  'sari',
  'hyan',
  'hya',
  'avunu',
  'avnu',
  'sare',
  'हाँ',
  'हां',
  'जी',
  'जी हाँ',
  'जी हां',
  'हाँ जी',
  'सही',
  'सही है',
  'ठीक',
  'ठीक है',
  'हो',
  'होय',
  'बरोबर',
  'बरोबर आहे',
  'ஆமாம்',
  'ஆம்',
  'சரி',
  'হ্যাঁ',
  'হাঁ',
  'ঠিক আছে',
  'అవును',
  'సరే',
  'ಹೌದು',
  'ಹೂಂ',
  'ಸರಿ',
  'houdu',
  'howdu',
  'haudu',
  'ಹೌದು ರೀ',
  'അതെ',
  'ആണ്',
  'ശരി',
  'athe',
  'aanu',
  'હા',
  'સાચું',
  'બરાબર',
  'haa',
  'haanjee',
  'ਹਾਂ',
  'ਹਾਂਜੀ',
  'ਠੀਕ ਹੈ',
  'ਹਾਂ ਜੀ',
  'ହଁ',
  'ଠିକ୍ ଅଛି',
  'han',
  'হয়',
  'হয়',
  'ঠিক আছে',
  'hoi',
  'ہاں',
  'جی ہاں',
  'صحیح ہے',
  'ٹھیک ہے',
]);

const NO_EXACT_TOKENS = new Set([
  'no',
  'nope',
  'nah',
  'wrong',
  'incorrect',
  'not right',
  'nahi',
  'nahin',
  'naahi',
  'na',
  'naa',
  'galat',
  'galat hai',
  'chuk',
  'illa',
  'illai',
  'ille',
  'thavaru',
  'bhul',
  'kaadu',
  'kadu',
  'ledu',
  'नहीं',
  'नही',
  'नाही',
  'नाहीय',
  'ना',
  'गलत',
  'गलत है',
  'चूक',
  'இல்லை',
  'இல்ல',
  'தவறு',
  'না',
  'ভুল',
  'కాదు',
  'లేదు',
  'ಇಲ್ಲ',
  'ಅಲ್ಲ',
  'ತಪ್ಪು',
  'alla',
  'thappu',
  'അല്ല',
  'ഇല്ല',
  'തെറ്റ്',
  'નહીં',
  'ના',
  'ખોટું',
  'ਨਹੀਂ',
  'ਨਾ',
  'ਗਲਤ',
  'ନା',
  'ନାହିଁ',
  'ଭୁଲ୍',
  'নহয়',
  'নহয়',
  'নাই',
  'nahoy',
  'نہیں',
  'غلط',
]);

const LEADING_YES_REGEX =
  /^(?:haan\s+ji|ji\s+haan|ji\s+ha|yes|yeah|yep|yup|haan|han|haa|ha|ho|hoy|aamaam|amam|aam|aama|ama|avunu|hyan|houdu|howdu|haudu|athe|hoi|ok|okay|हाँ|हां|हो|होय|ஆமாம்|ஆம்|হ্যাঁ|అవును|ಹೌದು|അതെ|હા|ਹਾਂ|ହଁ|হয়|হয়|ہاں|جی\s+ہاں)(?:[\s,।.!۔]+(.*))?$/i;

const LEADING_NO_REGEX =
  /^(?:nahin|nahi|naahi|nah|nope|no|naa|na|illa|illai|ille|kaadu|kadu|ledu|alla|nahoy|नहीं|नही|नाही|ना|இல்லை|না|కాదు|లేదు|ಇಲ್ಲ|ಅಲ್ಲ|അല്ല|ഇല്ല|નહીં|ਨਹੀਂ|ନାହିଁ|নহয়|নহয়|نہیں)(?:[\s,।.!۔]+(.*))?$/i;

const NO_FILLER_REMAINDER_REGEX =
  /^(?:wrong|incorrect|not\s+right|it(?:'s|\s+is)\s+(?:wrong|not\s+right)|change\s+it|galat(?:\s+hai)?|chuk|thavaru|bhul|गलत(?:\s+है)?|चूक)$/i;

/**
 * Recognizes yes/no answers across Hindi, English, Marathi, Tamil, Bengali, and Telugu
 * (both native script and Romanized forms like haan, yes, ha, ho, aamaam, nahi, no, illa).
 */
export function parseYesNoAnswer(input: string): YesNoParseResult | null {
  const normalized = input
    .normalize('NFC')
    .trim()
    .replace(/[.!?।,]+$/g, '')
    .trim();
  if (!normalized) return null;

  const lower = normalized.toLowerCase().replace(/\s+/g, ' ');

  if (YES_EXACT_TOKENS.has(lower) || YES_EXACT_TOKENS.has(normalized)) {
    return { answer: 'yes', remainder: '' };
  }
  if (NO_EXACT_TOKENS.has(lower) || NO_EXACT_TOKENS.has(normalized)) {
    return { answer: 'no', remainder: '' };
  }

  const noLead = normalized.match(LEADING_NO_REGEX);
  if (noLead) {
    const rawRem = (noLead[1] || '').trim();
    const remainder = NO_FILLER_REMAINDER_REGEX.test(rawRem) ? '' : rawRem;
    return { answer: 'no', remainder };
  }

  const yesLead = normalized.match(LEADING_YES_REGEX);
  if (yesLead) {
    const remainder = (yesLead[1] || '').trim();
    return { answer: 'yes', remainder };
  }

  return null;
}

/**
 * Converts formal civic/legal vocabulary in spoken output to simple everyday words
 * ("letter" / "अर्ज़ी", "office" / "दफ़्तर") with zero "petition", "grievance", or "PIO".
 */
export function simplifySpeechForSaral(
  text: string,
  lang: LanguageCode = 'hi'
): string {
  if (!text || !text.trim()) return text;
  let out = text;

  const letterWordByLang: Record<LanguageCode, string> = {
    en: 'letter',
    hi: 'अर्ज़ी',
    ta: 'கடிதம்',
    bn: 'চিঠি',
    te: 'ఉత్తరం',
    mr: 'अर्ज',
    kn: 'ಪತ್ರ',
    ml: 'കത്ത്',
    gu: 'પત્ર',
    pa: 'ਚਿੱਠੀ',
    or: 'ଚିଠି',
    as: 'চিঠি',
    ur: 'خط',
  };
  const officeWordByLang: Record<LanguageCode, string> = {
    en: 'office',
    hi: 'दफ़्तर',
    ta: 'அலுவலகம்',
    bn: 'অফিস',
    te: 'ఆఫీస్',
    mr: 'दफ़्तर',
    kn: 'ಕಚೇರಿ',
    ml: 'ഓഫീസ്',
    gu: 'કચેરી',
    pa: 'ਦਫ਼ਤਰ',
    or: 'ଅଫିସ୍',
    as: 'অফিচ',
    ur: 'دفتر',
  };

  const localLetter = letterWordByLang[lang] || 'letter';
  const localOffice = officeWordByLang[lang] || 'office';

  // English technical/official phrases -> simple words
  out = out
    .replace(/\bpublic\s+information\s+officer\s*(?:\(\s*pio\s*\))?/gi, lang === 'en' ? 'information office' : localOffice)
    .replace(/\bpio\b/gi, localOffice)
    .replace(/\bpublic\s+grievances?\b/gi, localLetter)
    .replace(/\bpetitioners?\b/gi, lang === 'en' ? 'person' : localLetter)
    .replace(/\bpetitions?\b/gi, localLetter)
    .replace(/\bgrievances?\b/gi, lang === 'en' ? 'problem' : localLetter)
    .replace(/\bapplications?\b/gi, localLetter)
    .replace(/\brepresentations?\b/gi, localLetter)
    .replace(/\bconcerned\s+(?:department|authority)\b/gi, localOffice)
    .replace(/\bgood\s+office\b/gi, localOffice)
    .replace(/\bauthorities\b|\bauthority\b/gi, localOffice)
    .replace(/\bdistrict\s+social\s+welfare\s+officer\b/gi, 'welfare office')
    .replace(/\bdistrict\s+food\s*(?:&|and)\s*civil\s+supplies\s+officer\b/gi, 'ration office')
    .replace(/\bblock\s+development\s+officer\b/gi, 'block office')
    .replace(/\bsub-?divisional\s+magistrate\b/gi, 'local office')
    .replace(/\bstation\s+house\s+officer\b/gi, 'police station')
    .replace(/\b(?:tehsildar|tahsildar)\b/gi, 'land office')
    .replace(/\bregional\s+manager\b/gi, 'main bank office')
    .replace(/\bchief\s+medical\s+officer\b/gi, 'health office')
    .replace(/\bdistrict\s+collector\b/gi, 'district office')
    .replace(/\bdisbursement\b/gi, 'payment');

  // Hindi / Devanagari formal terms -> simple everyday words (अर्ज़ी / दफ़्तर)
  out = out
    .replace(/जन\s*सूचना\s*अधिकारी(?:\s*\(\s*(?:PIO|पीआईओ)\s*\))?/gi, 'सूचना दफ़्तर')
    .replace(/पीआईओ|आरटीआई\s*अधिकारी/g, 'दफ़्तर')
    .replace(/याचिकाएँ|याचिका|प्रार्थना[\s-]*पत्र|आवेदन[\s-]*पत्र|आवेदन/g, 'अर्ज़ी')
    .replace(/शिकायत\s*निवारण|परिवाद/g, 'समस्या')
    .replace(/प्राधिकरण|अधिकारी|कार्यालय/g, 'दफ़्तर')
    .replace(/जिला\s*समाज\s*कल्याण\s*दफ़्तर/g, 'पेंशन दफ़्तर')
    .replace(/संदर्भ\s*संख्या/g, 'नंबर');

  // Tamil / Bengali / Telugu / Marathi formal loanwords
  out = out
    .replace(/மனு/g, 'கடிதம்')
    .replace(/দরখাস্ত/g, 'চিঠি')
    .replace(/দপ্তর|কার্যালয়/g, 'অফিস')
    .replace(/కార్యాలయం/g, 'ఆఫీస్');

  return out.replace(/\s{2,}/g, ' ').trim();
}

const SIMPLE_SARAL_QUESTIONS: Record<string, Partial<Record<LanguageCode, string>>> = {
  name: {
    en: 'What is your full name?',
    hi: 'आपका पूरा नाम क्या है?',
    ta: 'உங்கள் முழுப் பெயர் என்ன?',
    bn: 'আপনার পুরো নাম কী?',
    te: 'మీ పూర్తి పేరు ఏమిటి?',
    mr: 'तुमचे पूर्ण नाव काय आहे?',
    kn: 'ನಿಮ್ಮ ಪೂರ್ಣ ಹೆಸರು ಏನು?',
    ml: 'നിങ്ങളുടെ മുഴുവൻ പേര് എന്താണ്?',
    gu: 'તમારું પૂરું નામ શું છે?',
    pa: 'ਤੁਹਾਡਾ ਪੂਰਾ ਨਾਮ ਕੀ ਹੈ?',
    or: 'ଆପଣଙ୍କର ପୂରା ନାମ କ’ଣ?',
    as: 'আপোনাৰ সম্পূৰ্ণ নাম কি?',
    ur: 'آپ کا پورا نام کیا ہے؟',
  },
  location: {
    en: 'Which village, block, and district do you live in?',
    hi: 'आप किस गाँव, ब्लॉक और ज़िले में रहते हैं?',
    ta: 'நீங்கள் எந்த ஊர், வட்டம் மற்றும் மாவட்டத்தில் வசிக்கிறீர்கள்?',
    bn: 'আপনি কোন গ্রাম, ব্লক ও জেলায় থাকেন?',
    te: 'మీరు ఏ ఊరు, మండలం మరియు జిల్లాలో ఉంటారు?',
    mr: 'तुम्ही कोणत्या गाव, तालुका आणि जिल्ह्यात राहता?',
    kn: 'ನೀವು ಯಾವ ಗ್ರಾಮ, ತಾಲೂಕು ಮತ್ತು ಜಿಲ್ಲೆಯಲ್ಲಿ ವಾಸಿಸುತ್ತೀರಿ?',
    ml: 'നിങ്ങൾ ഏത് ഗ്രാമത്തിലും താലൂക്കിലും ജില്ലയിലുമാണ് താമസിക്കുന്നത്?',
    gu: 'તમે કયા ગામ, તાલુકા અને જિલ્લામાં રહો છો?',
    pa: 'ਤੁਸੀਂ ਕਿਸ ਪਿੰਡ, ਬਲਾਕ ਅਤੇ ਜ਼ਿਲ੍ਹੇ ਵਿੱਚ ਰਹਿੰਦੇ ਹੋ?',
    or: 'ଆପଣ କେଉଁ ଗାଁ, ବ୍ଲକ ଏବଂ ଜିଲ୍ଲାରେ ରୁହନ୍ତି?',
    as: 'আপুনি কোন গাঁও, ব্লক আৰু জিলাত থাকে?',
    ur: 'آپ کس گاؤں، بلاک اور ضلع میں رہتے ہیں؟',
  },
  pension_id: {
    en: 'What is your pension card number?',
    hi: 'आपका पेंशन कार्ड नंबर क्या है?',
    ta: 'உங்கள் ஓய்வூதிய அட்டை எண் என்ன?',
    bn: 'আপনার পেনশন কার্ড নম্বর কী?',
    te: 'మీ పెన్షన్ కార్డు నంబర్ ఏమిటి?',
    mr: 'तुमचा पेन्शन कार्ड नंबर काय आहे?',
    kn: 'ನಿಮ್ಮ ಪಿಂಚಣಿ ಕಾರ್ಡ್ ಸಂಖ್ಯೆ ಏನು?',
    ml: 'നിങ്ങളുടെ പെൻഷൻ കാർഡ് നമ്പർ എന്താണ്?',
    gu: 'તમારો પેન્શન કાર્ડ નંબર શું છે?',
    pa: 'ਤੁਹਾਡਾ ਪੈਨਸ਼ਨ ਕਾਰਡ ਨੰਬਰ ਕੀ ਹੈ?',
    or: 'ଆପଣଙ୍କର ପେନସନ୍ କାର୍ଡ ନମ୍ବର କ’ଣ?',
    as: 'আপোনাৰ পেঞ্চন কাৰ্ড নম্বৰ কি?',
    ur: 'آپ کا پنشن کارڈ نمبر کیا ہے؟',
  },
  last_paid: {
    en: 'Which month did you last get your pension?',
    hi: 'आख़िरी बार आपको पेंशन किस महीने मिली थी?',
    ta: 'கடைசியாக எந்த மாதத்தில் பணம் வந்தது?',
    bn: 'শেষ কোন মাসে আপনি টাকা পেয়েছিলেন?',
    te: 'చివరిసారి మీకు డబ్బు ఏ నెలలో వచ్చింది?',
    mr: 'शेवटच्या वेळी तुम्हाला पेन्शन कोणत्या महिन्यात मिळाले?',
    kn: 'ಕೊನೆಯ ಬಾರಿ ನಿಮಗೆ ಯಾವ ತಿಂಗಳಲ್ಲಿ ಹಣ ಬಂದಿತ್ತು?',
    ml: 'അവസാനമായി ഏത് മാസമാണ് നിങ്ങൾക്ക് പണം കിട്ടിയത്?',
    gu: 'છેલ્લે તમને કયા મહિનામાં પૈસા મળ્યા હતા?',
    pa: 'ਆਖ਼ਰੀ ਵਾਰ ਤੁਹਾਨੂੰ ਪੈਸੇ ਕਿਸ ਮਹੀਨੇ ਮਿਲੇ ਸਨ?',
    or: 'ଶେଷ ଥର ଆପଣଙ୍କୁ କେଉଁ ମାସରେ ଟଙ୍କା ମିଳିଥିଲା?',
    as: 'শেষবাৰ আপুনি কোন মাহত টকা পাইছিল?',
    ur: 'آخری بار آپ کو پیسے کس مہینے ملے تھے؟',
  },
  ration_card_id: {
    en: 'What is your ration card number?',
    hi: 'आपका राशन कार्ड नंबर क्या है?',
    ta: 'உங்கள் ரேஷன் கார்டு எண் என்ன?',
    bn: 'আপনার রেশন কার্ড নম্বর কী?',
    te: 'మీ రేషన్ కార్డు నంబర్ ఏమిటి?',
    mr: 'तुमचा रेशन कार्ड नंबर काय आहे?',
    kn: 'ನಿಮ್ಮ ರೇಷನ್ ಕಾರ್ಡ್ ಸಂಖ್ಯೆ ಏನು?',
    ml: 'നിങ്ങളുടെ റേഷൻ കാർഡ് നമ്പർ എന്താണ്?',
    gu: 'તમારો રેશન કાર્ડ નંબર શું છે?',
    pa: 'ਤੁਹਾਡਾ ਰਾਸ਼ਨ ਕਾਰਡ ਨੰਬਰ ਕੀ ਹੈ?',
    or: 'ଆପଣଙ୍କର ରାସନ କାର୍ଡ ନମ୍ବର କ’ଣ?',
    as: 'আপোনাৰ ৰেচন কাৰ্ড নম্বৰ কি?',
    ur: 'آپ کا راشن کارڈ نمبر کیا ہے؟',
  },
  department: {
    en: 'Which government office do you want information from?',
    hi: 'आपको किस सरकारी दफ़्तर से जानकारी चाहिए?',
    ta: 'எந்த அரசு அலுவலகத்திடமிருந்து தகவல் வேண்டும்?',
    bn: 'আপনি কোন সরকারি অফিস থেকে তথ্য চান?',
    te: 'మీకు ఏ ప్రభుత్వ ఆఫీస్ నుండి సమాచారం కావాలి?',
    mr: 'तुम्हाला कोणत्या सरकारी दफ़्तरमधून माहिती हवी आहे?',
    kn: 'ನಿಮಗೆ ಯಾವ ಸರ್ಕಾರಿ ಕಚೇರಿಯಿಂದ ಮಾಹಿತಿ ಬೇಕು?',
    ml: 'ഏത് സർക്കാർ ഓഫീസിൽ നിന്നാണ് നിങ്ങൾക്ക് വിവരം വേണ്ടത്?',
    gu: 'તમારે કઈ સરકારી કચેરીમાંથી માહિતી જોઈએ છે?',
    pa: 'ਤੁਹਾਨੂੰ ਕਿਸ ਸਰਕਾਰੀ ਦਫ਼ਤਰ ਤੋਂ ਜਾਣਕਾਰੀ ਚਾਹੀਦੀ ਹੈ?',
    or: 'ଆପଣଙ୍କୁ କେଉଁ ସରକାରୀ ଅଫିସରୁ ତଥ୍ୟ ଦରକାର?',
    as: 'আপোনাক কোনটো চৰকাৰী অফিচৰ পৰা তথ্য লাগে?',
    ur: 'آپ کو کس سرکاری دفتر سے معلومات چاہئیں؟',
  },
  information_sought: {
    en: 'What papers or information do you want from that office?',
    hi: 'उस दफ़्तर से आपको कौन से कागज़ या जानकारी चाहिए?',
    ta: 'அந்த அலுவலகத்திடமிருந்து என்ன தகவல் வேண்டும்?',
    bn: 'সেই অফিস থেকে আপনার কী কাগজ বা তথ্য দরকার?',
    te: 'ఆ ఆఫీస్ నుండి మీకు ఏ కాగితాలు లేదా సమాచారం కావాలి?',
    mr: 'त्या दफ़्तरमधून तुम्हाला कोणती कागदपत्रे किंवा माहिती हवी आहे?',
    kn: 'ಆ ಕಚೇರಿಯಿಂದ ನಿಮಗೆ ಯಾವ ಕಾಗದಪತ್ರಗಳು ಅಥವಾ ಮಾಹಿತಿ ಬೇಕು?',
    ml: 'ആ ഓഫീസിൽ നിന്ന് നിങ്ങൾക്ക് ഏത് രേഖകളോ വിവരങ്ങളോ ആണ് വേണ്ടത്?',
    gu: 'તે કચેરીમાંથી તમારે કયા કાગળો કે માહિતી જોઈએ છે?',
    pa: 'ਉਸ ਦਫ਼ਤਰ ਤੋਂ ਤੁਹਾਨੂੰ ਕਿਹੜੇ ਕਾਗਜ਼ ਜਾਂ ਜਾਣਕਾਰੀ ਚਾਹੀਦੀ ਹੈ?',
    or: 'ସେହି ଅଫିସରୁ ଆପଣଙ୍କୁ କେଉଁ କାଗଜପତ୍ର ବା ତଥ୍ୟ ଦରକାର?',
    as: 'সেই অফিচৰ পৰা আপোনাক কি কাগজ বা তথ্য লাগে?',
    ur: 'اس دفتر سے آپ کو کون سے کاغذات یا معلومات چاہئیں؟',
  },
  issue: {
    en: 'Please tell me in short what happened and what help you need.',
    hi: 'आसान शब्दों में बताइए क्या परेशानी है और आपको क्या मदद चाहिए।',
    ta: 'என்ன பிரச்சனை நடந்தது, என்ன உதவி வேண்டும் என்று சுருக்கமாகச் சொல்லுங்கள்.',
    bn: 'সংক্ষেপে বলুন কী সমস্যা হয়েছে এবং আপনার কী সাহায্য দরকার।',
    te: 'ఏమి సమస్య జరిగిందో, మీకు ఏ సహాయం కావాలో చెప్పండి.',
    mr: 'थोडक्यात सांगा काय अडचण आहे आणि तुम्हाला काय मदत हवी आहे.',
    kn: 'ಏನು ತೊಂದರೆ ಆಗಿದೆ ಮತ್ತು ನಿಮಗೆ ಏನು ಸಹಾಯ ಬೇಕು ಎಂದು ಚಿಕ್ಕದಾಗಿ ಹೇಳಿ.',
    ml: 'എന്താണ് പ്രശ്നമെന്നും എന്താണ് സഹായം വേണ്ടതെന്നും ചുരുക്കി പറയൂ.',
    gu: 'ટૂંકમાં કહો શું તકલીફ છે અને તમારે શું મદદ જોઈએ છે.',
    pa: 'ਸੰਖੇਪ ਵਿੱਚ ਦੱਸੋ ਕੀ ਮੁਸ਼ਕਲ ਹੈ ਅਤੇ ਤੁਹਾਨੂੰ ਕੀ ਮਦਦ ਚਾਹੀਦੀ ਹੈ।',
    or: 'ସଂକ୍ଷେପରେ କୁହନ୍ତୁ କ’ଣ ଅସୁବିଧା ହୋଇଛି ଏବଂ ଆପଣଙ୍କୁ କି ସାହାଯ୍ୟ ଦରକାର।',
    as: 'চমুকৈ কওক কি অসুবিধা হৈছে আৰু আপোনাক কি সহায় লাগে।',
    ur: 'مختصر بتائیں کیا مسئلہ ہوا اور آپ کو کیا مدد چاہیے۔',
  },
};

export function getSaralFieldQuestion(
  spec: RequiredFieldSpec,
  lang: LanguageCode
): string {
  const custom = SIMPLE_SARAL_QUESTIONS[spec.key]?.[lang];
  if (custom) return custom;
  const fallbackRaw = spec.questions[lang] || spec.questions.en || '';
  return simplifySpeechForSaral(fallbackRaw, lang);
}

export interface SaralPendingConfirmation {
  fieldKey: string;
  label: string;
  displayValue: string;
  candidateFields: CaseField[];
}

function describeFieldForConfirmation(
  fieldKey: string,
  label: string,
  value: string,
  lang: LanguageCode
): string {
  const lowerLabel = label.toLowerCase();

  if (fieldKey === 'name' || /^(applicant\s*)?(full\s*)?name/i.test(lowerLabel)) {
    const byLang: Record<LanguageCode, string> = {
      en: `your name is ${value}`,
      hi: `आपका नाम ${value} है`,
      ta: `உங்கள் பெயர் ${value}`,
      bn: `আপনার নাম ${value}`,
      te: `మీ పేరు ${value}`,
      mr: `तुमचे नाव ${value} आहे`,
      kn: `ನಿಮ್ಮ ಹೆಸರು ${value}`,
      ml: `നിങ്ങളുടെ പേര് ${value}`,
      gu: `તમારું નામ ${value} છે`,
      pa: `ਤੁਹਾਡਾ ਨਾਮ ${value} ਹੈ`,
      or: `ଆପଣଙ୍କ ନାମ ${value}`,
      as: `আপোনাৰ নাম ${value}`,
      ur: `آپ کا نام ${value} ہے`,
    };
    return byLang[lang] || byLang.en;
  }

  if (fieldKey === 'location' || /village|ward|taluk|block|district|state|location|place/i.test(lowerLabel)) {
    const isSingleDistrict = /^district$/i.test(lowerLabel);
    if (isSingleDistrict) {
      const byLang: Record<LanguageCode, string> = {
        en: `your district is ${value}`,
        hi: `आपका ज़िला ${value} है`,
        ta: `உங்கள் மாவட்டம் ${value}`,
        bn: `আপনার জেলা ${value}`,
        te: `మీ జిల్లా ${value}`,
        mr: `तुमचा जिल्हा ${value} आहे`,
        kn: `ನಿಮ್ಮ ಜಿಲ್ಲೆ ${value}`,
        ml: `നിങ്ങളുടെ ജില്ല ${value}`,
        gu: `તમારો જિલ્લો ${value} છે`,
        pa: `ਤੁਹਾਡਾ ਜ਼ਿਲ੍ਹਾ ${value} ਹੈ`,
        or: `ଆପଣଙ୍କ ଜିଲ୍ଲା ${value}`,
        as: `আপোনাৰ জিলা ${value}`,
        ur: `آپ کا ضلع ${value} ہے`,
      };
      return byLang[lang] || byLang.en;
    }
    const byLang: Record<LanguageCode, string> = {
      en: `your place is ${value}`,
      hi: `आपकी जगह ${value} है`,
      ta: `உங்கள் ஊர் ${value}`,
      bn: `আপনার ঠিকানা ${value}`,
      te: `మీ ఊరు ${value}`,
      mr: `तुमचे ठिकाण ${value} आहे`,
      kn: `ನಿಮ್ಮ ಸ್ಥಳ ${value}`,
      ml: `നിങ്ങളുടെ സ്ഥലം ${value}`,
      gu: `તમારું સ્થળ ${value} છે`,
      pa: `ਤੁਹਾਡੀ ਥਾਂ ${value} ਹੈ`,
      or: `ଆପଣଙ୍କ ସ୍ଥାନ ${value}`,
      as: `আপোনাৰ ঠাই ${value}`,
      ur: `آپ کی جگہ ${value} ہے`,
    };
    return byLang[lang] || byLang.en;
  }

  if (fieldKey === 'last_paid' || /month|last\s*paid/i.test(lowerLabel)) {
    const byLang: Record<LanguageCode, string> = {
      en: `the month is ${value}`,
      hi: `महीना ${value} है`,
      ta: `மாதம் ${value}`,
      bn: `মাস ${value}`,
      te: `నెల ${value}`,
      mr: `महिना ${value} आहे`,
      kn: `ತಿಂಗಳು ${value}`,
      ml: `മാസം ${value}`,
      gu: `મહિનો ${value} છે`,
      pa: `ਮਹੀਨਾ ${value} ਹੈ`,
      or: `ମାସ ${value}`,
      as: `মাহ ${value}`,
      ur: `مہینہ ${value} ہے`,
    };
    return byLang[lang] || byLang.en;
  }

  if (fieldKey === 'pension_id' || fieldKey === 'ration_card_id' || /id|number|card|ref|khata|khasra/i.test(lowerLabel)) {
    const byLang: Record<LanguageCode, string> = {
      en: `your number is ${value}`,
      hi: `आपका नंबर ${value} है`,
      ta: `உங்கள் எண் ${value}`,
      bn: `আপনার নম্বর ${value}`,
      te: `మీ నంబర్ ${value}`,
      mr: `तुमचा नंबर ${value} आहे`,
      kn: `ನಿಮ್ಮ ಸಂಖ್ಯೆ ${value}`,
      ml: `നിങ്ങളുടെ നമ്പർ ${value}`,
      gu: `તમારો નંબર ${value} છે`,
      pa: `ਤੁਹਾਡਾ ਨੰਬਰ ${value} ਹੈ`,
      or: `ଆପଣଙ୍କ ନମ୍ବର ${value}`,
      as: `আপোনাৰ নম্বৰ ${value}`,
      ur: `آپ کا نمبر ${value} ہے`,
    };
    return byLang[lang] || byLang.en;
  }

  if (fieldKey === 'department' || /department|office|bank|hospital|school/i.test(lowerLabel)) {
    const byLang: Record<LanguageCode, string> = {
      en: `the office is ${value}`,
      hi: `दफ़्तर ${value} है`,
      ta: `அலுவலகம் ${value}`,
      bn: `অফিস ${value}`,
      te: `ఆఫీస్ ${value}`,
      mr: `दफ़्तर ${value} आहे`,
      kn: `ಕಚೇರಿ ${value}`,
      ml: `ഓഫീസ് ${value}`,
      gu: `કચેરી ${value} છે`,
      pa: `ਦਫ਼ਤਰ ${value} ਹੈ`,
      or: `ଅଫିସ୍ ${value}`,
      as: `অফিচ ${value}`,
      ur: `دفتر ${value} ہے`,
    };
    return byLang[lang] || byLang.en;
  }

  if (fieldKey === 'issue' || fieldKey === 'information_sought' || /problem|issue|information/i.test(lowerLabel)) {
    const byLang: Record<LanguageCode, string> = {
      en: `your problem is ${value}`,
      hi: `आपकी बात ${value} है`,
      ta: `உங்கள் பிரச்சனை ${value}`,
      bn: `আপনার সমস্যা ${value}`,
      te: `మీ సమస్య ${value}`,
      mr: `तुमची अडचण ${value} आहे`,
      kn: `ನಿಮ್ಮ ಸಮಸ್ಯೆ ${value}`,
      ml: `നിങ്ങളുടെ പ്രശ്നം ${value}`,
      gu: `તમારી સમસ્યા ${value} છે`,
      pa: `ਤੁਹਾਡੀ ਸਮੱਸਿਆ ${value} ਹੈ`,
      or: `ଆପଣଙ୍କ ସମସ୍ୟା ${value}`,
      as: `আপোনাৰ সমস্যা ${value}`,
      ur: `آپ کا مسئلہ ${value} ہے`,
    };
    return byLang[lang] || byLang.en;
  }

  const byLang: Record<LanguageCode, string> = {
    en: `it is ${value}`,
    hi: `यह ${value} है`,
    ta: `இது ${value}`,
    bn: `এটি ${value}`,
    te: `ఇది ${value}`,
    mr: `हे ${value} आहे`,
    kn: `ಇದು ${value}`,
    ml: `ഇത് ${value}`,
    gu: `તે ${value} છે`,
    pa: `ਇਹ ${value} ਹੈ`,
    or: `ଏହା ${value}`,
    as: `এইটো ${value}`,
    ur: `یہ ${value} ہے`,
  };
  return byLang[lang] || byLang.en;
}

export function buildSaralConfirmationPrompt(params: {
  fieldKey: string;
  label: string;
  value: string;
  lang: LanguageCode;
}): string {
  const { fieldKey, label, value, lang } = params;
  const phrase = describeFieldForConfirmation(fieldKey, label, value, lang);
  const byLang: Record<LanguageCode, string> = {
    en: `You said ${phrase}. Is that right? Say yes or no.`,
    hi: `आपने कहा कि ${phrase}। क्या यह सही है? हाँ या नहीं बोलें।`,
    ta: `நீங்கள் ${phrase} என்று சொன்னீர்கள். இது சரியா? ஆமாம் அல்லது இல்லை என்று சொல்லுங்கள்.`,
    bn: `আপনি বললেন ${phrase}। এটা কি ঠিক? হ্যাঁ বা না বলুন।`,
    te: `మీరు ${phrase} అని చెప్పారు. ఇది సరైనదేనా? అవును లేదా కాదు అని చెప్పండి.`,
    mr: `तुम्ही म्हणालात की ${phrase}. हे बरोबर आहे का? हो किंवा नाही बोला.`,
    kn: `ನೀವು ${phrase} ಎಂದು ಹೇಳಿದ್ದೀರಿ. ಇದು ಸರಿಯೇ? ಹೌದು ಅಥವಾ ಇಲ್ಲ ಎಂದು ಹೇಳಿ.`,
    ml: `നിങ്ങൾ ${phrase} എന്ന് പറഞ്ഞു. ഇത് ശരിയാണോ? അതെ അല്ലെങ്കിൽ ഇല്ല എന്ന് പറയൂ.`,
    gu: `તમે કહ્યું કે ${phrase}. શું તે સાચું છે? હા અથવા ના બોલો.`,
    pa: `ਤੁਸੀਂ ਕਿਹਾ ਕਿ ${phrase}। ਕੀ ਇਹ ਸਹੀ ਹੈ? ਹਾਂ ਜਾਂ ਨਹੀਂ ਬੋਲੋ।`,
    or: `ଆପଣ କହିଲେ ଯେ ${phrase}। ଏହା ଠିକ୍ କି? ହଁ କିମ୍ବା ନା କୁହନ୍ତୁ।`,
    as: `আপুনি ক’লে যে ${phrase}। এইটো ঠিকনে? হয় বা নহয় কওক।`,
    ur: `آپ نے کہا کہ ${phrase}۔ کیا یہ صحیح ہے؟ ہاں یا نہیں کہیں۔`,
  };
  return byLang[lang] || byLang.en;
}

export function buildSaralRetryFieldPrompt(
  spec: RequiredFieldSpec | undefined,
  lang: LanguageCode
): string {
  const question = spec ? getSaralFieldQuestion(spec, lang) : '';
  const byLang: Record<LanguageCode, string> = {
    en: `Okay, let's fix that. ${question}`.trim(),
    hi: `ठीक है, फिर से बताइए। ${question}`.trim(),
    ta: `சரி, மீண்டும் சொல்லுங்கள். ${question}`.trim(),
    bn: `ঠিক আছে, আবার বলুন। ${question}`.trim(),
    te: `సరే, మళ్ళీ చెప్పండి. ${question}`.trim(),
    mr: `ठीक आहे, पुन्हा सांगा. ${question}`.trim(),
    kn: `ಸರಿ, ಮತ್ತೆ ಹೇಳಿ. ${question}`.trim(),
    ml: `ശരി, വീണ്ടും പറയൂ. ${question}`.trim(),
    gu: `ઠીક છે, ફરીથી કહો. ${question}`.trim(),
    pa: `ਠੀਕ ਹੈ, ਦੁਬਾਰਾ ਦੱਸੋ। ${question}`.trim(),
    or: `ଠିକ୍ ଅଛି, ପୁଣି କୁହନ୍ତୁ। ${question}`.trim(),
    as: `ঠিক আছে, আকৌ কওক। ${question}`.trim(),
    ur: `ٹھیک ہے، دوبارہ بتائیں۔ ${question}`.trim(),
  };
  return byLang[lang] || byLang.en;
}

export function buildSaralRepeatYesNoPrompt(
  pending: SaralPendingConfirmation,
  lang: LanguageCode
): string {
  const confirmPrompt = buildSaralConfirmationPrompt({
    fieldKey: pending.fieldKey,
    label: pending.label,
    value: pending.displayValue,
    lang,
  });
  const prefixByLang: Record<LanguageCode, string> = {
    en: 'Please say yes or no.',
    hi: 'कृपया हाँ या नहीं बोलें।',
    ta: 'தயவுசெய்து ஆமாம் அல்லது இல்லை என்று சொல்லுங்கள்.',
    bn: 'দয়া করে হ্যাঁ বা না বলুন।',
    te: 'దయచేసి అవును లేదా కాదు అని చెప్పండి.',
    mr: 'कृपया हो किंवा नाही बोला.',
    kn: 'ದಯವಿಟ್ಟು ಹೌದು ಅಥವಾ ಇಲ್ಲ ಎಂದು ಹೇಳಿ.',
    ml: 'ദയവായി അതെ അല്ലെങ്കിൽ ഇല്ല എന്ന് പറയൂ.',
    gu: 'કૃપા કરીને હા અથવા ના બોલો.',
    pa: 'ਕਿਰਪਾ ਕਰਕੇ ਹਾਂ ਜਾਂ ਨਹੀਂ ਬੋਲੋ।',
    or: 'ଦୟାକରି ହଁ କିମ୍ବା ନା କୁହନ୍ତୁ।',
    as: 'অনুগ্ৰহ কৰি হয় বা নহয় কওক।',
    ur: 'براہ کرم ہاں یا نہیں کہیں۔',
  };
  return `${prefixByLang[lang] || prefixByLang.en} ${confirmPrompt}`;
}

export function buildSaralWhatsAppQuestion(lang: LanguageCode): string {
  const byLang: Record<LanguageCode, string> = {
    en: 'Should I send it on WhatsApp?',
    hi: 'क्या मैं इसे WhatsApp पर भेज दूँ?',
    ta: 'இதை WhatsApp-ல் அனுப்பவா?',
    bn: 'আমি কি এটি WhatsApp-এ পাঠাব?',
    te: 'దీన్ని WhatsApp లో పంపాలా?',
    mr: 'मी हा अर्ज WhatsApp वर पाठवू का?',
    kn: 'ನಾನು ಇದನ್ನು WhatsApp ನಲ್ಲಿ ಕಳುಹಿಸಲೇ?',
    ml: 'ഞാൻ ഇത് WhatsApp-ൽ അയക്കട്ടെ?',
    gu: 'શું હું આને WhatsApp પર મોકલું?',
    pa: 'ਕੀ ਮੈਂ ਇਹ WhatsApp ਤੇ ਭੇਜਾਂ?',
    or: 'ମୁଁ ଏହାକୁ WhatsApp ରେ ପଠାଇବି କି?',
    as: 'মই এইটো WhatsApp-ত পঠিয়ামনে?',
    ur: 'کیا میں اسے WhatsApp پر بھیج دوں؟',
  };
  return byLang[lang] || byLang.en;
}

function getSimpleOfficeName(authority: string, lang: LanguageCode): string {
  let simplified = simplifySpeechForSaral(authority, lang);
  if (!simplified) {
    return lang === 'hi' || lang === 'mr' ? 'सरकारी दफ़्तर' : 'office';
  }
  if (lang === 'hi' || lang === 'mr') {
    simplified = simplified
      .replace(/\bwelfare office\b/gi, 'पेंशन दफ़्तर')
      .replace(/\bration office\b/gi, 'राशन दफ़्तर')
      .replace(/\binformation office\b/gi, 'सूचना दफ़्तर')
      .replace(/\bblock office\b/gi, 'ब्लॉक दफ़्तर')
      .replace(/\bpolice station\b/gi, 'पुलिस थाना')
      .replace(/\bland office\b/gi, 'ज़मीन दफ़्तर')
      .replace(/\bmain bank office\b/gi, 'बैंक दफ़्तर')
      .replace(/\bhealth office\b/gi, 'अस्पताल दफ़्तर')
      .replace(/\bdistrict office\b/gi, 'ज़िला दफ़्तर')
      .replace(/\blocal office\b/gi, 'दफ़्तर');
  }
  return simplified;
}

function getSimplePurposeSentence(docType: DocType, lang: LanguageCode): string {
  const enMap: Record<DocType, string> = {
    pension_complaint: 'It asks them to check your details and start your pension again.',
    ration_card_request: 'It asks them to fix your ration card and give your grain.',
    land_record_correction: 'It asks them to correct your land paper.',
    rti_application: 'It asks the office to give you copies of the needed papers.',
    police_complaint: 'It asks the police station to look into your complaint and help.',
    consumer_complaint: 'It asks them to fix your item or return your money.',
    bank_complaint: 'It asks the bank office to check your account and solve the problem.',
    scholarship_appeal: 'It asks them to check your form and send the scholarship money.',
    wage_complaint: 'It asks them to pay your pending work wages soon.',
    health_service_complaint: 'It asks the health office to provide proper treatment.',
    public_grievance: 'It asks the office to inspect the problem and fix it soon.',
    other_application: 'It asks the office to look at your problem and help soon.',
  };

  const hiMap: Record<DocType, string> = {
    pension_complaint: 'इसमें दफ़्तर से आपकी रुकी हुई पेंशन फिर से शुरू करने को कहा गया है।',
    ration_card_request: 'इसमें राशन कार्ड ठीक करने और अनाज देने को कहा गया है।',
    land_record_correction: 'इसमें ज़मीन के कागज़ की गलती ठीक करने को कहा गया है।',
    rti_application: 'इसमें सरकारी दफ़्तर से ज़रूरी कागज़ और जानकारी माँगी गई है।',
    police_complaint: 'इसमें पुलिस से आपकी समस्या की जाँच कर मदद करने को कहा गया है।',
    consumer_complaint: 'इसमें सामान ठीक करने या पैसे वापस करने को कहा गया है।',
    bank_complaint: 'इसमें बैंक दफ़्तर से खाते की समस्या सुलझाने को कहा गया है।',
    scholarship_appeal: 'इसमें छात्रवृत्ति के पैसे जल्द भेजने को कहा गया है।',
    wage_complaint: 'इसमें आपकी बकाया मज़दूरी जल्द देने को कहा गया है।',
    health_service_complaint: 'इसमें अस्पताल में सही इलाज की माँग की गई है।',
    public_grievance: 'इसमें दफ़्तर से समस्या को जल्द ठीक करने को कहा गया है।',
    other_application: 'इसमें दफ़्तर से आपकी मदद करने को कहा गया है।',
  };

  if (lang === 'hi') return hiMap[docType] || hiMap.other_application;
  if (lang === 'en') return enMap[docType] || enMap.other_application;

  const taMap: Record<DocType, string> = {
    pension_complaint: 'உங்கள் ஓய்வூதியத்தை மீண்டும் வழங்க இதில் கேட்கப்பட்டுள்ளது.',
    ration_card_request: 'உங்கள் ரேஷன் கார்டைச் சரிசெய்து அரிசி வழங்க இதில் கேட்கப்பட்டுள்ளது.',
    land_record_correction: 'உங்கள் நில ஆவணத்தைச் சரிசெய்ய இதில் கேட்கப்பட்டுள்ளது.',
    rti_application: 'அலுவலகத்திடமிருந்து தேவையான தகவலைக் கேட்கிறது.',
    police_complaint: 'உங்கள் புகாரை விசாரித்து உதவுமாறு இதில் கேட்கப்பட்டுள்ளது.',
    consumer_complaint: 'பணத்தைத் திருப்பித் தர அல்லது சரிசெய்ய இதில் கேட்கப்பட்டுள்ளது.',
    bank_complaint: 'உங்கள் வங்கிக் கணக்குப் பிரச்சனையைத் தீர்க்க இதில் கேட்கப்பட்டுள்ளது.',
    scholarship_appeal: 'உதவித்தொகையை விரைவில் வழங்க இதில் கேட்கப்பட்டுள்ளது.',
    wage_complaint: 'உங்கள் நிலுவைச் சம்பளத்தை விரைவில் வழங்க இதில் கேட்கப்பட்டுள்ளது.',
    health_service_complaint: 'சரியான மருத்துவ உதவி வழங்க இதில் கேட்கப்பட்டுள்ளது.',
    public_grievance: 'உங்கள் பிரச்சனையை விரைவில் தீர்க்க இதில் கேட்கப்பட்டுள்ளது.',
    other_application: 'உங்கள் பிரச்சனைக்கு உதவுமாறு இதில் கேட்கப்பட்டுள்ளது.',
  };
  if (lang === 'ta') return taMap[docType] || taMap.other_application;

  const bnMap: Record<DocType, string> = {
    pension_complaint: 'এতে আপনার বন্ধ হওয়া পেনশন আবার চালু করতে বলা হয়েছে।',
    ration_card_request: 'এতে রেশন কার্ড ঠিক করে চাল-গম দিতে বলা হয়েছে।',
    land_record_correction: 'এতে জমির কাগজ ঠিক করতে বলা হয়েছে।',
    rti_application: 'এতে অফিসের কাছ থেকে দরকারি তথ্য চাওয়া হয়েছে।',
    police_complaint: 'এতে পুলিশকে তদন্ত করে সাহায্য করতে বলা হয়েছে।',
    consumer_complaint: 'এতে টাকা ফেরত বা জিনিস ঠিক করে দিতে বলা হয়েছে।',
    bank_complaint: 'এতে ব্যাংক অফিসকে সমস্যা সমাধান করতে বলা হয়েছে।',
    scholarship_appeal: 'এতে বৃত্তির টাকা দ্রুত পাঠাতে বলা হয়েছে।',
    wage_complaint: 'এতে আপনার বাকি মজুরি দ্রুত দিতে বলা হয়েছে।',
    health_service_complaint: 'এতে সঠিক চিকিৎসার ব্যবস্থা করতে বলা হয়েছে।',
    public_grievance: 'এতে অফিসকে সমস্যাটি দ্রুত ঠিক করতে বলা হয়েছে।',
    other_application: 'এতে আপনার সমস্যার সমাধান করতে বলা হয়েছে।',
  };
  if (lang === 'bn') return bnMap[docType] || bnMap.other_application;

  const teMap: Record<DocType, string> = {
    pension_complaint: 'ఆగిపోయిన మీ పెన్షన్‌ను మళ్ళీ ఇవ్వాలని ఇందులో కోరాము.',
    ration_card_request: 'మీ రేషన్ కార్డు సరిచేసి బియ్యం ఇవ్వాలని ఇందులో కోరాము.',
    land_record_correction: 'మీ భూమి కాగితాలను సరిచేయాలని ఇందులో కోరాము.',
    rti_application: 'ఆఫీస్ నుండి కావాల్సిన సమాచారం ఇవ్వాలని ఇందులో కోరాము.',
    police_complaint: 'మీ సమస్యపై విచారించి సహాయం చేయాలని కోరాము.',
    consumer_complaint: 'డబ్బులు వెనక్కి ఇవ్వాలని లేదా సరిచేయాలని కోరాము.',
    bank_complaint: 'మీ బ్యాంక్ ఖాతా సమస్యను పరిష్కరించాలని కోరాము.',
    scholarship_appeal: 'మీ స్కాలర్‌షిప్ డబ్బులు త్వరగా ఇవ్వాలని కోరాము.',
    wage_complaint: 'మీ బకాయి కూలీ డబ్బులు త్వరగా ఇవ్వాలని కోరాము.',
    health_service_complaint: 'సరైన వైద్యం అందించాలని ఆఫీస్‌ను కోరాము.',
    public_grievance: 'ఈ సమస్యను త్వరగా పరిష్కరించాలని ఆఫీస్‌ను కోరాము.',
    other_application: 'మీ సమస్యకు సహాయం చేయాలని ఆఫీస్‌ను కోరాము.',
  };
  if (lang === 'te') return teMap[docType] || teMap.other_application;

  const mrMap: Record<DocType, string> = {
    pension_complaint: 'यामध्ये तुमचे बंद झालेले पेन्शन पुन्हा सुरू करण्याची विनंती केली आहे.',
    ration_card_request: 'यामध्ये रेशन कार्ड दुरुस्त करून धान्य देण्याची विनंती केली आहे.',
    land_record_correction: 'यामध्ये जमिनीच्या कागदातील चूक दुरुस्त करण्याची विनंती केली आहे.',
    rti_application: 'यामध्ये सरकारी दफ़्तरमधून आवश्यक माहिती मागितली आहे.',
    police_complaint: 'यामध्ये पोलिसांना तपास करून मदत करण्याची विनंती केली आहे.',
    consumer_complaint: 'यामध्ये पैसे परत किंवा वस्तू दुरुस्त करण्याची विनंती केली आहे.',
    bank_complaint: 'यामध्ये बँक दफ़्तरला खात्याची अडचण सोडवायला सांगितले आहे.',
    scholarship_appeal: 'यामध्ये शिष्यवृत्तीचे पैसे लवकर देण्याची विनंती केली आहे.',
    wage_complaint: 'यामध्ये तुमची थकलेली मजुरी लवकर देण्याची विनंती केली आहे.',
    health_service_complaint: 'यामध्ये योग्य उपचार मिळण्याची विनंती केली आहे.',
    public_grievance: 'यामध्ये दफ़्तरला अडचण लवकर सोडवायला सांगितले आहे.',
    other_application: 'यामध्ये दफ़्तरला मदत करण्याची विनंती केली आहे.',
  };
  if (lang === 'mr') return mrMap[docType] || mrMap.other_application;

  const knMap: Record<DocType, string> = {
    pension_complaint: 'ನಿಂತಿರುವ ನಿಮ್ಮ ಪಿಂಚಣಿಯನ್ನು ಮತ್ತೆ ಪ್ರಾರಂಭಿಸಲು ಇದರಲ್ಲಿ ಕೇಳಲಾಗಿದೆ.',
    ration_card_request: 'ನಿಮ್ಮ ರೇಷನ್ ಕಾರ್ಡ್ ಸರಿಪಡಿಸಿ ಆಹಾರ ಧಾನ್ಯ ನೀಡಲು ಇದರಲ್ಲಿ ಕೇಳಲಾಗಿದೆ.',
    land_record_correction: 'ನಿಮ್ಮ ಜಮೀನಿನ ದಾಖಲೆಯನ್ನು ಸರಿಪಡಿಸಲು ಇದರಲ್ಲಿ ಕೇಳಲಾಗಿದೆ.',
    rti_application: 'ಕಚೇರಿಯಿಂದ ಬೇಕಾದ ಕಾಗದಪತ್ರ ಮತ್ತು ಮಾಹಿತಿ ನೀಡಲು ಕೇಳಲಾಗಿದೆ.',
    police_complaint: 'ನಿಮ್ಮ ದೂರನ್ನು ಪರಿಶೀಲಿಸಿ ಸಹಾಯ ಮಾಡಲು ಕೇಳಲಾಗಿದೆ.',
    consumer_complaint: 'ಹಣವನ್ನು ಹಿಂತಿರುಗಿಸಲು ಅಥವಾ ವಸ್ತುವನ್ನು ಸರಿಪಡಿಸಲು ಕೇಳಲಾಗಿದೆ.',
    bank_complaint: 'ನಿಮ್ಮ ಬ್ಯಾಂಕ್ ಖಾತೆಯ ತೊಂದರೆಯನ್ನು ಸರಿಪಡಿಸಲು ಕೇಳಲಾಗಿದೆ.',
    scholarship_appeal: 'ವಿದ್ಯಾರ್ಥಿವೇತನದ ಹಣವನ್ನು ಬೇಗನೆ ಕಳುಹಿಸಲು ಕೇಳಲಾಗಿದೆ.',
    wage_complaint: 'ಬಾಕಿ ಇರುವ ಕೂಲಿ ಹಣವನ್ನು ಬೇಗನೆ ನೀಡಲು ಕೇಳಲಾಗಿದೆ.',
    health_service_complaint: 'ಸರಿಯಾದ ಚಿಕಿತ್ಸೆ ನೀಡಲು ಕೇಳಲಾಗಿದೆ.',
    public_grievance: 'ಸಮಸ್ಯೆಯನ್ನು ಬೇಗನೆ ಸರಿಪಡಿಸಲು ಕಚೇರಿಗೆ ಕೇಳಲಾಗಿದೆ.',
    other_application: 'ನಿಮ್ಮ ಸಮಸ್ಯೆಗೆ ಸಹಾಯ ಮಾಡಲು ಕಚೇರಿಗೆ ಕೇಳಲಾಗಿದೆ.',
  };
  if (lang === 'kn') return knMap[docType] || knMap.other_application;

  const mlMap: Record<DocType, string> = {
    pension_complaint: 'മുടങ്ങിയ പെൻഷൻ വീണ്ടും നൽകാൻ ഇതിൽ ആവശ്യപ്പെടുന്നു.',
    ration_card_request: 'നിങ്ങളുടെ റേഷൻ കാർഡ് ശരിയാക്കി അരി നൽകാൻ ഇതിൽ ആവശ്യപ്പെടുന്നു.',
    land_record_correction: 'നിങ്ങളുടെ ഭൂമി രേഖയിലെ തെറ്റ് തിരുത്താൻ ഇതിൽ ആവശ്യപ്പെടുന്നു.',
    rti_application: 'ആവശ്യമായ രേഖകളും വിവരങ്ങളും നൽകാൻ ഓഫീസിനോട് ചോദിക്കുന്നു.',
    police_complaint: 'നിങ്ങളുടെ പരാതി പരിശോധിച്ച് സഹായിക്കാൻ ആവശ്യപ്പെടുന്നു.',
    consumer_complaint: 'പണം തിരികെ നൽകാനോ സാധനം ശരിയാക്കാനോ ആവശ്യപ്പെടുന്നു.',
    bank_complaint: 'ബാങ്ക് അക്കൗണ്ടിലെ പ്രശ്നം പരിഹരിക്കാൻ ആവശ്യപ്പെടുന്നു.',
    scholarship_appeal: 'സ്കോളർഷിപ്പ് തുക ഉടൻ നൽകാൻ ആവശ്യപ്പെടുന്നു.',
    wage_complaint: 'കുടിശ്ശികയുള്ള കൂലി ഉടൻ നൽകാൻ ആവശ്യപ്പെടുന്നു.',
    health_service_complaint: 'ശരിയായ ചികിത്സ നൽകാൻ ആവശ്യപ്പെടുന്നു.',
    public_grievance: 'പ്രശ്നം ഉടൻ പരിഹരിക്കാൻ ഓഫീസിനോട് ആവശ്യപ്പെടുന്നു.',
    other_application: 'നിങ്ങളുടെ പ്രശ്നത്തിൽ സഹായിക്കാൻ ഓഫീസിനോട് ആവശ്യപ്പെടുന്നു.',
  };
  if (lang === 'ml') return mlMap[docType] || mlMap.other_application;

  const guMap: Record<DocType, string> = {
    pension_complaint: 'તેમાં તમારું અટકેલું પેન્શન ફરી શરૂ કરવા કહેવામાં આવ્યું છે.',
    ration_card_request: 'તેમાં તમારું રેશન કાર્ડ સુધારીને અનાજ આપવા કહેવામાં આવ્યું છે.',
    land_record_correction: 'તેમાં જમીનના કાગળની ભૂલ સુધારવા કહેવામાં આવ્યું છે.',
    rti_application: 'તેમાં કચેરી પાસેથી જરૂરી કાગળો અને માહિતી માગવામાં આવી છે.',
    police_complaint: 'તેમાં તપાસ કરીને તમને મદદ કરવા કહેવામાં આવ્યું છે.',
    consumer_complaint: 'તેમાં પૈસા પાછા આપવા કે વસ્તુ સુધારી આપવા કહેવામાં આવ્યું છે.',
    bank_complaint: 'તેમાં બેંક ખાતાની સમસ્યા ઉકેલવા કહેવામાં આવ્યું છે.',
    scholarship_appeal: 'તેમાં શિષ્યવૃત્તિના પૈસા જલદી મોકલવા કહેવામાં આવ્યું છે.',
    wage_complaint: 'તેમાં બાકી મજૂરી જલદી ચૂકવવા કહેવામાં આવ્યું છે.',
    health_service_complaint: 'તેમાં યોગ્ય સારવાર આપવા કહેવામાં આવ્યું છે.',
    public_grievance: 'તેમાં સમસ્યા જલદી ઉકેલવા કચેરીને કહેવામાં આવ્યું છે.',
    other_application: 'તેમાં કચેરીને તમારી મદદ કરવા કહેવામાં આવ્યું છે.',
  };
  if (lang === 'gu') return guMap[docType] || guMap.other_application;

  const paMap: Record<DocType, string> = {
    pension_complaint: 'ਇਸ ਵਿੱਚ ਤੁਹਾਡੀ ਰੁਕੀ ਹੋਈ ਪੈਨਸ਼ਨ ਮੁੜ ਸ਼ੁਰੂ ਕਰਨ ਲਈ ਕਿਹਾ ਗਿਆ ਹੈ।',
    ration_card_request: 'ਇਸ ਵਿੱਚ ਰਾਸ਼ਨ ਕਾਰਡ ਠੀਕ ਕਰਕੇ ਅਨਾਜ ਦੇਣ ਲਈ ਕਿਹਾ ਗਿਆ ਹੈ।',
    land_record_correction: 'ਇਸ ਵਿੱਚ ਜ਼ਮੀਨ ਦੇ ਕਾਗਜ਼ ਦੀ ਗਲਤੀ ਠੀਕ ਕਰਨ ਲਈ ਕਿਹਾ ਗਿਆ ਹੈ।',
    rti_application: 'ਇਸ ਵਿੱਚ ਦਫ਼ਤਰ ਤੋਂ ਲੋੜੀਂਦੇ ਕਾਗਜ਼ ਅਤੇ ਜਾਣਕਾਰੀ ਮੰਗੀ ਗਈ ਹੈ।',
    police_complaint: 'ਇਸ ਵਿੱਚ ਜਾਂਚ ਕਰਕੇ ਮਦਦ ਕਰਨ ਲਈ ਕਿਹਾ ਗਿਆ ਹੈ।',
    consumer_complaint: 'ਇਸ ਵਿੱਚ ਪੈਸੇ ਵਾਪਸ ਕਰਨ ਜਾਂ ਚੀਜ਼ ਠੀਕ ਕਰਨ ਲਈ ਕਿਹਾ ਗਿਆ ਹੈ।',
    bank_complaint: 'ਇਸ ਵਿੱਚ ਬੈਂਕ ਖਾਤੇ ਦੀ ਸਮੱਸਿਆ ਹੱਲ ਕਰਨ ਲਈ ਕਿਹਾ ਗਿਆ ਹੈ।',
    scholarship_appeal: 'ਇਸ ਵਿੱਚ ਵਜ਼ੀਫ਼ੇ ਦੇ ਪੈਸੇ ਜਲਦੀ ਭੇਜਣ ਲਈ ਕਿਹਾ ਗਿਆ ਹੈ।',
    wage_complaint: 'ਇਸ ਵਿੱਚ ਤੁਹਾਡੀ ਬਕਾਇਆ ਮਜ਼ਦੂਰੀ ਜਲਦੀ ਦੇਣ ਲਈ ਕਿਹਾ ਗਿਆ ਹੈ।',
    health_service_complaint: 'ਇਸ ਵਿੱਚ ਸਹੀ ਇਲਾਜ ਦੇਣ ਲਈ ਕਿਹਾ ਗਿਆ ਹੈ।',
    public_grievance: 'ਇਸ ਵਿੱਚ ਸਮੱਸਿਆ ਨੂੰ ਜਲਦੀ ਠੀਕ ਕਰਨ ਲਈ ਕਿਹਾ ਗਿਆ ਹੈ।',
    other_application: 'ਇਸ ਵਿੱਚ ਦਫ਼ਤਰ ਨੂੰ ਤੁਹਾਡੀ ਮਦਦ ਕਰਨ ਲਈ ਕਿਹਾ ਗਿਆ ਹੈ।',
  };
  if (lang === 'pa') return paMap[docType] || paMap.other_application;

  const orMap: Record<DocType, string> = {
    pension_complaint: 'ଏଥିରେ ବନ୍ଦ ହୋଇଥିବା ଆପଣଙ୍କ ପେନସନ୍ ପୁଣି ଚାଲୁ କରିବାକୁ କୁହାଯାଇଛି।',
    ration_card_request: 'ଏଥିରେ ରାସନ କାର୍ଡ ଠିକ୍ କରି ଚାଉଳ-ଗହମ ଦେବାକୁ କୁହାଯାଇଛି।',
    land_record_correction: 'ଏଥିରେ ଜମି କାଗଜର ଭୁଲ୍ ସଂଶୋଧନ କରିବାକୁ କୁହାଯାଇଛି।',
    rti_application: 'ଏଥିରେ ଅଫିସରୁ ଆବଶ୍ୟକ କାଗଜ ଓ ତଥ୍ୟ ମଗାଯାଇଛି।',
    police_complaint: 'ଏଥିରେ ତଦନ୍ତ କରି ସାହାଯ୍ୟ କରିବାକୁ କୁହାଯାଇଛି।',
    consumer_complaint: 'ଏଥିରେ ଟଙ୍କା ଫେରସ୍ତ କିମ୍ବା ଜିନିଷ ସଜାଡ଼ିବାକୁ କୁହାଯାଇଛି।',
    bank_complaint: 'ଏଥିରେ ବ୍ୟାଙ୍କ ଖାତାର ଅସୁବିଧା ସମାଧାନ କରିବାକୁ କୁହାଯାଇଛି।',
    scholarship_appeal: 'ଏଥିରେ ଛାତ୍ରବୃତ୍ତି ଟଙ୍କା ଶୀଘ୍ର ଦେବାକୁ କୁହାଯାଇଛି।',
    wage_complaint: 'ଏଥିରେ ବାକି ମଜୁରି ଶୀଘ୍ର ଦେବାକୁ କୁହାଯାଇଛି।',
    health_service_complaint: 'ଏଥିରେ ସଠିକ୍ ଚିକିତ୍ସା ଯୋଗାଇବାକୁ କୁହାଯାଇଛି।',
    public_grievance: 'ଏଥିରେ ସମସ୍ୟାକୁ ଶୀଘ୍ର ସମାଧାନ କରିବାକୁ କୁହାଯାଇଛି।',
    other_application: 'ଏଥିରେ ଅଫିସକୁ ଆପଣଙ୍କୁ ସାହାଯ୍ୟ କରିବାକୁ କୁହାଯାଇଛି।',
  };
  if (lang === 'or') return orMap[docType] || orMap.other_application;

  const asMap: Record<DocType, string> = {
    pension_complaint: 'ইয়াত আপোনাৰ বন্ধ হোৱা পেঞ্চন আকৌ আৰম্ভ কৰিবলৈ কোৱা হৈছে।',
    ration_card_request: 'ইয়াত ৰেচন কাৰ্ড ঠিক কৰি চাউল-আটা দিবলৈ কোৱা হৈছে।',
    land_record_correction: 'ইয়াত মাটিৰ কাগজৰ ভুল শুধৰাবলৈ কোৱা হৈছে।',
    rti_application: 'ইয়াত অফিচৰ পৰা প্ৰয়োজনীয় কাগজ আৰু তথ্য বিচৰা হৈছে।',
    police_complaint: 'ইয়াত তদন্ত কৰি সহায় কৰিবলৈ কোৱা হৈছে।',
    consumer_complaint: 'ইয়াত টকা ঘূৰাই দিবলৈ বা বস্তুটো ঠিক কৰিবলৈ কোৱা হৈছে।',
    bank_complaint: 'ইয়াত বেংক একাউণ্টৰ সমস্যা সমাধান কৰিবলৈ কোৱা হৈছে।',
    scholarship_appeal: 'ইয়াত জলপানিৰ টকা সোনকালে পঠিয়াবলৈ কোৱা হৈছে।',
    wage_complaint: 'ইয়াত বাকী থকা মজুৰি সোনকালে দিবলৈ কোৱা হৈছে।',
    health_service_complaint: 'ইয়াত সঠিক চিকিৎসা দিবলৈ কোৱা হৈছে।',
    public_grievance: 'ইয়াত সমস্যাটো সোনকালে সমাধান কৰিবলৈ কোৱা হৈছে।',
    other_application: 'ইয়াত আপোনাৰ সমস্যাত সহায় কৰিবলৈ কোৱা হৈছে।',
  };
  if (lang === 'as') return asMap[docType] || asMap.other_application;

  const urMap: Record<DocType, string> = {
    pension_complaint: 'اس میں آپ کی رکی ہوئی پنشن دوبارہ شروع کرنے کو کہا گیا ہے۔',
    ration_card_request: 'اس میں راشن کارڈ درست کر کے اناج دینے کو کہا گیا ہے۔',
    land_record_correction: 'اس میں زمین کے کاغذ کی غلطی درست کرنے کو کہا گیا ہے۔',
    rti_application: 'اس میں دفتر سے ضروری کاغذات اور معلومات مانگی گئی ہیں۔',
    police_complaint: 'اس میں جانچ کر کے مدد کرنے کو کہا گیا ہے۔',
    consumer_complaint: 'اس میں پیسے واپس کرنے یا سامان ٹھیک کرنے کو کہا گیا ہے۔',
    bank_complaint: 'اس میں بینک کھاتے کا مسئلہ حل کرنے کو کہا گیا ہے۔',
    scholarship_appeal: 'اس میں وظیفے کے پیسے جلد بھیجنے کو کہا گیا ہے۔',
    wage_complaint: 'اس میں باقی مزدوری جلد دینے کو کہا گیا ہے۔',
    health_service_complaint: 'اس میں صحیح علاج کی فراہمی کا کہا گیا ہے۔',
    public_grievance: 'اس میں دفتر سے مسئلہ جلد حل کرنے کو کہا گیا ہے۔',
    other_application: 'اس میں دفتر سے آپ کی مدد کرنے کو کہا گیا ہے۔',
  };
  return urMap[docType] || enMap[docType] || enMap.other_application;
}

/**
 * Builds a clear 2-line plain summary in everyday words (never reading the full formal letter).
 */
export function buildSaralTwoLineSummary(
  caseState: CaseState,
  lang: LanguageCode
): string {
  const nameVal = caseState.fields.find((f) =>
    /^(applicant\s*)?(full\s*)?(name|citizen|petitioner|नाम|नाव|ಹೆಸರು|പേര്|નામ|ਨਾਂ|ନାମ|নাম|نام)$/i.test(
      f.label.trim()
    )
  )?.value;
  const officeName = getSimpleOfficeName(caseState.authority, lang);
  const purposeLine = getSimplePurposeSentence(caseState.doc_type, lang);

  const line1ByLang: Record<LanguageCode, string> = {
    en: `${nameVal ? `${nameVal}, your` : 'Your'} letter to the ${officeName} is ready.`,
    hi: `${nameVal ? `${nameVal} जी, ` : ''}${officeName} के नाम आपकी अर्ज़ी तैयार है।`,
    ta: `${nameVal ? `${nameVal}, ` : ''}${officeName} அனுப்ப வேண்டிய உங்கள் கடிதம் தயாராக உள்ளது.`,
    bn: `${nameVal ? `${nameVal}, ` : ''}${officeName}-এর জন্য আপনার চিঠি তৈরি হয়েছে।`,
    te: `${nameVal ? `${nameVal} గారు, ` : ''}${officeName} కు పంపాల్సిన మీ ఉత్తరం సిద్ధంగా ఉంది.`,
    mr: `${nameVal ? `${nameVal}, ` : ''}${officeName} साठी तुमचा अर्ज तयार आहे.`,
    kn: `${nameVal ? `${nameVal}, ` : ''}${officeName} ಗೆ ಕಳುಹಿಸಲು ನಿಮ್ಮ ಪತ್ರ ಸಿದ್ಧವಾಗಿದೆ.`,
    ml: `${nameVal ? `${nameVal}, ` : ''}${officeName} എന്നതിലേക്കുള്ള നിങ്ങളുടെ കത്ത് തയ്യാറാണ്.`,
    gu: `${nameVal ? `${nameVal}, ` : ''}${officeName} માટે તમારો પત્ર તૈયાર છે.`,
    pa: `${nameVal ? `${nameVal}, ` : ''}${officeName} ਲਈ ਤੁਹਾਡੀ ਚਿੱਠੀ ਤਿਆਰ ਹੈ।`,
    or: `${nameVal ? `${nameVal}, ` : ''}${officeName} ପାଇଁ ଆପଣଙ୍କ ଚିଠି ପ୍ରସ୍ତୁତ।`,
    as: `${nameVal ? `${nameVal}, ` : ''}${officeName}-লৈ আপোনাৰ চিঠি সাজু।`,
    ur: `${nameVal ? `${nameVal}، ` : ''}${officeName} کے نام آپ کا خط تیار ہے۔`,
  };

  return simplifySpeechForSaral(
    `${line1ByLang[lang] || line1ByLang.en}\n${purposeLine}`,
    lang
  );
}

export function buildSaralReadySpeechAndReply(
  caseState: CaseState,
  lang: LanguageCode
): string {
  const twoLineSummary = buildSaralTwoLineSummary(caseState, lang);
  const whatsappQuestion = buildSaralWhatsAppQuestion(lang);
  return `${twoLineSummary}\n${whatsappQuestion}`;
}

export function getSaralWhatsAppOpeningReply(lang: LanguageCode): string {
  const byLang: Record<LanguageCode, string> = {
    en: 'Opening WhatsApp to send your letter.',
    hi: 'आपकी अर्ज़ी भेजने के लिए WhatsApp खोल रहे हैं।',
    ta: 'உங்கள் கடிதத்தை அனுப்ப WhatsApp திறக்கப்படுகிறது.',
    bn: 'আপনার চিঠি পাঠাতে WhatsApp খোলা হচ্ছে।',
    te: 'మీ ఉత్తరం పంపడానికి WhatsApp తెరుస్తున్నాము.',
    mr: 'तुमचा अर्ज पाठवण्यासाठी WhatsApp उघडत आहे.',
    kn: 'ನಿಮ್ಮ ಪತ್ರವನ್ನು ಕಳುಹಿಸಲು WhatsApp ತೆರೆಯಲಾಗುತ್ತಿದೆ.',
    ml: 'നിങ്ങളുടെ കത്ത് അയയ്ക്കാൻ WhatsApp തുറക്കുന്നു.',
    gu: 'તમારો પત્ર મોકલવા માટે WhatsApp ખોલી રહ્યા છીએ.',
    pa: 'ਤੁਹਾਡੀ ਚਿੱਠੀ ਭੇਜਣ ਲਈ WhatsApp ਖੋਲ੍ਹ ਰਹੇ ਹਾਂ।',
    or: 'ଆପଣଙ୍କ ଚିଠି ପଠାଇବା ପାଇଁ WhatsApp ଖୋଲାଯାଉଛି।',
    as: 'আপোনাৰ চিঠি পঠিয়াবলৈ WhatsApp খোলা হৈছে।',
    ur: 'آپ کا خط بھیجنے کے لیے WhatsApp کھولا جا رہا ہے۔',
  };
  return byLang[lang] || byLang.en;
}

export function getSaralWhatsAppDeclinedReply(lang: LanguageCode): string {
  const byLang: Record<LanguageCode, string> = {
    en: 'Okay, I will not send it on WhatsApp. Your letter is ready on the screen.',
    hi: 'ठीक है, इसे WhatsApp पर नहीं भेजेंगे। आपकी अर्ज़ी स्क्रीन पर तैयार है।',
    ta: 'சரி, WhatsApp-ல் அனுப்பவில்லை. உங்கள் கடிதம் திரையில் தயாராக உள்ளது.',
    bn: 'ঠিক আছে, WhatsApp-এ পাঠাব না। আপনার চিঠি স্ক্রিনে তৈরি আছে।',
    te: 'సరే, WhatsApp లో పంపము. మీ ఉత్తరం స్క్రీన్ పై సిద్ధంగా ఉంది.',
    mr: 'ठीक आहे, WhatsApp वर पाठवत नाही. तुमचा अर्ज स्क्रीनवर तयार आहे.',
    kn: 'ಸರಿ, WhatsApp ನಲ್ಲಿ ಕಳುಹಿಸುವುದಿಲ್ಲ. ನಿಮ್ಮ ಪತ್ರ ಪರದೆಯ ಮೇಲೆ ಸಿದ್ಧವಾಗಿದೆ.',
    ml: 'ശരി, WhatsApp-ൽ അയക്കില്ല. നിങ്ങളുടെ കത്ത് സ്ക്രീനിൽ തയ്യാറാണ്.',
    gu: 'ઠીક છે, WhatsApp પર નહીં મોકલીએ. તમારો પત્ર સ્ક્રીન પર તૈયાર છે.',
    pa: 'ਠੀਕ ਹੈ, WhatsApp ਤੇ ਨਹੀਂ ਭੇਜਾਂਗੇ। ਤੁਹਾਡੀ ਚਿੱਠੀ ਸਕ੍ਰੀਨ ਤੇ ਤਿਆਰ ਹੈ।',
    or: 'ଠିକ୍ ଅଛି, WhatsApp ରେ ପଠାଯିବ ନାହିଁ। ଆପଣଙ୍କ ଚିଠି ସ୍କ୍ରିନରେ ପ୍ରସ୍ତୁତ।',
    as: 'ঠিক আছে, WhatsApp-ত নপঠিয়াওঁ। আপোনাৰ চিঠি স্ক্ৰীনত সাজু আছে।',
    ur: 'ٹھیک ہے، WhatsApp پر نہیں بھیجیں گے۔ آپ کا خط اسکرین پر تیار ہے۔',
  };
  return byLang[lang] || byLang.en;
}

export function getSaralOffTopicReply(
  lang: LanguageCode,
  isSilence: boolean
): { text: string; lang: string } {
  const bcp47 = LANGUAGE_OPTIONS_BY_CODE.get(lang)?.bcp47 || 'hi-IN';
  if (isSilence) {
    const byLang: Record<LanguageCode, string> = {
      en: 'I did not hear anything clearly. Please tap the big red button and tell me your problem.',
      hi: 'मुझे आवाज़ साफ़ सुनाई नहीं दी। बड़ा लाल बटन दबाकर अपनी बात बताइए।',
      ta: 'எனக்குத் தெளிவாகக் கேட்கவில்லை. பெரிய சிவப்பு பொத்தானை அழுத்தி உங்கள் பிரச்சனையைச் சொல்லுங்கள்.',
      bn: 'আমি পরিষ্কার শুনতে পাইনি। বড় লাল বোতামে চাপ দিয়ে আপনার সমস্যার কথা বলুন।',
      te: 'నాకు స్పష్టంగా వినిపించలేదు. పెద్ద ఎరుపు బటన్ నొక్కి మీ సమస్య చెప్పండి.',
      mr: 'मला आवाज स्पष्ट ऐकू आला नाही. मोठे लाल बटण दाबून तुमची अडचण सांगा.',
      kn: 'ನನಗೆ ಸ್ಪಷ್ಟವಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ. ದೊಡ್ಡ ಕೆಂಪು ಬಟನ್ ಒತ್ತಿ ನಿಮ್ಮ ಸಮಸ್ಯೆ ಹೇಳಿ.',
      ml: 'എനിക്ക് വ്യക്തമായി കേട്ടില്ല. വലിയ ചുവന്ന ബട്ടൺ അമർത്തി നിങ്ങളുടെ പ്രശ്നം പറയൂ.',
      gu: 'મને સ્પષ્ટ સંભળાયું નહીં. મોટું લાલ બટન દબાવીને તમારી વાત કહો.',
      pa: 'ਮੈਨੂੰ ਸਾਫ਼ ਸੁਣਾਈ ਨਹੀਂ ਦਿੱਤਾ। ਵੱਡਾ ਲਾਲ ਬਟਨ ਦਬਾ ਕੇ ਆਪਣੀ ਗੱਲ ਦੱਸੋ।',
      or: 'ମୁଁ ସ୍ପଷ୍ଟ ଶୁଣିପାରିଲି ନାହିଁ। ବଡ଼ ଲାଲ୍ ବଟନ୍ ଦବାଇ ଆପଣଙ୍କ ଅସୁବିଧା କୁହନ୍ତୁ।',
      as: 'মই ভালদৰে শুনা নাপালোঁ। ডাঙৰ ৰঙা বুটামটো টিপি আপোনাৰ সমস্যা কওক।',
      ur: 'مجھے صاف سنائی نہیں دیا۔ بڑا لال بٹن دبا کر اپنا مسئلہ بتائیں۔',
    };
    return { text: byLang[lang] || byLang.en, lang: bcp47 };
  }

  const byLang: Record<LanguageCode, string> = {
    en: 'I help write letters for government offices, like for pension, ration card, or land papers. What problem do you need a letter for?',
    hi: 'मैं सरकारी दफ़्तर के लिए अर्ज़ी लिखने में मदद करता हूँ — जैसे पेंशन, राशन कार्ड या ज़मीन के कागज़। आपको किस काम के लिए अर्ज़ी लिखवानी है?',
    ta: 'ஓய்வூதியம், ரேஷன் கார்டு, நிலம் போன்ற அரசு அலுவலக வேலைகளுக்குக் கடிதம் எழுத உதவுகிறேன். எதற்காகக் கடிதம் வேண்டும்?',
    bn: 'আমি পেনশন, রেশন কার্ড বা জমির কাগজের জন্য সরকারি অফিসে চিঠি লিখতে সাহায্য করি। কোন সমস্যার জন্য চিঠি লিখব?',
    te: 'పెన్షన్, రేషన్ కార్డు, భూమి కాగితాల కోసం ప్రభుత్వ ఆఫీసులకు ఉత్తరం రాయడంలో సహాయం చేస్తాను. మీకు దేని కోసం ఉత్తరం కావాలి?',
    mr: 'मी पेन्शन, रेशन कार्ड किंवा जमिनीच्या कागदांसाठी सरकारी दफ़्तरला अर्ज लिहायला मदत करतो. कोणत्या कामासाठी अर्ज लिहायचा आहे?',
    kn: 'ಪಿಂಚಣಿ, ರೇಷನ್ ಕಾರ್ಡ್ ಅಥವಾ ಜಮೀನು ಕಾಗದದಂತಹ ಸರ್ಕಾರಿ ಕಚೇರಿ ಕೆಲಸಗಳಿಗೆ ಪತ್ರ ಬರೆಯಲು ನಾನು ಸಹಾಯ ಮಾಡುತ್ತೇನೆ. ನಿಮಗೆ ಯಾವ ಕೆಲಸಕ್ಕೆ ಪತ್ರ ಬೇಕು?',
    ml: 'പെൻഷൻ, റേഷൻ കാർഡ്, ഭൂമി രേഖകൾ തുടങ്ങിയ സർക്കാർ ഓഫീസ് കാര്യങ്ങൾക്ക് കത്ത് എഴുതാൻ ഞാൻ സഹായിക്കും. എന്തിനാണ് കത്ത് വേണ്ടത്?',
    gu: 'હું પેન્શન, રેશન કાર્ડ કે જમીનના કાગળ માટે સરકારી કચેરીનો પત્ર લખવામાં મદદ કરું છું. તમારે કયા કામ માટે પત્ર લખાવવો છે?',
    pa: 'ਮੈਂ ਪੈਨਸ਼ਨ, ਰਾਸ਼ਨ ਕਾਰਡ ਜਾਂ ਜ਼ਮੀਨ ਦੇ ਕਾਗਜ਼ਾਂ ਲਈ ਸਰਕਾਰੀ ਦਫ਼ਤਰ ਦੀ ਚਿੱਠੀ ਲਿਖਣ ਵਿੱਚ ਮਦਦ ਕਰਦਾ ਹਾਂ। ਤੁਹਾਨੂੰ ਕਿਸ ਕੰਮ ਲਈ ਚਿੱਠੀ ਚਾਹੀਦੀ ਹੈ?',
    or: 'ମୁଁ ପେନସନ୍, ରାସନ କାର୍ଡ କିମ୍ବା ଜମି କାଗଜ ପାଇଁ ସରକାରୀ ଅଫିସ୍ ଚିଠି ଲେଖିବାରେ ସାହାଯ୍ୟ କରେ। ଆପଣଙ୍କୁ କେଉଁ କାମ ପାଇଁ ଚିଠି ଦରକାର?',
    as: 'মই পেঞ্চন, ৰেচন কাৰ্ড বা মাটিৰ কাগজৰ বাবে চৰকাৰী অফিচলৈ চিঠি লিখাত সহায় কৰোঁ। আপোনাক কি কামৰ বাবে চিঠি লাগে?',
    ur: 'میں پنشن، راشن کارڈ یا زمین کے کاغذات کے لیے سرکاری دفتر کا خط لکھنے میں مدد کرتا ہوں۔ آپ کو کس کام کے لیے خط لکھوانا ہے؟',
  };
  return { text: byLang[lang] || byLang.en, lang: bcp47 };
}

const LOCATION_LABEL_REGEX =
  /^(location|village|ward|taluk|taluka|block|tehsil|mandal|sub-?division|district|state|pin\s*code|pincode|address|गाँव|ग्राम|ब्लॉक|तहसील|तालुका|जिला|ज़िला|राज्य|पता|கிராமம்|ஊர்|வட்டம்|தாலுகா|மாவட்டம்|மாநிலம்|গ্রাম|জেলা|রাজ্য|గ్రామం|మండలం|జిల్లా|రాష్ట్రం|ಗ್ರಾಮ|ತಾಲೂಕು|ಜಿಲ್ಲೆ|ರಾಜ್ಯ|ഗ്രാമം|താലൂക്ക്|ജില്ല|സംസ്ഥാനം|ગામ|તાલુકો|જિલ્લો|રાજ્ય|ਪਿੰਡ|ਤਹਿਸੀਲ|ਜ਼ਿਲ੍ਹਾ|ਰਾਜ|ଗାଁ|ବ୍ଲକ|ଜିଲ୍ଲା|ରାଜ୍ୟ|গাঁও|ব্লক|জিলা|ৰাজ্য|گاؤں|تحصیل|ضلع|ریاست|پتہ)$/i;
const PROBLEM_LABEL_REGEX = /issue|problem|information|details/i;

function getFieldGroupKey(field: CaseField, docType: DocType): string {
  const lower = field.label.trim().toLowerCase();
  if (LOCATION_LABEL_REGEX.test(lower)) return 'location';
  if (PROBLEM_LABEL_REGEX.test(lower)) {
    return docType === 'rti_application' ? 'information_sought' : 'issue';
  }
  const rule = OFFICE_ROUTING_TABLE[docType] || OFFICE_ROUTING_TABLE.public_grievance;
  const matchedReq = rule.requiredFields.find((r) =>
    r.labelPattern.test(field.label.trim())
  );
  return matchedReq?.key || lower.replace(/[^a-z0-9]+/g, '_');
}

/**
 * Splits newly extracted/updated fields from a Saral turn into:
 * - immediateFields (such as initial problem description inferred from Turn 1)
 * - pendingItems (user-provided answers that must be repeated & confirmed one by one)
 */
export function extractSaralConfirmationItems(
  prevFields: CaseField[],
  nextFields: CaseField[],
  docType: DocType,
  currentlyAskedField?: RequiredFieldSpec
): {
  immediateFields: CaseField[];
  pendingItems: SaralPendingConfirmation[];
} {
  const prevByLabelVal = new Map<string, string>();
  for (const f of prevFields) {
    prevByLabelVal.set(f.label.trim().toLowerCase(), f.value.trim());
  }

  const changedOrNew = nextFields.filter((f) => {
    if (!isFilledFieldValue(f.value)) return false;
    const prevVal = prevByLabelVal.get(f.label.trim().toLowerCase());
    return !prevVal || prevVal.toLowerCase() !== f.value.trim().toLowerCase();
  });

  const immediateFields: CaseField[] = [];
  const pendingItems: SaralPendingConfirmation[] = [];
  const locationFields: CaseField[] = [];

  for (const f of changedOrNew) {
    const groupKey = getFieldGroupKey(f, docType);
    if (groupKey === 'location') {
      locationFields.push(f);
      continue;
    }

    if (groupKey === 'issue' || groupKey === 'information_sought') {
      // Only pause to confirm problem/info if Arzi just asked that specific question
      if (
        currentlyAskedField &&
        (currentlyAskedField.key === 'issue' ||
          currentlyAskedField.key === 'information_sought')
      ) {
        pendingItems.push({
          fieldKey: groupKey,
          label: f.label,
          displayValue: f.value,
          candidateFields: [f],
        });
      } else {
        immediateFields.push(f);
      }
      continue;
    }

    pendingItems.push({
      fieldKey: groupKey,
      label: f.label,
      displayValue: f.value,
      candidateFields: [f],
    });
  }

  if (locationFields.length > 0) {
    // Combine Village / Taluk / District / State from one answer into a single clear confirmation
    const displayValue = locationFields
      .filter((f) => !/^pin\s*code$/i.test(f.label))
      .map((f) => f.value)
      .join(', ');
    pendingItems.push({
      fieldKey: 'location',
      label:
        locationFields.length === 1 ? locationFields[0].label : 'Location',
      displayValue: displayValue || locationFields.map((f) => f.value).join(', '),
      candidateFields: locationFields,
    });
  }

  return { immediateFields, pendingItems };
}

/**
 * Commits confirmed fields into a CaseState and returns the updated CaseState + next missing field spec.
 */
export function buildSaralCaseSnapshot(params: {
  docType: DocType;
  existingFields: CaseField[];
  fieldsToCommit: CaseField[];
  selectedLanguages: LanguageCode[];
  todayDate: string;
  aiAuthority?: string;
  aiLetter?: string;
  letterSource?: LetterSource;
}): {
  caseState: CaseState;
  nextMissingSpec?: RequiredFieldSpec;
} {
  const {
    docType,
    existingFields,
    fieldsToCommit,
    selectedLanguages,
    todayDate,
    aiAuthority,
    aiLetter,
    letterSource = 'template',
  } = params;

  const primaryLang: LanguageCode = selectedLanguages[0] || 'hi';
  const replyLang =
    LANGUAGE_OPTIONS_BY_CODE.get(primaryLang)?.bcp47 || 'hi-IN';

  const mergedFields = mergeCaseFields(existingFields, fieldsToCommit, docType);
  const routed = resolveRoutedAuthority(docType, mergedFields, aiAuthority);
  const missingSpecs = getMissingRequiredFields(docType, mergedFields);
  const missing = missingSpecs.map((m) => m.label);
  const ready = missing.length === 0;
  const letter =
    aiLetter && aiLetter.trim().length > 20 && letterSource === 'ai'
      ? aiLetter.trim()
      : buildTemplateLetter(docType, routed.authority, mergedFields, todayDate);

  const partialCase: CaseState = {
    doc_type: docType,
    authority: routed.authority,
    fields: mergedFields,
    missing,
    ready,
    letter,
    summary_spoken: '',
    reply_language: replyLang,
    letterSource,
    officeReason: routed.officeReason,
  };

  partialCase.summary_spoken = buildSaralTwoLineSummary(partialCase, primaryLang);

  return {
    caseState: partialCase,
    nextMissingSpec: missingSpecs[0],
  };
}
