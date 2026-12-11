# Acceptance Criteria and Open Decisions

The checklist is for the future website. It is not a claim that web tests or runtime iOS tests were executed during this analysis.

## Functional parity checklist

| Area | Acceptance criteria | Existing iOS evidence |
| --- | --- | --- |
| Onboarding | Empty workspace shows preset selection; confirmation creates one active role and its seeded ideas; no AI key required; reload restores content. | `OnboardingViewModelTests`, `PresetRoleProviderTests`. |
| Roles | Blank name/level rejected after trimming; custom role created inactive; selecting it changes Home; other role data remains separate. | `RoleSelectionViewModelTests`, `SwiftDataRoleRepositoryTests`. |
| Counts | Clamp ideas to 1–20 and questions to 1–10; cancel does not save; saving does not regenerate existing content. | `HomeViewModelTests`, role repository tests. |
| Idea list | Only active role ideas; in-progress before unstarted before completed; timestamp descending within group. | `HomeViewModelTests.homeViewModelArrangesIdeasByActivity`. |
| Idea generation | Request correct role/level/focus/count; normalize output; reject too few usable ideas; replace only the selected role's ideas and their Q&A; record outcome/usage. | `HomeViewModelTests`, `ChatManagerTests`. |
| Idea editing | Trim title/summary; reject blank title; allow blank summary; cancel and unchanged Save make no write; preserve saved Q&A. | `HomeViewModelTests`, `SwiftDataIdeaRepositoryTests`. |
| Questions | Load saved questions without AI; explicit Generate uses role name + idea summary + role count; trim/remove blanks; reject insufficient output; Regenerate replaces only this idea. | `QuestionPracticeViewModelTests`, `ChatManagerTests`. |
| Answers | Existing answer loads without AI; Generate uses owning role/idea/question; save Markdown and `answered`; failed generation leaves no new answer and supports retry. | `QuestionPracticeViewModelTests` answer cases. |
| Providers | Trim key; validate domain; verify before save; failure preserves previous configuration; clearing key removes secret but keeps metadata. | `LLMProviderViewModelTests`, `LLMProviderRepositoryTests`, `VerifyLLMProviderUseCaseTests`, `APIKeyManagerTests`. |
| Model picker | Only configured providers; search activates after two trimmed characters; save correct slot; invalid stored selection falls back locally; closing without Save does not persist draft. | `ModelSelectionViewModelTests`. |
| Extra slots | Agent 2/3 settings remain independent; production generation uses Agent 1 unless a new execution policy is agreed. | Settings/model selection tests and generation view-model source. |
| Voice settings | ChatGPT/OpenRouter choices only; filter/search/save selection; no recording or transcription implied; unrelated settings retained in the web version. | `VoiceModelSelectionViewModelTests`, `VoiceProviderViewModelTests`. |
| History | Success/failure events ordered newest first; correct Today/Yesterday/day/week grouping; missing usage stays absent; errors displayed without secrets. | `HistoryViewModelTests`, `SwiftDataEventRepositoryTests`. |
| Appearance | System/Light/Dark persists; system mode follows browser/OS preference; theme updates without losing feature state. | `SettingsViewModelTests`, `AppSettingsRepositoryTests`. |

Test sources: [RolePrepTests](../../RolePrepTests). The existing suites use fake repositories/transports and in-memory storage; their presence is evidence of intended behavior, not proof that every edge case passes on a live provider.

## Known behavior to address deliberately

