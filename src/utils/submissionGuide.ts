import {
  OFFICE_ROUTING_TABLE,
  OnlinePortalSpec,
  OfficeRoutingRule,
  ROUTING_DETECTION_ORDER,
} from '../data/officeRouting';
import {
  CaseField,
  CaseState,
  DOC_TYPE_LABELS,
  DocType,
  LanguageCode,
} from '../types';

export type SubmissionChecklistKey =
  | 'printed'
  | 'signed'
  | 'copies_attached'
  | 'submitted';

export type SubmissionChecklistState = Record<SubmissionChecklistKey, boolean>;

export const INITIAL_SUBMISSION_CHECKLIST: SubmissionChecklistState = {
  printed: false,
  signed: false,
  copies_attached: false,
  submitted: false,
};

export interface SubmissionChecklistItemMeta {
  key: SubmissionChecklistKey;
  label: string;
  hiLabel: string;
  localizedLabel: Record<LanguageCode, string>;
}

export const SUBMISSION_CHECKLIST_ITEMS: SubmissionChecklistItemMeta[] = [
  {
    key: 'printed',
    label: 'Printed',
    hiLabel: 'प्रिंट हो गया',
    localizedLabel: {
      en: 'Printed',
      hi: 'प्रिंट हो गया',
      ta: 'அச்சிடப்பட்டது',
      bn: 'প্রিন্ট করা হয়েছে',
      te: 'ప్రింట్ అయింది',
      mr: 'प्रिंट झाले',
      kn: 'ಪ್ರಿಂಟ್ ಆಗಿದೆ',
      ml: 'പ്രിന്റ് ചെയ്തു',
      gu: 'પ્રિન્ટ થઈ ગયું',
      pa: 'ਪ੍ਰਿੰਟ ਹੋ ਗਿਆ',
      or: 'ପ୍ରିଣ୍ଟ ହୋଇଗଲା',
      as: 'প্ৰিণ্ট কৰা হ’ল',
      ur: 'پرنٹ ہو گیا',
    },
  },
  {
    key: 'signed',
    label: 'Signed',
    hiLabel: 'दस्तखत हो गए',
    localizedLabel: {
      en: 'Signed',
      hi: 'दस्तखत हो गए',
      ta: 'கையொப்பமிடப்பட்டது',
      bn: 'স্বাক্ষর করা হয়েছে',
      te: 'సంతకం అయింది',
      mr: 'सही झाली',
      kn: 'ಸಹಿ ಮಾಡಲಾಗಿದೆ',
      ml: 'ഒപ്പിട്ടു',
      gu: 'સહી થઈ ગઈ',
      pa: 'ਦਸਤਖਤ ਹੋ ਗਏ',
      or: 'ଦସ୍ତଖତ ହୋଇଗଲା',
      as: 'চহী কৰা হ’ল',
      ur: 'دستخط ہو گئے',
    },
  },
  {
    key: 'copies_attached',
    label: 'Copies attached',
    hiLabel: 'कागज़ लग गए',
    localizedLabel: {
      en: 'Copies attached',
      hi: 'कागज़ लग गए',
      ta: 'நகல்கள் இணைக்கப்பட்டது',
      bn: 'কপি সংযুক্ত হয়েছে',
      te: 'కాపీలు జతచేయబడ్డాయి',
      mr: 'कागदपत्रे जोडली',
      kn: 'ಪ್ರತಿಗಳನ್ನು ಲಗತ್ತಿಸಲಾಗಿದೆ',
      ml: 'പകർപ്പുകൾ ചേർത്തു',
      gu: 'નકલો જોડી દીધી',
      pa: 'ਕਾਪੀਆਂ ਨੱਥੀ ਹੋ ਗਈਆਂ',
      or: 'ନକଲ ସଂଲଗ୍ନ ହୋଇଗଲା',
      as: 'প্ৰতিলিপি সংলগ্ন কৰা হ’ল',
      ur: 'کاپیاں منسلک ہو گئیں',
    },
  },
  {
    key: 'submitted',
    label: 'Submitted',
    hiLabel: 'जमा हो गया',
    localizedLabel: {
      en: 'Submitted',
      hi: 'जमा हो गया',
      ta: 'சமர்ப்பிக்கப்பட்டது',
      bn: 'জমা দেওয়া হয়েছে',
      te: 'సమర్పించబడింది',
      mr: 'जमा केले',
      kn: 'ಸಲ್ಲಿಸಲಾಗಿದೆ',
      ml: 'സമർപ്പിച്ചു',
      gu: 'જમા થઈ ગયું',
      pa: 'ਜਮ੍ਹਾਂ ਹੋ ਗਿਆ',
      or: 'ଦାଖଲ ହୋଇଗଲା',
      as: 'জমা দিয়া হ’ল',
      ur: 'جمع ہو گیا',
    },
  },
];

