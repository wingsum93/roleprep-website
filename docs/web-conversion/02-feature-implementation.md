# How the Features Work

These sections describe the current iOS implementation. Web improvements are explicitly labeled. Feature IDs refer to the [inventory](01-feature-inventory.md).

## Architecture and navigation

Views render state and send closure callbacks. Feature view models expose explicit intents, own observable state, and perform repository/network effects. This is the repository's MVI convention; most reducing logic lives directly in intent handlers rather than a standalone reducer type.

`AppDIContainer` constructs repositories and view models. `AppRouter` owns selected tab, Home navigation path, and app-level sheets. Settings also owns local model/provider presentations. Content is stored through repository protocols. Network generation goes through injected generator interfaces and `ChatManager`.

```mermaid
flowchart TD
    V[SwiftUI screen callback] --> I[ViewModel intent]
    I --> S[Observable screen state]
    S --> V
    I --> R[Repository]
    R --> DB[SwiftData / preferences / Keychain]
    I --> G[Idea / question / answer generator]
    G --> C[ChatManager]
    C --> L[LLMKit profile client]
    L --> P[External AI provider]
    I --> N[AppRouter]
```

Sources: [AppDIContainer](../../RolePrep/App/AppDIContainer.swift), [AppRouter](../../RolePrep/App/AppRouter.swift), [AppRootView](../../RolePrep/App/AppRootView.swift).

## F01: First-run onboarding

1. AppRootView checks whether `fetchAllRoles()` is empty. There is no separate persisted “onboarding completed” flag.
2. Onboarding loads `PresetRoles.json` through `JSONPresetRoleProvider`. The first preset is selected by default.
3. The user moves from the introduction page to role selection and confirms a preset.
4. The view model creates that role as active, then creates each bundled idea individually.
5. On success, `isCompleted` dismisses onboarding and Home reloads.

Failure: loading presets clears the list/selection and shows the error. Confirming without a selection shows “Choose a role to continue.” Repository failures remain on onboarding. Writes are sequential, so failure after role creation can leave a partial seed; a later app launch can skip onboarding because a role now exists. If the initial role fetch itself fails, the root suppresses onboarding.

Web improvement: seed the role and ideas in one transaction, with an idempotent onboarding operation.

Sources: [OnboardingViewModel](../../RolePrep/Features/Onboarding/OnboardingViewModel.swift), [PresetRoleProvider](../../RolePrep/Features/Onboarding/PresetRoleProvider.swift).

## F02–F04: Roles and generation counts

The role sheet loads saved roles, sorted by most recent update, and the active role ID. Creating a role normalizes its fields, requires nonempty role name and target level at the view-model boundary, and clamps idea/question counts. The repository saves it **inactive**, closes only the creation form, and reloads the role picker. Selecting it is a separate action.

Selecting a role sets its `isActive` flag, clears every other role's flag, updates its timestamp, saves, stores `current_role_id`, and dismisses the sheet. Home then reloads its role and ideas. `fetchActiveRole()` prefers `current_role_id`, falling back to the latest legacy active flag when needed.

Home's count dialog copies the current values into drafts. Cancel discards the drafts; Save updates the active role and closes the dialog. It does not call AI or modify existing topics/questions. There is no general edit-role-name, edit-level, or delete-role UI.

Sources: [RoleSelectionViewModel](../../RolePrep/Features/RoleSelection/RoleSelectionViewModel.swift), [SwiftDataRoleRepository](../../RolePrep/Data/Repository/SwiftDataRoleRepository.swift), [HomeViewModel](../../RolePrep/Features/Home/HomeViewModel.swift).

## F05–F06: Home and idea generation

Home loads only the active role's ideas. After repository fetch, it sorts by normalized activity status: `inProgress` / `active` / `started` first; unknown/unstarted statuses next; `completed` / `complete` / `done` last. Within a group, most recently updated comes first. Importance is not Home's final primary sort key.

An explicit refresh performs this sequence:

