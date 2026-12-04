import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { Select, SelectItem, SelectSection } from './Select';
import s from './Select.module.css';

afterEach(cleanup);

function FontRow({ name }: { name: string }) {
  return <SelectItem id={name}>{name}</SelectItem>;
}

function Group({ names }: { names: string[] }) {
  return <SelectSection title="More">{names.map((n) => <FontRow key={n} name={n} />)}</SelectSection>;
}

const sizerOf = (root: Element) => root.querySelector(`.${s.sizer}`)!;

describe("a width='fit' Select's sizer", () => {
  it("measures rows a consumer's own component wraps, sections included", () => {
    const { container } = render(
      <Select aria-label="Font" width="fit" placeholder="Pick" defaultSelectedKey="Arial">
        {['Arial', 'Helvetica Neue'].map((n) => <FontRow key={n} name={n} />)}
        <Group names={['Optima']} />
      </Select>,
    );
    const [hint, ...rows] = [...sizerOf(container).children].map((c) => c.textContent);
    expect(hint).toBe('Pick');
    expect(rows.sort()).toEqual(['Arial', 'Helvetica Neue', 'Optima']);
    expect(sizerOf(container).querySelector('[role=option], [role=group]')).toBeNull();
  });
});
