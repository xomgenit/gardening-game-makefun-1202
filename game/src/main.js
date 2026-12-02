// Boot and the one loop: input is read every frame, the garden advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play, paused
// and the year-complete summary.
//
// ?seed=N fixes the weather. ?shot=cover|plant|harvest|rain (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, CROPS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createGarden, TOOL_SEED } from './garden.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_SLEEP, ACTION_USE, createInput } from './input.js';
import { createRenderer, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_YEAR, toolSlotAt, uiRegions } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const garden = createGarden(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best year then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, garden);
  let painted = 0;
  function paint() {
    renderer.draw(garden, scene.screen, scene.best, null);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, renderer.toLogical);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each day.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    garden.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Gardening. Hoe a plot to begin.');
  }

  function finishYear() {
    screen = SCREEN_YEAR;
    if (garden.state.earned > best) {
      best = garden.state.earned;
      saveBest(best);
    }
    announce(`Year complete. Earned ${garden.state.earned} coins. Best ${best}.`);
  }

  function pickTool(index) {
    const slot = toolSlotAt(index);
    if (!slot) return;
    garden.state.tool = slot.tool;
    if (slot.tool === TOOL_SEED) garden.state.seedChoice = slot.cropId;
  }

  function handleClicks() {
    const regions = uiRegions();
    for (const click of input.takeClicks()) {
      let handled = false;
      for (const region of regions) {
        if (click.x < region.x || click.x >= region.x + region.width || click.y < region.y || click.y >= region.y + region.height) continue;
        if (region.id === 'tool') pickTool(region.index);
        else if (region.id === 'buy') garden.buySeed(region.cropId);
        else if (region.id === 'sell') garden.sellHarvest(region.cropId);
        else if (region.id === 'sleep') endDay();
        handled = true;
        break;
      }
      if (!handled) {
        const plot = garden.plotAt(click.x, click.y);
        if (plot) garden.useToolOn(plot);
      }
    }
  }

  function endDay() {
    const events = garden.endDay();
    announce(garden.state.lastDaySummary);
    if (events & 2) finishYear();
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_YEAR)) {
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Gardening.');
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const pick = input.takeToolPick();
    if (pick >= 0) pickTool(pick);
    if (actions & ACTION_USE) {
      const plot = garden.plotNearGardener();
      if (plot) garden.useToolOn(plot);
      else garden.say('Walk up to a plot, then press E.');
    }
    if (actions & ACTION_SLEEP) endDay();
    handleClicks();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      const move = input.move();
      while (accumulator >= STEP) {
        garden.step(STEP, move.x, move.y);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const hover = screen === SCREEN_PLAY && input.pointer.inside
      ? garden.plotAt(input.pointer.x, input.pointer.y)
      : null;
    renderer.draw(garden, screen, best, hover);
  }

  // Leaving the tab pauses a running game rather than letting days pass unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Sunpatch Hollow. Press Space or click to start gardening.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
