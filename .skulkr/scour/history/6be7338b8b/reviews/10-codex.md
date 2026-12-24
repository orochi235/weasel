# history — Codex single pass

Reviewed Weasel main at 41b79be53fe0747c2bb511a86edd4a503f632ad3. Static review covered recording and coalescing, undo and redo, journal ownership, branch retention, and snapshot restoration. Compared candidates with the existing history defect list.

## Restore scans nested branches repeatedly when their parents appear later

Low severity. Confirmed by source inspection in `packages/history/src/snapshotShape.ts` at `unreachedBranch`. Reachability repeatedly scans the unresolved branches in their serialized order. When a chain of valid branches is listed deepest first, each scan can resolve only one additional branch and must revisit all the others. The synchronous validation cost then grows quadratically with the number of nested branches and can delay opening a saved history. Index branches by fork point and visit each when its parent entry becomes reachable.
