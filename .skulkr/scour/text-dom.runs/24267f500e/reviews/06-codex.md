# Review saturation for `text-dom`

> Dealt by skulkr from a review of `text-dom`: the findings below are those in this part's files.

Snapshot `568f19b0a5d77f44573db285ca105b338fe55d3f`. The tracked working tree was clean at the start of review. Scope is the 36 listed files in the working-tree [Skulkr partition](.skulkr/partition.json). Passes shared context.

| Pass | Focus | New | Distinct | No-new streak |
|---:|---|---:|---:|---:|
| 1 | Clipboard whitespace and table boundaries | 1 | 1 | 0 |
| 2 | IME events and history state | 0 | 1 | 1 |
| 3 | DOM offset mapping and selection restoration | 0 | 1 | 2 |
| 4 | Overlay lifecycle, placement, and style propagation | 0 | 1 | 3 |

Stopped after three consecutive passes with zero new defects.

### 1. Preserved text adds an extra newline before the next HTML block

[pasteRuns.ts](packages/text-dom/src/pasteRuns.ts#L100) · Pass 1 · Low · Source-traced

The preserved-whitespace branch writes text verbatim, but `write` always sets `onLine` to true. If a preformatted block ends with a preserved newline and a sibling block follows, the closing boundary schedules another newline. A `pre` containing `a` followed by a literal LF, followed by a `p` containing `b`, is flattened to `a\n\nb`.

Source and tests were left untouched.
