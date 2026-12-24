import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { CommandBar } from './CommandBar';
import { COMMAND_ASSETS } from './surfaces/assets';

const slotIds: string[] = [];

vi.mock('./surfaces/CommandSurfaces', () => ({
  CommandSlot: ({ id }: { id: string }) => {
    slotIds.push(id);
    return null;
  },
}));

describe('CommandBar slots', () => {
  it('gives every command-row asset one slot, and every slot an asset', () => {
    render(<CommandBar />);
    expect([...slotIds].sort()).toEqual(COMMAND_ASSETS.map((a) => a.id).sort());
  });
});
