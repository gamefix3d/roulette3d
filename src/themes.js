export const TABLE_THEMES = [
  { id: 'emerald', name: 'Monte Carlo Green', felt: 0x0b533c, wood: 0x3b1f14, trim: 0xd97706 },
  { id: 'crimson', name: 'Vegas Crimson', felt: 0x6b1422, wood: 0x1c1012, trim: 0xfbbf24 },
  { id: 'navy', name: 'Midnight Blue', felt: 0x0f2d52, wood: 0x0f172a, trim: 0x38bdf8 },
  { id: 'obsidian', name: 'Obsidian VIP', felt: 0x1e222e, wood: 0x0b0c12, trim: 0xf59e0b },
];

const PREFS_KEY = 'roulette3d.themePrefs.v1';

export function getTableTheme(id) {
  return TABLE_THEMES.find((t) => t.id === id) || TABLE_THEMES[0];
}
export function loadThemePrefs() {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
    return { tableId: getTableTheme(p.tableId).id };
  } catch {
    return { tableId: TABLE_THEMES[0].id };
  }
}
export function saveThemePrefs(prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ tableId: getTableTheme(prefs.tableId).id }));
  } catch {}
}
