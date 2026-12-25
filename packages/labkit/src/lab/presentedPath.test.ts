import { afterEach, describe, expect, it } from 'vitest';
import { markPresentedPath } from './presentation';

/** A lab body holding tiles, the first holding trial `outer` whose stage holds a nested lab with trial `inner`. */
function tree(): Record<string, HTMLElement | undefined> {
  document.body.innerHTML = `
    <div class="lk-lab__body" id="body">
      <div class="lk-lab__layer"></div>
      <div id="grid">
        <div id="tileA">
          <section data-trial-id="outer" id="outer">
            <div class="lk-trial__titlebar"></div>
            <div id="outerBody">
              <div class="lk-trial__stage" id="outerStage">
                <div class="lk-lab__body" id="innerBody">
                  <div id="innerGrid">
                    <section data-trial-id="inner" id="inner">
                      <div id="innerTrialBody"><div class="lk-trial__stage" id="innerStage"></div></div>
                    </section>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
        <div id="tileB"></div>
      </div>
    </div>`;
  const ids = ['body', 'tileB', 'outer', 'innerBody', 'inner'];
  return Object.fromEntries(ids.map((id) => [id, document.getElementById(id) as HTMLElement]));
}

const marked = () =>
  [...document.querySelectorAll('[data-lk-present-path]')].map((el) => el.id).sort();

afterEach(() => {
  document.body.innerHTML = '';
});

describe('markPresentedPath', () => {
  it("marks its own lab's path only, not into a lab nested in its stage", () => {
    const at = tree();
    const unmark = markPresentedPath(at.outer as HTMLElement);
    expect(marked()).toEqual(['grid', 'outerBody', 'tileA']);
    expect(at.body?.hasAttribute('data-lk-presenting')).toBe(true);
    expect(at.innerBody?.hasAttribute('data-lk-presenting')).toBe(false);
    unmark();
    expect(marked()).toEqual([]);
    expect(at.body?.hasAttribute('data-lk-presenting')).toBe(false);
  });

  it('marks a nested lab’s path inside its own body, leaving the outer lab unmarked', () => {
    const at = tree();
    markPresentedPath(at.inner as HTMLElement);
    expect(marked()).toEqual(['innerGrid', 'innerTrialBody']);
    expect(at.innerBody?.hasAttribute('data-lk-presenting')).toBe(true);
    expect(at.body?.hasAttribute('data-lk-presenting')).toBe(false);
  });

  it('marks each lab’s path when both present', () => {
    const at = tree();
    markPresentedPath(at.outer as HTMLElement);
    markPresentedPath(at.inner as HTMLElement);
    expect(marked()).toEqual(['grid', 'innerGrid', 'innerTrialBody', 'outerBody', 'tileA']);
    // A tile beside the presented one is no part of the path, whatever it holds.
    expect(at.tileB?.hasAttribute('data-lk-present-path')).toBe(false);
  });
});
