## Escaped punctuation gets extra weight when the writer decides which styling to keep
- where: packages/text/src/runs.ts:255 (runsToMarkdown)
- scenario: Give a custom grammar where one star toggles italic, two toggle bold, and three toggle underline. Serialize bold `abc` followed by italic `**`. The boundary cannot toggle bold and italic together in this grammar, so one span must lose styling. The fallback counts the two escaped stars as four characters, keeps their italic, and drops bold from three authored characters. Keeping bold on `abc` would lose styling on only two authored characters.
- evidence: read
- severity: low
- fix: packages/text/src/runs/delimiterRuns.ts
- size: function
- cause: escaped output length used as authored span length
- confidence: sure

## Repeated flags cancel in the reader but count as enabled in the writer
- where: packages/text/src/runs.ts:184 (flagsOf)
- scenario: Compose a spoiler marker with flags `['underline', ...emphasisFlags]` where the shared emphasis flags already include underline. A marker with two underline entries is accepted. With `~` as that marker, reading `~hidden~` yields unstyled text, and writing an underlined run with this grammar silently drops the underline. The marker should enable underline once, or both entry points should reject the duplicate definition.
- evidence: read
- severity: low
- fix: packages/text/src/runs/delimiterRuns.ts
- size: function
- cause: writer treats marker flags as a set while reader toggles every entry
- confidence: sure

## A custom newline delimiter consumes line breaks promised as literal text
- where: packages/text/src/runs.ts:271 (markdownToRuns)
- scenario: A caller supplies a one-unit newline delimiter with repeat 1 and the underline flag. Reading `a\nb\nc` then returns three fragments with `b` underlined and both line breaks removed. The parser documents newline preservation even with a custom grammar, so the delimiter should be rejected or the public grammar contract should explicitly permit this exception.
- evidence: read
- severity: low
- fix: packages/text/src/runs/delimiterRuns.ts
- size: line
- cause: marker validation accepts a character reserved by the parser contract
- confidence: sure

## Files read

packages/text/src/runs.ts

<!-- done: 3 findings, files read: 1 -->
