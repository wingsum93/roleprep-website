package app

import (
	"bytes"
	"context"
	"encoding/json"
	"github.com/getkin/kin-openapi/openapi3"
	"github.com/getkin/kin-openapi/openapi3filter"
	"github.com/getkin/kin-openapi/routers/legacy"
	"github.com/google/uuid"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	contract "roleprep/api"
	"roleprep/internal/agents"
	"roleprep/internal/api"
	"roleprep/internal/auth"
	"roleprep/internal/conversations"
	"roleprep/internal/database"
	"roleprep/internal/tools"
	"roleprep/internal/users"
	"strings"
	"sync"
	"testing"
)

func fixture(t *testing.T) (*Service, http.Handler) {
	t.Helper()
	store, e := database.OpenStore(filepath.Join(t.TempDir(), "test.db"))
	if e != nil {
		t.Fatal(e)
	}
	t.Cleanup(func() { store.DB.Close() })
	s, e := NewService(store, bytes.Repeat([]byte{7}, 32), true, nil)
	if e != nil {
		t.Fatal(e)
	}
	h, e := Handler(s)
	if e != nil {
		t.Fatal(e)
	}
	return s, h
}
func request(t *testing.T, h http.Handler, method, path string, body any, status int) []byte {
	t.Helper()
	var b []byte
	if body != nil {
		b, _ = json.Marshal(body)
	}
	req := httptest.NewRequest(method, "http://127.0.0.1:8080"+path, bytes.NewReader(b))
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	w := httptest.NewRecorder()
	h.ServeHTTP(w, req)
	if w.Code != status {
		t.Fatalf("%s %s: expected %d got %d: %s", method, path, status, w.Code, w.Body.String())
	}
	doc, e := openapi3.NewLoader().LoadFromData(contract.Spec)
	if e != nil {
		t.Fatal(e)
	}
	router, e := legacy.NewRouter(doc)
	if e != nil {
		t.Fatal(e)
	}
	route, params, e := router.FindRoute(req)
	if e == nil {
		input := &openapi3filter.ResponseValidationInput{RequestValidationInput: &openapi3filter.RequestValidationInput{Request: req, Route: route, PathParams: params}, Status: w.Code, Header: w.Header(), Body: io.NopCloser(bytes.NewReader(w.Body.Bytes())), Options: &openapi3filter.Options{IncludeResponseStatus: true}}
		if e = openapi3filter.ValidateResponse(context.Background(), input); e != nil {
			t.Fatalf("response violates OpenAPI: %v", e)
		}
	}
	return w.Body.Bytes()
}
func decoded[T any](t *testing.T, b []byte) T {
	t.Helper()
	var v T
	if e := json.Unmarshal(b, &v); e != nil {
		t.Fatal(e)
	}
	return v
}
func seed(t *testing.T, h http.Handler) api.Bootstrap {
	t.Helper()
	return decoded[api.Bootstrap](t, request(t, h, "POST", "/api/onboarding", api.Onboard{PresetId: "senior-ios-engineer", OperationId: uuid.NewString()}, 200))
}
func configure(t *testing.T, h http.Handler) api.Provider {
	t.Helper()
	key := "demo-key"
	p := decoded[api.Provider](t, request(t, h, "POST", "/api/providers/verify", api.ProviderDraft{Type: "chatGPT", Domain: "api.openai.com", ApiKey: &key}, 200))
	request(t, h, "PATCH", "/api/settings", api.SettingsPatch{Selection: &api.Selection{Slot: "agent1", ProviderId: p.Id, ModelId: p.Models[0].Id}}, 200)
	return p
}
func TestPrimaryJourneyPersistenceAndIsolation(t *testing.T) {
	s, h := fixture(t)
	boot := seed(t, h)
	roleID := boot.ActiveRoleId
	configure(t, h)
	initial := decoded[[]api.Idea](t, request(t, h, "GET", "/api/roles/"+roleID+"/ideas", nil, 200))
	if len(initial) != 8 {
		t.Fatal("wrong seeded idea count")
	}
	other := decoded[api.Role](t, request(t, h, "POST", "/api/roles", api.RoleDraft{Name: " Backend ", TargetLevel: " Lead ", IdeaCount: 99, QuestionCountPerIdea: 0}, 200))
	if other.IsActive || other.Name != "Backend" || other.IdeaCount != 20 || other.QuestionCountPerIdea != 1 {
		t.Fatal(other)
	}
	path := "/api/ideas/" + initial[0].Id
	op := api.QuestionGeneration{Mode: api.Initial, OperationId: uuid.NewString()}
	d := decoded[api.IdeaDetail](t, request(t, h, "POST", path+"/questions/generate", op, 200))
	if len(d.Questions) != 4 {
		t.Fatal("wrong question count")
	}
	same := decoded[api.IdeaDetail](t, request(t, h, "POST", path+"/questions/generate", op, 200))
	if same.Questions[0].Id != d.Questions[0].Id {
		t.Fatal("duplicate operation generated twice")
	}
	request(t, h, "POST", path+"/questions/generate", api.QuestionGeneration{Mode: api.Initial, OperationId: uuid.NewString()}, 409)
	answerPath := path + "/questions/" + d.Questions[0].Id + "/answer"
	answer := decoded[api.QuestionPair](t, request(t, h, "POST", answerPath, api.Operation{OperationId: uuid.NewString()}, 200))
	if answer.Answer == "" || answer.Status != "answered" {
		t.Fatal(answer)
	}
	before, _ := s.Store.Read()
	events := len(before.Events)
	request(t, h, "POST", answerPath, api.Operation{OperationId: uuid.NewString()}, 200)
	after, _ := s.Store.Read()
	if len(after.Events) != events {
		t.Fatal("saved answer reuse logged another AI call")
	}
	request(t, h, "GET", "/api/ideas/"+initial[1].Id+"/questions/"+answer.Id, nil, 404)
	edited := decoded[api.Idea](t, request(t, h, "PATCH", path, api.IdeaText{Title: " Custom topic ", Summary: " "}, 200))
	if edited.Title != "Custom topic" || edited.Summary != "" {
		t.Fatal(edited)
	}
	unchanged := decoded[api.Idea](t, request(t, h, "PATCH", path, api.IdeaText{Title: "Custom topic", Summary: ""}, 200))
	if unchanged.UpdatedAt != edited.UpdatedAt {
		t.Fatal("unchanged save wrote timestamp")
	}
	got := decoded[api.QuestionDetail](t, request(t, h, "GET", strings.TrimSuffix(answerPath, "/answer"), nil, 200))
	if got.Question.Answer != answer.Answer {
		t.Fatal("editing destroyed answer")
	}
	regenerate := decoded[api.IdeaDetail](t, request(t, h, "POST", path+"/questions/generate", api.QuestionGeneration{Mode: api.Replace, OperationId: uuid.NewString()}, 200))
	if regenerate.Questions[0].Id == answer.Id || regenerate.Questions[0].Answer != "" {
		t.Fatal("questions were not replaced")
	}
	request(t, h, "POST", "/api/roles/"+other.Id+"/ideas/generate", api.Operation{OperationId: uuid.NewString()}, 200)
	request(t, h, "POST", "/api/roles/"+roleID+"/ideas/generate", api.Operation{OperationId: uuid.NewString()}, 200)
	st, e := s.Store.Read()
	if e != nil {
		t.Fatal(e)
	}
	if len(conversations.Ideas(st, other.Id)) != 20 || len(conversations.Ideas(st, roleID)) != 8 || len(st.Questions) != 0 {
		t.Fatal("replacement scope incorrect")
	}
	if len(st.Events) < 5 {
		t.Fatal("activity missing")
	}
	request(t, h, "POST", "/api/roles/"+other.Id+"/activate", nil, 200)
	boot = decoded[api.Bootstrap](t, request(t, h, "GET", "/api/bootstrap", nil, 200))
	if boot.ActiveRoleId != other.Id {
		t.Fatal("activation failed")
	}
	// Reopen the physical database with the same encryption key.
	var dbPath string
	rows, e := s.Store.DB.Query("PRAGMA database_list")
	if e != nil {
		t.Fatal(e)
	}
	for rows.Next() {
		var seq int
		var name string
		if e = rows.Scan(&seq, &name, &dbPath); e != nil {
			t.Fatal(e)
		}
	}
	rows.Close()
	s.Store.DB.Close()
	reopened, e := database.OpenStore(dbPath)
	if e != nil {
		t.Fatal(e)
	}
	defer reopened.DB.Close()
	saved, e := reopened.Read()
	if e != nil || len(saved.Roles) != 2 || len(saved.Events) != len(st.Events) {
		t.Fatal("database did not persist", e)
	}
}
func TestOnboardingIdempotencyAndValidation(t *testing.T) {
	_, h := fixture(t)
	op := api.Onboard{PresetId: "product-manager", OperationId: uuid.NewString()}
	a := decoded[api.Bootstrap](t, request(t, h, "POST", "/api/onboarding", op, 200))
	b := decoded[api.Bootstrap](t, request(t, h, "POST", "/api/onboarding", op, 200))
	if a.ActiveRoleId != b.ActiveRoleId || len(b.Roles) != 1 {
		t.Fatal("onboard duplicated")
	}
	op.PresetId = "backend-engineer"
	request(t, h, "POST", "/api/onboarding", op, 409)
	request(t, h, "POST", "/api/onboarding", api.Onboard{PresetId: "backend-engineer", OperationId: uuid.NewString()}, 200)
	request(t, h, "POST", "/api/roles", map[string]any{"name": "bad"}, 400)
	request(t, h, "POST", "/api/roles", api.RoleDraft{Name: " ", TargetLevel: "Senior", IdeaCount: 5, QuestionCountPerIdea: 3}, 400)
	request(t, h, "POST", "/api/roles", map[string]any{"name": "bad", "targetLevel": "Senior", "focusDescription": "", "ideaCount": 1.5, "questionCountPerIdea": 3}, 400)
}