| Issue | Current source behavior | Proposed website rule |
| --- | --- | --- |
| Non-atomic onboarding | Role saved before individual seed ideas; partial failure can suppress future onboarding. | One idempotent transaction. |
| Non-atomic replacements | Old children deleted and new records saved one at a time. Generation failures preserve content before deletion, but storage failures can leave partial data. | Validate the complete response, then replace in one transaction; rollback on failure. |
| Destructive idea refresh | Deletes all existing ideas and descendant Q&A for the role without a confirmation dialog. | Explain consequence and require an intentional replacement action; consider revisions if recovery is required. |
| Question retry mode | Error-screen Retry calls initial Generate, even after failed Regenerate with existing saved pairs. | Retain initial/replace mode; prevent unintended append and duplicate submissions. |
| Voice save resets other slots | `AppSettings` is reconstructed without copying Agent 2/3 selections. | Patch only voice fields; add a regression test preserving every other setting. |
| Concurrent/stale operations | Some UI controls disable re-entry; generation methods do not provide a durable operation lock, request deduplication, or data revision checks. | Use idempotency/operation IDs and resource version or per-resource lock; ignore stale UI responses. |
| Orphaned context | Model parent IDs are scalars; old event IDs can point to deleted content. | Enforce live-content integrity while preserving event snapshots and tolerating deleted context. |
| Edited topics keep old Q&A | Title/summary updates do not invalidate questions or answers. | Preserve for parity; optionally label stale Q&A if versioning is added. |
| Saved configuration after key clearing | Selected provider/model IDs can remain despite missing key. | Show “configuration required” with a direct route to setup; never silently switch to a different model for a paid request. |
| Operation vs. logging errors | Content can succeed while event persistence fails and shows an error. | Define a consistent commit boundary and distinguish activity-log failure from generation failure. |
| View route integrity | Answer generation checks question membership; routes carry separate IDs. | Validate ownership and parent membership for both read and write requests. |

Relevant source: [HomeViewModel](../../RolePrep/Features/Home/HomeViewModel.swift), [QuestionPracticeViewModel](../../RolePrep/Features/QuestionPractice/QuestionPracticeViewModel.swift), [OnboardingViewModel](../../RolePrep/Features/Onboarding/OnboardingViewModel.swift), [VoiceModelSelectionViewModel](../../RolePrep/Features/VoiceModelSelect/VoiceModelSelectionViewModel.swift).

## Open product decisions

1. **Storage and identity:** single local workspace or hosted accounts? This determines ownership, active-role scope, and credentials architecture.
2. **AI credentials:** retain bring-your-own-key, offer a managed service, or support both? No managed quota/billing/subscription exists in iOS.
3. **Output language:** preserve Cantonese questions/answers and unspecified idea language, or add a language preference? A language selector is new work.
4. **Extra model slots:** keep Agent 2/3 as configuration, defer them, or define an actual workflow for them? Do not silently map the three generation stages onto the three slots; current code does not do that.
5. **Voice:** copy settings now or defer until real transcription exists? Generic key verification does not validate transcription capability.
6. **Regeneration policy:** destructive replace with acknowledgement, revisions/history, or append? Current normal behavior replaces; revisions are new.
7. **Completion/progress:** is progress a user completion mark, answer-generated count, or assessed mastery? Current `answered` cannot answer this question.
8. **Data migration:** is carrying existing iOS data to the website required? It needs new export/import functionality; keys should be re-entered.
9. **Scope of old design screens:** implement only the working study flow first, or expand to Practice/Weak Topics/Knowledge Map? Each expansion needs its own behavior specification.
10. **Endpoint customization:** preserve domain-only provider-specific paths, or support custom ports/paths? Server-side custom endpoints need deliberate destination validation.

These decisions do not block documenting the current app. They should be resolved before their corresponding website implementation begins.

## Verification approach for the website

Port the domain cases into unit tests for role validation, sorting, normalization, count validation, and prompt building. Use fake AI transports for both Responses and Chat Completions formats, malformed JSON, empty output, too few items, 401, 429, and transport errors. Test repository transactions with an injected failure midway through replacement, plus duplicate operation IDs and cross-workspace resource access if accounts are introduced.

At the API boundary, cover onboarding idempotency, correct replacement scope, clear-key semantics, and settings patches that preserve unrelated slots. For this documentation-only task, no iOS unit or UI tests were run; no application source was changed.
