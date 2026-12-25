import { describe, expect, it } from 'vitest';
import { blocksOf, headingSlugger, splitTitle } from './markdownBlocks';

describe('blocksOf', () => {
  it('keeps each fenced block as text with its language, between runs of HTML', () => {
    const blocks = blocksOf(['## Install', '', '```sh', 'npm i', '```', '', 'Then `import` it:', '', '```tsx', '<A />', '```'].join('\n'));
    expect(blocks).toEqual([
      { kind: 'html', html: '<h2>Install</h2>' },
      { kind: 'code', code: 'npm i', language: 'sh' },
      { kind: 'html', html: '<p>Then <code>import</code> it:</p>' },
      { kind: 'code', code: '<A />', language: 'tsx' },
    ]);
  });
});

describe('blocksOf, with a heading shift', () => {
  it('lowers every heading by that many levels, and none past h6', () => {
    const blocks = blocksOf('## Install\n\n##### Deep\n', 2);
    expect(blocks).toEqual([{ kind: 'html', html: '<h4>Install</h4>\n<h6>Deep</h6>' }]);
  });
});

describe('blocksOf, with addresses', () => {
  it('names each heading by its slug and sends each link where the addresses say, in nested runs too', () => {
    const blocks = blocksOf('## Use `auto` *now*\n\n> see [here](#use-auto-now)\n', 0, {
      headingId: (slug) => `page/${slug}`,
      href: (href) => `#page/${href.slice(1)}`,
    });
    expect(blocks).toEqual([{
      kind: 'html',
      html: '<h2 id="page/use-auto-now">Use <code>auto</code> <em>now</em></h2>\n<blockquote>\n<p>see <a href="#page/use-auto-now">here</a></p>\n</blockquote>',
    }]);
  });
});

describe('headingSlugger', () => {
  it('writes GitHub\'s slugs, numbering repeats', () => {
    const slug = headingSlugger();
    expect(['Auto', 'Auto', 'What\'s new?', 'Über alles', 'a_b-c'].map(slug)).toEqual(['auto', 'auto-1', 'whats-new', 'über-alles', 'a_b-c']);
  });
});

describe('splitTitle', () => {
  it('takes the leading h1 off a document', () => {
    expect(splitTitle('# Working with paths\n\nA path is a list.\n')).toEqual({
      title: 'Working with paths',
      body: '\nA path is a list.\n',
    });
  });

  it('leaves a document with no h1 whole', () => {
    expect(splitTitle('## Install\n')).toEqual({ title: null, body: '## Install\n' });
  });
});
