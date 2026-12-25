# diagram.stencils: saturation

Repeated blind reviews of the area `diagram.stencils` (14 files, 460 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D7 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.29. `skulkr scour report diagram.stencils` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.15 |        – |     0.1 |
|   2 | codex  |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.13 |        – |     0.1 |
|   3 | codex  |        3 |   3 |        3 |   3 |   0 |        5.0 |    2.0 |    66.7% | $0.18 |    $0.15 |     0.9 |
|   4 | codex  |        2 |   2 |        5 |   5 |   0 |       12.5 |    7.5 |    85.7% | $0.32 |    $0.16 |     1.1 |
|   5 | codex  |        4 |   3 |        8 |   7 |   1 |       16.4 |    8.4 |    72.6% | $0.35 |    $0.14 |     1.2 |
|   6 | codex  |        2 |   0 |        8 |   5 |   3 |       11.5 |    3.5 |    36.7% | $0.36 |    $0.19 |     1.2 |
|   7 | codex  |        3 |   2 |       10 |   7 |   2 |       20.5 |   10.5 |    45.7% | $0.39 |    $0.19 |     1.4 |
|   8 | codex  |        3 |   2 |       12 |   9 |   1 |       27.8 |   15.8 |    51.3% | $0.33 |    $0.18 |     1.2 |
|   9 | codex  |        3 |   0 |       12 |   9 |   0 |       44.0 |   32.0 |    43.6% | $0.33 |    $0.21 |     1.1 |
|  10 | codex  |        3 |   1 |       13 |   9 |   1 |       29.2 |   16.2 |    38.2% | $0.42 |    $0.23 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       10 |       16.4 |    6.4 |    28.4% |       – |
| all sources | Chao2     |        10 |       13 |       10.0 |   16.2 |    38.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                           | where                                                                      | first | codex | severity |
|-----|----------------------------------------------------------------------------------|----------------------------------------------------------------------------|------:|------:|----------|
| D1  | The architecture Disk tool shows a database cylinder                             | packages/diagram/src/stencils/architecture.ts:14 (ARCHITECTURE_STENCILS)   |     3 |     1 | low      |
| D2  | The stencil fixture checks header text against the wrong area                    | packages/diagram/src/stencils/stencils.fixture.ts:64 (expectStencilBuilds) |     3 |     1 | low      |
| D3  | The C4 palette omits component databases and queues                              | packages/diagram/src/stencils/c4.ts:43 (C4_STENCILS)                       |     3 |     1 | low      |
| D4  | Manual operation stencil inserts a sideways demultiplexer                        | packages/diagram/src/stencils/flowchart.ts:11 (FLOWCHART_STENCILS)         |     4 |     4 | medium   |
| D5  | Abstract class stencil puts the Mermaid abstract marker before the return type   | packages/diagram/src/stencils/uml.ts:41 (UML_STENCILS)                     |     4 |     1 | medium   |
| D6  | UML Package stencil cannot contain classes or export as a namespace              | packages/diagram/src/stencils/uml.ts:44 (UML_STENCILS)                     |     5 |     1 | medium   |
| D7  | The stencil fixture rejects correctly fitted multiline labels                    | packages/diagram/src/stencils/stencils.fixture.ts:73 (expectStencilBuilds) |     5 |     5 | low      |
| D8  | The stencil fixture ignores letter spacing when checking text fit                | packages/diagram/src/stencils/stencils.fixture.ts:19 (measure)             |     5 |     3 | low      |
| D9  | The Architecture junction's visible dot lands above the placement point          | packages/diagram/src/stencils/architecture.ts:17 (ARCHITECTURE_STENCILS)   |     7 |     1 | low      |
| D10 | State start and end dots are drawn above their placement point                   | packages/diagram/src/stencils/state.ts:13 (STATE_STENCILS)                 |     7 |     1 | low      |
| D11 | Dropping an org chart card on a Department leaves it outside the department      | packages/diagram/src/stencils/org.ts:33 (ORG_STENCILS)                     |     8 |     1 | medium   |
| D12 | The shared stencil build check skips the board, boundaries, and composite states | packages/diagram/src/stencils/stencils.fixture.ts:40 (expectStencilsBuild) |     8 |     2 | low      |
| D13 | A theme change removes the Vacancy stencil's dashed border                       | packages/diagram/src/stencils/org.ts:30 (ORG_STENCILS)                     |    10 |     1 | medium   |
