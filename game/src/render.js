// Drawing only: the garden's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. Everything is drawn with canvas shapes — beds, crops
// at four growth stages, the gardener with the tool in hand, the season calendar,
// the seed packets and the harvest crates — so the game needs no image files.
import { BEDS, CROPS, FIELD, FONT, MOISTURE, PALETTE, SEASON_DAYS, WEATHER, YEAR_GOAL } from './config.js';
import { bedRect, cropById, LAYOUT, plotRect, stageOf, TOOL_BASKET, TOOL_CAN, TOOL_HOE, TOOL_SEED } from './garden.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_YEAR = 'year';

/** Right-hand panel geometry, shared with the loop for click hit-testing. */
export const PANEL_X = 660;
export const PANEL_W = 564;
export const CAL_Y = 84;
export const TOOL_Y = 312;
export const CRATE_Y = 478;
export const SLEEP_Y = 628;

const TOOL_SLOTS = [
  { tool: TOOL_HOE, label: 'Hoe', key: '1' },
  { tool: TOOL_CAN, label: 'Can', key: '2' },
  { tool: TOOL_BASKET, label: 'Basket', key: '3' },
  ...CROPS.map((crop, index) => ({ tool: TOOL_SEED, cropId: crop.id, label: crop.name.split(' ')[1], key: String(4 + index) })),
];

/** Clickable UI regions in logical coordinates: tool slots, buy buttons, crates, sleep. */
export function uiRegions() {
  const regions = [];
  const slotW = 74;
  const slotGap = 6;
  TOOL_SLOTS.forEach((slot, index) => {
    regions.push({
      id: 'tool',
      index,
      x: PANEL_X + 12 + index * (slotW + slotGap),
      y: TOOL_Y + 34,
      width: slotW,
      height: 72,
    });
  });
  CROPS.forEach((crop, index) => {
    regions.push({
      id: 'buy',
      cropId: crop.id,
      x: PANEL_X + 12 + index * 138,
      y: TOOL_Y + 110,
      width: 130,
      height: 28,
    });
    regions.push({
      id: 'sell',
      cropId: crop.id,
      x: PANEL_X + 12 + index * 138,
      y: CRATE_Y + 34,
      width: 130,
      height: 92,
    });
  });
  regions.push({ id: 'sleep', x: PANEL_X + 12, y: SLEEP_Y, width: 260, height: 44 });
  return regions;
}