1. Require an active role and show refreshing state.
2. Load settings; require Agent 1's selected provider ID, an existing provider, and a selected model belonging to that provider's catalog.
3. Call the idea generator with role name, level, focus, and requested count.
4. Trim titles/summaries, clamp importance/difficulty to 1–5, discard blank titles, reject an empty or too-short list, and truncate extras.
5. Only after generation passes validation, fetch the role's old ideas; delete each old idea's question pairs, then the idea itself.
6. Create the new ideas with `notStarted` status, update visible state, sort, and log a success event with optional usage.
7. On error, display its message and attempt to log a failure; clear refreshing state.

A provider/network/decoding/insufficient-count failure before deletion preserves old content. A storage failure **during replacement** can leave partially deleted or partially inserted data because every repository mutation saves separately. The UI disables normal refresh re-entry, but the async method has no full operation lock or transactional boundary.

Web improvement: make replacement transactional, protect against concurrent requests, and explicitly explain the deletion of previous topics and answers before replacing them. This confirmation is proposed web behavior; the current Home action does not ask for confirmation.

Source: [HomeViewModel](../../RolePrep/Features/Home/HomeViewModel.swift), [ChatManager](../../RolePrep/Core/Network/ChatManager.swift).

## F07: Idea editing

Home's menu toggles editing mode. A pencil opens drafts of one idea's title and summary. Save trims both, requires a nonempty title, verifies the idea still exists, and skips the repository update if neither value changed. A successful edit updates `updatedAt`, replaces the item in visible state, re-sorts, and closes the editor. Cancel or leaving edit mode clears drafts. Validation/storage errors stay with the editor.

Only title and summary change. Status, scores, and all saved questions/answers remain. Because subsequent question generation uses the summary, editing it can make already saved Q&A stale; no invalidation/versioning exists.

Source: [HomeViewModel](../../RolePrep/Features/Home/HomeViewModel.swift), [SwiftDataIdeaRepository](../../RolePrep/Data/Repository/SwiftDataIdeaRepository.swift).

## F08–F09: Idea detail and question generation

Tapping a Home idea routes by `ideaID`. The question view model fetches the idea and its owning role, then the question pairs for that idea. It renders `loading`, `empty`, `loaded`, or `error`. Saved questions are fetched by ascending difficulty; generated questions initially share the idea's difficulty, and there is no stored explicit sequence number.

Generate and Regenerate both call AI with **role name + idea summary + role.questionCountPerIdea**. The idea title, target level, and role focus are not separately included in this prompt. The response is trimmed, blank entries removed, insufficient counts rejected, and extras truncated. There is no duplicate-question filtering.

Generate appends records; the normal UI exposes it for an empty idea. Regenerate deletes existing pairs for this idea after successful validation, then creates replacements with `answer = ""`, inherited difficulty, and `status = "notStarted"`. Other ideas' pairs remain. Both log `generateQuestions`, so History does not distinguish first generation from regeneration.

Failure switches to an error screen whose Retry invokes **Generate**, not Regenerate. After a failed regeneration, existing pairs can still be stored; retrying through that button can append a second set. Storage replacement is also non-atomic. Web improvement: retain the requested operation mode on retry and return the stored set after recovery.

Source: [QuestionPracticeViewModel](../../RolePrep/Features/QuestionPractice/QuestionPracticeViewModel.swift), [QuestionPracticeScreen](../../RolePrep/Features/QuestionPractice/QuestionPracticeScreen.swift), [SwiftDataQuestionPairRepository](../../RolePrep/Data/Repository/SwiftDataQuestionPairRepository.swift).

## F10: Reference answers

Opening a question routes with both idea ID and pair ID. A new route view creates a question view model and derives the answer state from the stored pair: whitespace-only answer is `empty`, otherwise `loaded`. No AI call happens on entry.

Generate answer sets per-question loading state, loads the owning context, verifies the pair belongs to that idea, resolves Agent 1, and sends role name, idea summary, and question. It trims the returned Markdown, rejects an empty answer, saves it with status `answered` and a fresh timestamp, reloads the question list, and logs usage/success. This does not change the parent idea's status.

On failure, that answer's presentation returns to empty, an error banner appears, and a failure event is attempted. The banner can be dismissed and is scheduled to disappear after ten seconds. Saved answers are rendered using Textual via `RolePrepMarkdownText`; scrolling collapses the question into a compact pinned header. The loaded screen exposes no answer editing, user answer entry, or regeneration button.

