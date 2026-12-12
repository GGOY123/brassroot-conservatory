// Every tuning number and colour for Brassroot Conservatory. The stage is a fixed 1280x720
// logical area; the renderer scales it to the window, so nothing below depends on screen size.

export const STAGE = { width: 1280, height: 720 };

/** The maze takes the left ~900 px; the HUD card sits on the right. */
export const MAZE_AREA = { x: 28, y: 54, width: 876, height: 638 };
export const PANEL = { x: 928, y: 54, width: 324, height: 638 };

export const STEP = 1 / 60;

/** Smooth, cell-to-cell movement: never slower than this, quicker while dashing. */
export const MOVE = {
  seconds: 0.125,
  dashMultiplier: 1.75,
  dashStaminaDrain: 0.62,
  staminaRegen: 0.3,
  dashMinimum: 0.03,
};

export const TIMING = {
  gatePeriod: 8,
  gateOpen: 4.8,
  thornPenalty: 5,
  thornSlow: 1.8,
  penaltyFlash: 1.5,
  toast: 2.8,
  wingClearHold: 2.2,
  clickWalkPause: 0.045,
};

/** A wing grows in size and in the number of things that can cost you time. */
export const WINGS = [
  {
    name: 'Fern Court',
    cols: 19,
    rows: 13,
    seeds: 3,
    shearsUses: 1,
    vines: 1,
    rotating: 0,
    thorns: 4,
    loops: 0.1,
    parTime: 150,
    parSteps: 165,
  },
  {
    name: 'Orchid Gallery',
    cols: 25,
    rows: 17,
    seeds: 4,
    shearsUses: 2,
    vines: 2,
    rotating: 2,
    thorns: 7,
    loops: 0.12,
    parTime: 280,
    parSteps: 320,
  },
  {
    name: 'The Glass Heart',
    cols: 31,
    rows: 21,
    seeds: 5,
    shearsUses: 2,
    vines: 3,
    rotating: 3,
    thorns: 10,
    loops: 0.14,
    parTime: 430,
    parSteps: 500,
  },
];

export const PALETTE = {
  backdrop: '#081713',
  backdropDeep: '#050f0c',
  glass: '#12362c',
  glassLight: '#1d5344',
  brass: '#c7953c',
  brassLight: '#f2cd74',
  brassDark: '#7a571c',
  stone: '#e7dcc3',
  stoneAlt: '#ded1b2',
  stoneLine: '#c6b795',
  stoneSpeck: '#b8a986',
  hedge: '#173f2c',
  hedgeLight: '#236047',
  hedgeDark: '#0d2a1c',
  hedgeLeaf: '#3a7f56',
  gold: '#f6c95a',
  goldDeep: '#b07a22',
  magenta: '#c62c72',
  magentaDeep: '#781443',
  coral: '#e35c45',
  coralDark: '#a83a29',
  cream: '#f7ecd0',
  skin: '#f0c9a2',
  ink: '#12211b',
  text: '#f6efdb',
  muted: '#a9b9aa',
  panel: '#0f2821',
  panelEdge: '#1d4638',
  fog: '#0a1a15',
  trail: 'rgba(246, 201, 90, 0.10)',
  path: 'rgba(246, 201, 90, 0.9)',
};

export const FONT = 'ui-sans-serif, system-ui, "Segoe UI", "Trebuchet MS", sans-serif';
export const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

/** Best wing times live in memory; localStorage is optional and always guarded. */
export const BEST_KEY = 'brassroot.best.v1';
