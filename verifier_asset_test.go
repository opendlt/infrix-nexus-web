// Copyright 2026 The Infrix Authors
//
// Use of this source code is governed by an MIT-style
// license that can be found in the LICENSE file or at
// https://opensource.org/licenses/MIT.

package nexusweb

import (
	"crypto/sha256"
	"fmt"
	"net/http/httptest"
	"strings"
	"testing"
)

// The verifier a page runs is served as WebAssembly, and it is the file the manifest beside it names: a page refuses another one, so a tree with a file that is not its
// manifest's would have a verify button that never answers.
func TestTheVerifierFileIsServedAsWebAssembly(t *testing.T) {
	served := func(at string) *httptest.ResponseRecorder {
		w := httptest.NewRecorder()
		StaticHandler().ServeHTTP(w, httptest.NewRequest("GET", at, nil))
		return w
	}
	file, manifest := served("/verifier/infrix-verify.wasm"), served("/verifier/manifest.js")
	if got := file.Header().Get("Content-Type"); got != "application/wasm" {
		t.Errorf("the verifier is served as %q", got)
	}
	if sum := fmt.Sprintf("%x", sha256.Sum256(file.Body.Bytes())); !strings.Contains(manifest.Body.String(), `"wasmSha256": "`+sum+`"`) {
		t.Errorf("the manifest does not name the file's SHA-256 %s", sum)
	}
}