Sources: [QuestionPracticeViewModel](../../RolePrep/Features/QuestionPractice/QuestionPracticeViewModel.swift), [AnswerPracticeScreen](../../RolePrep/Features/QuestionPractice/AnswerPracticeScreen.swift), [AppRootView](../../RolePrep/App/AppRootView.swift).

## F11: Activity history

Generation handlers attempt to create one event for success or failure. Events store an operation/provider/model snapshot, optional token usage/error, contextual IDs, and timestamp. No prompt/answer body is stored in the event. If provider resolution fails, provider/model can be “Unknown”. If event persistence fails after a successful generation, content can already be saved while an error is shown.

History fetches all events newest first. Relative headings use the device calendar: Today; Yesterday; 2–6 days before; then whole weeks before. Events sharing a heading are grouped together. There is no pagination, search, delete, cost calculation, or resume-preparation action. Optional input/output counts are rendered; `totalTokens` is stored but not shown by the row.

Sources: [HistoryViewModel](../../RolePrep/Features/History/HistoryViewModel.swift), [HistoryScreen](../../RolePrep/Features/History/HistoryScreen.swift), [SwiftDataEventRepository](../../RolePrep/Data/Repository/SwiftDataEventRepository.swift).

## F12–F15: Providers and chat model selection

Provider tiles come from LLMKit's exposed provider list. Loading groups linked-key tiles before unlinked tiles; the default expanded provider is OpenRouter. A tile toggles its detail section. The user enters a domain and key, then chooses Verify & Save Provider. The view model verifies first and only persists on success. Request IDs and draft comparison prevent an older verification result from saving an edited draft.

Persistence trims the key, normalizes the endpoint to a domain, upserts one metadata record per provider type, removes duplicates, and writes the key to Keychain under the provider credential type. While a key is linked, endpoint/key presentation is read-only and the screen exposes Clear API Key. To replace it through the current UI, clear it and verify/save a new key. Clearing does not remove metadata or selected-model preferences.

Model selection lists only configured providers: nonblank saved key **and** nonempty static catalog. Search matches technical model name, not provider/display name, after two characters. A valid saved slot selection is restored; otherwise the first available provider/model is preselected locally. The fallback is not persisted until Save. Save merges the selected slot into loaded settings. Closing the picker reloads Settings summaries.

All generation handlers read the legacy Agent 1 fields. Agent 2/3 selection is configuration without execution policy.

Sources: [LLMProviderViewModel](../../RolePrep/Features/ChooseLLMProvider/LLMProviderViewModel.swift), [LLMProviderScreen](../../RolePrep/Features/ChooseLLMProvider/LLMProviderScreen.swift), [ModelSelectionViewModel](../../RolePrep/Features/ChooseLLMProvider/ModelSelectionViewModel.swift), [SwiftDataLLMProviderRepository](../../RolePrep/Data/Repository/SwiftDataLLMProviderRepository.swift).

## F16–F19: Voice, appearance, support, and storage

Voice selection mirrors chat selection, filters providers to ChatGPT/OpenRouter, and uses `VTTModel` catalogs. It shares provider metadata and API keys with chat configuration and uses the same generic provider verification, rather than testing an audio transcription request. It only saves preferences. Its save method reconstructs `AppSettings` without copying Agent 2/3 selections, so those can reset to defaults. Preserve unrelated settings in the web implementation.

Appearance changes load existing settings, change only appearance, save, and update screen state. The root applies System/Light/Dark. Notifications and Help Center are inert; Contact Us opens a mail link; About displays version metadata.

Production uses a disk-backed SwiftData container. Preview/UI-test fixture containers and fake providers are not production capabilities. The schema includes a leftover `Item` model without a connected user feature. No backend, account partition, cloud sync, or import/export pipeline is connected.

Sources: [VoiceModelSelectionViewModel](../../RolePrep/Features/VoiceModelSelect/VoiceModelSelectionViewModel.swift), [SettingsViewModel](../../RolePrep/Features/Settings/SettingsViewModel.swift), [SettingsScreen](../../RolePrep/Features/Settings/SettingsScreen.swift), [RolePrepApp](../../RolePrep/App/RolePrepApp.swift).
