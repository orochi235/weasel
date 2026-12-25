---
'@weasel-js/diagram': major
---

`createDiagramPortsContribution` no longer accepts `startFrom`, which it could never act on: it starts a connect only from a port.

To connect from a shape's body, use the connector tool (`createConnectorTool` or `useConnectorTool`) and drop `startFrom` from the contribution's options.

<!-- entry: breaking fix -->
