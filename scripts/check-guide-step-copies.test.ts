import { describe, expect, it } from 'vitest';
import { copiesIn } from './check-guide-step-copies.mjs';

const steps = (files: Record<string, string>) => new Map(Object.entries(files).map(([path, text]) => [`/s/${path}`, text]));

describe('check:guide-step-copies', () => {
  it('fails a file that reads the same and imports the same modules as an earlier one', () => {
    const files = steps({
      '05-tree/model.ts': 'export type D = 1;',
      '05-tree/Panel.tsx': "import type { D } from './model';",
      '06-ops/model.ts': 'export type D = 1;',
      '06-ops/Panel.tsx': "import type { D } from './model';",
    });
    expect(copiesIn(files)).toEqual([
      { copy: '/s/06-ops/model.ts', first: '/s/05-tree/model.ts' },
      { copy: '/s/06-ops/Panel.tsx', first: '/s/05-tree/Panel.tsx' },
    ]);
  });

  it('fails a copy that spells its import of the same module another way', () => {
    const files = steps({
      '18-picking/model.ts': 'export type D = 1;',
      '18-picking/edits.ts': "import type { D } from './model';",
      '20-schemas/edits.ts': "import type { D } from '../18-picking/model';",
    });
    expect(copiesIn(files)).toEqual([{ copy: '/s/20-schemas/edits.ts', first: '/s/18-picking/edits.ts' }]);
  });

  it('passes the same text over a different module, and a file importing the earlier one', () => {
    const files = steps({
      '05-tree/model.ts': 'export type D = 1;',
      '05-tree/Panel.tsx': "import type { D } from './model';",
      '18-picking/model.ts': 'export type D = 2;',
      '18-picking/Panel.tsx': "import type { D } from './model';",
      '19-snapping/Stoat.tsx': "import { Panel } from '../18-picking/Panel';",
      '20-schemas/Stoat.tsx': "import { Panel } from '../18-picking/Panel';\nimport '../18-picking/Stoat.css';",
    });
    expect(copiesIn(files)).toEqual([]);
  });

  it('ends an import cycle where it closes', () => {
    const files = steps({ '05-tree/a.ts': "import './b';", '05-tree/b.ts': "import './a';" });
    expect(copiesIn(files)).toEqual([]);
  });
});
