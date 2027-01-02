// Nexus — the button of the Verify page that runs the verifier itself over the file that was dropped there, with the pin file of a local run when the reader
// has one. What the answer may be called is in lib/verifierRun.js.

import { elt, setAttrs } from '/lib/uxDom.js';
import { runVerifier, verifierVerdict } from '/lib/verifierRun.js';

const CLASS = { verified: 'verify-pass', intact: 'verify-warn', failed: 'verify-fail' };

/**
 * @param {HTMLElement} host where the panel goes
 * @param {string} text the proof file as it was read, so that no number in it is rounded
 * @param {(text: string, opts: object) => Promise<object>} [run] the verifier
 */
export function mountVerifierPanel(host, text, run = runVerifier) {
  const panel = elt('div', 'prove-verifier');
  const button = elt('button', 'verify-btn prove-run-verifier', 'Run the verifier in this page');
  setAttrs(button, { type: 'button' });
  const label = elt('label', 'prove-pin-label', 'Pin file of a local run (pin.local-embedded.json), if you have one: ');
  const pin = elt('input');
  setAttrs(pin, { type: 'file', accept: 'application/json,.json' });
  label.appendChild(pin);
  const answer = elt('div', 'prove-verifier-answer');
  setAttrs(answer, { role: 'status' });
  for (const n of [button, label, answer]) panel.appendChild(n);
  host.appendChild(panel);

  const show = (cls, headline, summary, details = []) => {
    answer.replaceChildren();
    answer.appendChild(elt('div', 'verify-summary ' + cls, headline));
    answer.appendChild(elt('p', 'prove-verifier-summary', summary));
    if (details.length === 0) return;
    const list = elt('ul', 'prove-verifier-details');
    for (const d of details) list.appendChild(elt('li', null, d));
    answer.appendChild(list);
  };

  const verify = async () => {
    button.disabled = true;
    show('verify-warn', 'The verifier runs…', 'It is read once, about 8 MB, and nothing leaves this page.');
    try {
      const file = pin.files && pin.files[0];
      const v = verifierVerdict(await run(text, { pinFile: file ? await file.text() : '' }), !!file);
      show(CLASS[v.status], v.headline, v.summary, v.details);
    } catch (err) {
      show('verify-fail', 'NOT VERIFIED', 'The verifier gave no report: ' + (err.message || err));
    }
    button.disabled = false;
  };
  button.addEventListener('click', verify);
  return { panel, verify };
}
