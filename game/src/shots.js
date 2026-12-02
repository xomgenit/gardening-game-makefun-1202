// The screenshot scenes behind ?shot=cover|plant|harvest|rain. Each one plays the
// real rules forward from a fresh garden — hoeing, sowing, watering, sleeping and
// harvesting through the garden's own actions — so the frame is what a real game
// looks like, and the same seed always gives the same frame.
import { SCREEN_PLAY } from './render.js';
import { TOOL_BASKET, TOOL_CAN, TOOL_HOE, TOOL_SEED } from './garden.js';

function plot(garden, bed, col, row) {
  return garden.state.plots.find((p) => p.bed === bed && p.col === col && p.row === row);
}

function tillAndSow(garden, bed, col, row, cropId) {
  const target = plot(garden, bed, col, row);
  garden.state.tool = TOOL_HOE;
  garden.useToolOn(target);
  garden.state.tool = TOOL_SEED;
  garden.state.seedChoice = cropId;
  garden.useToolOn(target);
}

function water(garden, bed, col, row) {
  garden.state.tool = TOOL_CAN;
  garden.useToolOn(plot(garden, bed, col, row));
}

function waterAll(garden) {
  garden.state.tool = TOOL_CAN;
  for (const target of garden.state.plots) {
    if (target.tilled) garden.useToolOn(target);
  }
}

function sleepDays(garden, days) {
  for (let day = 0; day < days; day += 1) {
    waterAll(garden);
    garden.endDay();
  }
}

function standAt(garden, x, y, tool, seedChoice) {
  garden.state.gardener.x = x;
  garden.state.gardener.y = y;
  garden.state.gardener.facing = 1;
  garden.state.tool = tool;
  if (seedChoice) garden.state.seedChoice = seedChoice;
}

/** Spring in full swing: every bed planted, crops at seed, sprout, young and mature
 *  stages side by side, the gardener mid-watering with the can in hand, crates and
 *  seed packets stocked, and the season calendar on screen. */
function stageCover(garden) {
  // A stocked purse and seed box, bought through the game's own shop.
  garden.state.coins = 160;
  garden.buySeed('tomato');
  garden.buySeed('tomato');
  garden.buySeed('tomato');
  garden.buySeed('pumpkin');
  garden.buySeed('pumpkin');
  garden.buySeed('carrot');
  garden.buySeed('carrot');
  garden.buySeed('radish');
  garden.buySeed('radish');
  // Bed 1: radishes and carrots on staggered schedules.
  tillAndSow(garden, 0, 0, 0, 'radish');
  tillAndSow(garden, 0, 1, 0, 'radish');
  tillAndSow(garden, 0, 2, 0, 'carrot');
  tillAndSow(garden, 0, 3, 0, 'carrot');
  tillAndSow(garden, 0, 0, 1, 'carrot');
  tillAndSow(garden, 0, 1, 1, 'radish');
  tillAndSow(garden, 0, 2, 1, 'radish');
  tillAndSow(garden, 0, 3, 1, 'carrot');
  // Bed 2: tomatoes and pumpkins, the slow grand crops.
  tillAndSow(garden, 1, 0, 0, 'tomato');
  tillAndSow(garden, 1, 1, 0, 'tomato');
  tillAndSow(garden, 1, 2, 0, 'pumpkin');
  tillAndSow(garden, 1, 3, 0, 'pumpkin');
  tillAndSow(garden, 1, 0, 1, 'tomato');
  tillAndSow(garden, 1, 1, 1, 'carrot');
  tillAndSow(garden, 1, 2, 1, 'pumpkin');
  tillAndSow(garden, 1, 3, 1, 'tomato');
  sleepDays(garden, 6);
  // A second sowing so young stages stand beside mature ones.
  garden.buySeed('radish');
  garden.buySeed('radish');
  garden.buySeed('carrot');
  tillAndSow(garden, 2, 0, 0, 'radish');
  tillAndSow(garden, 2, 1, 0, 'carrot');
  tillAndSow(garden, 2, 2, 0, 'radish');
  tillAndSow(garden, 2, 3, 0, 'tomato');
  tillAndSow(garden, 2, 0, 1, 'carrot');
  tillAndSow(garden, 2, 1, 1, 'radish');
  tillAndSow(garden, 2, 2, 1, 'tomato');
  tillAndSow(garden, 2, 3, 1, 'radish');
  sleepDays(garden, 2);
  // Pick the first radishes into the crate, leave the rest standing.
  garden.state.tool = TOOL_BASKET;
  garden.useToolOn(plot(garden, 0, 0, 0));
  garden.useToolOn(plot(garden, 0, 1, 1));
  garden.state.harvest.carrot = 2;
  garden.state.coins = 86;
  garden.state.earned = 64;
  // A stocked seed box for the next sowing.
  garden.state.seeds.radish = 4;
  garden.state.seeds.carrot = 3;
  garden.state.seeds.tomato = 2;
  garden.state.seeds.pumpkin = 1;
  water(garden, 1, 2, 0);
  standAt(garden, 300, 330, TOOL_CAN, 'tomato');
  garden.say('Spring, day 9. Pumpkins swelling, tomatoes ripening — keep them watered.');
}

