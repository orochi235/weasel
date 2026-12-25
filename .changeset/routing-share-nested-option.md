---
"@weasel-js/routing": minor
---

A tool option share can name a leaf inside a group by its dotted path (`'tip.size'`), sharing it apart from the group's other options.

The longest share entry that is an option's path, or a group holding it, decides where it is kept, so a `null` entry also keeps one leaf of a shared group the tool's own. `toolOptionsPrefs` lays such a leaf out once under its shared key, widened with every tool naming that key, and drops a group the lift leaves empty.

<!-- entry: rank=5 new fix -->
