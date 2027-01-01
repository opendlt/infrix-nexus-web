// A VERDICT SAYS NO MORE THAN WAS CHECKED. testdata/portable-fixture.forged.json was written by hand: no node, no run, the word "none" as signature, an
// anchor transaction that does not exist. Its hashes were recomputed, so the browser's check passes it, as it passes a real one, and neither may be called
// verified or get a level.

import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(here, '..');
register(pathToFileURL(path.join(here, '_resolve_lib.mjs')).href);

const { verifyPortablePackage } = await import('/lib/portableVerifier.js');
const { buildReceiptFromVerifier, buildReceiptFromServer, receiptBadges, renderReceiptText, validateReceipt } = await import('/lib/proofReceipt.js');
const { assuranceSummary } = await import('/lib/guidedAssurance.js');
const { VERDICT } = await import('/lib/verdictText.js');
const fixture = (name) => JSON.parse(fs.readFileSync(path.join(webRoot, 'testdata', name), 'utf8'));

// what a text about an unverified package may not hold: "verified", or a level
const CLAIM = /\bverified\b|\b[LG][1-4]\b/i;

// forged-chain and forged-batch were written by hand too, with consistent proofs: the verifier itself finds them intact, at L0/ungoverned and at L3/G0.
for (const name of ['portable-fixture.forged.json', 'portable-fixture.forged-chain.json', 'portable-fixture.forged-batch.json', 'portable-fixture.valid.json']) {
  test(`${name} passes the package check, and is not called verified`, async () => {
    const result = await verifyPortablePackage(fixture(name));
    assert.equal(result.passed, true, JSON.stringify(result.checks.filter((c) => !c.passed)));
    const r = buildReceiptFromVerifier(result, { evidenceId: 'e1' });
    assert.equal(r.status, 'partial');
    assert.equal(r.summary, VERDICT.intact);
    assert.equal(r.assurance.proofLevel + r.assurance.governanceLevel + r.assurance.label, '');
    assert.deepEqual(validateReceipt(r), []);
    assert.equal(receiptBadges(r).badges.some((b) => b.on), false, 'a badge is lit');
    for (const text of [r.summary, renderReceiptText(r).replace(/^(L0 anchor|Replay|Witness quorum):.*$/gm, ''), ...Object.values(assuranceSummary(result)).map(String)]) {
      assert.ok(!CLAIM.test(text), text);
    }
  });
}

test('a check that looked at nothing passes nothing', () => {
  assert.equal(buildReceiptFromVerifier({ passed: true, checks: [] }).status, 'failed');
  assert.equal(buildReceiptFromVerifier(null).status, 'failed');
  assert.equal(assuranceSummary({ passed: true, checks: [] }).intact, false);
});

test("a verdict the node sent is named as the node's", () => {
  const r = buildReceiptFromServer('L4/G2', { evidenceId: 'e1' });
  assert.equal(r.status, 'partial');
  assert.equal(r.assurance.nodeTrusted, true);
  assert.match(r.summary, /The node reports L4\/G2\. That is the node's own check/);
  assert.equal(r.assurance.proofLevel + r.assurance.governanceLevel, '');
  assert.deepEqual(validateReceipt(r), []);
  assert.equal(receiptBadges(r).badges.find((b) => b.name === 'node trust').text, VERDICT.server);
});

test('no view says again what was not checked', () => {
  const gone = ['Verified without trusting', 'verified without trusting this node', 'verified without trusting the node', 'independently verified', 'locally verified',
    'Structurally valid (L3)', 'without trusting any node', 'PARTIALLY VERIFIED', 'independent of the Infrix node', 'passed: true, checks: []'];
  const files = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) { if (!['test', 'testdata', 'node_modules'].includes(e.name)) walk(path.join(dir, e.name)); }
      else if (/\.(js|html)$/.test(e.name)) files.push(path.join(dir, e.name));
    }
  })(webRoot);
  assert.ok(files.length > 100, `only ${files.length} files were read`);
  for (const f of files) {
    const text = fs.readFileSync(f, 'utf8');
    for (const s of gone) assert.ok(!text.includes(s), `${path.relative(webRoot, f)} says "${s}" again`);
  }
});
