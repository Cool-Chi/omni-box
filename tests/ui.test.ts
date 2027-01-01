import { expect, it } from 'vitest';
import { copy, bytes } from '../src/ui/locale';
import { percent } from '../src/ui/progress';

it('synchronizes every screen, error and placeholder in both languages', () => {
  const shape = (dict: Record<string,string>) => Object.fromEntries(
    Object.entries(dict).map(([key,value]) => {
      expect(value.trim()).not.toBe('');
      return [key, value.match(/\{\w+\}/g)?.sort() ?? []];
    }));
  expect(shape(copy.en)).toEqual(shape(copy['zh-TW']));
  expect(copy.en.STORAGE_FULL).toMatch(/space/i);
  expect(copy['zh-TW'].again).toBe('換一種');
});
it('formats decimal file sizes and preserves the unit on one line', () => {
  expect(bytes(500000000,'en')).toBe('500\u00a0MB');
  expect(bytes(2000000000,'zh-TW')).toBe('2\u00a0GB');
});
it('uses actual batch progress without rounding to completion or counting a commit twice', () => {
  const base = { total: 2, currentIndex: 1, completedCount: 1 };
  expect(percent({...base, itemRatio:null})).toBe(50);
  expect(percent({...base, itemRatio:0.999})).toBe(99);
  expect(percent({...base, currentIndex:0, itemRatio:1})).toBe(50);
  expect(percent({...base, completedCount:2, itemRatio:1})).toBe(100);
});
