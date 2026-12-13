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
  OFFICE_ROUTING_TABLE,
  RequiredFieldSpec,
  detectDocTypeFromRoutingTable,
} from '../data/officeRouting';
import {
  InputSource,
  buildLocalizedReadyReply,
  buildTemplateLetter,
  synthesizeFormalIssueSummary,
} from './templates';

const PLACEHOLDER_OR_EMPTY_REGEX =
  /^(\[.*\]|unknown|n\/a|na|none|not\s+(provided|given|mentioned|available|known)|—|-)$/i;

export function isFilledFieldValue(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length > 0 && !PLACEHOLDER_OR_EMPTY_REGEX.test(trimmed);
}

const MARATHI_MARKERS_REGEX =
  /(आहे|आहेत|नाही|माझे|माझं|माझ्या|माझा|तुम्ही|तुमचे|अर्ज|तालुका|जिल्हा|पेन्शन|रेशन|जमिनी|पासून|मिळाले|सांगा|कृपया.*सांगा|ळ|मला|माझी|नाव)/;

const ASSAMESE_SCRIPT_MARKERS_REGEX =
  /([\u09F0\u09F1]|মোৰ|আপোনাৰ|পোৱা\s*নাই|হৈছে|অনুগ্ৰহ|নহয়|অসম|গুৱাহাটী|গাঁও|জিলা|পেনচন|ৰেচন|মাটি|চাউল)/;

const TANGLISH_STRONG_REGEX =
  /\b(en\s+(?:peyar|per|peru|ooru|oor|manaivi|pondatti|veedu|magan|magal|amma|appa|thambi|annan|akka|thangai|pension|ration|card|name)|enathu|ennoda|enakku|enaku|ungalukku|vanakkam|nandri|kidaikala|kidaikkala|kedaikala|kedaikkala|kedikala|kedakkala|kedachiduchu|kidaikavillai|varala|varavillai|varuthu|tharala|kodukkala|kudukala|pannitanga|pannanga|pannunga|pannungalen|irunthu|irundu|irukku|iruku|irukkira|irukira|illai|sollunga|venum|vendum|kudunga|kodunga|maasam|masam|varusham|arisi|thanni|mavattam|vattam|naan|naanga|namma|ippo|eppo|mudiyala|mudiyavillai|poyiduchu|poiduchu|aagiduchu|aiduchu|aachu|aagala|paarunga|anupunga|la\s+irunthu|ah\s+(?:rice|arisi|pension|water|thanni|varala|kidaikala|kedaikala))\b/i;

const TANGLISH_WORDS_REGEX =
  /\b(peyar|peru|manaivi|illa|ooru|gramam|pattai|sambalam|mudiyala|aachu|romba|konjam|mattum|enna|inga|anga|vaanga|ponga|thanga)\b/gi;

const KANGLISH_STRONG_REGEX =
  /\b(nanna\s+(?:hesaru|ooru|mane|hendati|taayi|tande|magan|magal|pension|ration|card)|nimma\s+hesaru|namaskara|siguttilla|sigthilla|sigutilla|baruttilla|barthilla|barutilla|kodtilla|koduttilla|kottilla|bandaagide|bandide|bandilla|dayavittu|madikodi|tingalu|thingalu)\b/i;

const KANGLISH_WORDS_REGEX =
  /\b(nanna|nimma|hesaru|ooru|halli|jille|tingalu|barilla|illa|beku|aagide|ide|madbeku|maadi|heli|kodi|akki|neeru)\b/gi;

const MANGLISH_STRONG_REGEX =
  /\b(ente\s+(?:peru|veeru|veedu|bharya|amma|achan|pension|ration|card)|namaskaram|kittunnilla|kittiyilla|varunnilla|thannilla|dayavayi|parayamo|cheyyamo|vellam|sahayikkanam|apeksha)\b/i;

const MANGLISH_WORDS_REGEX =
  /\b(ente|njan|ningal|peru|illa|venam|aayi|kitti|cheyyanam|masam|vellam|bhoomi)\b/gi;

const GUJARATI_ROMAN_STRONG_REGEX =
  /\b(maru\s+(?:naam|nam)|maro\s+(?:gaam|gaon|jillo)|tamaro|tamaru|nathi\s+(?:maltu|malyu|avtu)|bandh\s+thai\s+gayu|mahina\s+thi|chhe)\b/i;

const GUJARATI_ROMAN_WORDS_REGEX =
  /\b(chhe|nathi|maru|tamaro|gaam|jillo|taluko|mahina|paisa|khedut|loko|chokha|araji)\b/gi;

const PUNJABI_ROMAN_STRONG_REGEX =
  /\b(mera\s+(?:naa|na|pind)|tuhada|saanu|mainu|nahi\s+(?:mil\s+riha|milda)|mahine\s+ton|kirpa\s+karke|sat\s+sri\s+akal|chahida|kardeo)\b/i;

const PUNJABI_ROMAN_WORDS_REGEX =
  /\b(mainu|saanu|tuhada|pind|riha|milda|chahida|ton|karke|naa)\b/gi;

const ODIA_ROMAN_STRONG_REGEX =
  /\b(mora\s+(?:nama|naa)|mo\s+(?:naa|gaon)|mote|miluni|milu\s+nahi|asuni|band\s+heichi|kahantu|karantu|chaula)\b/i;

const ASSAMESE_ROMAN_STRONG_REGEX =
  /\b(mur\s+(?:naam|nam)|mor\s+(?:naam|nam)|apunar|powa\s+nai|pua\s+nai|ahise|mahor\s+pora|onugroho|xohai)\b/i;

const URDU_ROMAN_STRONG_REGEX =
  /\b(darkhwast|guzarish|barahe\s+meherbani|meherbani\s+farma|huzoor|janab|aadaab|alaikum|shukriya|arz\s+hai)\b/i;

const TENGLISH_STRONG_REGEX =
  /\b(naa\s+peru|na\s+peru|naaku|nenu|meeru|mee\s+peru|namaskaram|ravatledu|radam\s+ledu|ivvatledu|cheppandi|cheyandi|kavali|biyyam|neellu|nunchi|nundi|aagipoyindi|apeyyaru|mandalam)\b/i;

const TENGLISH_WORDS_REGEX =
  /\b(ledu|jilla|nelalu|nelala|bhoomi|sahayam|arji)\b/gi;

const BENGLISH_STRONG_REGEX =
  /\b(amar\s+naam|amar\s+nam|amar\s+bari|amake|nomoshkar|paoa\s+jacche\s+na|pachhi\s+na|pacchi\s+na|asche\s+na|bondho\s+hoyeche|bolun|korun|dorkar|sahajjo)\b/i;

const BENGLISH_WORDS_REGEX =
  /\b(taka|chawl|chal|jomi|jela|mash|mas|dhore|apni|apnar|jacche|hoyeche)\b/gi;

const MINGLISH_STRONG_REGEX =
  /\b(majhe\s+naav|maza\s+naav|mazhe\s+nav|maza\s+nav|mazya|majhya|tumche\s+naav|aahe|aahet|nahi\s+milat|yet\s+nahi|band\s+zali|band\s+zhali|mahinyapasun|mahinyanpasun|jilha|amhala)\b/i;

const MINGLISH_WORDS_REGEX =
  /\b(ahe|naav|sanga|mala|tumhi|tumche|havi|havay|krupaya|taluka)\b/gi;

const HINGLISH_STRONG_REGEX =
  /\b(mera\s+naam|mera\s+nam|meri\s+(?:patni|biwi|maa|pension|ration|zameen|jameen)|mere\s+(?:gaon|pati|pita)|namaste|namaskar|kripaya|kripya|chutkula|nahi\s+(?:mil|mila|mili|aa|bana)|nahin\s+(?:mil|mila|mili|aa|bana)|band\s+ho\s+gay[ai]|ruka\s+hua|ruki\s+hui|bol\s+rah[aei]|likh\s+(?:do|dijiye)|bata\s+(?:do|dijiye)|chahiye|madad\s+(?:karo|kijiye))\b/i;

const HINGLISH_MARKERS_REGEX =
  /\b(mera|meri|mere|hamara|hamari|humara|humari|aapka|naam|nahi|nahin|hain|hai|hoon|hu|bol\s+raha|bol\s+rahi|gaon|zila|jila|mahine|mahina|chutkula|namaste|namaskar|kripya|kripaya|paani|pani|bijli|sadak|zameen|jameen|khata|majduri|rashan|chawal|gehu|sarkari|arzi|shikayat|patni|biwi|vidhwa|budhapa|chahiye|kijiye|dijiye|karo|kardo|bataye|batao|boliye|likho|likhiye|raha|rahi|gaya|gayi|mil|mila|mili|bana|kya|kahan|kaise|kyun|band|ruka|ruki)\b/gi;

const ENGLISH_GRAMMAR_REGEX =
  /\b(i|me|my|mine|you|your|it|its|he|she|they|their|we|our|the|is|are|was|were|am|not|have|has|had|been|from|for|with|in|on|at|to|of|this|that|do|did|does|please|help|tell|write|could|would|need|want|stopped|removed|received|denied|pending|lost|broken|missing|wrong|didn't|haven't|hasn't|cannot|can't|don't|won't|hello|hi|hey|sorry|joke|weather|thank|thanks)\b/gi;

export function bcp47ToLanguageCode(tag?: string | null): LanguageCode | null {
  if (!tag || typeof tag !== 'string') return null;
  const prefix = tag.trim().toLowerCase().split(/[-_]/)[0];
  if (
    prefix === 'hi' ||
    prefix === 'en' ||
    prefix === 'ta' ||
    prefix === 'bn' ||
    prefix === 'te' ||
    prefix === 'mr' ||
    prefix === 'kn' ||
    prefix === 'ml' ||
    prefix === 'gu' ||
    prefix === 'pa' ||
    prefix === 'or' ||
    prefix === 'as' ||
    prefix === 'ur'
  ) {
    return prefix;
  }
  return null;
}

/**
 * Detects the spoken/typed language across all 13 supported languages (native scripts
 * as well as Romanized dialects such as Tanglish, Kanglish, Manglish, Hinglish, Minglish,
 * Tenglish, Benglish, Gujarati, Punjabi, Odia, Assamese, and Roman Urdu).
 */
