// Nexus — the verifier itself, in the browser. This is the Go verifier of `infrix verify` (github.com/opendlt/infrix-verify, verifykit.VerifyJSON) compiled to
// WebAssembly, so there is no second implementation that could answer otherwise. It checks the signatures, decides the policies again and reads the embedded
// Accumulate proofs; it has no network, so an anchor that the package does not prove by itself is "not checked".
//
// The file is run only when its SHA-256 is the one in manifest.js, which infrix-core's scripts/build-verify-wasm.mjs writes with it. manifest.js also names the
// infrix-verify commit, and a test in infrix-core holds it to the commit that core pins.

import './wasm_exec.js'; // Go's own runtime shim: defines globalThis.Go
import { MANIFEST } from './manifest.js';

export { MANIFEST };

/** The file that was read is not the verifier this package was built with. It was not run. */
export class VerifierFileError extends Error {
  constructor(message) {
    super(message);
    this.name = 'VerifierFileError';
    this.code = 'VERIFIER_FILE_MISMATCH';
  }
}

const WASM = new URL('./infrix-verify.wasm', import.meta.url);

async function readWasm(source) {
  if (source instanceof Uint8Array) return source;
  const url = source ? new URL(source, import.meta.url) : WASM;
  if (url.protocol === 'file:') {
    const { readFile } = await import('node:fs/promises');
    return new Uint8Array(await readFile(url));
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`the verifier file could not be read: ${url} answered ${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
}

async function sha256Hex(bytes) {
  const subtle = globalThis.crypto?.subtle;
  if (subtle) return Array.from(new Uint8Array(await subtle.digest('SHA-256', bytes)), (b) => b.toString(16).padStart(2, '0')).join('');
  if (typeof process !== 'undefined' && process.versions?.node) {
    const { createHash } = await import('node:crypto');
    return createHash('sha256').update(bytes).digest('hex');
  }
  throw new VerifierFileError('the verifier file was not run: this page has no SHA-256 to check it with (a page needs https or localhost)');
}

/** Read, check and start the verifier. `source` is the file's bytes or its address; without one it is the file beside this module. */
export async function startVerifier(source) {
  const bytes = await readWasm(source);
  const got = await sha256Hex(bytes);
  if (got !== MANIFEST.wasmSha256) {
    throw new VerifierFileError(`the verifier file was not run: its SHA-256 is ${got}, and this package was built with ${MANIFEST.wasmSha256}`);
  }
  const go = new globalThis.Go();
  const { instance } = await WebAssembly.instantiate(bytes, go.importObject);
  go.run(instance); // resolves only when the program ends, which it does not
  const run = globalThis.infrixVerify;
  if (typeof run !== 'function') throw new Error('the verifier did not start');
  delete globalThis.infrixVerify;
  return (packageJSON, optionsJSON = '') => {
    const out = run(packageJSON, optionsJSON);
    if (typeof out !== 'string') throw out instanceof Error ? out : new Error('the verifier gave no report');
    return out;
  };
}

let shared;

/**
 * The report of the Go verifier over a portable proof package, as its JSON text. A package given as text is verified as it stands. One given as an object has
 * already been read by JSON.parse, which rounds a whole number past 2^53.
 */
export async function verifyProofJSON(pkg, options = {}) {
  shared ??= startVerifier().catch((e) => { shared = undefined; throw e; });
  const run = await shared;
  return run(typeof pkg === 'string' ? pkg : JSON.stringify(pkg), JSON.stringify(options));
}

/** The same report, read. */
export async function verifyProof(pkg, options = {}) {
  return JSON.parse(await verifyProofJSON(pkg, options));
}
