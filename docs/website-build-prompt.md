You are a senior full-stack engineer. Build a working, responsive website called **RolePrep**, reproducing the implemented behavior of an existing iOS app. Implement the application, persistence, provider integrations, and meaningful tests. Continue through implementation and verification; do not stop at a plan or a visual mockup.

## Product and scope

RolePrep is a personal AI-assisted interview preparation workspace:

**Select a professional role → browse preparation topics (“ideas”) → generate interview questions for a topic → generate and read a Cantonese reference answer to a question.**

Users supply their own AI provider keys. Saved content is reusable without another AI request. Every AI operation is explicitly triggered by the user.

Implement all functioning features below, including the existing Agent 2/3 and voice **configuration** screens. Those settings do not imply connected execution features.

Do not build mock interviews, user-answer submission, scoring, timers, weakness analysis, a knowledge-map visualization, mark-complete actions, mastery/progress dashboards, audio recording/transcription, notifications, payments, subscriptions, sharing, iOS import/export, or new account/sync features. These were not implemented in the iOS app. Omit placeholder navigation and inert controls. A question with status `answered` means an AI reference answer was saved, not that the user mastered it.

This prompt defines behavior independently of the iOS implementation. If source materials are available, use `doc/web-conversion/` for detailed evidence and workflows, `RolePrep/PresetRoles.json` for seed content, and the sibling `LLMKit` model catalogs for exact model metadata. Older `doc/feature.md`, `doc/must-have.md`, and `doc/design.md` contain unimplemented or superseded ideas; they must not expand the scope. The exact preset JSON is also included at the end of this prompt.

## Implementation defaults

- If the target repository already has a suitable stack, use its conventions. Use Go for the backend and React with TypeScript for the frontend. Define the Go API with OpenAPI and generate the TypeScript client from that contract; do not maintain separate handwritten API DTOs. Use a persistent SQL database. Explain the chosen stack briefly and proceed without asking routine framework questions.
- Default to one private workspace, running locally. Do not add a public multi-user service or publish/deploy it. If integrating into an existing authenticated application, respect its existing ownership boundaries.
- Persist application data across page reloads and server restarts. Include schema migrations and first-run setup instructions. Do not use in-memory arrays as production storage.
- Keep presentation components driven by state and callbacks; put validation, persistence, generation, and provider logic in focused services/repositories. Use explicit actions/effects and loading, empty, success, and error states. Keep routing centralized.
- Perform provider requests on the server. Store provider keys encrypted at rest with an environment-supplied encryption secret. Never put saved keys in browser storage, client bundles, logs, or API read responses. Return linked-key state such as `hasAPIKey` instead. Supply an `.env.example` with placeholders, never actual secrets.
- Fake AI responses belong only in tests or a clearly labeled, opt-in development mode. Production generation must use real configured providers. Without a key, onboarding and local editing still work; generation shows a useful configuration-required state.
- Use English interface labels and Cantonese AI questions/reference answers as specified below. Do not add a language-selection feature.

## Required features

### 1. First-run onboarding

- When there are no saved roles, show a two-step introduction and preset-role picker. Select the first preset initially. The normal app workspace becomes available after successful role setup.
- Use the four bundled presets: Senior iOS Engineer (8 ideas, 4 questions per idea), Product Manager (6/3), Backend Engineer (7/4), and Senior Android Developer (6/4).
- Confirmation creates one active role and copies its bundled ideas. It does not call AI, request an API key, or create questions/answers.
- Seed atomically and idempotently: retry or double-click must not create duplicate roles or a partial seed. A storage-load error must show an error, not be interpreted as an empty workspace.
- Once saved roles exist, subsequent visits restore the workspace rather than repeating onboarding.

### 2. Roles and generation counts

