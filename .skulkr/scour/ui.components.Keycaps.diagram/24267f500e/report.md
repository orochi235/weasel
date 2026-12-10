# ui.components.Keycaps.diagram: saturation

Repeated blind reviews of the area `ui.components.Keycaps.diagram` (8 files, 926 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.14. `skulkr scour report ui.components.Keycaps.diagram` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       10 |   9 |       10 |   9 |   1 |       19.0 |    9.0 |    66.9% | $0.20 |    $0.02 |     1.9 |
|   3 | codex  |       11 |   2 |       12 |   3 |   8 |       12.4 |    0.4 |     3.7% | $0.22 |    $0.04 |     1.6 |
|   4 | codex  |        8 |   0 |       12 |   3 |   1 |       13.1 |    1.1 |     8.2% | $0.18 |    $0.05 |     1.2 |
|   5 | codex  |        7 |   2 |       14 |   5 |   0 |       22.0 |    8.0 |    12.0% | $0.19 |    $0.06 |     1.3 |
|   6 | claude |        3 |   3 |       17 |   8 |   0 |       40.3 |   23.3 |    18.9% | $0.97 |    $0.10 |     2.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude         | Chao2     |         1 |        3 |          – |      – |        – |       – |
| all sources    | Chao2     |         7 |       17 |        6.0 |   42.0 |    71.2% |       – |
| codex × claude | Chapman   |         – |       17 |       59.0 |   42.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                  | where                                                                                                                                                 | first | codex | claude | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A dark tint can make the held key’s legend unreadable.                                                                  | packages/ui/src/components/Keycaps/KeyDiagram.module.css:77,87 (tinted held face); packages/ui/src/components/Keycaps/KeyDiagram.tsx:18 (tint source) |     1 |     5 |      0 | medium   |
| D2  | The Ungrouped story ignores its linger control.                                                                         | packages/ui/src/components/Keycaps/KeyDiagram.stories.tsx:82 (Ungrouped)                                                                              |     2 |     4 |      0 | low      |
| D3  | An invisible diagram can receive keyboard focus.                                                                        | packages/ui/src/components/Keycaps/KeyDiagram.module.css:15 (linger visibility)                                                                       |     2 |     4 |      0 | medium   |
| D4  | Repeated codes in a row can leave a stale keycap after an update.                                                       | packages/ui/src/components/Keycaps/KeyDiagram.tsx:101 (KeyDiagram slot)                                                                               |     2 |     3 |      0 | medium   |
| D5  | Changing linger restarts the countdown from the edit.                                                                   | packages/ui/src/components/Keycaps/KeyDiagram.tsx:152 (useLinger)                                                                                     |     2 |     3 |      0 | low      |
| D6  | An empty nested bank inherits its parent bank's shrink.                                                                 | packages/ui/src/components/Keycaps/KeyBank.tsx:39 (KeyBank)                                                                                           |     2 |     3 |      0 | low      |
| D7  | The FromShortcut story only partly applies its platform and legend controls.                                            | packages/ui/src/components/Keycaps/KeySequence.stories.tsx:119 (FromShortcut)                                                                         |     2 |     4 |      0 | low      |
| D8  | The KeySequence platform control describes the wrong Windows modifier.                                                  | packages/ui/src/components/Keycaps/KeySequence.stories.tsx:59 (meta)                                                                                  |     2 |     3 |      0 | low      |
| D9  | The CustomSeparator story passes a single chord as a two-step example.                                                  | packages/ui/src/components/Keycaps/KeySequence.stories.tsx:133 (CustomSeparator)                                                                      |     2 |     3 |      0 | low      |
| D10 | A null icon reserves caption space without rendering a caption.                                                         | packages/ui/src/components/Keycaps/KeyDiagram.tsx:86 (KeyDiagram caption detection)                                                                   |     2 |     1 |      0 | low      |
| D11 | Punctuation legends ignore overrides keyed by the event key.                                                            | packages/ui/src/components/Keycaps/KeyDiagram.tsx:111 (KeyDiagram)                                                                                    |     3 |     1 |      0 | medium   |
| D12 | A conditional caption icon can suppress the fallback text.                                                              | packages/ui/src/components/Keycaps/KeyDiagram.tsx:98 (KeyDiagram)                                                                                     |     3 |     1 |      0 | low      |
| D13 | A diagram configured for selected keys becomes visible when an unrelated key is pressed.                                | packages/ui/src/components/Keycaps/KeyDiagram.tsx:82 (KeyDiagram)                                                                                     |     5 |     1 |      0 | medium   |
| D14 | A caption can be horizontally off-center relative to its square keycap.                                                 | packages/ui/src/components/Keycaps/KeyDiagram.module.css:38 (slot rule)                                                                               |     5 |     1 |      0 | low      |
| D15 | CustomSeparator story's ` then ` separator loses its surrounding spaces, so it renders without the spaces in `G then I` | packages/ui/src/components/Keycaps/KeySequence.stories.tsx:136 (CustomSeparator)                                                                      |     6 |     0 |      1 | low      |
| D16 | InverseOptional story docs say the dotted border takes the legend color, but the stylesheet gives it a different color  | packages/ui/src/components/Keycaps/Keycap.stories.tsx:97 (InverseOptional doc)                                                                        |     6 |     0 |      1 | low      |
| D17 | Marked story says to set `linger` to hide the diagram, but its default args already set `linger: 2`                     | packages/ui/src/components/Keycaps/KeyDiagram.stories.tsx:64 (Marked)                                                                                 |     6 |     0 |      1 | low      |
