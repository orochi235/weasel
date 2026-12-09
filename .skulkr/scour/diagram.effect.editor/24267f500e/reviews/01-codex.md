# diagram.effect.part1_3 — Codex single pass

Reviewed Weasel main at 8ae91537ceade8d22f17bf42201d4db12559feae. Static review of editor commands, wire and selection mapping, reordering, decision glyphs, and image evaluator behavior.

## Delete ignores a selected effect group

`packages/diagram/src/effect/editorHandlers.ts:118` handles deletion reports by translating stage and wire IDs only, even though the editor allows effect groups to be selected. A group-only deletion report therefore produces no document edit. In a selection that also contains a stage or wire, Delete can act on the other selected items while silently ignoring the group. Define the group deletion behavior in the handler, or make the action unavailable for selection types it cannot handle.
