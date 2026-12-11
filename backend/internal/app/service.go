package app

import (
	"context"
	"encoding/json"
	"fmt"
	"github.com/google/uuid"
	"roleprep/internal/agents"
	"roleprep/internal/api"
	"roleprep/internal/assets"
	"roleprep/internal/auth"
	"roleprep/internal/conversations"
	"roleprep/internal/database"
	"roleprep/internal/jobs"
	"roleprep/internal/tools"
	"roleprep/internal/users"
	"sort"
	"strings"
	"sync"
)

const Version = "0.1.0"

type Service struct {
	Store   *database.Store
	Key     []byte
	Demo    bool
	Client  agents.ProviderClient
	Presets []api.Preset
	Catalog map[string][]api.Model
	mu      sync.Mutex
}

func NewService(store *database.Store, key []byte, demo bool, client agents.ProviderClient) (*Service, error) {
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
			s.Client = agents.DemoProvider{}
		} else {
			s.Client = agents.HTTPProvider{Client: agents.SafeHTTPClient()}
		}
	}
	return s, nil
}
func (s *Service) providers(st database.State) []api.Provider {
	out := []api.Provider{}
	for _, v := range []struct{ typ, name, domain string }{{"chatGPT", "ChatGPT", "api.openai.com"}, {"openRouter", "OpenRouter", "openrouter.ai"}, {"openCode", "OpenCode", "opencode.ai"}, {"deepSeek", "DeepSeek", "api.deepseek.com"}, {"nvidia", "NVIDIA", "integrate.api.nvidia.com"}} {
		id := agents.ProviderID(v.typ)
		p := api.Provider{Id: id, Type: v.typ, DisplayName: v.name, Domain: v.domain}
		// OpenCode always uses Go, including providers saved with the old placeholder.
		if saved, ok := st.Providers[id]; ok && v.typ != "openCode" {
			p.Domain = saved.Domain
		}
		p.HasApiKey = len(st.Credentials[id]) > 0
		p.Models = s.Catalog[v.typ]
		if p.Models == nil {
			p.Models = []api.Model{}
		}
		p.VoiceModels = agents.VoiceModels(v.typ)
		out = append(out, p)
	}
	sort.SliceStable(out, func(i, j int) bool { return out[i].HasApiKey && !out[j].HasApiKey })
	return out
}
func (s *Service) bootstrap(st database.State) api.Bootstrap {
	active := ""
	for id, r := range st.Roles {
		if r.IsActive {
			active = id
		}
	}
	return api.Bootstrap{ActiveRoleId: active, Roles: users.Roles(st.Roles), Settings: st.Settings, Providers: s.providers(st), Demo: s.Demo, Version: Version}
}
func (s *Service) Execute(ctx context.Context, name string, ids map[string]string, body []byte) (any, error) {
	if jobs.IsRead(name) {
		st, e := s.Store.Read()
		if e != nil {
			return nil, e
		}
		return s.execute(ctx, &st, name, ids, body)
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if ctx.Err() != nil {
		return nil, tools.Bad("REQUEST_CANCELLED", "The request was cancelled.")
	}
	st, e := s.Store.Read()
	if e != nil {
		return nil, e
	}
	var request api.Operation
	_ = json.Unmarshal(body, &request)
	isOp := jobs.IsOperation(name)
	scope := ""
	if isOp {
		if len(request.OperationId) < 1 || len(request.OperationId) > 128 {
			return nil, tools.Bad("INVALID_REQUEST", "Provide an operation ID between 1 and 128 characters.")
		}
		scope = jobs.Scope(name, ids, body)
		if cached, ok := st.Operations[request.OperationId]; ok {
			if cached.Scope != scope {
				return nil, tools.Conflict("This operation ID was already used for a different request.")
			}
			if cached.Status != 200 {
				var v api.Error
				_ = json.Unmarshal(cached.Data, &v)
				return nil, &tools.AppError{Code: v.Code, Message: v.Message, Status: cached.Status}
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
			v, code := tools.ErrorValue(err)
			status = code
			data, _ = json.Marshal(v)
		} else {
			data, _ = json.Marshal(result)
		}
		st.Operations[request.OperationId] = jobs.CachedOperation{Scope: scope, Data: data, Status: status}
	}
	if e = s.Store.Save(st); e != nil {
		if strings.HasPrefix(name, "generate") {
			// The content transaction rolled back. Attempt to record the failed
			// operation against the previous snapshot without masking the error.
			if previous, loadErr := s.Store.Read(); loadErr == nil {
				failure, status := tools.ErrorValue(e)
				for id, event := range st.Events {
					if _, existed := previous.Events[id]; !existed {
						event.Status = "failure"
						event.ErrorMessage = failure.Message
						previous.Events[id] = event
					}
				}
				data, _ := json.Marshal(failure)
				previous.Operations[request.OperationId] = jobs.CachedOperation{Scope: scope, Data: data, Status: status}
				_ = s.Store.Save(previous)
			}
		}
		return nil, e
	}
	return result, err
}
func contains(models []api.Model, id string) bool {
	for _, m := range models {
		if m.Id == id {
			return true
		}
	}
	return false
}
func (s *Service) execute(ctx context.Context, st *database.State, name string, ids map[string]string, body []byte) (any, error) {
	roleID, ideaID, qID := ids["roleId"], ids["ideaId"], ids["questionId"]
	switch name {
	case "getBootstrap":
		return s.bootstrap(*st), nil
	case "listPresets":
		return s.Presets, nil
	case "listRoles":
		return users.Roles(st.Roles), nil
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
			return nil, tools.Missing()
		}
		return conversations.Ideas(*st, roleID), nil
	case "getIdea":
		return conversations.Detail(*st, ideaID)
	case "getQuestion":
		d, e := conversations.Detail(*st, ideaID)
		if e != nil {
			return nil, e
		}
		q, ok := st.Questions[qID]
		if !ok || q.IdeaId != ideaID {
			return nil, tools.Missing()
		}
		return api.QuestionDetail{Question: q, Idea: d.Idea, Role: d.Role}, nil
	case "onboard":
		req, e := tools.Parse[api.Onboard](body)
		if e != nil {
			return nil, e
		}
		if len(st.Roles) > 0 {
			return s.bootstrap(*st), nil
		}
		for _, preset := range s.Presets {
			if preset.Id == req.PresetId {
				r, e := users.NewRole(api.RoleDraft{Name: preset.Name, TargetLevel: preset.TargetLevel, FocusDescription: preset.FocusDescription, IdeaCount: preset.IdeaCount, QuestionCountPerIdea: preset.QuestionCountPerIdea}, true)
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
		return nil, tools.Bad("INVALID_PRESET", "Choose an available preset role.")
	case "createRole":
		d, e := tools.Parse[api.RoleDraft](body)
		if e != nil {
			return nil, e
		}
		r, e := users.NewRole(d, false)
		if e != nil {
			return nil, e
		}
		st.Roles[r.Id] = r
		return r, nil
	case "activateRole":
		if _, ok := st.Roles[roleID]; !ok {
			return nil, tools.Missing()
		}
		for id, r := range st.Roles {
			r.IsActive = id == roleID
			if r.IsActive {
				r.UpdatedAt = tools.Now()
			}
			st.Roles[id] = r
		}
		return s.bootstrap(*st), nil
	case "updateCounts":
		r, ok := st.Roles[roleID]
		if !ok {
			return nil, tools.Missing()
		}
		d, e := tools.Parse[api.Counts](body)
		if e != nil {
			return nil, e
		}
		r.IdeaCount = tools.Clamp(d.IdeaCount, 1, 20)
		r.QuestionCountPerIdea = tools.Clamp(d.QuestionCountPerIdea, 1, 10)
		r.UpdatedAt = tools.Now()
		st.Roles[roleID] = r
		return r, nil
	case "editIdea":
		i, ok := st.Ideas[ideaID]
		if !ok {
			return nil, tools.Missing()
		}
		d, e := tools.Parse[api.IdeaText](body)
		if e != nil {
			return nil, e
		}
		title, summary := strings.TrimSpace(d.Title), strings.TrimSpace(d.Summary)
		if title == "" {
			return nil, tools.Bad("INVALID_TITLE", "Idea title cannot be empty.")
		}
		if i.Title != title || i.Summary != summary {
			i.Title = title
			i.Summary = summary
			i.UpdatedAt = tools.Now()
			st.Ideas[ideaID] = i
		}
		return i, nil
	case "verifyProvider":
		d, e := tools.Parse[api.ProviderDraft](body)
		if e != nil {
			return nil, e
		}
		if d.ApiKey == nil || strings.TrimSpace(*d.ApiKey) == "" {
			return nil, tools.Bad("MISSING_API_KEY", "Enter an API key.")
		}
		domain, e := agents.NormalizeDomain(d.Domain)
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
			return nil, tools.Bad("INVALID_PROVIDER", "Choose a supported provider.")
		}
		selected.Domain = domain
		key := strings.TrimSpace(*d.ApiKey)
		if e = s.Client.Verify(ctx, *selected, key); e != nil {
			return nil, e
		}
		ciphertext, e := auth.Seal(s.Key, []byte(key))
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
		return nil, tools.Missing()
	case "patchSettings":
		patch, e := tools.Parse[api.SettingsPatch](body)
		if e != nil {
			return nil, e
		}
		if patch.Appearance != nil {
			v := *patch.Appearance
			if v != "system" && v != "light" && v != "dark" {
				return nil, tools.Bad("INVALID_APPEARANCE", "Choose System, Light, or Dark.")
			}
			st.Settings.Appearance = v
		}
		if patch.Selection != nil {
			sel := *patch.Selection
			if sel.Slot != "agent1" && sel.Slot != "agent2" && sel.Slot != "agent3" {
				return nil, tools.Bad("INVALID_SLOT", "Choose a valid model slot.")
			}
			valid := false
			for _, p := range s.providers(*st) {
				if p.Id == sel.ProviderId && p.HasApiKey && contains(p.Models, sel.ModelId) {
					valid = true
				}
			}
			if !valid {
				return nil, tools.Bad("PROVIDER_NOT_CONFIGURED", "Select a linked provider and supported model.")
			}
			for i, v := range st.Settings.Agents {
				if v.Slot == sel.Slot {
					st.Settings.Agents[i] = sel
				}
			}
		}
		if patch.ActiveAgent != nil {
			slot := *patch.ActiveAgent
			if slot != "agent1" && slot != "agent2" && slot != "agent3" {
				return nil, tools.Bad("INVALID_SLOT", "Choose a valid agent.")
			}
			if _, _, _, e := s.selectedAgent(*st, slot); e != nil {
				return nil, e
			}
			st.Settings.ActiveAgent = slot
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
				return nil, tools.Bad("PROVIDER_NOT_CONFIGURED", "Select a linked voice provider and model.")
			}
			st.Settings.Voice = sel
		}
		return st.Settings, nil
	case "generateIdeas", "generateQuestions", "generateAnswer":
		return s.generate(ctx, st, name, roleID, ideaID, qID, body)
	default:
		return nil, tools.Missing()
	}
}
func (s *Service) selected(st database.State) (api.Provider, string, string, error) {
	return s.selectedAgent(st, st.Settings.ActiveAgent)
}
func (s *Service) selectedAgent(st database.State, slot string) (api.Provider, string, string, error) {
	var sel api.Selection
	for _, v := range st.Settings.Agents {
		if v.Slot == slot {
			sel = v
		}
	}
	for _, p := range s.providers(st) {
		if p.Id == sel.ProviderId && p.HasApiKey && contains(p.Models, sel.ModelId) {
			key, e := auth.Unseal(s.Key, st.Credentials[p.Id])
			if e != nil {
				return p, "", "", tools.Bad("CREDENTIAL_UNAVAILABLE", "Could not decrypt the provider key. Check the server encryption key.")
			}
			return p, key, sel.ModelId, nil
		}
	}
	return api.Provider{}, "", "", tools.Bad("PROVIDER_NOT_CONFIGURED", fmt.Sprintf("Configure %s with a linked provider and model in Settings.", strings.Replace(slot, "agent", "Agent ", 1)))
}
func (s *Service) generate(ctx context.Context, st *database.State, operation, roleID, ideaID, qID string, body []byte) (result any, err error) {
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
			v, _ := tools.ErrorValue(err)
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
		e := api.Event{Id: uuid.NewString(), Operation: operation, Status: status, ProviderName: name, ProviderType: typ, ModelName: model, ErrorMessage: msg, RoleId: roleID, IdeaId: ideaID, QuestionId: qID, CreatedAt: tools.Now(), Usage: usage}
		st.Events[e.Id] = e
	}()
	var role api.Role
	var d api.IdeaDetail
	if operation == "generateIdeas" {
		var ok bool
		role, ok = st.Roles[roleID]
		if !ok {
			return nil, tools.Missing()
		}
	} else {
		d, err = conversations.Detail(*st, ideaID)
		if err != nil {
			return nil, err
		}
		role = d.Role
		roleID = role.Id
	}
	var req api.QuestionGeneration
	if operation == "generateQuestions" {
		req, err = tools.Parse[api.QuestionGeneration](body)
		if err != nil {
			return nil, err
		}
		if req.Mode != api.Initial && req.Mode != api.Replace {
			return nil, tools.Bad("INVALID_MODE", "Choose initial or replace generation.")
		}
		if req.Mode == api.Initial && len(d.Questions) > 0 {
			return nil, tools.Conflict("Questions already exist. Choose Regenerate to replace them.")
		}
	}
	var pair api.QuestionPair
	if operation == "generateAnswer" {
		var ok bool
		pair, ok = st.Questions[qID]
		if !ok || pair.IdeaId != ideaID {
			return nil, tools.Missing()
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
	var messages []agents.Message
	switch operation {
	case "generateIdeas":
		messages = []agents.Message{{Role: "system", Content: conversations.IdeasSystem}, {Role: "user", Content: fmt.Sprintf("Generate exactly %d interview preparation ideas for role %q at target level %q. Focus: %s", role.IdeaCount, role.Name, role.TargetLevel, role.FocusDescription)}}
	case "generateQuestions":
		messages = []agents.Message{{Role: "system", Content: conversations.QuestionsSystem}, {Role: "user", Content: fmt.Sprintf("You're %s. Generate exactly %d interview questions for idea: %s\nWrite every question in Cantonese (Traditional Chinese, Hong Kong style).", role.Name, role.QuestionCountPerIdea, d.Idea.Summary)}}
	default:
		messages = []agents.Message{{Role: "system", Content: conversations.AnswerSystem}, {Role: "user", Content: fmt.Sprintf("Role: %s\nIdea: %s\nQuestion: %s\nWrite the answer in Cantonese (Traditional Chinese, Hong Kong style).", role.Name, d.Idea.Summary, pair.Question)}}
	}
	completion, e := s.Client.Complete(ctx, provider, key, model, messages)
	if e != nil {
		return nil, e
	}
	if operation == "generateQuestions" {
		completion, e = s.cantoneseQuestions(ctx, provider, key, model, messages, role.QuestionCountPerIdea, completion)
		if e != nil {
			return nil, e
		}
	}
	usage = completion.Usage
	ts := tools.Now()
	switch operation {
	case "generateIdeas":
		generated, e := conversations.DecodeIdeas(completion.Content, role.IdeaCount)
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
		return conversations.Ideas(*st, roleID), nil
	case "generateQuestions":
		generated, e := conversations.DecodeQuestions(completion.Content, role.QuestionCountPerIdea)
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
		return conversations.Detail(*st, ideaID)
	default:
		answer := strings.TrimSpace(completion.Content)
		if answer == "" {
			return nil, tools.Bad("EMPTY_GENERATED_CONTENT", "The provider returned an empty answer.")
		}
		pair.Answer = answer
		pair.Status = "answered"
		pair.UpdatedAt = ts
		st.Questions[qID] = pair
		return pair, nil
	}
}

// cantoneseQuestions re-asks once when a provider ignores the language instruction.
// Wrong-language output must never be saved as interview questions.
func (s *Service) cantoneseQuestions(ctx context.Context, provider api.Provider, key, model string, messages []agents.Message, count int, first agents.Completion) (agents.Completion, error) {
	questions, e := conversations.DecodeQuestions(first.Content, count)
	if e != nil || conversations.AllCantonese(questions) {
		return first, nil
	}
	retry := append(append([]agents.Message{}, messages...), agents.Message{Role: "user", Content: conversations.QuestionsLanguageReminder})
	second, e := s.Client.Complete(ctx, provider, key, model, retry)
	if e != nil {
		return agents.Completion{}, e
	}
	questions, e = conversations.DecodeQuestions(second.Content, count)
	if e != nil {
		return agents.Completion{}, e
	}
	if !conversations.AllCantonese(questions) {
		return agents.Completion{}, tools.Bad("WRONG_LANGUAGE", "The provider answered in the wrong language. Try again or choose another model in Settings.")
	}
	second.Usage = addUsage(first.Usage, second.Usage)
	return second, nil
}

func addUsage(a, b *api.Usage) *api.Usage {
	if a == nil {
		return b
	}
	if b == nil {
		return a
	}
	sum := func(x, y *int) *int {
		switch {
		case x == nil:
			return y
		case y == nil:
			return x
		default:
			v := *x + *y
			return &v
		}
	}
	return &api.Usage{InputTokens: sum(a.InputTokens, b.InputTokens), OutputTokens: sum(a.OutputTokens, b.OutputTokens), TotalTokens: sum(a.TotalTokens, b.TotalTokens)}
}
