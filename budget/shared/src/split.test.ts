import { describe, expect, it } from 'vitest';
import { allocate, ratioFromWeights, resolveMonthWeights } from './split.js';

const people = ['p1', 'p2'] as const;
const sum = (shares: Record<string, number>): number => Object.values(shares).reduce((a, b) => a + b, 0);

describe('allocate', () => {
  it('splits proportionally to weights', () => {
    const shares = allocate(10000, { p1: 5300, p2: 2100 }, people, 'p1');
    expect(sum(shares)).toBe(10000);
    // floor(7162.16) + floor(2837.84) = 9999: the leftover cent goes to the remainder person
    expect(shares).toEqual({ p1: 7163, p2: 2837 });
    expect(allocate(10000, { p1: 5300, p2: 2100 }, people, 'p2')).toEqual({ p1: 7162, p2: 2838 });
  });

  it('gives the leftover cent to the remainder person', () => {
    const asP1 = allocate(100, { p1: 1, p2: 1 }, people, 'p1');
    expect(asP1).toEqual({ p1: 50, p2: 50 });

    const odd = allocate(101, { p1: 1, p2: 1 }, people, 'p2');
    expect(odd).toEqual({ p1: 50, p2: 51 });
    const odd2 = allocate(101, { p1: 1, p2: 1 }, people, 'p1');
    expect(odd2).toEqual({ p1: 51, p2: 50 });
  });

  it('always sums exactly to the amount', () => {
    for (let amount = 1; amount < 500; amount += 7) {
      for (const remainder of people) {
        const shares = allocate(amount, { p1: 5300, p2: 2100 }, people, remainder);
        expect(sum(shares)).toBe(amount);
      }
    }
  });

  it('handles a zero-weight person', () => {
    expect(allocate(999, { p1: 1, p2: 0 }, people, 'p2')).toEqual({ p1: 999, p2: 0 });
  });

  it('rejects non-integer amounts and empty weights', () => {
    expect(() => allocate(10.5, { p1: 1, p2: 1 }, people, 'p1')).toThrow();
    expect(() => allocate(10, { p1: 0, p2: 0 }, people, 'p1')).toThrow();
  });
});

describe('month weights', () => {
  it('uses the month incomes when present', () => {
    expect(resolveMonthWeights({ p1: 530000, p2: 210000 }, people)).toEqual({ p1: 530000, p2: 210000 });
  });

  it('falls back to the previous month when no income is entered', () => {
    expect(resolveMonthWeights({ p1: 0, p2: 0 }, people, { p1: 3, p2: 1 })).toEqual({ p1: 3, p2: 1 });
  });

  it('falls back to an equal split when nothing is known', () => {
    expect(resolveMonthWeights({}, people, null)).toEqual({ p1: 1, p2: 1 });
  });

  it('computes the displayed ratio', () => {
    const ratio = ratioFromWeights({ p1: 5300, p2: 2100 }, people);
    expect(ratio.p1).toBeCloseTo(0.716, 3);
    expect(ratio.p2).toBeCloseTo(0.284, 3);
    expect((ratio.p1 ?? 0) + (ratio.p2 ?? 0)).toBeCloseTo(1, 10);
  });
});