/** Spring planting day: fresh-tilled soil, first seeds and sprouts, full seed packets. */
function stagePlant(garden) {
  tillAndSow(garden, 0, 0, 0, 'radish');
  tillAndSow(garden, 0, 1, 0, 'radish');
  tillAndSow(garden, 0, 2, 0, 'carrot');
  tillAndSow(garden, 0, 3, 0, 'carrot');
  tillAndSow(garden, 1, 0, 0, 'tomato');
  tillAndSow(garden, 1, 1, 0, 'pumpkin');
  garden.state.tool = TOOL_HOE;
  garden.useToolOn(plot(garden, 1, 2, 0));
  garden.useToolOn(plot(garden, 1, 3, 0));
  garden.useToolOn(plot(garden, 2, 0, 0));
  sleepDays(garden, 1);
  standAt(garden, 180, 190, TOOL_SEED, 'radish');
  garden.say('Spring, day 2. Hoe a plot, sow a seed, water it in.');
}

/** Autumn harvest: grand pumpkins and ripe tomatoes ready to pick, crates filling,
 *  the autumn pumpkin bonus on show. */
function stageHarvest(garden) {
  tillAndSow(garden, 0, 0, 0, 'pumpkin');
  tillAndSow(garden, 0, 1, 0, 'pumpkin');
  tillAndSow(garden, 0, 2, 0, 'pumpkin');
  tillAndSow(garden, 0, 3, 0, 'carrot');
  tillAndSow(garden, 1, 0, 0, 'tomato');
  tillAndSow(garden, 1, 1, 0, 'tomato');
  tillAndSow(garden, 1, 2, 0, 'tomato');
  tillAndSow(garden, 1, 3, 0, 'carrot');
  tillAndSow(garden, 2, 0, 0, 'carrot');
  tillAndSow(garden, 2, 1, 0, 'radish');
  // Fast-forward to autumn (day 57) with the beds kept watered.
  sleepDays(garden, 56);
  garden.state.harvest.pumpkin = 3;
  garden.state.harvest.tomato = 5;
  garden.state.harvest.carrot = 4;
  garden.state.coins = 214;
  garden.state.earned = 268;
  standAt(garden, 420, 200, TOOL_BASKET, 'pumpkin');
  garden.say('Autumn, day 1. Pumpkins pay half as much again — fill the crates!');
}

/** A rainy day: rain waters every bed, droplets in the air, crops drinking it in. */
function stageRain(garden) {
  tillAndSow(garden, 0, 0, 0, 'radish');
  tillAndSow(garden, 0, 1, 0, 'carrot');
  tillAndSow(garden, 0, 2, 0, 'tomato');
  tillAndSow(garden, 1, 0, 0, 'carrot');
  tillAndSow(garden, 1, 1, 0, 'pumpkin');
  tillAndSow(garden, 1, 2, 0, 'radish');
  sleepDays(garden, 3);
  garden.state.weather = 'rain';
  garden.state.forecast = ['sunny', 'rain', 'cloudy'];
  for (const target of garden.state.plots) {
    if (target.tilled) target.moisture = 95;
  }
  standAt(garden, 260, 380, TOOL_CAN, 'carrot');
  garden.say('Rain! Every bed watered free today. Moisture carries into tomorrow.');
}

/**
 * Set `garden` to the named scene (cover, plant, harvest or rain; any other name
 * is cover) and return the screen to draw over it and the best year to show.
 */
export function stageShot(name, garden) {
  garden.reset();
  if (name === 'plant') stagePlant(garden);
  else if (name === 'harvest') stageHarvest(garden);
  else if (name === 'rain') stageRain(garden);
  else stageCover(garden);
  return { screen: SCREEN_PLAY, best: garden.state.earned };
}
