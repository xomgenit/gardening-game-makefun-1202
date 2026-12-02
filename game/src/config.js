// Sunpatch Hollow — every tuning number, crop, season and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule here depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Days in one season. Four seasons make a year. */
export const SEASON_DAYS = 28;

/** The garden: 3 raised beds, each 4 plots wide and 2 plots deep (24 plots in all). */
export const BEDS = { count: 3, cols: 4, rows: 2 };

/** Soil moisture runs 0 (bone dry) to 100 (soaked). A crop only grows above GROW_MIN. */
export const MOISTURE = { max: 100, growMin: 25, waterAmount: 65, start: 40 };

/** How much moisture a day of each weather takes (rain gives instead). */
export const WEATHER = {
  sunny: { label: 'Sunny', drain: 38 },
  cloudy: { label: 'Cloudy', drain: 20 },
  rain: { label: 'Rain', drain: -55 },
};

/** Season order and what each season does to growth. `favours` lists the crop ids that
 *  grow one extra step every second day in that season. */
export const SEASONS = [
  { id: 'spring', label: 'Spring', growth: 1, favours: ['radish', 'carrot'] },
  { id: 'summer', label: 'Summer', growth: 1, favours: ['tomato', 'radish'] },
  { id: 'autumn', label: 'Autumn', growth: 1, favours: ['pumpkin', 'carrot'] },
  { id: 'winter', label: 'Winter', growth: 0.5, favours: [] },
];

/**
 * The four crops. `days` is the watered days from seed to first harvest.
 * `regrow` (tomato only) is the watered days between later harvests; 0 means the
 * plant is spent after one harvest. Prices are in coins.
 */
export const CROPS = [
  {
    id: 'radish',
    name: 'Ember Radish',
    days: 2,
    regrow: 0,
    seedPrice: 3,
    sellPrice: 9,
    leaf: '#5aa469',
    fruit: '#e4572e',
    note: 'Fast and cheerful. Ready in 2 watered days.',
  },
  {
    id: 'carrot',
    name: 'Honey Carrot',
    days: 4,
    regrow: 0,
    seedPrice: 5,
    sellPrice: 17,
    leaf: '#4e9b47',
    fruit: '#f28c28',
    note: 'Steady roots. Ready in 4 watered days.',
  },
  {
    id: 'tomato',
    name: 'Sun Tomato',
    days: 5,
    regrow: 2,
    seedPrice: 8,
    sellPrice: 13,
    leaf: '#3e7d44',
    fruit: '#d7263d',
    note: 'First fruit in 5 days, then a new pick every 2.',
  },
  {
    id: 'pumpkin',
    name: 'Moon Pumpkin',
    days: 8,
    regrow: 0,
    seedPrice: 12,
    sellPrice: 46,
    leaf: '#6a994e',
    fruit: '#f2a03d',
    note: 'Slow and grand. Autumn pays half as much again.',
  },
];

/** Growth stages every crop passes through: seed, sprout, young plant, mature. */
export const STAGES = 4;

/** The gardener: where they start and how fast they walk between beds. */
export const GARDENER = { speed: 260, width: 34, height: 46 };

/** Coins in the purse on day one, and the gentle year goal shown on the title screen. */
export const START_COINS = 40;
export const YEAR_GOAL = 300;

/** The Sunpatch palette: warm cream panels, sage grass, terracotta soil, ink text. */
export const PALETTE = {
  backdrop: '#e9e2c8',
  grass: '#a9c686',
  grassDark: '#93b26e',
  path: '#d9c9a3',
  bedWood: '#9c6644',
  bedWoodDark: '#7f5539',
  soilDry: '#c49a6c',
  soilWet: '#8a5a3b',
  soilTilled: '#a97c50',
  panel: '#f7f0dc',
  panelEdge: '#c9b896',
  ink: '#3d2c1e',
  muted: '#7a6a55',
  accent: '#e4572e',
  water: '#4a90d9',
  coin: '#e9b44c',
  good: '#5aa469',
  warn: '#d7263d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best year (most coins earned) is kept between visits, this browser only. */
export const BEST_KEY = 'sunpatch-hollow.best';
