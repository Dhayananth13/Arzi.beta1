import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

async function loadTsModule(relPath) {
  const result = esbuild.buildSync({
    entryPoints: [path.join(ROOT_DIR, relPath)],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'neutral',
    target: 'es2022',
  });
  const code = result.outputFiles[0].text;
  const b64 = Buffer.from(code, 'utf8').toString('base64');
  return import(`data:text/javascript;base64,${b64}`);
}

const typesMod = await loadTsModule('src/types.ts');
const caseEngine = await loadTsModule('src/utils/caseEngine.ts');
const templates = await loadTsModule('src/utils/templates.ts');
const routing = await loadTsModule('src/data/officeRouting.ts');
const speech = await loadTsModule('src/utils/speech.ts');
const effortTracker = await loadTsModule('src/utils/effortTracker.ts');
const saralMode = await loadTsModule('src/utils/saralMode.ts');
const submissionGuide = await loadTsModule('src/utils/submissionGuide.ts');
const feedbackLog = await loadTsModule('src/utils/feedbackLog.ts');

const ALL_13_LANGS = [
  'hi',
  'en',
  'ta',
  'bn',
  'te',
  'mr',
  'kn',
  'ml',
  'gu',
  'pa',
  'or',
  'as',
  'ur',
];

test('1. Supports all 13 languages, 6 primary chips, and Gemini-only speech languages', () => {
  assert.equal(typesMod.LANGUAGE_OPTIONS.length, 13);
  const codes = typesMod.LANGUAGE_OPTIONS.map((o) => o.code);
  assert.deepEqual(codes, ALL_13_LANGS);

  const expectedBcp47 = [
    'hi-IN',
    'en-IN',
    'ta-IN',
    'bn-IN',
    'te-IN',
    'mr-IN',
    'kn-IN',
    'ml-IN',
    'gu-IN',
    'pa-IN',
    'or-IN',
    'as-IN',
    'ur-IN',
  ];
  assert.deepEqual(
    typesMod.LANGUAGE_OPTIONS.map((o) => o.bcp47),
    expectedBcp47
  );

  assert.deepEqual(typesMod.PRIMARY_LANGUAGE_CODES, [
    'hi',
    'en',
    'ta',
    'kn',
    'te',
    'bn',
  ]);
  assert.deepEqual(
    Array.from(typesMod.GEMINI_ONLY_SPEECH_LANGUAGES),
    ['or', 'as', 'ur']
  );

  assert.equal(speech.requiresGeminiSpeechInput('or'), true);
  assert.equal(speech.requiresGeminiSpeechInput('as'), true);
  assert.equal(speech.requiresGeminiSpeechInput('ur'), true);
  assert.equal(speech.requiresGeminiSpeechInput('hi'), false);
  assert.equal(speech.requiresGeminiSpeechInput('kn'), false);

  assert.equal(typesMod.isUrduLanguage('ur'), true);
  assert.equal(typesMod.isUrduLanguage('hi'), false);
  assert.equal(typesMod.isRtlText('آداب میرا نام احمد ہے', 'hi'), true);
  assert.equal(typesMod.isRtlText('', 'ur'), true);
  assert.equal(typesMod.isRtlText('To, The Officer', 'ur'), false);
  assert.equal(typesMod.isRtlText('नमस्ते मेरा नाम राम है', 'hi'), false);
});

test('2. Auto-detects all 13 languages from native scripts and romanized text', () => {
  const samples = [
    ['मेरा नाम राम है', 'hi'],
    ['My pension stopped in July', 'en'],
    ['என் பெயர் முருகன்', 'ta'],
    ['En peyar Murugan', 'ta'],
    ['আমার নাম সুভাষ', 'bn'],
    ['Amar naam Subhash', 'bn'],
    ['నా పేరు రవి', 'te'],
    ['Naa peru Ravi', 'te'],
    ['माझे नाव रमेश आहे', 'mr'],
    ['Majhe naav Ramesh aahe', 'mr'],
    ['ನನ್ನ ಹೆಸರು ರವಿ', 'kn'],
    ['Nanna hesaru Ravi', 'kn'],
    ['എന്റെ പേര് സുരേഷ്', 'ml'],
    ['Ente peru Suresh', 'ml'],
    ['મારું નામ પટેલ છે', 'gu'],
    ['Maru naam Patel chhe', 'gu'],
    ['ਮੇਰਾ ਨਾਮ ਹਰਪ੍ਰੀਤ ਹੈ', 'pa'],
    ['Mera pind Ludhiana hai', 'pa'],
    ['ମୋ ନାଁ ରମେଶ', 'or'],
    ['Mo naa Ramesh', 'or'],
    ['মোৰ নাম বিকাশ', 'as'],
    ['Mor naam Bikash', 'as'],
    ['میرا نام احمد ہے', 'ur'],
    ['Mera naam Ahmed janab shukriya', 'ur'],
  ];

  for (const [text, expected] of samples) {
    assert.equal(
      caseEngine.detectLanguageFromText(text),
      expected,
      `Expected "${text}" to detect as ${expected}`
    );
  }
});

