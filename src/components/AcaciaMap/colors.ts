/**
 * One colour per POI category on the Acacia Map, assigned in the order the
 * categories were created: colours stay put, and a new category takes the next
 * one. Deep tones that carry a white glyph (≥3:1) on both the day and the night
 * tiles, picked around the site palette (rust, blackberry, gold, sage, slate).
 */
const CATEGORY_COLORS = [
  '#d53302', // rust
  '#48182f', // blackberry
  '#1f6f5c', // deep sage
  '#a35f00', // dark gold
  '#2f5d8a', // slate blue
  '#7a3e9d', // plum
  '#a8325e', // raspberry
  '#4f6b2a', // olive
  '#00657a', // teal
  '#8a4b2b', // terracotta
  '#3d4a8f', // indigo
  '#9c2a2a', // oxblood
];

/** Colour of the category at `index` in creation order (cycles past twelve). */
export function categoryColor(index: number): string {
  return CATEGORY_COLORS[index % CATEGORY_COLORS.length];
}