export function detectLanguageFromText(text: string): LanguageCode | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  if (/[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/.test(trimmed)) return 'ur';
  if (/[\u0C80-\u0CFF]/.test(trimmed)) return 'kn';
  if (/[\u0D00-\u0D7F]/.test(trimmed)) return 'ml';
  if (/[\u0A80-\u0AFF]/.test(trimmed)) return 'gu';
  if (/[\u0A00-\u0A7F]/.test(trimmed)) return 'pa';
  if (/[\u0B00-\u0B7F]/.test(trimmed)) return 'or';
  if (/[\u0B80-\u0BFF]/.test(trimmed)) return 'ta';
  if (/[\u0C00-\u0C7F]/.test(trimmed)) return 'te';
  if (/[\u0980-\u09FF]/.test(trimmed)) {
    return ASSAMESE_SCRIPT_MARKERS_REGEX.test(trimmed) ? 'as' : 'bn';
  }
  if (/[\u0900-\u097F]/.test(trimmed)) {
    return MARATHI_MARKERS_REGEX.test(trimmed) ? 'mr' : 'hi';
  }

  // Latin script: check Romanized Indian languages before English civic loanwords
  if (KANGLISH_STRONG_REGEX.test(trimmed)) return 'kn';
  if ((trimmed.match(KANGLISH_WORDS_REGEX) || []).length >= 2) return 'kn';

  if (TANGLISH_STRONG_REGEX.test(trimmed)) return 'ta';
  if ((trimmed.match(TANGLISH_WORDS_REGEX) || []).length >= 2) return 'ta';

  if (MANGLISH_STRONG_REGEX.test(trimmed)) return 'ml';
  if ((trimmed.match(MANGLISH_WORDS_REGEX) || []).length >= 2) return 'ml';

  if (TENGLISH_STRONG_REGEX.test(trimmed)) return 'te';
  if ((trimmed.match(TENGLISH_WORDS_REGEX) || []).length >= 2) return 'te';

  if (ASSAMESE_ROMAN_STRONG_REGEX.test(trimmed)) return 'as';

  if (BENGLISH_STRONG_REGEX.test(trimmed)) return 'bn';
  if ((trimmed.match(BENGLISH_WORDS_REGEX) || []).length >= 2) return 'bn';

  if (GUJARATI_ROMAN_STRONG_REGEX.test(trimmed)) return 'gu';
  if ((trimmed.match(GUJARATI_ROMAN_WORDS_REGEX) || []).length >= 2) return 'gu';

  if (PUNJABI_ROMAN_STRONG_REGEX.test(trimmed)) return 'pa';
  if ((trimmed.match(PUNJABI_ROMAN_WORDS_REGEX) || []).length >= 2) return 'pa';

  if (ODIA_ROMAN_STRONG_REGEX.test(trimmed)) return 'or';

  if (MINGLISH_STRONG_REGEX.test(trimmed)) return 'mr';
  if ((trimmed.match(MINGLISH_WORDS_REGEX) || []).length >= 2) return 'mr';

  if (URDU_ROMAN_STRONG_REGEX.test(trimmed)) return 'ur';

  if (HINGLISH_STRONG_REGEX.test(trimmed)) return 'hi';
  if ((trimmed.match(HINGLISH_MARKERS_REGEX) || []).length >= 2) return 'hi';

  const englishMatches = trimmed.match(ENGLISH_GRAMMAR_REGEX) || [];
  if (englishMatches.length >= 2) return 'en';
  if (
    englishMatches.length === 1 &&
    /^(hello|hi|hey|joke|weather|help|thanks|thank\s+you)$/i.test(
      trimmed.replace(/[.!?]+$/, '')
    )
  ) {
    return 'en';
  }

  return null;
}

const CIVIC_INTENT_REGEX =
  /pension|पेंशन|पेन्शन|oivuthiyam|ओய்வூதியம்|ஓய்வூதியம்|ration|rashan|राशन|रेशन|arisi|அரிசி|chawal|चावल|biyyam|బియ్యం|land|जमीन|ज़मीन|जमिनी|khasra|khata|patta|pattai|mutation|\brti\b|right\s+to\s+information|सूचना|mgnrega|nrega|मनरेगा|wage|मजदूरी|sambalam|சம்பளம்|pm[\s-]*kisan|पीएम\s*किसान|police|पुलिस|\bfir\b|theft|fraud|consumer|refund|bank|बैंक|passbook|atm|upi|scholarship|छात्रवृत्ति|hospital|अस्पताल|doctor|ayushman|water|पानी|thanni|தண்ணீர்|handpump|road|सड़क|சாலை|electricity|बिजली|மின்சாரம்|drain|नाली|certificate|प्रमाण|grievance|complaint|petition|application|arzi|अर्ज़ी|शिकायत|ரேஷன்|நிலம்|பட்டா|পেনশন|রেশন|জমি|పెన్షన్|రేషన్|భూమి|अर्ज|ಪಿಂಚಣಿ|ಪಡಿತರ|ರೇಷನ್|ಅಕ್ಕಿ|ಭೂಮಿ|ಜಮೀನು|ನೀರು|പെൻഷൻ|റേഷൻ|അരി|ഭൂമി|પેન્શન|રેશન|જમીન|ਪੈਨਸ਼ਨ|ਰਾਸ਼ਨ|ਜ਼ਮੀਨ|ପେନସନ|ରେସନ|ଜମି|পেন্সন|ৰেচন|মাটি|پینشن|پنشن|راشن|زمین|درخواست/i;

const EXPLICIT_OFF_TOPIC_REGEX =
  /\b(joke|jokes|funny|laugh|chutkula|riddle|poem|poetry|story|song|sing|music|weather|temperature|forecast|cricket|football|score|movie|film|recipe|cook|chai\s+recipe|math|calculate|code|python|javascript|horoscope|astrology|trivia|quiz|game|play\s+a\s+game|who\s+are\s+you|how\s+are\s+you|good\s+morning|good\s+night)\b|चुटकुला|जोक|मौसम|कविता|गाना|कहानी|क्रिकेट|फिल्म|रेसिपी|நகைச்சுவை|வானிலை|কৌতুক|আবহাওয়া|జోక్|వాతావరణం|विनोद|हवामान|ಹಾಸ್ಯ|ಹವಾಮಾನ|തമാശ|കാലാവസ്ഥ|ચુટકુલો|હવામાન|ਚੁਟਕਲਾ|ਮੌਸਮ|لطیفہ|موسم/i;

const PURE_GREETING_OR_NOISE_REGEX =
  /^(\.{1,}|…+|\[?silence\]?|\(?silence\)?|hi+|hello+|hey+|namaste|namaskar|namaskara|vanakkam|nomoshkar|namaskaram|aadaab|salam|sat\s+sri\s+akal|नमस्ते|नमस्कार|வணக்கம்|নমস্কার|నమస్కారం|ನಮಸ್ಕಾರ|നമസ്കാരം|નમસ્તે|ਨਮਸਤੇ|ନমସ୍କାର|নমস্কাৰ|آداب|سلام|test|testing|ok|okay|hmm+|uh+|um+)$/i;

/**
 * Identifies silence, empty noise, or non-civic requests (like "tell me a joke")
 * while avoiding false positives when the user is answering a follow-up field.
 */
export function isOffTopicUtterance(
  text: string,
  hasActiveCase: boolean
): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  if (CIVIC_INTENT_REGEX.test(trimmed)) return false;

  const cleaned = trimmed.replace(/[.,!?।؟]+$/g, '').trim();
  if (!cleaned) return true;

  if (EXPLICIT_OFF_TOPIC_REGEX.test(cleaned)) {
    return true;
  }

  if (!hasActiveCase && PURE_GREETING_OR_NOISE_REGEX.test(cleaned)) {
    return true;
  }

  return false;
}

