package conversations

import (
	"encoding/json"
	"fmt"
	"roleprep/internal/api"
	"roleprep/internal/tools"
	"strings"
)

const IdeasSystem = `Output only valid JSON. Do not include markdown. Use this exact shape: {"ideas":[{"title":"...","summary":"...","importance":1,"difficulty":1}]}. Importance and difficulty must be integers from 1 to 5.`
const QuestionsSystem = `Output in Cantonese. Output only valid JSON. Do not include markdown. Use this exact shape: {"questions":["..."]}.`
const AnswerSystem = `Output in Cantonese. Return a clear interview answer in markdown. Include concise structure, bullets when useful, and no JSON wrapper.`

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
func DecodeIdeas(text string, count int) ([]api.SeedIdea, error) {
	var r struct {
		Ideas []struct {
			Title      *string `json:"title"`
			Summary    *string `json:"summary"`
			Importance *int    `json:"importance"`
			Difficulty *int    `json:"difficulty"`
		} `json:"ideas"`
	}
	if json.Unmarshal(stripFence(text), &r) != nil {
		return nil, tools.Bad("INVALID_GENERATED_CONTENT", "The provider returned invalid idea JSON.")
	}
	out := []api.SeedIdea{}
	for _, i := range r.Ideas {
		if i.Title == nil || i.Summary == nil || i.Importance == nil || i.Difficulty == nil {
			return nil, tools.Bad("INVALID_GENERATED_CONTENT", "The idea response is missing required fields.")
		}
		title := strings.TrimSpace(*i.Title)
		if title != "" {
			out = append(out, api.SeedIdea{Title: title, Summary: strings.TrimSpace(*i.Summary), Importance: tools.Clamp(*i.Importance, 1, 5), Difficulty: tools.Clamp(*i.Difficulty, 1, 5), Status: "notStarted"})
		}
	}
	if len(out) < count {
		return nil, tools.Bad("INCOMPLETE_GENERATED_CONTENT", fmt.Sprintf("Expected %d ideas, received %d usable ideas.", count, len(out)))
	}
	return out[:count], nil
}
func DecodeQuestions(text string, count int) ([]string, error) {
	var r struct {
		Questions []string `json:"questions"`
	}
	if json.Unmarshal(stripFence(text), &r) != nil {
		return nil, tools.Bad("INVALID_GENERATED_CONTENT", "The provider returned invalid question JSON.")
	}
	out := []string{}
	for _, q := range r.Questions {
		if q = strings.TrimSpace(q); q != "" {
			out = append(out, q)
		}
	}
	if len(out) < count {
		return nil, tools.Bad("INCOMPLETE_GENERATED_CONTENT", fmt.Sprintf("Expected %d questions, received %d usable questions.", count, len(out)))
	}
	return out[:count], nil
}
