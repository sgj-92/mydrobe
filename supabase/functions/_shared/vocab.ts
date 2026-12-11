// The words items are tagged with. The app has the same lists in src/lib/vocab.ts:
// a test (src/lib/__tests__/vocab.test.ts) fails if the two drift apart.
// Keep the object below plain JSON so that test can read it.
export const VOCAB = {
  "categories": ["Tops", "Knitwear", "Shirts", "Trousers", "Jeans", "Shorts", "Dresses", "Skirts", "Outerwear", "Suits & tailoring", "Activewear", "Nightwear & lounge", "Shoes", "Bags", "Accessories", "Other"],
  "colours": ["Black", "White", "Cream", "Grey", "Beige", "Brown", "Navy", "Blue", "Light blue", "Green", "Olive", "Red", "Burgundy", "Pink", "Purple", "Yellow", "Orange", "Gold", "Silver", "Multi"],
  "patterns": ["Plain", "Striped", "Checked", "Floral", "Print", "Graphic", "Animal", "Other"],
  "formality": ["Casual", "Smart casual", "Work", "Formal", "Sport"],
  "seasons": ["Spring", "Summer", "Autumn", "Winter"]
} as const;