export const UNKNOWN_OFFICE_FALLBACK =
  'Ask at your nearest Common Service Centre (CSC)';

export interface SubmissionGuidance {
  docType: DocType | string;
  docLabel: string;
  isUnknownOffice: boolean;
  officeTitle: string;
  fullAddressedOffice: string;
  typicalPlace: string;
  whatToCarry: string[];
  onlinePortal?: OnlinePortalSpec;
  onlineNote: string;
}

const REQUIRED_FIELD_TO_CARRY_ITEM: Record<string, string> = {
  name: 'ID proof copy (Aadhaar / Voter ID)',
  location: 'Address proof copy (Aadhaar / Ration card)',
  pension_id: 'Pension ID / PPO card copy',
  last_paid: 'Bank passbook copy showing last pension credit',
  department: 'Copy of any prior letter or reference from that department',
  information_sought:
    '₹10 RTI fee (IPO / court fee stamp, or BPL card copy for exemption)',
  ration_card_id: 'Ration card copy (and Aadhaar copies of family members)',
  land_ref: 'Land record / Khata-Khasra / Patta copy',
  job_card_id: 'MGNREGA Job Card copy & bank passbook copy',
  incident_date: 'Supporting proof (receipt, photo, or written date details)',
  bill_ref: 'Purchase bill / invoice, warranty card & payment proof copy',
  bank_ref: 'Bank passbook copy & failed transaction / ATM slip',
  scholarship_id:
    'Scholarship application receipt, school/college ID & bank passbook copy',
  hospital_name:
    'Hospital OPD slip / prescription & Ayushman / Aadhaar card copy',
  issue: 'Any supporting notice, receipt, or document copy',
};

export function deriveDocumentsToCarry(
  rule: OfficeRoutingRule | undefined,
  _fields: CaseField[] = []
): string[] {
  const items: string[] = [
    '2 signed copies of this letter (keep 1 copy for receiving stamp)',
  ];
  const seen = new Set<string>(items);

  const pushUnique = (text: string | undefined) => {
    if (!text || seen.has(text)) return;
    seen.add(text);
    items.push(text);
  };

  if (rule) {
    for (const req of rule.requiredFields) {
      pushUnique(REQUIRED_FIELD_TO_CARRY_ITEM[req.key]);
    }
  } else {
    pushUnique('ID proof copy (Aadhaar / Voter ID)');
    pushUnique('Any supporting papers or receipts related to your request');
  }

  return items;
}

/**
 * Derives submission guidance strictly from the existing petition-type → office routing data.
 * Never guesses if the office is unknown for a petition type.
 */
