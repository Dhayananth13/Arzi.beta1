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

const effortTracker = await loadTsModule('src/utils/effortTracker.ts');

test('1. Formats duration as m:ss and effort headline accurately', () => {
  assert.equal(effortTracker.formatDurationMmSs(0), '0:00');
  assert.equal(effortTracker.formatDurationMmSs(42_000), '0:42');
  assert.equal(effortTracker.formatDurationMmSs(125_000), '2:05');

  assert.equal(
    effortTracker.formatEffortHeadline(125_000, 3, 2),
    'Done in 2:05 · 3 taps · 2 voice turns · ₹0'
  );
  assert.equal(
    effortTracker.formatEffortHeadline(18_000, 1, 1),
    'Done in 0:18 · 1 tap · 1 voice turn · ₹0'
  );
  assert.equal(
    effortTracker.TYPICAL_WAY_COMPARISON,
    'Typical way: visit an office or agent, ~1 day, ₹100–500.'
  );
});

test('2. Builds localized spoken effort sentence for voice-only and typed sessions', () => {
  const voiceSnap = effortTracker.buildEffortSnapshot({
    durationMs: 120_000,
    taps: 2,
    voiceTurns: 3,
    usedTyping: false,
  });
  assert.equal(
    effortTracker.buildEffortSavedSpokenSentence('en', voiceSnap),
    "Your letter is ready. It took 2 minutes and you didn't have to type anything."
  );
  assert.match(
    effortTracker.buildEffortSavedSpokenSentence('hi', voiceSnap),
    /आपकी अर्ज़ी तैयार है.*2 मिनट.*टाइप नहीं करना पड़ा/
  );
  assert.match(
    effortTracker.buildEffortSavedSpokenSentence('ta', voiceSnap),
    /உங்கள் மனு தயாராகிவிட்டது.*2 நிமிடம்/
  );
  assert.match(
    effortTracker.buildEffortSavedSpokenSentence('bn', voiceSnap),
    /আপনার আবেদনটি প্রস্তুত.*2 মিনিট/
  );
  assert.match(
    effortTracker.buildEffortSavedSpokenSentence('te', voiceSnap),
    /మీ అర్జీ సిద్ధంగా ఉంది.*2 నిమిషం/
  );
  assert.match(
    effortTracker.buildEffortSavedSpokenSentence('mr', voiceSnap),
    /तुमचा अर्ज तयार आहे.*2 मिनिटे/
  );

  const typedSnap = effortTracker.buildEffortSnapshot({
    durationMs: 25_000,
    taps: 2,
    voiceTurns: 0,
    usedTyping: true,
  });
  assert.equal(
    effortTracker.buildEffortSavedSpokenSentence('en', typedSnap),
    'Your letter is ready. It took 25 seconds.'
  );
});
