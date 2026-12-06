# forge.vite.part1_2 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered component discovery, prop unions, dependency traversal and refresh, story indexing and test generation, Git history, and issue listing.

## API tables can omit valid types for props in several union branches

Low severity. Confirmed by source inspection in `packages/forge/src/vite/componentProps.ts` at `propsOf`. A prop present in every union branch uses the union's resolved symbol. A prop present in several branches but absent from another uses only the first branch's symbol, and later occurrences are skipped. If those branches accept different types, the API table drops the later types and its output can change when the same union branches are reordered. Collect the type from each branch that declares the prop and mark it optional across the full union.
