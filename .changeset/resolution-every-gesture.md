---
'@weasel-js/devtools': minor
---

`ResolutionView` picks every gesture a binding can name, so held-key, hover, long-press, pinch, touch, drop, carry and paste bindings can be inspected

Each gesture offers what its bindings read: a hover's motion and held button, a pinch's direction, the finger counts and types the bindings name, and the keys of held-key bindings apart from keystroke ones. The target picker is disabled for every gesture whose event carries no target.

<!-- entry: fix new -->
