---
'@weasel-js/routing': major
---

`browserReservedChord` flags the macOS shortcuts that are on by default: Ctrl+arrows, Show Desktop, the Ctrl+F1–F8 focus keys, VoiceOver, and the rest

It now answers a chord for Ctrl+Left, Right, Up and Down (spaces, Mission Control, App Exposé), F11, Ctrl+F1 to Ctrl+F8, Ctrl+Alt+Space, Cmd+Alt+Space, Ctrl+Cmd+Shift+3 and 4, Cmd+F5, Cmd+Alt+F5 and Cmd+Shift+/ on a Mac, where it answered `null`. A keymap check built on it now reports a binding on one of these; move the binding to a free chord:

```ts
browserReservedChord({ kind: 'key', key: 'ArrowLeft', mods: { ctrl: true } }, true); // was null, now the spaces chord
```

<!-- entry: fix breaking -->
