// Runs the shipped WebAssembly verifier over the packages on stdin, a JSON array of { pkg, opts } with both as JSON text, and prints the reports as an array of
// JSON texts. infrix-core's pkg/nexus/wasm_verifier_test.go compares them with the Go verifier's, byte for byte.
import { startVerifier } from '../../verifier/verifier.js';

const chunks = [];
for await (const c of process.stdin) chunks.push(c);
const asked = JSON.parse(Buffer.concat(chunks).toString('utf8'));
const verify = await startVerifier();
process.stdout.write(JSON.stringify(asked.map(({ pkg, opts }) => verify(pkg, opts))), () => process.exit(0));