type recordingClient struct {
	agents.DemoProvider
	Calls    int
	Messages []agents.Message
	Content  *string
	Queue    []string
	Fail     bool
	mu       sync.Mutex
}

func (c *recordingClient) Complete(ctx context.Context, p api.Provider, key, model string, m []agents.Message) (agents.Completion, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.Calls++
	c.Messages = m
	if c.Fail {
		return agents.Completion{}, tools.Bad("PROVIDER_RATE_LIMITED", "Rate limited.")
	}
	if len(c.Queue) > 0 {
		text := c.Queue[0]
		c.Queue = c.Queue[1:]
		return agents.Completion{Content: text}, nil
	}
	if c.Content != nil {
		return agents.Completion{Content: *c.Content}, nil
	}
	return c.DemoProvider.Complete(ctx, p, key, model, m)
}
func TestGenerationFailuresPreserveDataAndPrompts(t *testing.T) {
	s, h := fixture(t)
	boot := seed(t, h)
	configure(t, h)
	client := &recordingClient{}
	s.Client = client
	items := decoded[[]api.Idea](t, request(t, h, "GET", "/api/roles/"+boot.ActiveRoleId+"/ideas", nil, 200))
	path := "/api/ideas/" + items[0].Id
	request(t, h, "POST", path+"/questions/generate", api.QuestionGeneration{Mode: api.Initial, OperationId: uuid.NewString()}, 200)
	if client.Messages[0].Content != conversations.QuestionsSystem || !strings.Contains(client.Messages[1].Content, items[0].Summary) {
		t.Fatal("question prompt changed")
	}
	before, _ := s.Store.Read()
	client.Fail = true
	op := api.QuestionGeneration{Mode: api.Replace, OperationId: uuid.NewString()}
	request(t, h, "POST", path+"/questions/generate", op, 400)
	calls := client.Calls
	request(t, h, "POST", path+"/questions/generate", op, 400)
	if client.Calls != calls {
		t.Fatal("replayed failed operation called provider again")
	}
	after, _ := s.Store.Read()
	if len(before.Questions) != len(after.Questions) {
		t.Fatal("failed replacement lost questions")
	}
	client.Fail = false
	badJSON := `{"ideas":[{"title":"x","summary":"s","importance":2,"difficulty":2}]}`
	client.Content = &badJSON
	request(t, h, "POST", "/api/roles/"+boot.ActiveRoleId+"/ideas/generate", api.Operation{OperationId: uuid.NewString()}, 400)
	after, _ = s.Store.Read()
	if len(after.Ideas) != len(before.Ideas) || len(after.Questions) != len(before.Questions) {
		t.Fatal("partial AI response mutated saved content")
	}
	if !strings.Contains(client.Messages[1].Content, `at target level "Senior"`) {
		t.Fatal("role prompt missing level")
	}
}
func TestQuestionsRetryWhenProviderAnswersInEnglish(t *testing.T) {
	s, h := fixture(t)
	boot := seed(t, h)
	configure(t, h)
	client := &recordingClient{Queue: []string{
		`{"questions":["How would you protect user data?","How would you test this flow?","How would you ship it?","How would you debug it?"]}`,
		`{"questions":["你會點樣保護用戶資料？","你會點樣測試呢個流程？","你會點樣部署？","你會點樣排查問題？"]}`,
	}}
	s.Client = client
	items := decoded[[]api.Idea](t, request(t, h, "GET", "/api/roles/"+boot.ActiveRoleId+"/ideas", nil, 200))
	detail := decoded[api.IdeaDetail](t, request(t, h, "POST", "/api/ideas/"+items[0].Id+"/questions/generate", api.QuestionGeneration{Mode: api.Initial, OperationId: uuid.NewString()}, 200))
	if client.Calls != 2 {
		t.Fatalf("expected one language retry, got %d provider calls", client.Calls)
	}
	if len(client.Messages) != 3 || client.Messages[2].Content != conversations.QuestionsLanguageReminder {
		t.Fatal("language retry did not append the reminder")
	}
	for _, q := range detail.Questions {
		if !conversations.AllCantonese([]string{q.Question}) {
			t.Fatalf("saved question is not Cantonese: %q", q.Question)
		}
	}
}
func TestQuestionsRejectWrongLanguageWithoutSaving(t *testing.T) {
	s, h := fixture(t)
	boot := seed(t, h)
	configure(t, h)
	english := `{"questions":["How would you protect user data?","How would you test this flow?","How would you ship it?","How would you debug it?"]}`
	client := &recordingClient{Content: &english}
	s.Client = client
	before, _ := s.Store.Read()
	items := decoded[[]api.Idea](t, request(t, h, "GET", "/api/roles/"+boot.ActiveRoleId+"/ideas", nil, 200))
	request(t, h, "POST", "/api/ideas/"+items[0].Id+"/questions/generate", api.QuestionGeneration{Mode: api.Initial, OperationId: uuid.NewString()}, 400)
	if client.Calls != 2 {
		t.Fatalf("expected a single retry before failing, got %d provider calls", client.Calls)
	}
	after, _ := s.Store.Read()
	if len(after.Questions) != len(before.Questions) {
		t.Fatal("wrong-language questions were saved")
	}
}
func TestTransactionRollbackOnInjectedStorageFailure(t *testing.T) {
	s, h := fixture(t)
	boot := seed(t, h)
	configure(t, h)
	before, _ := s.Store.Read()
	_, e := s.Store.DB.Exec(`CREATE TRIGGER reject_replacement BEFORE INSERT ON ideas WHEN json_extract(NEW.payload,'$.title') LIKE 'Interview topic%' BEGIN SELECT RAISE(ABORT,'injected write failure'); END;`)
	if e != nil {
		t.Fatal(e)
	}
	request(t, h, "POST", "/api/roles/"+boot.ActiveRoleId+"/ideas/generate", api.Operation{OperationId: uuid.NewString()}, 500)
	after, e := s.Store.Read()
	if e != nil {
		t.Fatal(e)
	}
	if len(after.Ideas) != 8 {
		t.Fatal("transaction lost content")
	}
	for id := range before.Ideas {
		if _, ok := after.Ideas[id]; !ok {
			t.Fatal("old idea was not rolled back")
		}
	}
	found := false
	for _, event := range after.Events {
		if event.Status == "failure" {
			found = true
		}
	}
	if !found {
		t.Fatal("storage failure was not logged after rollback")
	}
}
func TestSecretsSettingsAndClearKey(t *testing.T) {
	s, h := fixture(t)
	seed(t, h)
	p := configure(t, h)
	selection := api.Selection{Slot: "agent2", ProviderId: p.Id, ModelId: p.Models[0].Id}
	request(t, h, "PATCH", "/api/settings", api.SettingsPatch{Selection: &selection}, 200)
	appearance := "dark"
	request(t, h, "PATCH", "/api/settings", api.SettingsPatch{Appearance: &appearance, Voice: &api.VoiceSelection{ProviderId: p.Id, ModelId: p.VoiceModels[0].Id}}, 200)
	settings := decoded[api.Settings](t, request(t, h, "GET", "/api/settings", nil, 200))
	if settings.Agents[1] != selection || settings.Appearance != "dark" {
		t.Fatal("unrelated settings overwritten")
	}
	st, _ := s.Store.Read()
	if bytes.Contains(st.Credentials[p.Id], []byte("demo-key")) {
		t.Fatal("plaintext stored")
	}
	clear, e := auth.Unseal(s.Key, st.Credentials[p.Id])
	if e != nil || clear != "demo-key" {
		t.Fatal("key did not roundtrip")
	}
	for _, path := range []string{"/api/bootstrap", "/api/settings", "/api/providers", "/api/events"} {
		if bytes.Contains(request(t, h, "GET", path, nil, 200), []byte("demo-key")) {
			t.Fatal("secret leaked", path)
		}
	}
	wrong := "wrong-key"
	request(t, h, "POST", "/api/providers/verify", api.ProviderDraft{Type: "chatGPT", Domain: "api.openai.com", ApiKey: &wrong}, 400)
	st, _ = s.Store.Read()
	clear, _ = auth.Unseal(s.Key, st.Credentials[p.Id])
	if clear != "demo-key" {
		t.Fatal("failed verification replaced key")
	}
	request(t, h, "DELETE", "/api/providers/"+p.Id+"/key", nil, 200)
	st, _ = s.Store.Read()
	if len(st.Credentials[p.Id]) != 0 || st.Providers[p.Id].Id == "" {
		t.Fatal("clear key removed metadata or retained credential")
	}
	request(t, h, "POST", "/api/roles/"+users.Roles(st.Roles)[0].Id+"/ideas/generate", api.Operation{OperationId: uuid.NewString()}, 400)
}
func TestNormalizationAndNetworkBoundaries(t *testing.T) {
	for _, input := range []string{"localhost", "127.0.0.1", "example.com:443", "https://example.com:443", "https://user:password@example.com", "a..com", "bad domain.com", "example.com/v1"} {
		if _, e := agents.NormalizeDomain(input); e == nil {
			t.Fatal("accepted unsafe domain", input)
		}
	}
	if domain, e := agents.NormalizeDomain(" HTTPS://EXAMPLE.COM/path?q=x "); e != nil || domain != "example.com" {
		t.Fatal(domain, e)
	}
	for _, ip := range []string{"127.0.0.1", "::1", "::ffff:192.168.1.1", "10.0.0.2", "169.254.169.254", "100.64.0.1", "224.0.0.1"} {
		if agents.IsPublicIP(net.ParseIP(ip)) {
			t.Fatal("unsafe IP", ip)
		}
	}
	if !agents.IsPublicIP(net.ParseIP("8.8.8.8")) {
		t.Fatal("public IP rejected")
	}
	_, h := fixture(t)
	for _, req := range []*http.Request{httptest.NewRequest("GET", "http://evil.example/api/bootstrap", nil), httptest.NewRequest("GET", "http://127.0.0.1:8080/api/bootstrap", nil)} {
		if req.Host == "127.0.0.1:8080" {
			req.Header.Set("Origin", "https://evil.example")
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, req)
		if w.Code != 403 {
			t.Fatal("cross-origin/host accepted")
		}
	}
}
func TestParsers(t *testing.T) {
	good := "```json\n{\"ideas\":[{\"title\":\" x \",\"summary\":\" \",\"importance\":99,\"difficulty\":-1}]}\n```"
	items, e := conversations.DecodeIdeas(good, 1)
	if e != nil || items[0].Title != "x" || items[0].Importance != 5 || items[0].Difficulty != 1 {
		t.Fatal(items, e)
	}
	for _, badResponse := range []string{`{"ideas":[{"title":"x"}]}`, `{"ideas":[{"title":"x","summary":"s","importance":1.5,"difficulty":2}]}`, "prose {}", `{"ideas":[]}`} {
		if _, e := conversations.DecodeIdeas(badResponse, 1); e == nil {
			t.Fatal("accepted malformed ideas", badResponse)
		}
	}
	q, e := conversations.DecodeQuestions(`{"questions":["  "," a ","b"]}`, 1)
	if e != nil || len(q) != 1 || q[0] != "a" {
		t.Fatal(q, e)
	}
	if conversations.AllCantonese([]string{"How would you design this?"}) || conversations.AllCantonese(nil) {
		t.Fatal("detected Cantonese in English text")
	}
	if !conversations.AllCantonese([]string{"你會點樣用 AVPlayer 處理 background playback?"}) {
		t.Fatal("rejected Cantonese with technical terms")
	}
}

