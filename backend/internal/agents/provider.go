package agents

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"github.com/google/uuid"
	"io"
	"log"
	"net"
	"net/http"
	"net/netip"
	"net/url"
	"regexp"
	"roleprep/internal/api"
	"roleprep/internal/tools"
	"strings"
	"time"
)

type Message struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}
type Completion struct {
	Content string
	Usage   *api.Usage
}
type ProviderClient interface {
	Verify(context.Context, api.Provider, string) error
	Complete(context.Context, api.Provider, string, string, []Message) (Completion, error)
}
type HTTPProvider struct{ Client *http.Client }

// Non-streaming providers may not send headers until the full answer is ready.
const RequestTimeout = 3 * time.Minute

func IsPublicIP(ip net.IP) bool {
	a, ok := netip.AddrFromSlice(ip)
	if !ok {
		return false
	}
	a = a.Unmap()
	if !a.IsGlobalUnicast() || a.IsPrivate() || a.IsLoopback() || a.IsLinkLocalUnicast() {
		return false
	}
	for _, s := range []string{"0.0.0.0/8", "100.64.0.0/10", "192.0.0.0/24", "192.0.2.0/24", "198.18.0.0/15", "198.51.100.0/24", "203.0.113.0/24", "240.0.0.0/4", "2001:db8::/32"} {
		if netip.MustParsePrefix(s).Contains(a) {
			return false
		}
	}
	return true
}
func SafeHTTPClient() *http.Client {
	transport := &http.Transport{Proxy: nil, ResponseHeaderTimeout: RequestTimeout, DialContext: func(ctx context.Context, network, address string) (net.Conn, error) {
		host, port, err := net.SplitHostPort(address)
		if err != nil || port != "443" {
			return nil, fmt.Errorf("unsupported destination")
		}
		ips, err := net.DefaultResolver.LookupIPAddr(ctx, host)
		if err != nil {
			return nil, fmt.Errorf("cannot resolve provider")
		}
		if len(ips) == 0 {
			return nil, fmt.Errorf("cannot resolve provider")
		}
		for _, ip := range ips {
			if !IsPublicIP(ip.IP) {
				return nil, fmt.Errorf("provider destination is not public")
			}
		}
		var last error
		for _, ip := range ips {
			conn, e := (&net.Dialer{Timeout: 10 * time.Second}).DialContext(ctx, network, net.JoinHostPort(ip.IP.String(), port))
			if e == nil {
				return conn, nil
			}
			last = e
		}
		return nil, last
	}}
	return &http.Client{Timeout: RequestTimeout, Transport: transport, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
}

func requestError(err error) error {
	if errors.Is(err, context.Canceled) {
		return tools.Bad("REQUEST_CANCELLED", "The request was cancelled.")
	}
	var timeout net.Error
	if errors.Is(err, context.DeadlineExceeded) || (errors.As(err, &timeout) && timeout.Timeout()) {
		return tools.Bad("PROVIDER_TIMEOUT", "The provider took too long to respond. Try again or choose a faster model in Settings.")
	}
	return nil
}

var domainLabel = regexp.MustCompile(`^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$`)

func NormalizeDomain(input string) (string, error) {
	s := strings.TrimSpace(input)
	if strings.Contains(s, "://") {
		u, e := url.Parse(s)
		if e != nil || u.Host == "" || (u.Scheme != "https" && u.Scheme != "http") || u.Port() != "" || u.User != nil {
			return "", tools.Bad("INVALID_DOMAIN", "Enter a provider domain without credentials or a port.")
		}
		s = u.Hostname()
	} else if strings.ContainsAny(s, "/:?#@ \\ \t\n") {
		return "", tools.Bad("INVALID_DOMAIN", "Enter a provider domain, for example api.openai.com.")
	}
	s = strings.ToLower(strings.Trim(s, "."))
	labels := strings.Split(s, ".")
	if len(labels) < 2 || len(s) > 253 || net.ParseIP(s) != nil {
		return "", tools.Bad("INVALID_DOMAIN", "Enter a valid public provider domain.")
	}
	for _, l := range labels {
		if !domainLabel.MatchString(l) {
			return "", tools.Bad("INVALID_DOMAIN", "Enter a valid public provider domain.")
		}
	}
	return s, nil
}
func paths(typ string) (string, string) {
	switch typ {
	case "chatGPT":
		return "/v1/responses", "/v1/models"
	case "openRouter":
		return "/api/v1/chat/completions", "/api/v1/key"
	case "openCode":
		return "/inference/go/openai/v1/chat/completions", "/inference/go/v1/usage"
	case "deepSeek":
		return "/chat/completions", "/models"
	default:
		return "/v1/chat/completions", "/v1/models"
	}
}
func (p HTTPProvider) request(ctx context.Context, provider api.Provider, key, method, path string, body any) ([]byte, error) {
	var reader io.Reader
	if body != nil {
		b, e := json.Marshal(body)
		if e != nil {
			return nil, e
		}
		reader = strings.NewReader(string(b))
	}
	req, e := http.NewRequestWithContext(ctx, method, "https://"+provider.Domain+path, reader)
	if e != nil {
		return nil, tools.Bad("PROVIDER_REQUEST_FAILED", "Could not create provider request.")
	}
	req.Header.Set("Authorization", "Bearer "+key)
	req.Header.Set("Accept", "application/json")
	if provider.Type == "openCode" {
		req.Header.Set("User-Agent", "RolePrep")
		if method == http.MethodPost {
			req.Header.Set("Accept", "text/event-stream")
			// Each completion is an independent, single-turn conversation.
			req.Header.Set("x-opencode-session", uuid.NewString())
		}
	}
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	resp, e := p.Client.Do(req)
	if e != nil {
		log.Printf("Provider %s request failed: %s", provider.Type, strings.ReplaceAll(e.Error(), key, "[redacted]"))
		if err := requestError(e); err != nil {
			return nil, err
		}
		return nil, tools.Bad("PROVIDER_UNREACHABLE", "Could not reach the provider. Check its public domain and your connection.")
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		switch resp.StatusCode {
		case 401, 403:
			return nil, tools.Bad("PROVIDER_UNAUTHORIZED", "The provider rejected this API key or model access.")
		case 429:
			return nil, tools.Bad("PROVIDER_RATE_LIMITED", "The provider rate limit was reached. Try again later.")
		default:
			return nil, tools.Bad("PROVIDER_REQUEST_FAILED", fmt.Sprintf("The provider returned HTTP %d.", resp.StatusCode))
		}
	}
	if strings.HasPrefix(resp.Header.Get("Content-Type"), "text/event-stream") {
		return readChatStream(resp.Body)
	}
	b, e := io.ReadAll(io.LimitReader(resp.Body, 2*1024*1024+1))
	if err := requestError(e); err != nil {
		return nil, err
	}
	if e != nil || len(b) > 2*1024*1024 {
		return nil, tools.Bad("INVALID_PROVIDER_RESPONSE", "Provider response could not be read.")
	}
	return b, nil
}
func (p HTTPProvider) Verify(ctx context.Context, provider api.Provider, key string) error {
	_, verify := paths(provider.Type)
	var body any
	method := "GET"
	if provider.Type == "nvidia" {
		if len(provider.Models) == 0 {
			return tools.Bad("MODEL_UNAVAILABLE", "No supported verification model is configured.")
		}
		verify = "/v1/chat/completions"
		method = "POST"
		body = map[string]any{"model": provider.Models[0].Id, "messages": []Message{{"user", "Reply with OK."}}, "max_tokens": 1, "stream": false}
	}
	_, e := p.request(ctx, provider, key, method, verify, body)
	return e
}
func (p HTTPProvider) Complete(ctx context.Context, provider api.Provider, key, model string, messages []Message) (Completion, error) {
	path, _ := paths(provider.Type)
	body := map[string]any{"model": model, "messages": messages, "stream": false}
	if provider.Type == "openCode" {
		// Keep the upstream connection active while longer answers are generated.
		body["stream"] = true
		body["stream_options"] = map[string]any{"include_usage": true}
	}
	if provider.Type == "chatGPT" {
		body = map[string]any{"model": model, "input": messages, "stream": false}
	}
	b, e := p.request(ctx, provider, key, "POST", path, body)
	if e != nil {
		return Completion{}, e
	}
	var response struct {
		Choices []struct {
			Message Message `json:"message"`
		} `json:"choices"`
		Output []struct {
			Content []struct {
				Type string `json:"type"`
				Text string `json:"text"`
			} `json:"content"`
		} `json:"output"`
		Usage *struct {
			Prompt     *int `json:"prompt_tokens"`
			Completion *int `json:"completion_tokens"`
			Input      *int `json:"input_tokens"`
			Output     *int `json:"output_tokens"`
			Total      *int `json:"total_tokens"`
		} `json:"usage"`
	}
	if json.Unmarshal(b, &response) != nil {
		return Completion{}, tools.Bad("INVALID_PROVIDER_RESPONSE", "The provider returned an invalid response.")
	}
	r := Completion{}
	if provider.Type == "chatGPT" {
		var texts []string
		for _, o := range response.Output {
			for _, c := range o.Content {
				if c.Type == "output_text" {
					texts = append(texts, c.Text)
				}
			}
		}
		r.Content = strings.Join(texts, "\n")
	} else if len(response.Choices) > 0 {
		r.Content = response.Choices[0].Message.Content
	}
	if response.Usage != nil {
		u := response.Usage
		if u.Input == nil {
			u.Input = u.Prompt
		}
		if u.Output == nil {
			u.Output = u.Completion
		}
		r.Usage = &api.Usage{InputTokens: u.Input, OutputTokens: u.Output, TotalTokens: u.Total}
	}
	if strings.TrimSpace(r.Content) == "" {
		return Completion{}, tools.Bad("EMPTY_GENERATED_CONTENT", "The provider returned no text.")
	}
	return r, nil
}

// readChatStream buffers a complete upstream answer before it can be saved.
// A missing terminal event must never turn a partial answer into saved content.
func readChatStream(body io.Reader) ([]byte, error) {
	const maxBytes = 2 * 1024 * 1024
	limited := &io.LimitedReader{R: body, N: maxBytes + 1}
	scanner := bufio.NewScanner(limited)
	scanner.Buffer(make([]byte, 4096), maxBytes+1)
	var content strings.Builder
	var usage json.RawMessage
	var data []string
	invalid := func() ([]byte, error) {
		return nil, tools.Bad("INVALID_PROVIDER_RESPONSE", "The provider returned an incomplete or invalid response. Try again.")
	}
	for scanner.Scan() {
		line := scanner.Text()
		if strings.HasPrefix(line, "data:") {
			data = append(data, strings.TrimPrefix(strings.TrimPrefix(line, "data:"), " "))
			continue
		}
		if line != "" || len(data) == 0 {
			continue
		}
		payload := strings.Join(data, "\n")
		data = nil
		if limited.N <= 0 {
			return invalid()
		}
		if payload == "[DONE]" {
			return json.Marshal(map[string]any{"choices": []any{map[string]any{"message": Message{Role: "assistant", Content: content.String()}}}, "usage": usage})
		}
		var chunk struct {
			Choices []struct {
				Index int     `json:"index"`
				Delta Message `json:"delta"`
			} `json:"choices"`
			Usage json.RawMessage `json:"usage"`
			Error json.RawMessage `json:"error"`
		}
		if json.Unmarshal([]byte(payload), &chunk) != nil {
			return invalid()
		}
		if len(chunk.Error) > 0 && string(chunk.Error) != "null" {
			return nil, tools.Bad("PROVIDER_REQUEST_FAILED", "The provider could not finish generating the answer. Try again.")
		}
		for _, choice := range chunk.Choices {
			if choice.Index == 0 {
				content.WriteString(choice.Delta.Content)
			}
		}
		if len(chunk.Usage) > 0 && string(chunk.Usage) != "null" {
			usage = chunk.Usage
		}
	}
	if err := requestError(scanner.Err()); err != nil {
		return nil, err
	}
	return invalid()
}

// DemoProvider is only wired when ROLEPREP_DEMO=true. It never sends network requests.
type DemoProvider struct{}

func (DemoProvider) Verify(_ context.Context, _ api.Provider, key string) error {
	if key != "demo-key" {
		return tools.Bad("PROVIDER_UNAUTHORIZED", "In demonstration mode use demo-key.")
	}
	return nil
}
func (DemoProvider) Complete(_ context.Context, _ api.Provider, _ string, _ string, m []Message) (Completion, error) {
	system := m[0].Content
	user := m[1].Content
	r := Completion{}
	if strings.Contains(system, `"ideas"`) {
		var n int
		fmt.Sscanf(user, "Generate exactly %d", &n)
		ideas := []api.SeedIdea{}
		for i := range n {
			ideas = append(ideas, api.SeedIdea{Title: fmt.Sprintf("Interview topic %d", i+1), Summary: fmt.Sprintf("Explain the decisions, tradeoffs, and practical examples for topic %d.", i+1), Importance: 4, Difficulty: 3, Status: "notStarted"})
		}
		b, _ := json.Marshal(map[string]any{"ideas": ideas})
		r.Content = string(b)
	} else if strings.Contains(system, `"questions"`) {
		idx := strings.Index(user, "Generate exactly ")
		var n int
		fmt.Sscanf(user[idx:], "Generate exactly %d", &n)
		qs := []string{}
		for i := range n {
			qs = append(qs, fmt.Sprintf("問題 %d：你會點樣解釋呢個主題嘅設計取捨？請分享一個實際例子。", i+1))
		}
		b, _ := json.Marshal(map[string]any{"questions": qs})
		r.Content = string(b)
	} else {
		r.Content = "## 建議回答\n\n我會先釐清使用者需要同系統限制，再比較可行方案。\n\n- **背景**：講清楚問題同目標。\n- **取捨**：比較成本、可靠性同維護難度。\n- **行動**：解釋自己點樣作出決定。\n- **結果**：用具體證據總結成效。\n\n呢段係示範內容，用嚟驗證網站流程。"
	}
	return r, nil
}