- Provide a saved-role picker from Home, showing the active role and roles ordered by most recent update.
- Create Role fields: role name, target level, optional focus description, idea count, and questions per idea. Trim text; require nonblank name and level. Default counts are 5 and 3. Normalize idea count to integers in 1–20 and questions per idea to integers in 1–10.
- Creating a custom role saves it **inactive**, returns to the role picker, and leaves the previous active role unchanged. Selecting the new role is a separate action.
- Activating a role makes exactly that role active, persists the selection, updates its timestamp, and reloads Home. Keep each role's content separate.
- Home has a count-settings dialog with drafts, Save, and Cancel. Saving changes only that role's future generation counts. It does not regenerate or resize existing content.
- Do not add role deletion or general editing of saved role names/levels.

### 3. Home and ideas

- Show the active role and only its ideas. Include appropriate no-active-role and no-ideas states.
- Show topic title, summary, status, importance, and difficulty where useful. Order activity groups as: in-progress first (`inProgress`, `active`, `started`), unstarted/unknown second, completed last (`completed`, `complete`, `done`), comparing case-insensitively after normalization. Within each group, use `updatedAt` descending. Importance is not the final primary sort.
- Provide an explicit Generate/Regenerate ideas action using the active role's name, target level, focus, and idea count.
- Validate the entire AI result before mutation. Successful replacement deletes that role's previous ideas and all descendant questions/answers, then saves exactly the requested number of new ideas with `notStarted` status. Preserve every other role's data.
- For replacement of existing content, explain the destructive effect and ask for intentional confirmation. This is a deliberate web improvement over the iOS action.
- Replacement must be one database transaction. AI, parsing, validation, or storage failure must preserve the previous content.
- Add Edit Ideas mode with a per-idea editor for title and summary. Trim both; require a title, allow an empty summary. Cancel discards changes. An unchanged Save makes no write. Successful edits update the timestamp and reorder the list. Keep existing questions/answers, status, and scores; do not auto-regenerate them.

### 4. Idea detail and interview questions

- Clicking an idea opens its own URL, shows title/summary/status/importance/difficulty, and loads saved questions. Reading never triggers generation automatically.
- Show Generate questions for an empty idea and Regenerate questions for an existing set. Clearly explain replacement of existing answers when regenerating.
- Generate with the role name, idea **summary**, and the role's `questionCountPerIdea`. Do not substitute the legacy global generation count or invent separate Agent assignments.
- Trim questions, drop blank entries, reject fewer than requested, and truncate extras. Save new questions with empty answers, inherited idea difficulty, and `notStarted` status.
- Regeneration replaces only this idea's questions/answers, atomically, after validation. Initial generation must return existing data or reject an already populated idea rather than append duplicate sets.
- Preserve initial-versus-replace mode on retry. Disable duplicate submissions, show loading/error/retry states, and keep saved content intact on failure.
- Fetch questions by difficulty ascending, with a stable tie-breaker so reloading does not shuffle equal-difficulty questions.

### 5. Reference-answer page

- Clicking a question opens a separate URL under its idea. Validate the question's parent membership on both reads and writes.
- Display its saved Markdown answer immediately if present; otherwise show Generate answer. Do not call AI on entry.
- Generation uses role name, idea summary, and question text. Require a nonempty trimmed result, save it as Markdown, set question status to `answered`, and update its timestamp. Do not change the parent idea's status.
- Render headings, lists, emphasis, and code safely. Use a readable answer column and a compact sticky question header while scrolling.
- On failure, retain the question and saved data, show a dismissible error, and allow retry. The iOS banner disappears after approximately ten seconds; retain accessible error feedback long enough to understand/retry.
- Do not add answer editing, reference-answer regeneration after a saved answer is loaded, user-answer input, or scoring.

### 6. Providers and chat models