type roundTrip func(*http.Request) (*http.Response, error)

func (f roundTrip) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestOpenCodeGoEndpoint(t *testing.T) {
	s, h := fixture(t)
	id := agents.ProviderID("openCode")
	assertDomain := func() {
		t.Helper()
		providers := decoded[[]api.Provider](t, request(t, h, "GET", "/api/providers", nil, 200))
		for _, provider := range providers {
			if provider.Id == id {
				if provider.Domain != "opencode.ai" {
					t.Fatalf("OpenCode domain = %q, want opencode.ai", provider.Domain)
				}
				return
			}
		}
		t.Fatal("OpenCode provider missing")
	}
	assertDomain()
	st, err := s.Store.Read()
	if err != nil {
		t.Fatal(err)
	}
	st.Providers[id] = api.Provider{Id: id, Type: "openCode", Domain: "api.example.com"}
	if err := s.Store.Save(st); err != nil {
		t.Fatal(err)
	}
	assertDomain()

	var requests []string
	client := agents.HTTPProvider{Client: &http.Client{Transport: roundTrip(func(r *http.Request) (*http.Response, error) {
		requests = append(requests, r.Method+" "+r.URL.String())
		if r.Header.Get("Authorization") != "Bearer private-key" {
			t.Fatal("request missing authorization")
		}
		if r.UserAgent() != "RolePrep" {
			t.Fatal("request missing client identification")
		}
		response := `{"usage":{"rolling":{"status":"ok","percent":0}}}`
		if r.Method == http.MethodPost {
			if _, err := uuid.Parse(r.Header.Get("x-opencode-session")); err != nil {
				t.Fatal("completion request missing session ID", err)
			}
			var body struct {
				Model         string           `json:"model"`
				Messages      []agents.Message `json:"messages"`
				Stream        bool             `json:"stream"`
				StreamOptions struct {
					IncludeUsage bool `json:"include_usage"`
				} `json:"stream_options"`
			}
			if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.Model != "test-model" || len(body.Messages) != 1 || body.Messages[0].Content != "question" {
				t.Fatal("invalid chat completion body", err)
			}
			if !body.Stream || !body.StreamOptions.IncludeUsage || r.Header.Get("Accept") != "text/event-stream" {
				t.Fatal("OpenCode completion must stream with usage")
			}
			response = `{"choices":[{"message":{"content":"answer"}}]}`
		}
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(response)), Header: http.Header{}}, nil
	})}}
	s.Client = client
	key := "private-key"
	provider := decoded[api.Provider](t, request(t, h, "POST", "/api/providers/verify", api.ProviderDraft{Type: "openCode", Domain: "opencode.ai", ApiKey: &key}, 200))
	completion, err := client.Complete(context.Background(), provider, key, "test-model", []agents.Message{{Role: "user", Content: "question"}})
	if err != nil || completion.Content != "answer" {
		t.Fatal(completion, err)
	}
	want := []string{"GET https://opencode.ai/inference/go/v1/usage", "POST https://opencode.ai/inference/go/openai/v1/chat/completions"}
	if strings.Join(requests, "\n") != strings.Join(want, "\n") {
		t.Fatalf("requests = %v, want %v", requests, want)
	}
}