export function getOffTopicReply(
  lang: LanguageCode,
  isSilence = false,
  inputSource: InputSource = 'voice'
): { text: string; lang: string } {
  const bcp47 = LANGUAGE_OPTIONS_BY_CODE.get(lang)?.bcp47 || 'hi-IN';

  if (isSilence) {
    if (inputSource === 'text') {
      const emptyTextMessages: Record<LanguageCode, string> = {
        hi: 'माफ़ कीजिए, मैं इसे प्रोसेस नहीं कर पाई, कृपया फिर से प्रयास करें।',
        en: "I couldn't process that, please try again.",
        ta: 'மன்னிக்கவும், என்னால் அதைச் செயல்படுத்த முடியவில்லை, தயவுசெய்து மீண்டும் முயற்சிக்கவும்.',
        bn: 'দুঃখিত, আমি এটি প্রক্রিয়া করতে পারিনি, অনুগ্রহ করে আবার চেষ্টা করুন।',
        te: 'క్షమించండి, నేను దాన్ని ప్రాసెస్ చేయలేకపోయాను, దయచేసి మళ్ళీ ప్రయత్నించండి.',
        mr: 'माफ करा, मला ते प्रक्रिया करता आले नाही, कृपया पुन्हा प्रयत्न करा.',
        kn: 'ಕ್ಷಮಿಸಿ, ನನಗೆ ಅದನ್ನು ಪ್ರಕ್ರಿಯೆಗೊಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ, ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
        ml: 'ക്ഷമിക്കണം, എനിക്ക് അത് പ്രോസസ്സ് ചെയ്യാൻ കഴിഞ്ഞില്ല, ദയവായി വീണ്ടും ശ്രമിക്കുക.',
        gu: 'માફ કરશો, હું તે પ્રોસેસ કરી શક્યો નહીં, કૃપા કરીને ફરી પ્રયાસ કરો.',
        pa: 'ਮਾਫ਼ ਕਰਨਾ, ਮੈਂ ਇਸ ਨੂੰ ਪ੍ਰੋਸੈਸ ਨਹੀਂ ਕਰ ਸਕਿਆ, ਕਿਰਪਾ ਕਰਕੇ ਦੁਬਾਰਾ ਕੋਸ਼ਿਸ਼ ਕਰੋ।',
        or: 'କ୍ଷମା କରିବେ, ମୁଁ ଏହା ପ୍ରକ୍ରିୟାକରଣ କରିପାରିଲି ନାହିଁ, ଦୟାକରି ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।',
        as: 'ক্ষমা কৰিব, মই এইটো প্ৰচেছ কৰিব নোৱাৰিলোঁ, অনুগ্ৰহ কৰি পুনৰ চেষ্টা কৰক।',
        ur: 'معذرت، میں اسے سمجھ نہیں سکا، براہِ کرم دوبارہ کوشش کریں۔',
      };
      return { text: emptyTextMessages[lang] || emptyTextMessages.en, lang: bcp47 };
    }

    const silenceMessages: Record<LanguageCode, string> = {
      hi: 'मुझे आपकी आवाज़ सुनाई नहीं दी। मैं पेंशन, राशन कार्ड, ज़मीन या आरटीआई जैसी सरकारी अर्ज़ियाँ लिखने में मदद करता हूँ। बताइए, आपकी क्या समस्या है?',
      en: "I didn't hear anything clearly. I help write formal petitions for issues like pension, ration card, land records, or RTI. What problem would you like help with?",
      ta: 'எனக்கு எதுவும் தெளிவாகக் கேட்கவில்லை. ஓய்வூதியம், ரேஷன் கார்டு, நில ஆவணங்கள் அல்லது ஆர்டிஐ போன்ற அரசு மனுக்களை எழுத நான் உதவுகிறேன். உங்கள் பிரச்சனை என்ன?',
      bn: 'আমি কিছু শুনতে পাইনি। আমি পেনশন, রেশন কার্ড, জমির নথি বা আরটিআই-এর মতো সরকারি আবেদন লিখতে সাহায্য করি। বলুন, আপনার সমস্যা কী?',
      te: 'నాకు ఏమీ స్పష్టంగా వినిపించలేదు. నేను పెన్షన్, రేషన్ కార్డు, భూమి రికార్డులు లేదా ఆర్టీఐ వంటి ప్రభుత్వ అర్జీలు రాయడంలో సహాయం చేస్తాను. మీ సమస్య ఏమిటి?',
      mr: 'मला तुमचा आवाज ऐकू आला नाही. मी पेन्शन, रेशन कार्ड, जमिनीचे उतारे किंवा आरटीआय यांसारखे सरकारी अर्ज लिहायला मदत करतो. सांगा, तुमची समस्या काय आहे?',
      kn: 'ನನಗೆ ನಿಮ್ಮ ಧ್ವನಿ ಸ್ಪಷ್ಟವಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ. ಪಿಂಚಣಿ, ರೇಷನ್ ಕಾರ್ಡ್, ಜಮೀನು ಅಥವಾ ಆರ್‌ಟಿಐ ಅರ್ಜಿಗಳನ್ನು ಬರೆಯಲು ನಾನು ಸಹಾಯ ಮಾಡುತ್ತೇನೆ. ನಿಮ್ಮ ಸಮಸ್ಯೆ ಏನು?',
      ml: 'എനിക്ക് നിങ്ങളുടെ ശബ്ദം വ്യക്തമായി കേൾക്കാൻ കഴിഞ്ഞില്ല. പെൻഷൻ, റേഷൻ കാർഡ്, ഭൂമി രേഖകൾ, ആർടിഐ എന്നിവയ്ക്കുള്ള അപേക്ഷകൾ എഴുതാൻ ഞാൻ സഹായിക്കാം. എന്താണ് പ്രശ്നം?',
      gu: 'મને તમારો અવાજ સ્પષ્ટ સંભળાયો નહીં. હું પેન્શન, રેશન કાર્ડ, જમીન કે આરટીઆઈ માટે સરકારી અરજી લખવામાં મદદ કરું છું. તમારી સમસ્યા શું છે?',
      pa: 'ਮੈਨੂੰ ਤੁਹਾਡੀ ਆਵਾਜ਼ ਸਾਫ਼ ਸੁਣਾਈ ਨਹੀਂ ਦਿੱਤੀ। ਮੈਂ ਪੈਨਸ਼ਨ, ਰਾਸ਼ਨ ਕਾਰਡ, ਜ਼ਮੀਨ ਜਾਂ ਆਰਟੀਆਈ ਦੀਆਂ ਅਰਜ਼ੀਆਂ ਲਿਖਣ ਵਿੱਚ ਮਦਦ ਕਰਦਾ ਹਾਂ। ਦੱਸੋ ਤੁਹਾਡੀ ਕੀ ਸਮੱਸਿਆ ਹੈ?',
      or: 'ମୋତେ ଆପଣଙ୍କ ସ୍ୱର ସ୍ପଷ୍ଟ ଶୁଣାଗଲା ନାହିଁ। ମୁଁ ପେନସନ, ରେସନ କାର୍ଡ, ଜମି ବା ଆରଟିଆଇ ଆବେଦନ ଲେଖିବାରେ ସାହାଯ୍ୟ କରେ। ଆପଣଙ୍କ ସମସ୍ୟା କଣ?',
      as: 'মই আপোনাৰ মাত স্পষ্টকৈ শুনা নাপালোঁ। মই পেন্সন, ৰেচন কাৰ্ড, মাটি বা আৰটিআই আবেদন লিখাত সহায় কৰোঁ। আপোনাৰ সমস্যা কি কওক?',
      ur: 'مجھے آپ کی آواز صاف سنائی نہیں دی۔ میں پنشن، راشن کارڈ، زمین یا آر ٹی آئی کی سرکاری درخواستیں لکھنے میں مدد کرتا ہوں۔ بتائیے آپ کا مسئلہ کیا ہے؟',
    };
    return { text: silenceMessages[lang] || silenceMessages.en, lang: bcp47 };
  }

  const offTopicMessages: Record<LanguageCode, string> = {
    hi: 'मैं केवल सरकारी अर्ज़ियाँ लिखने में मदद करता हूँ — जैसे पेंशन, राशन कार्ड, ज़मीन, मनरेगा या आरटीआई। बताइए, आपकी क्या समस्या है जिसके लिए अर्ज़ी लिखनी है?',
    en: 'I help write formal government petitions for issues like pension, ration card, land records, or RTI. What civic problem can I help you write an application for?',
    ta: 'ஓய்வூதியம், ரேஷன் கார்டு, நில ஆவணங்கள் அல்லது ஆர்டிஐ போன்ற அரசு மனுக்களை எழுத மட்டுமே நான் உதவுகிறேன். எந்தப் பிரச்சனைக்கு மனு எழுத வேண்டும்?',
    bn: 'আমি পেনশন, রেশন কার্ড, জমির নথি বা আরটিআই-এর মতো সরকারি আবেদন লিখতে সাহায্য করি। আপনার কোন সমস্যার জন্য আবেদন লিখব?',
    te: 'నేను పెన్షన్, రేషన్ కార్డు, భూమి రికార్డులు లేదా ఆర్టీఐ వంటి ప్రభుత్వ అర్జీలు రాయడంలో సహాయం చేస్తాను. మీ ఏ సమస్య కోసం అర్జీ రాయాలి?',
    mr: 'मी पेन्शन, रेशन कार्ड, जमिनीचे कागदपत्र किंवा आरटीआय यांसारखे सरकारी अर्ज लिहायला मदत करतो. तुम्हाला कोणत्या समस्येसाठी अर्ज लिहायचा आहे?',
    kn: 'ಪಿಂಚಣಿ, ರೇಷನ್ ಕಾರ್ಡ್, ಜಮೀನು ದಾಖಲೆ ಅಥವಾ ಆರ್‌ಟಿಐ ನಂತಹ ಸರ್ಕಾರಿ ಅರ್ಜಿಗಳನ್ನು ಬರೆಯಲು ಮಾತ್ರ ನಾನು ಸಹಾಯ ಮಾಡುತ್ತೇನೆ. ನಿಮ್ಮ ಯಾವ ಸಮಸ್ಯೆಗೆ ಅರ್ಜಿ ಬರೆಯಬೇಕು?',
    ml: 'പെൻഷൻ, റേഷൻ കാർഡ്, ഭൂമി രേഖകൾ, ആർടിഐ തുടങ്ങിയ സർക്കാർ അപേക്ഷകൾ എഴുതാനാണ് ഞാൻ സഹായിക്കുന്നത്. ഏത് പ്രശ്നത്തിനാണ് അപേക്ഷ വേണ്ടത്?',
    gu: 'હું પેન્શન, રેશન કાર્ડ, જમીન અથવા આરટીઆઈ જેવી સરકારી અરજીઓ લખવામાં મદદ કરું છું. તમારી કઈ સમસ્યા માટે અરજી લખવી છે?',
    pa: 'ਮੈਂ ਪੈਨਸ਼ਨ, ਰਾਸ਼ਨ ਕਾਰਡ, ਜ਼ਮੀਨ ਜਾਂ ਆਰਟੀਆਈ ਵਰਗੀਆਂ ਸਰਕਾਰੀ ਅਰਜ਼ੀਆਂ ਲਿਖਣ ਵਿੱਚ ਮਦਦ ਕਰਦਾ ਹਾਂ। ਤੁਹਾਡੀ ਕਿਸ ਸਮੱਸਿਆ ਲਈ ਅਰਜ਼ੀ ਲਿਖਣੀ ਹੈ?',
    or: 'ମୁଁ ପେନସନ, ରେସନ କାର୍ଡ, ଜମି ବା ଆରଟିଆଇ ଭଳି ସରକାରୀ ଆବେଦନ ଲେଖିବାରେ ସାହାଯ୍ୟ କରେ। ଆପଣଙ୍କ କେଉଁ ସମସ୍ୟା ପାଇଁ ଆବେଦନ ଲେଖିବି?',
    as: 'মই পেন্সন, ৰেচন কাৰ্ড, মাটি বা আৰটিআইৰ দৰে চৰকাৰী আবেদন লিখাত সহায় কৰোঁ। আপোনাৰ কোনটো সমস্যাৰ বাবে আবেদন লিখিব লাগিব?',
    ur: 'میں صرف سرکاری درخواستیں لکھنے میں مدد کرتا ہوں — جیسے پنشن، راشن کارڈ، زمین یا آر ٹی آئی۔ بتائیے آپ کے کس مسئلے کے لیے درخواست لکھنی ہے؟',
  };
  return { text: offTopicMessages[lang] || offTopicMessages.en, lang: bcp47 };
}