export function buildSubmissionGuidance(
  caseState: Pick<CaseState, 'doc_type' | 'authority' | 'fields'> | null
): SubmissionGuidance {
  const docType = caseState?.doc_type;
  const rule =
    docType && Object.prototype.hasOwnProperty.call(OFFICE_ROUTING_TABLE, docType)
      ? OFFICE_ROUTING_TABLE[docType as DocType]
      : undefined;

  const rawAuthority = caseState?.authority?.trim() || '';
  const authorityLooksUnknown =
    /^unknown$/i.test(rawAuthority) ||
    /^\[.*\]$/.test(rawAuthority) ||
    /nearest common service centre/i.test(rawAuthority);

  if (!rule || !rule.officeTitle?.trim() || authorityLooksUnknown) {
    return {
      docType: docType || 'unknown',
      docLabel:
        (docType && DOC_TYPE_LABELS[docType as DocType]) || 'Civic Application',
      isUnknownOffice: true,
      officeTitle: UNKNOWN_OFFICE_FALLBACK,
      fullAddressedOffice: UNKNOWN_OFFICE_FALLBACK,
      typicalPlace: UNKNOWN_OFFICE_FALLBACK,
      whatToCarry: deriveDocumentsToCarry(undefined, caseState?.fields || []),
      onlinePortal: undefined,
      onlineNote:
        'A Common Service Centre (CSC) operator can tell you the exact office or help submit it on the right portal.',
    };
  }

  return {
    docType: rule.docType,
    docLabel: rule.label || DOC_TYPE_LABELS[rule.docType],
    isUnknownOffice: false,
    officeTitle: rule.officeTitle,
    fullAddressedOffice: rawAuthority || rule.officeTitle,
    typicalPlace: rule.typicalPlace,
    whatToCarry: deriveDocumentsToCarry(rule, caseState?.fields || []),
    onlinePortal: rule.onlinePortal,
    onlineNote: rule.onlineNote,
  };
}

export function getAllPetitionTypeRows(): OfficeRoutingRule[] {
  return ROUTING_DETECTION_ORDER.map(
    (docType) => OFFICE_ROUTING_TABLE[docType]
  );
}

