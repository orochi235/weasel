---
'@weasel-js/diagram': minor
---

A `diagramScene` cluster takes `rows`, text lines drawn under its label and above its members, so a group box can list its parameters.

```ts
clusters: [{
  id: 'g',
  members: ['a', 'b'],
  label: 'group',
  rows: [{ kind: 'field', label: 'rate', value: '2×' }],
}]
```

Each is a node's `label` or `field` row (`ClusterRow`), set in the label's face unless it gives a `style`, and drawn as `clusterRowIdOf(id, i)`. The box grows to hold them.

<!-- entry: rank=5 new api -->