func TestProviderResponseFormatsAndSanitizedErrors(t *testing.T) {
	for _, typ := range []string{"chatGPT", "openRouter"} {
		t.Run(typ, func(t *testing.T) {
			p := agents.HTTPProvider{Client: &http.Client{Transport: roundTrip(func(r *http.Request) (*http.Response, error) {
				b, _ := io.ReadAll(r.Body)
				if !strings.Contains(string(b), "question") || r.Header.Get("Authorization") != "Bearer private-key" {
					t.Fatal("request missing body/auth")
				}
				response := `{"choices":[{"message":{"content":"answer"}}],"usage":{"prompt_tokens":4,"completion_tokens":5,"total_tokens":9}}`
				if typ == "chatGPT" {
					if r.URL.Path != "/v1/responses" || !strings.Contains(string(b), `"input"`) {
						t.Fatal("wrong Responses body")
					}
					response = `{"output":[{"content":[{"type":"output_text","text":"answer"}]}],"usage":{"input_tokens":4,"output_tokens":5,"total_tokens":9}}`
				}
				return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(response)), Header: http.Header{}}, nil
			})}}
			out, e := p.Complete(context.Background(), api.Provider{Type: typ, Domain: "example.com"}, "private-key", "model", []agents.Message{{Role: "user", Content: "question"}})
			if e != nil || out.Content != "answer" || out.Usage == nil || *out.Usage.InputTokens != 4 || *out.Usage.TotalTokens != 9 {
				t.Fatal(out, e)
			}
		})
	}
	for _, status := range []int{401, 429, 500} {
		p := agents.HTTPProvider{Client: &http.Client{Transport: roundTrip(func(*http.Request) (*http.Response, error) {
			return &http.Response{StatusCode: status, Body: io.NopCloser(strings.NewReader("private-key")), Header: http.Header{}}, nil
		})}}
		_, e := p.Complete(context.Background(), api.Provider{Domain: "example.com"}, "private-key", "model", nil)
		if e == nil || strings.Contains(e.Error(), "private-key") {
			t.Fatal("provider error leaked secret")
		}
	}
}
func TestConcurrentDuplicateOperationGeneratesOnce(t *testing.T) {
	s, h := fixture(t)
	boot := seed(t, h)
	configure(t, h)
	client := &recordingClient{}
	s.Client = client
	b, _ := json.Marshal(api.Operation{OperationId: uuid.NewString()})
	var wg sync.WaitGroup
	errs := make(chan error, 4)
	for range 4 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			_, e := s.Execute(context.Background(), "generateIdeas", map[string]string{"roleId": boot.ActiveRoleId}, b)
			errs <- e
		}()
	}
	wg.Wait()
	close(errs)
	for e := range errs {
		if e != nil {
			t.Fatal(e)
		}
	}
	if client.Calls != 1 {
		t.Fatal("duplicate network calls", client.Calls)
	}
}

