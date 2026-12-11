# Feature Inventory

Status means reachable behavior in the inspected iOS source, not a runtime certification. “Configuration only” means settings exist without the downstream feature.

## Implemented product capabilities

| ID | Feature | User-visible behavior | Implementation / limits |
| --- | --- | --- | --- |
| F01 | First-run onboarding | Two pages introduce the app and let the user choose a preset role. | Presented when there are no stored roles; cannot dismiss interactively. Creates an active role plus bundled ideas, without AI. |
| F02 | Role selection | Choose the active role from saved roles. | Persists selection and sets exactly one role active; Home reloads after the sheet closes. |
| F03 | Custom role creation | Enter role name, target level, optional focus, and generation counts. | Name and level required after trimming. Creates an inactive role; the user must then select it. No automatic idea generation. |
| F04 | Role-specific generation counts | Set number of ideas and questions per idea. | Ideas: 1–20; questions: 1–10. Draft defaults: 5 and 3. Saving affects later generation, not existing content. |
| F05 | Home idea list | View the active role's preparation topics. | Shows topic content and status. Orders in-progress first, unstarted/unknown next, completed last; newest update first within each group. |
| F06 | Generate / regenerate ideas | Explicitly request a fresh topic list for the active role. | Uses role name, target level, focus, and idea count. Successful replacement deletes all old ideas and their questions/answers for that role. |
| F07 | Edit idea text | Use Home → Edit Ideas → pencil to change title and summary. | Title required; summary may be empty. Trims text, updates timestamp, and reorders list. Existing questions/answers remain unchanged. |
| F08 | Idea details and questions | Open an idea to see its summary, importance, difficulty, status, and saved questions. | This is the Question Practice screen reached from Home, separate from the placeholder Practice tab. |
| F09 | Generate / regenerate questions | Generate a role-specific set of interview questions for an idea. | Uses role name, idea **summary**, and role question count. New questions have empty answers. Regenerate replaces only this idea's question set. |
| F10 | Reference answer | Open a question, tap Generate answer, then read a formatted answer. | Cantonese Markdown answer; saved with question status `answered`. Existing answers are restored without another request. No visible regenerate-answer control. |
| F11 | AI activity history | Browse successful and failed generation operations, grouped by relative date. | Shows operation, provider type, model, time, optional input/output tokens, and failure text. Not a saved-preparation browser. |
| F12 | AI provider setup | Pick a provider tile, enter endpoint domain and API key, verify and save. | ChatGPT, OpenRouter, OpenCode, DeepSeek, NVIDIA tiles. One stored provider per type. OpenCode has no selectable chat models in the inspected catalog. |
| F13 | Clear provider API key | Remove a linked key. | Provider metadata remains. Its models disappear from the configured-provider picker. Existing model selections can become unusable. |
| F14 | Chat model selection | Browse provider groups, collapse groups, search model IDs, select and save. | Search activates after two trimmed characters, case-insensitive. Only providers with a key and nonempty model catalog are listed. |
| F15 | Three Agent model slots | Save separate provider/model choices for Agent 1, 2, and 3. | All three settings exist. Actual idea/question/answer generation uses Agent 1 only; no multi-agent execution exists. |
| F16 | Voice provider/model selection | Configure supported voice providers and save a transcription-model choice. | Configuration only. ChatGPT and OpenRouter share the same stored providers/keys as chat setup. No recording or transcription flow is connected. |
| F17 | Theme | Choose System, Light, or Dark. | Saved immediately and applied at app root. This is a three-state preference. |
| F18 | Contact support / version | Open Contact Us and see the app version. | Contact Us opens a mail composer through `mailto:`. The About row shows the bundle version but its tap has no action. |
| F19 | Local persistence | Restore saved roles, topics, Q&A, settings, and events. | SwiftData for content/provider metadata/events; UserDefaults for non-secret preferences/current role; Keychain for API keys. No app backend. |

## Bundled onboarding content

Source: [PresetRoles.json](../../RolePrep/PresetRoles.json).

