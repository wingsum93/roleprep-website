package app

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"github.com/google/uuid"
	"roleprep/internal/api"
	"roleprep/internal/assets"
	"sort"
	"strings"
	"sync"
	"time"
)

const Version = "0.1.0"
const ideasSystem = `Output only valid JSON. Do not include markdown. Use this exact shape: {"ideas":[{"title":"...","summary":"...","importance":1,"difficulty":1}]}. Importance and difficulty must be integers from 1 to 5.`
const questionsSystem = `Output in Cantonese. Output only valid JSON. Do not include markdown. Use this exact shape: {"questions":["..."]}.`
const answerSystem = `Output in Cantonese. Return a clear interview answer in markdown. Include concise structure, bullets when useful, and no JSON wrapper.`

type AppError struct {
	Code    string
	Message string
	Status  int
}

func (e *AppError) Error() string    { return e.Message }
func bad(code, msg string) *AppError { return &AppError{code, msg, 400} }
func missing() *AppError             { return &AppError{"NOT_FOUND", "This resource no longer exists.", 404} }
func conflict(msg string) *AppError  { return &AppError{"CONFLICT", msg, 409} }
func errorValue(err error) (api.Error, int) {
	var e *AppError
	if errors.As(err, &e) {
		return api.Error{Code: e.Code, Message: e.Message}, e.Status
	}
	return api.Error{Code: "PERSISTENCE_FAILED", Message: "Could not save or load your workspace. Your previous saved data was preserved."}, 500
}
func now() string             { return time.Now().UTC().Format(time.RFC3339Nano) }
func clamp(v, lo, hi int) int { return min(max(v, lo), hi) }

type Service struct {
	Store   *Store
	Key     []byte
	Demo    bool
	Client  ProviderClient
	Presets []api.Preset
	Catalog map[string][]api.Model
	mu      sync.Mutex
}

