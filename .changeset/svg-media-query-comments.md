---
'@weasel-js/svg': major
---

A media query with a CSS comment in it is evaluated

`evaluateMediaQuery` passed a comment through to its condition parser, so `screen and /* note */ (min-width: 200px)`
never matched, in a `<style media>` attribute or called directly. A comment now reads as whitespace anywhere in the
list.

<!-- entry: fix data -->
