package users

import (
	"github.com/google/uuid"
	"roleprep/internal/api"
	"roleprep/internal/tools"
	"sort"
	"strings"
)

// DefaultSettings returns the preferences for the local workspace owner.
// This private workspace does not implement user accounts.
func DefaultSettings() api.Settings {
	return api.Settings{ActiveAgent: "agent1", Appearance: "system", Agents: []api.Selection{{Slot: "agent1"}, {Slot: "agent2"}, {Slot: "agent3"}}, Voice: api.VoiceSelection{ModelId: "openai/whisper-large-v3-turbo"}}
}
func NewRole(d api.RoleDraft, active bool) (api.Role, error) {
	name, level := strings.TrimSpace(d.Name), strings.TrimSpace(d.TargetLevel)
	if name == "" || level == "" {
		return api.Role{}, tools.Bad("INVALID_ROLE", "Enter a role name and target level.")
	}
	ts := tools.Now()
	return api.Role{Id: uuid.NewString(), Name: name, TargetLevel: level, FocusDescription: strings.TrimSpace(d.FocusDescription), IdeaCount: tools.Clamp(d.IdeaCount, 1, 20), QuestionCountPerIdea: tools.Clamp(d.QuestionCountPerIdea, 1, 10), IsActive: active, CreatedAt: ts, UpdatedAt: ts}, nil
}
func Roles(saved map[string]api.Role) []api.Role {
	out := []api.Role{}
	for _, r := range saved {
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
