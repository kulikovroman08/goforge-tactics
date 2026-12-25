// Run with go run test-http-conditional.go. Uses the real net/http ServeContent
// conditional request processing through httptest; does not mutate any resource.
package main

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"time"
)

func main() {
	checks := 0
	for _, c := range []struct {
		method, header, current, sent string
		want                          int
	}{
		{"PUT", "If-Match", "2", "1", 412},
		{"PUT", "If-Match", "3", "3", 200}, // precondition passes in ServeContent fixture
		{"PUT", "If-Match", "4", "3", 412},
		{"PUT", "If-Match", "5", "5", 200},
		{"GET", "If-None-Match", "4", "3", 200},
		{"GET", "If-None-Match", "4", "4", 304},
		{"GET", "If-None-Match", "6", "5", 200},
		{"GET", "If-None-Match", "6", "6", 304},
	} {
		req := httptest.NewRequest(c.method, "http://example.test/resource", nil)
		req.Header.Set(c.header, fmt.Sprintf("%q", c.sent))
		rr := httptest.NewRecorder()
		rr.Header().Set("ETag", fmt.Sprintf("%q", c.current))
		http.ServeContent(rr, req, "resource.txt", time.Time{}, strings.NewReader("representation"))
		if rr.Code != c.want {
			panic(fmt.Sprintf("%s %s current=%s sent=%s: %d != %d", c.method, c.header, c.current, c.sent, rr.Code, c.want))
		}
		if c.want == 304 && rr.Body.Len() != 0 {
			panic("304 must not contain representation")
		}
		checks++
	}
	fmt.Printf("PASS: %d real Go net/http conditional request checks (ServeContent fixture, not a PUT write)\n", checks)
}
