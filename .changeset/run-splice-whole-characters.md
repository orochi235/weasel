---
"@weasel-js/text": minor
"@weasel-js/text-dom": minor
"@weasel-js/text-tools": patch
---

Text typed or pasted beside an emoji never splits it, and takes the style the emoji draws in.

`replaceRunRange` and `runStyleAt` move an offset inside a surrogate pair off it, and rejoin a pair split across runs. `runStyleAt` takes an optional `end`, for the style of the first character replaced; pass it in place of asking at `start + 1`. `@weasel-js/text` exports `snapToCodePoints`, which does the moving.

<!-- entry: fix api -->
