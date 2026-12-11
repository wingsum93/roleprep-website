# Data and AI Contracts

This is the current domain contract plus explicitly labeled web adaptations. Dates below are stored as Swift `Date`; proposed web payloads should use ISO-8601 timestamps and UUID strings.

## Persisted content

| Entity | Fields | Relationships / behavior |
| --- | --- | --- |
| Role | `id: UUID`, `name: String`, `targetLevel: String`, `focusDescription: String`, `ideaCount: Int`, `questionCountPerIdea: Int`, `isActive: Bool`, `createdAt`, `updatedAt` | Parent of ideas. Required name/level are validated by the creation view model. Counts normalize to 1–20 and 1–10. Draft defaults: 5 / 3. |
| Idea | `id`, `roleId`, `title`, `summary`, `importance: Int`, `difficulty: Int`, `status: String`, `createdAt`, `updatedAt` | Parent of question pairs. AI scores clamp to 1–5. New generated ideas use `notStarted`. Editing validates title, permits blank summary. |
| QuestionPair | `id`, `ideaId`, `question: String`, `answer: String`, `difficulty: Int`, `status: String`, `createdAt`, `updatedAt` | Question and AI reference answer share one row. New answer is empty, status `notStarted`; answer generation sets `answered`. No user-authored response field. |
| LLMProvider | Persisted: `id`, `typeRawValue`, `displayName`, `baseURLString`, `createdAt`, `updatedAt` | Domain conversion supplies static catalog and credential-storage key. Selected model belongs to settings, not this stored row. Metadata excludes the API key. One logical row per provider type. |
| Event | `id`, `operationRawValue`, `statusRawValue`, `providerTypeRawValue`, `providerDisplayName`, `modelName`, nullable `promptTokens`, `completionTokens`, `totalTokens`, nullable `errorMessage`, nullable `roleID`, `ideaID`, `questionPairID`, `createdAt` | Historical snapshot. Operation: `generateIdeas`, `generateQuestions`, `generateAnswer`; status: `success` / `failure`. No end time, latency, price, or saved prompt body. |

Sources: [RoleEntity](../../RolePrep/Data/Entities/RoleEntity.swift), [IdeaEntity](../../RolePrep/Data/Entities/IdeaEntity.swift), [QuestionPairEntity](../../RolePrep/Data/Entities/QuestionPairEntity.swift), [LLMProviderEntity](../../RolePrep/Data/Entities/LLMProviderEntity.swift), [EventEntity](../../RolePrep/Data/Entities/EventEntity.swift).

```mermaid
erDiagram
    ROLE ||--o{ IDEA : owns
    IDEA ||--o{ QUESTION_PAIR : owns
    ROLE o|--o{ EVENT : context
    IDEA o|--o{ EVENT : context
    QUESTION_PAIR o|--o{ EVENT : context
```

The iOS models use scalar UUID references, without declared SwiftData relationships or automatic cascade rules. The view model explicitly deletes children during replacement. Event context IDs can outlive deleted content.

**Proposed web adaptation:** use foreign keys and transactional child replacement for live content. Preserve event snapshots when content is replaced; choose nullable foreign keys with `ON DELETE SET NULL`, or separate historical context IDs, rather than cascading event deletion. Add a stable `position` for questions if generation order matters; current difficulty sorting does not define tie order.

## Settings and secrets

| Current field | Default / storage | Used by |
| --- | --- | --- |
| `selectedProviderID`, `selectedModel` | Nil provider and catalog default model; UserDefaults stores provider UUID, model name, provider type. | Agent 1: all production generation. A default model alone does not configure a provider/key. |
| `agent2Selection`, `agent3Selection` | Nil provider and default model; separate UserDefaults fields. | Settings only. |
| `selectedVoiceProviderID`, `selectedVoiceModel` | Nil provider; `openai/whisper-large-v3-turbo`; UserDefaults. | Voice configuration only. |
| `generationCount` | 1, constrained to 1–3; UserDefaults. | Legacy setting retained in storage; does not determine current idea/question generation counts and has no current Settings control. |
| `appearance` | `system`; UserDefaults. | App root; supports `system`, `light`, `dark`. |
| `current_role_id` | UUID string; UserDefaults. | Active role lookup, with legacy active-flag fallback. |
| `AppSettings.apiKey` | Optional; legacy Keychain service `com.roleprep.ai-settings`. | Compatibility field. Current ChatManager credentials come from provider-specific storage, not this setting. |
| Provider keys | Keychain service `com.roleprep.api-keys`, account from `type.defaultAPIKeyStorageKey`. | AI requests and configured-provider filtering. ChatGPT/openAI share the openAI credential identity. |

