// Run only these isolated practice tests: go test -race test-review-practice_test.go
package practice

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http/httptest"
	"sync"
	"testing"
	"time"
)

type myErr struct{}

func (*myErr) Error() string { return "example" }

func TestErrorWrapping(t *testing.T) {
	sentinel := errors.New("missing")
	if !errors.Is(fmt.Errorf("load: %w", sentinel), sentinel) {
		t.Fatal("verb w must wrap")
	}
	if errors.Is(fmt.Errorf("load: %v", sentinel), sentinel) {
		t.Fatal("verb v must not wrap")
	}
}
func TestTypedNil(t *testing.T) {
	var e *myErr
	var err error = e
	if err == nil {
		t.Fatal("typed nil inside interface is nonnil")
	}
	err = nil
	if err != nil {
		t.Fatal("explicit nil must be nil")
	}
}
func TestJSONFields(t *testing.T) {
	type user struct {
		name     string
		Count    int  `json:"count,omitempty"`
		Explicit *int `json:"explicit,omitempty"`
	}
	p := 0
	out, err := json.Marshal(user{name: "example", Explicit: &p})
	if err != nil {
		t.Fatal(err)
	}
	if string(out) != "{\"explicit\":0}" {
		t.Fatalf("unexpected JSON: %s", out)
	}
}
func TestContextCancel(t *testing.T) {
	started := make(chan struct{})
	done := make(chan error, 1)
	ctx, cancel := context.WithCancel(context.Background())
	t.Cleanup(cancel)
	go func() { close(started); <-ctx.Done(); done <- ctx.Err() }()
	<-started
	cancel()
	select {
	case err := <-done:
		if !errors.Is(err, context.Canceled) {
			t.Fatal(err)
		}
	case <-time.After(time.Second):
		t.Fatal("worker didn't stop")
	}
}
func TestHTTPFinalStatus(t *testing.T) {
	r := httptest.NewRecorder()
	r.WriteHeader(200)
	r.WriteHeader(500)
	if r.Result().StatusCode != 200 {
		t.Fatal("first status is final")
	}
}
func TestQuotaInvariant(t *testing.T) {
	var mu sync.Mutex
	remaining, success := 10, 0
	started := make(chan struct{})
	var wg sync.WaitGroup
	for i := 0; i < 20; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			<-started
			mu.Lock()
			defer mu.Unlock()
			if remaining > 0 {
				remaining--
				success++
			}
		}()
	}
	close(started)
	wg.Wait()
	if success != 10 || remaining != 0 || success+remaining != 10 {
		t.Fatalf("success %d remaining %d", success, remaining)
	}
}
func TestCleanupAfterSubtest(t *testing.T) {
	cleaned := false
	t.Run("resource", func(t *testing.T) { t.Cleanup(func() { cleaned = true }) })
	if !cleaned {
		t.Fatal("cleanup did not run")
	}
}
