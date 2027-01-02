// The shipped verifier runs only when it is the file this tree was built with, and a package that somebody wrote by hand is not verified by it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { MANIFEST, VerifierFileError, startVerifier, verifyProof, verifyProofJSON } from '../verifier/verifier.js';

const here = (rel) => new URL(rel, import.meta.url);
const read = (name) => fs.readFileSync(here(`../testdata/${name}`), 'utf8');

test('a file that is not the one in the manifest is refused by name and never started', async () => {
  const bytes = new Uint8Array(fs.readFileSync(here('../verifier/infrix-verify.wasm')));
  assert.equal(bytes.length, MANIFEST.wasmBytes);
  bytes[bytes.length - 1] ^= 1;
  await assert.rejects(startVerifier(bytes), (e) => e instanceof VerifierFileError && e.code === 'VERIFIER_FILE_MISMATCH' && e.message.includes(MANIFEST.wasmSha256));
  assert.equal(globalThis.infrixVerify, undefined);
});

test('a package that somebody wrote by hand is intact and not verified', async () => {
  for (const name of ['portable-fixture.valid.json', 'portable-fixture.forged-chain.json', 'portable-fixture.forged-batch.json']) {
    const r = await verifyProof(read(name));
    assert.equal(r.verified, false, name);
    assert.equal(r.intact, true, name);
    assert.ok(r.checks.some((c) => c.name === 'outside_evidence' && c.status === 'skip'), name);
  }
});

test('a real run verifies under the pin file of its network, and nothing else does', async () => {
  const l0PinFile = read('run-fixture.pin.json');
  const good = await verifyProof(read('run-fixture.proof.json'), { l0PinFile, require: 'L4/G2' });
  assert.equal(good.verified, true);
  assert.equal(good.tier, 'L4/G2');
  assert.equal((await verifyProof(read('run-fixture.proof.json'))).verified, false);
  for (const name of ['portable-fixture.valid.json', 'portable-fixture.forged-chain.json', 'portable-fixture.forged-batch.json']) {
    assert.equal((await verifyProof(read(name), { l0PinFile })).verified, false, name);
  }
});

test('a package that was changed is not intact, and one that is no package is refused', async () => {
  const pkg = JSON.parse(read('portable-fixture.valid.json'));
  pkg.exportHash = typeof pkg.exportHash === 'string' ? pkg.exportHash.replace(/^./, (c) => (c === '0' ? '1' : '0')) : pkg.exportHash.map((b, i) => (i ? b : b ^ 1));
  const r = await verifyProof(pkg);
  assert.equal(r.verified, false);
  assert.equal(r.intact, false);
  await assert.rejects(verifyProofJSON('not a package'), /decode the package/);
});
