// Nexus — a proof verified in this page by the verifier itself (web/verifier/verifier.js, the Go verifier of `infrix verify`). Unlike the package check in
// portableVerifier.js it gives a verdict and a level, so this is the one place of the page where a proof may be called verified: when the report says so.

/** Run the verifier over the text of a proof file. It is read only now: the file is about 8 MB. */
export async function runVerifier(text, { pinFile = '', load = () => import('/verifier/verifier.js') } = {}) {
  const { verifyProof } = await load();
  return verifyProof(text, pinFile ? { l0PinFile: pinFile } : {});
}

const named = (checks, status) => (checks || []).filter((c) => c.status === status).map((c) => (c.detail ? `${c.name}: ${c.detail}` : c.name));

/**
 * What a report of the verifier may be called: { status: 'verified' | 'intact' | 'failed', headline, summary, details }.
 * @param {object} report the verifier's own report
 * @param {boolean} ownPin whether the reader passed the pin file of a local run
 */
export function verifierVerdict(report, ownPin = false) {
  const r = report || {};
  const level = r.tier || `${r.proofLevel || 'L0'}/${r.governanceLevel || 'ungoverned'}`;
  const against = ownPin ? "the pin file you passed, which is a local run's own network and never Kermit" : "Kermit's pin, which the verifier holds";
  if (r.verified === true) {
    return {
      status: 'verified',
      headline: `VERIFIED — ${level}`,
      summary: `The verifier ran in this page. It checked the signatures, decided the policies again and held the Accumulate proofs in the package against ${against}.`,
      details: named(r.checks, 'skip'),
    };
  }
  if (r.intact === true) {
    return {
      status: 'intact',
      headline: 'INTACT, NOT VERIFIED',
      summary: `The hashes match and the parts agree, but nothing outside the package bears it out: the verifier held it against ${against}. ` +
        'Pass the pin file of the run, or run infrix verify <file> --l0 <accumulate-endpoint>.',
      details: named(r.checks, 'skip'),
    };
  }
  return { status: 'failed', headline: 'NOT VERIFIED', summary: 'The verifier ran in this page and refused the package. Do not rely on it.', details: named(r.checks, 'fail') };
}
