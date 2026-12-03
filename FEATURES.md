# Roulette 3D — Implemented Features

- **3D European Roulette Wheel & Table (`src/renderer.js`)**:
  - 37-pocket single-zero European wheel (`0–36`) with mahogany bowl, brass rim, 8 diamond deflectors, 4-spoke brass turret, and animated ivory ball.
  - Full European felt layout (`0`, `1–36` grid, `2:1` columns, `1st/2nd/3rd 12`, `1–18`, `EVEN`, `RED`, `BLACK`, `ODD`, `19–36`) with **raycasted click-to-bet** (Straight Up, Splits, Corners, and Outside boxes), **3D casino chip stacks**, and a **brass Dolly** marking the winning number.
- **Rules & Bet Controls (`src/roulette-engine.js`, `src/main.js`)**:
  - Supports **Straight Up (35:1)**, **Split (17:1)**, **Street (11:1)**, **Corner (8:1)**, **Six Line (5:1)**, **Dozens & Columns (2:1)**, and **Even-Money (1:1)** bets.
  - Chip selector (`$5`, `$10`, `$25`, `$100`), **Undo**, **Rebet**, **2× Double**, **Clear**, live active-bets list, spin history, and Table Style customization (`src/themes.js`).
- **Focus mode**: the header's `Focus` button (or `Alt+F`) hides the header and side panel so only the game field fills the screen; the gameplay controls that normally live in the side panel (marked `data-focus-keep`) move into a compact dock under the field, and `Exit focus` / `Esc` restores everything. Works on narrow screens, mirrors the online status and the Sound toggle in the focus bar, and `?focus` (or the remembered preference) opens straight into it.
- **Sound effects**: synthesised gameplay sounds (no audio files) for every meaningful moment — selections, moves, captures, dice, cards, chips, scoring, special events — plus a soft click on every button, the end-game jingles, and a header `Sound` toggle that is remembered across games (`localStorage['gf3d.sound']`).