| Preset | Target | Seeded ideas | Questions per idea setting |
| --- | --- | ---: | ---: |
| Senior iOS Engineer | Senior | 8 | 4 |
| Product Manager | Lead | 6 | 3 |
| Backend Engineer | Senior | 7 | 4 |
| Senior Android Developer | Senior | 6 | 4 |

Presets include complete topic titles, summaries, importance, difficulty, and initial status. They do not include generated questions or answers. Preserve the JSON as seed content for a web port; review its wording separately if desired.

## Placeholders, missing flows, and lower-level capabilities

| Area | Actual state | Website scope implication |
| --- | --- | --- |
| Practice bottom tab | Placeholder text only. | Do not infer an active practice session, timer, or answer form. |
| Knowledge Map route | Placeholder screen; its view model only routes to question practice. | A roadmap/map UI would be new work. Home already provides the functional topic list. |
| Weak Topics route | Placeholder; view model only stores dependencies. | No weakness scoring, recommendations, or review algorithm exists. |
| Role Selection navigation route | Placeholder, while the **sheet** works. | Implement one real role-picker route/dialog on the web. |
| Mark idea complete / progress | Status fields, status rendering, sorting, and reusable progress widgets exist; no reachable completion action or computed learning-progress dashboard. | Treat completion tracking as a new feature. `answered` means an AI reference answer was saved, not that the user mastered it. |
| User interview answers / evaluation | No user-response model, submission flow, scoring, or feedback pipeline. | Not required for feature parity. |
| Voice input | Model/provider settings only. | Microphone permission, audio capture/upload, transcription calls, and transcript editing are new work. |
| Provider deletion / rename | Repository methods support deletion and updating metadata; current provider screen exposes endpoint/key setup and key clearing. No delete-provider action or display-name input. | Do not describe full provider CRUD as current UI behavior. |
| Notifications / Help Center | Rows render but their actions are empty closures. | Hide until implemented or mark unavailable. |
| About details | Version is visible; tapping the row does nothing. | A separate About page would be new work. |
| Authentication / payments / sharing / sync / export | No connected product flow found. | Account-based website access and iOS data migration require new decisions. |

## Main source map

- App shell and availability: [AppRootView.swift](../../RolePrep/App/AppRootView.swift), [AppRoute.swift](../../RolePrep/App/AppRoute.swift).
- F01: [OnboardingViewModel.swift](../../RolePrep/Features/Onboarding/OnboardingViewModel.swift).
- F02–F04: [RoleSelectionViewModel.swift](../../RolePrep/Features/RoleSelection/RoleSelectionViewModel.swift), [Role.swift](../../RolePrep/Data/Entities/Role.swift).
- F04–F07: [HomeViewModel.swift](../../RolePrep/Features/Home/HomeViewModel.swift), [HomeScreen.swift](../../RolePrep/Features/Home/HomeScreen.swift).
- F08–F10: [QuestionPracticeViewModel.swift](../../RolePrep/Features/QuestionPractice/QuestionPracticeViewModel.swift), [AnswerPracticeScreen.swift](../../RolePrep/Features/QuestionPractice/AnswerPracticeScreen.swift).
- F11: [HistoryViewModel.swift](../../RolePrep/Features/History/HistoryViewModel.swift), [HistoryScreen.swift](../../RolePrep/Features/History/HistoryScreen.swift).
- F12–F16: [LLMProviderViewModel.swift](../../RolePrep/Features/ChooseLLMProvider/LLMProviderViewModel.swift), [ModelSelectionViewModel.swift](../../RolePrep/Features/ChooseLLMProvider/ModelSelectionViewModel.swift), [VoiceModelSelectionViewModel.swift](../../RolePrep/Features/VoiceModelSelect/VoiceModelSelectionViewModel.swift).
- F17–F18: [SettingsScreen.swift](../../RolePrep/Features/Settings/SettingsScreen.swift), [SettingsViewModel.swift](../../RolePrep/Features/Settings/SettingsViewModel.swift).
- F19: [AppDIContainer.swift](../../RolePrep/App/AppDIContainer.swift), [RolePrepApp.swift](../../RolePrep/App/RolePrepApp.swift).