export function buildSubmissionSpokenScript(
  guidance: SubmissionGuidance,
  lang: LanguageCode,
  checklist: SubmissionChecklistState
): string {
  const carrySummary = guidance.whatToCarry.slice(0, 4).join(', ');
  const remaining = SUBMISSION_CHECKLIST_ITEMS.filter(
    (item) => !checklist[item.key]
  ).map((item) => item.localizedLabel[lang] || item.label);

  if (guidance.isUnknownOffice) {
    const byLang: Record<LanguageCode, string> = {
      en: `Where to submit: ${UNKNOWN_OFFICE_FALLBACK}. Carry ${carrySummary}.`,
      hi: `यह अर्ज़ी कहाँ जमा करें: अपने नज़दीकी कॉमन सर्विस सेंटर (CSC) पर पूछें। साथ ले जाएं: ${carrySummary}।`,
      ta: `எங்கே சமர்ப்பிக்க வேண்டும்: உங்கள் அருகிலுள்ள பொது சேவை மையத்தில் (CSC) கேளுங்கள்.`,
      bn: `কোথায় জমা দেবেন: আপনার নিকটস্থ কমন সার্ভিস সেন্টারে (CSC) জিজ্ঞাসা করুন।`,
      te: `ఎక్కడ సమర్పించాలి: మీ సమీపంలోని కామన్ సర్వీస్ సెంటర్ (CSC) లో అడగండి.`,
      mr: `अर्ज कुठे जमा करावा: तुमच्या जवळच्या कॉमन सर्व्हिस सेंटर (CSC) मध्ये विचारा.`,
      kn: `ಎಲ್ಲಿ ಸಲ್ಲಿಸಬೇಕು: ನಿಮ್ಮ ಹತ್ತಿರದ ಕಾಮನ್ ಸರ್ವಿಸ್ ಸೆಂಟರ್ (CSC) ನಲ್ಲಿ ಕೇಳಿ. ಜೊತೆಗೆ ತೆಗೆದುಕೊಂಡು ಹೋಗಿ: ${carrySummary}.`,
      ml: `എവിടെ സമർപ്പിക്കണം: നിങ്ങളുടെ അടുത്തുള്ള കോമൺ സർവീസ് സെന്ററിൽ (CSC) ചോദിക്കുക.`,
      gu: `ક્યાં જમા કરાવવું: તમારા નજીકના કોમન સર્વિસ સેન્ટર (CSC) માં પૂછો.`,
      pa: `ਕਿੱਥੇ ਜਮ੍ਹਾਂ ਕਰਨੀ ਹੈ: ਆਪਣੇ ਨੇੜਲੇ ਕਾਮਨ ਸਰਵਿਸ ਸੈਂਟਰ (CSC) ਵਿੱਚ ਪੁੱਛੋ।`,
      or: `କେଉଁଠି ଦାଖଲ କରିବେ: ଆପଣଙ୍କ ନିକଟତମ କମନ୍ ସର୍ଭିସ୍ ସେଣ୍ଟର (CSC) ରେ ପଚାରନ୍ତୁ।`,
      as: `ক’ত জমা দিব: আপোনাৰ ওচৰৰ কমন ছাৰ্ভিচ চেণ্টাৰ (CSC)-ত সুধিব।`,
      ur: `کہاں جمع کریں: اپنے قریبی کامن سروس سینٹر (CSC) پر معلوم کریں۔`,
    };
    return byLang[lang] || byLang.en;
  }

  const onlinePartEn = guidance.onlinePortal
    ? `You can also file online via ${guidance.onlinePortal.name}.`
    : guidance.onlineNote;
  const remainingPartEn =
    remaining.length > 0
      ? `Checklist steps left: ${remaining.join(', ')}.`
      : 'All submission checklist steps are marked done.';

  const byLang: Record<LanguageCode, string> = {
    en: `Submit this to the ${guidance.officeTitle}, typically found at the ${guidance.typicalPlace}. Carry: ${carrySummary}. ${onlinePartEn} ${remainingPartEn}`,
    hi: `यह अर्ज़ी ${guidance.officeTitle} को जमा करें, जो आम तौर पर ${guidance.typicalPlace} में मिलते हैं। साथ लेकर जाएं: ${carrySummary}। ${guidance.onlinePortal ? `आप इसे ऑनलाइन ${guidance.onlinePortal.name} पर भी जमा कर सकते हैं।` : guidance.onlineNote} ${remaining.length > 0 ? `चेकलिस्ट में बाकी है: ${remaining.join(', ')}। टिक करने के लिए "हो गया" बोलें।` : 'चेकलिस्ट के सभी चरण पूरे हो चुके हैं।'}`,
    ta: `இந்தக் கடிதத்தை ${guidance.officeTitle} அலுவலகத்தில் (${guidance.typicalPlace}) சமர்ப்பிக்கவும். எடுத்துச் செல்ல வேண்டியவை: ${carrySummary}. ${onlinePartEn}`,
    bn: `এই আবেদনটি ${guidance.officeTitle} (${guidance.typicalPlace})-এ জমা দিন। সাথে নিন: ${carrySummary}। ${onlinePartEn}`,
    te: `ఈ అర్జీని ${guidance.officeTitle} (${guidance.typicalPlace}) లో సమర్పించండి. తీసుకెళ్లాల్సినవి: ${carrySummary}. ${onlinePartEn}`,
    mr: `हा अर्ज ${guidance.officeTitle} (${guidance.typicalPlace}) येथे जमा करा. सोबत न्या: ${carrySummary}. ${onlinePartEn}`,
    kn: `ಈ ಅರ್ಜಿಯನ್ನು ${guidance.officeTitle} (${guidance.typicalPlace}) ನಲ್ಲಿ ಸಲ್ಲಿಸಿ. ಜೊತೆಗೆ ತೆಗೆದುಕೊಂಡು ಹೋಗಬೇಕಾದವು: ${carrySummary}. ${onlinePartEn}`,
    ml: `ഈ അപേക്ഷ ${guidance.officeTitle} (${guidance.typicalPlace}) ഓഫീസിൽ സമർപ്പിക്കുക. കൈയിൽ കരുതേണ്ടവ: ${carrySummary}. ${onlinePartEn}`,
    gu: `આ અરજી ${guidance.officeTitle} (${guidance.typicalPlace}) ખાતે જમા કરાવો. સાથે લઈ જાઓ: ${carrySummary}. ${onlinePartEn}`,
    pa: `ਇਹ ਅਰਜ਼ੀ ${guidance.officeTitle} (${guidance.typicalPlace}) ਵਿਖੇ ਜਮ੍ਹਾਂ ਕਰੋ। ਨਾਲ ਲੈ ਕੇ ਜਾਓ: ${carrySummary}। ${onlinePartEn}`,
    or: `ଏହି ଆବେଦନକୁ ${guidance.officeTitle} (${guidance.typicalPlace}) ରେ ଦାଖଲ କରନ୍ତୁ। ସାଥିରେ ନିଅନ୍ତୁ: ${carrySummary}। ${onlinePartEn}`,
    as: `এই আবেদনপত্ৰ ${guidance.officeTitle} (${guidance.typicalPlace})-ত জমা দিয়ক। লগত নিব: ${carrySummary}। ${onlinePartEn}`,
    ur: `یہ درخواست ${guidance.officeTitle} (${guidance.typicalPlace}) میں جمع کریں۔ ساتھ لے جائیں: ${carrySummary}۔ ${onlinePartEn}`,
  };

  return byLang[lang] || byLang.en;
}