export function toolSlotAt(index) {
  return TOOL_SLOTS[index] ?? null;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  /** Convert a client (window) point to logical playfield coordinates. */
  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    const px = (clientX - rect.left) * ratio;
    const py = (clientY - rect.top) * ratio;
    return { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align = 'left', weight = '') {
    const key = `${weight}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function roundRect(x, y, width, height, radius) {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + width, y, x + width, y + height, radius);
    context.arcTo(x + width, y + height, x, y + height, radius);
    context.arcTo(x, y + height, x, y, radius);
    context.arcTo(x, y, x + width, y, radius);
    context.closePath();
  }

  function panel(x, y, width, height) {
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, width, height, 12);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.stroke();
  }

  function drawWeatherIcon(kind, cx, cy, size) {
    if (kind === 'sunny') {
      context.strokeStyle = PALETTE.coin;
      context.lineWidth = 3;
      for (let ray = 0; ray < 8; ray += 1) {
        const angle = (ray / 8) * Math.PI * 2;
        context.beginPath();
        context.moveTo(cx + Math.cos(angle) * size * 0.62, cy + Math.sin(angle) * size * 0.62);
        context.lineTo(cx + Math.cos(angle) * size * 0.95, cy + Math.sin(angle) * size * 0.95);
        context.stroke();
      }
      context.fillStyle = PALETTE.coin;
      context.beginPath();
      context.arc(cx, cy, size * 0.5, 0, Math.PI * 2);
      context.fill();
    } else if (kind === 'cloudy') {
      context.fillStyle = '#b9c4c9';
      context.beginPath();
      context.arc(cx - size * 0.3, cy + size * 0.12, size * 0.42, 0, Math.PI * 2);
      context.arc(cx + size * 0.18, cy - size * 0.12, size * 0.52, 0, Math.PI * 2);
      context.arc(cx + size * 0.5, cy + size * 0.14, size * 0.36, 0, Math.PI * 2);
      context.fill();
    } else {
      context.fillStyle = '#9db8c4';
      context.beginPath();
      context.arc(cx - size * 0.28, cy - size * 0.1, size * 0.4, 0, Math.PI * 2);
      context.arc(cx + size * 0.2, cy - size * 0.28, size * 0.48, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = PALETTE.water;
      context.lineWidth = 3;
      for (const dx of [-0.4, 0, 0.4]) {
        context.beginPath();
        context.moveTo(cx + dx * size, cy + size * 0.3);
        context.lineTo(cx + dx * size - 3, cy + size * 0.75);
        context.stroke();
      }
    }
  }

  function drawBackground(state) {
    context.fillStyle = PALETTE.grass;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.grassDark;
    for (let stripe = 0; stripe < 8; stripe += 2) {
      context.fillRect(0, 64 + stripe * 82, FIELD.width, 82);
    }
    context.fillStyle = PALETTE.path;
    context.fillRect(0, FIELD.height - 56, FIELD.width, 56);
    // A few grass tufts and flowers so the lawn is not a flat sheet.
    context.strokeStyle = PALETTE.grassDark;
    context.lineWidth = 2;
    const tufts = [[30, 100], [640, 120], [40, 660], [1240, 660], [640, 640], [1246, 100]];
    for (const [tx, ty] of tufts) {
      for (const lean of [-6, 0, 6]) {
        context.beginPath();
        context.moveTo(tx, ty);
        context.lineTo(tx + lean, ty - 12);
        context.stroke();
      }
    }
    if (state.weather === 'rain') {
      context.strokeStyle = 'rgba(74,144,217,0.5)';
      context.lineWidth = 2;
      for (let drop = 0; drop < 40; drop += 1) {
        const dx = ((drop * 173) % 1240) + 20;
        const dy = ((drop * 97) % 620) + 70;
        context.beginPath();
        context.moveTo(dx, dy);
        context.lineTo(dx - 4, dy + 14);
        context.stroke();
      }
    }
  }

  function drawLeaf(cx, cy, size, angle, color) {
    context.save();
    context.translate(cx, cy);
    context.rotate(angle);
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(size * 0.5, 0, size * 0.55, size * 0.26, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawCrop(plot, rect) {
    const crop = cropById(plot.crop);
    const stage = stageOf(plot);
    const baseY = rect.y + rect.height - 12;
    const thirsty = plot.moisture <= MOISTURE.growMin && stage < 3;
    const leafColor = thirsty ? '#9aa87c' : crop.leaf;
    const droop = thirsty ? 7 : 0;

    // Three plants to a plot, so a bed reads as a planted row even when shrunk.
    for (const offsetX of [-38, 0, 38]) {
      const cx = rect.x + rect.width / 2 + offsetX;
      if (stage === 0) {
        context.fillStyle = '#e8dcc3';
        context.beginPath();
        context.arc(cx, baseY - 4, 5, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = leafColor;
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(cx, baseY - 4);
        context.lineTo(cx, baseY - 15);
        context.stroke();
        drawLeaf(cx - 1, baseY - 13, 9, -0.8, leafColor);
        continue;
      }

      const height = stage === 1 ? 22 : stage === 2 ? 34 : 44;
      context.strokeStyle = leafColor;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(cx, baseY);
      context.quadraticCurveTo(cx + 2, baseY - height / 2, cx, baseY - height + droop);
      context.stroke();

      const leafCount = stage === 1 ? 2 : stage === 2 ? 4 : 5;
      for (let leaf = 0; leaf < leafCount; leaf += 1) {
        const angle = -0.95 + leaf * (1.9 / Math.max(1, leafCount - 1)) + droop * 0.04;
        const ly = baseY - height + 7 + (leaf % 2) * 7;
        drawLeaf(cx, ly, stage === 1 ? 14 : 20, angle, leafColor);
      }

      if (stage === 3) {
        context.fillStyle = crop.fruit;
        if (crop.id === 'radish') {
          context.beginPath();
          context.arc(cx, baseY - 7, 9, 0, Math.PI * 2);
          context.fill();
          context.beginPath();
          context.moveTo(cx - 3, baseY);
          context.lineTo(cx, baseY + 7);
          context.lineTo(cx + 3, baseY);
          context.fill();
        } else if (crop.id === 'carrot') {
          context.beginPath();
          context.moveTo(cx - 7, baseY - 11);
          context.lineTo(cx + 7, baseY - 11);
          context.lineTo(cx, baseY + 5);
          context.closePath();
          context.fill();
        } else if (crop.id === 'tomato') {
          for (const [dx, dy] of [[-9, -26], [7, -33]]) {
            context.beginPath();
            context.arc(cx + dx, baseY + dy, 8, 0, Math.PI * 2);
            context.fill();
            context.fillStyle = 'rgba(255,255,255,0.35)';
            context.beginPath();
            context.arc(cx + dx - 3, baseY + dy - 3, 2.5, 0, Math.PI * 2);
            context.fill();
            context.fillStyle = crop.fruit;
          }
        } else if (crop.id === 'pumpkin') {
          context.beginPath();
          context.ellipse(cx, baseY - 13, 17, 12, 0, 0, Math.PI * 2);
          context.fill();
          context.strokeStyle = 'rgba(125,80,20,0.55)';
          context.lineWidth = 2;
          context.beginPath();
          context.ellipse(cx, baseY - 13, 8, 11, 0, 0, Math.PI * 2);
          context.stroke();
          context.fillStyle = '#6a994e';
          context.fillRect(cx - 2, baseY - 29, 5, 6);
        }
      }
    }

    if (stage === 3) {
      // A soft sparkle says "ready to pick" at a glance.
      context.fillStyle = 'rgba(255,240,180,0.95)';
      context.beginPath();
      context.arc(rect.x + rect.width - 14, rect.y + 12, 3.5, 0, Math.PI * 2);
      context.fill();
    }

    if (thirsty) {
      context.fillStyle = PALETTE.warn;
      context.beginPath();
      context.arc(rect.x + rect.width - 12, rect.y + 12, 8, 0, Math.PI * 2);
      context.fill();
      text('!', rect.x + rect.width - 12, rect.y + 16, 12, '#fff', 'center', 'bold');
    }
  }

  function drawBeds(state, hoverPlot) {
    for (let bed = 0; bed < BEDS.count; bed += 1) {
      const frame = bedRect(bed);
      context.fillStyle = PALETTE.bedWood;
      roundRect(frame.x, frame.y, frame.width, frame.height, 10);
      context.fill();
      context.fillStyle = PALETTE.bedWoodDark;
      context.fillRect(frame.x, frame.y + frame.height - 8, frame.width, 8);
    }
    for (const plot of state.plots) {
      const rect = plotRect(plot.bed, plot.col, plot.row);
      if (!plot.tilled) {
        context.fillStyle = PALETTE.grassDark;
        roundRect(rect.x, rect.y, rect.width, rect.height, 6);
        context.fill();
        context.strokeStyle = 'rgba(61,44,30,0.25)';
        context.lineWidth = 2;
        context.stroke();
      } else {
        const wet = plot.moisture / MOISTURE.max;
        context.fillStyle = wet > 0.45 ? PALETTE.soilWet : PALETTE.soilDry;
        roundRect(rect.x, rect.y, rect.width, rect.height, 6);
        context.fill();
        context.strokeStyle = 'rgba(61,44,30,0.35)';
        context.lineWidth = 2;
        context.stroke();
        context.strokeStyle = 'rgba(61,44,30,0.18)';
        for (const fy of [0.3, 0.55, 0.8]) {
          context.beginPath();
          context.moveTo(rect.x + 8, rect.y + rect.height * fy);
          context.lineTo(rect.x + rect.width - 8, rect.y + rect.height * fy);
          context.stroke();
        }
        if (plot.moisture > MOISTURE.growMin) {
          context.fillStyle = PALETTE.water;
          context.beginPath();
          context.arc(rect.x + 12, rect.y + 12, 4, 0, Math.PI * 2);
          context.fill();
        }
      }
      if (plot.crop) drawCrop(plot, rect);
      if (hoverPlot === plot) {
        context.strokeStyle = '#fff';
        context.lineWidth = 3;
        roundRect(rect.x + 1, rect.y + 1, rect.width - 2, rect.height - 2, 6);
        context.stroke();
      }
    }
    for (const fx of state.waterFx) {
      context.strokeStyle = PALETTE.water;
      context.lineWidth = 2;
      for (const dx of [-14, 0, 14]) {
        context.beginPath();
        context.moveTo(fx.x + dx, fx.y - 16 + fx.age * 30);
        context.lineTo(fx.x + dx - 2, fx.y - 6 + fx.age * 30);
        context.stroke();
      }
    }
    for (const fx of state.popFx) {
      text(fx.text, fx.x, fx.y - fx.age * 26, 18, PALETTE.good, 'center', 'bold');
    }
    // Bed name plates last, so they sit readable on top of the frame's corner.
    for (let bed = 0; bed < BEDS.count; bed += 1) {
      const frame = bedRect(bed);
      context.fillStyle = PALETTE.panel;
      roundRect(frame.x + 6, frame.y + 3, 52, 18, 5);
      context.fill();
      context.strokeStyle = PALETTE.panelEdge;
      context.lineWidth = 1;
      context.stroke();
      text(`Bed ${bed + 1}`, frame.x + 32, frame.y + 17, 13, PALETTE.ink, 'center', 'bold');
    }
  }

  function drawToolIcon(tool, cropId, cx, cy, size) {
    if (tool === TOOL_HOE) {
      context.strokeStyle = '#8a5a3b';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(cx - size * 0.4, cy + size * 0.5);
      context.lineTo(cx + size * 0.35, cy - size * 0.35);
      context.stroke();
      context.fillStyle = '#9aa5ad';
      context.beginPath();
      context.moveTo(cx + size * 0.1, cy - size * 0.55);
      context.lineTo(cx + size * 0.55, cy - size * 0.3);
      context.lineTo(cx + size * 0.35, cy - size * 0.05);
      context.lineTo(cx, cy - size * 0.2);
      context.closePath();
      context.fill();
    } else if (tool === TOOL_CAN) {
      context.fillStyle = PALETTE.water;
      roundRect(cx - size * 0.32, cy - size * 0.3, size * 0.6, size * 0.62, 4);
      context.fill();
      context.beginPath();
      context.moveTo(cx + size * 0.28, cy - size * 0.15);
      context.lineTo(cx + size * 0.6, cy - size * 0.45);
      context.lineTo(cx + size * 0.68, cy - size * 0.32);
      context.lineTo(cx + size * 0.32, cy + size * 0.05);
      context.closePath();
      context.fill();
      context.strokeStyle = PALETTE.water;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(cx - size * 0.05, cy - size * 0.32, size * 0.22, Math.PI, 0);
      context.stroke();
    } else if (tool === TOOL_BASKET) {
      context.fillStyle = '#c98f4e';
      context.beginPath();
      context.moveTo(cx - size * 0.5, cy - size * 0.1);
      context.lineTo(cx + size * 0.5, cy - size * 0.1);
      context.lineTo(cx + size * 0.38, cy + size * 0.45);
      context.lineTo(cx - size * 0.38, cy + size * 0.45);
      context.closePath();
      context.fill();
      context.strokeStyle = '#a97c50';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(cx, cy - size * 0.08, size * 0.34, Math.PI, 0);
      context.stroke();
    } else {
      const crop = cropById(cropId);
      context.fillStyle = '#f3e5c3';
      roundRect(cx - size * 0.34, cy - size * 0.48, size * 0.68, size * 0.96, 3);
      context.fill();
      context.strokeStyle = PALETTE.panelEdge;
      context.lineWidth = 2;
      context.stroke();
      context.fillStyle = crop.fruit;
      context.beginPath();
      context.arc(cx, cy - size * 0.12, size * 0.2, 0, Math.PI * 2);
      context.fill();
      drawLeaf(cx - 2, cy - size * 0.28, size * 0.3, -0.7, crop.leaf);
    }
  }

  function drawGardener(state) {
    const gardener = state.gardener;
    const cx = gardener.x + 17;
    const feetY = gardener.y + 46;
    const bob = Math.abs(Math.sin(gardener.walkPhase)) * 2;
    context.fillStyle = 'rgba(61,44,30,0.25)';
    context.beginPath();
    context.ellipse(cx, feetY + 3, 18, 5, 0, 0, Math.PI * 2);
    context.fill();
    // Boots and overalls.
    context.fillStyle = '#5b4a68';
    context.fillRect(cx - 11, feetY - 20 - bob, 9, 20);
    context.fillRect(cx + 2, feetY - 20 - bob, 9, 20);
    context.fillStyle = '#3d2c1e';
    context.fillRect(cx - 13, feetY - 4, 13, 5);
    context.fillRect(cx + 1, feetY - 4, 13, 5);
    // Shirt, head, straw hat.
    context.fillStyle = '#e9b44c';
    roundRect(cx - 13, feetY - 40 - bob, 26, 22, 6);
    context.fill();
    context.fillStyle = '#f2c9a0';
    context.beginPath();
    context.arc(cx, feetY - 48 - bob, 10, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#e8c872';
    context.beginPath();
    context.ellipse(cx, feetY - 54 - bob, 17, 5, 0, 0, Math.PI * 2);
    context.fill();
    context.fillRect(cx - 9, feetY - 62 - bob, 18, 8);
    // The tool in hand, on the facing side — the watering can reads at a glance.
    const handX = cx + gardener.facing * 20;
    const handY = feetY - 30 - bob;
    drawToolIcon(state.tool, state.seedChoice, handX, handY, 32);
  }

  function drawTopBar(state, garden) {
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, 0, FIELD.width, 64);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, 62, FIELD.width, 2);
    text('Sunpatch Hollow', 24, 42, 28, PALETTE.ink, 'left', 'bold');
    context.fillStyle = PALETTE.coin;
    context.beginPath();
    context.arc(330, 32, 11, 0, Math.PI * 2);
    context.fill();
    text(`${state.coins}`, 348, 41, 24, PALETTE.ink, 'left', 'bold');
    text(`Year ${state.year} · earned ${state.earned} / ${YEAR_GOAL}`, 470, 41, 18, PALETTE.muted, 'left');
    const season = garden.season();
    text(`${season.label} — Day ${garden.dayOfSeason()} of ${SEASON_DAYS}`, 790, 41, 20, PALETTE.ink, 'left', 'bold');
    drawWeatherIcon(state.weather, 1046, 32, 22);
    text(WEATHER[state.weather].label, 1078, 41, 18, PALETTE.ink, 'left');
    text('Next:', 1152, 41, 16, PALETTE.muted, 'left');
    state.forecast.forEach((kind, index) => {
      drawWeatherIcon(kind, 1200 + index * 30, 32, 12);
    });
  }

  function drawCalendar(state, garden) {
    panel(PANEL_X, CAL_Y, PANEL_W, 218);
    const season = garden.season();
    text(`${season.label} Calendar`, PANEL_X + 16, CAL_Y + 34, 22, PALETTE.ink, 'left', 'bold');
    const favours = season.favours.map((id) => cropById(id).name).join(' + ');
    text(season.favours.length ? `Thrives now: ${favours}` : 'Slow season — rest the beds', PANEL_X + 16, CAL_Y + 58, 15, PALETTE.muted, 'left');
    const cellW = 72;
    const cellH = 34;
    const startX = PANEL_X + 16;
    const startY = CAL_Y + 72;
    const today = garden.dayOfSeason();
    const seasonColors = { spring: '#b7d99a', summer: '#f6d186', autumn: '#e8a87c', winter: '#bcd4e6' };
    for (let day = 1; day <= SEASON_DAYS; day += 1) {
      const col = (day - 1) % 7;
      const row = Math.floor((day - 1) / 7);
      const x = startX + col * (cellW + 4);
      const y = startY + row * (cellH + 4);
      context.fillStyle = day < today ? '#e6dcc4' : seasonColors[season.id];
      roundRect(x, y, cellW, cellH, 5);
      context.fill();
      text(`${day}`, x + 8, y + 22, 15, PALETTE.ink, 'left', day === today ? 'bold' : '');
      if (day === today) {
        context.strokeStyle = PALETTE.accent;
        context.lineWidth = 3;
        roundRect(x + 1, y + 1, cellW - 2, cellH - 2, 5);
        context.stroke();
        text('today', x + cellW - 6, y + 22, 12, PALETTE.accent, 'right', 'bold');
      }
    }
  }

  function drawToolBelt(state) {
    panel(PANEL_X, TOOL_Y, PANEL_W, 160);
    text('Tools & Seeds — click or press 1–7', PANEL_X + 16, TOOL_Y + 26, 18, PALETTE.ink, 'left', 'bold');
    const regions = uiRegions();
    TOOL_SLOTS.forEach((slot, index) => {
      const region = regions[index];
      const selected = state.tool === slot.tool && (slot.tool !== TOOL_SEED || state.seedChoice === slot.cropId);
      context.fillStyle = selected ? '#f6d186' : '#efe6cf';
      roundRect(region.x, region.y, region.width, region.height, 8);
      context.fill();
      context.strokeStyle = selected ? PALETTE.accent : PALETTE.panelEdge;
      context.lineWidth = selected ? 3 : 2;
      context.stroke();
      drawToolIcon(slot.tool, slot.cropId, region.x + region.width / 2, region.y + 28, 30);
      text(slot.label, region.x + region.width / 2, region.y + 58, 13, PALETTE.ink, 'center', 'bold');
      text(slot.key, region.x + 6, region.y + 15, 12, PALETTE.muted, 'left');
      if (slot.tool === TOOL_SEED) {
        text(`×${state.seeds[slot.cropId]}`, region.x + region.width - 6, region.y + 15, 13, PALETTE.ink, 'right', 'bold');
      }
    });
    CROPS.forEach((crop, index) => {
      const region = regions.find((r) => r.id === 'buy' && r.cropId === crop.id);
      context.fillStyle = state.coins >= crop.seedPrice ? '#e9f2dd' : '#eee3d0';
      roundRect(region.x, region.y, region.width, region.height, 7);
      context.fill();
      context.strokeStyle = PALETTE.panelEdge;
      context.lineWidth = 2;
      context.stroke();
      text(`+ Seed ${crop.seedPrice}c`, region.x + region.width / 2, region.y + 19, 14, PALETTE.ink, 'center', 'bold');
    });
    const chosen = cropById(state.seedChoice);
    text(`${chosen.name}: ${chosen.note}`, PANEL_X + 16, TOOL_Y + 154, 14, PALETTE.muted, 'left');
  }

  function drawCrates(state, garden) {
    panel(PANEL_X, CRATE_Y, PANEL_W, 140);
    text('Harvest Crates — click a crate to sell', PANEL_X + 16, CRATE_Y + 26, 18, PALETTE.ink, 'left', 'bold');
    const regions = uiRegions();
    const season = garden.season();
    CROPS.forEach((crop) => {
      const region = regions.find((r) => r.id === 'sell' && r.cropId === crop.id);
      context.fillStyle = '#d9b382';
      roundRect(region.x, region.y, region.width, region.height, 8);
      context.fill();
      context.strokeStyle = PALETTE.bedWoodDark;
      context.lineWidth = 2;
      context.stroke();
      context.strokeStyle = 'rgba(127,85,57,0.5)';
      for (const fy of [0.35, 0.65]) {
        context.beginPath();
        context.moveTo(region.x + 6, region.y + region.height * fy);
        context.lineTo(region.x + region.width - 6, region.y + region.height * fy);
        context.stroke();
      }
      context.fillStyle = crop.fruit;
      context.beginPath();
      context.arc(region.x + region.width / 2, region.y + 28, 13, 0, Math.PI * 2);
      context.fill();
      drawLeaf(region.x + region.width / 2 - 2, region.y + 14, 14, -0.7, crop.leaf);
      let price = crop.sellPrice;
      if (crop.id === 'pumpkin' && season.id === 'autumn') price = Math.round(price * 1.5);
      text(crop.name, region.x + region.width / 2, region.y + 58, 13, PALETTE.ink, 'center', 'bold');
      text(`×${state.harvest[crop.id]} · ${price}c each`, region.x + region.width / 2, region.y + 78, 14, PALETTE.ink, 'center');
    });
  }

  function drawBottom(state) {
    const sleep = uiRegions().find((r) => r.id === 'sleep');
    context.fillStyle = '#5b4a68';
    roundRect(sleep.x, sleep.y, sleep.width, sleep.height, 10);
    context.fill();
    text('Sleep — end the day (N)', sleep.x + sleep.width / 2, sleep.y + 28, 17, '#fff', 'center', 'bold');
    text(state.message, 24, FIELD.height - 20, 17, PALETTE.ink, 'left', 'bold');
    text('WASD walk · E use tool · click a plot · 1–7 tools · N sleep', FIELD.width - 24, FIELD.height - 20, 14, PALETTE.muted, 'right');
  }

  function drawOverlayPanel(title, lines, prompt) {
    context.fillStyle = 'rgba(61,44,30,0.45)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const width = 640;
    const height = 120 + lines.length * 30 + 70;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    panel(x, y, width, height);
    text(title, FIELD.width / 2, y + 62, 40, PALETTE.ink, 'center', 'bold');
    lines.forEach((line, index) => {
      text(line, FIELD.width / 2, y + 110 + index * 30, 19, PALETTE.muted, 'center');
    });
    text(prompt, FIELD.width / 2, y + height - 32, 20, PALETTE.accent, 'center', 'bold');
  }

  /** Paint one frame: the garden, then the HUD or a panel for the current screen. */
  function draw(garden, screen, best, hoverPlot) {
    const state = garden.state;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawBackground(state);
    drawBeds(state, hoverPlot);
    drawGardener(state);
    drawTopBar(state, garden);
    drawCalendar(state, garden);
    drawToolBelt(state);
    drawCrates(state, garden);
    drawBottom(state);
    if (screen === SCREEN_TITLE) {
      drawOverlayPanel('Sunpatch Hollow', [
        'Hoe, sow, water and harvest through four seasons.',
        'Radishes pay fast, pumpkins pay grand — mind the calendar.',
        `Best year so far: ${best} coins earned.`,
      ], 'Press Space or click to start gardening');
    } else if (screen === SCREEN_PAUSED) {
      drawOverlayPanel('Paused', ['The garden waits for you.'], 'Press P to keep gardening');
    } else if (screen === SCREEN_YEAR) {
      drawOverlayPanel(`Year ${state.year - 1} complete`, [
        `You earned ${state.earned} coins (goal ${YEAR_GOAL}).`,
        state.earned >= YEAR_GOAL ? 'The hollow thrives. A fine year!' : 'A quiet year. The soil remembers your care.',
      ], 'Press Space for a new year');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toLogical };
}
