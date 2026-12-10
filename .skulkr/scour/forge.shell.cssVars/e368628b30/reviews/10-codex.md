# forge.shell.cssVars — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered theme and story controls, CSS overrides, scale generation, trial axis selection, save handling, and undo history.

## A theme save clears undo history for edits made while it was pending

Medium severity. Confirmed by source inspection in `packages/forge/src/shell/cssVars/useThemeSave.ts:147` and `packages/forge/src/shell/cssVars/varsHistory.ts:121`. Token controls remain editable while the save request is pending. After the request succeeds, the save filters only the overrides it wrote, so a later edit remains visible and unsaved. It then resets the entire history, clearing that later edit's undo entry too. Preserve or rebase undo entries for edits made after the save began.
