# Workflow: Generate or Replace Questions for an Idea

## Metadata

- File: `006-generate-questions-workflow.md`
- App Area: Home → Question Practice
- Entry Point: Tap a saved idea on Home
- Primary User: A user studying one interview topic
- Goal: Obtain a saved set of interview questions for that idea.

## Preconditions

- The idea and its owning role exist.
- Agent 1 is configured and online generation is available.

## Workflow

1. **Open the topic**
   - Screen/Tab: Home.
   - User Action: Tap an idea.
   - Expected Result: Question Practice shows the topic's title, summary, status, importance, difficulty, and saved questions if any.

2. **Start generation**
   - Screen/Tab: Question Practice.
   - User Action: Use Generate when empty, or choose Regenerate questions from the menu to replace a saved set.
   - Expected Result: A loading view appears while the request runs.

3. **Review the questions**
   - Screen/Tab: Question Practice.
   - User Action: Wait for completion.
   - Expected Result: The role's configured question count is saved and listed. Each new question starts without an answer. Regeneration replaces this idea's previous questions and answers while preserving other ideas' content.

## Completion Criteria

- Reopening the idea restores its questions without generating again.
- Tapping a question opens Answer Practice.
- History contains the generation result.

## Edge Cases

- Opening a topic does not auto-generate questions.
- Missing idea/role, unavailable AI configuration, invalid JSON, or insufficient questions produces an error.
- An AI-generation failure before replacement leaves existing saved questions unchanged.
- Current error-screen Retry invokes initial generation even after a failed replacement; the proposed website must preserve retry mode to avoid accidental duplicate sets.
- The functional flow is reached from Home; the separate Practice tab is a placeholder.
