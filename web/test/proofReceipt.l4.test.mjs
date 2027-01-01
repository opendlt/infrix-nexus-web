// RUNBOOK-07 SP8 — lock the receipt's fail-closed contract: an L4 receipt needs
// a recorded L0 confirmation (l0Verified + network + command), and the browser's
// package check cannot make one, whatever its caller states.

import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
register(pathToFileURL(path.join(here, '_resolve_lib.mjs')).href);

const { buildReceiptFromVerifier, validateReceipt } = await import('/lib/proofReceipt.js');

const PASS = { passed: true, checks: [{ name: 'anchor_proof', passed: true }] };
const L4 = { proofLevel: 'L4', governanceLevel: 'G2', label: 'L4/G2', l0Verified: true };
const withAssurance = (assurance, verification = {}) => {
  const r = buildReceiptFromVerifier(PASS, { subjectType: 'evidence', evidenceId: 'e1' });
  return { ...r, status: 'verified', assurance: { ...r.assurance, ...assurance }, verification: { ...r.verification, ...verification } };
};

test('a complete L4 confirmation validates clean', () => {
  assert.deepEqual(validateReceipt(withAssurance(L4, { network: 'kermit', command: 'infrix verify p.json --l0 kermit' })), []);
});

test('L4 without a verification.command is rejected', () => {
  assert.ok(validateReceipt(withAssurance(L4, { network: 'kermit' })).some((e) => /command/i.test(e)));
});

test('L4 without l0Verified is impossible to validate', () => {
  assert.ok(validateReceipt(withAssurance({ ...L4, l0Verified: false })).some((e) => /L4 without l0Verified/i.test(e)));
});

test('the package check gives no level, whatever its caller states', () => {
  for (const opts of [{}, { l0Verified: true, proofLevel: 'L4', governanceLevel: 'G2', label: 'L4/G2', network: 'kermit', command: 'x' }]) {
    const r = buildReceiptFromVerifier(PASS, { subjectType: 'evidence', evidenceId: 'e1', ...opts });
    assert.equal(r.status, 'partial');
    assert.deepEqual([r.assurance.proofLevel, r.assurance.governanceLevel, r.assurance.label, r.assurance.l0Verified], ['', '', '', false]);
    assert.deepEqual(validateReceipt(r), []);
  }
});
