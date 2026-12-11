package app

import (
	"context"
	"encoding/json"
	"net/http"
	"testing"

	"github.com/google/uuid"
	"roleprep/internal/agents"
	"roleprep/internal/api"
)

type agentRecordingClient struct {
	agents.DemoProvider
	selections []api.Selection
}

func (c *agentRecordingClient) Complete(ctx context.Context, provider api.Provider, key, model string, messages []agents.Message) (agents.Completion, error) {
	c.selections = append(c.selections, api.Selection{ProviderId: provider.Id, ModelId: model})
	return c.DemoProvider.Complete(ctx, provider, key, model, messages)
}

func TestSwitchAgentPersistsAndPowersAllGeneration(t *testing.T) {
	s, h := fixture(t)
	boot := seed(t, h)
	if boot.Settings.ActiveAgent != "agent1" {
		t.Fatal("new workspaces must default to Agent 1")
	}
	client := &agentRecordingClient{}
	s.Client = client
	key := "demo-key"
	for i, typ := range []string{"chatGPT", "openRouter", "deepSeek"} {
		domain := []string{"api.openai.com", "openrouter.ai", "api.deepseek.com"}[i]
		p := decoded[api.Provider](t, request(t, h, http.MethodPost, "/api/providers/verify", api.ProviderDraft{Type: typ, Domain: domain, ApiKey: &key}, http.StatusOK))
		slot := []string{"agent1", "agent2", "agent3"}[i]
		selection := api.Selection{Slot: slot, ProviderId: p.Id, ModelId: p.Models[0].Id}
		request(t, h, http.MethodPatch, "/api/settings", api.SettingsPatch{Selection: &selection, ActiveAgent: &slot}, http.StatusOK)
		boot = decoded[api.Bootstrap](t, request(t, h, http.MethodGet, "/api/bootstrap", nil, http.StatusOK))
		if boot.Settings.ActiveAgent != slot {
			t.Fatalf("active agent did not persist: %s", boot.Settings.ActiveAgent)
		}
		ideas := decoded[[]api.Idea](t, request(t, h, http.MethodPost, "/api/roles/"+boot.ActiveRoleId+"/ideas/generate", api.Operation{OperationId: uuid.NewString()}, http.StatusOK))
		detail := decoded[api.IdeaDetail](t, request(t, h, http.MethodPost, "/api/ideas/"+ideas[0].Id+"/questions/generate", api.QuestionGeneration{Mode: api.Initial, OperationId: uuid.NewString()}, http.StatusOK))
		request(t, h, http.MethodPost, "/api/ideas/"+ideas[0].Id+"/questions/"+detail.Questions[0].Id+"/answer", api.Operation{OperationId: uuid.NewString()}, http.StatusOK)
		if len(client.selections) != (i+1)*3 {
			t.Fatalf("expected three generation calls per agent, got %d", len(client.selections))
		}
		for _, call := range client.selections[i*3:] {
			if call.ProviderId != selection.ProviderId || call.ModelId != selection.ModelId {
				t.Fatalf("generation did not use %s: %+v", slot, call)
			}
		}
	}
}

func TestSwitchAgentRejectsUnavailableSelections(t *testing.T) {
	_, h := fixture(t)
	seed(t, h)
	for _, slot := range []string{"agent2", "agent4", ""} {
		request(t, h, http.MethodPatch, "/api/settings", api.SettingsPatch{ActiveAgent: &slot}, http.StatusBadRequest)
	}
	p := configure(t, h)
	selection := api.Selection{Slot: "agent2", ProviderId: p.Id, ModelId: p.Models[0].Id}
	request(t, h, http.MethodPatch, "/api/settings", api.SettingsPatch{Selection: &selection}, http.StatusOK)
	request(t, h, http.MethodDelete, "/api/providers/"+p.Id+"/key", nil, http.StatusOK)
	request(t, h, http.MethodPatch, "/api/settings", api.SettingsPatch{ActiveAgent: &selection.Slot}, http.StatusBadRequest)
	settings := decoded[api.Settings](t, request(t, h, http.MethodGet, "/api/settings", nil, http.StatusOK))
	if settings.ActiveAgent != "agent1" {
		t.Fatal("failed switches must preserve the current agent")
	}
}

func TestExistingSettingsDefaultToAgentOne(t *testing.T) {
	s, h := fixture(t)
	seed(t, h)
	settings := decoded[map[string]any](t, request(t, h, http.MethodGet, "/api/settings", nil, http.StatusOK))
	delete(settings, "activeAgent")
	data, err := json.Marshal(settings)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.Store.DB.Exec("UPDATE settings SET payload=? WHERE id=1", string(data)); err != nil {
		t.Fatal(err)
	}
	boot := decoded[api.Bootstrap](t, request(t, h, http.MethodGet, "/api/bootstrap", nil, http.StatusOK))
	if boot.Settings.ActiveAgent != "agent1" {
		t.Fatal("existing workspaces must keep using Agent 1")
	}
}
