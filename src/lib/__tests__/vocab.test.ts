import { describe, expect, it } from '@jest/globals';

import { VOCAB as SERVER_VOCAB } from '../../../supabase/functions/_shared/vocab';
import { CATEGORY_SYMBOL, COLOUR_SWATCH, VOCAB } from '../vocab';

describe('vocabulary', () => {
  it('matches the copy the tagging function uses', () => {
    expect(SERVER_VOCAB).toEqual(VOCAB);
  });
  it('has a swatch for every colour and a symbol for every category', () => {
    expect(Object.keys(COLOUR_SWATCH).sort()).toEqual([...VOCAB.colours].sort());
    expect(Object.keys(CATEGORY_SYMBOL).sort()).toEqual([...VOCAB.categories].sort());
  });
});
