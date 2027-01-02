// The Verify page's button runs the verifier itself, and calls a proof verified only when its report does: a package that somebody wrote by hand is not.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register } from 'node:module';
import { test } from 'node:test';

register(new URL('./_resolve_lib.mjs', import.meta.url).href);

class Node {
  constructor(tag) { this.tag = tag; this.children = []; this.attrs = {}; this.on = {}; this.className = ''; this.textContent = ''; }
  appendChild(n) { this.children.push(n); return n; }
  replaceChildren(...n) { this.children = n; }
  setAttribute(k, v) { this.attrs[k] = v; }
  addEventListener(name, f) { this.on[name] = f; }
  text() { return [this.textContent, ...this.children.map((c) => c.text())].join(' '); }
  find(f) { return f(this) ? this : this.children.map((c) => c.find(f)).find(Boolean); }
}
globalThis.document = { createElement: (tag) => new Node(tag), createTextNode: (t) => Object.assign(new Node('#text'), { textContent: t }) };

const { runVerifier, verifierVerdict } = await import('/lib/verifierRun.js');
const { mountVerifierPanel } = await import('/components/verifierPanel.js');
const load = () => import('../verifier/verifier.js');
const read = (name) => fs.readFileSync(new URL(`../testdata/${name}`, import.meta.url), 'utf8');
const answerOf = (panel) => panel.find((n) => n.attrs.role === 'status').text();

for (const name of ['portable-fixture.forged-chain.json', 'portable-fixture.forged-batch.json', 'portable-fixture.valid.json']) {
  test(`${name} is run through the verifier and is not called verified`, async () => {
    const { panel, verify } = mountVerifierPanel(new Node('div'), read(name), (text, o) => runVerifier(text, { ...o, load }));
    await verify();
    const said = answerOf(panel);
    assert.match(said, /INTACT, NOT VERIFIED/);
    assert.match(said, /outside_evidence/);
    assert.doesNotMatch(said, /VERIFIED — /);
  });
}

test('a real run is called verified under the pin file of its network, and a package written by hand is not', async () => {
  for (const [name, want] of [['run-fixture.proof.json', /VERIFIED — L4\/G2 .*pin file you passed.*never Kermit/], ['portable-fixture.forged-batch.json', /NOT VERIFIED/]]) {
    const { panel, verify } = mountVerifierPanel(new Node('div'), read(name), (text, o) => runVerifier(text, { ...o, load }));
    panel.find((n) => n.tag === 'input').files = [{ text: async () => read('run-fixture.pin.json') }];
    await verify();
    assert.match(answerOf(panel), want, name);
    if (name !== 'run-fixture.proof.json') assert.doesNotMatch(answerOf(panel), /VERIFIED — /);
  }
});

test('a file that is no proof, and a pin file that is no pin, give no verdict', async () => {
  const host = new Node('div');
  const { panel, verify } = mountVerifierPanel(host, 'no proof', (text, o) => runVerifier(text, { ...o, load }));
  await verify();
  assert.match(answerOf(panel), /NOT VERIFIED.*gave no report: decode the package/);
  panel.find((n) => n.tag === 'input').files = [{ text: async () => '{}' }];
  await verify();
  assert.match(answerOf(panel), /NOT VERIFIED.*gave no report/);
});

test('only the verifier’s own word is called verified', () => {
  assert.equal(verifierVerdict({ verified: true, intact: true, tier: 'L4/G2', checks: [] }).headline, 'VERIFIED — L4/G2');
  assert.match(verifierVerdict({ verified: true, intact: true, tier: 'L4/G2', checks: [] }, true).summary, /pin file you passed.*never Kermit/);
  for (const r of [{}, null, { intact: true, tier: 'L4/G2' }, { verified: 'yes', tier: 'L4/G2' }, { verified: false, intact: false, checks: [{ name: 'bundle_hash', status: 'fail', detail: 'x' }] }]) {
    const v = verifierVerdict(r);
    assert.notEqual(v.status, 'verified');
    assert.match(v.headline, /NOT VERIFIED/);
  }
  assert.deepEqual(verifierVerdict({ checks: [{ name: 'bundle_hash', status: 'fail', detail: 'x' }, { name: 'a', status: 'pass' }] }).details, ['bundle_hash: x']);
});
