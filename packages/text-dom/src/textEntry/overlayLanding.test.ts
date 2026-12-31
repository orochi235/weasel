import { describe, expect, it } from 'vitest';
import { styledFor } from './overlayLanding';

describe('styledFor', () => {
  it('keeps the landing bold under a pasted run holding an explicit undefined weight', () => {
    expect(styledFor({ bold: true }, [{ text: 'a', fontWeight: undefined }])).toEqual([{ text: 'a', bold: true }]);
  });

  it('lets a pasted run’s own weight supersede the landing bold', () => {
    expect(styledFor({ bold: true }, [{ text: 'a', fontWeight: 300 }])).toEqual([{ text: 'a', fontWeight: 300 }]);
  });
});
