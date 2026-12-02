// The garden's rules and state, with no drawing and no browser in it: the beds and
// their plots, the crops growing in them, soil moisture that carries between days,
// the season calendar and weather, the seed and harvest inventory, and the purse.
// Actions return a short message for the HUD so the caller can announce what happened.
import { BEDS, CROPS, FIELD, GARDENER, MOISTURE, SEASON_DAYS, SEASONS, START_COINS, WEATHER } from './config.js';
import { pickWeighted } from './random.js';

/** The hand tools. Seeds are chosen per crop; the can and the basket are single tools. */
export const TOOL_HOE = 'hoe';
export const TOOL_CAN = 'can';
export const TOOL_BASKET = 'basket';
export const TOOL_SEED = 'seed';

export const EVENT_DAY = 1;
export const EVENT_YEAR = 2;

const WEATHER_TABLE = [
  ['sunny', 5],
  ['cloudy', 3],
  ['rain', 2],
];

/** Garden layout in logical pixels: beds sit left, panels sit right (the renderer
 *  draws the panels; the garden only needs plot rectangles for hit-testing). */
export const LAYOUT = {
  bedX: 56,
  bedY: 128,
  bedGapY: 168,
  plotW: 128,
  plotH: 64,
  plotGap: 10,
  bedPad: 12,
};

export function plotRect(bed, col, row) {
  const bedW = BEDS.cols * LAYOUT.plotW + (BEDS.cols - 1) * LAYOUT.plotGap + LAYOUT.bedPad * 2;
  const x = LAYOUT.bedX + LAYOUT.bedPad + col * (LAYOUT.plotW + LAYOUT.plotGap);
  const y = LAYOUT.bedY + bed * LAYOUT.bedGapY + LAYOUT.bedPad + row * (LAYOUT.plotH + LAYOUT.plotGap);
  return { x, y, width: LAYOUT.plotW, height: LAYOUT.plotH, bedWidth: bedW };
}

export function bedRect(bed) {
  const width = BEDS.cols * LAYOUT.plotW + (BEDS.cols - 1) * LAYOUT.plotGap + LAYOUT.bedPad * 2;
  const height = BEDS.rows * LAYOUT.plotH + (BEDS.rows - 1) * LAYOUT.plotGap + LAYOUT.bedPad * 2;
  return { x: LAYOUT.bedX, y: LAYOUT.bedY + bed * LAYOUT.bedGapY, width, height };
}

export function cropById(id) {
  return CROPS.find((crop) => crop.id === id) ?? null;
}

/** The growth stage (0 seed, 1 sprout, 2 young, 3 mature) a crop is showing. */
export function stageOf(plot) {
  if (!plot.crop) return -1;
  const crop = cropById(plot.crop);
  const span = plot.harvestedOnce && crop.regrow > 0 ? crop.regrow : crop.days;
  const frac = Math.min(1, plot.growth / span);
  if (frac >= 1) return 3;
  if (frac >= 0.55) return 2;
  if (frac >= 0.22) return 1;
  return 0;
}