test('3. Offline keyword detection, template fallback, and localized replies work across new languages', () => {
  const cases = [
    {
      lang: 'kn',
      text: 'Nanna hesaru Ravi, nanna pension nilisidare, Mandya district',
      expectedDoc: 'pension_complaint',
      expectedBcp47: 'kn-IN',
    },
    {
      lang: 'ml',
      text: 'Ente peru Suresh, ration card issue in Thrissur',
      expectedDoc: 'ration_card_request',
      expectedBcp47: 'ml-IN',
    },
    {
      lang: 'gu',
      text: 'Maru naam Patel, bijli cut in Anand district',
      expectedDoc: 'public_grievance',
      expectedBcp47: 'gu-IN',
    },
    {
      lang: 'pa',
      text: 'Mera pind Ludhiana, paani di problem hai',
      expectedDoc: 'public_grievance',
      expectedBcp47: 'pa-IN',
    },
    {
      lang: 'or',
      text: 'ମୋ ନାଁ ରମେଶ, ପେନସନ ବନ୍ଦ ଅଛି',
      expectedDoc: 'pension_complaint',
      expectedBcp47: 'or-IN',
    },
    {
      lang: 'as',
      text: 'মোৰ নাম বিকাশ, ৰেচন কাৰ্ড সমস্যা',
      expectedDoc: 'ration_card_request',
      expectedBcp47: 'as-IN',
    },
    {
      lang: 'ur',
      text: 'میرا نام احمد ہے، پنشن بند ہو گئی ہے',
      expectedDoc: 'pension_complaint',
      expectedBcp47: 'ur-IN',
    },
  ];

  for (const item of cases) {
    const turn = caseEngine.buildValidatedCaseTurn({
      latestUserUtterance: item.text,
      priorCase: null,
      selectedLanguages: [item.lang],
      todayDate: '12 December 2026',
      forceTemplate: true,
    });
    assert.equal(turn.caseState.doc_type, item.expectedDoc, `doc_type mismatch for ${item.lang}`);
    assert.equal(turn.replyLanguage, item.expectedBcp47, `replyLanguage mismatch for ${item.lang}`);
    assert.ok(turn.replyText.trim().length > 0, `Empty replyText for ${item.lang}`);
    assert.ok(
      turn.caseState.letter.startsWith('To,'),
      `Offline letter must be formal English starting with To, for ${item.lang}`
    );
    assert.ok(
      !turn.caseState.letter.includes('nilisidare') &&
        !turn.caseState.letter.includes('ପେନସନ') &&
        !turn.caseState.letter.includes('ৰেচন') &&
        !turn.caseState.letter.includes('پنشن'),
      `Offline letter must not paste raw user words for ${item.lang}`
    );
  }
});

test('4. Every utility has non-empty 13-language support (routing, summaries, effort, saral, submission, feedback)', () => {
  for (const lang of ALL_13_LANGS) {
    // Retry messages
    const voiceRetry = templates.getRetrySpokenMessage([lang], 'voice');
    const textRetry = templates.getRetrySpokenMessage([lang], 'text');
    assert.ok(voiceRetry.text.length > 0, `Missing voice retry for ${lang}`);
    assert.ok(textRetry.text.length > 0, `Missing text retry for ${lang}`);

    // All 12 petition types have localized questions
    for (const rule of Object.values(routing.OFFICE_ROUTING_TABLE)) {
      for (const field of rule.requiredFields) {
        assert.ok(
          field.questions[lang] && field.questions[lang].length > 0,
          `Missing routing question for ${rule.docType}.${field.key} in ${lang}`
        );
      }
    }

    // Localized plain summary
    const summary = caseEngine.buildLocalizedPlainSummary(
      {
        doc_type: 'pension_complaint',
        authority: 'District Social Welfare Officer, Gopalganj',
        fields: [{ label: 'Name', value: 'Ravi' }],
      },
      lang
    );
    assert.ok(typeof summary === 'string' && summary.length > 0, `Missing plain summary for ${lang}`);

    // Effort tracker speech
    const snapshot = effortTracker.buildEffortSnapshot({
      durationMs: 95000,
      taps: 2,
      voiceTurns: 3,
      usedTyping: false,
    });
    const effortSpoken = effortTracker.buildEffortSavedSpokenSentence(
      lang,
      snapshot
    );
    assert.ok(effortSpoken.length > 0, `Missing effort speech for ${lang}`);

    // Saral mode phrases & summary
    const saralConfirm = saralMode.buildSaralConfirmationPrompt({
      fieldKey: 'name',
      label: 'Name',
      value: 'Ravi',
      lang,
    });
    assert.ok(saralConfirm.includes('Ravi'), `Missing Saral confirm for ${lang}`);
    const saralWa = saralMode.buildSaralWhatsAppQuestion(lang);
    assert.ok(saralWa.length > 0, `Missing Saral WhatsApp prompt for ${lang}`);

    // Submission guide checklist & speech
    for (const item of submissionGuide.SUBMISSION_CHECKLIST_ITEMS) {
      assert.ok(
        item.localizedLabel[lang] && item.localizedLabel[lang].length > 0,
        `Missing checklist label ${item.key} for ${lang}`
      );
    }
    const guidance = submissionGuide.buildSubmissionGuidance({
      doc_type: 'pension_complaint',
      authority: 'District Social Welfare Officer',
      fields: [{ label: 'Name', value: 'Ravi' }],
      missing: [],
      ready: true,
      letter: 'To, Officer',
      summary_spoken: '',
      reply_language: `${lang}-IN`,
    });
    const subScript = submissionGuide.buildSubmissionSpokenScript(
      guidance,
      lang,
      submissionGuide.INITIAL_SUBMISSION_CHECKLIST
    );
    assert.ok(subScript.length > 0, `Missing submission speech for ${lang}`);

    // Feedback prompts
    assert.ok(feedbackLog.buildFeedbackPrompt(lang).length > 0, `Missing feedback prompt for ${lang}`);
    assert.ok(feedbackLog.buildFeedbackThankYou(lang).length > 0, `Missing feedback thanks for ${lang}`);
  }
});
