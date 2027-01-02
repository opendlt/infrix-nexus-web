/** Which infrix-verify commit the verifier beside this file was built from, and the SHA-256 it must have to be run. */
export interface VerifierManifest {
  readonly module: string;
  readonly version: string;
  readonly goVersion: string;
  readonly wasmSha256: string;
  readonly wasmBytes: number;
}
export const MANIFEST: VerifierManifest;

/** What the relying party passes. Nothing here is read from the package. */
export interface VerifierInput {
  /** The network whose pin the verifier holds itself, such as "kermit". */
  l0Network?: string;
  /** The text of the pin file that a local run wrote, `pin.local-embedded.json`. It also names the account and the page, so it stands alone. */
  l0PinFile?: string;
  /** The pin of a network, as the verifier's own pin format. */
  l0Pin?: object;
  governanceAccount?: string;
  governancePage?: string;
  /** The least tier, such as "L4/G2". */
  require?: string;
}

/** The file that was read is not the verifier this package was built with. It was not run. */
export class VerifierFileError extends Error {
  readonly code: 'VERIFIER_FILE_MISMATCH';
}

/** Read, check and start a verifier of your own. Without a source it is the file beside this module. */
export function startVerifier(source?: Uint8Array | string): Promise<(packageJSON: string, optionsJSON?: string) => string>;

/** The report of the Go verifier, as its JSON text. Pass the package as the text of its file: JSON.parse rounds a whole number past 2^53. */
export function verifyProofJSON(pkg: string | object, options?: VerifierInput): Promise<string>;

/** The same report, read. */
export function verifyProof(pkg: string | object, options?: VerifierInput): Promise<Record<string, unknown>>;