export function createGarden(random) {
  const plots = [];
  for (let bed = 0; bed < BEDS.count; bed += 1) {
    for (let row = 0; row < BEDS.rows; row += 1) {
      for (let col = 0; col < BEDS.cols; col += 1) {
        plots.push({
          bed,
          col,
          row,
          tilled: false,
          moisture: MOISTURE.start,
          crop: null,
          growth: 0,
          harvestedOnce: false,
          wateredToday: false,
        });
      }
    }
  }

  const seeds = {};
  const harvest = {};
  for (const crop of CROPS) {
    seeds[crop.id] = crop.id === 'radish' ? 6 : crop.id === 'carrot' ? 4 : 2;
    harvest[crop.id] = 0;
  }

  const state = {
    plots,
    seeds,
    harvest,
    coins: START_COINS,
    earned: 0,
    day: 1,
    year: 1,
    weather: 'sunny',
    forecast: ['sunny', 'cloudy', 'sunny'],
    gardener: { x: FIELD.width / 2 - 320, y: 560, facing: 1, walkPhase: 0 },
    tool: TOOL_HOE,
    seedChoice: 'radish',
    message: 'Welcome to Sunpatch Hollow. Hoe a plot to begin.',
    messageAge: 0,
    waterFx: [],
    popFx: [],
    lastDaySummary: '',
  };

  function say(text) {
    state.message = text;
    state.messageAge = 0;
  }

  function season() {
    const index = Math.floor((state.day - 1) / SEASON_DAYS) % SEASONS.length;
    return SEASONS[index];
  }

  function dayOfSeason() {
    return ((state.day - 1) % SEASON_DAYS) + 1;
  }

  function rollWeather() {
    return pickWeighted(random, WEATHER_TABLE);
  }

  function plotAt(x, y) {
    for (const plot of plots) {
      const rect = plotRect(plot.bed, plot.col, plot.row);
      if (x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height) return plot;
    }
    return null;
  }

  function plotNearGardener() {
    const gx = state.gardener.x + GARDENER.width / 2;
    const gy = state.gardener.y + GARDENER.height;
    return plotAt(gx, gy) ?? plotAt(gx, gy - 24);
  }

  function useToolOn(plot) {
    if (!plot) return;
    if (state.tool === TOOL_HOE) {
      if (plot.crop) {
        say('That plot is planted. Harvest it first.');
        return;
      }
      if (plot.tilled) {
        say('Already tilled and ready for seed.');
        return;
      }
      plot.tilled = true;
      say('Tilled. Pick a seed packet and plant.');
      return;
    }
    if (state.tool === TOOL_SEED) {
      const crop = cropById(state.seedChoice);
      if (!plot.tilled) {
        say('Hoe the plot first, then sow.');
        return;
      }
      if (plot.crop) {
        say('Something is already growing there.');
        return;
      }
      if (state.seeds[crop.id] <= 0) {
        say(`No ${crop.name} seeds left. Buy more with the + buttons.`);
        return;
      }
      state.seeds[crop.id] -= 1;
      plot.crop = crop.id;
      plot.growth = 0;
      plot.harvestedOnce = false;
      say(`${crop.name} sown. Water it, then sleep to grow.`);
      return;
    }
    if (state.tool === TOOL_CAN) {
      plot.moisture = Math.min(MOISTURE.max, plot.moisture + MOISTURE.waterAmount);
      plot.wateredToday = true;
      state.waterFx.push({ x: plotRect(plot.bed, plot.col, plot.row).x + LAYOUT.plotW / 2, y: plotRect(plot.bed, plot.col, plot.row).y + 10, age: 0 });
      say(plot.crop ? 'Watered. Moisture carries into tomorrow.' : 'Watered the bare soil.');
      return;
    }
    if (state.tool === TOOL_BASKET) {
      harvestPlot(plot);
    }
  }

  function harvestPlot(plot) {
    if (!plot.crop) {
      say('Nothing to harvest there yet.');
      return;
    }
    if (stageOf(plot) < 3) {
      say(`${cropById(plot.crop).name} is still growing.`);
      return;
    }
    const crop = cropById(plot.crop);
    state.harvest[crop.id] += 1;
    const rect = plotRect(plot.bed, plot.col, plot.row);
    state.popFx.push({ x: rect.x + rect.width / 2, y: rect.y + 8, age: 0, text: '+1' });
    if (crop.regrow > 0) {
      plot.growth = 0;
      plot.harvestedOnce = true;
      say(`${crop.name} picked. The vine will fruit again in ${crop.regrow} watered days.`);
    } else {
      plot.crop = null;
      plot.growth = 0;
      plot.harvestedOnce = false;
      say(`${crop.name} harvested into the crate. Click the crate to sell.`);
    }
  }

  function buySeed(cropId) {
    const crop = cropById(cropId);
    if (state.coins < crop.seedPrice) {
      say(`A ${crop.name} packet costs ${crop.seedPrice} coins. Sell a harvest first.`);
      return;
    }
    state.coins -= crop.seedPrice;
    state.seeds[cropId] += 1;
    say(`Bought one ${crop.name} seed packet.`);
  }

  function sellHarvest(cropId) {
    const crop = cropById(cropId);
    const count = state.harvest[cropId];
    if (count <= 0) {
      say(`The ${crop.name} crate is empty.`);
      return;
    }
    let price = crop.sellPrice;
    if (crop.id === 'pumpkin' && season().id === 'autumn') price = Math.round(price * 1.5);
    const total = price * count;
    state.harvest[cropId] = 0;
    state.coins += total;
    state.earned += total;
    say(`Sold ${count} ${crop.name} for ${total} coins.`);
  }

  /** End the day: crops grow on moist soil, moisture drains with the weather,
   *  the calendar turns, and a fresh forecast is rolled. Returns EVENT flags. */
  function endDay() {
    const seasonNow = season();
    let grew = 0;
    let stalled = 0;
    for (const plot of plots) {
      if (plot.crop && stageOf(plot) < 3) {
        if (plot.moisture > MOISTURE.growMin) {
          let step = seasonNow.growth;
          if (seasonNow.favours.includes(plot.crop) && state.day % 2 === 0) step += 1;
          plot.growth += step;
          grew += 1;
        } else {
          stalled += 1;
        }
      }
      plot.wateredToday = false;
    }
    const drain = WEATHER[state.weather].drain;
    for (const plot of plots) {
      plot.moisture = Math.max(0, Math.min(MOISTURE.max, plot.moisture - drain));
    }
    state.day += 1;
    let events = EVENT_DAY;
    if (state.day > SEASON_DAYS * SEASONS.length) {
      state.day = 1;
      state.year += 1;
      events |= EVENT_YEAR;
    }
    state.weather = state.forecast[0];
    state.forecast = [state.forecast[1], state.forecast[2], rollWeather()];
    const parts = [`${season().label}, day ${dayOfSeason()}.`];
    if (grew > 0) parts.push(`${grew} crop${grew === 1 ? '' : 's'} grew.`);
    if (stalled > 0) parts.push(`${stalled} thirsty.`);
    if (state.weather === 'rain') parts.push('Rain watered every bed.');
    state.lastDaySummary = parts.join(' ');
    say(state.lastDaySummary);
    return events;
  }

  /** One fixed step: walk the gardener, age the little effects. Rules that need a
   *  click or a key press are called directly by the loop, not from here. */
  function step(dt, moveX, moveY) {
    const gardener = state.gardener;
    gardener.x += moveX * GARDENER.speed * dt;
    gardener.y += moveY * GARDENER.speed * dt;
    gardener.x = Math.max(24, Math.min(FIELD.width - 380, gardener.x));
    gardener.y = Math.max(96, Math.min(FIELD.height - 120, gardener.y));
    if (moveX !== 0) gardener.facing = moveX > 0 ? 1 : -1;
    if (moveX !== 0 || moveY !== 0) gardener.walkPhase += dt * 10;
    state.messageAge += dt;
    for (const fx of state.waterFx) fx.age += dt;
    for (const fx of state.popFx) fx.age += dt;
    state.waterFx = state.waterFx.filter((fx) => fx.age < 0.7);
    state.popFx = state.popFx.filter((fx) => fx.age < 1.1);
  }

  function reset() {
    for (const plot of plots) {
      plot.tilled = false;
      plot.moisture = MOISTURE.start;
      plot.crop = null;
      plot.growth = 0;
      plot.harvestedOnce = false;
      plot.wateredToday = false;
    }
    for (const crop of CROPS) {
      state.seeds[crop.id] = crop.id === 'radish' ? 6 : crop.id === 'carrot' ? 4 : 2;
      state.harvest[crop.id] = 0;
    }
    state.coins = START_COINS;
    state.earned = 0;
    state.day = 1;
    state.year = 1;
    state.weather = 'sunny';
    state.forecast = [rollWeather(), rollWeather(), rollWeather()];
    state.tool = TOOL_HOE;
    state.seedChoice = 'radish';
    state.waterFx = [];
    state.popFx = [];
    say('Welcome to Sunpatch Hollow. Hoe a plot to begin.');
  }

  reset();
  return {
    state,
    reset,
    step,
    season,
    dayOfSeason,
    plotAt,
    plotNearGardener,
    useToolOn,
    harvestPlot,
    buySeed,
    sellHarvest,
    endDay,
    say,
  };
}
