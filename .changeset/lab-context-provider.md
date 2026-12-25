---
'@weasel-js/labkit': major
---

`LabContextProvider` replaces the raw `LabContext` and `LabCommandsContext`, which are no longer exported, so a lab supplied by hand gives `useLabContext` and `useLabCommands` the same lab.

Before, a bare `LabContext.Provider` nested in a `<Lab>` gave `useLabContext` its own lab and `useLabCommands` the outer one. Provide a lab with the component, and read it through the hooks:

```tsx
// before
<LabContext.Provider value={lab}>{children}</LabContext.Provider>
<LabContext.Consumer>{(lab) => …}</LabContext.Consumer>

// after
<LabContextProvider value={lab}>{children}</LabContextProvider>
const lab = useLabContext();
```

`commands`, optional, is the lab without its `trials`; pass one that keeps its identity while only `trials` change, so a `useLabCommands` reader does not re-render with every record.

<!-- entry: rank=5 breaking api fix -->
