# Workflow: Edit an Idea's Title and Summary

## Metadata

- File: `005-edit-idea-workflow.md`
- App Area: Home
- Entry Point: Home with at least one idea
- Primary User: A user refining the preparation topic wording
- Goal: Change a topic's title or summary without generating new content.

## Preconditions

- The active role has at least one saved idea.
- No API key or network connection is required for this local edit.

## Workflow

1. **Enable editing**
   - Screen/Tab: Home.
   - User Action: Open the Home menu and select Edit Ideas.
   - Expected Result: Pencil controls appear next to ideas.

2. **Open the topic editor**
   - Screen/Tab: Home idea list.
   - User Action: Tap the pencil next to the desired idea.
   - Expected Result: The editor opens with its current title and summary.

3. **Save the text**
   - Screen/Tab: Idea editor.
   - User Action: Modify the title/summary and Save.
   - Expected Result: Valid trimmed text is saved, the editor closes, and the list reflects the edit. Its position may change within its status group because its update time changes.

4. **Finish editing**
   - Screen/Tab: Home.
   - User Action: Choose Done Editing.
   - Expected Result: Pencil controls disappear and normal browsing continues.

## Completion Criteria

- Reopening the idea shows the saved title and summary.
- Existing questions and answers remain available.

## Edge Cases

- Blank/whitespace-only title shows a validation error; blank summary is allowed.
- Cancel discards the draft. Saving unchanged trimmed text closes without a content update.
- Save errors stay visible in the editor.
- Editing a summary does not refresh existing Q&A automatically; new question generation will use the updated summary.
