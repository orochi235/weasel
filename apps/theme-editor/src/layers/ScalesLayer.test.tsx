import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ThemeDefinition } from '@weasel-js/theme';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { deriveDraft } from '../theme/draft';
import { lookupOf, spaced } from '../theme/fixtures';
import { ScalesLayer } from './ScalesLayer';

describe('<ScalesLayer>', () => {
  afterEach(cleanup);

  it('draws a ladder per scale with a column per density', () => {
    const lookup = lookupOf(spaced);
    render(<ScalesLayer draft={spaced} derived={deriveDraft(spaced, lookup, {})} lookup={lookup} highlight={[]} onChange={vi.fn()} />);
    const space = screen.getByRole('region', { name: 'space scale' });
    expect(within(space).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Step', 'density=comfortable', 'density=compact']);
    expect(within(space).getByText('7px')).toBeInTheDocument();
  });

  it('reads its sliders from the draft when the draft does not derive', () => {
    const lookup = lookupOf(spaced);
    const draft: ThemeDefinition = { ...spaced, scales: { space: { ...spaced.scales!.space, base: 9 } }, pins: { 'space-md': '{nowhere}' } };
    render(<ScalesLayer draft={draft} derived={deriveDraft(spaced, lookup, {})} lookup={lookup} highlight={[]} onChange={vi.fn()} />);
    const space = screen.getByRole('region', { name: 'space scale' });
    expect(within(space).getByRole('slider', { name: 'Base' })).toHaveValue('9');
  });

  it("reaches a theme's own value past a slider's usual range", () => {
    const roomy: ThemeDefinition = { name: 'roomy', scales: { space: { steps: ['xs', 'sm'], base: 96, step: -2 } } };
    const lookup = lookupOf(roomy);
    render(<ScalesLayer draft={roomy} derived={deriveDraft(roomy, lookup, {})} lookup={lookup} highlight={[]} onChange={vi.fn()} />);
    const space = screen.getByRole('region', { name: 'space scale' });
    expect(within(space).getByRole('slider', { name: 'Base' })).toHaveValue('96');
    expect(within(space).getByRole('slider', { name: 'Step' })).toHaveValue('-2');
  });

  it('shows a parameter that varies by an axis as a note, not a slider', () => {
    const lookup = lookupOf(spaced);
    render(<ScalesLayer draft={spaced} derived={deriveDraft(spaced, lookup, {})} lookup={lookup} highlight={[]} onChange={vi.fn()} />);
    const space = screen.getByRole('region', { name: 'space scale' });
    expect(within(space).getAllByRole('slider')).toEqual([within(space).getByRole('slider', { name: 'Base' })]);
    expect(within(space).getByText(/"by":"density"/)).toBeInTheDocument();
  });

  it("keeps an inherited scale read-only until it is made the theme's own", async () => {
    const roomy: ThemeDefinition = { name: 'roomy', extends: 'spaced' };
    const lookup = lookupOf(spaced, roomy);
    const onChange = vi.fn();
    render(<ScalesLayer draft={roomy} derived={deriveDraft(roomy, lookup, {})} lookup={lookup} highlight={[]} onChange={onChange} />);
    const space = screen.getByRole('region', { name: 'space scale' });
    expect(within(space).queryAllByRole('slider')).toEqual([]);
    expect(
      within(space).getByText(
        "roomy inherits space. Making it this theme's own generates every space step here, and the pins it inherits on them stop applying.",
      ),
    ).toBeInTheDocument();
    await userEvent.click(within(space).getByRole('button', { name: "Make space this theme's own" }));
    expect((onChange.mock.calls[0][0] as ThemeDefinition).scales?.space).toEqual(spaced.scales!.space);
  });

  it('draws no bar for a value that is not px, and scales the rest without it', () => {
    // A reference resolves to the px it names (scaleTable), so the value that is not px is a literal in another unit.
    const pinned: ThemeDefinition = { ...spaced, pins: { 'space-md': '1rem' } };
    const lookup = lookupOf(pinned);
    render(<ScalesLayer draft={pinned} derived={deriveDraft(pinned, lookup, {})} lookup={lookup} highlight={[]} onChange={vi.fn()} />);
    const space = screen.getByRole('region', { name: 'space scale' });
    const bars = (step: string) =>
      [...within(space).getByText(`space-${step}`).closest('tr')!.querySelectorAll<HTMLElement>('[class*="ladderBar"]')].map((b) => b.style.width);
    expect(bars('sm')).toEqual(['100%', '87.5%']);
    expect(bars('md')).toEqual([]);
  });

  it('keeps a value typed past the slider, which the engine takes', () => {
    const tracked: ThemeDefinition = { name: 'tracked', scales: { tracking: { steps: ['xs', 'sm'], base: -1, step: -1 } } };
    const lookup = lookupOf(tracked);
    const onChange = vi.fn();
    render(<ScalesLayer draft={tracked} derived={deriveDraft(tracked, lookup, {})} lookup={lookup} highlight={[]} onChange={onChange} />);
    const readout = within(screen.getByRole('region', { name: 'tracking scale' })).getByRole('spinbutton', { name: 'Base' });
    fireEvent.focus(readout);
    fireEvent.change(readout, { target: { value: '-2' } });
    fireEvent.blur(readout);
    expect((onChange.mock.calls.at(-1)![0] as ThemeDefinition).scales!.tracking!.base).toBe(-2);
  });

  it('shows a parameter finer than its slider steps by', () => {
    const halved: ThemeDefinition = { name: 'halved', scales: { space: { steps: ['xs', 'sm'], base: 0.5, step: 4 } } };
    const lookup = lookupOf(halved);
    render(<ScalesLayer draft={halved} derived={deriveDraft(halved, lookup, {})} lookup={lookup} highlight={[]} onChange={vi.fn()} />);
    expect(screen.getByRole('spinbutton', { name: 'Base' })).toHaveValue('0.5');
  });

  it('draws a negative length as long as its magnitude', () => {
    const tracked: ThemeDefinition = { name: 'tracked', scales: { tracking: { steps: ['xs', 'sm'], base: -1, step: -1 } } };
    const lookup = lookupOf(tracked);
    render(<ScalesLayer draft={tracked} derived={deriveDraft(tracked, lookup, {})} lookup={lookup} highlight={[]} onChange={vi.fn()} />);
    const scale = screen.getByRole('region', { name: 'tracking scale' });
    const bars = (step: string) =>
      [...within(scale).getByText(`tracking-${step}`).closest('tr')!.querySelectorAll<HTMLElement>('[class*="ladderBar"]')].map((b) => b.style.width);
    expect(bars('xs')).toEqual(['50%']);
    expect(bars('sm')).toEqual(['100%']);
  });

  it("lists a scale's issues in its section", () => {
    const moded: ThemeDefinition = {
      name: 'moded',
      axes: { mode: { default: 'light', values: { light: {}, dark: {} } } },
      scales: { space: { steps: ['xs', 'sm'], base: { by: 'mode', light: 4 }, step: 4 } },
    };
    const lookup = lookupOf(moded);
    render(<ScalesLayer draft={moded} derived={deriveDraft(moded, lookup, {})} lookup={lookup} highlight={[]} onChange={vi.fn()} />);
    const space = screen.getByRole('region', { name: 'space scale' });
    const status = within(space).getByRole('status');
    expect(within(status).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['scales.space.base has no value for mode=dark']);
  });

  it('lists what a column shows missing at a density the workbench is not on', () => {
    const { scales, ...rest } = spaced;
    const gap: ThemeDefinition = { ...rest, scales: { space: { ...scales!.space!, base: { by: 'density', comfortable: 4 } } } };
    const lookup = lookupOf(gap);
    render(<ScalesLayer draft={gap} derived={deriveDraft(gap, lookup, { density: 'comfortable' })} lookup={lookup} highlight={[]} onChange={vi.fn()} />);
    const status = within(screen.getByRole('region', { name: 'space scale' })).getByRole('status');
    expect(within(status).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['scales.space.base has no value for density=compact']);
  });

  it('says so when the theme has no scales', () => {
    const bare: ThemeDefinition = { name: 'bare', axes: { mode: { default: 'light', values: { light: {} } } } };
    const lookup = lookupOf(bare);
    render(<ScalesLayer draft={bare} derived={deriveDraft(bare, lookup, {})} lookup={lookup} highlight={[]} onChange={vi.fn()} />);
    expect(screen.getByText('bare has no scales.')).toBeInTheDocument();
  });

  it('names an explicit-factors scale explicit and shows its factors', () => {
    const stepped: ThemeDefinition = { name: 'stepped', scales: { space: { steps: ['xs', 'sm', 'md'], base: 4, factors: [1, 1.5, 2] } } };
    const lookup = lookupOf(stepped);
    render(<ScalesLayer draft={stepped} derived={deriveDraft(stepped, lookup, {})} lookup={lookup} highlight={[]} onChange={vi.fn()} />);
    const space = screen.getByRole('region', { name: 'space scale' });
    expect(within(space).getByText('explicit')).toBeInTheDocument();
    expect(within(space).queryByText('geometric')).toBeNull();
    expect(within(space).getByText('[1,1.5,2]')).toBeInTheDocument();
  });
});
