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

const voiceCommands = await loadTsModule('src/utils/voiceCommands.ts');
const speech = await loadTsModule('src/utils/speech.ts');

test('1. Wake word matcher recognizes Arzi, अर्ज़ी, Bolo, बोलो and ignores other speech', () => {
  assert.equal(voiceCommands.containsWakeWord('Arzi'), true);
  assert.equal(voiceCommands.containsWakeWord('hey arzi please listen'), true);
  assert.equal(voiceCommands.containsWakeWord('अर्ज़ी'), true);
  assert.equal(voiceCommands.containsWakeWord('अर्जी'), true);
  assert.equal(voiceCommands.containsWakeWord('Bolo'), true);
  assert.equal(voiceCommands.containsWakeWord('बोलो'), true);

  assert.equal(voiceCommands.containsWakeWord('My pension stopped'), false);
  assert.equal(voiceCommands.containsWakeWord('download'), false);
  assert.equal(voiceCommands.containsWakeWord(''), false);
});

test('2. Parses ready-letter voice commands in English and Hindi', () => {
  assert.deepEqual(voiceCommands.parseReadyLetterCommand('read it'), { type: 'read' });
  assert.deepEqual(voiceCommands.parseReadyLetterCommand('पढ़ो'), { type: 'read' });

  assert.deepEqual(voiceCommands.parseReadyLetterCommand('download'), { type: 'download' });
  assert.deepEqual(voiceCommands.parseReadyLetterCommand('डाउनलोड'), { type: 'download' });

  assert.deepEqual(voiceCommands.parseReadyLetterCommand('WhatsApp'), { type: 'whatsapp' });
  assert.deepEqual(voiceCommands.parseReadyLetterCommand('भेजो'), { type: 'whatsapp' });

  assert.deepEqual(voiceCommands.parseReadyLetterCommand('start again'), { type: 'start_again' });
  assert.deepEqual(voiceCommands.parseReadyLetterCommand('नई अर्ज़ी'), { type: 'start_again' });

  assert.deepEqual(voiceCommands.parseReadyLetterCommand('change district'), {
    type: 'change_field',
    fieldQuery: 'district',
  });
  assert.deepEqual(voiceCommands.parseReadyLetterCommand('नाम बदलो'), {
    type: 'change_field',
    fieldQuery: 'नाम',
  });
  assert.equal(voiceCommands.parseReadyLetterCommand('My pension stopped in July'), null);
});

test('3. Finds exact text selection in letter for "change [field]" commands', () => {
  const fields = [
    { label: 'Name', value: 'Murugan' },
    { label: 'Village', value: 'Kovilpatti' },
    { label: 'Taluk', value: 'Sattur' },
    { label: 'District', value: 'Virudhunagar' },
    { label: 'State', value: 'Tamil Nadu' },
    { label: 'Ration Card / Application Ref', value: 'TN-456789' },
  ];
  const letter = `To,
The District Food & Civil Supplies Officer, Virudhunagar

I, Murugan, resident of Village Kovilpatti, Taluk Sattur, District Virudhunagar, Tamil Nadu, submit my Ration Card TN-456789 request.
Mobile: [Mobile number]`;

  const nameSel = voiceCommands.findFieldSelectionInLetter(letter, fields, 'name');
  assert.equal(nameSel?.selectedText, 'Murugan');

  const distSel = voiceCommands.findFieldSelectionInLetter(letter, fields, 'district');
  assert.equal(distSel?.selectedText, 'Virudhunagar');

  const cardSel = voiceCommands.findFieldSelectionInLetter(letter, fields, 'ration card');
  assert.equal(cardSel?.selectedText, 'TN-456789');

  const mobileSel = voiceCommands.findFieldSelectionInLetter(letter, fields, 'mobile');
  assert.equal(mobileSel?.selectedText, '[Mobile number]');
});

test('4. createWakeWordListener uses continuous+interimResults and auto-restarts onend only while enabled', async () => {
  const instances = [];
  class MockSpeechRecognition {
    constructor() {
      this.lang = '';
      this.continuous = false;
      this.interimResults = false;
      this.maxAlternatives = 1;
      this.onresult = null;
      this.onerror = null;
      this.onend = null;
      this.started = false;
      this.stopped = false;
      instances.push(this);
    }
    start() {
      this.started = true;
    }
    stop() {
      this.stopped = true;
      this.onend?.();
    }
    abort() {
      this.stopped = true;
    }
  }

  const origWindow = globalThis.window;
  globalThis.window = {
    SpeechRecognition: MockSpeechRecognition,
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
  };

  try {
    let keepListening = true;
    let wakeCount = 0;

    assert.equal(speech.isBrowserSpeechRecognitionSupported(), true);

    const listener = speech.createWakeWordListener({
      selectedLanguages: ['hi'],
      shouldKeepListening: () => keepListening,
      onWake: () => {
        wakeCount += 1;
      },
    });

    assert.equal(instances.length, 1);
    assert.equal(instances[0].continuous, true);
    assert.equal(instances[0].interimResults, true);

    // Non-wake interim transcript should NOT trigger wake
    instances[0].onresult({
      resultIndex: 0,
      results: [[{ transcript: 'hello friend' }]],
    });
    assert.equal(wakeCount, 0);

    // Browser stops recognition unexpectedly -> should restart automatically while toggle is ON
    instances[0].onend();
    await new Promise((r) => setTimeout(r, 320));
    assert.equal(instances.length, 2);

    // Wake word in interim results triggers onWake once
    instances[1].onresult({
      resultIndex: 0,
      results: [[{ transcript: 'Arzi' }]],
    });
    assert.equal(wakeCount, 1);

    // After toggle turns OFF, onend must NOT restart recognition
    keepListening = false;
    listener.stop();
    await new Promise((r) => setTimeout(r, 320));
    assert.equal(instances.length, 2);
  } finally {
    if (origWindow === undefined) {
      delete globalThis.window;
    } else {
      globalThis.window = origWindow;
    }
  }
});
