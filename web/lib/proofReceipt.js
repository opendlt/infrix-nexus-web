// Nexus — canonical proof receipt logic (adoption-06).
//
// The browser twin of pkg/proofreceipt (and sdk/typescript/src/proofReceipt.ts):
// it turns a verification result into the ONE compact receipt every Infrix
// proof surface emits, and validates it fail-closed. The Nexus prove view and
// the Cinema proof mode both render this receipt via components/proofReceiptView.js
// — one receipt component, two surfaces.
//
// The browser check (lib/portableVerifier.js) shows that a package is intact and
// nothing more, so a receipt built from it is "partial" and has no level. A
// receipt of a verdict the node sent says that it is the node's.

import { VERDICT, serverVerdict } from '/lib/verdictText.js';

export const RECEIPT_VERSION = '1';

const PROOF_LEVELS = new Set(['L1', 'L2', 'L3', 'L4']);
const isProofLevel = (s) => PROOF_LEVELS.has(String(s || '').trim().toUpperCase());
const isL4 = (s) => String(s || '').trim().toUpperCase() === 'L4';
const hasL4 = (s) => String(s || '').toUpperCase().includes('L4');

/**
 * buildReceiptFromVerifier builds a receipt from the result of the package check
 * ({ passed, checks: [{name, passed, detail?, error?}] }). It is "partial" and
 * has no level: a level in opts is not taken, because nothing here earned one.
 * @param {{passed:boolean, checks:Array}} result
 * @param {object} opts subject/artifacts/verification context
 */
export function buildReceiptFromVerifier(result, opts = {}) {
  const checks = (result && result.checks) || [];
  const intact = !!(result && result.passed) && checks.length > 0;
  const warnings = [];
  for (const c of checks) {
    if (c && c.passed === false) warnings.push(`check failed: ${c.name}${c.detail || c.error ? ' — ' + (c.detail || c.error) : ''}`);
  }
  return receipt({
    status: intact ? 'partial' : 'failed',
    summary: intact ? VERDICT.intact : checks.length ? VERDICT.broken : VERDICT.nothing,
    label: '', nodeTrusted: false, warnings,
  }, { verifier: 'Nexus package check', ...opts });
}

/** buildReceiptFromServer builds a receipt of a verdict that the node sent: the level it reports is in the sentence, and is not the receipt's own. */
export function buildReceiptFromServer(level, opts = {}) {
  return receipt({ status: 'partial', summary: serverVerdict(level), label: VERDICT.server, nodeTrusted: true, warnings: [] }, { verifier: 'the node', ...opts });
}

function receipt({ status, summary, label, nodeTrusted, warnings }, opts) {
  return {
    version: RECEIPT_VERSION,
    subject: { type: opts.subjectType || (opts.intentId ? 'intent' : 'evidence'), id: opts.subjectId || opts.intentId || opts.evidenceId || '' },
    summary,
    status,
    assurance: { proofLevel: '', governanceLevel: '', label, nodeTrusted, l0Verified: false, replayVerified: false, witnessQuorumVerified: false },
    artifacts: {
      intentId: opts.intentId || '',
      planId: opts.planId || '',
      outcomeId: opts.outcomeId || '',
      evidenceId: opts.evidenceId || '',
      anchorTx: opts.anchorTx || '',
    },
    verification: {
      verifiedAt: opts.verifiedAt || '',
      verifier: opts.verifier || '',
      command: opts.command || '',
      network: opts.network || '',
    },
    warnings,
    detailsRef: opts.detailsRef || '',
  };
}

/** validateReceipt returns the fail-closed violations (empty = valid). */
export function validateReceipt(r) {
  const errs = [];
  if (!r) return ['nil receipt'];
  if (r.version !== RECEIPT_VERSION) errs.push(`unsupported version ${r.version}`);
  if (!['intent', 'evidence', 'release', 'metamask_acceptance'].includes(r.subject && r.subject.type)) {
    errs.push(`invalid subject.type ${r.subject && r.subject.type}`);
  }
  if (!['verified', 'partial', 'failed'].includes(r.status)) errs.push(`invalid status ${r.status}`);
  const a = r.assurance || {};
  if (typeof a.nodeTrusted !== 'boolean') errs.push('assurance.nodeTrusted is required');
  const positive = a.l0Verified || a.replayVerified || a.witnessQuorumVerified || isProofLevel(a.proofLevel);
  if (r.status === 'verified' && !positive) errs.push('status verified but no verification check passed');
  if (isL4(a.proofLevel) && !a.l0Verified) errs.push('proofLevel L4 without l0Verified');
  if (hasL4(a.label) && !a.l0Verified) errs.push('label claims L4 without l0Verified');
  if (a.l0Verified) {
    if (!(r.verification && String(r.verification.network).trim())) errs.push('l0Verified without a verification.network');
    if (!(r.verification && String(r.verification.command).trim())) errs.push('l0Verified without a verification.command');
  }
  if (a.witnessQuorumVerified && !a.l0Verified) errs.push('witnessQuorumVerified without l0Verified');
  const art = r.artifacts || {};
  if (r.subject && r.subject.type === 'intent' && art.intentId && r.subject.id && art.intentId !== r.subject.id) {
    errs.push('subject.id conflicts with artifacts.intentId');
  }
  return errs;
}

/** trustText says whom a receipt's reader trusts. Only a receipt that says "verified" may say nobody. */
function trustText(r) {
  const a = (r && r.assurance) || {};
  if (a.nodeTrusted !== false) return VERDICT.server;
  return r.status === 'verified' ? 'no node trust required' : VERDICT.notShown;
}

/** receiptBadges maps a receipt to the shared UI badge set. */
export function receiptBadges(r) {
  const a = (r && r.assurance) || {};
  const net = r && r.verification && r.verification.network;
  return {
    status: r ? r.status : 'failed',
    assurance: a.label || '(none)',
    badges: [
      { name: 'node trust', text: trustText(r), on: !!r && r.status === 'verified' && a.nodeTrusted === false },
      { name: 'L0', text: a.l0Verified ? `confirmed${net ? ' on ' + net : ''}` : 'not checked (offline)', on: !!a.l0Verified },
      { name: 'replay', text: a.replayVerified ? 'reproduced' : 'not reproduced', on: !!a.replayVerified },
      { name: 'witness', text: a.witnessQuorumVerified ? 'verified' : 'not required', on: !!a.witnessQuorumVerified },
    ],
  };
}

/** renderReceiptText renders the friendly text form (parity with the CLI). */
export function renderReceiptText(r) {
  const head = r.status === 'verified' ? 'VERIFIED' : r.status === 'partial' ? VERDICT.partialHeadline : 'NOT VERIFIED';
  const a = r.assurance || {};
  const net = r.verification && r.verification.network;
  const lines = [
    head, '',
    `Assurance: ${a.label || '(none)'}`,
    `Trusts Infrix node: ${a.nodeTrusted ? 'yes' : r.status === 'verified' ? 'no' : 'not shown by this check'}`,
    `L0 anchor: ${a.l0Verified ? `confirmed${net ? ' on ' + net : ''}` : 'not checked (offline)'}`,
    `Replay: ${a.replayVerified ? 'reproduced' : 'not reproduced'}`,
    `Witness quorum: ${a.witnessQuorumVerified ? 'verified' : 'not required'}`,
  ];
  if (r.warnings && r.warnings.length) {
    lines.push('', 'Warnings:');
    for (const w of r.warnings) lines.push(`  - ${w}`);
  }
  return lines.join('\n') + '\n';
}