- Provider manager tiles: ChatGPT, OpenRouter, OpenCode, DeepSeek, NVIDIA. Default expanded tile: OpenRouter. Show linked-key providers first. Save one logical provider per type.
- Inputs are endpoint domain and API key. Trim keys. Normalize endpoints to a lowercase bare domain. Accept full HTTP/HTTPS input by extracting the hostname; do not preserve custom paths/query. Reject explicit ports, malformed domains, and unsupported bare path/user-info input. Build HTTPS requests with provider-specific paths.
- Validate server-side request destinations: custom domain entry must not enable requests to localhost/private/internal networks or unsafe redirect targets.
- Verify before saving; failure must not overwrite previous configuration. Prevent stale verification responses from committing a newer edited draft.
- A linked provider shows read-only endpoint and masked key state, plus Clear API Key. Clearing deletes the credential but keeps provider metadata. To replace a key through the UI, clear it then verify/save again. Do not add full provider deletion or renaming.
- Only show providers with both a linked key and a nonempty supported static model catalog in chat-model selection. OpenCode's current catalog is empty, so keep its explicit unavailable-model state rather than inventing compatibility.
- Model selection groups by provider, supports collapse/expand, and searches technical model IDs case-insensitively once the trimmed query has at least two characters. Shorter queries show all entries.
- Maintain three independent selections, labeled Agent 1, Agent 2, Agent 3. Restore a valid saved choice. Otherwise preselect the first available model locally, without persisting until Save. Closing without Save discards the draft.
- **All topic, question, and answer generation uses Agent 1 only.** Agent 2/3 are saved configuration, with no orchestration or other execution behavior. Label this clearly in settings.
- After key clearing, show that affected saved selections need configuration; do not silently change the provider/model used for a request.
- Put model catalogs in a versioned data module. Reuse supplied iOS/LLMKit catalogs if available. If unavailable, verify a small usable catalog for ChatGPT, OpenRouter, DeepSeek, and NVIDIA against their official documentation, record the source/date, and state that it differs from the original catalog. Do not fabricate model IDs or infer working providers from unused enum cases.

Provider adapter behavior to reproduce, verifying current request compatibility during implementation:

| Provider | Default domain | Generation | Verification |
| --- | --- | --- | --- |
| ChatGPT | `api.openai.com` | `POST /v1/responses` | `GET /v1/models` |
| OpenRouter | `openrouter.ai` | `POST /api/v1/chat/completions` | `GET /api/v1/key` |
| OpenCode | User-supplied domain; original default `api.example.com` is only a placeholder | `/v1/chat/completions` adapter shape; unavailable without catalog | `GET /v1/models` |
| DeepSeek | `api.deepseek.com` | `POST /chat/completions` | `GET /models` |
| NVIDIA | `integrate.api.nvidia.com` | `POST /v1/chat/completions` | Small chat request using a supported catalog model, `Reply with OK.`, `max_tokens: 1`, `stream: false` |

Verification uses Bearer authentication and requires a 2xx response. Model catalogs are not populated from verification responses. Generic verification does not guarantee access to every model. Normalize Responses and Chat Completions results into `{content, usage?}`, including optional input/output/total token counts. Await complete responses; streaming is not required.

### 7. Voice configuration only

- Settings includes a Voice Model picker and Voice Providers manager using the same provider records and keys as chat setup.
- Supported voice providers are ChatGPT and OpenRouter. Use the same generic provider verification; do not claim a transcription request was tested.
- ChatGPT offers `openai/whisper-1`, `openai/gpt-4o-mini-transcribe`, and `openai/gpt-4o-transcribe`.
- OpenRouter's configuration catalog contains those three plus `openai/whisper-large-v3-turbo`, `nvidia/parakeet-tdt-0.6b-v3`, `openai/whisper-large-v3`, `qwen/qwen3-asr-flash-2026-02-10`, `mistralai/voxtral-mini-transcribe`, `microsoft/mai-transcribe-1.5`, and `google/chirp-3`.
- Default voice model ID: `openai/whisper-large-v3-turbo`; no provider selected initially. These are original preference values, not assertions of current service availability.
- Support grouped browsing, the same two-character case-insensitive ID search, select, Save, and Cancel. Persist the voice preference while preserving every unrelated setting, especially Agent 2/3.
- Label this configuration-only. Do not request microphone access, upload audio, or implement transcription.

### 8. AI activity history

