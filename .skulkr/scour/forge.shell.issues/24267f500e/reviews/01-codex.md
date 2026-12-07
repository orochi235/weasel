# forge.shell.part2_1 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered tracker integration, frame handoff, shortcut display, workshop mounting, trial routing and reveal, shell styling, and story hosts and instruments.

## Reporting can keep using the previous tracker after a failed refresh

Low severity. Confirmed by source inspection in `packages/forge/src/shell/issues/TrackedIssues.tsx`. A change to the tracker base starts a new request for the same story, while the previous answer continues to supply the repository, branch, and commit used by Report. If the request fails, the panel replaces the issue list with an error while leaving reporting enabled against the former repository. Invalidate report metadata when its request inputs change and enable reporting only for a successful response to the current request.
