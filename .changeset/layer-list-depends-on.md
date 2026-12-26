---
'@weasel-js/ui': minor
---

`LayerListItem.dependsOn` names other rows a row's visibility depends on, and an Alt-click solo of the row keeps them shown

A row listed apart from a container that still hides it, such as a scene node tagged to a higher layer than its
parent, names that container's row in `dependsOn`. Showing the row alone then shows those rows too, as it shows the
rows it is nested in, and changes nothing when one of them is hidden with no toggle.

```ts
{ id: 'node:box', label: 'box', dependsOn: ['node:group'] }
```

<!-- entry: api fix -->
