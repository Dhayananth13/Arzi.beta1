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

const fb = await loadTsModule('src/utils/feedbackLog.ts');

test('1. buildFeedbackPrompt produces exact prompt in English and recognizes all good replies', () => {
  assert.equal(
    fb.buildFeedbackPrompt('en'),
    "Was this easy? Tell me in one line what was hard, or say 'all good'."
  );
  assert.match(fb.buildFeedbackPrompt('hi'), /सब ठीक/);
  assert.equal(fb.isAllGoodFeedback('all good'), true);
  assert.equal(fb.isAllGoodFeedback('सब ठीक है'), true);
  assert.equal(fb.isAllGoodFeedback('finding the pension ID was hard'), false);
});

test('2. createFeedbackEntry strips names, ID numbers, and letter text and saves only required metadata', () => {
  const caseState = {
    doc_type: 'pension_complaint',
    authority: 'District Social Welfare Officer, Gopalganj',
    fields: [
      { label: 'Name', value: 'Ramprasad Sharma' },
      { label: 'Pension ID', value: 'BH-GPL-48213' },
      { label: 'District', value: 'Gopalganj' },
    ],
    missing: [],
    ready: true,
    letter:
      'To, District Social Welfare Officer, Respected Sir/Madam, My widow pension has stopped for 4 months.',
    summary_spoken: '',
    reply_language: 'en-IN',
    letterSource: 'template',
  };

  const entry = fb.createFeedbackEntry({
    rawFeedback:
      'Ramprasad Sharma had trouble entering BH-GPL-48213 and 123456789012',
    caseState,
    language: 'en',
    timeTakenSeconds: 95,
    voiceTurns: 4,
    saralMode: true,
  });

  assert.ok(entry);
  assert.doesNotMatch(entry.feedback, /Ramprasad Sharma/);
  assert.doesNotMatch(entry.feedback, /BH-GPL-48213/);
  assert.doesNotMatch(entry.feedback, /123456789012/);
  assert.deepEqual(Object.keys(entry).sort(), [
    'createdAt',
    'feedback',
    'id',
    'language',
    'letterSource',
    'petitionType',
    'saralMode',
    'timeTakenSeconds',
    'voiceTurns',
  ]);
  assert.equal(entry.petitionType, 'pension_complaint');
  assert.equal(entry.language, 'en');
  assert.equal(entry.timeTakenSeconds, 95);
  assert.equal(entry.voiceTurns, 4);
  assert.equal(entry.saralMode, true);
  assert.equal(entry.letterSource, 'template');
});

test('3. localStorage persistence sorts newest first, handles storage errors safely, and exports clean CSV', () => {
  const store = new Map();
  globalThis.window = {
    localStorage: {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, v),
    },
  };

  try {
    fb.saveFeedbackEntries([
      {
        id: 'old-1',
        createdAt: '2026-12-10T10:00:00.000Z',
        feedback: 'Older feedback',
        petitionType: 'rti_application',
        language: 'hi',
        timeTakenSeconds: 120,
        voiceTurns: 3,
        saralMode: false,
        letterSource: 'ai',
      },
      {
        id: 'new-2',
        createdAt: '2026-12-12T10:00:00.000Z',
        feedback: 'All good, "fast" work',
        petitionType: 'pension_complaint',
        language: 'en',
        timeTakenSeconds: 65,
        voiceTurns: 2,
        saralMode: true,
        letterSource: 'template',
      },
    ]);

    const loaded = fb.loadFeedbackEntries();
    assert.equal(loaded.length, 2);
    assert.equal(loaded[0].id, 'new-2');
    assert.equal(loaded[1].id, 'old-1');

    const csv = fb.formatFeedbackCsv(loaded);
    const lines = csv.split('\n');
    assert.equal(lines.length, 3);
    assert.match(lines[0], /^Timestamp,Feedback,Petition Type,Language,Time Taken \(s\),Time Taken,Voice Turns,Saral Mode,Letter Source$/);
    assert.match(lines[1], /"All good, ""fast"" work",pension_complaint,en,65,1:05,2,on,template/);
    assert.match(lines[2], /Older feedback,rti_application,hi,120,2:00,3,off,ai/);

    // Verify localStorage exceptions never throw
    globalThis.window.localStorage = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('quota');
      },
    };
    assert.deepEqual(fb.loadFeedbackEntries(), []);
    assert.doesNotThrow(() => fb.saveFeedbackEntries(loaded));
    assert.equal(fb.isFeedbackHash('#feedback'), true);
    assert.equal(fb.isFeedbackHash('#other'), false);
  } finally {
    delete globalThis.window;
  }
});
