# Workflow: Generate or Replace Preparation Ideas

## Metadata

- File: `004-generate-ideas-workflow.md`
- App Area: Home
- Entry Point: Home for the active role
- Primary User: A user building a role-specific interview study list
- Goal: Generate the configured number of preparation topics.

## Preconditions

- An active role exists.
- Agent 1 has a saved provider/model and a linked valid API key.
- AI generation requires a network connection.

## Workflow

1. **Review the target role**
   - Screen/Tab: Home.
   - User Action: Check the displayed role; switch roles first if needed.
   - Expected Result: The topic list belongs to the intended role.

2. **Optionally adjust counts**
   - Screen/Tab: Home count settings.
   - User Action: Open count settings, adjust idea count and questions per idea, then Save.
   - Expected Result: The dialog closes with counts saved for future generation; existing ideas remain as they were.

3. **Request a fresh list**
   - Screen/Tab: Home Ideas section.
   - User Action: Use the refresh/generation control.
   - Expected Result: Refreshing feedback appears and the normal refresh control is disabled during the request.

4. **Review the generated topics**
   - Screen/Tab: Home.
   - User Action: Wait for completion and inspect the list.
   - Expected Result: Exactly the configured number of normalized ideas is saved and shown with initial status. If old ideas existed, they and all their saved questions/answers have been replaced.

## Completion Criteria

- The fresh ideas remain after reloading Home.
- History includes the generation outcome and available usage metadata.

## Edge Cases

- There is no active role: the user must create/select one.
- Missing provider/model/key, malformed AI output, or too few ideas shows an error; failures before replacement preserve the old list.
- Current iOS refresh is destructive and does not ask for confirmation. The proposed website should explain the consequence before replacement.
- A current storage failure during replacement can leave partial data; the website should rollback the entire replacement.
- Cancelling the count dialog does not save draft values or generate content.