- Log success and failure for each logical AI operation: `generateIdeas`, `generateQuestions`, `generateAnswer`. Initial generation and regeneration use the same operation type.
- Save operation/provider/model snapshots, optional input/output/total tokens, sanitized failure message, optional role/idea/question IDs, and timestamp. Do not put prompt bodies, answers, or secrets in events.
- Display newest first, grouped using the user's local calendar: Today, Yesterday, 2–6 days before, then `floor(days / 7)` weeks before. Display operation, success/failure, provider, model, local time, available input/output token counts, and failure text.
- Missing usage stays unknown, not fabricated as zero. Failed provider resolution can use Unknown provider/model.
- Keep event snapshots when live content is replaced; handle deleted context without broken links. Do not turn History into a saved-preparation browser or cost dashboard.
- Ensure successful content commits and success-event writes have a consistent transaction boundary. Log a failed operation after rollback without masking the original error. Duplicate operation IDs must not duplicate content or logical events.

### 9. Appearance and support

- Persist System / Light / Dark and apply changes immediately. System follows the OS/browser preference. Use a three-option control, not a two-state switch.
- Include a functioning Contact Us mail link to `wingsum.developer@gmail.com` and display the web app's real version.
- Do not render clickable Notifications, Help Center, or About-detail rows with no behavior.

## AI prompts and output validation

Preserve these prompts and input meanings. Treat the placeholders as runtime data. Never include provider keys in prompts.

### Ideas

System:

```text
Output only valid JSON. Do not include markdown. Use this exact shape: {"ideas":[{"title":"...","summary":"...","importance":1,"difficulty":1}]}. Importance and difficulty must be integers from 1 to 5.
```

User:

```text
Generate exactly {ideaCount} interview preparation ideas for role "{roleName}" at target level "{targetLevel}". Focus: {focusDescription}
```

Decode `{ideas: [{title: string, summary: string, importance: integer, difficulty: integer}]}`. Trim titles/summaries; remove empty titles; allow empty summaries; clamp integer importance/difficulty to 1–5. Reject a result with fewer usable entries than requested; truncate extras. There is no separate language instruction for ideas.

### Questions

System:

```text
Always write in Cantonese (Traditional Chinese, Hong Kong style), regardless of the language of the role, idea, or summary. Output only valid JSON. Do not include markdown. Use this exact shape: {"questions":["..."]}.
```

User:

```text
You're {roleName}. Generate exactly {questionCount} interview questions for idea: {ideaDescription}
Write every question in Cantonese (Traditional Chinese, Hong Kong style).
```

Here `ideaDescription` is the saved idea summary. Decode `{questions: string[]}`, trim/remove blanks, require at least the requested count, and truncate extras. Do not silently add title, target level, or focus to this prompt. If every decoded question lacks Han characters (the provider ignored the language instruction), send one corrective turn that repeats the JSON requirement in Cantonese; a second wrong-language result fails the operation with `WRONG_LANGUAGE` and saves nothing. This language correction is the only permitted automatic retry.

### Reference answer

System:

```text
Always write in Cantonese (Traditional Chinese, Hong Kong style), regardless of the language of the role, idea, or question. Return a clear interview answer in markdown. Include concise structure, bullets when useful, and no JSON wrapper.
```

User:

```text
Role: {roleName}
Idea: {ideaDescription}
Question: {question}
Write the answer in Cantonese (Traditional Chinese, Hong Kong style).
```

Require nonempty trimmed Markdown; do not parse it as a JSON object.

Idea/question parsers may strip a surrounding Markdown code fence before JSON decoding. Do not accept arbitrary prose surrounding JSON, silently repair malformed content, fabricate missing items, automatically switch models, or automatically retry paid requests, except for the single question-language correction described above. Surface configuration, HTTP 401/429, transport, empty-output, schema, insufficient-count, and persistence failures as structured application errors with useful user messages.

## Data model

Use UUIDs and timestamps. Enforce relationships and replacement scopes in persistence.

