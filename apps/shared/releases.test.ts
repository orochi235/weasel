import { describe, expect, it } from 'vitest';
import { FALLBACK_MIN_ENTRIES, summarize, type ChangelogEntry, type Tag } from './releases';

const entry = (id: string, tags: Tag[]): ChangelogEntry =>
  ({ id, packages: ['core'], titleHtml: id, bodyHtml: '', tags, rank: 0, pick: false });

describe('summarize', () => {
  it('counts only entries outside the quiet groups toward the fallback threshold', () => {
    const quiet = Array.from({ length: FALLBACK_MIN_ENTRIES }, (_, i) => entry(`q${i}`, [i % 2 ? 'internal' : 'fix']));
    const summary = summarize({ version: '1.0.0', entries: [...quiet, entry('n', ['new'])] });
    expect(summary.highlights).toEqual([]);
  });

  it('falls back to highlights once enough entries are outside the quiet groups', () => {
    const news = Array.from({ length: FALLBACK_MIN_ENTRIES }, (_, i) => entry(`n${i}`, ['new']));
    const summary = summarize({ version: '1.0.0', entries: [...news, entry('f', ['fix'])] });
    expect(summary.highlights.map((h) => h.id)).not.toContain('f');
    expect(summary.highlights).toHaveLength(3);
  });
});
