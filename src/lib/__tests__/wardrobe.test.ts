import { describe, expect, it } from '@jest/globals';

import { DEFAULT_FILTER, applyTags, countBy, daysSince, emptyItem, filterItems, insights, isIdle, localDate, metaLine, wornAgo, type Item, type Tags } from '../wardrobe';

const TODAY = new Date(2026, 11, 11); // 11 Dec 2026, local

function item(over: Partial<Item>): Item {
  return {
    ...emptyItem('p1'),
    id: Math.random().toString(36).slice(2),
    name: 'Thing',
    wear_count: 0,
    last_worn_on: null,
    created_at: '2026-01-01T10:00:00Z',
    ...over,
  };
}

describe('dates', () => {
  it('formats the local date', () => {
    expect(localDate(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
  });
  it('counts whole days', () => {
    expect(daysSince('2026-12-11', TODAY)).toBe(0);
    expect(daysSince('2026-12-01', TODAY)).toBe(10);
    expect(daysSince(null, TODAY)).toBe(Infinity);
  });
  it('words how long ago', () => {
    expect(wornAgo(null, TODAY)).toBe('never');
    expect(wornAgo('2026-12-11', TODAY)).toBe('today');
    expect(wornAgo('2026-12-10', TODAY)).toBe('yesterday');
    expect(wornAgo('2026-12-04', TODAY)).toBe('7 days ago');
    expect(wornAgo('2026-11-11', TODAY)).toBe('4 weeks ago');
    expect(wornAgo('2026-06-11', TODAY)).toBe('6 months ago');
  });
});

describe('filterItems', () => {
  const shirt = item({ name: 'Navy linen shirt', category: 'Shirts', colour: 'Navy', material: 'Linen', seasons: ['Summer'], wear_count: 5, created_at: '2026-03-01T00:00:00Z' });
  const jeans = item({ name: 'Jeans', category: 'Jeans', colour: 'Blue', brand: 'Levi’s', person_id: 'p2', wear_count: 1, last_worn_on: '2026-12-01', created_at: '2026-05-01T00:00:00Z' });
  const coat = item({ name: 'Wool coat', category: 'Outerwear', colour: 'Navy', seasons: ['Autumn', 'Winter'], wear_count: 1, last_worn_on: '2026-02-01', created_at: '2026-02-01T00:00:00Z' });
  const all = [shirt, jeans, coat];

  it('returns everything, newest first, by default', () => {
    expect(filterItems(all, DEFAULT_FILTER, TODAY).map((i) => i.name)).toEqual(['Jeans', 'Navy linen shirt', 'Wool coat']);
  });
  it('filters by person, category, colour and season', () => {
    expect(filterItems(all, { ...DEFAULT_FILTER, person: 'p2' }, TODAY)).toEqual([jeans]);
    expect(filterItems(all, { ...DEFAULT_FILTER, category: 'Shirts' }, TODAY)).toEqual([shirt]);
    expect(filterItems(all, { ...DEFAULT_FILTER, colour: 'Navy' }, TODAY)).toHaveLength(2);
    expect(filterItems(all, { ...DEFAULT_FILTER, season: 'Winter' }, TODAY)).toEqual([coat]);
  });
  it('searches across fields, ignoring case', () => {
    expect(filterItems(all, { ...DEFAULT_FILTER, query: 'LINEN' }, TODAY)).toEqual([shirt]);
    expect(filterItems(all, { ...DEFAULT_FILTER, query: 'levi' }, TODAY)).toEqual([jeans]);
  });
  it('sorts by wear', () => {
    expect(filterItems(all, { ...DEFAULT_FILTER, sort: 'most' }, TODAY)[0]).toBe(shirt);
    // Equal wear counts: the one worn longest ago comes first.
    expect(filterItems(all, { ...DEFAULT_FILTER, sort: 'least' }, TODAY).map((i) => i.name)).toEqual(['Wool coat', 'Jeans', 'Navy linen shirt']);
  });
  it('sorts by name', () => {
    expect(filterItems(all, { ...DEFAULT_FILTER, sort: 'name' }, TODAY).map((i) => i.name)).toEqual(['Jeans', 'Navy linen shirt', 'Wool coat']);
  });
});

describe('countBy', () => {
  it('counts in vocabulary order, unknown values last', () => {
    const items = [item({ colour: 'Navy' }), item({ colour: 'Black' }), item({ colour: 'Navy' }), item({ colour: 'Teal' }), item({ colour: null })];
    expect(countBy(items, 'colour', ['Black', 'Navy'])).toEqual([
      { value: 'Black', count: 1 },
      { value: 'Navy', count: 2 },
      { value: 'Teal', count: 1 },
    ]);
  });
});

describe('insights', () => {
  it('flags idle items', () => {
    expect(isIdle(item({ last_worn_on: '2026-08-01' }), TODAY)).toBe(true);
    expect(isIdle(item({ last_worn_on: '2026-11-01' }), TODAY)).toBe(false);
    expect(isIdle(item({ created_at: '2026-12-05T00:00:00Z' }), TODAY)).toBe(false);
    expect(isIdle(item({ created_at: '2026-10-01T00:00:00Z' }), TODAY)).toBe(true);
  });
  it('summarises', () => {
    const s = insights(
      [
        item({ wear_count: 3, last_worn_on: '2026-12-10', category: 'Shirts' }),
        item({ wear_count: 1, last_worn_on: '2026-05-01', category: 'Shirts' }),
        item({ category: 'Shoes' }),
        item({ wear_count: 2, last_worn_on: '2026-11-20', category: 'Shoes' }),
      ],
      TODAY,
    );
    expect(s.total).toBe(4);
    expect(s.wornLast30Pct).toBe(50);
    expect(s.wearsLogged).toBe(6);
    expect(s.idle).toHaveLength(2);
    expect(s.mostWorn.map((i) => i.wear_count)).toEqual([3, 2, 1]);
    expect(s.categories).toEqual([
      { value: 'Shirts', count: 2 },
      { value: 'Shoes', count: 2 },
    ]);
  });
  it('handles an empty wardrobe', () => {
    expect(insights([], TODAY).wornLast30Pct).toBeNull();
  });
});

describe('applyTags', () => {
  const tags: Tags = {
    is_clothing: true,
    name: 'Navy linen shirt',
    category: 'Shirts',
    type: 'Camp-collar shirt',
    colour: 'Navy',
    colour_hex: '#1F2A44',
    material: 'Linen',
    pattern: 'Plain',
    formality: 'Smart casual',
    seasons: ['Summer', 'Monsoon'],
    brand: '',
    size: ' ',
  };
  it('fills fields and keeps the owner and notes', () => {
    const base = { ...emptyItem('p2'), notes: 'Mine' };
    const out = applyTags(base, tags);
    expect(out).toMatchObject({ person_id: 'p2', notes: 'Mine', name: 'Navy linen shirt', category: 'Shirts', colour: 'Navy', material: 'Linen', formality: 'Smart casual' });
    expect(out.seasons).toEqual(['Summer']);
    expect(out.brand).toBeNull();
    expect(out.size).toBeNull();
  });
  it('ignores words outside the vocabulary', () => {
    const out = applyTags(emptyItem(null), { ...tags, category: 'Kaftans', colour: 'Teal' });
    expect(out.category).toBe('Tops');
    expect(out.colour).toBeNull();
  });
});

describe('metaLine', () => {
  it('joins what is known', () => {
    expect(metaLine({ colour: 'Navy', material: 'Linen', size: 'M' })).toBe('Navy · Linen · Size M');
    expect(metaLine({ colour: null, material: null, size: null })).toBe('');
  });
});
