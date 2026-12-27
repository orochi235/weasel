---
"@weasel-js/gestures": minor
"@weasel-js/routing": patch
"@weasel-js/text-dom": patch
---

An Option chord on a Mac matches by its key's letter or digit, and a shifted digit-row key only by the symbol it typed.

So Option+L runs an Alt+L binding on a German layout, where it types `@`, and Ctrl+Shift+3 on a UK layout runs a binding for `£` and not one for `3`. `chordKey` and `matchKeyEvent` take the platform as a last argument, the detected one by default.

<!-- entry: fix api -->
