# forge.shell.part1_4 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered globals and menus, host styling, the story info dialog and dossier, the instrument cache, and the issues panel.

## Submitting an issue draft discards it even when the browser blocks the new tab

Low severity. Confirmed by source inspection in `packages/forge/src/shell/issues/IssuesPanel.tsx` at `ReportForm.submit` and `packages/forge/src/shell/issues/TrackedIssues.tsx` at `report`. Report calls the tracker and immediately unmounts the form, which owns the only copy of the title and description. The tracker opens the GitHub draft in a new tab and provides no fallback if the browser blocks it. The user can lose both fields without reaching GitHub. Retain the draft or offer a persistent link to the prefilled issue.
