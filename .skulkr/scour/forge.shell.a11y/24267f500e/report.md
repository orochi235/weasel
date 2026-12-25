# forge.shell.a11y: saturation

Repeated blind reviews of the area `forge.shell.a11y` (6 files, 770 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D2 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.17. `skulkr scour report forge.shell.a11y` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        8 |   8 |        9 |   9 |   0 |       27.0 |   18.0 |    80.0% | $0.26 |    $0.04 |     1.1 |
|   3 | codex  |        8 |   2 |       11 |   5 |   6 |       12.4 |    1.4 |    13.4% | $0.27 |    $0.06 |     1.0 |
|   4 | codex  |        7 |   2 |       13 |   7 |   1 |       20.9 |    7.9 |    26.6% | $0.28 |    $0.07 |     1.2 |
|   5 | codex  |        8 |   2 |       15 |   6 |   4 |       18.6 |    3.6 |    14.1% | $0.31 |    $0.08 |     1.2 |
|   6 | codex  |        7 |   1 |       16 |   7 |   2 |       26.2 |   10.2 |    16.1% | $0.28 |    $0.10 |     1.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       15 |       22.2 |    7.2 |    13.5% |       – |
| all sources | Chao2     |         7 |       16 |        6.0 |   10.5 |    16.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                       | where                                                      | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------|------:|------:|----------|
| D1  | Keyboard users cannot highlight an individual accessibility result target because the per-node focus handler is on a non-focusable list item | packages/forge/src/shell/a11y/A11yPanel.tsx:41             |     1 |     1 | low      |
| D2  | Returning to a story through an empty route skips opening it                                                                                 | packages/forge/src/shell/Workshop.tsx:87 (RouteOpener)     |     2 |     5 | medium   |
| D3  | In-document highlights can outline a different copy of the story                                                                             | packages/forge/src/shell/TrialHost.tsx:106 (TrialHost)     |     2 |     2 | medium   |
| D4  | Leaving a node row for its finding can clear the finding's highlight                                                                         | packages/forge/src/shell/a11y/A11yPanel.tsx:20 (pointAt)   |     2 |     2 | medium   |
| D5  | Moving the mouse away clears a highlight still selected by keyboard focus                                                                    | packages/forge/src/shell/a11y/A11yPanel.tsx:25 (pointAt)   |     2 |     4 | medium   |
| D6  | Swapping stories can send the old finding's selectors to the new story                                                                       | packages/forge/src/shell/a11y/A11yPanel.tsx:99 (TrialA11y) |     2 |     4 | medium   |
| D7  | Violation details collected by axe are missing from the panel                                                                                | packages/forge/src/shell/a11y/A11yPanel.tsx:37 (Finding)   |     2 |     4 | medium   |
| D8  | Evicting an answer can change schema results without changing the book version                                                               | packages/forge/src/shell/answers.ts:53 (createAnswerBook)  |     2 |     3 | low      |
| D9  | Activating a Highlight button does not request a highlight                                                                                   | packages/forge/src/shell/a11y/A11yPanel.tsx:42 (Finding)   |     2 |     5 | medium   |
| D10 | The answer cache stays oversized after holds are released                                                                                    | packages/forge/src/shell/answers.ts:61 (createAnswerBook)  |     3 |     1 | low      |
| D11 | An initial inline audit can start with the host still transparent                                                                            | packages/forge/src/shell/TrialHost.tsx:115 (TrialHost)     |     3 |     1 | medium   |
| D12 | Highlighting an audited offscreen story can find no target                                                                                   | packages/forge/src/shell/TrialHost.tsx:108 (TrialHost)     |     4 |     3 | medium   |
| D13 | An in-progress audit can undo the pending host's focus protection                                                                            | packages/forge/src/shell/TrialHost.tsx:115 (TrialHost)     |     4 |     1 | medium   |
| D14 | Re-checking a story can leave a finding that is no longer reported still highlighted                                                         | packages/forge/src/shell/a11y/A11yPanel.tsx:99 (TrialA11y) |     5 |     1 | medium   |
| D15 | Back can replace the wrong trial when two trials show the same story                                                                         | packages/forge/src/shell/Workshop.tsx:90 (RouteOpener)     |     5 |     1 | medium   |
| D16 | The non-BMP explanation misclassifies supplementary-plane letters as symbols                                                                 | packages/forge/src/shell/a11y/reasons.ts:19 (plainReason)  |     6 |     1 | low      |
