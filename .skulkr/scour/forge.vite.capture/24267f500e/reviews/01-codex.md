# forge.vite.part1_1 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered API table extraction, AST helpers, automatic titles, binding resolution, build output, capture lifecycle and caching, and component graphs.

## Generated API tables can omit null from a required prop's type

Low severity. Confirmed by source inspection in `packages/forge/src/vite/apiTable.ts` at `writtenType`. When the extractor cannot reuse the written declaration, it prints the checker's non-nullable type. A required prop whose type accepts null, such as a property inherited through a generic instantiated with a nullable type, can then be documented as accepting only the non-null member. Print the resolved nullable type for required props when falling back to the checker.
