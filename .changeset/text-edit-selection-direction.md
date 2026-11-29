---
'@weasel-js/text-dom': minor
---

A selection made right to left in the text editor stays backward through a restyle, an undo, or a paste.

The next Shift+Left keeps growing it leftward, and `TextEditSelection` reports it with `backward: true`.

<!-- entry: fix api -->
