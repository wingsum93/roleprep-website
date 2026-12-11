package assets

import _ "embed"

//go:embed presets.json
var Presets []byte

//go:embed models.json
var Models []byte