Keys are trimmed; writing nil/blank through `APIKeyManager` deletes them. Keychain uses `AfterFirstUnlockThisDeviceOnly`. Ordinary preferences contain model/provider identifiers, never the actual provider secret. Unknown saved model names fall back through the catalog resolver; a missing provider still prevents generation.

Sources: [AppSettings](../../RolePrep/Data/Repository/AppSettings.swift), [KeychainAppSettingsRepository](../../RolePrep/Data/Repository/KeychainAppSettingsRepository.swift), [APIKeyManager](../../RolePrep/Core/Storage/APIKeyManager.swift).

**Proposed hosted-web adaptation:** separate public provider metadata from encrypted credentials on the server. Return `hasAPIKey`, not the stored secret, to the browser. Authenticate and scope operations to the owning workspace/user if accounts are introduced. Do not translate Keychain storage into plaintext browser localStorage. A session-only key mode is an alternative product choice, not implemented parity.

## AI operation contracts

All operations currently use Agent 1's selected provider and model. They await a complete response rather than streaming tokens into the UI. They do not maintain a conversational message history, use retrieval, attach a CV, or call agent tools. Usage is optional and propagated into events.

### Ideas

Inputs: role name, target level, focus description, requested idea count clamped to 1–20.

Current system prompt:

```text
Output only valid JSON. Do not include markdown. Use this exact shape: {"ideas":[{"title":"...","summary":"...","importance":1,"difficulty":1}]}. Importance and difficulty must be integers from 1 to 5.
```

Current user prompt template:

```text
Generate exactly {ideaCount} interview preparation ideas for role "{roleName}" at target level "{targetLevel}". Focus: {focusDescription}
```

Required parsed shape:

```json
{
  "ideas": [
    {
      "title": "API Contract Design",
      "summary": "Design versioned APIs with clear error semantics.",
      "importance": 5,
      "difficulty": 4
    }
  ]
}
```

The example shows one element; the actual response must contain at least the requested number after normalization. Extra elements are truncated. Blank titles are discarded; blank summaries are accepted. Importance/difficulty must decode as integers, then clamp to 1–5. There is no explicit output-language instruction for ideas and no topic deduplication.

### Questions

Inputs: role name, idea **summary**, requested question count clamped to 1–10.

Current system prompt:

```text
Output in Cantonese. Output only valid JSON. Do not include markdown. Use this exact shape: {"questions":["..."]}.
```

Current user prompt template:

```text
You're {roleName}. Generate exactly {questionCount} interview questions for idea: {ideaDescription}
```

Required parsed shape:

```json
{"questions":["How would you evolve this API without breaking existing clients?"]}
```

The app trims each question, removes blanks, rejects fewer than requested, and truncates extras. It saves each question with an empty answer and the parent idea's difficulty. It does not separately supply idea title, target level, or focus.

### Reference answer

Inputs: role name, idea summary, question text.

Current system prompt:

```text
Output in Cantonese. Return a clear interview answer in markdown. Include concise structure, bullets when useful, and no JSON wrapper.
```

Current user prompt template:

```text
Role: {roleName}
Idea: {ideaDescription}
Question: {question}
```

The response is a plain Markdown string, trimmed and required to be nonempty. It is stored verbatim after trimming; no app-specific JSON wrapper is decoded. A web renderer should safely render headings, lists, emphasis, and code without executing generated HTML or scripts.

Source for exact prompts and JSON fence stripping: [ChatManager](../../RolePrep/Core/Network/ChatManager.swift), [ChatAnswerGenerator](../../RolePrep/Features/QuestionPractice/QuestionPracticeViewModel.swift).

