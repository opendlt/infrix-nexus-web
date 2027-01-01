// Nexus — what a verdict may say. Every sentence about the trust behind a result is here, once, so no view can say more than was checked.
//
// The check that runs in the browser (portableVerifier.js) recomputes the package's hashes and compares its parts. Anybody can write a package that passes it:
// it checks no signature, decides no policy again and does not look for the anchor. So it gives no level, and nothing it passes is called verified. A verdict
// that a node sent is named as the node's. Only `infrix verify` gives a level.

export const VERDICT = Object.freeze({
  intactHeadline: 'Package intact',
  intact: 'The package is intact: its hashes match and its parts agree. Approval signatures, policy decisions and the anchor were not checked here; run infrix verify.',
  brokenHeadline: 'Package not intact',
  broken: 'The package is not intact: a hash does not match, or its parts disagree. Do not rely on it.',
  nothing: 'Nothing was checked.',
  badReceipt: 'The receipt contradicts itself. Do not rely on it.',
  failedReceipt: 'The receipt states that its check failed.',
  partialHeadline: 'PARTLY CHECKED',
  noLevel: 'No assurance level: only infrix verify gives one',
  notShown: 'node trust: not shown by this check',
  server: "the node's own check",
  story: "the story's own statement, not checked here",
});

/** A verdict that the node sent, with the level it reports. */
export function serverVerdict(level) {
  return `The node reports ${level || 'no level'}. That is ${VERDICT.server}; run infrix verify to check it yourself.`;
}

/** A receipt or a story that somebody handed over, with the level it states. */
export function statedVerdict(level) {
  return `It states ${level || 'no level'}. That was not checked here; run infrix verify on its proof.`;
}

/** What a verification endpoint answered about the L0 anchor. */
export function endpointVerdict(confirmed, network) {
  return `The verification endpoint reports the L0 anchor ${confirmed ? 'confirmed' : 'not confirmed'}${network ? ' on ' + network : ''}. That is the endpoint's own check.`;
}

/** A transaction with the anchor's id was found. That does not show that it anchors this package. */
export function anchorSeen(network) {
  return `A transaction with this id is on ${network}. It was not compared with this package; run infrix verify --l0.`;
}
