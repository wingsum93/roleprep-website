package conversations

import (
	"roleprep/internal/api"
	"roleprep/internal/database"
	"roleprep/internal/tools"
	"sort"
	"strings"
)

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
func Ideas(st database.State, roleID string) []api.Idea {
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
func Detail(st database.State, id string) (api.IdeaDetail, error) {
	i, ok := st.Ideas[id]
	if !ok {
		return api.IdeaDetail{}, tools.Missing()
	}
	r, ok := st.Roles[i.RoleId]
	if !ok {
		return api.IdeaDetail{}, tools.Missing()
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
