---
'@weasel-js/diagram-formats': patch
---

A connector between pages keeps its bends and label by the shape it leaves when reopened from Diagram JSON, however its pages were arranged.

A `crossPageEdges` entry's waypoints, route, and label point are now measured from the page its `from` end is on, and Diagram JSON is written as version 3. Version 2 files still open, their points moved onto that page as the default page placement put them; a reader older than this one refuses a version 3 file.

<!-- entry: fix data -->
