package app

import (
	"net/http"
	"testing"

	"roleprep/internal/api"
)

func TestOpenCodeSelectionWithOpenRouterConnected(t *testing.T) {
	s, h := fixture(t)
	seed(t, h)
	key := "demo-key"
	providers := make(map[string]api.Provider)
	for _, draft := range []api.ProviderDraft{
		{Type: "openRouter", Domain: "openrouter.ai", ApiKey: &key},
		{Type: "openCode", Domain: "opencode.ai", ApiKey: &key},
	} {
		p := decoded[api.Provider](t, request(t, h, http.MethodPost, "/api/providers/verify", draft, http.StatusOK))
		if !p.HasApiKey || len(p.Models) == 0 {
			t.Fatalf("connected %s must offer selectable models", p.Type)
		}
		providers[p.Type] = p
	}
	for _, slot := range []string{"agent1", "agent2", "agent3"} {
		for _, typ := range []string{"openRouter", "openCode"} {
			p := providers[typ]
			selection := api.Selection{Slot: slot, ProviderId: p.Id, ModelId: p.Models[0].Id}
			request(t, h, http.MethodPatch, "/api/settings", api.SettingsPatch{Selection: &selection}, http.StatusOK)
			boot := decoded[api.Bootstrap](t, request(t, h, http.MethodGet, "/api/bootstrap", nil, http.StatusOK))
			found := false
			for _, saved := range boot.Settings.Agents {
				if saved.Slot == slot {
					found = saved == selection
				}
			}
			if !found {
				t.Fatalf("%s selection for %s did not persist", typ, slot)
			}
		}
	}
	st, err := s.Store.Read()
	if err != nil {
		t.Fatal(err)
	}
	p, selectedKey, modelID, err := s.selected(st)
	if err != nil || p.Id != providers["openCode"].Id || selectedKey != key || modelID != providers["openCode"].Models[0].Id {
		t.Fatalf("generation did not resolve the saved OpenCode selection: provider=%s model=%s err=%v", p.Type, modelID, err)
	}
}
