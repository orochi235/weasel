# editor_2 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered document snapshots, autosave scheduling, history restore, page fit and settling, rulers, clipboard integration, and machine-font preferences.

## Switching documents can drop the previous document's pending autosave

Medium severity. Confirmed by source inspection in `packages/editor/src/useAutosave.ts:91`. In a mounted editor that switches documents or storage backends, the effect cancels the previous debounce and replaces the pending callback. Saves read the latest serializer and storage through refs, so no callback captures the prior document if it was switched out before its debounce elapsed. The old document's recent edits can remain unsaved. Flush or capture pending writes when their document or storage identity changes.

## A late font permission refusal can update a newer preference state

Low severity. Confirmed by source inspection in `packages/editor/src/useMachineFontOutlines.ts:29`. The rejection handler calls the latest refusal callback without checking whether the enable request is still current. If the preference changes while the request is pending, a refusal from the earlier request can be reported to a replacement callback and switch off the newer preference. Associate the result with the enable request that started it.