### Parsing and error contract

Idea/question JSON parsing tolerates a leading Markdown code fence by removing its first line and trailing fence. It does not recover arbitrary prose surrounding JSON or perform a repair request. Missing/wrong fields, noninteger scores, malformed JSON, or insufficient usable items fail the operation. There is no automatic retry or fallback model.

Errors include missing API key, missing model, invalid response, empty response, decode failure, insufficient item count, provider HTTP errors, and underlying transport/storage errors. LLMKit unauthorized/rate-limited errors map to HTTP 401/429 messages. The app presents human-readable strings rather than stable application error codes.

**Proposed web adaptation:** keep the validation rules, but expose structured errors such as `PROVIDER_NOT_CONFIGURED`, `INVALID_GENERATED_CONTENT`, `INCOMPLETE_GENERATED_CONTENT`, `PROVIDER_RATE_LIMITED`, and `PERSISTENCE_FAILED`. Include expected/actual counts where relevant; do not echo secrets or raw request headers.

## Provider transport behavior

The following describes the inspected sibling `../LLMKit` source, not network verification against current services.

| Exposed tile | Default domain | Generation API | Verify before saving |
| --- | --- | --- | --- |
| ChatGPT | `api.openai.com` | OpenAI Responses: `POST /v1/responses` | `GET /v1/models` |
| OpenRouter | `openrouter.ai` | Chat completions: `POST /api/v1/chat/completions` | `GET /api/v1/key` |
| OpenCode | `api.example.com` placeholder | Chat completions: `POST /v1/chat/completions` | `GET /v1/models`; catalog is empty, so not selectable for generation. |
| DeepSeek | `api.deepseek.com` | Chat completions: `POST /chat/completions` | `GET /models` |
| NVIDIA | `integrate.api.nvidia.com` | Chat completions: `POST /v1/chat/completions` | A small chat request using the first catalog model, user prompt `Reply with OK.`, `max_tokens: 1`, `stream: false`. |

Verification uses Bearer authorization and accepts a 2xx response. A successful key verification does not prove every model is available or that JSON generation will succeed. Model lists are compiled/bundled catalogs, not populated by the verification response. `openAI`, `anthropic`, and `customOpenAICompatible` enum cases also exist in LLMKit, but are not separate exposed tiles in its custom `allCases` list. Do not infer a working Anthropic integration from the enum alone.

Endpoint input is normalized to a bare lowercase domain. Full HTTP/HTTPS URLs contribute their host; custom paths/query are not preserved. Bare inputs containing path/query/port/user-info syntax are rejected; explicit ports are rejected; domain labels require at least two segments. Requests reconstruct HTTPS URLs using provider-specific paths. This is not arbitrary localhost/custom-path endpoint support.

Dependency evidence: [LLMProviderID](../../../LLMKit/Sources/LLMCore/LLMProviderID.swift), [LLMProviderDescriptor](../../../LLMKit/Sources/LLMCore/LLMProfile.swift), [LLMProviderEndpoint](../../../LLMKit/Sources/LLMCore/LLMProviderEndpoint.swift), [LLMProviderVerifier](../../../LLMKit/Sources/LLMNetworking/LLMProviderVerifier.swift), [LLMProfileClient](../../../LLMKit/Sources/LLMNetworking/LLMProfileClient.swift), [model catalog](../../../LLMKit/Sources/LLMCore/LLMModel.swift). These links require the sibling checkout.

## Voice catalog

ChatGPT's voice picker includes `openai/whisper-1`, `openai/gpt-4o-mini-transcribe`, and `openai/gpt-4o-transcribe`. OpenRouter's picker includes all ten `VTTModel` cases, including those three plus Whisper Large V3 Turbo, Parakeet TDT, Whisper Large V3, Qwen3 ASR Flash, Voxtral Mini Transcribe, MAI Transcribe 1.5, and Chirp 3. Billing-unit labels are token/time metadata; no transcription billing calculation or request exists in this app.

Source: [VTTModel](../../RolePrep/Data/Repository/VTTModel.swift). Copying these settings is parity; building voice practice is a separate feature.