- `Role`: id, name, targetLevel, focusDescription, ideaCount, questionCountPerIdea, isActive, createdAt, updatedAt.
- `Idea`: id, roleId, title, summary, importance, difficulty, status, createdAt, updatedAt.
- `QuestionPair`: id, ideaId, question, answer, difficulty, status, createdAt, updatedAt; optionally position for deterministic tie ordering.
- `Provider`: id, type, displayName, normalized domain, createdAt, updatedAt. Keep encrypted key material separate from public metadata. One provider per type per workspace.
- `Settings`: active role ID; Agent 1/2/3 provider ID and model ID selections; voice provider ID and voice model ID; appearance. No provider selected initially. A catalog default model alone does not make generation configured.
- `Event`: id, operation, status, provider type/name, model snapshot, nullable prompt/completion/total tokens, nullable sanitized error, nullable contextual IDs, createdAt.
- Internal operation/idempotency records as needed for safe retries and concurrency.

The old `generationCount` setting, range 1–3, is legacy. Do not expose it as a new control or use it to override role counts. If compatibility storage is retained, leave it inert. No legacy global API key needs to be copied into the new schema; use provider credentials.

Use transactions for onboarding, role activation, and content replacements. Protect against double-clicks and overlapping generation; scope locks/idempotency to the relevant role/idea/question and ignore stale UI responses. Editing settings must merge changed fields, never reconstruct defaults over unrelated preferences. Replacing a topic set must not delete activity history.

## Pages and interactions

Provide routes equivalent to:

- `/` → onboarding when empty, otherwise Home.
- `/onboarding`
- `/home`
- `/roles` and `/roles/new`, with dialogs acceptable for creation/selection.
- `/ideas/:ideaId`
- `/ideas/:ideaId/questions/:questionId`
- `/history`
- `/settings`
- `/settings/providers`
- `/settings/models/:slot` for `agent1`, `agent2`, `agent3`.
- `/settings/voice`, with access to voice-provider management.

Implement corresponding real server operations for bootstrap, presets/onboarding, roles/activation/count updates, ideas/read/edit/generation, questions/read/generation, reference answers, providers/verification/key clearing, settings patches, and events. Exact API route naming is your choice. Resolve resource context and credentials on the server, not from browser-supplied prompt context.

Support direct URLs, refresh, browser Back, missing-resource states, and parent navigation. Use Home, History, Settings as primary navigation; roles are accessible from Home. Do not include a dead Practice tab.

Design a calm professional study workspace with clear typography, subtle cards, restrained blue accents, and generous spacing. Use a desktop navigation area and responsive mobile navigation, semantic labeled forms, visible keyboard focus, accessible dialogs, sufficient contrast, and reduced-motion support. Keep generated answers the focus. Show concise loading, empty, validation, and retry states. Use native toggles only for genuinely two-state settings. Avoid marketing copy or decorative dashboards that obscure the study flow.

## Verification and delivery

Add focused tests for:

1. Preset seeding, idempotent onboarding, role activation/isolation, validation/count ranges, activity sorting, and edit cancellation/unchanged saves.
2. Exact prompt construction; Responses and Chat Completions normalization; fenced/malformed JSON; empty/insufficient output; score clamping; 401/429 and transport failures.
3. Atomic role-topic and idea-question replacement, injected storage failure rollback, correct deletion scope, duplicate operation handling, and retry-mode preservation.
4. Saved-answer reuse without an API call; answer membership checks; answer persistence and status without completing the idea.
5. Verify-before-save, stale verification suppression, key clearing, configured-provider filtering, slot-specific selection, two-character model search, and secret redaction.
6. Voice and appearance updates preserving every other setting; history grouping with local-day boundaries and absent usage.

Run the target project's build, type/lint checks, and relevant tests. If browser tools are available, verify the primary journey at mobile and desktop sizes with a clearly marked fake transport: onboard → configure provider/model → generate ideas → edit an idea → generate questions → generate/read an answer → reload → inspect History → switch roles. Test error recovery and direct links. Do not claim live-provider verification without actually performing it; do not spend real provider credits without credentials and authorization for that check.

Deliver runnable source, migrations, seed data, `.env.example`, setup/run/test instructions, and a concise completion report explaining what works, what was verified, and any genuine external blockers. Missing live credentials must not block implementing and testing the integration with fake transports. Do not mark mocked production behavior as complete. Do not publish or deploy the website.

