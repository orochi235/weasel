import { createClaims, type Claims } from '@weasel-js/registry';
import { render } from '@testing-library/react';
import { Activity, StrictMode, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { Hideable } from './testing/hideable';
import { useClaim } from './useClaim';

function Owner({ claims, value, raise }: { claims: Claims<string> | null; value: string; raise?: boolean }): ReactNode {
  useClaim(claims, value, { raise });
  return null;
}

describe('useClaim', () => {
  for (const strict of [false, true]) {
    const wrap = (node: ReactNode) => (strict ? <StrictMode>{node}</StrictMode> : node);
    const mode = strict ? 'under StrictMode' : 'outside StrictMode';

    it(`keeps the newer owner shown when the older one changes its value, ${mode}`, () => {
      const claims = createClaims<string>();
      const tree = (a: string, both = true) => wrap(<><Owner claims={claims} value={a} />{both ? <Owner claims={claims} value="b" /> : null}</>);
      const view = render(tree('a'));
      expect(claims.all()).toEqual(['a', 'b']);
      view.rerender(tree('a2'));
      expect(claims.all()).toEqual(['a2', 'b']);
      view.rerender(tree('a2', false));
      expect(claims.all()).toEqual(['a2']);
      view.unmount();
      expect(claims.all()).toEqual([]);
    });

    it(`makes an owner the newest when it changes its value with \`raise\`, ${mode}`, () => {
      const claims = createClaims<string>();
      const tree = (a: string) => wrap(<><Owner claims={claims} value={a} raise /><Owner claims={claims} value="b" raise /></>);
      const view = render(tree('a'));
      expect(claims.all()).toEqual(['a', 'b']);
      view.rerender(tree('a2'));
      expect(claims.all()).toEqual(['b', 'a2']);
      view.rerender(tree('a2'));
      expect(claims.all()).toEqual(['b', 'a2']);
    });
  }

  it('moves its claim to new claims, with the value of that render', () => {
    const one = createClaims<string>();
    const two = createClaims<string>();
    const view = render(<Owner claims={one} value="a" />);
    view.rerender(<Owner claims={two} value="b" />);
    expect(one.all()).toEqual([]);
    expect(two.all()).toEqual(['b']);
    view.rerender(<Owner claims={null} value="c" />);
    expect(two.all()).toEqual([]);
  });

  const hiders = {
    'a Suspense boundary': (hidden: boolean, node: ReactNode) => <Hideable hidden={hidden}>{node}</Hideable>,
    'an Activity': (hidden: boolean, node: ReactNode) => <Activity mode={hidden ? 'hidden' : 'visible'}>{node}</Activity>,
  };
  for (const [name, hide] of Object.entries(hiders)) {
    for (const strict of [false, true]) {
      it(`keeps its claim and place while ${name} hides it, until it is removed (strict: ${strict})`, async () => {
        const claims = createClaims<string>();
        const tree = (hidden: boolean, older = true) => {
          const body = <>{older && hide(hidden, <Owner claims={claims} value="old" raise />)}<Owner claims={claims} value="new" raise /></>;
          return strict ? <StrictMode>{body}</StrictMode> : body;
        };
        const view = render(tree(false));
        expect(claims.all()).toEqual(['old', 'new']);
        view.rerender(tree(true));
        expect(claims.all()).toEqual(['old', 'new']);
        view.rerender(tree(false));
        expect(claims.all()).toEqual(['old', 'new']);
        view.rerender(tree(true));
        view.rerender(tree(true, false));
        await Promise.resolve();
        expect(claims.all()).toEqual(['new']);
      });
    }
  }
});
