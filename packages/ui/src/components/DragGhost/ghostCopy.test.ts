import { describe, expect, it } from 'vitest';
import { ghostCopy } from '@weasel-js/gestures';

describe('ghostCopy', () => {
  it('copies fields as they stand, without the ids, names, and forms that tie them to the live ones', () => {
    const live = document.createElement('div');
    live.innerHTML = `
      <input type="radio" name="pick" id="r1" form="f">
      <textarea id="t"></textarea>
      <select name="s"><option>a</option><option>b</option></select>`;
    const form = document.body.appendChild(document.createElement('form'));
    form.append(live);
    const [radio, area, select] = [live.querySelector('input')!, live.querySelector('textarea')!, live.querySelector('select')!];
    radio.checked = true;
    area.value = 'typed';
    select.selectedIndex = 1;

    const copy = ghostCopy(live);
    form.append(copy);
    const [r, t, s] = [copy.querySelector('input')!, copy.querySelector('textarea')!, copy.querySelector('select')!];
    for (const el of [r, t, s]) {
      expect(el).not.toHaveAttribute('id');
      expect(el).not.toHaveAttribute('name');
      expect(el.form).toBeNull();
    }
    expect(r.checked).toBe(true);
    expect(radio.checked).toBe(true);
    expect(t.value).toBe('typed');
    expect(s.selectedIndex).toBe(1);
    form.remove();
  });
});

it('preserves a single select with no selected option', () => {
  const select = document.createElement('select');
  select.add(new Option('A'));
  select.add(new Option('B'));
  select.selectedIndex = -1;
  expect(ghostCopy(select).selectedIndex).toBe(-1);
});

it('copies locally referenced SVG targets with fresh IDs', () => {
  const live = document.createElement('div');
  live.innerHTML = '<svg><linearGradient id="ramp"/><rect fill="url(#ramp)"/><use href="#ramp"/></svg>';
  const copy = ghostCopy(live);
  const id = copy.querySelector('linearGradient')!.id;
  expect(id).toBeTruthy();
  expect(id).not.toBe('ramp');
  expect(copy.querySelector('rect')).toHaveAttribute('fill', `url(#${id})`);
  expect(copy.querySelector('use')).toHaveAttribute('href', `#${id}`);
});
