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

const guide = await loadTsModule('src/utils/submissionGuide.ts');

test('1. buildSubmissionGuidance derives office, typical place, required-field documents, and verified portals from routing data', () => {
  const pension = guide.buildSubmissionGuidance({
    doc_type: 'pension_complaint',
    authority: 'District Social Welfare Officer, Gopalganj',
    fields: [],
  });
  assert.equal(pension.isUnknownOffice, false);
  assert.equal(pension.officeTitle, 'District Social Welfare Officer');
  assert.match(pension.typicalPlace, /District Collectorate/i);
  assert.ok(pension.whatToCarry.some((c) => /Pension ID/i.test(c)));
  assert.ok(pension.whatToCarry.some((c) => /passbook/i.test(c)));
  assert.equal(pension.onlinePortal?.url, 'https://pgportal.gov.in/');

  const rti = guide.buildSubmissionGuidance({
    doc_type: 'rti_application',
    authority: 'Public Information Officer (PIO)',
    fields: [],
  });
  assert.equal(rti.officeTitle, 'Public Information Officer (PIO)');
  assert.equal(rti.onlinePortal?.url, 'https://rtionline.gov.in/');
  assert.ok(rti.whatToCarry.some((c) => /RTI fee/i.test(c)));

  const grievance = guide.buildSubmissionGuidance({
    doc_type: 'public_grievance',
    authority: 'District Magistrate / Collector',
    fields: [],
  });
  assert.equal(grievance.onlinePortal?.url, 'https://pgportal.gov.in/');
  assert.match(grievance.typicalPlace, /District Collectorate/i);

  const land = guide.buildSubmissionGuidance({
    doc_type: 'land_record_correction',
    authority: 'Tehsildar',
    fields: [],
  });
  assert.equal(land.onlinePortal, undefined);
  assert.ok(land.whatToCarry.some((c) => /Khata-Khasra/i.test(c)));
});

test('2. Unknown petition type or unknown office falls back to nearest Common Service Centre (CSC) instead of guessing', () => {
  const unknownType = guide.buildSubmissionGuidance({
    doc_type: 'unknown_petition_type',
    authority: '',
    fields: [],
  });
  assert.equal(unknownType.isUnknownOffice, true);
  assert.equal(
    unknownType.officeTitle,
    'Ask at your nearest Common Service Centre (CSC)'
  );
  assert.equal(unknownType.onlinePortal, undefined);

  const unknownAuth = guide.buildSubmissionGuidance({
    doc_type: 'other_application',
    authority: 'Unknown',
    fields: [],
  });
  assert.equal(unknownAuth.isUnknownOffice, true);
  assert.equal(
    unknownAuth.officeTitle,
    'Ask at your nearest Common Service Centre (CSC)'
  );
});

test('3. Checklist ticks sequentially by voice ("done", "हो गया") and by named step', () => {
  let state = { ...guide.INITIAL_SUBMISSION_CHECKLIST };

  const cmdDone = guide.parseChecklistVoiceCommand('done');
  assert.deepEqual(cmdDone, { type: 'tick_next' });
  let step1 = guide.applyChecklistVoiceAction(state, cmdDone);
  state = step1.nextState;
  assert.equal(step1.tickedItem?.key, 'printed');
  assert.equal(state.printed, true);
  assert.equal(state.signed, false);

  const cmdHi = guide.parseChecklistVoiceCommand('हो गया।');
  assert.deepEqual(cmdHi, { type: 'tick_next' });
  let step2 = guide.applyChecklistVoiceAction(state, cmdHi);
  state = step2.nextState;
  assert.equal(step2.tickedItem?.key, 'signed');
  assert.equal(state.signed, true);

  const cmdDirect = guide.parseChecklistVoiceCommand('जमा हो गया');
  assert.deepEqual(cmdDirect, { type: 'tick_item', key: 'submitted' });
  let stepDirect = guide.applyChecklistVoiceAction(state, cmdDirect);
  assert.equal(stepDirect.nextState.submitted, true);
  assert.equal(stepDirect.nextState.copies_attached, false);

  const cmdStep3 = guide.parseChecklistVoiceCommand('done');
  let step3 = guide.applyChecklistVoiceAction(stepDirect.nextState, cmdStep3);
  assert.equal(step3.tickedItem?.key, 'copies_attached');
  assert.equal(step3.nextState.copies_attached, true);
});

test('4. buildSubmissionSpokenScript speaks card details in selected language and getAllPetitionTypeRows exposes all 12 types', () => {
  const rows = guide.getAllPetitionTypeRows();
  assert.equal(rows.length, 12);
  for (const row of rows) {
    assert.ok(row.label && row.officeTitle && row.officeReason);
    assert.ok(Array.isArray(row.requiredFields) && row.requiredFields.length > 0);
  }

  const guidance = guide.buildSubmissionGuidance({
    doc_type: 'pension_complaint',
    authority: 'District Social Welfare Officer',
    fields: [],
  });
  const hiSpeech = guide.buildSubmissionSpokenScript(
    guidance,
    'hi',
    guide.INITIAL_SUBMISSION_CHECKLIST
  );
  assert.match(hiSpeech, /District Social Welfare Officer/);
  assert.match(hiSpeech, /हो गया/);

  const enSpeech = guide.buildSubmissionSpokenScript(
    guidance,
    'en',
    guide.INITIAL_SUBMISSION_CHECKLIST
  );
  assert.match(enSpeech, /District Collectorate/);
  assert.match(enSpeech, /CPGRAMS/);
});
