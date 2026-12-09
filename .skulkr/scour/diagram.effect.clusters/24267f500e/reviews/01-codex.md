# diagram.effect.part1_2 — Codex single pass

Reviewed Weasel main at 8ae91537ceade8d22f17bf42201d4db12559feae. Static review of group dragging, ordering and renaming, compact drawing, effect document validation, and shared drawing helpers.

## Pipeline import accepts invalid page dimensions

`packages/diagram/src/effect/docShape.ts:100` validates page width and height using the generic numeric check, accepting negative and nonfinite dimensions. Those dimensions can originate in a damaged saved document, and the reader accepts them as geometry instead of reporting which page could not be loaded. Check page dimensions separately, keeping the broad numeric check where values such as an unbounded parameter limit are intentional.