## Exact bundled preset data

Use the following JSON as a versioned seed asset. Preserve its role IDs, values, and topic text. Each onboarding run creates fresh resource UUIDs from the selected preset; preset string IDs are selection identifiers, not persisted role UUIDs. The asset contains no questions or answers.

```json
[
  {
    "id": "senior-ios-engineer",
    "name": "Senior iOS Engineer",
    "targetLevel": "Senior",
    "focusDescription": "SwiftUI architecture, system design, concurrency, testing, and product tradeoffs.",
    "ideaCount": 8,
    "questionCountPerIdea": 4,
    "ideas": [
      {
        "title": "SwiftUI State Architecture",
        "summary": "Design predictable state ownership, bindings, and view composition for complex SwiftUI screens.",
        "importance": 5,
        "difficulty": 4,
        "status": "notStarted"
      },
      {
        "title": "Observation and ViewModel Boundaries",
        "summary": "Separate observable models, view models, and UI rendering without leaking persistence or network details.",
        "importance": 5,
        "difficulty": 4,
        "status": "notStarted"
      },
      {
        "title": "Swift Concurrency in UI Flows",
        "summary": "Use async tasks, cancellation, actors, and main-thread isolation to keep user flows responsive and safe.",
        "importance": 5,
        "difficulty": 4,
        "status": "notStarted"
      },
      {
        "title": "Modular Feature Delivery",
        "summary": "Structure feature boundaries, dependencies, and contracts so senior-level app work scales cleanly.",
        "importance": 4,
        "difficulty": 4,
        "status": "notStarted"
      },
      {
        "title": "Offline-First Data Sync",
        "summary": "Explain local persistence, conflict handling, sync retries, and UX tradeoffs for unreliable networks.",
        "importance": 4,
        "difficulty": 5,
        "status": "notStarted"
      },
      {
        "title": "Playback and Media Lifecycle",
        "summary": "Handle buffering, background transitions, interruptions, and adaptive playback in production media flows.",
        "importance": 3,
        "difficulty": 4,
        "status": "notStarted"
      },
      {
        "title": "WidgetKit Timeline Design",
        "summary": "Build compact widget experiences with timeline refresh limits, data constraints, and clear glanceable UI.",
        "importance": 3,
        "difficulty": 3,
        "status": "notStarted"
      },
      {
        "title": "Complex Gestures and Custom Controls",
        "summary": "Implement custom interactions, drag conflicts, accessibility behavior, and smooth gesture-driven feedback.",
        "importance": 4,
        "difficulty": 5,
        "status": "notStarted"
      }
    ]
  },
  {
    "id": "product-manager",
    "name": "Product Manager",
    "targetLevel": "Lead",
    "focusDescription": "Strategy, execution, stakeholder communication, prioritization, and product judgment.",
    "ideaCount": 6,
    "questionCountPerIdea": 3,
    "ideas": [
      {
        "title": "Platform Strategy and Tradeoffs",
        "summary": "Frame product direction across mobile, backend, and operational constraints while explaining clear tradeoffs.",
        "importance": 5,
        "difficulty": 4,
        "status": "notStarted"
      },
      {
        "title": "Prioritization Frameworks",
        "summary": "Compare impact, effort, risk, and learning value to defend roadmap decisions under constraint.",
        "importance": 5,
        "difficulty": 3,
        "status": "notStarted"
      },
      {
        "title": "Cross-Functional Feature Delivery",
        "summary": "Drive design, engineering, QA, and launch coordination with crisp scope and decision ownership.",
        "importance": 5,
        "difficulty": 4,
        "status": "notStarted"
      },
      {
        "title": "Metrics and Experiment Design",
        "summary": "Define success metrics, guardrails, experiment plans, and interpretation strategies for product bets.",
        "importance": 4,
        "difficulty": 4,
        "status": "notStarted"
      },
      {
        "title": "Technical Risk Communication",
        "summary": "Translate architectural risks, delivery uncertainty, and reliability concerns into product decisions.",
        "importance": 4,
        "difficulty": 3,
        "status": "notStarted"
      },
      {
        "title": "Product Sense for Mobile Experiences",
        "summary": "Assess mobile UX quality, platform conventions, interaction cost, and user trust in product proposals.",
        "importance": 4,
        "difficulty": 3,
        "status": "notStarted"
      }
    ]
  },
  {
    "id": "backend-engineer",
    "name": "Backend Engineer",
    "targetLevel": "Senior",
    "focusDescription": "Distributed systems, API design, data modeling, reliability, and operational tradeoffs.",
    "ideaCount": 7,
    "questionCountPerIdea": 4,
    "ideas": [
      {
        "title": "API Contract Design",
        "summary": "Design versioned, testable API contracts with clear error semantics and client-friendly evolution paths.",
        "importance": 5,
        "difficulty": 4,
        "status": "notStarted"
      },
      {
        "title": "Distributed System Tradeoffs",
        "summary": "Reason about consistency, availability, latency, and failure modes in multi-service architectures.",
        "importance": 5,
        "difficulty": 5,
        "status": "notStarted"
      },
      {
        "title": "Data Modeling and Migrations",
        "summary": "Model data for query patterns, integrity, and future change while planning safe production migrations.",
        "importance": 5,
        "difficulty": 4,
        "status": "notStarted"
      },
      {
        "title": "Reliability and Observability",
        "summary": "Use logs, metrics, traces, alerts, and SLOs to operate services and diagnose production issues.",
        "importance": 5,
        "difficulty": 4,
        "status": "notStarted"
      },
      {
        "title": "Async Workflows and Queues",
        "summary": "Design idempotent background jobs, retries, dead-letter handling, and event-driven coordination.",
        "importance": 4,
        "difficulty": 4,
        "status": "notStarted"
      },
      {
        "title": "Security and Authorization",
        "summary": "Apply authentication, authorization, tenant isolation, secrets handling, and abuse prevention patterns.",
        "importance": 5,
        "difficulty": 4,
        "status": "notStarted"
      },
      {
        "title": "Scalable Feature Architecture",
        "summary": "Keep service boundaries, domain logic, and rollout controls clear as product features grow.",
        "importance": 4,
        "difficulty": 4,
        "status": "notStarted"
      }
    ]
  },
  {
    "id": "senior-android-developer",
    "name": "Senior Android Developer",
    "targetLevel": "Senior",
    "focusDescription": "5-year Android developer focused on MVI/MVVM architecture and linear feature delivery.",
    "ideaCount": 6,
    "questionCountPerIdea": 4,
    "ideas": [
      {
        "title": "MVI Architecture",
        "summary": "Design unidirectional state, intents, reducers, and effects so screens stay predictable as features grow.",
        "importance": 5,
        "difficulty": 4,
        "status": "notStarted"
      },
      {
        "title": "MVVM Boundaries",
        "summary": "Separate ViewModel state ownership, repository calls, and UI rendering without leaking platform details.",
        "importance": 4,
        "difficulty": 3,
        "status": "notStarted"
      },
      {
        "title": "Linear Feature Architecture",
        "summary": "Structure modules, dependencies, and feature contracts so adding new app features scales linearly.",
        "importance": 5,
        "difficulty": 4,
        "status": "notStarted"
      },
      {
        "title": "iOS Video Streaming Client",
        "summary": "Explain playback buffering, adaptive streaming, lifecycle handling, and cross-platform client tradeoffs.",
        "importance": 3,
        "difficulty": 4,
        "status": "notStarted"
      },
      {
        "title": "SwiftUI Custom Widgets",
        "summary": "Build custom SwiftUI widget UI with timelines, data constraints, and polished compact layouts.",
        "importance": 3,
        "difficulty": 3,
        "status": "notStarted"
      },
      {
        "title": "Complex Drag and Touch Controls",
        "summary": "Implement nuanced drag gestures, touch conflict resolution, and responsive custom interactions.",
        "importance": 4,
        "difficulty": 5,
        "status": "notStarted"
      }
    ]
  }
]
```
