# forge.shell.a11y: saturation

Repeated blind reviews of the area `forge.shell.a11y` (6 files, 770 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D17 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.21. `skulkr ledger report forge.shell.a11y` rewrites this file from the ledger.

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
|   7 | codex  |        9 |   9 |       25 |  16 |   2 |       79.9 |   54.9 |    32.0% | $0.50 |    $0.08 |     3.2 |
|   8 | codex  |        6 |   2 |       27 |  14 |   6 |       41.3 |   14.3 |    23.1% | $0.42 |    $0.09 |     3.3 |
|   9 | codex  |        7 |   2 |       29 |  14 |   5 |       46.4 |   17.4 |    21.1% | $0.54 |    $0.10 |     4.5 |
|  10 | codex  |        8 |   3 |       32 |  16 |   4 |       60.8 |   28.8 |    22.0% | $0.47 |    $0.11 |     3.8 |
|  11 | codex  |        8 |   3 |       35 |  18 |   4 |       71.8 |   36.8 |    22.4% | $0.53 |    $0.11 |     5.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       19 |       43.2 |   24.2 |    26.5% |       – |
| all sources | Chao2     |        12 |       35 |       11.0 |   37.1 |    22.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                       | where                                                                                   | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Keyboard users cannot highlight an individual accessibility result target because the per-node focus handler is on a non-focusable list item | packages/forge/src/shell/a11y/A11yPanel.tsx:41                                          |     1 |     1 | low      |
| D2  | Returning to a story through an empty route skips opening it                                                                                 | packages/forge/src/shell/Workshop.tsx:87 (RouteOpener)                                  |     2 |     5 | medium   |
| D3  | In-document highlights can outline a different copy of the story                                                                             | packages/forge/src/shell/TrialHost.tsx:106 (TrialHost)                                  |     2 |     2 | medium   |
| D4  | Leaving a node row for its finding can clear the finding's highlight                                                                         | packages/forge/src/shell/a11y/A11yPanel.tsx:20 (pointAt)                                |     2 |     2 | medium   |
| D5  | Moving the mouse away clears a highlight still selected by keyboard focus                                                                    | packages/forge/src/shell/a11y/A11yPanel.tsx:25 (pointAt)                                |     2 |     4 | medium   |
| D6  | Swapping stories can send the old finding's selectors to the new story                                                                       | packages/forge/src/shell/a11y/A11yPanel.tsx:99 (TrialA11y)                              |     2 |     4 | medium   |
| D7  | Violation details collected by axe are missing from the panel                                                                                | packages/forge/src/shell/a11y/A11yPanel.tsx:37 (Finding)                                |     2 |     4 | medium   |
| D8  | Evicting an answer can change schema results without changing the book version                                                               | packages/forge/src/shell/answers.ts:53 (createAnswerBook)                               |     2 |     3 | low      |
| D9  | Activating a Highlight button does not request a highlight                                                                                   | packages/forge/src/shell/a11y/A11yPanel.tsx:42 (Finding)                                |     2 |     5 | medium   |
| D10 | The answer cache stays oversized after holds are released                                                                                    | packages/forge/src/shell/answers.ts:61 (createAnswerBook)                               |     3 |     1 | low      |
| D11 | An initial inline audit can start with the host still transparent                                                                            | packages/forge/src/shell/TrialHost.tsx:115 (TrialHost)                                  |     3 |     1 | medium   |
| D12 | Highlighting an audited offscreen story can find no target                                                                                   | packages/forge/src/shell/TrialHost.tsx:108 (TrialHost)                                  |     4 |     3 | medium   |
| D13 | An in-progress audit can undo the pending host's focus protection                                                                            | packages/forge/src/shell/TrialHost.tsx:115 (TrialHost)                                  |     4 |     1 | medium   |
| D14 | Re-checking a story can leave a finding that is no longer reported still highlighted                                                         | packages/forge/src/shell/a11y/A11yPanel.tsx:99 (TrialA11y)                              |     5 |     1 | medium   |
| D15 | Back can replace the wrong trial when two trials show the same story                                                                         | packages/forge/src/shell/Workshop.tsx:90 (RouteOpener)                                  |     5 |     1 | medium   |
| D16 | The non-BMP explanation misclassifies supplementary-plane letters as symbols                                                                 | packages/forge/src/shell/a11y/reasons.ts:19 (plainReason)                               |     6 |     1 | low      |
| D17 | Audit completion is silent to screen-reader users                                                                                            | packages/forge/src/shell/a11y/A11yPanel.tsx:214 (TrialA11y)                             |     7 |     5 | medium   |
| D18 | Re-check can drop keyboard focus during every audit                                                                                          | packages/forge/src/shell/a11y/A11yPanel.tsx:201 (TrialA11y)                             |     7 |     3 | medium   |
| D19 | Safari loses list semantics for the findings and their target rows                                                                           | packages/forge/src/shell/a11y/A11yPanel.css:48 (.fg-a11y__findings and .fg-a11y__nodes) |     7 |     2 | low      |
| D20 | An in-document story that throws can receive a clean audit of its error fallback                                                             | packages/forge/src/shell/TrialHost.tsx:136 (TrialHost)                                  |     7 |     5 | medium   |
| D21 | Unmounting the workshop leaves its title on the containing page                                                                              | packages/forge/src/shell/Workshop.tsx:159 (useDocumentTitle)                            |     7 |     3 | low      |
| D22 | Recording an immediately evicted answer changes the book's version                                                                           | packages/forge/src/shell/answers.ts:76 (createAnswerBook)                               |     7 |     1 | low      |
| D23 | Re-check does not refresh an outline when the target selector stays the same                                                                 | packages/forge/src/shell/a11y/A11yPanel.tsx:192 (TrialA11y)                             |     7 |     3 | medium   |
| D24 | Moving inside one hovered row can override a newer keyboard highlight                                                                        | packages/forge/src/shell/a11y/A11yPanel.tsx:62 (pointAt)                                |     7 |     1 | low      |
| D25 | The contrast explanation omits inline SVG from the possible backgrounds                                                                      | packages/forge/src/shell/a11y/reasons.ts:10 (plainReason)                               |     7 |     1 | low      |
| D26 | Near-identical colors are reported as identical in the contrast explanation                                                                  | packages/forge/src/shell/a11y/reasons.ts:17 (plainReason)                               |     8 |     1 | low      |
| D27 | Back after a reload skips the intended trial when a second trial already shows the destination story                                         | packages/forge/src/shell/Workshop.tsx:139 (RouteOpener)                                 |     8 |     4 | medium   |
| D28 | Changing the CSS override scope can leave the trial without a CSS variable report                                                            | packages/forge/src/shell/TrialHost.tsx:147 (TrialHost)                                  |     9 |     1 | medium   |
| D29 | A second accessibility panel can erase the focused panel's highlight                                                                         | packages/forge/src/shell/a11y/A11yPanel.tsx:191 (TrialA11y)                             |     9 |     1 | low      |
| D30 | History replay seeds a document story from defaults before restoring its linked knobs                                                        | packages/forge/src/shell/Workshop.tsx:121 (RouteOpener)                                 |    10 |     2 | medium   |
| D31 | Long tokens in finding explanations overflow narrow sidebars                                                                                 | packages/forge/src/shell/a11y/A11yPanel.css:104 (.fg-a11y__reason)                      |    10 |     1 | low      |
| D32 | Auditing a scrolled-away document story leaves contrast undecided                                                                            | packages/forge/src/shell/TrialHost.tsx:133 (TrialHost)                                  |    10 |     1 | medium   |
| D33 | A finding's highlight loses its target when the live story replaces the matching element                                                     | packages/forge/src/shell/a11y/A11yPanel.tsx:187 (TrialA11y)                             |    11 |     1 | medium   |
| D34 | Renewing a hold on the same key can evict the trial's live answers when the book is above the cache limit                                    | packages/forge/src/shell/answers.ts:60 (createAnswerBook)                               |    11 |     1 | low      |
| D35 | Closely stacked selector buttons are too small and tight as touch targets for picking a finding                                              | packages/forge/src/shell/a11y/A11yPanel.css:64 (.fg-a11y__target)                       |    11 |     1 | low      |
