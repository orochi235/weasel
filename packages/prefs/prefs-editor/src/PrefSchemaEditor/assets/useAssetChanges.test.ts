import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import { type AssetSet, removeNode, sameRoots } from '@weasel-js/prefs/edit';
import { ASSET_SET, CODE, SETTINGS } from '@weasel-js/prefs/testing/editAssetSet';
import { useAssetChanges } from './useAssetChanges';

afterEach(cleanup);

const edited: AssetSet = { assets: [{ ...ASSET_SET.assets[0]!, root: removeNode(SETTINGS, 'view/snap') }, { ...ASSET_SET.assets[1]!, root: removeNode(CODE, 'snap') }] };

describe('useAssetChanges', () => {
  it('reads an asset\'s lock and label as they are now, though its root is the one it had', () => {
    const { result, rerender } = renderHook(({ set }) => useAssetChanges(ASSET_SET, set, sameRoots, undefined, (a) => !a.readOnly), {
      initialProps: { set: edited },
    });
    expect(result.current.sent().map((a) => a.id)).toEqual(['settings', 'code']);
    const relabeled: AssetSet = { assets: [{ ...edited.assets[0]!, label: 'Options' }, { ...edited.assets[1]!, readOnly: true }] };
    rerender({ set: relabeled });
    expect(result.current.sent().map((a) => a.id)).toEqual(['settings']);
    expect(result.current.text.split('\n')[0]).toBe('Options');
  });
});
