import { readFileSync } from 'fs';
import { join } from 'path';

import { CATEGORY_SYMBOL, COLOUR_SWATCH, VOCAB } from '../vocab';

describe('vocabulary', () => {
  it('matches the copy the tagging function uses', () => {
    const src = readFileSync(join(__dirname, '../../../supabase/functions/_shared/vocab.ts'), 'utf8');
    const server = JSON.parse(src.slice(src.indexOf('{'), src.lastIndexOf('}') + 1));
    expect(server).toEqual(JSON.parse(JSON.stringify(VOCAB)));
  });
  it('has a swatch for every colour and a symbol for every category', () => {
    expect(Object.keys(COLOUR_SWATCH).sort()).toEqual([...VOCAB.colours].sort());
    expect(Object.keys(CATEGORY_SYMBOL).sort()).toEqual([...VOCAB.categories].sort());
  });
});