func TestAnswerFailureAndCancelledOperations(t *testing.T) {
	s, h := fixture(t)
	boot := seed(t, h)
	configure(t, h)
	client := &recordingClient{}
	s.Client = client
	items := decoded[[]api.Idea](t, request(t, h, "GET", "/api/roles/"+boot.ActiveRoleId+"/ideas", nil, 200))
	ideaID := items[0].Id
	detail := decoded[api.IdeaDetail](t, request(t, h, "POST", "/api/ideas/"+ideaID+"/questions/generate", api.QuestionGeneration{Mode: api.Initial, OperationId: uuid.NewString()}, 200))
	blank := "   "
	client.Content = &blank
	pair := detail.Questions[0]
	path := "/api/ideas/" + ideaID + "/questions/" + pair.Id + "/answer"
	request(t, h, "POST", path, api.Operation{OperationId: uuid.NewString()}, 400)
	st, err := s.Store.Read()
	if err != nil {
		t.Fatal(err)
	}
	if st.Questions[pair.Id].Answer != "" || st.Questions[pair.Id].Status != "notStarted" || st.Ideas[ideaID].Status != "notStarted" {
		t.Fatal("empty answer mutated stored content")
	}
	if client.Messages[0].Content != conversations.AnswerSystem || client.Messages[1].Content != "Role: "+detail.Role.Name+"\nIdea: "+detail.Idea.Summary+"\nQuestion: "+pair.Question+"\nWrite the answer in Cantonese (Traditional Chinese, Hong Kong style)." {
		t.Fatal("answer prompt differs from iOS contract")
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	before := client.Calls
	body, _ := json.Marshal(api.Operation{OperationId: uuid.NewString()})
	if _, err = s.Execute(ctx, "generateIdeas", map[string]string{"roleId": boot.ActiveRoleId}, body); err == nil || client.Calls != before {
		t.Fatal("cancelled operation called provider")
	}
}

func TestFrontendAssetsAndDirectRoutes(t *testing.T) {
	webDir := t.TempDir()
	t.Setenv("ROLEPREP_WEB_DIR", webDir)
	if err := os.WriteFile(filepath.Join(webDir, "index.html"), []byte("app shell"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.Mkdir(filepath.Join(webDir, "assets"), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(webDir, "assets", "app.js"), []byte("app bundle"), 0600); err != nil {
		t.Fatal(err)
	}
	_, handler := fixture(t)
	for path, expected := range map[string]string{"/": "app shell", "/settings/providers": "app shell", "/assets/app.js": "app bundle"} {
		response := httptest.NewRecorder()
		handler.ServeHTTP(response, httptest.NewRequest("GET", "http://127.0.0.1:8080"+path, nil))
		if response.Code != 200 || response.Body.String() != expected {
			t.Fatalf("%s: status=%d body=%q", path, response.Code, response.Body.String())
		}
	}
}
