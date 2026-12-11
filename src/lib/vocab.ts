/**
 * The words items are tagged with. supabase/functions/_shared/vocab.ts has the same lists for
 * the tagging function; src/lib/__tests__/vocab.test.ts fails if they drift apart.
 */
export const VOCAB = {
  categories: ['Tops', 'Knitwear', 'Shirts', 'Trousers', 'Jeans', 'Shorts', 'Dresses', 'Skirts', 'Outerwear', 'Suits & tailoring', 'Activewear', 'Nightwear & lounge', 'Shoes', 'Bags', 'Accessories', 'Other'],
  colours: ['Black', 'White', 'Cream', 'Grey', 'Beige', 'Brown', 'Navy', 'Blue', 'Light blue', 'Green', 'Olive', 'Red', 'Burgundy', 'Pink', 'Purple', 'Yellow', 'Orange', 'Gold', 'Silver', 'Multi'],
  patterns: ['Plain', 'Striped', 'Checked', 'Floral', 'Print', 'Graphic', 'Animal', 'Other'],
  formality: ['Casual', 'Smart casual', 'Work', 'Formal', 'Sport'],
  seasons: ['Spring', 'Summer', 'Autumn', 'Winter'],
} as const;

export type Category = (typeof VOCAB.categories)[number];
export type Colour = (typeof VOCAB.colours)[number];
export type Season = (typeof VOCAB.seasons)[number];

/** Swatch for each colour name (Multi is drawn as a split swatch). */
export const COLOUR_SWATCH: Record<Colour, string> = {
  Black: '#1B1B1F',
  White: '#F6F6F2',
  Cream: '#EFE6D2',
  Grey: '#9A9CA3',
  Beige: '#D8C3A0',
  Brown: '#7B5236',
  Navy: '#22305A',
  Blue: '#3F7BD8',
  'Light blue': '#9CC3EA',
  Green: '#3F8F5A',
  Olive: '#77773D',
  Red: '#C8352B',
  Burgundy: '#7A1F2E',
  Pink: '#E98FB0',
  Purple: '#7D4FB3',
  Yellow: '#EFC63B',
  Orange: '#EC7A2F',
  Gold: '#C9A54A',
  Silver: '#C2C6CC',
  Multi: '#9A9CA3',
};

/** SF Symbol per category, for empty photos and the category row. */
export const CATEGORY_SYMBOL: Record<Category, string> = {
  Tops: 'tshirt',
  Knitwear: 'tshirt.fill',
  Shirts: 'tshirt',
  Trousers: 'figure.walk',
  Jeans: 'figure.walk',
  Shorts: 'figure.walk',
  Dresses: 'figure.stand.dress',
  Skirts: 'figure.stand.dress',
  Outerwear: 'cloud.rain',
  'Suits & tailoring': 'briefcase',
  Activewear: 'figure.run',
  'Nightwear & lounge': 'moon',
  Shoes: 'shoeprints.fill',
  Bags: 'bag',
  Accessories: 'eyeglasses',
  Other: 'hanger',
};
