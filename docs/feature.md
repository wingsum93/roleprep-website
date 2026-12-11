# RolePrep Feature Spec

## MVP Screens

RolePrep MVP includes these primary screens:

1. Role Selection
2. Knowledge Map
3. Question Practice
4. Weakness Dashboard

## Bottom Tabs

The app uses four bottom tabs:

1. Home
2. Practice
3. History
4. Settings

## AI Settings

AI Settings lets the user configure the AI provider details used by RolePrep generation features. This feature is documentation-only for now; implement it in Swift later using the structure below.

### User-Facing Behavior

- API key setup:
  - User can enter, update, save, or clear the API key.
  - The settings screen shows whether an API key is saved.
  - Empty or whitespace-only API key input clears the saved key.
- Model selection:
  - User can choose one supported `ChatModel`.
  - The saved model is restored when settings load.
  - Unknown stored model names fall back to `ChatModel.defaultModel`.
- Generation count:
  - User can configure generated Q&A count.
  - Valid range is `1...3`.
  - Values outside the valid range are clamped before saving.
- Feedback states:
  - Loading state is shown while settings are being loaded.
  - Saving state is shown while settings are being saved.
  - Repository errors are surfaced as an error message.
  - Successful save shows a confirmation message.

### MVI Structure

Use MVI directly in the Settings feature. Do not add a UseCase layer.

- `State`
  - `apiKey: String`
  - `hasSavedAPIKey: Bool`
  - `selectedModel: ChatModel`
  - `generationCount: Int`
  - `isLoading: Bool`
  - `isSaving: Bool`
  - `errorMessage: String?`
  - `confirmationMessage: String?`
- `Action` / `Intent`
  - `load`
  - `updateAPIKey(String)`
  - `selectModel(ChatModel)`
  - `updateGenerationCount(Int)`
  - `save`
- `ViewModel`
  - Owns mutable `State`.
  - Handles every `Action` / `Intent` directly.
  - Calls `AppSettingsRepository` directly.
  - Trims API key before saving.
  - Clamps generation count to `1...3`.
  - Does not depend on any UseCase object.
- `View`
  - Renders only from `State`.
  - Sends user events through `Action` / `Intent`.
  - Does not call repositories directly.
  - Does not contain persistence logic.

### Manual Dependency Injection

Use manual DI through initializers and the app DI container.

- `AppDIContainer` owns the shared `AppSettingsRepository`.
- `AppDIContainer` creates settings view models.
- `SettingsViewModel` receives `AppSettingsRepository` in its initializer.
- `SettingsScreen` receives `SettingsViewModel` in its initializer.
- Do not introduce Koin, Swinject, service locators, property-wrapper injection, or generated DI.

### Interfaces

```swift
protocol AppSettingsRepository: AnyObject {
    func loadSettings() throws -> AppSettings
    func saveSettings(_ settings: AppSettings) throws
}
```

```swift
struct AppSettings: Equatable {
    var apiKey: String?
    var selectedModel: ChatModel
    var generationCount: Int
}
```

The settings view model depends only on `AppSettingsRepository`.

## Test Plan

Write unit tests only in `RolePrepTests`. Skip `RolePrepUITests` for this feature.

Unit coverage for AI Settings should verify:

- Loading restores saved API key, selected model, and generation count.
- Saving trims whitespace around the API key.
- Saving an empty or whitespace-only API key clears the saved key.
- Generation count is clamped to `1...3`.
- Unknown stored model names fall back to `ChatModel.defaultModel`.
- Repository load and save errors are surfaced in state.
- `AppDIContainer` creates a settings view model with manually injected repository dependency.

Run unit tests with:

```sh
xcodebuild test -project RolePrep.xcodeproj -scheme RolePrep -only-testing:RolePrepTests
```
