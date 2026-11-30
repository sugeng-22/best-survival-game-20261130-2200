// Canvas painting: the island, its creatures and structures, night lighting with
// firelight, the HUD, and the title / pause / game-over screens. The renderer
// scales a fixed 1280x720 logical view to whatever window it is given.

import { COSTS, FONT, METERS, PALETTE, PLAYER, VIEW, WOLF, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function createRenderer(canvas, world) {
  const ctx = canvas.getContext('2d');
  const lightCanvas = document.createElement('canvas');
  lightCanvas.width = VIEW.width;
  lightCanvas.height = VIEW.height;
  const light = lightCanvas.getContext('2d');
  const camera = { x: 0, y: 0 };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
  }
  window.addEventListener('resize', resize);
  resize();

  function screenTransform() {
    const scale = Math.max(canvas.width / VIEW.width, canvas.height / VIEW.height);
    const ox = (canvas.width - VIEW.width * scale) / 2;
    const oy = (canvas.height - VIEW.height * scale) / 2;
    return { scale, ox, oy };
  }

  /** World point -> logical view point, for click handling. */
  function toWorld(sx, sy) {
    const t = screenTransform();
    const cssX = (sx / canvas.clientWidth) * VIEW.width;
    const cssY = (sy / canvas.clientHeight) * VIEW.height;
    return { x: cssX + camera.x, y: cssY + camera.y };
  }

  function updateCamera(state, screen, elapsed) {
    const p = state.player;
    if (screen === SCREEN_TITLE) {
      // Slow drift over the island behind the title panel.
      const cx = WORLD.width / 2 + Math.cos(elapsed * 0.05) * 320 - VIEW.width / 2;
      const cy = WORLD.height / 2 + Math.sin(elapsed * 0.04) * 200 - VIEW.height / 2;
      camera.x = Math.max(0, Math.min(WORLD.width - VIEW.width, cx));
      camera.y = Math.max(0, Math.min(WORLD.height - VIEW.height, cy));
      return;
    }
    const tx = p.x - VIEW.width / 2;
    const ty = p.y - VIEW.height / 2;
    camera.x = Math.max(0, Math.min(WORLD.width - VIEW.width, tx));
    camera.y = Math.max(0, Math.min(WORLD.height - VIEW.height, ty));
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function bar(x, y, w, h, fraction, color, label, value) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(x, y, w, h, h / 2);
    ctx.fill();
    ctx.fillStyle = color;
    const inner = Math.max(0, Math.min(1, fraction));
    if (inner > 0.01) {
      roundRect(x + 2, y + 2, (w - 4) * inner, h - 4, (h - 4) / 2);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 8, y + h / 2 + 0.5);
    ctx.textAlign = 'right';
    ctx.fillText(String(Math.ceil(value)), x + w - 8, y + h / 2 + 0.5);
  }

  function drawWater(elapsed) {
    const grad = ctx.createLinearGradient(0, 0, VIEW.width, VIEW.height);
    grad.addColorStop(0, PALETTE.waterDeep);
    grad.addColorStop(1, PALETTE.water);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i += 1) {
      const y = ((elapsed * 12 + i * 170) % (VIEW.height + 120)) - 60;
      ctx.beginPath();
      for (let x = 0; x <= VIEW.width; x += 32) {
        const yy = y + Math.sin(x * 0.02 + i * 2 + elapsed * 0.8) * 5;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
  }

  function drawTree(node, elapsed) {
    const sway = Math.sin(elapsed * 1.2 + node.phase) * 2.5;
    ctx.fillStyle = PALETTE.treeTrunk;
    ctx.fillRect(node.x - 5, node.y - 8, 10, 22);
    if (node.amount <= 0) {
      ctx.fillStyle = '#7a5a38';
      ctx.beginPath();
      ctx.ellipse(node.x, node.y + 12, 12, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.fillStyle = PALETTE.treeLeaf;
    ctx.beginPath();
    ctx.arc(node.x + sway - 14, node.y - 22, 17, 0, Math.PI * 2);
    ctx.arc(node.x + sway + 14, node.y - 22, 17, 0, Math.PI * 2);
    ctx.arc(node.x + sway, node.y - 40, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.treeLeafLight;
    ctx.beginPath();
    ctx.arc(node.x + sway - 6, node.y - 36, 11, 0, Math.PI * 2);
    ctx.arc(node.x + sway + 8, node.y - 26, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawRock(node) {
    ctx.fillStyle = PALETTE.rockDark;
    ctx.beginPath();
    ctx.ellipse(node.x, node.y + 8, 26, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = node.amount <= 0 ? PALETTE.rockDark : PALETTE.rock;
    ctx.beginPath();
    ctx.arc(node.x - 11, node.y, 14, 0, Math.PI * 2);
    ctx.arc(node.x + 10, node.y - 2, 16, 0, Math.PI * 2);
    ctx.arc(node.x, node.y - 14, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(node.x - 6, node.y - 16, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBush(node) {
    ctx.fillStyle = PALETTE.bush;
    ctx.beginPath();
    ctx.arc(node.x - 12, node.y - 4, 14, 0, Math.PI * 2);
    ctx.arc(node.x + 12, node.y - 4, 14, 0, Math.PI * 2);
    ctx.arc(node.x, node.y - 14, 16, 0, Math.PI * 2);
    ctx.fill();
    if (node.amount > 0) {
      ctx.fillStyle = PALETTE.berry;
      const spots = [[-12, -8], [4, -18], [12, -2], [-2, -6], [16, -12]];
      for (let i = 0; i < Math.min(node.amount, 3) + 2; i += 1) {
        const [ox, oy] = spots[i % spots.length];
        ctx.beginPath();
        ctx.arc(node.x + ox, node.y + oy, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawFire(fire, elapsed) {
    const flick = Math.sin(elapsed * 13 + fire.x) * 0.5 + Math.sin(elapsed * 23 + fire.y) * 0.5;
    // Stone ring.
    ctx.fillStyle = PALETTE.rock;
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(fire.x + Math.cos(a) * 20, fire.y + Math.sin(a) * 15, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Logs.
    ctx.strokeStyle = '#5d3a1e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(fire.x - 12, fire.y + 6);
    ctx.lineTo(fire.x + 12, fire.y - 4);
    ctx.moveTo(fire.x + 12, fire.y + 6);
    ctx.lineTo(fire.x - 12, fire.y - 4);
    ctx.stroke();
    // Flame: three layered flickering tongues.
    const h = 30 + flick * 5;
    const layers = [
      [PALETTE.fireOuter, 15, h],
      [PALETTE.fireMid, 11, h * 0.72],
      [PALETTE.fireCore, 6.5, h * 0.45],
    ];
    for (const [color, w, hh] of layers) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(fire.x - w, fire.y - 2);
      ctx.quadraticCurveTo(fire.x - w * 0.5, fire.y - hh, fire.x + flick * 2, fire.y - hh - 6);
      ctx.quadraticCurveTo(fire.x + w * 0.5, fire.y - hh, fire.x + w, fire.y - 2);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawShelter(s) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 12, 34, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.shelter;
    ctx.beginPath();
    ctx.moveTo(s.x - 34, s.y + 10);
    ctx.lineTo(s.x, s.y - 34);
    ctx.lineTo(s.x + 34, s.y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#6d4426';
    ctx.beginPath();
    ctx.moveTo(s.x - 12, s.y + 10);
    ctx.lineTo(s.x, s.y - 12);
    ctx.lineTo(s.x + 12, s.y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2c1c10';
    ctx.beginPath();
    ctx.moveTo(s.x - 7, s.y + 10);
    ctx.lineTo(s.x, s.y - 4);
    ctx.lineTo(s.x + 7, s.y + 10);
    ctx.closePath();
    ctx.fill();
  }

  function drawWolf(wolf, elapsed, night) {
    const bob = Math.sin(wolf.phase) * 2;
    ctx.save();
    ctx.translate(wolf.x, wolf.y + bob);
    ctx.rotate(wolf.angle);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(-2, 12, 22, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Tail.
    ctx.strokeStyle = WOLF.wolfDark;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-20, 0);
    ctx.quadraticCurveTo(-32, -4 + Math.sin(wolf.phase * 1.4) * 5, -30, -12);
    ctx.stroke();
    // Body and head.
    ctx.fillStyle = WOLF.wolf;
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(20, -2, 11, 0, Math.PI * 2);
    ctx.fill();
    // Snout and ears.
    ctx.fillStyle = WOLF.wolfDark;
    ctx.beginPath();
    ctx.moveTo(26, -6);
    ctx.lineTo(36, -1);
    ctx.lineTo(26, 3);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(14, -10);
    ctx.lineTo(17, -19);
    ctx.lineTo(21, -10);
    ctx.closePath();
    ctx.moveTo(22, -11);
    ctx.lineTo(26, -19);
    ctx.lineTo(29, -10);
    ctx.closePath();
    ctx.fill();
    // Eyes glow at night.
    ctx.fillStyle = night ? '#ff3b30' : '#ffd23e';
    ctx.beginPath();
    ctx.arc(23, -6, 2.2, 0, Math.PI * 2);
    ctx.arc(23, 2, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Health pips above a wounded wolf.
    if (wolf.hp < WOLF.hp) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(wolf.x - 16, wolf.y - 34, 32, 5);
      ctx.fillStyle = PALETTE.hp;
      ctx.fillRect(wolf.x - 15, wolf.y - 33, 30 * (wolf.hp / WOLF.hp), 3);
    }
  }

  function drawPlayer(p, elapsed) {
    const bob = p.moving ? Math.sin(p.walkPhase) * 2 : Math.sin(elapsed * 2) * 1;
    ctx.save();
    ctx.translate(p.x, p.y + bob * 0.4);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 14 - bob * 0.4, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body.
    ctx.fillStyle = PALETTE.playerShirt;
    ctx.beginPath();
    ctx.arc(0, 2, 15, 0, Math.PI * 2);
    ctx.fill();
    // Head.
    ctx.fillStyle = PALETTE.playerSkin;
    ctx.beginPath();
    ctx.arc(0, -14, 11, 0, Math.PI * 2);
    ctx.fill();
    // Hair.
    ctx.fillStyle = PALETTE.playerHair;
    ctx.beginPath();
    ctx.arc(0, -16, 11, Math.PI, Math.PI * 2);
    ctx.fill();
    // Facing nose.
    ctx.fillStyle = PALETTE.playerSkin;
    ctx.beginPath();
    ctx.arc(Math.cos(p.facing) * 11, -14 + Math.sin(p.facing) * 6, 3, 0, Math.PI * 2);
    ctx.fill();
    // Axe in hand.
    if (p.hasAxe) {
      const ax = Math.cos(p.facing) * 16;
      const ay = Math.sin(p.facing) * 12 - 2;
      ctx.strokeStyle = '#7a5a38';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax + Math.cos(p.facing) * 12, ay + Math.sin(p.facing) * 12 - 6);
      ctx.stroke();
      ctx.fillStyle = '#c8ccd2';
      ctx.beginPath();
      ctx.arc(ax + Math.cos(p.facing) * 14, ay + Math.sin(p.facing) * 14 - 7, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Hurt flash.
    if (p.hurtT > 0) {
      ctx.fillStyle = `rgba(229,72,77,${Math.min(0.5, p.hurtT)})`;
      ctx.beginPath();
      ctx.arc(0, -4, 20, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // Swing swoosh.
    if (p.swingT > 0) {
      const progress = 1 - p.swingT / PLAYER.swingSeconds;
      const startAngle = p.facing - 1.1 + progress * 2.2;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 4, 52, startAngle - 0.5, startAngle + 0.5);
      ctx.stroke();
    }
  }

  function drawParticles(state) {
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawFloats(state) {
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of state.floats) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawLighting(state, elapsed) {
    const b = world.brightness();
    const darkness = Math.max(0, Math.min(1, (0.55 - b) / 0.55));
    if (darkness <= 0.02) return;
    light.clearRect(0, 0, VIEW.width, VIEW.height);
    light.globalCompositeOperation = 'source-over';
    light.fillStyle = `rgba(5, 10, 38, ${0.78 * darkness})`;
    light.fillRect(0, 0, VIEW.width, VIEW.height);
    light.globalCompositeOperation = 'destination-out';
    const p = state.player;
    const holes = [{ x: p.x - camera.x, y: p.y - camera.y, r: 190 }];
    for (const f of state.fires) holes.push({ x: f.x - camera.x, y: f.y - camera.y, r: 250 + Math.sin(elapsed * 9 + f.x) * 14 });
    for (const h of holes) {
      const grad = light.createRadialGradient(h.x, h.y, 10, h.x, h.y, h.r);
      grad.addColorStop(0, 'rgba(0,0,0,0.95)');
      grad.addColorStop(0.7, 'rgba(0,0,0,0.55)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      light.fillStyle = grad;
      light.beginPath();
      light.arc(h.x, h.y, h.r, 0, Math.PI * 2);
      light.fill();
    }
    ctx.drawImage(lightCanvas, 0, 0);
    // Warm firelight wash over the lit area.
    for (const f of state.fires) {
      const sx = f.x - camera.x;
      const sy = f.y - camera.y;
      const grad = ctx.createRadialGradient(sx, sy, 8, sx, sy, 200);
      grad.addColorStop(0, 'rgba(255, 160, 60, 0.20)');
      grad.addColorStop(1, 'rgba(255, 160, 60, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy, 200, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawWorld(state, elapsed) {
    drawWater(elapsed);
    if (state.terrain) ctx.drawImage(state.terrain, -camera.x, -camera.y);
    ctx.save();
    ctx.translate(-camera.x, -camera.y);
    // Draw everything sorted by y so nearer things overlap farther ones.
    const drawables = [];
    for (const s of state.shelters) drawables.push({ y: s.y, fn: () => drawShelter(s) });
    for (const node of state.nodes) {
      if (node.kind === 'tree') drawables.push({ y: node.y, fn: () => drawTree(node, elapsed) });
      else if (node.kind === 'rock') drawables.push({ y: node.y, fn: () => drawRock(node) });
      else drawables.push({ y: node.y, fn: () => drawBush(node) });
    }
    for (const f of state.fires) drawables.push({ y: f.y, fn: () => drawFire(f, elapsed) });
    for (const w of state.wolves) drawables.push({ y: w.y, fn: () => drawWolf(w, elapsed, world.isNight()) });
    drawables.push({ y: state.player.y, fn: () => drawPlayer(state.player, elapsed) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.fn();
    drawParticles(state);
    drawFloats(state);
    // Move-target marker.
    if (state.player.moveTarget) {
      const t = state.player.moveTarget;
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 8, 0, Math.PI * 2);
      ctx.moveTo(t.x - 12, t.y);
      ctx.lineTo(t.x + 12, t.y);
      ctx.moveTo(t.x, t.y - 12);
      ctx.lineTo(t.x, t.y + 12);
      ctx.stroke();
    }
    ctx.restore();
    drawLighting(state, elapsed);
  }

  function drawHud(state, elapsed) {
    const p = state.player;
    // Top-left: meters.
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelBorder;
    roundRect(16, 14, 258, 96, 12);
    ctx.fill();
    ctx.stroke();
    bar(28, 26, 234, 20, p.hp / METERS.maxHealth, PALETTE.hp, 'HEALTH', p.hp);
    bar(28, 52, 234, 20, p.hunger / METERS.maxHunger, PALETTE.hunger, 'HUNGER', p.hunger);
    bar(28, 78, 234, 20, p.energy / METERS.maxEnergy, PALETTE.energy, 'ENERGY', p.energy);
    if (p.hunger <= 0) {
      ctx.fillStyle = '#ffb066';
      ctx.font = `700 13px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText('STARVING — eat something!', 28, 126);
    }

    // Top-centre: day and clock.
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelBorder;
    roundRect(VIEW.width / 2 - 110, 14, 220, 62, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 20px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`DAY ${state.day}`, VIEW.width / 2 - 28, 38);
    ctx.font = `600 13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(world.timeLabel(), VIEW.width / 2 - 28, 60);
    // Clock dial: sun/moon travels around it.
    const cx = VIEW.width / 2 + 72;
    const cy = 45;
    ctx.strokeStyle = PALETTE.muted;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.stroke();
    const angle = (state.time - 0.25) * Math.PI * 2 - Math.PI / 2;
    const mx = cx + Math.cos(angle) * 18;
    const my = cy + Math.sin(angle) * 18;
    ctx.fillStyle = world.isNight() ? '#dfe6f5' : '#ffd23e';
    ctx.beginPath();
    ctx.arc(mx, my, 7, 0, Math.PI * 2);
    ctx.fill();

    // Top-right: inventory.
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelBorder;
    roundRect(VIEW.width - 250, 14, 234, 62, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 14px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`Wood ${p.wood}`, VIEW.width - 238, 34);
    ctx.fillText(`Stone ${p.stone}`, VIEW.width - 238, 58);
    ctx.fillText(`Food ${p.food}`, VIEW.width - 128, 34);
    ctx.fillText(p.hasAxe ? 'Axe ✓' : 'Axe —', VIEW.width - 128, 58);

    // Bottom-left: crafting.
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelBorder;
    roundRect(16, VIEW.height - 96, 330, 82, 12);
    ctx.fill();
    ctx.stroke();
    ctx.font = `700 13px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'left';
    ctx.fillText('CRAFT', 30, VIEW.height - 78);
    const recipes = [
      ['1', 'Campfire', 'fire'],
      ['2', 'Axe', 'axe'],
      ['3', 'Shelter', 'shelter'],
    ];
    recipes.forEach(([key, name, kind], i) => {
      const y = VIEW.height - 56 + i * 20;
      const cost = COSTS[kind];
      const ok = world.canAfford(kind) && !(kind === 'axe' && p.hasAxe);
      ctx.fillStyle = ok ? PALETTE.text : PALETTE.muted;
      ctx.font = `600 13px ${FONT}`;
      ctx.fillText(`[${key}] ${name}`, 30, y);
      ctx.textAlign = 'right';
      ctx.fillText(`${cost.wood} wood · ${cost.stone} stone`, 332, y);
      ctx.textAlign = 'left';
    });

    // Bottom-right: controls.
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelBorder;
    roundRect(VIEW.width - 346, VIEW.height - 72, 330, 58, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('WASD / arrows — move    Click — walk there', VIEW.width - 334, VIEW.height - 52);
    ctx.fillText('E — gather    Space — attack    F — eat    P — pause', VIEW.width - 334, VIEW.height - 32);

    // Interaction prompt.
    const node = world.nearestNode(p.x, p.y, PLAYER.gatherRange);
    if (node) {
      const label = `${world.nodeVerb(node)}  [E]`;
      ctx.font = `700 15px ${FONT}`;
      const w = ctx.measureText(label).width + 28;
      ctx.fillStyle = PALETTE.panel;
      ctx.strokeStyle = PALETTE.panelBorder;
      roundRect(VIEW.width / 2 - w / 2, VIEW.height - 52, w, 32, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.text;
      ctx.textAlign = 'center';
      ctx.fillText(label, VIEW.width / 2, VIEW.height - 35);
    }

    // Toasts.
    ctx.font = `600 15px ${FONT}`;
    ctx.textAlign = 'center';
    state.toasts.forEach((t, i) => {
      const y = 96 + i * 26;
      ctx.globalAlpha = Math.max(0, Math.min(1, t.life));
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(t.text, VIEW.width / 2, y);
    });
    ctx.globalAlpha = 1;
  }

  function drawTitle(state, best, elapsed) {
    ctx.fillStyle = 'rgba(8, 14, 26, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const cx = VIEW.width / 2;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd23e';
    ctx.font = `800 84px ${FONT}`;
    ctx.fillText('STRANDED', cx, 168);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 30px ${FONT}`;
    ctx.fillText('— Isle of Embers —', cx, 224);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 18px ${FONT}`;
    ctx.fillText('Shipwrecked. Hungry. Night is coming. How many days can you last?', cx, 262);

    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelBorder;
    roundRect(cx - 330, 296, 660, 218, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 17px ${FONT}`;
    ctx.fillText('HOW TO SURVIVE', cx, 322);
    ctx.font = `400 16px ${FONT}`;
    ctx.fillStyle = '#dfe6d8';
    const lines = [
      'Gather wood, stone and berries — press E beside trees, rocks and bushes.',
      'Craft a campfire [1], an axe [2] and a shelter [3] before dark.',
      'Wolves hunt at night. Firelight keeps them back; your axe keeps them off.',
      'Eat with F when hunger runs low. Every dawn survived is a point.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, cx, 352 + i * 26));
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText('WASD / arrows move · E gather · Space attack · F eat · 1/2/3 craft · P pause', cx, 472);

    if (best > 0) {
      ctx.fillStyle = '#ffd23e';
      ctx.font = `700 17px ${FONT}`;
      ctx.fillText(`Best run: ${best} day${best === 1 ? '' : 's'} survived`, cx, 540);
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 22px ${FONT}`;
    const blink = 0.65 + 0.35 * Math.sin(elapsed * 3);
    ctx.globalAlpha = blink;
    ctx.fillText('Press SPACE or click to begin', cx, 584);
    ctx.globalAlpha = 1;
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(8, 14, 26, 0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 54px ${FONT}`;
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 20);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 18px ${FONT}`;
    ctx.fillText('Press P or click to keep surviving', VIEW.width / 2, VIEW.height / 2 + 30);
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(8, 10, 20, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const cx = VIEW.width / 2;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ff6b5e';
    ctx.font = `800 52px ${FONT}`;
    ctx.fillText('THE ISLAND CLAIMS ANOTHER', cx, 220);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `400 20px ${FONT}`;
    ctx.fillText(state.cause, cx, 272);
    ctx.fillStyle = '#ffd23e';
    ctx.font = `800 40px ${FONT}`;
    ctx.fillText(`You survived ${state.day} day${state.day === 1 ? '' : 's'}`, cx, 340);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 18px ${FONT}`;
    ctx.fillText(`Wolves driven off: ${state.kills}    Best run: ${best} day${best === 1 ? '' : 's'}`, cx, 392);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 22px ${FONT}`;
    ctx.fillText('Press SPACE or click to try again', cx, 462);
  }

  function draw(state, screen, best, elapsed) {
    updateCamera(state, screen, elapsed);
    const t = screenTransform();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0a0f18';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(t.scale, 0, 0, t.scale, t.ox, t.oy);
    drawWorld(state, elapsed);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, elapsed);
    if (screen === SCREEN_TITLE) drawTitle(state, best, elapsed);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best);
  }

  return { draw, toWorld, resize };
}
