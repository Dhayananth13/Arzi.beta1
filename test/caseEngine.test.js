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

const caseEngine = await loadTsModule('src/utils/caseEngine.ts');
const templates = await loadTsModule('src/utils/templates.ts');

test('1. Offline template never pastes raw user words and summarizes formally or uses [Describe the issue]', () => {
  const rawTanglish =
    'En peyar Murugan, en wife name ration card la irunthu remove pannitanga, 3 months ah rice kidaikala';
  const turn = caseEngine.buildValidatedCaseTurn({
    latestUserUtterance: rawTanglish,
    priorCase: null,
    selectedLanguages: ['ta'],
    todayDate: '12 December 2026',
    forceTemplate: true,
  });

  assert.equal(turn.caseState.doc_type, 'ration_card_request');
  assert.ok(
    !turn.caseState.letter.includes('pannitanga') &&
      !turn.caseState.letter.includes('kidaikala') &&
      !turn.caseState.letter.includes('irunthu'),
    'Template letter must never paste raw user words'
  );
  assert.ok(
    turn.caseState.letter.includes(
      "Details of issue: My wife's name was removed from our ration card and we have not received rice for the past 3 months."
    ),
    `Expected formal English summary in letter, got:\n${turn.caseState.letter}`
  );

  // Un-summarizable utterance falls back to [Describe the issue]
  const vagueTurn = caseEngine.buildValidatedCaseTurn({
    latestUserUtterance: 'ration card problem please help',
    priorCase: null,
    selectedLanguages: ['en'],
    todayDate: '12 December 2026',
    forceTemplate: true,
  });
  assert.ok(
    !vagueTurn.caseState.letter.includes('ration card problem please help'),
    'Template letter must never paste vague raw utterance'
  );
  assert.ok(
    vagueTurn.caseState.letter.includes('Details of issue: [Describe the issue]'),
    `Expected [Describe the issue] placeholder, got:\n${vagueTurn.caseState.letter}`
  );
});

test('2. Preserves every location detail (village, taluk/block, district, state) in case file and letter', () => {
  const turn1 = caseEngine.buildValidatedCaseTurn({
    latestUserUtterance:
      'En peyar Murugan, Kovilpatti village, Sattur taluk, Virudhunagar district, Tamil Nadu. En wife name ration card la irunthu remove pannitanga, 3 months ah rice kidaikala',
    priorCase: null,
    selectedLanguages: ['ta'],
    todayDate: '12 December 2026',
    forceTemplate: true,
  });

  const fieldsByLabel = new Map(
    turn1.caseState.fields.map((f) => [f.label, f.value])
  );
  assert.equal(fieldsByLabel.get('Village'), 'Kovilpatti');
  assert.equal(fieldsByLabel.get('Taluk'), 'Sattur');
  assert.equal(fieldsByLabel.get('District'), 'Virudhunagar');
  assert.equal(fieldsByLabel.get('State'), 'Tamil Nadu');

  assert.ok(turn1.caseState.letter.includes('Kovilpatti'), 'Letter missing village');
  assert.ok(turn1.caseState.letter.includes('Sattur'), 'Letter missing taluk');
  assert.ok(turn1.caseState.letter.includes('Virudhunagar'), 'Letter missing district');
  assert.ok(turn1.caseState.letter.includes('Tamil Nadu'), 'Letter missing state');
});

test('3. Detects Tamil, Hindi, Marathi, Telugu, Bengali including romanized text', () => {
  assert.equal(caseEngine.detectLanguageFromText('En peyar Murugan'), 'ta');
  assert.equal(
    caseEngine.detectLanguageFromText(
      'En wife name ration card la irunthu remove pannitanga, 3 months ah rice kidaikala'
    ),
    'ta'
  );
  assert.equal(caseEngine.detectLanguageFromText('என் பெயர் முருகன்'), 'ta');
  assert.equal(caseEngine.detectLanguageFromText('Mera naam Ram hai'), 'hi');
  assert.equal(caseEngine.detectLanguageFromText('मेरा नाम राम है'), 'hi');
  assert.equal(caseEngine.detectLanguageFromText('Majhe naav Ramesh aahe'), 'mr');
  assert.equal(caseEngine.detectLanguageFromText('Naa peru Venkata Rao'), 'te');
  assert.equal(caseEngine.detectLanguageFromText('Amar naam Subhash Das'), 'bn');
  assert.equal(
    caseEngine.detectLanguageFromText('My pension has stopped since July'),
    'en'
  );
  // Neutral place-name answer should return null so active language doesn't flip
  assert.equal(
    caseEngine.detectLanguageFromText(
      'Kovilpatti village, Sattur taluk, Virudhunagar district, Tamil Nadu'
    ),
    null
  );
});

test('4. Typed input retry error does not say "couldn\'t hear that clearly"', () => {
  const typedMsg = templates.getRetrySpokenMessage(['en'], 'text');
  assert.equal(typedMsg.text, "I couldn't process that, please try again.");
  assert.ok(!typedMsg.text.toLowerCase().includes('hear'));

  const voiceMsg = templates.getRetrySpokenMessage(['en'], 'voice');
  assert.ok(voiceMsg.text.toLowerCase().includes('hear'));

  const typedTa = templates.getRetrySpokenMessage(['ta'], 'text');
  assert.ok(!typedTa.text.includes('கேட்க'));
});

