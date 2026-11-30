// Drawing only: the island, its creatures and the HUD, pixels out. The
// 1280x720 view scrolls over the island with a camera that follows the
// survivor; the margin is sea. Day and night are a tint over the world with
// warm light cut out around the campfire and the torch.

import { FONT, PALETTE, VIEW, WORLD } from './config.js';
import { darkness, isNight } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 32, bottom: 76 };

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, camX: 0, camY: 0 };
  // Deterministic grass tufts and pebbles, so the island looks the same every visit.
  let tuftSeed = 1234567;
  const tuftRand = () => {
    tuftSeed = (tuftSeed + 0x6d2b79f5) | 0;
    let t = Math.imul(tuftSeed ^ (tuftSeed >>> 15), 1 | tuftSeed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const tufts = [];
  for (let i = 0; i < 260; i += 1) {
    tufts.push({ x: tuftRand() * WORLD.width, y: tuftRand() * WORLD.height, s: 3 + tuftRand() * 5 });
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  function ellipse(cx, cy, rx, ry) {
    context.beginPath();
    context.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    context.fill();
  }

  function circle(cx, cy, r) {
    context.beginPath();
    context.arc(cx, cy, r, 0, Math.PI * 2);
    context.fill();
  }

  function bar(x, y, w, h, frac, color, label) {
    context.fillStyle = 'rgba(10, 18, 26, 0.72)';
    context.fillRect(x - 2, y - 2, w + 4, h + 4);
    context.fillStyle = '#24313d';
    context.fillRect(x, y, w, h);
    context.fillStyle = color;
    context.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
    text(label, x + 8, y + h / 2 + 1, 15, '#ffffff', 'left', 'middle');
  }

  function drawSea(state) {
    context.fillStyle = PALETTE.seaDeep;
    context.fillRect(-80, -80, WORLD.width + 160, WORLD.height + 160);
    // Slow swell bands across the water.
    context.strokeStyle = 'rgba(255,255,255,0.10)';
    context.lineWidth = 3;
    const t = state.elapsed;
    for (let row = 0; row < 7; row += 1) {
      context.beginPath();
      for (let x = -40; x <= WORLD.width + 40; x += 40) {
        const y = 90 + row * 200 + Math.sin(x / 160 + t * 0.7 + row * 1.7) * 12;
        if (x === -40) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.stroke();
    }
    // The island: wet sand, then dry sand, then grass.
    context.fillStyle = PALETTE.sandWet;
    ellipse(WORLD.width / 2, WORLD.height / 2, 1030, 680);
    context.fillStyle = PALETTE.sand;
    ellipse(WORLD.width / 2, WORLD.height / 2, 1000, 650);
    context.fillStyle = PALETTE.grass;
    ellipse(WORLD.width / 2, WORLD.height / 2, 850, 520);
    context.fillStyle = PALETTE.grassDark;
    for (const tuft of tufts) {
      const dx = (tuft.x - WORLD.width / 2) / 850;
      const dy = (tuft.y - WORLD.height / 2) / 520;
      if (dx * dx + dy * dy > 1) continue;
      context.fillRect(tuft.x, tuft.y, tuft.s, 2);
    }
    // A pale beach ring where the grass meets the sand.
    context.strokeStyle = 'rgba(232, 210, 154, 0.85)';
    context.lineWidth = 10;
    context.beginPath();
    context.ellipse(WORLD.width / 2, WORLD.height / 2, 858, 528, 0, 0, Math.PI * 2);
    context.stroke();
  }

  function drawResource(r, t) {
    if (r.kind === 'tree') {
      const sway = Math.sin(t * 1.1 + r.sway) * 3;
      context.fillStyle = 'rgba(0,0,0,0.18)';
      ellipse(r.x, r.y + 8, 26, 8);
      context.fillStyle = PALETTE.treeTrunk;
      context.fillRect(r.x - 5, r.y - 22, 10, 30);
      if (r.amount > 0) {
        context.fillStyle = PALETTE.treeLeaf;
        circle(r.x + sway - 14, r.y - 34, 17);
        circle(r.x + sway + 14, r.y - 34, 17);
        context.fillStyle = PALETTE.treeLeafLight;
        circle(r.x + sway, r.y - 48, 20);
      } else {
        context.fillStyle = '#8a6b45';
        context.fillRect(r.x - 6, r.y - 16, 12, 10);
        text('stump', r.x, r.y + 26, 11, '#5b4632', 'center');
      }
      return;
    }
    if (r.kind === 'rock') {
      context.fillStyle = 'rgba(0,0,0,0.18)';
      ellipse(r.x, r.y + 6, 22, 7);
      if (r.amount > 0) {
        context.fillStyle = PALETTE.rock;
        context.beginPath();
        context.moveTo(r.x - 20, r.y + 8);
        context.lineTo(r.x - 12, r.y - 14);
        context.lineTo(r.x + 8, r.y - 18);
        context.lineTo(r.x + 20, r.y + 6);
        context.closePath();
        context.fill();
        context.fillStyle = PALETTE.rockDark;
        context.beginPath();
        context.moveTo(r.x + 8, r.y - 18);
        context.lineTo(r.x + 20, r.y + 6);
        context.lineTo(r.x - 2, r.y + 8);
        context.closePath();
        context.fill();
      } else {
        context.fillStyle = PALETTE.rockDark;
        ellipse(r.x, r.y, 12, 6);
      }
      return;
    }
    // Berry bush.
    context.fillStyle = 'rgba(0,0,0,0.18)';
    ellipse(r.x, r.y + 6, 24, 7);
    context.fillStyle = PALETTE.bushLeaf;
    circle(r.x - 12, r.y - 8, 14);
    circle(r.x + 12, r.y - 8, 14);
    circle(r.x, r.y - 16, 16);
    if (r.amount > 0) {
      context.fillStyle = PALETTE.berry;
      circle(r.x - 10, r.y - 12, 4);
      circle(r.x + 8, r.y - 18, 4);
      circle(r.x + 2, r.y - 6, 4);
      circle(r.x + 14, r.y - 8, 3.5);
    }
  }

  function drawStructure(s, t) {
    if (s.kind === 'shelter') {
      context.fillStyle = 'rgba(0,0,0,0.22)';
      ellipse(s.x, s.y + 16, 52, 12);
      context.fillStyle = '#7a5a34';
      context.beginPath();
      context.moveTo(s.x - 52, s.y + 14);
      context.lineTo(s.x, s.y - 52);
      context.lineTo(s.x + 52, s.y + 14);
      context.closePath();
      context.fill();
      context.fillStyle = '#5d4326';
      context.beginPath();
      context.moveTo(s.x - 52, s.y + 14);
      context.lineTo(s.x, s.y - 52);
      context.lineTo(s.x + 14, s.y + 14);
      context.closePath();
      context.fill();
      context.fillStyle = '#2b1d12';
      context.beginPath();
      context.moveTo(s.x - 13, s.y + 14);
      context.lineTo(s.x, s.y - 14);
      context.lineTo(s.x + 13, s.y + 14);
      context.closePath();
      context.fill();
      return;
    }
    // Campfire: stone ring, crossed logs, a flickering flame.
    context.fillStyle = 'rgba(0,0,0,0.20)';
    ellipse(s.x, s.y + 10, 30, 9);
    context.fillStyle = PALETTE.rock;
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      circle(s.x + Math.cos(a) * 22, s.y + Math.sin(a) * 9, 5);
    }
    context.strokeStyle = '#5d4326';
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(s.x - 14, s.y - 4); context.lineTo(s.x + 14, s.y + 4);
    context.moveTo(s.x + 14, s.y - 4); context.lineTo(s.x - 14, s.y + 4);
    context.stroke();
    const flick = Math.sin(t * 11) * 3 + Math.sin(t * 23 + 1) * 2;
    context.fillStyle = PALETTE.fireOuter;
    context.beginPath();
    context.moveTo(s.x - 12, s.y);
    context.quadraticCurveTo(s.x - 8, s.y - 26 - flick, s.x, s.y - 34 - flick);
    context.quadraticCurveTo(s.x + 8, s.y - 26 - flick, s.x + 12, s.y);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.fireMid;
    context.beginPath();
    context.moveTo(s.x - 7, s.y);
    context.quadraticCurveTo(s.x - 5, s.y - 18 - flick, s.x, s.y - 24 - flick);
    context.quadraticCurveTo(s.x + 5, s.y - 18 - flick, s.x + 7, s.y);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.fireCore;
    ellipse(s.x, s.y - 4, 4.5, 6 + flick * 0.3);
  }

  function drawWolf(w, t) {
    const bob = Math.sin(t * 9 + w.x * 0.05) * 2;
    context.fillStyle = 'rgba(0,0,0,0.25)';
    ellipse(w.x, w.y + 10, 22, 7);
    context.fillStyle = PALETTE.wolf;
    ellipse(w.x, w.y + bob, 24, 13);
    // Tail, head, ears.
    context.fillStyle = PALETTE.wolfDark;
    context.beginPath();
    context.moveTo(w.x - 22, w.y - 2 + bob);
    context.lineTo(w.x - 36, w.y - 12 + bob);
    context.lineTo(w.x - 32, w.y + 2 + bob);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.wolf;
    circle(w.x + 20, w.y - 6 + bob, 11);
    context.fillStyle = PALETTE.wolfDark;
    context.beginPath();
    context.moveTo(w.x + 14, w.y - 14 + bob); context.lineTo(w.x + 17, w.y - 24 + bob); context.lineTo(w.x + 22, w.y - 14 + bob);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(w.x + 24, w.y - 14 + bob); context.lineTo(w.x + 27, w.y - 24 + bob); context.lineTo(w.x + 30, w.y - 13 + bob);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.wolfEye;
    circle(w.x + 24, w.y - 8 + bob, 2.2);
    circle(w.x + 28, w.y - 6 + bob, 2.2);
    text('WOLF', w.x, w.y - 32, 11, '#ffd9d9', 'center');
  }

  function drawPlayer(p, state, t) {
    const bob = p.moving ? Math.sin(t * 12) * 2 : Math.sin(t * 2) * 1;
    context.fillStyle = 'rgba(0,0,0,0.25)';
    ellipse(p.x, p.y + 14, 18, 6);
    // Legs, body, head, straw hat.
    context.fillStyle = '#3d2f23';
    context.fillRect(p.x - 9, p.y + 2 + bob, 7, 12);
    context.fillRect(p.x + 2, p.y + 2 - bob, 7, 12);
    context.fillStyle = PALETTE.playerShirt;
    context.beginPath();
    context.roundRect(p.x - 13, p.y - 12, 26, 18, 7);
    context.fill();
    context.fillStyle = PALETTE.playerSkin;
    circle(p.x, p.y - 20, 11);
    context.fillStyle = PALETTE.playerHat;
    ellipse(p.x, p.y - 26, 15, 5);
    context.fillRect(p.x - 8, p.y - 34, 16, 9);
    // Facing: a small nose and the direction of the hat brim.
    context.fillStyle = PALETTE.playerSkin;
    circle(p.x + Math.cos(p.face) * 10, p.y - 20 + Math.sin(p.face) * 4, 3);
    if (state.inventory.torch > 0) {
      context.strokeStyle = '#6b4a2f';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(p.x + 13, p.y - 4);
      context.lineTo(p.x + 22, p.y - 16);
      context.stroke();
      context.fillStyle = PALETTE.fireMid;
      circle(p.x + 22, p.y - 20, 6 + Math.sin(t * 13) * 1.5);
      context.fillStyle = PALETTE.fireCore;
      circle(p.x + 22, p.y - 20, 3);
    }
    // Walk target marker.
    if (p.walking) {
      context.strokeStyle = 'rgba(255,210,62,0.9)';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(p.walkX, p.walkY, 8 + Math.sin(t * 6) * 2, 0, Math.PI * 2);
      context.stroke();
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      const a = Math.max(0, p.life / p.maxLife);
      if (p.kind === 0) { context.fillStyle = `rgba(255, ${140 + Math.floor(80 * a)}, 40, ${a})`; circle(p.x, p.y, p.size * a + 0.5); }
      else if (p.kind === 1) { context.fillStyle = `rgba(200, 200, 200, ${a * 0.5})`; circle(p.x, p.y, p.size * (1.6 - a * 0.6)); }
      else if (p.kind === 2) { context.fillStyle = `rgba(255, 230, 120, ${a})`; circle(p.x, p.y, p.size); }
      else { context.fillStyle = `rgba(90, 160, 70, ${a * 0.9})`; circle(p.x, p.y, p.size); }
    }
  }

  function drawNight(state) {
    const dark = darkness(state.timeOfDay);
    if (dark <= 0.01) return;
    context.fillStyle = `rgba(8, 14, 44, ${dark * 0.62})`;
    context.fillRect(view.camX - 40, view.camY - 40, VIEW.width + 80, VIEW.height + 80);
    // Warm light pools: campfire, torch, and a soft glow on the survivor.
    context.globalCompositeOperation = 'lighter';
    const glow = (x, y, r, alpha) => {
      const g = context.createRadialGradient(x, y, 6, x, y, r);
      g.addColorStop(0, `rgba(255, 170, 60, ${alpha})`);
      g.addColorStop(0.55, `rgba(255, 120, 40, ${alpha * 0.45})`);
      g.addColorStop(1, 'rgba(255, 110, 30, 0)');
      context.fillStyle = g;
      context.beginPath();
      context.arc(x, y, r, 0, Math.PI * 2);
      context.fill();
    };
    for (const s of state.structures) {
      if (s.kind === 'campfire') glow(s.x, s.y - 8, 240, 0.5 * dark + 0.12);
    }
    if (state.inventory.torch > 0) glow(state.player.x, state.player.y, 130, 0.28);
    glow(state.player.x, state.player.y, 70, 0.07);
    context.globalCompositeOperation = 'source-over';
    // Stars, only when it is properly dark.
    if (dark > 0.55) {
      context.fillStyle = `rgba(255,255,255,${(dark - 0.55) * 1.4})`;
      for (let i = 0; i < 40; i += 1) {
        const sx = view.camX + ((i * 173 + 41) % VIEW.width);
        const sy = view.camY + ((i * 97 + 13) % 260);
        context.fillRect(sx, sy, 2, 2);
      }
    }
  }

  function drawHud(state, screen) {
    const inv = state.inventory;
    // Top-left: day + time dial.
    context.fillStyle = 'rgba(10, 18, 26, 0.72)';
    context.fillRect(14, 12, 300, 52);
    text(`DAY ${state.day}`, 28, 34, 24, PALETTE.text, 'left', 'middle');
    const cx = 250; const cy = 38;
    context.strokeStyle = '#5b7285';
    context.lineWidth = 3;
    context.beginPath(); context.arc(cx, cy, 15, 0, Math.PI * 2); context.stroke();
    const a = state.timeOfDay * Math.PI * 2 - Math.PI / 2;
    const sun = isNight(state.timeOfDay);
    context.fillStyle = sun ? '#e8ecf5' : PALETTE.gold;
    context.beginPath();
    context.arc(cx + Math.cos(a) * 15, cy + Math.sin(a) * 15, 7, 0, Math.PI * 2);
    context.fill();
    text(sun ? 'NIGHT' : 'DAY', 196, 58, 12, PALETTE.muted, 'left', 'middle');
    // Top-right: health and hunger.
    bar(VIEW.width - 268, 16, 240, 20, state.health / 100, PALETTE.health, `♥ HEALTH ${Math.round(state.health)}`);
    bar(VIEW.width - 268, 42, 240, 20, state.hunger / 100, PALETTE.hunger, `HUNGER ${Math.round(state.hunger)}`);
    // Bottom-left: inventory chips.
    const chips = [
      ['WOOD', inv.wood, '#a9804e'],
      ['STONE', inv.stone, '#9aa1a8'],
      ['BERRIES', inv.berries, '#d9394f'],
      ['TORCH', inv.torch > 0 ? `${Math.ceil(inv.torchLeft)}s` : '—', '#ff8c2e'],
    ];
    let x = 14;
    for (const [label, value, color] of chips) {
      const w = 112;
      context.fillStyle = 'rgba(10, 18, 26, 0.72)';
      context.fillRect(x, VIEW.height - 52, w, 38);
      context.fillStyle = color;
      context.fillRect(x + 8, VIEW.height - 42, 12, 12);
      text(`${label} ${value}`, x + 26, VIEW.height - 33, 15, PALETTE.text, 'left', 'middle');
      x += w + 8;
    }
    // Bottom-right: controls, on the same dark pill as the other HUD elements
    // so the grey text stays readable over bright grass.
    const controls = 'WASD move · E gather · B campfire · N shelter · T torch · Space eat · Z sleep';
    context.font = `bold 13px ${FONT}`;
    const controlsWidth = context.measureText(controls).width;
    context.fillStyle = 'rgba(10, 18, 26, 0.72)';
    context.fillRect(VIEW.width - 24 - controlsWidth, VIEW.height - 38, controlsWidth + 16, 26);
    text(controls, VIEW.width - 16, VIEW.height - 20, 13, PALETTE.text, 'right', 'middle');
    // Objective line, top-centre — not on the game-over screen, where the
    // panel already says what happened.
    if (screen !== SCREEN_OVER) {
      const fire = state.structures.some((s) => s.kind === 'campfire');
      const shelter = state.structures.some((s) => s.kind === 'shelter');
      const goal = !fire
        ? 'Gather 5 wood + 3 stone, then press B to build a campfire'
        : !shelter
          ? 'Campfire lit. Gather 8 wood + 2 stone, press N for a shelter'
          : 'Shelter ready. Survive the nights — sleep with Z beside it.';
      text(goal, VIEW.width / 2, 84, 16, '#ffe9a8', 'center', 'middle');
    }
    // Toast.
    if (state.toast) {
      context.fillStyle = 'rgba(10, 18, 26, 0.78)';
      const w = context.measureText(state.toast).width + 36;
      context.fillRect(VIEW.width / 2 - w / 2, VIEW.height - 108, w, 34);
      text(state.toast, VIEW.width / 2, VIEW.height - 85, 17, PALETTE.gold, 'center', 'middle');
    }
    // Wolf warning.
    if (state.wolves.length > 0 && screen === SCREEN_PLAY) {
      text(`⚠ ${state.wolves.length} ${state.wolves.length === 1 ? 'wolf' : 'wolves'} hunting — stay near the fire!`, VIEW.width / 2, 112, 17, '#ff9d9d', 'center', 'middle');
    }
  }

  function drawPanel(title, lines, prompt, accent, dim) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (VIEW.width - PANEL.width) / 2;
    const y = (VIEW.height - height) / 2;
    // The title screen keeps the island bright behind its panel; pause and
    // game-over dim the world so the panel reads first.
    context.fillStyle = `rgba(8, 14, 22, ${dim === undefined ? 0.55 : dim})`;
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 3;
    context.strokeRect(x, y, PANEL.width, height);
    text(title, VIEW.width / 2, y + 82, 52, PALETTE.text, 'center');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], VIEW.width / 2, y + PANEL.top + i * PANEL.line, 20, PALETTE.muted, 'center');
    }
    text(prompt, VIEW.width / 2, y + height - 38, 22, PALETTE.gold, 'center');
  }

  /** Paint one frame: the island, then the HUD or a panel for the screen. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.seaDeep;
    context.fillRect(0, 0, canvas.width, canvas.height);
    // Camera: follow the survivor, clamped to the island.
    const px = state.player.x;
    const py = state.player.y;
    view.camX = Math.max(0, Math.min(WORLD.width - VIEW.width, px - VIEW.width / 2));
    view.camY = Math.max(0, Math.min(WORLD.height - VIEW.height, py - VIEW.height / 2));
    context.setTransform(view.scale, 0, 0, view.scale, view.x - view.camX * view.scale, view.y - view.camY * view.scale);
    drawSea(state);
    const t = state.elapsed;
    // Draw in depth order: shelters, then resources and wolves, then the player.
    for (const s of state.structures) if (s.kind === 'shelter') drawStructure(s, t);
    for (const r of state.resources) drawResource(r, t);
    for (const s of state.structures) if (s.kind === 'campfire') drawStructure(s, t);
    for (const w of state.wolves) drawWolf(w, t);
    drawPlayer(state.player, state, t);
    drawParticles(state);
    drawNight(state);
    // The night tint and firelight are 'lighter'-composite glows drawn over
    // the world, which wash the survivor out to a pale blob; paint the
    // survivor once more on top so they stay readable at night.
    drawPlayer(state.player, state, t);
    // HUD and panels live in screen space, not world space.
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_TITLE) {
      drawPanel('EMBER ISLE', [
        'Shipwrecked on a small island. No rescue is coming.',
        'Gather wood, stone and berries. Build a campfire and a shelter.',
        'Wolves hunt at night — firelight is your only friend.',
        `Best run: ${best} ${best === 1 ? 'day' : 'days'} survived`,
      ], 'Press Space or click to begin', undefined, 0.18);
      return;
    }
    drawHud(state, screen);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The island waits for you.'], 'Press P to keep surviving');
    } else if (screen === SCREEN_OVER) {
      drawPanel('The island keeps you', [
        `You survived ${state.day} ${state.day === 1 ? 'day' : 'days'} — best ${best}.`,
        `Gathered ${state.stats.gathered} things · built ${state.stats.built} · ate ${state.stats.eaten} meals.`,
        state.overCause === 'starved' ? 'Hunger won in the end.' : 'The wolves won in the end.',
      ], 'Press Space or click to try again', PALETTE.fireOuter);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, view };
}