export type ChecklistVoiceAction =
  | { type: 'tick_next' }
  | { type: 'tick_item'; key: SubmissionChecklistKey };

const GENERIC_DONE_REGEX =
  /^(?:please\s+)?(?:it(?:'s|\s+is)\s+)?(?:done|completed?|finished|mark\s+(?:as\s+)?done|tick\s+done|next\s+done|हो\s+गया(?:\s+है)?|ho\s+gaya(?:\s+hai)?|कर\s+लिया(?:\s+है)?|कर\s+दिया(?:\s+है)?|पूरा\s+हो\s+गया|झालं|झाले|হয়ে\s+গেছে|ஆயிற்று|முடிஞ்சுது|అయింది|ಆಯಿತು|ಮುಗಿಯಿತು|ചെയ്തു|പൂർത്തിയായി|થઈ\s+ગયું|ਹੋ\s+ਗਿਆ|ହୋଇଗଲା|হ’ল|ہو\s+گیا)$/i;

/**
 * Parses voice commands for the submission checklist:
 * - Generic "done" / "हो गया" ticks the next unchecked item
 * - Specific item phrases ("printed done", "प्रिंट हो गया", "दस्तखत हो गए", etc.) tick that item
 */
export function parseChecklistVoiceCommand(
  transcript: string
): ChecklistVoiceAction | null {
  const clean = transcript
    .normalize('NFC')
    .trim()
    .replace(/[.!?।,]+$/g, '')
    .trim();
  if (!clean) return null;

  if (GENERIC_DONE_REGEX.test(clean)) {
    return { type: 'tick_next' };
  }

  if (
    /^(?:printed(?:\s+done)?|print\s+(?:done|ho\s+gaya)|mark\s+printed|प्रिंट(?:\s+हो\s+गया|\s+कर\s+लिया)?)$/i.test(
      clean
    )
  ) {
    return { type: 'tick_item', key: 'printed' };
  }

  if (
    /^(?:signed(?:\s+done)?|sign\s+(?:done|ho\s+gaya)|signature\s+done|mark\s+signed|(?:दस्तखत|साइन|हस्ताक्षर)(?:\s+हो\s+गए|\s+हो\s+गया|\s+कर\s+लिए|\s+कर\s+दिए)?)$/i.test(
      clean
    )
  ) {
    return { type: 'tick_item', key: 'signed' };
  }

  if (
    /^(?:copies\s+attached(?:\s+done)?|attached(?:\s+done)?|copies\s+done|mark\s+copies(?:\s+attached)?|(?:कागज़|कागज|कॉपी|दस्तावेज़)(?:\s+लग\s+गए|\s+लग\s+गई|\s+जोड़\s+दिए|\s+तैयार|\s+हो\s+गए)?)$/i.test(
      clean
    )
  ) {
    return { type: 'tick_item', key: 'copies_attached' };
  }

  if (
    /^(?:submitted(?:\s+done)?|submit\s+done|mark\s+submitted|जमा(?:\s+हो\s+गया|\s+कर\s+दिया|\s+कर\s+दी)?|jama\s+ho\s+gaya)$/i.test(
      clean
    )
  ) {
    return { type: 'tick_item', key: 'submitted' };
  }

  return null;
}

export function applyChecklistVoiceAction(
  current: SubmissionChecklistState,
  action: ChecklistVoiceAction
): {
  nextState: SubmissionChecklistState;
  tickedItem: SubmissionChecklistItemMeta | null;
  nextPendingItem: SubmissionChecklistItemMeta | null;
} {
  if (action.type === 'tick_item') {
    const meta =
      SUBMISSION_CHECKLIST_ITEMS.find((item) => item.key === action.key) || null;
    const nextState: SubmissionChecklistState = {
      ...current,
      [action.key]: true,
    };
    const nextPending =
      SUBMISSION_CHECKLIST_ITEMS.find((item) => !nextState[item.key]) || null;
    return { nextState, tickedItem: meta, nextPendingItem: nextPending };
  }

  const nextUnchecked = SUBMISSION_CHECKLIST_ITEMS.find(
    (item) => !current[item.key]
  );
  if (!nextUnchecked) {
    return {
      nextState: current,
      tickedItem: null,
      nextPendingItem: null,
    };
  }

  const nextState: SubmissionChecklistState = {
    ...current,
    [nextUnchecked.key]: true,
  };
  const nextPending =
    SUBMISSION_CHECKLIST_ITEMS.find((item) => !nextState[item.key]) || null;
  return {
    nextState,
    tickedItem: nextUnchecked,
    nextPendingItem: nextPending,
  };
}

export function buildChecklistTickSpokenAck(
  lang: LanguageCode,
  tickedItem: SubmissionChecklistItemMeta | null,
  nextPendingItem: SubmissionChecklistItemMeta | null
): string {
  if (!tickedItem) {
    const allDone: Record<LanguageCode, string> = {
      en: 'All submission checklist items are already marked done.',
      hi: 'सभी चेकलिस्ट चरण पहले से पूरे हैं।',
      ta: 'அனைத்துப் படிகளும் ஏற்கனவே முடிந்துவிட்டன.',
      bn: 'সব ধাপ ইতিমধ্যেই সম্পন্ন হয়েছে।',
      te: 'అన్ని దశలు ఇప్పటికే పూర్తయ్యాయి.',
      mr: 'सर्व टप्पे आधीच पूर्ण झाले आहेत.',
      kn: 'ಎಲ್ಲಾ ಹಂತಗಳು ಈಗಾಗಲೇ ಪೂರ್ಣಗೊಂಡಿವೆ.',
      ml: 'എല്ലാ ഘട്ടങ്ങളും ഇതിനകം പൂർത്തിയായി.',
      gu: 'બધા તબક્કા પહેલેથી પૂર્ણ થઈ ગયા છે.',
      pa: 'ਸਾਰੇ ਪੜਾਅ ਪਹਿਲਾਂ ਹੀ ਪੂਰੇ ਹੋ ਚੁੱਕੇ ਹਨ।',
      or: 'ସମସ୍ତ ପଦକ୍ଷେପ ପୂର୍ବରୁ ସମ୍ପୂର୍ଣ୍ଣ ହୋଇସାରିଛି।',
      as: 'সকলোবোৰ পদক্ষেপ ইতিমধ্যে সম্পূৰ্ণ হৈছে।',
      ur: 'تمام مراحل پہلے ہی مکمل ہو چکے ہیں۔',
    };
    return allDone[lang] || allDone.en;
  }

  const tickedLabel = tickedItem.localizedLabel[lang] || tickedItem.label;
  const nextLabel = nextPendingItem
    ? nextPendingItem.localizedLabel[lang] || nextPendingItem.label
    : null;

  const byLang: Record<LanguageCode, string> = {
    en: nextLabel
      ? `Marked ${tickedLabel} as done. Next step: ${nextLabel}.`
      : `Marked ${tickedLabel} as done. Everything on your submission checklist is complete.`,
    hi: nextLabel
      ? `"${tickedLabel}" पर निशान लगा दिया। अगला चरण: ${nextLabel}।`
      : `"${tickedLabel}" पर निशान लगा दिया। आपकी अर्ज़ी जमा करने की सभी तैयारी पूरी हो गई।`,
    ta: nextLabel
      ? `${tickedLabel} முடிந்தது என குறிக்கப்பட்டது. அடுத்து: ${nextLabel}.`
      : `${tickedLabel} முடிந்தது. அனைத்துப் படிகளும் முடிந்தன.`,
    bn: nextLabel
      ? `${tickedLabel} সম্পন্ন হিসেবে চিহ্নিত হয়েছে। পরবর্তী ধাপ: ${nextLabel}।`
      : `${tickedLabel} সম্পন্ন। সব ধাপ শেষ হয়েছে।`,
    te: nextLabel
      ? `${tickedLabel} పూర్తయినట్లు గుర్తించాము. తదుపరి దశ: ${nextLabel}.`
      : `${tickedLabel} పూర్తయింది. అన్ని దశలు పూర్తయ్యాయి.`,
    mr: nextLabel
      ? `"${tickedLabel}" पूर्ण झाले म्हणून नोंदवले. पुढील टप्पा: ${nextLabel}.`
      : `"${tickedLabel}" पूर्ण झाले. तुमची सर्व तयारी पूर्ण झाली आहे.`,
    kn: nextLabel
      ? `${tickedLabel} ಪೂರ್ಣಗೊಂಡಿದೆ ಎಂದು ಗುರುತಿಸಲಾಗಿದೆ. ಮುಂದಿನ ಹಂತ: ${nextLabel}.`
      : `${tickedLabel} ಪೂರ್ಣಗೊಂಡಿದೆ. ಎಲ್ಲಾ ಹಂತಗಳು ಮುಗಿದಿವೆ.`,
    ml: nextLabel
      ? `${tickedLabel} പൂർത്തിയായി എന്ന് രേഖപ്പെടുത്തി. അടുത്ത ഘട്ടം: ${nextLabel}.`
      : `${tickedLabel} പൂർത്തിയായി. എല്ലാ ഘട്ടങ്ങളും കഴിഞ്ഞു.`,
    gu: nextLabel
      ? `${tickedLabel} પૂર્ણ થયાનું નોંધ્યું. આગળનું પગલું: ${nextLabel}.`
      : `${tickedLabel} પૂર્ણ થયું. બધી તૈયારી પૂર્ણ થઈ ગઈ છે.`,
    pa: nextLabel
      ? `${tickedLabel} ਪੂਰਾ ਹੋਇਆ ਵਜੋਂ ਨਿਸ਼ਾਨ ਲਗਾ ਦਿੱਤਾ। ਅਗਲਾ ਕਦਮ: ${nextLabel}।`
      : `${tickedLabel} ਪੂਰਾ ਹੋਇਆ। ਤੁਹਾਡੀ ਸਾਰੀ ਤਿਆਰੀ ਮੁਕੰਮਲ ਹੋ ਗਈ।`,
    or: nextLabel
      ? `${tickedLabel} ସମ୍ପୂର୍ଣ୍ଣ ହୋଇଛି ବୋଲି ଚିହ୍ନିତ ହେଲା। ପରବର୍ତ୍ତୀ ପଦକ୍ଷେପ: ${nextLabel}।`
      : `${tickedLabel} ସମ୍ପୂର୍ଣ୍ଣ ହେଲା। ସମସ୍ତ ପ୍ରସ୍ତୁତି ସରିଯାଇଛି।`,
    as: nextLabel
      ? `${tickedLabel} সম্পূৰ্ণ বুলি চিহ্নিত কৰা হ’ল। পৰৱৰ্তী পদক্ষেপ: ${nextLabel}।`
      : `${tickedLabel} সম্পূৰ্ণ হ’ল। সকলো প্ৰস্তুতি সমাপ্ত।`,
    ur: nextLabel
      ? `${tickedLabel} مکمل نشان زد کر دیا گیا۔ اگلا مرحلہ: ${nextLabel}۔`
      : `${tickedLabel} مکمل ہو گیا۔ آپ کی تمام تیاری مکمل ہو گئی۔`,
  };

  return byLang[lang] || byLang.en;
}
