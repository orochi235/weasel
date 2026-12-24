---
"@weasel-js/diagram": major
---

`DiagramView`'s `portOptions.router` takes only the routers a `DataEdge` can name: `straight`, `bezier`, `orthogonal`, and `avoid`.

Any other name counts as none given, so the connect preview draws `bezier`, as the new connector then does. A variable typed `string` has to become a `DiagramRouter`:

```tsx
const router: string = 'orthogonal';        // before
const router: DiagramRouter = 'orthogonal'; // after

<DiagramView portOptions={{ router }} />
```

`createDiagramPortsContribution` still takes any key, beside a `routers` table of your own.

<!-- entry: fix breaking -->
