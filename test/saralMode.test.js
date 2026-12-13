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

const saral = await loadTsModule('src/utils/saralMode.ts');
const officeRouting = await loadTsModule('src/data/officeRouting.ts');

test('1. parseYesNoAnswer recognizes haan/yes/ha/ho/aamaam and nahi/no/illa across languages', () => {
  for (const yesWord of [
    'haan',
    'yes',
    'ha',
    'ho',
    'aamaam',
    'Haan ji',
    'हाँ',
    'हो',
    'ஆமாம்',
    'হ্যাঁ',
    'అవును',
  ]) {
    const res = saral.parseYesNoAnswer(yesWord);
    assert.ok(res, `Expected yes match for "${yesWord}"`);
    assert.equal(res.answer, 'yes');
  }

  for (const noWord of [
    'nahi',
    'no',
    'illa',
    'nahin',
    'नहीं',
    'नाही',
    'இல்லை',
    'না',
    'కాదు',
  ]) {
    const res = saral.parseYesNoAnswer(noWord);
    assert.ok(res, `Expected no match for "${noWord}"`);
    assert.equal(res.answer, 'no');
  }

  const withCorrection = saral.parseYesNoAnswer('no, Ramprasad');
  assert.equal(withCorrection?.answer, 'no');
  assert.equal(withCorrection?.remainder, 'Ramprasad');

  const withFiller = saral.parseYesNoAnswer('nahi galat hai');
  assert.equal(withFiller?.answer, 'no');
  assert.equal(withFiller?.remainder, '');

  assert.equal(saral.parseYesNoAnswer('Gopalganj'), null);
});

test('2. simplifySpeechForSaral avoids petition, grievance, and PIO and uses letter/अर्ज़ी and office/दफ़्तर', () => {
  const enSpoken = saral.simplifySpeechForSaral(
    'Your petition and grievance application to the Public Information Officer (PIO) will be sent to the concerned authority.',
    'en'
  );
  assert.doesNotMatch(enSpoken, /\bpetition\b/i);
  assert.doesNotMatch(enSpoken, /\bgrievance\b/i);
  assert.doesNotMatch(enSpoken, /\bpio\b/i);
  assert.match(enSpoken, /\bletter\b/i);
  assert.match(enSpoken, /\boffice\b/i);

  const hiSpoken = saral.simplifySpeechForSaral(
    'जन सूचना अधिकारी (PIO) के कार्यालय में आपकी याचिका और आवेदन तैयार है।',
    'hi'
  );
  assert.doesNotMatch(hiSpoken, /याचिका|आवेदन|पीआईओ|\bPIO\b|कार्यालय|अधिकारी/);
  assert.match(hiSpoken, /अर्ज़ी/);
  assert.match(hiSpoken, /दफ़्तर/);
});

test('3. One-at-a-time field confirmation repeats exact value before committing to caseState', () => {
  const pendingSpec = officeRouting.OFFICE_ROUTING_TABLE.pension_complaint.requiredFields;
  const extracted = saral.extractSaralConfirmationItems(
    [],
    [
      { label: 'Name', value: 'Ramprasad' },
      { label: 'Village', value: 'Rampur' },
      { label: 'District', value: 'Gopalganj' },
      { label: 'Issue', value: 'Widow pension stopped for 4 months' },
    ],
    'pension_complaint'
  );

  // Initial issue is immediate on Turn 1; user-spoken Name and Location require confirmation one by one
  assert.equal(extracted.immediateFields.length, 1);
  assert.equal(extracted.immediateFields[0].label, 'Issue');
  assert.equal(extracted.pendingItems.length, 2);
  assert.equal(extracted.pendingItems[0].fieldKey, 'name');
  assert.equal(extracted.pendingItems[1].fieldKey, 'location');
  assert.equal(extracted.pendingItems[1].displayValue, 'Rampur, Gopalganj');

  const prompt = saral.buildSaralConfirmationPrompt({
    fieldKey: extracted.pendingItems[0].fieldKey,
    label: extracted.pendingItems[0].label,
    value: extracted.pendingItems[0].displayValue,
    lang: 'en',
  });
  assert.equal(
    prompt,
    'You said your name is Ramprasad. Is that right? Say yes or no.'
  );

  // Before confirming Name, case snapshot keeps only immediateFields (not unconfirmed Ramprasad)
  const unconfirmedSnap = saral.buildSaralCaseSnapshot({
    docType: 'pension_complaint',
    existingFields: [],
    fieldsToCommit: extracted.immediateFields,
    selectedLanguages: ['en'],
    todayDate: '12 Dec 2026',
  });
  assert.equal(unconfirmedSnap.caseState.ready, false);
  assert.equal(
    unconfirmedSnap.caseState.fields.some((f) => f.value === 'Ramprasad'),
    false
  );
  assert.equal(unconfirmedSnap.nextMissingSpec?.key, pendingSpec[0].key);

  // After "yes", Name is committed
  const confirmedSnap = saral.buildSaralCaseSnapshot({
    docType: 'pension_complaint',
    existingFields: unconfirmedSnap.caseState.fields,
    fieldsToCommit: extracted.pendingItems[0].candidateFields,
    selectedLanguages: ['en'],
    todayDate: '12 Dec 2026',
  });
  assert.equal(
    confirmedSnap.caseState.fields.some((f) => f.value === 'Ramprasad'),
    true
  );
  assert.equal(confirmedSnap.nextMissingSpec?.key, 'location');
});

test('4. Ready letter speech reads 2-line plain summary + Should I send it on WhatsApp without formal letter text', () => {
  const readyCase = {
    doc_type: 'pension_complaint',
    authority: 'District Social Welfare Officer, Gopalganj',
    fields: [
      { label: 'Name', value: 'Ramprasad' },
      { label: 'District', value: 'Gopalganj' },
      { label: 'Pension ID', value: 'BH-GPL-48213' },
      { label: 'Last Paid Month', value: 'July 2026' },
    ],
    missing: [],
    ready: true,
    letter: 'To,\nDistrict Social Welfare Officer\nRespected Sir/Madam,\n...',
    summary_spoken: '',
    reply_language: 'en-IN',
  };

  const spoken = saral.buildSaralReadySpeechAndReply(readyCase, 'en');
  const lines = spoken.split('\n').map((l) => l.trim()).filter(Boolean);
  assert.equal(lines.length, 3); // 2-line summary + WhatsApp question
  assert.match(lines[0], /Ramprasad.*letter.*welfare office.*ready/i);
  assert.equal(lines[2], 'Should I send it on WhatsApp?');
  assert.doesNotMatch(spoken, /Respected Sir|Subject:|\bpetition\b|\bgrievance\b|\bPIO\b/i);

  const hiSpoken = saral.buildSaralReadySpeechAndReply(readyCase, 'hi');
  assert.match(hiSpoken, /दफ़्तर/);
  assert.match(hiSpoken, /अर्ज़ी/);
  assert.match(hiSpoken, /WhatsApp/);
});

test('5. Session toggle state saves to and loads from sessionStorage defaulting to false', () => {
  const store = new Map();
  globalThis.window = {
    sessionStorage: {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, v),
    },
  };

  try {
    assert.equal(saral.loadSaralMode(), false);
    saral.saveSaralMode(true);
    assert.equal(saral.loadSaralMode(), true);
    saral.saveSaralMode(false);
    assert.equal(saral.loadSaralMode(), false);
  } finally {
    delete globalThis.window;
  }
});
