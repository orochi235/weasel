# diagram.effect.part2_2 — Codex single pass

Reviewed Weasel main at 8ae91537ceade8d22f17bf42201d4db12559feae. Static review of run ordering, pass evaluation and resource ownership, preview rendering, stepping, and published run state.

## A display failure can stop otherwise valid pipeline data

`packages/diagram/src/effect/runner/pass.ts:108` awaits value formatting and preview generation before making evaluated outputs available to downstream stages. If rendering a preview fails after evaluation succeeds, the downstream stages never receive the valid result. The same pipeline can then execute differently depending on whether previews are enabled. Publish successful evaluator outputs independently of presentation and report a preview failure at the affected stage.
