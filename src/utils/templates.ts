import {
  CaseField,
  CaseState,
  DOC_TYPE_LABELS,
  DocType,
  LANGUAGE_OPTIONS_BY_CODE,
  LanguageCode,
} from '../types';
import {
  OFFICE_ROUTING_TABLE,
  detectDocTypeFromRoutingTable,
} from '../data/officeRouting';

export type InputSource = 'voice' | 'text';

const RETRY_SPOKEN_BY_LANG: Record<LanguageCode, string> = {
  hi: 'माफ़ कीजिए, मैं ठीक से सुन नहीं पाई, कृपया फिर से बोलिए।',
  en: "Sorry, I couldn't hear that clearly, please say it again.",
  ta: 'மன்னிக்கவும், என்னால் தெளிவாகக் கேட்க முடியவில்லை, தயவுசெய்து மீண்டும் சொல்லுங்கள்.',
  bn: 'দুঃখিত, আমি স্পষ্টভাবে শুনতে পাইনি, অনুগ্রহ করে আবার বলুন।',
  te: 'క్షమించండి, నాకు స్పష్టంగా వినిపించలేదు, దయచేసి మళ్ళీ చెప్పండి.',
  mr: 'माफ करा, मला नीट ऐकू आले नाही, कृपया पुन्हा सांगा.',
  kn: 'ಕ್ಷಮಿಸಿ, ನನಗೆ ಸ್ಪಷ್ಟವಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ, ದಯವಿಟ್ಟು ಮತ್ತೆ ಹೇಳಿ.',
  ml: 'ക്ഷമിക്കണം, എനിക്ക് വ്യക്തമായി കേൾക്കാനായില്ല, ദയവായി വീണ്ടും പറയൂ.',
  gu: 'માફ કરશો, મને સ્પષ્ટ સંભળાયું નહીં, કૃપા કરીને ફરીથી બોલો.',
  pa: 'ਮਾਫ਼ ਕਰਨਾ, ਮੈਨੂੰ ਸਾਫ਼ ਸੁਣਾਈ ਨਹੀਂ ਦਿੱਤਾ, ਕਿਰਪਾ ਕਰਕੇ ਦੁਬਾਰਾ ਬੋਲੋ।',
  or: 'କ୍ଷମା କରିବେ, ମୁଁ ସ୍ପଷ୍ଟ ଭାବେ ଶୁଣିପାରିଲି ନାହିଁ, ଦୟାକରି ପୁଣି କୁହନ୍ତୁ।',
  as: 'ক্ষমা কৰিব, মই ভালদৰে শুনা নাপালোঁ, অনুগ্ৰহ কৰি আকৌ কওক।',
  ur: 'معاف کیجیے، میں صاف سن نہیں سکی، براہ کرم دوبارہ بولیں۔',
};

const RETRY_TEXT_BY_LANG: Record<LanguageCode, string> = {
  hi: 'माफ़ कीजिए, मैं इसे प्रोसेस नहीं कर पाई, कृपया फिर से प्रयास करें।',
  en: "I couldn't process that, please try again.",
  ta: 'மன்னிக்கவும், என்னால் அதைச் செயல்படுத்த முடியவில்லை, தயவுசெய்து மீண்டும் முயற்சிக்கவும்.',
  bn: 'দুঃখিত, আমি এটি প্রক্রিয়া করতে পারিনি, অনুগ্রহ করে আবার চেষ্টা করুন।',
  te: 'క్షమించండి, నేను దాన్ని ప్రాసెస్ చేయలేకపోయాను, దయచేసి మళ్ళీ ప్రయత్నించండి.',
  mr: 'माफ करा, मला ते प्रक्रिया करता आले नाही, कृपया पुन्हा प्रयत्न करा.',
  kn: 'ಕ್ಷಮಿಸಿ, ನನಗೆ ಅದನ್ನು ಪ್ರಕ್ರಿಯೆಗೊಳಿಸಲು ಸಾಧ್ಯವಾಗಲില്ല, ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  ml: 'ക്ഷമിക്കണം, എനിക്ക് അത് പ്രോസസ്സ് ചെയ്യാൻ കഴിഞ്ഞില്ല, ദയവായി വീണ്ടും ശ്രമിക്കൂ.',
  gu: 'માફ કરશો, હું તે પ્રક્રિયા કરી શકી નહીં, કૃપા કરીને ફરી પ્રયાસ કરો.',
  pa: 'ਮਾਫ਼ ਕਰਨਾ, ਮੈਂ ਇਸ ਨੂੰ ਪ੍ਰੋਸੈਸ ਨਹੀਂ ਕਰ ਸਕੀ, ਕਿਰਪਾ ਕਰਕੇ ਦੁਬਾਰਾ ਕੋਸ਼ਿਸ਼ ਕਰੋ।',
  or: 'କ୍ଷମା କରିବେ, ମୁଁ ଏହାକୁ ପ୍ରକ୍ରିୟା କରିପାରିଲି ନାହିଁ, ଦୟାକରି ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।',
  as: 'ক্ষমা কৰিব, মই এইটো প্ৰচেছ কৰিব নোৱাৰিলোঁ, অনুগ্ৰহ কৰি আকৌ চেষ্টা কৰক।',
  ur: 'معاف کیجیے، میں اس پر کارروائی نہیں کر سکی، براہ کرم دوبارہ کوشش کریں۔',
};

export function getRetrySpokenMessage(
  selectedLanguages: LanguageCode[],
  inputSource: InputSource = 'voice'
): {
  text: string;
  lang: string;
} {
  const primary: LanguageCode = selectedLanguages[0] || 'hi';
  const bcp47 = LANGUAGE_OPTIONS_BY_CODE.get(primary)?.bcp47 || 'hi-IN';
  const table = inputSource === 'text' ? RETRY_TEXT_BY_LANG : RETRY_SPOKEN_BY_LANG;
  return {
    text: table[primary] || table.en,
    lang: bcp47,
  };
}

export interface TemplateOption {
  docType: DocType;
  label: string;
}

export const TEMPLATE_FALLBACK_OPTIONS: TemplateOption[] = [
  { docType: 'pension_complaint', label: 'Pension Complaint' },
  { docType: 'rti_application', label: 'RTI Application' },
  { docType: 'ration_card_request', label: 'Ration Card' },
  { docType: 'public_grievance', label: 'Public Grievance' },
];

export function detectDocTypeFromText(text: string): DocType {
  return detectDocTypeFromRoutingTable(text);
}

function findField(
  fields: CaseField[],
  pattern: RegExp,
  placeholder: string
): string {
  const match = fields.find(
    (f) =>
      pattern.test(f.label.trim()) &&
      f.value.trim().length > 0 &&
      !/^\[.*\]$/.test(f.value.trim())
  );
  return match ? match.value.trim() : placeholder;
}

const NUMBER_WORD_MAP: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  ek: 1,
  do: 2,
  teen: 3,
  char: 4,
  paanch: 5,
  panch: 5,
  chhah: 6,
  che: 6,
  saat: 7,
  aath: 8,
  nau: 9,
  das: 10,
  एक: 1,
  दो: 2,
  तीन: 3,
  चार: 4,
  पाँच: 5,
  पांच: 5,
  छह: 6,
  सात: 7,
  आठ: 8,
  नौ: 9,
  दस: 10,
  ஒன்று: 1,
  இரண்டு: 2,
  மூன்று: 3,
  நான்கு: 4,
  ஐந்து: 5,
  ஆறு: 6,
  ஏழு: 7,
  எட்டு: 8,
};

