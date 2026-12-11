package jobs

import (
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"strings"
)

type CachedOperation struct {
	Scope  string
	Data   json.RawMessage
	Status int
}

// IsRead identifies operations that do not mutate the workspace.
func IsRead(name string) bool {
	return strings.HasPrefix(name, "get") || strings.HasPrefix(name, "list")
}

// IsOperation identifies requests whose results are persisted for deduplication.
func IsOperation(name string) bool { return strings.HasPrefix(name, "generate") || name == "onboard" }

// Scope fingerprints a request independently of JSON object field ordering.
func Scope(name string, ids map[string]string, body []byte) string {
	encoded, _ := json.Marshal(ids)
	var fields map[string]json.RawMessage
	_ = json.Unmarshal(body, &fields)
	canonical, _ := json.Marshal(fields)
	return fmt.Sprintf("%x", sha256.Sum256(append(append([]byte(name), encoded...), canonical...)))
}
