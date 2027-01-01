// Nexus — guided-mode assurance wording (adoption-04).
//
// One place that turns the result of the browser's package check into plain
// language. The check shows that a package is intact and gives no level: the
// sentences are in lib/verdictText.js.

import { VERDICT } from '/lib/verdictText.js';

function findCheck(result, names) {
  if (!result || !Array.isArray(result.checks)) return null;
  for (const c of result.checks) {
    const n = String(c && c.name ? c.name : '').toLowerCase();
    if (names.some((x) => n === x || n.includes(x))) return c;
  }
  return null;
}

/**
 * assuranceSummary maps a check result to a plain-language verdict.
 * @returns {{intact:boolean, headline:string, level:string, detail:string,
 *            nodeTrust:string, l0:string, replay:string, witness:string}}
 */
export function assuranceSummary(result) {
  const replayCheck = findCheck(result, ['replay']);
  const witnessCheck = findCheck(result, ['witness']);
  const intact = !!result && result.passed === true && Array.isArray(result.checks) && result.checks.length > 0;
  return {
    intact,
    headline: intact ? VERDICT.intactHeadline : VERDICT.brokenHeadline,
    level: VERDICT.noLevel,
    detail: intact ? VERDICT.intact : VERDICT.broken,
    nodeTrust: 'not shown by this check',
    l0: 'not checked here',
    replay: replayCheck
      ? (replayCheck.passed ? 'Deterministic replay reproduced the outcome' : 'Replay attempted but did not reproduce')
      : 'not checked here',
    witness: witnessCheck
      ? (witnessCheck.passed ? 'Independent witness attested' : 'Witness present but not valid')
      : 'not checked here',
  };
}