function parseCountToken(raw: string): number | null {
  const lower = raw.trim().toLowerCase();
  if (/^\d+$/.test(lower)) {
    const n = Number(lower);
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  return NUMBER_WORD_MAP[lower] ?? null;
}

function extractDurationPhrase(text: string): string | null {
  const monthMatch = text.match(
    /(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|ek|do|teen|char|paanch|panch|chhah|che|saat|aath|nau|das|एक|दो|तीन|चार|पाँच|पांच|छह|सात|आठ|नौ|दस|ஒன்று|இரண்டு|மூன்று|நான்கு|ஐந்து|ஆறு|ஏழு|எட்டு)\s*(?:months?|mahine|mahina|mahinon|maasam|masam|mash|nelalu|tingalu|tingalugalinda|mahinaa|mahineya|maah|महीने|महिने|महीना|महिना|महीनों|महिने|மாத(?:ம்|ங்கள்|மாக)?|মাস|నెల(?:లు|ల)?|ತಿಂಗಳು|ತಿಂಗಳಿಂದ|മാസം|മാസമായി|મહિના|મહિને|ਮਹੀਨੇ|ମାସ|মাহ|مہینے|مہینوں)\b/i
  );
  if (monthMatch?.[1]) {
    const n = parseCountToken(monthMatch[1]);
    if (n) return `for the past ${n} ${n === 1 ? 'month' : 'months'}`;
  }

  const yearMatch = text.match(
    /(\d+|one|two|three|four|five|do|teen|char|एक|दो|तीन|चार|இரண்டு|மூன்று)\s*(?:years?|yrs?|saal|sal|varusham|varsha|varsham|வருடம்|साल|वर्ष|ವರ್ಷ|വർഷം|વર્ષ|ਸਾਲ|ବର୍ଷ|বছৰ|سال)\b/i
  );
  if (yearMatch?.[1]) {
    const n = parseCountToken(yearMatch[1]);
    if (n) return `for the past ${n} ${n === 1 ? 'year' : 'years'}`;
  }

  const weekDayMatch = text.match(
    /(\d+|one|two|three|four|five|six|seven|ten|fifteen|twenty|thirty)\s*(weeks?|days?|din|naal|नाள்|दिन|हफ्ते|ದಿನ|ദിവസം|દિવસ|ਦਿਨ|ଦିନ|দিন|دن)\b/i
  );
  if (weekDayMatch?.[1] && weekDayMatch?.[2]) {
    const n = parseCountToken(weekDayMatch[1]);
    if (n) {
      const isWeek = /week|हफ्ते/i.test(weekDayMatch[2]);
      const unit = isWeek ? (n === 1 ? 'week' : 'weeks') : n === 1 ? 'day' : 'days';
      return `for the past ${n} ${unit}`;
    }
  }

  const sinceMatch = text.match(
    /\bsince\s+((?:january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)(?:\s+\d{4})?|\d{4})\b/i
  );
  if (sinceMatch?.[1]) {
    return `since ${sinceMatch[1].trim()}`;
  }

  return null;
}

function extractFamilyRelation(text: string): string | null {
  if (/\b(wife|spouse|manaivi|pondatti|patni|biwi|hendathi|bharya)\b|மனைவி|पत्नी|बीवी|স্ত্রী|భార్య|ಹೆಂಡತಿ|ಭಾರ್ಯ|ഭാര്യ|પત્ની|ਪਤਨੀ|ସ୍ତ୍ରୀ|পত্নী|بیوی/i.test(text)) {
    return 'wife';
  }
  if (/\b(husband|pati|kanavar|ganda|bharthavu)\b|கணவர்|पति|স্বামী|భర్త|ಗಂಡ|ഭർത്താവ്|પતિ|ਪਤੀ|ସ୍ୱামী|গিৰীয়েক|شوہر/i.test(text)) {
    return 'husband';
  }
  if (/\b(mother|amma|maa|aai|thayi)\b|அம்மா|माँ|अम्मा|মা|అమ్మ|ತಾಯಿ|അമ്മ|માતા|ਮਾਂ|ମା|মা|ماں|والدہ/i.test(text)) {
    return 'mother';
  }
  if (/\b(father|appa|pita|baba|tande)\b|அப்பா|पिता|বাবা|నాన్న|ತಂದೆ|അച്ഛൻ|પિતા|ਪਿਤਾ|ବାପା|দেউতা|والد/i.test(text)) {
    return 'father';
  }
  if (/\b(son|beta|magan|maga|makan)\b|மகன்|बेटा|ছেলে|కొడుకు|ಮಗ|മകൻ|પુત્ર|ਪੁੱਤਰ|ପୁଅ|পুত্ৰ|بیٹا/i.test(text)) {
    return 'son';
  }
  if (/\b(daughter|beti|magal|magalu|makal)\b|மகள்|बेटी|মেয়ে|కూతురు|ಮಗಳು|മകൾ|પુત્રી|ਧੀ|ଝିଅ|কন্যা|بیٹی/i.test(text)) {
    return 'daughter';
  }
  if (/\b(family\s*member|member)\b|सदस्य|குடும்ப|ಕುಟುಂಬ|കുടുംബ|કુટુંબ|ਪਰਿਵਾਰ|ପରିବାର|পৰিয়াল|خاندان/i.test(text)) {
    return 'family member';
  }
  return null;
}

/**
 * Synthesizes a concise, formal English issue sentence from the detected petition
 * type, extracted structured facts, and collected fields. Never pastes raw user
 * words verbatim. Returns null when there are not enough concrete issue details
 * to summarize (callers then use the [Describe the issue] placeholder).
 */
export function synthesizeFormalIssueSummary(
  docType: DocType,
  rawText: string,
  fields: CaseField[] = []
): string | null {
  const text = rawText.trim();
  const durPhrase = extractDurationPhrase(text);

  switch (docType) {
    case 'ration_card_request': {
      const relation = extractFamilyRelation(text);
      const subject = relation ? `My ${relation}'s name` : "A family member's name";
      const hasNameWord = /\b(name|naam|naav|peyar|peru|hesaru|pera|member)\b|पत्नी|बीवी|नाम|பெயர்|மனைவி|নাম|పేరు|ಹೆಸರು|പേര്|નામ|ਨਾਂ|ନାମ|নাম|نام/i.test(text);
      const isRemoved =
        /(remov|delet|cut|missing|omit|drop|hata|hataya|hatadi|kat|neek|niik|thook|tegedu|kaley|neekki)/i.test(text) ||
        /நீக்க|हटा|कट|বাদ|తొలగించ|ತೆಗೆದು|നീക്കം|કાઢી|ਹਟਾ|ବାଦ|আঁতৰ|حذف|ہٹا/i.test(text);
      const isAdded =
        /\b(add|include|enroll|enrol|insert|jod|jodna|serkka|serkkanum|serisu)\b|சேர்க்க|जोड़|ಸೇರಿಸ|ചേർക്ക|ઉમેર|ਸ਼ਾਮਲ|ଯୋଡ଼|যোগ|شامل/i.test(text);
      const isCorrection =
        /\b(correct|correction|spelling|wrong|mistake|update|change|thappu|sari\s*pann|sudhar)\b|திருத்த|सुधार|गलत|ತಪ್ಪು|സരിയാക്ക|સુધાર|ਸੋਧ|ସଂଶোধন|শুদ্ধ|درست/i.test(text);
      const isNewCard =
        /\b(new\s+(?:ration\s+)?card|renew|duplicate|lost\s+card|reissue)\b|புதிய\s*ரேஷன்|नया\s*राशन|ಹೊಸ\s*ರೇಷನ್|പുതിയ\s*റേഷൻ|નવું\s*રેશન|ਨਵਾਂ\s*ਰਾਸ਼ਨ|ନୂଆ\s*ରାସନ|নতুন\s*ৰেচন|نیا\s*راشن/i.test(text);

      const hasRice = /\b(rice|arisi|chawal|chaaval|biyyam|chawl|chal|akki|ari|chokha)\b|அரிசி|चावल|चाल|బియ్యం|ಅಕ್ಕಿ|അരി|ચોખા|ਚੌਲ|ଚାଉଳ|চাউল|چاول/i.test(text);
      const hasWheat = /\b(wheat|gehu|gehun|godhumai|godhi|gothambu|ghau|kanak)\b|गेहूँ|கோதுமை|ಗೋಧಿ|ഗോതമ്പ്|ઘઉં|ਕਣਕ|ଗହম|গম|گندم/i.test(text);
      const hasKerosene = /\b(kerosene|mitti\s*tel)\b|மண்ணெண்ணெய்|ಸೀಮೆಎಣ್ಣೆ|മണ്ണെണ്ണ|કેરોસીન|ਮਿੱਟੀ\s*ਤੇਲ|କିରୋସିନ|কেৰাচিন|مٹی\s*تیل/i.test(text);
      const hasGrain = /\b(ration|grain|grains|food\s*grain|anaj|supply|quota)\b|अनाज|राशन|ಪಡಿತರ|റേഷൻ|અનાજ|ਰਾਸ਼ਨ|ରାସନ|ৰেচন|راشن|اناج/i.test(text);

      const isDeniedOrNotReceived =
        /(not\s+(?:receiv|get|getting|given|coming|supplied|issued|provided)|haven'?t\s+(?:got|received)|didn'?t\s+(?:get|receive|give)|no\s+(?:rice|wheat|ration|grain)|stopped|deni|refus|without|kidaikala|kidaikkala|kedaikala|kedaikkala|kedikala|kidaikavillai|varala|varavillai|tharala|kodukkala|kudukala|illa|illai|sigutilla|sikkilla|kottilla|bartha\s*illa|kittiyilla|thannilla|malyu\s*nathi|nahi\s+mil|nahin\s+mil|nahi\s+diya|nahi\s+de|band|bandh|கிடைக்கவில்லை|வராது|नहीं\s*मिल|नहीं\s*दिया|পাওয়া\s*যাচ্ছে\s*না|రావడం\s*లేదు|ಸಿಗುತ್ತಿಲ್ಲ|ಕೊಟ್ಟಿಲ್ಲ|കിട്ടിയില്ല|മળ્યું\s*નથી|મળતું\s*નથી|ਨਹੀਂ\s*ਮਿਲ|ମିଳୁନାହିଁ|পোৱা\s*নাই|نہیں\s*مل)/i.test(text);

      const commodities = [
        hasRice ? 'rice' : '',
        hasWheat ? 'wheat' : '',
        hasKerosene ? 'kerosene' : '',
      ].filter(Boolean);
      const commodityLabel =
        commodities.length > 0
          ? commodities.join(' and ')
          : hasGrain
            ? 'food grains'
            : 'ration supplies';

      const notReceivingGrains = isDeniedOrNotReceived && (commodities.length > 0 || hasGrain);

      if (isRemoved && (hasNameWord || relation) && notReceivingGrains) {
        return `${subject} was removed from our ration card and we have not received ${commodityLabel}${durPhrase ? ` ${durPhrase}` : ''}.`;
      }
      if (isRemoved && (hasNameWord || relation)) {
        return `${subject} was removed from our ration card without prior notice${durPhrase ? ` (${durPhrase})` : ''}.`;
      }
      if (isAdded && (hasNameWord || relation)) {
        return `${subject} needs to be added to our ration card${durPhrase ? ` (pending ${durPhrase})` : ''}.`;
      }
      if (isCorrection) {
        return `Particulars on our ration card contain an error and require correction${durPhrase ? ` (pending ${durPhrase})` : ''}.`;
      }
      if (notReceivingGrains) {
        return `We have not received ${commodityLabel} under our ration card${durPhrase ? ` ${durPhrase}` : ''}.`;
      }
      if (isNewCard) {
        return `Our application for issuance or renewal of a ration card has been pending${durPhrase ? ` ${durPhrase}` : ''}.`;
      }
      if (/\b(closed|refused|dealer|kotedar|shop)\b|कोटेदार|डीलर/i.test(text)) {
        return `The local fair price shop has failed to distribute our monthly ration entitlement${durPhrase ? ` ${durPhrase}` : ''}.`;
      }
      return null;
    }

    case 'pension_complaint': {
      const lastPaid = findField(
        fields,
        /last\s*paid|last\s*payment|since|stopped|month/i,
        ''
      );
      const kind = /\b(widow|vidhwa)\b|विधवा|விதவை/i.test(text)
        ? 'widow'
        : /\b(disability|divyang|handicap)\b|दिव्यांग|विकलांग|மாற்றுத்திறனாளி/i.test(text)
          ? 'disability'
          : /\b(old[\s-]*age|vridha|vriddha|budhapa)\b|वृद्धावस्था|बुढ़ापा|முதியோர்/i.test(text)
            ? 'old-age'
            : 'social security';

      const hasVerificationHold = /\b(kyc|aadhaar|bank|account|hold|freeze|life\s*certificate|verification)\b/i.test(text);
      if (lastPaid) {
        return `My monthly ${kind} pension has not been credited since ${lastPaid}${durPhrase ? ` (${durPhrase})` : ''}, causing severe financial hardship.`;
      }
      if (durPhrase) {
        return `My monthly ${kind} pension has been stopped and not credited ${durPhrase}, causing severe financial hardship.`;
      }
      if (hasVerificationHold) {
        return `My monthly ${kind} pension has been stopped due to an unresolved bank or verification hold.`;
      }
      return null;
    }

    case 'land_record_correction': {
      const hasMutation = /\b(mutation|dakhil|kharij|transfer|name\s*transfer|patta\s*transfer)\b|दाखिल/i.test(text);
      const hasWrongEntry = /\b(wrong|error|mistake|spell|mismatch|missing|thappu|galat|correction|sari)\b|गलत|திருத்த/i.test(text);
      const hasBoundary = /\b(survey|measure|demarcation|boundary|encroach|kabza)\b|कब्जा/i.test(text);
      if (hasMutation) {
        return `My land mutation / Patta transfer application has remained pending${durPhrase ? ` ${durPhrase}` : ''} without order.`;
      }
      if (hasWrongEntry) {
        return `My name or land details are inaccurately recorded in the revenue land record and require correction${durPhrase ? ` (pending ${durPhrase})` : ''}.`;
      }
      if (hasBoundary) {
        return `Measurement, demarcation, or boundary verification of my land parcel is urgently required.`;
      }
      return null;
    }

    case 'wage_complaint': {
      const daysMatch = text.match(/(\d+)\s*(days?|din|naal|दिन|நாள்)\b/i);
      const daysClause = daysMatch?.[1] ? ` for ${daysMatch[1]} days of work` : '';
      if (/\b(unpaid|not\s*paid|pending|due|stopped|withheld|kidaikala|varala|nahi\s*mila|nahi\s*mili)\b|मजदूरी|संबलम|சம்பளம்|கிடைக்கவில்லை/i.test(text)) {
        return `My earned wages under MGNREGA / daily-wage work${daysClause} have remained unpaid${durPhrase ? ` ${durPhrase}` : ''}.`;
      }
      return null;
    }

    case 'rti_application': {
      const hasCopies = /\b(cop(?:y|ies)|document|record|order|file|list|sanction)\b/i.test(text);
      const hasStatus = /\b(status|action\s*taken|progress|reason|delay|pending)\b/i.test(text);
      const hasFund = /\b(fund|money|budget|expenditure|spent|cost|bill|amount)\b/i.test(text);
      const topic = /\b(road|water|pension|ration|scholarship|land|mgnrega|school|hospital|electricity)\b/i.exec(text)?.[1];
      const topicPhrase = topic ? ` regarding ${topic.toLowerCase()} works/benefits` : '';
      if (hasFund) {
        return `Certified details of sanctioned funds, bills, and expenditure${topicPhrase}${durPhrase ? ` (${durPhrase})` : ''}.`;
      }
      if (hasCopies || hasStatus) {
        return `Certified copies of official records and current action-taken status${topicPhrase}${durPhrase ? ` (${durPhrase})` : ''}.`;
      }
      return null;
    }

    case 'police_complaint': {
      const stolenItem = /\b(phone|mobile|bike|motorcycle|bicycle|cycle|bag|gold|jewellery|wallet|cash|document|aadhaar|card)\b/i.exec(text)?.[1];
      if (/\b(stolen|theft|chori|snatch|robbed|lost|missing)\b|चोरी|திருட்டு/i.test(text)) {
        return `My ${stolenItem ? stolenItem.toLowerCase() : 'personal property'} was stolen or went missing, requiring complaint registration and lawful inquiry.`;
      }
      if (/\b(fraud|scam|cheat|upi|cyber|online\s*fraud|dhokha)\b|धोखाधड़ी/i.test(text)) {
        return `I was subjected to financial fraud / cheating and request registration of my complaint and lawful investigation.`;
      }
      if (/\b(harass|threat|assault|abuse|marpit|dhamki)\b/i.test(text)) {
        return `I am facing unlawful harassment / threats and request immediate inquiry and protection as per law.`;
      }
      return null;
    }

    case 'consumer_complaint': {
      if (/\b(refund|cancel|return)\b|रिफंड/i.test(text)) {
        return `A promised refund or cancellation adjustment has not been processed${durPhrase ? ` ${durPhrase}` : ''} despite repeated follow-ups.`;
      }
      if (/\b(defect|broken|damaged|faulty|not\s*working|warranty|overcharg|billing)\b/i.test(text)) {
        return `I was provided a defective product or deficient service and have not received a replacement or redressal${durPhrase ? ` ${durPhrase}` : ''}.`;
      }
      return null;
    }

    case 'bank_complaint': {
      if (/\b(atm|upi|deducted|debited|failed\s*transfer|not\s*credited|kat\s*gaya)\b/i.test(text)) {
        return `An amount was debited during a failed ATM / UPI transaction and has not been reversed${durPhrase ? ` ${durPhrase}` : ''}.`;
      }
      if (/\b(hold|freeze|frozen|blocked|kyc|inactive|dormant)\b/i.test(text)) {
        return `My bank account has been placed on hold / frozen despite KYC compliance, preventing access to essential funds${durPhrase ? ` (${durPhrase})` : ''}.`;
      }
      return null;
    }

    case 'scholarship_appeal': {
      if (/\b(pending|not\s*received|not\s*credited|delay|stuck|disburse|rejected|verification|kidaikala|nahi\s*mila)\b/i.test(text)) {
        return `My student scholarship disbursement has remained pending${durPhrase ? ` ${durPhrase}` : ''} despite submission and verification.`;
      }
      return null;
    }

    case 'health_service_complaint': {
      if (/\b(medicine|drug|tablet|stock|unavailable|shortage)\b|दवा/i.test(text)) {
        return `Essential prescribed medicines were unavailable at the government health facility${durPhrase ? ` (${durPhrase})` : ''}.`;
      }
      if (/\b(doctor|staff|treatment|refused|denied|ayushman|bed|emergency)\b|डॉक्टर|अस्पताल/i.test(text)) {
        return `Proper medical care / doctor availability or Ayushman Bharat service was denied or unavailable at the government hospital.`;
      }
      return null;
    }

    case 'public_grievance':
    case 'other_application':
    default: {
      if (/\b(water|handpump|tap|pipe|pipeline|drinking|thanni)\b|पानी|தண்ணீர்/i.test(text)) {
        return `Drinking water supply in our locality has been disrupted due to a damaged handpump or pipeline${durPhrase ? ` ${durPhrase}` : ''}.`;
      }
      if (/\b(road|pothole|drain|gutter|waterlog|sewage|sadak|naali)\b|सड़क|नाली|சாலை/i.test(text)) {
        return `The public road and drainage infrastructure in our locality is severely damaged${durPhrase ? ` (${durPhrase})` : ''} and requires urgent repair.`;
      }
      if (/\b(electricity|power|transformer|pole|wire|street\s*light|bijli|current)\b|बिजली|மின்சாரம்/i.test(text)) {
        return `Electricity supply / street lighting in our locality has been disrupted${durPhrase ? ` ${durPhrase}` : ''} due to a faulty transformer or line.`;
      }
      if (/\b(pm[\s-]*kisan|kisan|installment)\b|किसान/i.test(text)) {
        return `My PM-KISAN scheme installment has not been credited${durPhrase ? ` ${durPhrase}` : ''} despite eligibility.`;
      }
      if (/\b(certificate|income|caste|domicile|birth|death|residence)\b|प्रमाण/i.test(text)) {
        return `My application for an official certificate has remained pending${durPhrase ? ` ${durPhrase}` : ''} beyond the prescribed timeline.`;
      }
      return null;
    }
  }
}

const RAW_SPEECH_INDICATOR_REGEX =
  /[\u0600-\u06FF\u0900-\u0DFF]|\b(en\s+peyar|en\s+ooru|en\s+wife|pannitanga|pannunga|kidaikala|varala|irunthu|maasam|arisi|thanni|mera\s+naam|meri\s+patni|nahi\s+mil|nahin\s+mil|nahi\s+aa|band\s+ho|band\s+hai|mahine\s+se|majhe\s+naav|aahe|naa\s+peru|ledu|amar\s+naam|jacche|nanna\s+hesaru|sigutilla|bartha\s*illa|kottilla|ente\s+peru|kittiyilla|maru\s+naam|nathi\s+malyu|mera\s+naa|nahi\s+miliya|mo\s+naa|miluni|mor\s+naam|powa\s+nai|my\s+name\s+is|i\s+am\s+from|please\s+help)\b/i;

function resolveFormalTemplateIssue(
  docType: DocType,
  fields: CaseField[],
  placeholder = '[Describe the issue]'
): string {
  const issueField = fields.find(
    (f) =>
      /^(issue|problem|grievance|complaint|subject|matter|details|information)/i.test(
        f.label.trim()
      ) &&
      f.value.trim().length > 0 &&
      !/^\[.*\]$/.test(f.value.trim())
  );

  if (issueField) {
    const rawVal = issueField.value.trim();
    if (!RAW_SPEECH_INDICATOR_REGEX.test(rawVal)) {
      return rawVal.replace(/\.+$/, '');
    }
    const resummarized = synthesizeFormalIssueSummary(docType, rawVal, fields);
    if (resummarized) {
      return resummarized.replace(/\.+$/, '');
    }
  }

  // Try building from collected fields alone (e.g., Pension ID + Last Paid Month)
  const fromFields = synthesizeFormalIssueSummary(docType, '', fields);
  if (fromFields) {
    return fromFields.replace(/\.+$/, '');
  }

  return placeholder;
}

export function isPlaceholderIssue(value: string): boolean {
  return /^\[.*\]$/.test(value.trim());
}

export function buildAddressParts(fields: CaseField[]): {
  fullAddress: string;
  placeLine: string;
} {
  const village = findField(
    fields,
    /^(village|ward|gram|गाँव|ग्राम|கிராமம்|ஊர்|গ্রাম|గ్రామం|ಗ್ರಾಮ|ഗ്രാമം|ગામ|ਪਿੰਡ|ଗାଁ|গাঁও|گاؤں)/i,
    ''
  );
  const subDistrictField = fields.find(
    (f) =>
      /^(taluk|taluka|block|tehsil|mandal|sub-?division|ब्लॉक|तहसील|तालुका|प्रखंड|வட்டம்|தாலுகா|మండలం|ತಾಲೂಕು|താലൂക്ക്|તાલુકો|ਤਹਿਸੀਲ|ବ୍ଲକ|ব্লক|تحصیل)/i.test(
        f.label.trim()
      ) &&
      f.value.trim().length > 0 &&
      !/^\[.*\]$/.test(f.value.trim())
  );
  const district = findField(
    fields,
    /^(district|जिला|ज़िला|जिल्हा|மாவட்டம்|জেলা|జిల్లా|ಜಿಲ್ಲೆ|ജില്ല|જિલ્લો|ਜ਼ਿਲ੍ਹਾ|ଜିଲ୍ଲା|জিলা|ضلع)/i,
    ''
  );
  const state = findField(
    fields,
    /^(state|राज्य|மாநிலம்|রাজ্য|రాష్ట్రం|ರಾಜ್ಯ|സംസ്ഥാനം|રાજ્ય|ਰਾਜ|ରାଜ୍ୟ|ৰাজ্য|ریاست)/i,
    ''
  );
  const pincode = findField(fields, /^(pin\s*code|pincode|पिन\s*कोड)/i, '');
  const location = findField(fields, /^(location|address|city|town|place|पता|पत्ता|ಸ್ಥಳ|സ്ഥലം|સ્થળ|ਪਤਾ|ଠିକଣା|ঠিকনা|پتہ)/i, '');

  const subDistrictLabel = subDistrictField
    ? subDistrictField.label.trim().replace(/\s*\(.*\)$/, '')
    : '';
  const subDistrictValue = subDistrictField ? subDistrictField.value.trim() : '';
  const formattedSubDistrict = subDistrictValue
    ? new RegExp(`\\b${subDistrictLabel}\\b`, 'i').test(subDistrictValue)
      ? subDistrictValue
      : `${subDistrictLabel} ${subDistrictValue}`
    : '';

  const formattedVillage = village
    ? /\b(village|ward)\b/i.test(village)
      ? village
      : `Village ${village}`
    : '';

  const formattedDistrict = district
    ? /\bdistrict\b/i.test(district)
      ? district
      : `District ${district}`
    : '';

  const structured = [
    formattedVillage,
    formattedSubDistrict,
    formattedDistrict,
    state,
    pincode ? `PIN ${pincode}` : '',
  ].filter(Boolean);

  // Include generic location/address if it adds detail not already in structured parts
  const cleanedLocation = state
    ? location.replace(new RegExp(`,\\s*${state.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'), '').trim()
    : location;
  if (
    cleanedLocation &&
    structured.length > 0 &&
    !structured.some((part) => part.toLowerCase().includes(cleanedLocation.toLowerCase())) &&
    !cleanedLocation.toLowerCase().includes(village.toLowerCase() || '__none__')
  ) {
    structured.unshift(cleanedLocation);
  }

  if (structured.length > 0) {
    return {
      fullAddress: structured.join(', '),
      placeLine:
        [village || location, subDistrictValue, district, state]
          .filter(Boolean)
          .join(', ') || '[Place]',
    };
  }

  if (location) {
    return {
      fullAddress: location,
      placeLine: location,
    };
  }

  return {
    fullAddress: '[Village/Ward, Taluk/Block, District, State]',
    placeLine: '[Village/Town, District]',
  };
}

function formatIssueLine(label: string, issue: string): string {
  return isPlaceholderIssue(issue) ? `${label}: ${issue}` : `${label}: ${issue}.`;
}

export function buildTemplateLetter(
  docType: DocType,
  authority: string,
  fields: CaseField[],
  todayDate: string
): string {
  const name = findField(
    fields,
    /^(applicant\s*)?(full\s*)?(name|citizen|petitioner|नाम|नाव|ಹೆಸರು|പേര്|નામ|ਨਾਂ|ନାମ|নাম|نام)$/i,
    '[Applicant Name]'
  );
  const { fullAddress, placeLine } = buildAddressParts(fields);
  const issue = resolveFormalTemplateIssue(docType, fields, '[Describe the issue]');

  switch (docType) {
    case 'rti_application': {
      const dept = findField(fields, /department|office|ministry/i, '[Department / Office]');
      const info = resolveFormalTemplateIssue(
        docType,
        fields,
        '[Describe the issue]'
      );
      return `To,
The ${authority}

Subject: Application seeking information under Section 6(1) of the Right to Information Act, 2005

Respected Sir/Madam,

I, ${name}, citizen of India residing at ${fullAddress}, respectfully submit this application under Section 6(1) of the Right to Information Act, 2005 regarding ${dept}:

1. Information Requested: ${info}${isPlaceholderIssue(info) ? '' : '.'}
2. Please provide certified copies of all relevant orders, sanction records, and current status notes on file.
3. Please provide the name and designation of the officer responsible for taking action on this matter.

Kindly furnish the above point-wise information within 30 days as mandated under Section 7(1) of the RTI Act, 2005. I am enclosing the prescribed fee of [Rs. 10 IPO / Court Fee Stamp]. (If applicable: I belong to the Below Poverty Line (BPL) category and am exempted from fee payment under Section 7(5) of the RTI Act, 2005.)

Enclosures:
1. [Rs. 10 IPO / Court Fee Stamp] or [Copy of BPL Card for Section 7(5) fee exemption]

Place: ${placeLine}
Date: ${todayDate}

Yours faithfully,

${name}
${fullAddress}
Mobile: [Mobile number]
[Signature / Thumb impression]`;
    }

    case 'pension_complaint': {
      const pensionId = findField(
        fields,
        /pension\s*id|ppo|scheme\s*id|beneficiary/i,
        '[Pension ID]'
      );
      const lastPaid = findField(
        fields,
        /last\s*paid|last\s*payment|since|stopped|month/i,
        '[Last payment month]'
      );
      return `To,
The ${authority}

Subject: Complaint regarding non-receipt / stoppage of Social Security Pension (ID: ${pensionId})

Respected Sir/Madam,

I, ${name}, resident of ${fullAddress}, respectfully submit the following grievance for your urgent kind consideration:

1. I am a beneficiary under the Social Security Pension scheme bearing Pension ID ${pensionId}.
2. My monthly pension has not been credited since ${lastPaid}.
3. ${formatIssueLine('Details of issue', issue)}

I therefore earnestly request your good office to kindly verify my pension account (${pensionId}), clear any administrative or bank verification hold, and release all pending pension arrears along with regular monthly disbursement at the earliest.

Enclosures:
1. Copy of Pension Sanction / Passbook (${pensionId})
2. Copy of Bank Passbook showing last payment (${lastPaid})

Place: ${placeLine}
Date: ${todayDate}

Yours faithfully,

${name}
${fullAddress}
Mobile: [Mobile number]
[Signature / Thumb impression]`;
    }

    case 'ration_card_request': {
      const cardRef = findField(
        fields,
        /ration\s*card|card\s*number|application/i,
        '[Ration Card / Application Number]'
      );
      return `To,
The ${authority}

Subject: Application regarding Ration Card (${cardRef}) — issuance / correction / grain entitlement

Respected Sir/Madam,

I, ${name}, resident of ${fullAddress}, respectfully submit the following request:

1. Ration Card / Application Reference: ${cardRef}.
2. ${formatIssueLine('Details of issue', issue)}
3. Prior attempts: [Mention visits to ration shop / block supply office, if any].

I kindly request your good office to inspect my Ration Card record (${cardRef}), complete any pending verification or update, and ensure regular monthly food grain supply to my household.

Enclosures:
1. Copy of Ration Card / Application Receipt (${cardRef})
2. Copy of Residence Proof

Place: ${placeLine}
Date: ${todayDate}

Yours faithfully,

${name}
${fullAddress}
Mobile: [Mobile number]
[Signature / Thumb impression]`;
    }

    case 'land_record_correction': {
      const landRef = findField(
        fields,
        /khata|khasra|survey|plot|patta|land/i,
        '[Khata / Khasra / Survey Number]'
      );
      return `To,
The ${authority}

Subject: Application for correction / mutation in Land Record (${landRef})

Respected Sir/Madam,

I, ${name}, resident of ${fullAddress}, respectfully submit this application regarding my land parcel (${landRef}):

1. Land Reference: ${landRef}.
2. ${formatIssueLine('Details of issue', issue)}
3. Prior attempts: [Mention earlier applications or visits to Tehsil / Patwari office, if any].

I humbly request your good office to verify the revenue records for ${landRef} and carry out the necessary correction / mutation at the earliest.

Enclosures:
1. Copy of existing Jamabandi / Khatauni / Patta (${landRef})
2. Copy of supporting Deed / Revenue Receipt

Place: ${placeLine}
Date: ${todayDate}

Yours faithfully,

${name}
${fullAddress}
Mobile: [Mobile number]
[Signature / Thumb impression]`;
    }

    case 'wage_complaint': {
      const jobCard = findField(
        fields,
        /job\s*card|work|employer|muster/i,
        '[MGNREGA Job Card / Work Reference]'
      );
      return `To,
The ${authority}

Subject: Complaint regarding non-payment of pending wages (${jobCard})

Respected Sir/Madam,

I, ${name}, resident of ${fullAddress}, respectfully submit the following complaint regarding unpaid wages:

1. Job Card / Work Reference: ${jobCard}.
2. ${formatIssueLine('Details of issue', issue)}
3. Prior attempts: [Mention follow-ups with Panchayat / Rozgar Sevak / employer, if any].

I earnestly request your office to verify the muster roll / work attendance record for ${jobCard} and release my pending wages along with applicable delay compensation immediately.

Enclosures:
1. Copy of Job Card / Work Acknowledgement (${jobCard})
2. Copy of Bank Passbook (relevant pages)

Place: ${placeLine}
Date: ${todayDate}

Yours faithfully,

${name}
${fullAddress}
Mobile: [Mobile number]
[Signature / Thumb impression]`;
    }

    case 'police_complaint': {
      const incidentDate = findField(
        fields,
        /incident\s*date|date|when|since/i,
        '[Date of Incident]'
      );
      return `To,
The ${authority}

Subject: Formal complaint regarding incident dated ${incidentDate}

Respected Sir/Madam,

I, ${name}, resident of ${fullAddress}, respectfully submit this complaint for necessary inquiry and lawful action:

1. Date of Incident: ${incidentDate}.
2. ${formatIssueLine('Details of issue', issue)}
3. Location / Witnesses (if any): [Location of incident / Witness names, if any].

I kindly request you to register my complaint, provide an acknowledgement receipt, conduct a fair inquiry, and take appropriate action as per law.

Enclosures:
1. Copy of supporting documents / photographs (if any)

Place: ${placeLine}
Date: ${todayDate}

Yours faithfully,

${name}
${fullAddress}
Mobile: [Mobile number]
[Signature / Thumb impression]`;
    }

    case 'consumer_complaint': {
      const billRef = findField(
        fields,
        /company|seller|shop|bill|invoice|order|receipt/i,
        '[Company / Bill Reference]'
      );
      return `To,
The ${authority}

Subject: Consumer Complaint regarding deficiency in service / product (${billRef})

Respected Sir/Madam,

I, ${name}, resident of ${fullAddress}, respectfully submit this consumer complaint:

1. Company / Bill Reference: ${billRef}.
2. ${formatIssueLine('Details of issue', issue)}
3. Prior attempts: [Mention customer care calls / emails / shop visits, if any].

I request prompt redressal, full refund or replacement as applicable, and a written confirmation of resolution.

Enclosures:
1. Copy of Invoice / Receipt (${billRef})

Place: ${placeLine}
Date: ${todayDate}

Yours faithfully,

${name}
${fullAddress}
Mobile: [Mobile number]
[Signature / Thumb impression]`;
    }

    case 'bank_complaint': {
      const bankRef = findField(
        fields,
        /bank|branch|account\s*last|ifsc/i,
        '[Bank & Branch Name]'
      );
      return `To,
The ${authority}

Subject: Complaint regarding banking / account service issue (${bankRef})

Respected Sir/Madam,

I, ${name}, resident of ${fullAddress}, am a customer of ${bankRef} (Account ending with [Last 4 digits]) and respectfully submit the following complaint:

1. Bank & Branch: ${bankRef}.
2. ${formatIssueLine('Details of issue', issue)}
3. Prior visits: [Mention earlier branch visits or complaint reference, if any].

I kindly request you to examine my account record urgently, resolve the issue, and provide a written update on the action taken.

Enclosures:
1. Copy of Bank Passbook / Transaction Slip (without sensitive credentials)

Place: ${placeLine}
Date: ${todayDate}

Yours faithfully,

${name}
${fullAddress}
Mobile: [Mobile number]
[Signature / Thumb impression]`;
    }

    case 'scholarship_appeal': {
      const schId = findField(
        fields,
        /scholarship|application\s*id|registration|school|college/i,
        '[Scholarship Application ID / Institution]'
      );
      return `To,
The ${authority}

Subject: Appeal regarding pending Scholarship disbursement (${schId})

Respected Sir/Madam,

I, ${name}, resident of ${fullAddress}, respectfully submit this appeal regarding my pending student scholarship:

1. Scholarship ID / Institution: ${schId}.
2. ${formatIssueLine('Details of issue', issue)}
3. Prior verification steps completed: [Mention school/college verification date, if any].

I humbly request your good office to verify my scholarship application (${schId}) and disburse the pending scholarship amount at the earliest so my studies are not disrupted.

Enclosures:
1. Copy of Scholarship Application Form (${schId})
2. Copy of Student ID / Bonafide Certificate

Place: ${placeLine}
Date: ${todayDate}

Yours faithfully,

${name}
${fullAddress}
Mobile: [Mobile number]
[Signature / Thumb impression]`;
    }

    case 'health_service_complaint': {
      const hospital = findField(
        fields,
        /hospital|clinic|phc|chc|centre|center/i,
        '[Hospital / Health Centre Name]'
      );
      return `To,
The ${authority}

Subject: Complaint regarding public health / medical service at ${hospital}

Respected Sir/Madam,

I, ${name}, resident of ${fullAddress}, respectfully bring the following public health grievance to your urgent notice:

1. Hospital / Health Centre: ${hospital}.
2. ${formatIssueLine('Details of issue', issue)}
3. Date of visit / OPD Reference: [Date of visit / OPD slip number, if any].

I kindly request your good office to inquire into the matter at ${hospital}, ensure proper medical treatment and availability of essential medicines, and inform me of the action taken.

Enclosures:
1. Copy of OPD Slip / Medical Record (if any)

Place: ${placeLine}
Date: ${todayDate}

Yours faithfully,

${name}
${fullAddress}
Mobile: [Mobile number]
[Signature / Thumb impression]`;
    }

    case 'public_grievance':
    case 'other_application':
    default: {
      const docLabel = DOC_TYPE_LABELS[docType] || 'Public Grievance';
      const subjectLine = isPlaceholderIssue(issue)
        ? `Subject: ${docLabel}`
        : `Subject: ${docLabel} — ${issue.slice(0, 90)}`;
      return `To,
The ${authority}

${subjectLine}

Respected Sir/Madam,

I, ${name}, resident of ${fullAddress}, respectfully submit the following representation for your urgent kind consideration:

1. ${formatIssueLine('Details of issue', issue)}
2. Prior Attempts: [Mention earlier applications or office visits made, if any].
3. Impact: This unresolved issue is causing ongoing hardship to me and local residents.

I therefore humbly request your good office to direct the concerned department to inspect the matter and resolve this grievance at the earliest.

Enclosures:
1. Copy of relevant supporting documents (if any)

Place: ${placeLine}
Date: ${todayDate}

Yours faithfully,

${name}
${fullAddress}
Mobile: [Mobile number]
[Signature / Thumb impression]`;
    }
  }
}

export function buildLocalizedReadyReply(
  lang: LanguageCode,
  authority: string,
  docLabel: string
): string {
  const byLang: Record<LanguageCode, string> = {
    hi: `${authority} के नाम आपकी ${docLabel} अर्ज़ी तैयार है। अब आप इसे सुन सकते हैं, डाउनलोड कर सकते हैं या WhatsApp पर भेज सकते हैं।`,
    en: `Your ${docLabel} to ${authority} is ready to sign. You can listen to it, edit any detail by voice, or download PDF.`,
    ta: `${authority} அவர்களுக்கு உங்கள் ${docLabel} மனு தயாராகிவிட்டது. இப்போது நீங்கள் அதைக் கேட்கலாம், திருத்தலாம் அல்லது PDF ஆகப் பதிவிறக்கலாம்.`,
    bn: `${authority}-এর উদ্দেশ্যে আপনার ${docLabel} আবেদনটি প্রস্তুত। এখন আপনি এটি শুনতে পারেন, সম্পাদনা করতে পারেন বা PDF ডাউনলোড করতে পারেন।`,
    te: `${authority} గారికి మీ ${docLabel} అర్జీ సిద్ధంగా ఉంది. మీరు దాన్ని వినవచ్చు, మార్చవచ్చు లేదా PDF డౌన్‌లోడ్ చేయవచ్చు.`,
    mr: `${authority} यांच्या नावे तुमचा ${docLabel} अर्ज तयार आहे. तुम्ही तो ऐकू शकता, बदलू शकता किंवा PDF डाउनलोड करू शकता.`,
    kn: `${authority} ಅವರಿಗೆ ನಿಮ್ಮ ${docLabel} ಅರ್ಜಿ ಸಿದ್ಧವಾಗಿದೆ. ನೀವು ಅದನ್ನು ಕೇಳಬಹುದು, ತಿದ್ದುಪಡಿ ಮಾಡಬಹುದು ಅಥವಾ PDF ಡೌನ್‌ಲೋಡ್ ಮಾಡಬಹುದು.`,
    ml: `${authority} എന്നവർക്കുള്ള നിങ്ങളുടെ ${docLabel} അപേക്ഷ തയ്യാറാണ്. നിങ്ങൾക്ക് ഇത് കേൾക്കാനോ തിരുത്താനോ PDF ഡൗൺലോഡ് ചെയ്യാനോ കഴിയും.`,
    gu: `${authority} ને મોકલવા માટે તમારી ${docLabel} અરજી તૈયાર છે. તમે તેને સાંભળી શકો છો, સુધારી શકો છો અથવા PDF ડાઉનલોડ કરી શકો છો.`,
    pa: `${authority} ਨੂੰ ਭੇਜਣ ਲਈ ਤੁਹਾਡੀ ${docLabel} ਅਰਜ਼ੀ ਤਿਆਰ ਹੈ। ਤੁਸੀਂ ਇਸ ਨੂੰ ਸੁਣ ਸਕਦੇ ਹੋ, ਬਦਲ ਸਕਦੇ ਹੋ ਜਾਂ PDF ਡਾਊਨਲੋਡ ਕਰ ਸਕਦੇ ਹੋ।`,
    or: `${authority} ଙ୍କ ନିକଟକୁ ପଠାଇବା ପାଇଁ ଆପଣଙ୍କର ${docLabel} ଆବେଦନ ପ୍ରସ୍ତୁତ। ଆପଣ ଏହାକୁ ଶୁଣିପାରିବେ, ସଂଶୋଧନ କରିପାରିବେ କିମ୍ବା PDF ଡାଉନଲୋଡ୍ କରିପାରିବେ।`,
    as: `${authority}-লৈ আপোনাৰ ${docLabel} আবেদনপত্ৰ সাজু হৈছে। আপুনি এতিয়া ইয়াক শুনিব পাৰে, সলনি কৰিব পাৰে বা PDF ডাউনলোড কৰিব পাৰে।`,
    ur: `${authority} کے نام آپ کی ${docLabel} درخواست تیار ہے۔ آپ اسے سن سکتے ہیں، آواز سے درست کر سکتے ہیں یا PDF ڈاؤن لوڈ کر سکتے ہیں۔`,
  };
  return byLang[lang] || byLang.en;
}

export function buildLocalizedDraftStartedReply(
  lang: LanguageCode,
  authority: string,
  docLabel: string,
  nextQuestion?: string
): string {
  if (nextQuestion) return nextQuestion;
  const byLang: Record<LanguageCode, string> = {
    hi: `मैंने ${authority} के नाम आपकी ${docLabel} अर्ज़ी शुरू कर दी है। कृपया छूटी हुई जानकारी बताइए।`,
    en: `I have started your ${docLabel} to ${authority}. Please share the remaining detail.`,
    ta: `${authority} அவர்களுக்கு உங்கள் ${docLabel} மனுவைத் தொடங்கியுள்ளேன். மீதமுள்ள விவரத்தைச் சொல்லுங்கள்.`,
    bn: `${authority}-এর উদ্দেশ্যে আপনার ${docLabel} আবেদন শুরু করেছি। অনুগ্রহ করে বাকি তথ্য দিন।`,
    te: `${authority} గారికి మీ ${docLabel} అర్జీని ప్రారంభించాను. దయచేసి మిగిలిన వివరాలు చెప్పండి.`,
    mr: `${authority} यांच्या नावे तुमचा ${docLabel} अर्ज सुरू केला आहे. कृपया उरलेली माहिती सांगा.`,
    kn: `${authority} ಅವರಿಗೆ ನಿಮ್ಮ ${docLabel} ಅರ್ಜಿಯನ್ನು ಪ್ರಾರಂಭಿಸಿದ್ದೇನೆ. ದಯವಿಟ್ಟು ಉಳಿದ ವಿವರಗಳನ್ನು ತಿಳಿಸಿ.`,
    ml: `${authority} എന്നവർക്കുള്ള നിങ്ങളുടെ ${docLabel} അപേക്ഷ ഞാൻ തുടങ്ങിയിട്ടുണ്ട്. ദയവായി ബാക്കിയുള്ള വിവരങ്ങൾ പറയൂ.`,
    gu: `મેં ${authority} માટે તમારી ${docLabel} અરજી શરૂ કરી છે. કૃપા કરીને બાકીની વિગતો જણાવો.`,
    pa: `ਮੈਂ ${authority} ਲਈ ਤੁਹਾਡੀ ${docLabel} ਅਰਜ਼ੀ ਸ਼ੁਰੂ ਕਰ ਦਿੱਤੀ ਹੈ। ਕਿਰਪਾ ਕਰਕੇ ਬਾਕੀ ਵੇਰਵੇ ਦੱਸੋ।`,
    or: `ମୁଁ ${authority} ଙ୍କ ପାଇଁ ଆପଣଙ୍କର ${docLabel} ଆବେଦନ ଆରମ୍ଭ କରିଛି। ଦୟାକରି ବାକି ବିବରଣୀ କୁହନ୍ତୁ।`,
    as: `মই ${authority}-লৈ আপোনাৰ ${docLabel} আবেদন আৰম্ভ কৰিছোঁ। অনুগ্ৰহ কৰি বাকী তথ্য কওক।`,
    ur: `میں نے ${authority} کے نام آپ کی ${docLabel} درخواست شروع کر دی ہے۔ براہ کرم باقی تفصیل بتائیں۔`,
  };
  return byLang[lang] || byLang.en;
}

export function buildTemplateFallbackCase(
  docType: DocType,
  userStatement: string,
  selectedLanguages: LanguageCode[],
  todayDate: string,
  existingFields: CaseField[] = []
): { caseState: CaseState; assistantReply: string } {
  const rule = OFFICE_ROUTING_TABLE[docType] || OFFICE_ROUTING_TABLE.public_grievance;
  const primaryLang: LanguageCode = selectedLanguages[0] || 'hi';
  const replyLang = LANGUAGE_OPTIONS_BY_CODE.get(primaryLang)?.bcp47 || 'hi-IN';
  const cleanStatement = userStatement.trim();

  const fields: CaseField[] = [...existingFields];
  if (
    cleanStatement &&
    !fields.some((f) => /issue|problem|information|details/i.test(f.label))
  ) {
    const summarized = synthesizeFormalIssueSummary(docType, cleanStatement, fields);
    if (summarized) {
      fields.push({
        label: docType === 'rti_application' ? 'Information Requested' : 'Problem Details',
        value: summarized,
      });
    }
  }

  const missingSpecs = rule.requiredFields.filter(
    (req) =>
      !fields.some(
        (f) =>
          req.labelPattern.test(f.label.trim()) &&
          f.value.trim().length > 0 &&
          !/^\[.*\]$/.test(f.value.trim())
      )
  );
  const missing = missingSpecs.map((m) => m.label);
  const ready = missing.length === 0;

  const district = fields.find((f) => /^(district|जिला|ज़िला|जिल्हा|மாவட்டம்|জেলা|జిల్లా|ಜಿಲ್ಲೆ|ജില്ല|જિલ્લો|ਜ਼ਿਲ੍ਹਾ|ଜିଲ୍ଲା|জিলা|ضلع)$/i.test(f.label.trim()))?.value;
  const subDistrict = fields.find((f) => /^(taluk|taluka|block|tehsil|mandal|ब्लॉक|तहसील|तालुका|வட்டம்|தாலுகா|మండలం|ತಾಲೂಕು|താലൂക്ക്|તાલુકો|ਤਹਿਸੀਲ|ବ୍ଲକ|ব্লক|تحصیل)$/i.test(f.label.trim()))?.value;
  const state = fields.find((f) => /^(state|राज्य|மாநிலம்|রাজ্য|రాష్ట్రం|ರಾಜ್ಯ|സംസ്ഥാനം|રાજ્ય|ਰਾਜ|ରାଜ୍ୟ|ৰাজ্য|ریاست)$/i.test(f.label.trim()))?.value;

  const authParts: string[] = [];
  if (
    (docType === 'land_record_correction' || docType === 'wage_complaint') &&
    subDistrict
  ) {
    authParts.push(subDistrict.trim());
  }
  if (district) {
    authParts.push(district.trim());
  } else if (state && authParts.length === 0) {
    authParts.push(state.trim());
  }
  const authority =
    authParts.length > 0 ? `${rule.officeTitle}, ${authParts.join(', ')}` : rule.officeTitle;

  const letter = buildTemplateLetter(docType, authority, fields, todayDate);

  const nextQuestion = missingSpecs[0]?.questions[primaryLang] || missingSpecs[0]?.questions.en;
  const docLabel = DOC_TYPE_LABELS[docType];

  const summarySpoken = ready
    ? buildLocalizedReadyReply(primaryLang, authority, docLabel)
    : buildLocalizedDraftStartedReply(primaryLang, authority, docLabel, nextQuestion);

  const assistantReply = ready
    ? summarySpoken
    : buildLocalizedDraftStartedReply(primaryLang, authority, docLabel, nextQuestion);

  return {
    assistantReply,
    caseState: {
      doc_type: docType,
      authority,
      fields,
      missing,
      ready,
      letter,
      summary_spoken: summarySpoken,
      reply_language: replyLang,
      letterSource: 'template',
      officeReason: rule.officeReason,
    },
  };
}
