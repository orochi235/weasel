# apps.guide-stoat.src.steps.44-sound: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.44-sound` (10 files, 539 lines) at the frozen commit
`6f8b5f3241`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: the next defect would cost about $0.46, over the limit of $0.35 (4× the $0.09 going rate). The next defect should cost about $0.46. `skulkr scour report apps.guide-stoat.src.steps.44-sound` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        5 |   5 |        5 |   5 |   0 |          – |      – |        – | $0.13 |    $0.03 |     0.9 |
|   2 | codex  |        3 |   0 |        5 |   2 |   3 |        5.3 |    0.3 |     6.3% | $0.26 |    $0.08 |     0.9 |
|   3 | codex  |        7 |   2 |        7 |   2 |   2 |        7.7 |    0.7 |     6.7% | $0.30 |    $0.10 |     1.3 |
|   4 | codex  |        6 |   1 |        8 |   2 |   2 |        8.8 |    0.8 |     5.7% | $0.32 |    $0.12 |     1.5 |
|   5 | codex  |        6 |   0 |        8 |   0 |   4 |        8.0 |    0.0 |     0.0% | $0.31 |    $0.16 |     1.3 |
|   6 | codex  |        4 |   4 |       12 |   4 |   4 |       13.7 |    1.7 |     9.2% | $0.47 |    $0.15 |     2.4 |
|   7 | codex  |        5 |   3 |       15 |   5 |   6 |       16.8 |    1.8 |     9.9% | $0.44 |    $0.15 |     2.6 |
|   8 | codex  |        4 |   1 |       16 |   4 |   7 |       17.0 |    1.0 |     6.7% | $0.40 |    $0.16 |     2.0 |
|   9 | codex  |        4 |   0 |       16 |   4 |   4 |       17.8 |    1.8 |     7.3% | $0.50 |    $0.19 |     2.3 |
|  10 | codex  |        3 |   1 |       17 |   5 |   4 |       19.8 |    2.8 |     9.0% | $0.45 |    $0.21 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |        9 |       17.0 |    8.0 |    22.2% |       – |
| all sources | Chao2     |        10 |       17 |       10.0 |    2.8 |     9.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                        | where                                                                       | first | codex | severity |
|-----|-------------------------------------------------------------------------------|-----------------------------------------------------------------------------|------:|------:|----------|
| D1  | A snap click dropped by the engine still appears in Booked                    | apps/guide-stoat/src/steps/44-sound/click.ts:25 (bookClick)                 |     1 |     5 | medium   |
| D2  | A failed audio resume leaves a rejected promise unhandled                     | apps/guide-stoat/src/steps/44-sound/engine.ts:52 (useSoundEngine)           |     1 |     2 | low      |
| D3  | The last-booked readout survives replacement of the audio clock               | apps/guide-stoat/src/steps/44-sound/patternInstrument.tsx:27 (PatternPanel) |     1 |     5 | low      |
| D4  | Widening the log can collapse the canvas on a phone                           | apps/guide-stoat/src/steps/44-sound/Sound.css:43 (.sound-panel)             |     1 |     5 | medium   |
| D5  | An audio interruption displays the instructions for sound being off           | apps/guide-stoat/src/steps/44-sound/Sound.tsx:53 (statusOf)                 |     1 |     4 | low      |
| D6  | Booking rows can push the canvas resize seam away from the canvas             | apps/guide-stoat/src/steps/44-sound/Sound.css:22 (.sound-top)               |     3 |     2 | medium   |
| D7  | Play can discard the first note while reporting it as booked                  | apps/guide-stoat/src/steps/44-sound/patternInstrument.tsx:37 (PatternPanel) |     3 |     2 | medium   |
| D8  | Turning sound off retains the stopped player and its closed engine            | apps/guide-stoat/src/steps/44-sound/pattern.ts:37 (usePattern)              |     4 |     2 | low      |
| D9  | The pattern lab can lose all usable height in a short frame                   | apps/guide-stoat/src/steps/44-sound/Sound.css:53 (.sound-lab)               |     6 |     4 | medium   |
| D10 | The initial camera crops the first page in a narrow frame                     | apps/guide-stoat/src/steps/44-sound/Sound.tsx:115 (SoundApp)                |     6 |     4 | medium   |
| D11 | A synchronous audio initialization failure escapes the Sound button           | apps/guide-stoat/src/steps/44-sound/engine.ts:65 (useSoundEngine)           |     6 |     3 | low      |
| D12 | The first pattern note starts without scheduling lead time                    | apps/guide-stoat/src/steps/44-sound/pattern.ts:48 (usePattern)              |     6 |     1 | low      |
| D13 | The log divider moves opposite the pointer in a right-to-left embed           | apps/guide-stoat/src/steps/44-sound/Sound.tsx:122 (SoundApp)                |     7 |     1 | low      |
| D14 | The single-pattern lab lets cloned trials play into the same unlabeled log    | apps/guide-stoat/src/steps/44-sound/PatternLab.tsx:16 (PatternLab)          |     7 |     1 | low      |
| D15 | The pattern log reports a past timestamp for a note booked to start now       | apps/guide-stoat/src/steps/44-sound/pattern.ts:65 (usePattern)              |     7 |     4 | medium   |
| D16 | A pattern step can still use the old tempo after the slider shows the new one | apps/guide-stoat/src/steps/44-sound/pattern.ts:41 (usePattern)              |     8 |     1 | low      |
| D17 | Switching straight between snap targets skips the new target's click          | apps/guide-stoat/src/steps/44-sound/SnapClick.tsx:30 (SnapClick)            |    10 |     1 | low      |
