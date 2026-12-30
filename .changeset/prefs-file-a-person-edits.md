---
'@weasel-js/prefs': minor
---

`prefsFile` keeps a layer of a prefs store in a JSON file that a person can edit too.

```ts
import { prefsFile } from '@weasel-js/prefs/node';
openPrefs(schema, { layers: [{ name: 'project', storage: prefsFile('.app/prefs.json') }] });
```

A hand edit is read as it is saved. Writes keep the file's layout and the keys the store does not know, and a file that does not parse is left alone until it does.

<!-- entry: rank=70 new api -->