test('5. Does not ask for a detail the user already gave (e.g. "En peyar Murugan")', () => {
  const turn1 = caseEngine.buildValidatedCaseTurn({
    latestUserUtterance:
      'En peyar Murugan, en wife name ration card la irunthu remove pannitanga, 3 months ah rice kidaikala',
    priorCase: null,
    selectedLanguages: ['ta'],
    todayDate: '12 December 2026',
    forceTemplate: true,
  });

  const nameField = turn1.caseState.fields.find((f) => f.label === 'Name');
  assert.equal(nameField?.value, 'Murugan');
  assert.ok(
    !turn1.caseState.missing.includes('Name'),
    `Missing fields should not include Name when "En peyar Murugan" was given: ${JSON.stringify(turn1.caseState.missing)}`
  );
  assert.ok(
    !turn1.replyText.includes('முழுப் பெயரை'),
    `Reply should not ask for name again, got: ${turn1.replyText}`
  );
  // Reply should be in Tamil asking for Location next
  assert.equal(turn1.replyLanguage, 'ta-IN');
  assert.ok(/[\u0B80-\u0BFF]/.test(turn1.replyText), 'Reply must be in Tamil');
});

test('6. Multi-turn location reply preserves Village, Taluk, District, State and never asks again', () => {
  const turn1 = caseEngine.buildValidatedCaseTurn({
    latestUserUtterance:
      'En peyar Murugan, en wife name ration card la irunthu remove pannitanga, 3 months ah rice kidaikala',
    priorCase: null,
    selectedLanguages: ['ta'],
    todayDate: '12 December 2026',
    forceTemplate: true,
  });

  const turn2 = caseEngine.buildValidatedCaseTurn({
    latestUserUtterance: 'Kovilpatti, Sattur taluk, Virudhunagar, Tamil Nadu',
    priorCase: turn1.caseState,
    selectedLanguages: ['ta'],
    todayDate: '12 December 2026',
    forceTemplate: true,
  });

  const fieldsByLabel = new Map(
    turn2.caseState.fields.map((f) => [f.label, f.value])
  );
  assert.equal(fieldsByLabel.get('Name'), 'Murugan');
  assert.equal(fieldsByLabel.get('Village'), 'Kovilpatti');
  assert.equal(fieldsByLabel.get('Taluk'), 'Sattur');
  assert.equal(fieldsByLabel.get('District'), 'Virudhunagar');
  assert.equal(fieldsByLabel.get('State'), 'Tamil Nadu');
  assert.ok(turn2.caseState.letter.includes('Kovilpatti'));
  assert.ok(turn2.caseState.letter.includes('Sattur'));
  assert.ok(turn2.caseState.letter.includes('Virudhunagar'));
  assert.ok(turn2.caseState.letter.includes('Tamil Nadu'));
  assert.ok(!turn2.caseState.missing.includes('Name'));
  assert.ok(!turn2.caseState.missing.includes('Location (Village/District)'));

  const turn3 = caseEngine.buildValidatedCaseTurn({
    latestUserUtterance: 'TN-456789',
    priorCase: turn2.caseState,
    selectedLanguages: ['ta'],
    todayDate: '12 December 2026',
    forceTemplate: true,
  });
  assert.equal(turn3.caseState.ready, true);
  assert.ok(turn3.caseState.letter.includes('TN-456789'));
});

test('7. buildTemplateFallbackCase never pastes raw non-English speech into the letter', () => {
  const { caseState } = templates.buildTemplateFallbackCase(
    'pension_complaint',
    'Mera naam Ram hai, July se pension band hai',
    ['hi'],
    '12 December 2026',
    []
  );
  assert.ok(!caseState.letter.includes('Mera naam Ram hai'));
  assert.ok(!caseState.letter.includes('pension band hai'));
  assert.ok(caseState.letter.includes('Details of issue:'));
  assert.equal(caseState.reply_language, 'hi-IN');

  const vagueFallback = templates.buildTemplateFallbackCase(
    'public_grievance',
    'madad karo bhaiya',
    ['hi'],
    '12 December 2026',
    []
  );
  assert.ok(!vagueFallback.caseState.letter.includes('madad karo bhaiya'));
  assert.ok(vagueFallback.caseState.letter.includes('Details of issue: [Describe the issue]'));
});

test('8. Handles short English, Tamil script/colon names, and ration denial phrasing variants', () => {
  assert.equal(caseEngine.detectLanguageFromText('I lost my ration card'), 'en');
  assert.equal(caseEngine.detectLanguageFromText('Pani nahi aa raha hai'), 'hi');

  const colonTurn = caseEngine.buildValidatedCaseTurn({
    latestUserUtterance:
      "En peyar: Murugan, wife's name deleted from ration card and didn't give rice for 2 months",
    priorCase: null,
    selectedLanguages: ['ta'],
    todayDate: '12 December 2026',
    forceTemplate: true,
  });
  const nameField = colonTurn.caseState.fields.find((f) => f.label === 'Name');
  assert.equal(nameField?.value, 'Murugan');
  assert.ok(
    colonTurn.caseState.letter.includes(
      "Details of issue: My wife's name was removed from our ration card and we have not received rice for the past 2 months."
    )
  );

  const tamilScriptTurn = caseEngine.buildValidatedCaseTurn({
    latestUserUtterance: 'என் பெயர் முருகன் என் மனைவி பெயர் ரேஷன் கார்டில் இருந்து நீக்கப்பட்டது',
    priorCase: null,
    selectedLanguages: ['ta'],
    todayDate: '12 December 2026',
    forceTemplate: true,
  });
  assert.equal(
    tamilScriptTurn.caseState.fields.find((f) => f.label === 'Name')?.value,
    'முருகன்'
  );
  assert.ok(!tamilScriptTurn.caseState.missing.includes('Name'));
});