const MONTH_NAME_REGEX =
  /\b(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec|जनवरी|फरवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितंबर|अक्टूबर|नवंबर|दिसंबर)\b/i;

export interface SelfCorrectionPair {
  oldValue: string;
  newValue: string;
}

/**
 * Detects explicit user self-corrections such as:
 * - "no, not July, it was June"
 * - "not July, June"
 * - "change July to June"
 * - "instead of July it is June"
 * - "नहीं जुलाई नहीं, जून था"
 */
export function extractSelfCorrections(utterance: string): SelfCorrectionPair[] {
  const text = utterance.trim();
  if (!text) return [];

  const patterns: RegExp[] = [
    /(?:no,?\s*)?not\s+([^,.;!?]+?)[,\s]+(?:it\s+(?:was|is)|actually(?:\s+it\s+(?:was|is))?|make\s+it|use|write)\s+([^,.;!?]+)/i,
    /(?:change|correct|update|replace)\s+(?:the\s+)?([^,.;!?]+?)\s+(?:to|with)\s+([^,.;!?]+)/i,
    /instead\s+of\s+([^,.;!?]+?)[,\s]+(?:it\s+(?:was|is)|use|write|put)?\s*([^,.;!?]+)/i,
    /(?:no,?\s+)not\s+([^,.;!?]+?),\s*([^,.;!?]+)/i,
    /(?:नहीं,?\s*)?([^,।!?]+?)\s+नहीं[,\s]+([^,।!?]+?)(?:\s+(?:था|थी|है|होगा|करो|कर\s+दीजिए))?$/i,
    /([^,।!?]+?)\s+की\s+जगह\s+([^,।!?]+?)(?:\s+(?:था|थी|है|करो|लिखिए))?$/i,
  ];

  const pairs: SelfCorrectionPair[] = [];
  for (const re of patterns) {
    const match = text.match(re);
    if (match && match[1] && match[2]) {
      const oldValue = match[1].trim().replace(/^["']|["']$/g, '');
      const newValue = match[2].trim().replace(/^["']|["']$/g, '').replace(/[.।!?]+$/, '');
      if (
        oldValue.length > 0 &&
        newValue.length > 0 &&
        oldValue.toLowerCase() !== newValue.toLowerCase()
      ) {
        pairs.push({ oldValue, newValue });
        break;
      }
    }
  }
  return pairs;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function canonicalFieldKey(label: string, docType: DocType): string {
  const trimmed = label.trim();
  const lower = trimmed.toLowerCase();

  // Always preserve State and Pin Code as distinct keys so they never collapse into Location
  if (/^(state|राज्य|மாநிலம்|রাজ্য|రాష్ట్రం)$/i.test(lower)) {
    return 'loc:state';
  }
  if (/^(pin\s*code|pincode|पिन\s*कोड)$/i.test(lower)) {
    return 'loc:pincode';
  }

  const rule = OFFICE_ROUTING_TABLE[docType];
  if (rule) {
    for (const req of rule.requiredFields) {
      if (req.labelPattern.test(trimmed)) {
        // Preserve distinct Village/Taluk/Block/District/State sub-labels under location
        if (req.key === 'location') {
          if (/^(village|ward|gram|गाँव|ग्राम|கிராமம்|ஊர்|গ্রাম|గ్రామం)$/i.test(lower)) {
            return 'loc:village';
          }
          if (
            /^(taluk|taluka|block|tehsil|mandal|sub-?division|ब्लॉक|तहसील|तालुका|प्रखंड|வட்டம்|தாலுகா|మండలం)$/i.test(
              lower
            )
          ) {
            return 'loc:subdistrict';
          }
          if (/^(district|जिला|ज़िला|जिल्हा|மாவட்டம்|জেলা|జిల్లా)$/i.test(lower)) {
            return 'loc:district';
          }
          if (/^(address|पता)$/i.test(lower)) {
            return 'loc:address';
          }
          return 'loc:location';
        }
        return req.key;
      }
    }
  }
  return lower.replace(/[^a-z0-9\u0600-\u06FF\u0900-\u0dff]+/g, '_');
}

export function applySelfCorrectionsToFields(
  fields: CaseField[],
  corrections: SelfCorrectionPair[]
): CaseField[] {
  if (corrections.length === 0) return fields;
  const next = fields.map((f) => ({ ...f }));

  for (const { oldValue, newValue } of corrections) {
    const oldRe = new RegExp(escapeRegExp(oldValue), 'i');
    let updated = false;

    for (let i = 0; i < next.length; i += 1) {
      if (oldRe.test(next[i].value)) {
        next[i] = {
          ...next[i],
          value: next[i].value.replace(oldRe, newValue).trim(),
        };
        updated = true;
      }
    }

    // If oldValue didn't literally appear yet, match month corrections to Last Paid / Date field
    if (!updated && MONTH_NAME_REGEX.test(newValue)) {
      const newRe = new RegExp(escapeRegExp(newValue), 'i');
      const dateIdx = next.findIndex((f) =>
        /last\s*paid|last\s*payment|since|month|date/i.test(f.label)
      );
      if (dateIdx !== -1 && !newRe.test(next[dateIdx].value)) {
        next[dateIdx] = { ...next[dateIdx], value: newValue };
      }
    }
  }

  return next;
}

export function applySelfCorrectionsToLetter(
  letter: string,
  corrections: SelfCorrectionPair[]
): string {
  if (!letter || corrections.length === 0) return letter;
  let updated = letter;
  for (const { oldValue, newValue } of corrections) {
    if (oldValue.length < 2) continue;
    const re = new RegExp(escapeRegExp(oldValue), 'gi');
    updated = updated.replace(re, newValue);
  }
  return updated;
}

/**
 * Merges incoming fields into existing fields, replacing matching canonical keys
 * in-place so self-corrections update the field instead of adding duplicates,
 * while preserving every distinct location part (Village, Taluk/Block, District, State).
 */
export function mergeCaseFields(
  existingFields: CaseField[],
  incomingFields: CaseField[],
  docType: DocType,
  latestUserUtterance = ''
): CaseField[] {
  const corrections = extractSelfCorrections(latestUserUtterance);
  const correctedExisting = applySelfCorrectionsToFields(
    existingFields,
    corrections
  );
  const correctedIncoming = applySelfCorrectionsToFields(
    incomingFields,
    corrections
  );

  const byKey = new Map<string, CaseField>();
  const keyOrder: string[] = [];

  const upsert = (field: CaseField) => {
    const label = field.label?.trim();
    const value = field.value?.trim();
    if (!label || !value) return;
    const key = canonicalFieldKey(label, docType);
    if (!byKey.has(key)) {
      keyOrder.push(key);
    }
    byKey.set(key, { label, value });
  };

  for (const f of correctedExisting) upsert(f);
  for (const f of correctedIncoming) upsert(f);

  // Drop redundant generic loc:location only if structured parts already cover its exact text
  const hasStructuredLoc =
    byKey.has('loc:village') || byKey.has('loc:subdistrict') || byKey.has('loc:district');
  if (hasStructuredLoc && byKey.has('loc:location')) {
    const genericVal = byKey.get('loc:location')!.value.toLowerCase();
    const structuredVals = [
      byKey.get('loc:village')?.value,
      byKey.get('loc:subdistrict')?.value,
      byKey.get('loc:district')?.value,
      byKey.get('loc:state')?.value,
    ]
      .filter(Boolean)
      .map((v) => v!.toLowerCase());
    if (structuredVals.some((sv) => sv === genericVal || genericVal.includes(sv))) {
      byKey.delete('loc:location');
    }
  }

  return keyOrder.map((k) => byKey.get(k)!).filter(Boolean);
}

const INDIAN_STATES_AND_UTS: Array<{ pattern: RegExp; canonical: string }> = [
  { pattern: /\b(tamil\s*nadu|tamilnadu)\b|தமிழ்நாடு/i, canonical: 'Tamil Nadu' },
  { pattern: /\b(andhra\s*pradesh)\b|ఆంధ్రప్రదేశ్/i, canonical: 'Andhra Pradesh' },
  { pattern: /\b(arunachal\s*pradesh)\b/i, canonical: 'Arunachal Pradesh' },
  { pattern: /\b(himachal\s*pradesh)\b/i, canonical: 'Himachal Pradesh' },
  { pattern: /\b(madhya\s*pradesh)\b/i, canonical: 'Madhya Pradesh' },
  { pattern: /\b(uttar\s*pradesh)\b|उत्तर\s*प्रदेश/i, canonical: 'Uttar Pradesh' },
  { pattern: /\b(west\s*bengal)\b|পশ্চিমবঙ্গ/i, canonical: 'West Bengal' },
  { pattern: /\b(jammu\s*(?:and|&)\s*kashmir)\b/i, canonical: 'Jammu and Kashmir' },
  { pattern: /\b(andaman\s*(?:and|&)\s*nicobar(?:\s*islands)?)\b/i, canonical: 'Andaman and Nicobar Islands' },
  { pattern: /\b(dadra\s*(?:and|&)\s*nagar\s*haveli)\b/i, canonical: 'Dadra and Nagar Haveli and Daman and Diu' },
  { pattern: /\b(assam)\b/i, canonical: 'Assam' },
  { pattern: /\b(bihar)\b|बिहार/i, canonical: 'Bihar' },
  { pattern: /\b(chhattisgarh)\b/i, canonical: 'Chhattisgarh' },
  { pattern: /\b(goa)\b/i, canonical: 'Goa' },
  { pattern: /\b(gujarat)\b/i, canonical: 'Gujarat' },
  { pattern: /\b(haryana)\b/i, canonical: 'Haryana' },
  { pattern: /\b(jharkhand)\b/i, canonical: 'Jharkhand' },
  { pattern: /\b(karnataka)\b|ಕರ್ನಾಟಕ/i, canonical: 'Karnataka' },
  { pattern: /\b(kerala)\b/i, canonical: 'Kerala' },
  { pattern: /\b(maharashtra)\b|महाराष्ट्र/i, canonical: 'Maharashtra' },
  { pattern: /\b(manipur)\b/i, canonical: 'Manipur' },
  { pattern: /\b(meghalaya)\b/i, canonical: 'Meghalaya' },
  { pattern: /\b(mizoram)\b/i, canonical: 'Mizoram' },
  { pattern: /\b(nagaland)\b/i, canonical: 'Nagaland' },
  { pattern: /\b(odisha|orissa)\b/i, canonical: 'Odisha' },
  { pattern: /\b(punjab)\b/i, canonical: 'Punjab' },
  { pattern: /\b(rajasthan)\b/i, canonical: 'Rajasthan' },
  { pattern: /\b(sikkim)\b/i, canonical: 'Sikkim' },
  { pattern: /\b(telangana)\b|తెలంగాణ/i, canonical: 'Telangana' },
  { pattern: /\b(tripura)\b/i, canonical: 'Tripura' },
  { pattern: /\b(uttarakhand)\b/i, canonical: 'Uttarakhand' },
  { pattern: /\b(new\s+delhi|delhi)\b|दिल्ली/i, canonical: 'Delhi' },
  { pattern: /\b(puducherry|pondicherry)\b|புதுச்சேரி/i, canonical: 'Puducherry' },
  { pattern: /\b(chandigarh)\b/i, canonical: 'Chandigarh' },
  { pattern: /\b(ladakh)\b/i, canonical: 'Ladakh' },
  { pattern: /\b(lakshadweep)\b/i, canonical: 'Lakshadweep' },
];

const NON_NAME_WORDS = new Set([
  'from',
  'a',
  'an',
  'the',
  'not',
  'calling',
  'writing',
  'facing',
  'having',
  'suffering',
  'unable',
  'getting',
  'receiving',
  'seeking',
  'applying',
  'asking',
  'reporting',
  'complaining',
  'pensioner',
  'farmer',
  'student',
  'resident',
  'widow',
  'here',
  'speaking',
  'in',
  'at',
  'on',
  'very',
  'so',
  'really',
  'living',
  'staying',
]);

function cleanExtractedName(raw: string): string {
  const cut = raw
    .split(
      /[,.;!?।\n]|\b(?:from|of|in|at|and|or|hai|hain|hu|hoon|aahe|ahe|irukku|vanakkam|village|ooru|gramam|taluk|taluka|block|tehsil|mandal|district|state|my|en|mera|meri|naa|amar|majhe|nanna|ente|maru|mora|mur|mor|chhe)\b|\s+(?:என்|எனக்கு|நான்|கிராமம்|மாவட்டம்|मेरा|मेरी|मैं|गाँव|जिला|माझं|माझे|माझा|मी|నా|আমার|ನನ್ನ|ಹಳ್ಳಿ|ಜಿಲ್ಲೆ|എന്റെ|മാറു|મારું|ਮੇਰਾ|ମୋର|মোৰ|میرا|ہے|ہوں|है|हूँ|आहे|आहेत)(?=\s|$)/i
    )[0]
    .replace(/\s+(है|हूँ|आहे|आहेत|என்|எனக்கு|நான்|ہے|ہوں)$/i, '')
    .trim();
  const words = cut.split(/\s+/).filter(Boolean);
  if (words.length === 0 || words.length > 4) return '';
  if (NON_NAME_WORDS.has(words[0].toLowerCase())) return '';
  if (cut.length < 2) return '';
  return cut;
}

function cleanLocationToken(raw: string): string {
  return raw
    .replace(/^[,.\s:-]+|[,.\s:-]+$/g, '')
    .replace(/^(?:in|of|at|from|the|village|taluk|taluka|block|tehsil|mandal|district|dist|state)\s+/i, '')
    .replace(/\s+(?:hai|hain|aahe|irukku|la|se|mein|me|il|chhe|ahe|hai)$/i, '')
    .trim();
}

function extractNameFromUtterance(text: string): string | null {
  const namePatterns: RegExp[] = [
    /(?:my\s+name\s+is|i\s+am|i'm|this\s+is|myself|name\s+is|applicant\s+name\s*[:=-]?|name\s*[:=-])\s+([A-Za-z\u0600-\u06FF\u0900-\u0DFF][A-Za-z\u0600-\u06FF\u0900-\u0DFF.\s]{1,45})/i,
    /(?:enathu\s+peyar|ennoda\s+peyar|ennoda\s+peru|en\s+peyar|en\s+peru|en\s+per)(?:\s*[:=-]\s*|\s+)([A-Za-z\u0B80-\u0BFF.\s]{2,45})/i,
    /(?:என்\s*பெயர்|பெயர்)(?:\s*[:=-]\s*|\s+)([\u0B80-\u0BFFa-zA-Z.\s]{2,45})/,
    /(?:nanna\s+hesaru|ನನ್ನ\s+ಹೆಸರು)(?:\s*[:=-]\s*|\s+)([A-Za-z\u0C80-\u0CFF.\s]{2,45})/i,
    /(?:ente\s+peru|എന്റെ\s+പേര്)(?:\s*[:=-]\s*|\s+)([A-Za-z\u0D00-\u0D7F.\s]{2,45})/i,
    /(?:maru\s+naam|maru\s+nam|મારું\s+નામ)(?:\s*[:=-]\s*|\s+)([A-Za-z\u0A80-\u0AFF.\s]{2,45})/i,
    /(?:mera\s+naa|mera\s+na|ਮੇਰਾ\s+ਨਾਮ)(?:\s*[:=-]\s*|\s+)([A-Za-z\u0A00-\u0A7F.\s]{2,45})/i,
    /(?:mora\s+nama|mo\s+naa|ମୋର\s+ନାମ|ମୋ\s+ନାଁ)(?:\s*[:=-]\s*|\s+)([A-Za-z\u0B00-\u0B7F.\s]{2,45})/i,
    /(?:mur\s+naam|mor\s+nam|মোৰ\s+নাম)(?:\s*[:=-]\s*|\s+)([A-Za-z\u0980-\u09FF.\s]{2,45})/i,
    /(?:میرا\s+نام|نام)(?:\s*[:=-]\s*|\s+)([\u0600-\u06FFa-zA-Z.\s]{2,45})/,
    /(?:mera\s+naam|mera\s+nam|मेरा\s+नाम|मैं)(?:\s*[:=-]\s*|\s+)([A-Za-z\u0900-\u097F.\s]{2,45})/i,
    /(?:majhe\s+naav|maza\s+naav|mazhe\s+nav|maza\s+nav|माझे\s+नाव|माझं\s+नाव|माझा\s+नाव|मी)(?:\s*[:=-]\s*|\s+)([A-Za-z\u0900-\u097F.\s]{2,45})/i,
    /(?:naa\s+peru|na\s+peru|నా\s+పేరు)(?:\s*[:=-]\s*|\s+)([A-Za-z\u0C00-\u0C7F.\s]{2,45})/i,
    /(?:amar\s+naam|amar\s+nam|আমার\s+নাম)(?:\s*[:=-]\s*|\s+)([A-Za-z\u0980-\u09FF.\s]{2,45})/i,
  ];

  for (const re of namePatterns) {
    const match = text.match(re);
    if (match?.[1]) {
      const cleaned = cleanExtractedName(match[1]);
      if (cleaned) return cleaned;
    }
  }
  return null;
}

function extractLocationFieldsFromUtterance(
  text: string,
  currentlyAskedField?: RequiredFieldSpec
): CaseField[] {
  const locFields: CaseField[] = [];
  const wordSeq = '[A-Za-z\\u0600-\\u06FF\\u0900-\\u0DFF][A-Za-z\\u0600-\\u06FF\\u0900-\\u0DFF.-]*(?:\\s+[A-Za-z\\u0600-\\u06FF\\u0900-\\u0DFF][A-Za-z\\u0600-\\u06FF\\u0900-\\u0DFF.-]*){0,2}';
  const locWord =
    '(?!(?:village|ward|taluk|taluka|block|tehsil|mandal|district|dist|state|pincode|pin)\\b)[A-Za-z\\u0600-\\u06FF\\u0900-\\u0DFF][A-Za-z\\u0600-\\u06FF\\u0900-\\u0DFF.-]*';
  const wordSeqBefore = `${locWord}(?:\\s+${locWord}){0,2}`;

  // 1. Ward
  const wardMatch = text.match(
    /(?:ward\s*(?:no\.?|number)?|वार्ड(?:\s*संख्या)?|வார்டு|ವಾರ್ಡ್|വാർഡ്|વોર્ડ|ਵਾਰਡ|ୱାର୍ଡ|ৱাৰ্ড|وارڈ)\s*[:=-]?\s*([A-Za-z0-9\u0600-\u06FF\u0900-\u0DFF-]{1,12})/i
  );
  if (wardMatch?.[1]) {
    locFields.push({ label: 'Ward', value: wardMatch[1].trim() });
  }

  // 2. Village (supports both "Village Kovilpatti" and "Kovilpatti village" / "en ooru Kovilpatti")
  const villageAfter = text.match(
    new RegExp(
      `(?:^|[,.;\\n]\\s*|\\b(?:from|in|at|of|my|en|mera|naa|amar|majhe|nanna|ente|maru|mora|mur)\\s+)(${wordSeq})\\s+(?:village|gramam|gaon|halli|gaam|pind|gaa|gaaon|ग्राम|गाँव|गांँव|கிராமம்|গ্রাম|గ్రామం|ಗ್ರಾಮ|ಹಳ್ಳಿ|ഗ്രാമം|ગામ|ਪਿੰਡ|ଗାଁ|গাঁও|گاؤں)\\b`,
      'i'
    )
  );
  const villageBefore = text.match(
    new RegExp(
      `(?:\\b(?:village|gramam|en\\s+ooru|nanna\\s+ooru|ooru|gaon|gram|halli|gaam|pind)\\b|गाँव|गांँव|ग्राम|கிராமம்|ஊர்|গ্রাম|గ్రామం|ಗ್ರಾಮ|ಹಳ್ಳಿ|ഗ്രാമം|ગામ|ਪਿੰਡ|ଗାଁ|গাঁও|گاؤں)\\s*(?:[:=-]|\\bis\\b)?\\s*(${wordSeqBefore})`,
      'i'
    )
  );
  const rawVillage = villageAfter?.[1] || villageBefore?.[1];
  if (rawVillage) {
    const cleaned = cleanLocationToken(rawVillage);
    if (cleaned && !/^(is|name|my|from|in|at|of)$/i.test(cleaned)) {
      locFields.push({ label: 'Village', value: cleaned });
    }
  }

  // 3. Sub-district: Taluk / Taluka / Block / Tehsil / Mandal / Vattam
  const subDistSpecs: Array<{ label: string; kwPattern: string }> = [
    { label: 'Taluk', kwPattern: 'taluk|taluka|taaluku|taluko|vattam|வட்டம்|தாலுகா|தாலுக்கா|तालुका|ತಾಲೂಕು|താലൂക്ക്|તાલુકો' },
    { label: 'Tehsil', kwPattern: 'tehsil|तहसील|ਤਹਿਸੀਲ|تحصیل' },
    { label: 'Mandal', kwPattern: 'mandal|mandalam|మండలం|मंडल' },
    { label: 'Block', kwPattern: 'block|ब्लॉक|प्रखंड|ব্লক|ବ୍ଲକ|ব্লক|بلاک' },
  ];

  for (const spec of subDistSpecs) {
    const afterRe = new RegExp(
      `(?:^|[,.;\\n]\\s*|\\b(?:from|in|at|of)\\s+)(${wordSeq})\\s+(?:${spec.kwPattern})(?=$|[,.;\\s\\n])`,
      'i'
    );
    const beforeRe = new RegExp(
      `(?:${spec.kwPattern})\\s*(?:[:=-]|\\bis\\b)?\\s*(${wordSeqBefore})`,
      'i'
    );
    const mAfter = text.match(afterRe);
    const mBefore = text.match(beforeRe);
    const rawSub = mAfter?.[1] || mBefore?.[1];
    if (rawSub) {
      const cleaned = cleanLocationToken(rawSub);
      if (cleaned && !/^(is|of|in|at|from)$/i.test(cleaned)) {
        locFields.push({ label: spec.label, value: cleaned });
        break;
      }
    }
  }

  // 4. District (supports both "District Virudhunagar" and "Virudhunagar district")
  const distAfter = text.match(
    new RegExp(
      `(?:^|[,.;\\n]\\s*|\\b(?:from|in|at|of)\\s+)(${wordSeq})\\s+(?:district|dist\\.?|jila|zila|jilha|jille|jillo|mavattam|மாவட்டம்|जिला|ज़िला|जिल्हा|জেলা|జిల్లా|ಜಿಲ್ಲೆ|ജില്ല|જિલ્લો|ਜ਼ਿਲ੍ਹਾ|ଜିଲ୍ଲା|জিলা|ضلع)(?=$|[,.;\\s\\n])`,
      'i'
    )
  );
  const distBefore = text.match(
    new RegExp(
      `(?:\\b(?:district|dist\\.?|jila|zila|jilha|jille|jillo|mavattam)\\b|மாவட்டம்|जिला|ज़िला|जिल्हा|জেলা|జిల్లా|ಜಿಲ್ಲೆ|ജില്ല|જિલ્લો|ਜ਼ਿਲ੍ਹਾ|ଜିଲ୍ଲା|জিলা|ضلع)\\s*(?:[:=-]|\\bis\\b)?\\s*(${wordSeqBefore})`,
      'i'
    )
  );
  const rawDist = distAfter?.[1] || distBefore?.[1];
  if (rawDist) {
    const cleaned = cleanLocationToken(rawDist);
    if (cleaned && !/^(is|of|in|at|from)$/i.test(cleaned)) {
      locFields.push({ label: 'District', value: cleaned });
    }
  }

  // 5. State (known Indian states/UTs OR explicit "State <Name>" / "<Name> state")
  let matchedState: string | null = null;
  for (const entry of INDIAN_STATES_AND_UTS) {
    if (entry.pattern.test(text)) {
      matchedState = entry.canonical;
      break;
    }
  }
  if (!matchedState) {
    const stateExplicit = text.match(
      new RegExp(
        `(?:\\bstate\\b|राज्य|மாநிலம்)\\s*(?:[:=-]|\\bis\\b)?\\s*(${wordSeqBefore})`,
        'i'
      )
    );
    if (stateExplicit?.[1]) {
      const cleaned = cleanLocationToken(stateExplicit[1]);
      if (cleaned) matchedState = cleaned;
    }
  }
  if (matchedState) {
    locFields.push({ label: 'State', value: matchedState });
  }

  // 6. Pin code
  const pinMatch = text.match(/(?:pin\s*(?:code)?|pincode|पिन\s*कोड)\s*[:=-]?\s*(\d{6})\b/i);
  if (pinMatch?.[1]) {
    locFields.push({ label: 'Pin Code', value: pinMatch[1] });
  }

  // 7. Comma-separated multi-part location answer when Location was just asked
  const hasAnyCoreLoc = locFields.some((f) =>
    /^(Village|Ward|Taluk|Block|Tehsil|Mandal|District)$/i.test(f.label)
  );
  if (currentlyAskedField?.key === 'location') {
    const rawParts = text
      .split(/[,/]+/)
      .map((p) => cleanLocationToken(p))
      .filter((p) => p.length > 0 && p.toLowerCase() !== (matchedState || '').toLowerCase());

    if (!hasAnyCoreLoc) {
      if (rawParts.length >= 3) {
        locFields.unshift(
          { label: 'Village', value: rawParts[0] },
          { label: 'Taluk / Block', value: rawParts[1] },
          { label: 'District', value: rawParts[2] }
        );
      } else if (rawParts.length === 2) {
        locFields.unshift(
          { label: 'Village', value: rawParts[0] },
          { label: 'District', value: rawParts[1] }
        );
      } else if (rawParts.length === 1 && !matchedState) {
        locFields.push({ label: 'Location', value: rawParts[0] });
      }
    } else if (rawParts.length >= 2) {
      // Fill any unlabeled Village / District parts in mixed replies like "Kovilpatti, Sattur taluk, Virudhunagar, Tamil Nadu"
      const extractedVals = new Set(locFields.map((f) => f.value.toLowerCase()));
      const unlabeledParts = rawParts.filter(
        (p) =>
          !/\b(village|ward|taluk|taluka|block|tehsil|mandal|district|dist|state|pin)\b/i.test(p) &&
          !extractedVals.has(p.toLowerCase())
      );
      if (
        unlabeledParts.length > 0 &&
        !locFields.some((f) => f.label === 'Village' || f.label === 'Ward')
      ) {
        locFields.unshift({ label: 'Village', value: unlabeledParts.shift()! });
      }
      if (
        unlabeledParts.length > 0 &&
        !locFields.some((f) => f.label === 'District')
      ) {
        locFields.push({ label: 'District', value: unlabeledParts[unlabeledParts.length - 1] });
      }
    }
  } else if (!hasAnyCoreLoc) {
    const fromMatch = text.match(/\bfrom\s+([A-Z][a-z]+(?:,\s*[A-Z][a-z]+)?)/);
    if (fromMatch?.[1]) {
      let locVal = fromMatch[1].trim();
      if (matchedState) {
        locVal = locVal
          .replace(new RegExp(`,\\s*${escapeRegExp(matchedState)}$`, 'i'), '')
          .trim();
      }
      if (locVal && locVal.toLowerCase() !== (matchedState || '').toLowerCase()) {
        locFields.push({ label: 'Location', value: locVal });
      }
    }
  }

  return locFields;
}

function looksLikeShortStandaloneName(text: string): boolean {
  const cleaned = text.trim();
  if (!cleaned || cleaned.length > 50) return false;
  if (/[?!]|\d/.test(cleaned)) return false;
  const words = cleaned.split(/\s+/);
  if (words.length === 0 || words.length > 4) return false;
  if (
    /\b(pension|ration|card|rice|water|road|bank|police|hospital|village|taluk|block|district|state|stopped|removed|received|kidaikala|varala|pannitanga|nahi|mila|band)\b/i.test(
      cleaned
    )
  ) {
    return false;
  }
  return true;
}

/**
 * Extracts structured details directly from a citizen's utterance when Gemini is unavailable
 * (or to supplement AI fields so names and multi-part locations are never lost).
 */
export function extractOfflineFieldsFromUtterance(
  utterance: string,
  docType: DocType,
  existingFields: CaseField[],
  currentlyAskedField?: RequiredFieldSpec
): CaseField[] {
  const text = utterance.trim();
  if (!text) return [];

  const corrections = extractSelfCorrections(text);
  if (corrections.length > 0) {
    // Self-correction updates existing fields in place via applySelfCorrectionsToFields;
    // only create a new field if no existing field matched and a specific field was just asked.
    const { oldValue, newValue } = corrections[0];
    const oldRe = new RegExp(escapeRegExp(oldValue), 'i');
    const matchedExisting = existingFields.some((f) => oldRe.test(f.value));
    if (!matchedExisting && currentlyAskedField) {
      return [{ label: currentlyAskedField.label, value: newValue }];
    }
    return [];
  }

  const extracted: CaseField[] = [];

  // 1. Name extraction (multilingual + romanized)
  const extractedName = extractNameFromUtterance(text);
  if (extractedName) {
    extracted.push({ label: 'Name', value: extractedName });
  }

  // 2. Multi-part Location extraction (Village, Ward, Taluk/Block/Tehsil/Mandal, District, State, Pin Code)
  const locFields = extractLocationFieldsFromUtterance(text, currentlyAskedField);
  extracted.push(...locFields);

  // 3. Pension / Scheme / Ration / Land / Job Card IDs
  const idMatch = text.match(
    /\b([A-Z]{2,5}[-/][A-Z0-9]{2,6}[-/][A-Z0-9]{2,8}|[A-Z]{2,5}[-/]\d{4,12}|[A-Z]{2,4}\d{4,10}|\d{5,14})\b/
  );
  if (idMatch?.[1]) {
    if (docType === 'pension_complaint') {
      extracted.push({ label: 'Pension ID', value: idMatch[1] });
    } else if (docType === 'ration_card_request') {
      extracted.push({ label: 'Ration Card / Application Ref', value: idMatch[1] });
    } else if (docType === 'wage_complaint') {
      extracted.push({ label: 'Job Card / Work Reference', value: idMatch[1] });
    } else if (docType === 'scholarship_appeal') {
      extracted.push({ label: 'Scholarship Application ID', value: idMatch[1] });
    } else if (docType === 'land_record_correction') {
      extracted.push({ label: 'Khata / Khasra / Plot No.', value: idMatch[1] });
    }
  }

  // Land Khata / Khasra / Survey / Patta numbers (can be shorter numbers like "45/2" or "102")
  if (docType === 'land_record_correction') {
    const landRefMatch = text.match(
      /\b(?:khata|khasra|survey|plot|patta|gat)\s*(?:no\.?|number|num)?\s*[:#=-]?\s*([A-Za-z0-9/-]{1,18})/i
    );
    if (landRefMatch?.[1] && !extracted.some((f) => /khata|khasra|survey|patta/i.test(f.label))) {
      extracted.push({ label: 'Khata / Khasra / Plot No.', value: landRefMatch[1].trim() });
    }
  }

  // 4. Month / Year extraction (for Last Paid / Incident Date)
  const monthMatch = text.match(
    /\b((?:january|february|march|april|may|june|july|august|september|october|november|december|जनवरी|फरवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितंबर|अक्टूबर|नवंबर|दिसंबर)(?:\s+\d{4})?)\b/i
  );
  if (monthMatch?.[1]) {
    if (docType === 'pension_complaint') {
      extracted.push({ label: 'Last Paid Month', value: monthMatch[1].trim() });
    } else if (docType === 'police_complaint') {
      extracted.push({ label: 'Incident Date', value: monthMatch[1].trim() });
    }
  }

  // 5. Direct answer to the currently asked missing field (never store raw words for issue/location blobs!)
  if (currentlyAskedField) {
    const alreadyExtractedThis = extracted.some((f) =>
      currentlyAskedField.labelPattern.test(f.label)
    );
    if (!alreadyExtractedThis) {
      if (currentlyAskedField.key === 'name') {
        if (looksLikeShortStandaloneName(text)) {
          extracted.push({ label: currentlyAskedField.label, value: text });
        }
      } else if (
        currentlyAskedField.key === 'issue' ||
        currentlyAskedField.key === 'information_sought'
      ) {
        const formalIssue = synthesizeFormalIssueSummary(docType, text, [
          ...existingFields,
          ...extracted,
        ]);
        if (formalIssue) {
          extracted.push({
            label: currentlyAskedField.label,
            value: formalIssue,
          });
        }
      } else if (currentlyAskedField.key !== 'location' && text.length <= 120) {
        extracted.push({
          label: currentlyAskedField.label,
          value: text,
        });
      }
    }
  }

  // 6. Synthesize a formal English issue summary when possible (NEVER store raw user words!)
  const hasExistingIssue = existingFields.some((f) =>
    /issue|problem|information|details/i.test(f.label)
  );
  const extractedIssue = extracted.some((f) =>
    /issue|problem|information|details/i.test(f.label)
  );
  if (!hasExistingIssue && !extractedIssue) {
    const formalIssue = synthesizeFormalIssueSummary(docType, text, [
      ...existingFields,
      ...extracted,
    ]);
    if (formalIssue) {
      extracted.push({
        label: docType === 'rti_application' ? 'Information Requested' : 'Problem Details',
        value: formalIssue,
      });
    }
  }

  return extracted;
}

export function resolveRoutedAuthority(
  docType: DocType,
  fields: CaseField[],
  aiAuthority?: string
): { authority: string; officeReason: string } {
  const rule = OFFICE_ROUTING_TABLE[docType] || OFFICE_ROUTING_TABLE.public_grievance;

  // Preserve department qualifier for RTI if available
  const department = fields.find((f) =>
    /^(department|office|ministry|विभाग)/i.test(f.label.trim())
  )?.value;
  const district = fields.find((f) =>
    /^(district|जिला|ज़िला|जिल्हा|மாவட்டம்|জেলা|జిల్లా)$/i.test(f.label.trim())
  )?.value;
  const subDistrict = fields.find((f) =>
    /^(taluk|taluka|block|tehsil|mandal|ब्लॉक|तहसील|तालुका|வட்டம்|தாலுகா|మండలం)$/i.test(
      f.label.trim()
    )
  )?.value;
  const state = fields.find((f) =>
    /^(state|राज्य|மாநிலம்|রাজ্য|రాష్ట్రం)$/i.test(f.label.trim())
  )?.value;
  const location = fields.find((f) =>
    /^(location|city|town|place)$/i.test(f.label.trim())
  )?.value;

  const suffixParts: string[] = [];
  if (docType === 'rti_application' && department && isFilledFieldValue(department)) {
    suffixParts.push(department.trim());
  }
  if (
    (docType === 'land_record_correction' || docType === 'wage_complaint') &&
    subDistrict &&
    isFilledFieldValue(subDistrict)
  ) {
    suffixParts.push(subDistrict.trim());
  }
  if (district && isFilledFieldValue(district)) {
    suffixParts.push(district.trim());
  } else if (location && isFilledFieldValue(location) && suffixParts.length === 0) {
    suffixParts.push(location.trim());
  } else if (state && isFilledFieldValue(state) && suffixParts.length === 0) {
    suffixParts.push(state.trim());
  }

  // If no structured location field yet, extract trailing location suffix from AI authority (e.g. ", Gopalganj")
  if (suffixParts.length === 0 && aiAuthority && aiAuthority.includes(',')) {
    const aiParts = aiAuthority
      .split(',')
      .slice(1)
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !/^\[.*\]$/.test(s));
    if (aiParts.length > 0) {
      suffixParts.push(aiParts.join(', '));
    }
  }

  const authority =
    suffixParts.length > 0
      ? `${rule.officeTitle}, ${suffixParts.join(', ')}`
      : rule.officeTitle;

  return {
    authority,
    officeReason: rule.officeReason,
  };
}

export function getMissingRequiredFields(
  docType: DocType,
  fields: CaseField[]
): RequiredFieldSpec[] {
  const rule = OFFICE_ROUTING_TABLE[docType] || OFFICE_ROUTING_TABLE.public_grievance;
  return rule.requiredFields.filter(
    (req) =>
      !fields.some(
        (f) => req.labelPattern.test(f.label.trim()) && isFilledFieldValue(f.value)
      )
  );
}

export function getValidationBreakdown(caseState: CaseState | null): {
  requiredTotal: number;
  requiredFilled: string[];
  requiredMissing: string[];
  officeReason: string;
} {
  if (!caseState) {
    return {
      requiredTotal: 0,
      requiredFilled: [],
      requiredMissing: [],
      officeReason: 'Waiting to detect petition type from your voice or message.',
    };
  }
  const rule =
    OFFICE_ROUTING_TABLE[caseState.doc_type] ||
    OFFICE_ROUTING_TABLE.public_grievance;
  const requiredFilled: string[] = [];
  const requiredMissing: string[] = [];

  for (const req of rule.requiredFields) {
    const matched = caseState.fields.some(
      (f) => req.labelPattern.test(f.label.trim()) && isFilledFieldValue(f.value)
    );
    if (matched) {
      requiredFilled.push(req.label);
    } else {
      requiredMissing.push(req.label);
    }
  }

  return {
    requiredTotal: rule.requiredFields.length,
    requiredFilled,
    requiredMissing,
    officeReason: caseState.officeReason || rule.officeReason,
  };
}

export interface NormalizedTurnResult {
  caseState: CaseState;
  replyText: string;
  replyLanguage: string;
}

function buildLocalizedCorrectionAck(
  lang: LanguageCode,
  oldValue: string,
  newValue: string
): string {
  const byLang: Record<LanguageCode, string> = {
    hi: `ठीक है, मैंने "${oldValue}" को बदलकर "${newValue}" कर दिया है।`,
    en: `Got it, I updated "${oldValue}" to "${newValue}".`,
    ta: `சரி, "${oldValue}" என்பதை "${newValue}" என மாற்றியுள்ளேன்.`,
    bn: `ঠিক আছে, আমি "${oldValue}" পরিবর্তন করে "${newValue}" করেছি।`,
    te: `సరే, "${oldValue}" ను "${newValue}" గా మార్చాను.`,
    mr: `ठीक आहे, मी "${oldValue}" बदलून "${newValue}" केले आहे.`,
    kn: `ಸರಿ, ನಾನು "${oldValue}" ಅನ್ನು "${newValue}" ಗೆ ಬದಲಾಯಿಸಿದ್ದೇನೆ.`,
    ml: `ശരി, ഞാൻ "${oldValue}" എന്നത് "${newValue}" ആക്കി മാറ്റിയിട്ടുണ്ട്.`,
    gu: `બરાબર, મેં "${oldValue}" ને બદલીને "${newValue}" કર્યું છે.`,
    pa: `ਠੀਕ ਹੈ, ਮੈਂ "${oldValue}" ਨੂੰ ਬਦਲ ਕੇ "${newValue}" ਕਰ ਦਿੱਤਾ ਹੈ।`,
    or: `ଠିକ୍ ଅଛି, ମୁଁ "${oldValue}" କୁ ବଦଳାଇ "${newValue}" କରିଦେଇଛି।`,
    as: `ঠিক আছে, মই "${oldValue}" সলনি কৰি "${newValue}" কৰিলোঁ।`,
    ur: `ٹھیک ہے، میں نے "${oldValue}" کو بدل کر "${newValue}" کر دیا ہے۔`,
  };
  return byLang[lang] || byLang.en;
}

/**
 * Applies the deterministic Office Routing Table, self-correction field merging,
 * strict required-field validation, and 12-type template fallback to any turn
 * (both AI-assisted turns and fully offline turns).
 */
export function buildValidatedCaseTurn(params: {
  latestUserUtterance: string;
  priorCase: CaseState | null;
  selectedLanguages: LanguageCode[];
  todayDate: string;
  aiResult?: {
    doc_type?: DocType;
    authority?: string;
    fields?: CaseField[];
    letter?: string;
    reply_to_user?: string;
    reply_language?: string;
    summary_spoken?: string;
  } | null;
  forceTemplate?: boolean;
  preserveAuthority?: boolean;
}): NormalizedTurnResult {
  const {
    latestUserUtterance,
    priorCase,
    selectedLanguages,
    todayDate,
    aiResult,
    forceTemplate = false,
    preserveAuthority = false,
  } = params;

  const primaryLang: LanguageCode = selectedLanguages[0] || 'hi';
  const defaultBcp47 = LANGUAGE_OPTIONS_BY_CODE.get(primaryLang)?.bcp47 || 'hi-IN';

  // 1. Determine petition type: use AI understanding if available, otherwise routing table keywords
  const docType: DocType =
    (aiResult?.doc_type && aiResult.doc_type in OFFICE_ROUTING_TABLE
      ? aiResult.doc_type
      : undefined) ||
    priorCase?.doc_type ||
    detectDocTypeFromRoutingTable(latestUserUtterance);

  // 2. Identify if the citizen was answering the single missing field we just asked for
  const priorMissingSpecs = priorCase
    ? getMissingRequiredFields(docType, priorCase.fields)
    : [];
  const currentlyAskedField = priorMissingSpecs[0];

  // 3. Extract structured fields deterministically + merge AI fields (preserving explicit Name & all location sub-fields)
  const offlineExtracted = extractOfflineFieldsFromUtterance(
    latestUserUtterance,
    docType,
    priorCase?.fields || [],
    currentlyAskedField
  );

  let incomingFields: CaseField[];
  if (aiResult && Array.isArray(aiResult.fields) && aiResult.fields.length > 0) {
    // Supplement AI fields with any explicit Name or structured location details AI might have skipped or collapsed
    const aiHasName = aiResult.fields.some(
      (f) => /^(applicant\s*)?(full\s*)?(name|citizen|petitioner|नाम)$/i.test(f.label.trim()) && isFilledFieldValue(f.value)
    );
    const supplements = offlineExtracted.filter((f) => {
      if (f.label === 'Name' && !aiHasName) return true;
      if (/^(Village|Ward|Taluk|Block|Tehsil|Mandal|District|State|Pin Code)$/i.test(f.label)) {
        const key = canonicalFieldKey(f.label, docType);
        return !aiResult.fields!.some(
          (af) => canonicalFieldKey(af.label, docType) === key && isFilledFieldValue(af.value)
        );
      }
      return false;
    });
    incomingFields = [...aiResult.fields, ...supplements];
  } else {
    incomingFields = offlineExtracted;
  }

  const mergedFields = mergeCaseFields(
    priorCase?.fields || [],
    incomingFields,
    docType,
    latestUserUtterance
  );

  // 4. Route "To:" office strictly via OFFICE_ROUTING_TABLE (unless preserving an escalated 30-day follow-up officer)
  const routed = resolveRoutedAuthority(
    docType,
    mergedFields,
    aiResult?.authority
  );
  const authority =
    preserveAuthority && aiResult?.authority?.trim()
      ? aiResult.authority.trim()
      : routed.authority;
  const officeReason =
    preserveAuthority && aiResult?.authority?.trim()
      ? '30-day follow-up escalated to the appellate / supervising authority.'
      : routed.officeReason;

  // 5. Validate every required field before allowing Ready to sign
  const missingSpecs = getMissingRequiredFields(docType, mergedFields);
  const missing = missingSpecs.map((m) => m.label);
  const ready = missing.length === 0;

  // 6. Decide letter source: AI letter if available & not forced to template, else 12-type template
  const corrections = extractSelfCorrections(latestUserUtterance);
  const hasAiLetter =
    !forceTemplate &&
    typeof aiResult?.letter === 'string' &&
    aiResult.letter.trim().length > 20;

  const letterSource: LetterSource = hasAiLetter ? 'ai' : 'template';
  const letter = hasAiLetter
    ? applySelfCorrectionsToLetter(aiResult!.letter!.trim(), corrections)
    : buildTemplateLetter(docType, authority, mergedFields, todayDate);

  // 7. Craft warm spoken reply in the active language
  const aiLangMatchesPrimary =
    bcp47ToLanguageCode(aiResult?.reply_language) === primaryLang;
  const replyLanguage =
    (!forceTemplate &&
      aiLangMatchesPrimary &&
      aiResult?.reply_language &&
      aiResult.reply_language.trim()) ||
    defaultBcp47;

  const nextMissing = missingSpecs[0];
  const nextQuestion =
    nextMissing?.questions[primaryLang] || nextMissing?.questions.en || '';
  const isEmergencyReply = Boolean(
    aiResult?.reply_to_user && /\b112\b/.test(aiResult.reply_to_user)
  );

  const docLabel = DOC_TYPE_LABELS[docType];
  let replyText: string;
  if (isEmergencyReply && aiResult?.reply_to_user) {
    replyText = aiResult.reply_to_user;
  } else if (!ready && nextMissing) {
    if (corrections.length > 0) {
      const { oldValue, newValue } = corrections[0];
      replyText = `${buildLocalizedCorrectionAck(primaryLang, oldValue, newValue)} ${nextQuestion}`;
    } else {
      replyText = nextQuestion;
    }
  } else {
    if (
      aiResult?.reply_to_user &&
      !forceTemplate &&
      aiLangMatchesPrimary &&
      corrections.length === 0
    ) {
      replyText = aiResult.reply_to_user;
    } else if (corrections.length > 0) {
      const { oldValue, newValue } = corrections[0];
      replyText = `${buildLocalizedCorrectionAck(primaryLang, oldValue, newValue)} ${buildLocalizedReadyReply(primaryLang, authority, docLabel)}`;
    } else {
      replyText = buildLocalizedReadyReply(primaryLang, authority, docLabel);
    }
  }

  const localPlainSummary = buildLocalizedPlainSummary(
    {
      doc_type: docType,
      authority,
      fields: mergedFields,
    },
    primaryLang
  );

  const summarySpoken =
    (!forceTemplate && aiLangMatchesPrimary && aiResult?.summary_spoken?.trim()) ||
    localPlainSummary;

  return {
    replyText,
    replyLanguage,
    caseState: {
      doc_type: docType,
      authority,
      fields: mergedFields,
      missing,
      ready,
      letter,
      summary_spoken: summarySpoken,
      reply_language: replyLanguage,
      letterSource,
      officeReason,
    },
  };
}

export function buildLocalizedPlainSummary(
  caseState: Pick<CaseState, 'doc_type' | 'authority' | 'fields'>,
  lang: LanguageCode
): string {
  const docLabel = DOC_TYPE_LABELS[caseState.doc_type] || 'Civic Application';
  const authority = caseState.authority || 'the concerned office';
  const nameVal = caseState.fields.find((f) =>
    /^(applicant\s*)?(full\s*)?(name|citizen|petitioner|नाम|नाव|ಹೆಸರು|പേര്|નામ|ਨਾਂ|ନାମ|নাম|نام)$/i.test(
      f.label.trim()
    )
  )?.value;
  const issueVal = caseState.fields.find((f) =>
    /issue|problem|information|details/i.test(f.label.trim())
  )?.value;

  const byLang: Record<LanguageCode, string> = {
    hi: `${nameVal ? `${nameVal} जी, ` : ''}यह ${docLabel} अर्ज़ी ${authority} के नाम लिखी गई है${issueVal ? `। इसमें ${issueVal} के समाधान का अनुरोध किया गया है` : ''}।`,
    en: `${nameVal ? `For ${nameVal}: ` : ''}This ${docLabel} is addressed to ${authority}${issueVal ? ` regarding ${issueVal}` : ''}.`,
    ta: `${nameVal ? `${nameVal} அவர்களுக்காக: ` : ''}இந்த ${docLabel} மனு ${authority} அவர்களுக்கு எழுதப்பட்டுள்ளது.`,
    bn: `${nameVal ? `${nameVal}-এর জন্য: ` : ''}এই ${docLabel} আবেদনটি ${authority}-এর উদ্দেশ্যে লেখা হয়েছে।`,
    te: `${nameVal ? `${nameVal} గారి కోసం: ` : ''}ఈ ${docLabel} అర్జీ ${authority} గారికి రాయబడింది.`,
    mr: `${nameVal ? `${nameVal} यांच्यासाठी: ` : ''}हा ${docLabel} अर्ज ${authority} यांना लिहिला आहे.`,
    kn: `${nameVal ? `${nameVal} ಅವರಿಗಾಗಿ: ` : ''}ಈ ${docLabel} ಅರ್ಜಿಯನ್ನು ${authority} ಅವರಿಗೆ ಬರೆಯಲಾಗಿದೆ.`,
    ml: `${nameVal ? `${nameVal} എന്നയാൾക്കായി: ` : ''}ഈ ${docLabel} അപേക്ഷ ${authority} എന്നവർക്ക് എഴുതിയിരിക്കുന്നു.`,
    gu: `${nameVal ? `${nameVal} માટે: ` : ''}આ ${docLabel} અરજી ${authority} ને લખવામાં આવી છે.`,
    pa: `${nameVal ? `${nameVal} ਲਈ: ` : ''}ਇਹ ${docLabel} ਅਰਜ਼ੀ ${authority} ਨੂੰ ਲਿਖੀ ਗਈ ਹੈ।`,
    or: `${nameVal ? `${nameVal} ଙ୍କ ପାଇଁ: ` : ''}ଏହି ${docLabel} ଆବେଦନ ${authority} ଙ୍କ ଉଦ୍ଦେଶ୍ୟରେ ଲେଖାଯାଇଛି।`,
    as: `${nameVal ? `${nameVal}-ৰ বাবে: ` : ''}এই ${docLabel} আবেদনখন ${authority}-লৈ লিখা হৈছে।`,
    ur: `${nameVal ? `${nameVal} کے لیے: ` : ''}یہ ${docLabel} درخواست ${authority} کے نام لکھی گئی ہے۔`,
  };
  return byLang[lang] || byLang.en;
}
