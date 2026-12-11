package agents

import (
	"bufio"
	"context"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"roleprep/internal/api"
	"roleprep/internal/tools"
	"strings"
	"testing"
	"testing/synctest"
	"time"
)

func TestNonStreamingCompletionTimeout(t *testing.T) {
	for _, tc := range []struct {
		name     string
		delay    time.Duration
		wantCode string
	}{
		{"slow answer", 100 * time.Second, ""},
		{"generation timeout", RequestTimeout + time.Second, "PROVIDER_TIMEOUT"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				client := SafeHTTPClient()
				t.Cleanup(client.CloseIdleConnections)
				transport := client.Transport.(*http.Transport)
				transport.DisableKeepAlives = true
				done := make(chan struct{})
				defer func() { <-done }()
				// Exercise the real HTTP transport and header/client deadlines using
				// an in-memory connection, so no real network or clock delay is needed.
				transport.DialTLSContext = func(context.Context, string, string) (net.Conn, error) {
					local, remote := net.Pipe()
					go func() {
						defer remote.Close()
						defer close(done)
						req, err := http.ReadRequest(bufio.NewReader(remote))
						if err != nil {
							return
						}
						_, _ = io.Copy(io.Discard, req.Body)
						_ = req.Body.Close()
						time.Sleep(tc.delay)
						body := `{"choices":[{"message":{"content":"complete answer"}}]}`
						_, _ = fmt.Fprintf(remote, "HTTP/1.1 200 OK\r\nContent-Length: %d\r\nConnection: close\r\n\r\n%s", len(body), body)
					}()
					return local, nil
				}
				completion, err := (HTTPProvider{Client: client}).Complete(context.Background(), api.Provider{Domain: "example.com"}, "private-key", "model", []Message{{Role: "user", Content: "question"}})
				if tc.wantCode == "" {
					if err != nil || completion.Content != "complete answer" {
						t.Fatalf("slow completion = %+v, %v", completion, err)
					}
				} else {
					assertErrorCode(t, err, tc.wantCode)
				}
			})
		})
	}
}

type roundTripFunc func(*http.Request) (*http.Response, error)

func (f roundTripFunc) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

type failingBody struct{ err error }

func (b failingBody) Read([]byte) (int, error) { return 0, b.err }
func (b failingBody) Close() error             { return nil }

func assertErrorCode(t *testing.T, err error, want string) {
	t.Helper()
	var appErr *tools.AppError
	if !errors.As(err, &appErr) || appErr.Code != want {
		t.Fatalf("error = %v, want %s", err, want)
	}
	if strings.Contains(err.Error(), "private-key") {
		t.Fatal("error leaked credentials")
	}
}

func TestProviderNetworkErrors(t *testing.T) {
	for _, tc := range []struct {
		name string
		err  error
		want string
	}{
		{"deadline", context.DeadlineExceeded, "PROVIDER_TIMEOUT"},
		{"cancelled", context.Canceled, "REQUEST_CANCELLED"},
		{"connection", errors.New("private-key: connection failed"), "PROVIDER_UNREACHABLE"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			p := HTTPProvider{Client: &http.Client{Transport: roundTripFunc(func(*http.Request) (*http.Response, error) { return nil, tc.err })}}
			_, err := p.Complete(context.Background(), api.Provider{Domain: "example.com"}, "private-key", "model", nil)
			assertErrorCode(t, err, tc.want)
		})
	}
	for _, err := range []error{context.DeadlineExceeded, context.Canceled} {
		p := HTTPProvider{Client: &http.Client{Transport: roundTripFunc(func(*http.Request) (*http.Response, error) {
			return &http.Response{StatusCode: 200, Body: failingBody{err: err}, Header: http.Header{}}, nil
		})}}
		_, got := p.Complete(context.Background(), api.Provider{Domain: "example.com"}, "private-key", "model", nil)
		want := "PROVIDER_TIMEOUT"
		if errors.Is(err, context.Canceled) {
			want = "REQUEST_CANCELLED"
		}
		assertErrorCode(t, got, want)
	}
}

func TestOpenCodeStreamingCompletion(t *testing.T) {
	p := HTTPProvider{Client: &http.Client{Transport: roundTripFunc(func(*http.Request) (*http.Response, error) {
		stream := ": keepalive\n\n" +
			"data: {\"choices\":[{\"index\":0,\"delta\":{\"role\":\"assistant\",\"reasoning_content\":\"private reasoning\"}}]}\n\n" +
			"data: {\"choices\":[{\"index\":0,\"delta\":{\"content\":\"## 建議\"}}]}\r\n\r\n" +
			"data: {\"choices\":[{\"index\":0,\"delta\":{\"content\":\"回答\"}},{\"index\":1,\"delta\":{\"content\":\"other choice\"}}]}\n\n" +
			"data: {\"choices\":[],\"usage\":{\"prompt_tokens\":4,\"completion_tokens\":5,\"total_tokens\":9}}\n\n" +
			"data: [DONE]\n\n"
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(stream)), Header: http.Header{"Content-Type": {"text/event-stream; charset=utf-8"}}}, nil
	})}}
	out, err := p.Complete(context.Background(), api.Provider{Type: "openCode", Domain: "example.com"}, "private-key", "model", nil)
	if err != nil || out.Content != "## 建議回答" || out.Usage == nil || *out.Usage.InputTokens != 4 || *out.Usage.OutputTokens != 5 || *out.Usage.TotalTokens != 9 {
		t.Fatalf("completion = %+v, error = %v", out, err)
	}
}

func TestChatStreamRejectsIncompleteAnswers(t *testing.T) {
	for _, stream := range []string{
		"data: {\"choices\":[{\"delta\":{\"content\":\"partial answer\"}}]}\n\n",
		"data: invalid json\n\ndata: [DONE]\n\n",
		"data: {\"error\":{\"message\":\"private-key\"}}\n\ndata: [DONE]\n\n",
		"data: " + strings.Repeat("x", 2*1024*1024) + "\n\ndata: [DONE]\n\n",
	} {
		if _, err := readChatStream(strings.NewReader(stream)); err == nil || strings.Contains(err.Error(), "private-key") {
			t.Fatalf("stream error = %v", err)
		}
	}
	for _, err := range []error{context.DeadlineExceeded, context.Canceled} {
		_, got := readChatStream(failingBody{err: err})
		want := "PROVIDER_TIMEOUT"
		if errors.Is(err, context.Canceled) {
			want = "REQUEST_CANCELLED"
		}
		assertErrorCode(t, got, want)
	}
}
