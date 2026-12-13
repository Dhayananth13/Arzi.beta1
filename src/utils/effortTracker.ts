import { LanguageCode } from '../types';

export interface EffortSnapshot {
  durationMs: number;
  taps: number;
  voiceTurns: number;
  usedTyping: boolean;
  headline: string;
}

export const TYPICAL_WAY_COMPARISON =
  'Typical way: visit an office or agent, ~1 day, ₹100–500.';

export function formatDurationMmSs(ms: number): string {
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = String(totalSeconds % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export function formatEffortHeadline(
  durationMs: number,
  taps: number,
  voiceTurns: number
): string {
  const mSs = formatDurationMmSs(durationMs);
  const tapLabel = taps === 1 ? 'tap' : 'taps';
  const voiceLabel = voiceTurns === 1 ? 'voice turn' : 'voice turns';
  return `Done in ${mSs} · ${taps} ${tapLabel} · ${voiceTurns} ${voiceLabel} · ₹0`;
}

export function buildEffortSnapshot(params: {
  durationMs: number;
  taps: number;
  voiceTurns: number;
  usedTyping: boolean;
}): EffortSnapshot {
  return {
    ...params,
    headline: formatEffortHeadline(
      params.durationMs,
      params.taps,
      params.voiceTurns
    ),
  };
}

function formatSpokenDuration(lang: LanguageCode, ms: number): string {
  const totalSeconds = Math.max(1, Math.round(ms / 1000));
  const mins = Math.round(totalSeconds / 60);

  if (totalSeconds < 45) {
    const underMin: Record<LanguageCode, string> = {
      en: `${totalSeconds} ${totalSeconds === 1 ? 'second' : 'seconds'}`,
      hi: `${totalSeconds} सेकंड`,
      ta: `${totalSeconds} வினாடிகள்`,
      bn: `${totalSeconds} সেকেন্ড`,
      te: `${totalSeconds} సెకన్లు`,
      mr: `${totalSeconds} सेकंद`,
      kn: `${totalSeconds} ಸೆಕೆಂಡುಗಳು`,
      ml: `${totalSeconds} സെക്കൻഡ്`,
      gu: `${totalSeconds} સેકન્ડ`,
      pa: `${totalSeconds} ਸਕਿੰਟ`,
      or: `${totalSeconds} ସେକେଣ୍ଡ`,
      as: `${totalSeconds} ছেকেণ্ড`,
      ur: `${totalSeconds} سیکنڈ`,
    };
    return underMin[lang] || underMin.en;
  }

  const m = Math.max(1, mins);
  const byMin: Record<LanguageCode, string> = {
    en: `${m} ${m === 1 ? 'minute' : 'minutes'}`,
    hi: `${m} मिनट`,
    ta: `${m} நிமிடம்`,
    bn: `${m} মিনিট`,
    te: `${m} నిమిషం`,
    mr: `${m} मिनिटे`,
    kn: `${m} ನಿಮಿಷ`,
    ml: `${m} മിനിറ്റ്`,
    gu: `${m} મિનિટ`,
    pa: `${m} ਮਿੰਟ`,
    or: `${m} ମିନିଟ୍`,
    as: `${m} মিনিট`,
    ur: `${m} منٹ`,
  };
  return byMin[lang] || byMin.en;
}

export function buildEffortSavedSpokenSentence(
  lang: LanguageCode,
  snapshot: EffortSnapshot
): string {
  const timeText = formatSpokenDuration(lang, snapshot.durationMs);
  const noTyping = snapshot.voiceTurns > 0 && !snapshot.usedTyping;

  const withVoiceOnly: Record<LanguageCode, string> = {
    en: `Your letter is ready. It took ${timeText} and you didn't have to type anything.`,
    hi: `आपकी अर्ज़ी तैयार है। इसमें ${timeText} लगा और आपको कुछ भी टाइप नहीं करना पड़ा।`,
    ta: `உங்கள் மனு தயாராகிவிட்டது. இதற்கு ${timeText} ஆனது, நீங்கள் எதுவும் தட்டச்சு செய்ய வேண்டியதில்லை.`,
    bn: `আপনার আবেদনটি প্রস্তুত। এতে ${timeText} লেগেছে এবং আপনাকে কিছুই টাইপ করতে হয়নি।`,
    te: `మీ అర్జీ సిద్ధంగా ఉంది. దీనికి ${timeText} పట్టింది మరియు మీరు ఏమీ టైప్ చేయాల్సిన అవసరం లేదు.`,
    mr: `तुमचा अर्ज तयार आहे. यासाठी ${timeText} लागले आणि तुम्हाला काहीही टाइप करावे लागले नाही.`,
    kn: `ನಿಮ್ಮ ಅರ್ಜಿ ಸಿದ್ಧವಾಗಿದೆ. ಇದಕ್ಕೆ ${timeText} ಬೇಕಾಯಿತು ಮತ್ತು ನೀವು ಏನನ್ನೂ ಟೈಪ್ ಮಾಡಬೇಕಾಗಿರಲಿಲ್ಲ.`,
    ml: `നിങ്ങളുടെ അപേക്ഷ തയ്യാറാണ്. ഇതിന് ${timeText} എടുത്തു, നിങ്ങൾ ഒന്നും ടൈപ്പ് ചെയ്യേണ്ടി വന്നില്ല.`,
    gu: `તમારી અરજી તૈયાર છે. તેમાં ${timeText} લાગ્યા અને તમારે કંઈ પણ ટાઈપ કરવું પડ્યું નહીં.`,
    pa: `ਤੁਹਾਡੀ ਅਰਜ਼ੀ ਤਿਆਰ ਹੈ। ਇਸ ਵਿੱਚ ${timeText} ਲੱਗੇ ਅਤੇ ਤੁਹਾਨੂੰ ਕੁਝ ਵੀ ਟਾਈਪ ਨਹੀਂ ਕਰਨਾ ਪਿਆ।`,
    or: `ଆପଣଙ୍କର ଆବେଦନ ପ୍ରସ୍ତୁତ ଅଛି। ଏଥିରେ ${timeText} ଲାଗିଲା ଏବଂ ଆପଣଙ୍କୁ କିଛି ଟାଇପ୍ କରିବାକୁ ପଡ଼ିଲା ନାହିଁ।`,
    as: `আপোনাৰ আবেদনপত্ৰ সাজু হৈছে। ইয়াত ${timeText} লাগিল আৰু আপুনি একো টাইপ কৰিব লগা নহ’ল।`,
    ur: `آپ کا خط تیار ہے۔ اس میں ${timeText} لگے اور آپ کو کچھ بھی ٹائپ نہیں کرنا پڑا۔`,
  };

  const general: Record<LanguageCode, string> = {
    en: `Your letter is ready. It took ${timeText}.`,
    hi: `आपकी अर्ज़ी तैयार है। इसमें ${timeText} लगा।`,
    ta: `உங்கள் மனு தயாராகிவிட்டது. இதற்கு ${timeText} ஆனது.`,
    bn: `আপনার আবেদনটি প্রস্তুত। এতে ${timeText} লেগেছে।`,
    te: `మీ అర్జీ సిద్ధంగా ఉంది. దీనికి ${timeText} పట్టింది.`,
    mr: `तुमचा अर्ज तयार आहे. यासाठी ${timeText} लागले.`,
    kn: `ನಿಮ್ಮ ಅರ್ಜಿ ಸಿದ್ಧವಾಗಿದೆ. ಇದಕ್ಕೆ ${timeText} ಬೇಕಾಯಿತು.`,
    ml: `നിങ്ങളുടെ അപേക്ഷ തയ്യാറാണ്. ഇതിന് ${timeText} എടുത്തു.`,
    gu: `તમારી અરજી તૈયાર છે. તેમાં ${timeText} લાગ્યા.`,
    pa: `ਤੁਹਾਡੀ ਅਰਜ਼ੀ ਤਿਆਰ ਹੈ। ਇਸ ਵਿੱਚ ${timeText} ਲੱਗੇ।`,
    or: `ଆପଣଙ୍କର ଆବେଦନ ପ୍ରସ୍ତୁତ ଅଛି। ଏଥିରେ ${timeText} ଲାଗିଲା।`,
    as: `আপোনাৰ আবেদনপত্ৰ সাজু হৈছে। ইয়াত ${timeText} লাগিল।`,
    ur: `آپ کا خط تیار ہے۔ اس میں ${timeText} لگے۔`,
  };

  const table = noTyping ? withVoiceOnly : general;
  return table[lang] || table.en;
}
