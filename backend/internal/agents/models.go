package agents

import (
	"github.com/google/uuid"
	"roleprep/internal/api"
	"strings"
)

func ProviderID(typ string) string {
	return uuid.NewSHA1(uuid.NameSpaceDNS, []byte("roleprep.provider."+typ)).String()
}
func VoiceModels(typ string) []api.Model {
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