func NewService(store *Store, key []byte, demo bool, client ProviderClient) (*Service, error) {
	if len(key) != 32 {
		return nil, fmt.Errorf("ROLEPREP_ENCRYPTION_KEY must be a base64-encoded 32-byte key")
	}
	s := &Service{Store: store, Key: key, Demo: demo, Client: client}
	if err := json.Unmarshal(assets.Presets, &s.Presets); err != nil {
		return nil, err
	}
	if err := json.Unmarshal(assets.Models, &s.Catalog); err != nil {
		return nil, err
	}
	if client == nil {
		if demo {
			s.Client = DemoProvider{}
		} else {
			s.Client = HTTPProvider{SafeHTTPClient()}
		}
	}
	return s, nil
}
func providerID(typ string) string {
	return uuid.NewSHA1(uuid.NameSpaceDNS, []byte("roleprep.provider."+typ)).String()
}
func voiceModels(typ string) []api.Model {
	ids := []string{"openai/whisper-1", "openai/gpt-4o-mini-transcribe", "openai/gpt-4o-transcribe"}
	if typ == "openRouter" {
		ids = append(ids, "openai/whisper-large-v3-turbo", "nvidia/parakeet-tdt-0.6b-v3", "openai/whisper-large-v3", "qwen/qwen3-asr-flash-2026-02-10", "mistralai/voxtral-mini-transcribe", "microsoft/mai-transcribe-1.5", "google/chirp-3")
	} else if typ != "chatGPT" {
		ids = []string{}
	}
	out := []api.Model{}
	for _, id := range ids {
		parts := strings.Split(id, "/")
		out = append(out, api.Model{Id: id, DisplayName: strings.ReplaceAll(parts[len(parts)-1], "-", " ")})
	}
	return out
}
func (s *Service) providers(st State) []api.Provider {
	out := []api.Provider{}
	for _, v := range []struct{ typ, name, domain string }{{"chatGPT", "ChatGPT", "api.openai.com"}, {"openRouter", "OpenRouter", "openrouter.ai"}, {"openCode", "OpenCode", "api.example.com"}, {"deepSeek", "DeepSeek", "api.deepseek.com"}, {"nvidia", "NVIDIA", "integrate.api.nvidia.com"}} {
		id := providerID(v.typ)
		p := api.Provider{Id: id, Type: v.typ, DisplayName: v.name, Domain: v.domain}
		if saved, ok := st.Providers[id]; ok {
			p.Domain = saved.Domain
		}
		p.HasApiKey = len(st.Credentials[id]) > 0
		p.Models = s.Catalog[v.typ]
		if p.Models == nil {
			p.Models = []api.Model{}
		}
		p.VoiceModels = voiceModels(v.typ)
		out = append(out, p)
	}
	sort.SliceStable(out, func(i, j int) bool { return out[i].HasApiKey && !out[j].HasApiKey })
	return out
}
func roles(st State) []api.Role {
	out := []api.Role{}
	for _, r := range st.Roles {
		out = append(out, r)
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].UpdatedAt == out[j].UpdatedAt {
			return out[i].Id < out[j].Id
		}
		return out[i].UpdatedAt > out[j].UpdatedAt
	})
	return out
}
func (s *Service) bootstrap(st State) api.Bootstrap {
	active := ""
	for id, r := range st.Roles {
		if r.IsActive {
			active = id
		}
	}
	return api.Bootstrap{ActiveRoleId: active, Roles: roles(st), Settings: st.Settings, Providers: s.providers(st), Demo: s.Demo, Version: Version}
}
func activity(status string) int {
	s := strings.ToLower(strings.NewReplacer(" ", "", "-", "", "_", "").Replace(status))
	switch s {
	case "inprogress", "active", "started":
		return 0
	case "completed", "complete", "done":
		return 2
	default:
		return 1
	}
}
func ideas(st State, roleID string) []api.Idea {
	out := []api.Idea{}
	for _, v := range st.Ideas {
		if v.RoleId == roleID {
			out = append(out, v)
		}
	}
	sort.Slice(out, func(i, j int) bool {
		a, b := out[i], out[j]
		if activity(a.Status) != activity(b.Status) {
			return activity(a.Status) < activity(b.Status)
		}
		if a.UpdatedAt == b.UpdatedAt {
			return a.Id < b.Id
		}
		return a.UpdatedAt > b.UpdatedAt
	})
	return out
}
func detail(st State, id string) (api.IdeaDetail, error) {
	i, ok := st.Ideas[id]
	if !ok {
		return api.IdeaDetail{}, missing()
	}
	r, ok := st.Roles[i.RoleId]
	if !ok {
		return api.IdeaDetail{}, missing()
	}
	qs := []api.QuestionPair{}
	for _, q := range st.Questions {
		if q.IdeaId == id {
			qs = append(qs, q)
		}
	}
	sort.Slice(qs, func(i, j int) bool {
		if qs[i].Difficulty != qs[j].Difficulty {
			return qs[i].Difficulty < qs[j].Difficulty
		}
		if qs[i].Position != qs[j].Position {
			return qs[i].Position < qs[j].Position
		}
		return qs[i].Id < qs[j].Id
	})
	return api.IdeaDetail{Idea: i, Role: r, Questions: qs}, nil
}
func parse[T any](b []byte) (T, error) {
	var v T
	e := json.Unmarshal(b, &v)
	if e != nil {
		return v, bad("INVALID_REQUEST", "Invalid request fields.")
	}
	return v, nil
}
func readOp(name string) bool {
	return strings.HasPrefix(name, "get") || strings.HasPrefix(name, "list")
}
func (s *Service) Execute(ctx context.Context, name string, ids map[string]string, body []byte) (any, error) {
	if readOp(name) {
		st, e := s.Store.Read()
		if e != nil {
			return nil, e
		}
		return s.execute(ctx, &st, name, ids, body)
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if ctx.Err() != nil {
		return nil, bad("REQUEST_CANCELLED", "The request was cancelled.")
	}
	st, e := s.Store.Read()
	if e != nil {
		return nil, e
	}
	var request api.Operation
	_ = json.Unmarshal(body, &request)
	isOp := strings.HasPrefix(name, "generate") || name == "onboard"
	scope := ""
	if isOp {
		if len(request.OperationId) < 1 || len(request.OperationId) > 128 {
			return nil, bad("INVALID_REQUEST", "Provide an operation ID between 1 and 128 characters.")
		}
		encoded, _ := json.Marshal(ids)
		var requestFields map[string]json.RawMessage
		_ = json.Unmarshal(body, &requestFields)
		canonical, _ := json.Marshal(requestFields)
		scope = fmt.Sprintf("%x", sha256.Sum256(append(append([]byte(name), encoded...), canonical...)))
		if cached, ok := st.Operations[request.OperationId]; ok {
			if cached.Scope != scope {
				return nil, conflict("This operation ID was already used for a different request.")
			}
			if cached.Status != 200 {
				var v api.Error
				_ = json.Unmarshal(cached.Data, &v)
				return nil, &AppError{v.Code, v.Message, cached.Status}
			}
			return cached.Data, nil
		}
	}
	result, err := s.execute(ctx, &st, name, ids, body)
	if err != nil && !strings.HasPrefix(name, "generate") {
		return nil, err
	}
	if isOp {
		var data []byte
		status := 200
		if err != nil {
			v, code := errorValue(err)
			status = code
			data, _ = json.Marshal(v)
		} else {
			data, _ = json.Marshal(result)
		}
		st.Operations[request.OperationId] = CachedOperation{scope, data, status}
	}
	if e = s.Store.Save(st); e != nil {
		if strings.HasPrefix(name, "generate") {
			// The content transaction rolled back. Attempt to record the failed
			// operation against the previous snapshot without masking the error.
			if previous, loadErr := s.Store.Read(); loadErr == nil {
				failure, status := errorValue(e)
				for id, event := range st.Events {
					if _, existed := previous.Events[id]; !existed {
						event.Status = "failure"
						event.ErrorMessage = failure.Message
						previous.Events[id] = event
					}
				}
				data, _ := json.Marshal(failure)
				previous.Operations[request.OperationId] = CachedOperation{scope, data, status}
				_ = s.Store.Save(previous)
			}
		}
		return nil, e
	}
	return result, err
}
func newRole(d api.RoleDraft, active bool) (api.Role, error) {
	name, level := strings.TrimSpace(d.Name), strings.TrimSpace(d.TargetLevel)
	if name == "" || level == "" {
		return api.Role{}, bad("INVALID_ROLE", "Enter a role name and target level.")
	}
	ts := now()
	return api.Role{Id: uuid.NewString(), Name: name, TargetLevel: level, FocusDescription: strings.TrimSpace(d.FocusDescription), IdeaCount: clamp(d.IdeaCount, 1, 20), QuestionCountPerIdea: clamp(d.QuestionCountPerIdea, 1, 10), IsActive: active, CreatedAt: ts, UpdatedAt: ts}, nil
}
func contains(models []api.Model, id string) bool {
	for _, m := range models {
		if m.Id == id {
			return true
		}
	}
	return false
}
func (s *Service) execute(ctx context.Context, st *State, name string, ids map[string]string, body []byte) (any, error) {
	roleID, ideaID, qID := ids["roleId"], ids["ideaId"], ids["questionId"]
	switch name {
	case "getBootstrap":
		return s.bootstrap(*st), nil
	case "listPresets":
		return s.Presets, nil
	case "listRoles":
		return roles(*st), nil
	case "getSettings":
		return st.Settings, nil
	case "listProviders":
		return s.providers(*st), nil
	case "listEvents":
		out := []api.Event{}
		for _, e := range st.Events {
			out = append(out, e)
		}
		sort.Slice(out, func(i, j int) bool { return out[i].CreatedAt > out[j].CreatedAt })
		return out, nil
	case "listIdeas":
		if _, ok := st.Roles[roleID]; !ok {
			return nil, missing()
		}
		return ideas(*st, roleID), nil
	case "getIdea":
		return detail(*st, ideaID)
	case "getQuestion":
		d, e := detail(*st, ideaID)
		if e != nil {
			return nil, e
		}
		q, ok := st.Questions[qID]
		if !ok || q.IdeaId != ideaID {
			return nil, missing()
		}
		return api.QuestionDetail{Question: q, Idea: d.Idea, Role: d.Role}, nil
	case "onboard":
		req, e := parse[api.Onboard](body)
		if e != nil {
			return nil, e
		}
		if len(st.Roles) > 0 {
			return s.bootstrap(*st), nil
		}
		for _, preset := range s.Presets {
			if preset.Id == req.PresetId {
				r, e := newRole(api.RoleDraft{Name: preset.Name, TargetLevel: preset.TargetLevel, FocusDescription: preset.FocusDescription, IdeaCount: preset.IdeaCount, QuestionCountPerIdea: preset.QuestionCountPerIdea}, true)
				if e != nil {
					return nil, e
				}
				st.Roles[r.Id] = r
				for _, seed := range preset.Ideas {
					i := api.Idea{Id: uuid.NewString(), RoleId: r.Id, Title: seed.Title, Summary: seed.Summary, Importance: seed.Importance, Difficulty: seed.Difficulty, Status: seed.Status, CreatedAt: r.CreatedAt, UpdatedAt: r.UpdatedAt}
					st.Ideas[i.Id] = i
				}
				return s.bootstrap(*st), nil
			}
		}
		return nil, bad("INVALID_PRESET", "Choose an available preset role.")
	case "createRole":
		d, e := parse[api.RoleDraft](body)
		if e != nil {
			return nil, e
		}
		r, e := newRole(d, false)
		if e != nil {
			return nil, e
		}
		st.Roles[r.Id] = r
		return r, nil
	case "activateRole":
		if _, ok := st.Roles[roleID]; !ok {
			return nil, missing()
		}
		for id, r := range st.Roles {
			r.IsActive = id == roleID
			if r.IsActive {
				r.UpdatedAt = now()
			}
			st.Roles[id] = r
		}
		return s.bootstrap(*st), nil
	case "updateCounts":
		r, ok := st.Roles[roleID]
		if !ok {
			return nil, missing()
		}
		d, e := parse[api.Counts](body)
		if e != nil {
			return nil, e
		}
		r.IdeaCount = clamp(d.IdeaCount, 1, 20)
		r.QuestionCountPerIdea = clamp(d.QuestionCountPerIdea, 1, 10)
		r.UpdatedAt = now()
		st.Roles[roleID] = r
		return r, nil
	case "editIdea":
		i, ok := st.Ideas[ideaID]
		if !ok {
			return nil, missing()
		}
		d, e := parse[api.IdeaText](body)
		if e != nil {
			return nil, e
		}
		title, summary := strings.TrimSpace(d.Title), strings.TrimSpace(d.Summary)
		if title == "" {
			return nil, bad("INVALID_TITLE", "Idea title cannot be empty.")
		}
		if i.Title != title || i.Summary != summary {
			i.Title = title
			i.Summary = summary
			i.UpdatedAt = now()
			st.Ideas[ideaID] = i
		}
		return i, nil
	case "verifyProvider":
		d, e := parse[api.ProviderDraft](body)
		if e != nil {
			return nil, e
		}
		if d.ApiKey == nil || strings.TrimSpace(*d.ApiKey) == "" {
			return nil, bad("MISSING_API_KEY", "Enter an API key.")
		}
		domain, e := NormalizeDomain(d.Domain)
		if e != nil {
			return nil, e
		}
		var selected *api.Provider
		for _, p := range s.providers(*st) {
			if p.Type == d.Type {
				v := p
				selected = &v
			}
		}
		if selected == nil {
			return nil, bad("INVALID_PROVIDER", "Choose a supported provider.")
		}
		selected.Domain = domain
		key := strings.TrimSpace(*d.ApiKey)
		if e = s.Client.Verify(ctx, *selected, key); e != nil {
			return nil, e
		}
		ciphertext, e := seal(s.Key, []byte(key))
		if e != nil {
			return nil, e
		}
		selected.HasApiKey = true
		st.Credentials[selected.Id] = ciphertext
		st.Providers[selected.Id] = *selected
		return *selected, nil
	case "clearKey":
		for _, p := range s.providers(*st) {
			if p.Id == ids["providerId"] {
				delete(st.Credentials, p.Id)
				p.HasApiKey = false
				st.Providers[p.Id] = p
				return p, nil
			}
		}
		return nil, missing()
	case "patchSettings":
		patch, e := parse[api.SettingsPatch](body)
		if e != nil {
			return nil, e
		}
		if patch.Appearance != nil {
			v := *patch.Appearance
			if v != "system" && v != "light" && v != "dark" {
				return nil, bad("INVALID_APPEARANCE", "Choose System, Light, or Dark.")
			}
			st.Settings.Appearance = v
		}
		if patch.Selection != nil {
			sel := *patch.Selection
			if sel.Slot != "agent1" && sel.Slot != "agent2" && sel.Slot != "agent3" {
				return nil, bad("INVALID_SLOT", "Choose a valid model slot.")
			}
			valid := false
			for _, p := range s.providers(*st) {
				if p.Id == sel.ProviderId && p.HasApiKey && contains(p.Models, sel.ModelId) {
					valid = true
				}
			}
			if !valid {
				return nil, bad("PROVIDER_NOT_CONFIGURED", "Select a linked provider and supported model.")
			}
			for i, v := range st.Settings.Agents {
				if v.Slot == sel.Slot {
					st.Settings.Agents[i] = sel
				}
			}
		}
		if patch.Voice != nil {
			sel := *patch.Voice
			valid := false
			for _, p := range s.providers(*st) {
				if p.Id == sel.ProviderId && p.HasApiKey && contains(p.VoiceModels, sel.ModelId) {
					valid = true
				}
			}
			if !valid {
				return nil, bad("PROVIDER_NOT_CONFIGURED", "Select a linked voice provider and model.")
			}
			st.Settings.Voice = sel
		}
		return st.Settings, nil
	case "generateIdeas", "generateQuestions", "generateAnswer":
		return s.generate(ctx, st, name, roleID, ideaID, qID, body)
	default:
		return nil, missing()
	}
}
func (s *Service) selected(st State) (api.Provider, string, string, error) {
	var sel api.Selection
	for _, v := range st.Settings.Agents {
		if v.Slot == "agent1" {
			sel = v
		}
	}
	for _, p := range s.providers(st) {
		if p.Id == sel.ProviderId && p.HasApiKey && contains(p.Models, sel.ModelId) {
			key, e := unseal(s.Key, st.Credentials[p.Id])
			if e != nil {
				return p, "", "", bad("CREDENTIAL_UNAVAILABLE", "Could not decrypt the provider key. Check the server encryption key.")
			}
			return p, key, sel.ModelId, nil
		}
	}
	return api.Provider{}, "", "", bad("PROVIDER_NOT_CONFIGURED", "Configure Agent 1 with a linked provider and model in Settings.")
}
func stripFence(text string) []byte {
	s := strings.TrimSpace(text)
	if strings.HasPrefix(s, "```") {
		lines := strings.Split(s, "\n")
		if len(lines) > 1 {
			s = strings.Join(lines[1:], "\n")
		}
		if idx := strings.LastIndex(s, "```"); idx >= 0 {
			s = s[:idx]
		}
	}
	return []byte(strings.TrimSpace(s))
}
func decodeIdeas(text string, count int) ([]api.SeedIdea, error) {
	var r struct {
		Ideas []struct {
			Title      *string `json:"title"`
			Summary    *string `json:"summary"`
			Importance *int    `json:"importance"`
			Difficulty *int    `json:"difficulty"`
		} `json:"ideas"`
	}
	if json.Unmarshal(stripFence(text), &r) != nil {
		return nil, bad("INVALID_GENERATED_CONTENT", "The provider returned invalid idea JSON.")
	}
	out := []api.SeedIdea{}
	for _, i := range r.Ideas {
		if i.Title == nil || i.Summary == nil || i.Importance == nil || i.Difficulty == nil {
			return nil, bad("INVALID_GENERATED_CONTENT", "The idea response is missing required fields.")
		}
		title := strings.TrimSpace(*i.Title)
		if title != "" {
			out = append(out, api.SeedIdea{Title: title, Summary: strings.TrimSpace(*i.Summary), Importance: clamp(*i.Importance, 1, 5), Difficulty: clamp(*i.Difficulty, 1, 5), Status: "notStarted"})
		}
	}
	if len(out) < count {
		return nil, bad("INCOMPLETE_GENERATED_CONTENT", fmt.Sprintf("Expected %d ideas, received %d usable ideas.", count, len(out)))
	}
	return out[:count], nil
}
func decodeQuestions(text string, count int) ([]string, error) {
	var r struct {
		Questions []string `json:"questions"`
	}
	if json.Unmarshal(stripFence(text), &r) != nil {
		return nil, bad("INVALID_GENERATED_CONTENT", "The provider returned invalid question JSON.")
	}
	out := []string{}
	for _, q := range r.Questions {
		if q = strings.TrimSpace(q); q != "" {
			out = append(out, q)
		}
	}
	if len(out) < count {
		return nil, bad("INCOMPLETE_GENERATED_CONTENT", fmt.Sprintf("Expected %d questions, received %d usable questions.", count, len(out)))
	}
	return out[:count], nil
}
func (s *Service) generate(ctx context.Context, st *State, operation, roleID, ideaID, qID string, body []byte) (result any, err error) {
	var provider api.Provider
	var model string
	var usage *api.Usage
	shouldLog := true
	defer func() {
		if !shouldLog {
			return
		}
		status := "success"
		msg := ""
		if err != nil {
			status = "failure"
			v, _ := errorValue(err)
			msg = v.Message
		}
		name := provider.DisplayName
		typ := provider.Type
		if name == "" {
			name = "Unknown provider"
			typ = "unknown"
		}
		for _, m := range provider.Models {
			if m.Id == model {
				model = m.DisplayName
				break
			}
		}
		e := api.Event{Id: uuid.NewString(), Operation: operation, Status: status, ProviderName: name, ProviderType: typ, ModelName: model, ErrorMessage: msg, RoleId: roleID, IdeaId: ideaID, QuestionId: qID, CreatedAt: now(), Usage: usage}
		st.Events[e.Id] = e
	}()
	var role api.Role
	var d api.IdeaDetail
	if operation == "generateIdeas" {
		var ok bool
		role, ok = st.Roles[roleID]
		if !ok {
			return nil, missing()
		}
	} else {
		d, err = detail(*st, ideaID)
		if err != nil {
			return nil, err
		}
		role = d.Role
		roleID = role.Id
	}
	var req api.QuestionGeneration
	if operation == "generateQuestions" {
		req, err = parse[api.QuestionGeneration](body)
		if err != nil {
			return nil, err
		}
		if req.Mode != api.Initial && req.Mode != api.Replace {
			return nil, bad("INVALID_MODE", "Choose initial or replace generation.")
		}
		if req.Mode == api.Initial && len(d.Questions) > 0 {
			return nil, conflict("Questions already exist. Choose Regenerate to replace them.")
		}
	}
	var pair api.QuestionPair
	if operation == "generateAnswer" {
		var ok bool
		pair, ok = st.Questions[qID]
		if !ok || pair.IdeaId != ideaID {
			return nil, missing()
		}
		if strings.TrimSpace(pair.Answer) != "" {
			shouldLog = false
			return pair, nil
		}
	}
	var key string
	provider, key, model, err = s.selected(*st)
	if err != nil {
		return nil, err
	}
	var messages []Message
	switch operation {
	case "generateIdeas":
		messages = []Message{{"system", ideasSystem}, {"user", fmt.Sprintf("Generate exactly %d interview preparation ideas for role %q at target level %q. Focus: %s", role.IdeaCount, role.Name, role.TargetLevel, role.FocusDescription)}}
	case "generateQuestions":
		messages = []Message{{"system", questionsSystem}, {"user", fmt.Sprintf("You're %s. Generate exactly %d interview questions for idea: %s", role.Name, role.QuestionCountPerIdea, d.Idea.Summary)}}
	default:
		messages = []Message{{"system", answerSystem}, {"user", fmt.Sprintf("Role: %s\nIdea: %s\nQuestion: %s", role.Name, d.Idea.Summary, pair.Question)}}
	}
	completion, e := s.Client.Complete(ctx, provider, key, model, messages)
	if e != nil {
		return nil, e
	}
	usage = completion.Usage
	ts := now()
	switch operation {
	case "generateIdeas":
		generated, e := decodeIdeas(completion.Content, role.IdeaCount)
		if e != nil {
			return nil, e
		}
		for id, i := range st.Ideas {
			if i.RoleId == roleID {
				for qid, q := range st.Questions {
					if q.IdeaId == id {
						delete(st.Questions, qid)
					}
				}
				delete(st.Ideas, id)
			}
		}
		for _, v := range generated {
			i := api.Idea{Id: uuid.NewString(), RoleId: roleID, Title: v.Title, Summary: v.Summary, Importance: v.Importance, Difficulty: v.Difficulty, Status: "notStarted", CreatedAt: ts, UpdatedAt: ts}
			st.Ideas[i.Id] = i
		}
		return ideas(*st, roleID), nil
	case "generateQuestions":
		generated, e := decodeQuestions(completion.Content, role.QuestionCountPerIdea)
		if e != nil {
			return nil, e
		}
		if req.Mode == api.Replace {
			for id, q := range st.Questions {
				if q.IdeaId == ideaID {
					delete(st.Questions, id)
				}
			}
		}
		for pos, text := range generated {
			q := api.QuestionPair{Id: uuid.NewString(), IdeaId: ideaID, Question: text, Answer: "", Difficulty: d.Idea.Difficulty, Status: "notStarted", Position: pos, CreatedAt: ts, UpdatedAt: ts}
			st.Questions[q.Id] = q
		}
		return detail(*st, ideaID)
	default:
		answer := strings.TrimSpace(completion.Content)
		if answer == "" {
			return nil, bad("EMPTY_GENERATED_CONTENT", "The provider returned an empty answer.")
		}
		pair.Answer = answer
		pair.Status = "answered"
		pair.UpdatedAt = ts
		st.Questions[qID] = pair
		return pair, nil
	}
}
