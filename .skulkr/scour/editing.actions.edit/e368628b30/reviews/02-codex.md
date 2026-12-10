# editing.actions.edit — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered paint gestures, paint inheritance, selection, duplication, grouping, ingestion, and nudging.

## A paint gesture can discard another edit to the same paint record

Medium severity. Confirmed by source inspection in `packages/editing/src/actions/edit/createPaintAction.ts:178`. A gesture merges its requested change into paint captured at gesture start. At commit it reads the current node, but replaces its entire fill or stroke record using the earlier merge. If a stroke-width change lands while a stroke-opacity gesture is open, releasing the opacity gesture can restore the old width even though that action is documented to leave width alone. Commit should preserve current paint fields outside the requested edit.
