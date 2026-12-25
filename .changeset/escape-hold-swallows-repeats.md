---
'@weasel-js/routing': major
---

Holding Escape to cancel a drag cancels that drag only: the key's autorepeat no longer closes the dialog around it or cancels a second drag

A pointer session or threshold drag that takes an Escape press now swallows that press's repeats until Escape comes up, the window loses focus, or a fresh keydown arrives. A page listener that counted on hearing those repeats hears the next press instead:

```ts
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.repeat) close(); }); // fires on the next press
```

<!-- entry: fix breaking -->
