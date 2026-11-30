// The island simulation: a seeded island of trees, rocks and berry bushes, a
// survivor with hunger/health/energy, a day/night cycle, campfires, an axe and
// shelters to craft, and wolves that hunt at night. Fixed 1/60 s steps only.

import { COSTS, DAY_SECONDS, METERS, NIGHT_BRIGHTNESS, NODE, PALETTE, PLAYER, STEP, WOLF, WORLD } from './config.js';
import { ACTION_ATTACK, ACTION_CRAFT_AXE, ACTION_CRAFT_FIRE, ACTION_CRAFT_SHELTER, ACTION_EAT, ACTION_GATHER } from './input.js';
import { intBetween } from './random.js';

export const EVENT_HURT = 1;
export const EVENT_OVER = 2;
export const EVENT_PICKUP = 4;
export const EVENT_CRAFT = 8;
export const EVENT_NIGHT = 16;
export const EVENT_DAWN = 32;
export const EVENT_WOLF_DIE = 64;
export const EVENT_EAT = 128;
export const EVENT_DENIED = 256;

const NODE_COUNTS = { tree: 26, rock: 15, bush: 14 };
const NODE_CAPS = { tree: 30, rock: 18, bush: 16 };
const NODE_RADIUS = { tree: 30, rock: 28, bush: 0 };

export function createWorld(random) {
  const state = {
    day: 1,
    time: 0.1,
    player: null,
    nodes: [],
    fires: [],
    shelters: [],
    wolves: [],
    particles: [],
    floats: [],
    toasts: [],
    over: false,
    cause: '',
    kills: 0,
    wasNight: false,
    wolfSpawnTimer: 0,
    terrain: null,
  };

  function freshPlayer() {
    return {
      x: WORLD.width / 2,
      y: WORLD.height / 2,
      facing: -Math.PI / 2,
      hp: METERS.maxHealth,
      hunger: METERS.maxHunger,
      energy: METERS.maxEnergy,
      wood: 0,
      stone: 0,
      food: 0,
      hasAxe: false,
      swingT: 0,
      attackCd: 0,
      hurtT: 0,
      moveTarget: null,
      moving: false,
      walkPhase: 0,
    };
  }

  function addToast(text) {
    // Never stack the same message twice: a denied action spammed every step
    // would flood the screen with identical toasts.
    if (state.toasts.some((t) => t.text === text)) return;
    state.toasts.push({ text, life: 3.2 });
    if (state.toasts.length > 3) state.toasts.shift();
  }

  function addFloat(x, y, text, color) {
    state.floats.push({ x, y, text, life: 1.1, color });
  }

  function burst(x, y, color, count, speed = 90) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const v = speed * (0.4 + random() * 0.8);
      state.particles.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - 30,
        life: 0.5 + random() * 0.4,
        maxLife: 0.9,
        color,
        size: 2 + random() * 3,
      });
    }
  }

  // ---- terrain: painted once per island into an offscreen canvas ----
  function paintTerrain() {
    const canvas = document.createElement('canvas');
    canvas.width = WORLD.width;
    canvas.height = WORLD.height;
    const g = canvas.getContext('2d');
    // Sand base, then a wobbly grass interior so the shore looks natural.
    g.fillStyle = PALETTE.sand;
    g.fillRect(0, 0, WORLD.width, WORLD.height);
    g.beginPath();
    const edge = 64;
    const wobble = 26;
    const pts = [];
    for (let x = 0; x <= WORLD.width; x += 80) pts.push([x, edge + (random() - 0.5) * wobble]);
    for (let y = 0; y <= WORLD.height; y += 80) pts.push([WORLD.width - edge + (random() - 0.5) * wobble, y]);
    for (let x = WORLD.width; x >= 0; x -= 80) pts.push([x, WORLD.height - edge + (random() - 0.5) * wobble]);
    for (let y = WORLD.height; y >= 0; y -= 80) pts.push([edge + (random() - 0.5) * wobble, y]);
    g.moveTo(pts[0][0], pts[0][1]);
    for (const [x, y] of pts) g.lineTo(x, y);
    g.closePath();
    g.fillStyle = PALETTE.grass;
    g.fill();
    // Mottled patches of lighter and darker grass.
    for (let i = 0; i < 700; i += 1) {
      const x = edge + random() * (WORLD.width - edge * 2);
      const y = edge + random() * (WORLD.height - edge * 2);
      const r = 14 + random() * 46;
      g.fillStyle = random() < 0.5 ? PALETTE.grassLight : PALETTE.grassDark;
      g.globalAlpha = 0.16 + random() * 0.16;
      g.beginPath();
      g.ellipse(x, y, r, r * (0.5 + random() * 0.6), random() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    // Grass tufts, pebbles and wildflowers.
    for (let i = 0; i < 1100; i += 1) {
      const x = edge + random() * (WORLD.width - edge * 2);
      const y = edge + random() * (WORLD.height - edge * 2);
      const roll = random();
      if (roll < 0.62) {
        g.strokeStyle = PALETTE.grassDark;
        g.globalAlpha = 0.55;
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x - 3, y - 7);
        g.moveTo(x + 3, y);
        g.lineTo(x + 5, y - 8);
        g.stroke();
      } else if (roll < 0.8) {
        g.fillStyle = '#e8e4d2';
        g.globalAlpha = 0.8;
        g.beginPath();
        g.arc(x, y, 2.5, 0, Math.PI * 2);
        g.fill();
      } else {
        g.fillStyle = ['#e86a8a', '#f2d13c', '#c77dff'][Math.floor(random() * 3)];
        g.globalAlpha = 0.9;
        g.beginPath();
        g.arc(x, y, 3, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.globalAlpha = 1;
    return canvas;
  }

  function scatterNodes() {
    const placed = [];
    const spawn = { x: WORLD.width / 2, y: WORLD.height / 2 };
    function place(kind, count) {
      let made = 0;
      let tries = 0;
      while (made < count && tries < 600) {
        tries += 1;
        const x = 130 + random() * (WORLD.width - 260);
        const y = 130 + random() * (WORLD.height - 260);
        if (Math.hypot(x - spawn.x, y - spawn.y) < 150) continue;
        if (placed.some((n) => Math.hypot(n.x - x, n.y - y) < 95)) continue;
        const node = { kind, x, y, amount: NODE[kind].amount, max: NODE[kind].amount, phase: random() * Math.PI * 2 };
        placed.push(node);
        made += 1;
      }
    }
    place('tree', NODE_COUNTS.tree);
    place('rock', NODE_COUNTS.rock);
    place('bush', NODE_COUNTS.bush);
    return placed;
  }

  function reset() {
    state.day = 1;
    state.time = 0.1;
    state.player = freshPlayer();
    state.nodes = scatterNodes();
    state.fires = [];
    state.shelters = [];
    state.wolves = [];
    state.particles = [];
    state.floats = [];
    state.toasts = [];
    state.over = false;
    state.cause = '';
    state.kills = 0;
    state.wasNight = false;
    state.wolfSpawnTimer = 0;
    state.terrain = paintTerrain();
  }

  /** 1 at noon, 0 at midnight. */
  function brightness() {
    return 0.5 + 0.5 * Math.cos((state.time - 0.25) * Math.PI * 2);
  }

  function isNight() {
    return brightness() < NIGHT_BRIGHTNESS;
  }

  function timeLabel() {
    const t = state.time;
    if (t < 0.06 || t >= 0.94) return 'Dawn';
    if (t < 0.2) return 'Morning';
    if (t < 0.38) return 'Midday';
    if (t < 0.52) return 'Afternoon';
    if (t < 0.6) return 'Dusk';
    return 'Night';
  }

  function nearestNode(x, y, range) {
    let best = null;
    let bestDist = range;
    for (const node of state.nodes) {
      if (node.amount <= 0) continue;
      const d = Math.hypot(node.x - x, node.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = node;
      }
    }
    return best;
  }

  function nodeVerb(node) {
    return node.kind === 'tree' ? 'Chop tree' : node.kind === 'rock' ? 'Mine rock' : 'Pick berries';
  }

  function nearRest() {
    const p = state.player;
    return state.fires.some((f) => Math.hypot(f.x - p.x, f.y - p.y) < 130)
      || state.shelters.some((s) => Math.hypot(s.x - p.x, s.y - p.y) < 130);
  }

  function canAfford(kind) {
    const cost = COSTS[kind];
    const p = state.player;
    return p.wood >= cost.wood && p.stone >= cost.stone;
  }

  function craft(kind, events) {
    const p = state.player;
    if (kind === 'axe' && p.hasAxe) {
      addToast('You already have an axe');
      return events | EVENT_DENIED;
    }
    if (!canAfford(kind)) {
      addToast(`Need ${COSTS[kind].wood} wood, ${COSTS[kind].stone} stone`);
      return events | EVENT_DENIED;
    }
    p.wood -= COSTS[kind].wood;
    p.stone -= COSTS[kind].stone;
    const px = p.x + Math.cos(p.facing) * 52;
    const py = p.y + Math.sin(p.facing) * 52;
    if (kind === 'fire') {
      state.fires.push({ x: px, y: py });
      addToast('Campfire built — warmth and light');
      burst(px, py, '#ffb347', 16, 120);
    } else if (kind === 'shelter') {
      state.shelters.push({ x: px, y: py });
      addToast('Shelter built — rest here to recover');
      burst(px, py, '#d9a05b', 14, 100);
    } else {
      p.hasAxe = true;
      addToast('Axe crafted — faster gathering, stronger swings');
      burst(p.x, p.y, '#9fb4c7', 14, 100);
    }
    return events | EVENT_CRAFT;
  }

  function gather(events) {
    const p = state.player;
    if (p.energy < METERS.gatherCost) {
      addToast('Too tired — rest a moment');
      return events | EVENT_DENIED;
    }
    const node = nearestNode(p.x, p.y, PLAYER.gatherRange);
    if (!node) return events;
    p.energy = Math.max(0, p.energy - METERS.gatherCost);
    node.amount -= 1;
    if (node.kind === 'tree') {
      p.wood += 1;
      addFloat(node.x, node.y - 30, '+1 Wood', '#c9e39a');
      burst(node.x, node.y - 10, '#7fae56', 8, 80);
    } else if (node.kind === 'rock') {
      p.stone += 1;
      addFloat(node.x, node.y - 30, '+1 Stone', '#d7dbe0');
      burst(node.x, node.y - 6, '#aab0b8', 8, 80);
    } else {
      p.food += 1;
      addFloat(node.x, node.y - 26, '+1 Berries', '#ff8fa3');
      burst(node.x, node.y - 8, '#d43d4f', 8, 80);
    }
    p.facing = Math.atan2(node.y - p.y, node.x - p.x);
    return events | EVENT_PICKUP;
  }

  function attack(events) {
    const p = state.player;
    if (p.attackCd > 0) return events;
    p.attackCd = PLAYER.attackCooldown;
    p.swingT = PLAYER.swingSeconds;
    let hitAny = false;
    const damage = p.hasAxe ? WOLF.axeDamage : 1;
    for (const wolf of state.wolves) {
      const dx = wolf.x - p.x;
      const dy = wolf.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist > PLAYER.attackRange + WOLF.radius) continue;
      let angle = Math.atan2(dy, dx) - p.facing;
      while (angle > Math.PI) angle -= Math.PI * 2;
      while (angle < -Math.PI) angle += Math.PI * 2;
      if (Math.abs(angle) > PLAYER.attackArc / 2 + 0.35) continue;
      wolf.hp -= damage;
      const knock = 340;
      wolf.kx = (dx / (dist || 1)) * knock;
      wolf.ky = (dy / (dist || 1)) * knock;
      burst(wolf.x, wolf.y, '#ff6b5e', 10, 130);
      addFloat(wolf.x, wolf.y - 24, `-${damage}`, '#ff8f86');
      hitAny = true;
      if (wolf.hp <= 0) {
        wolf.dead = true;
        state.kills += 1;
        p.food += 2;
        addFloat(wolf.x, wolf.y - 44, '+2 Meat', '#ffb3a0');
        addToast('Wolf driven off — +2 meat');
        events |= EVENT_WOLF_DIE;
      }
    }
    if (hitAny) events |= EVENT_PICKUP;
    return events;
  }

  function eat(events) {
    const p = state.player;
    if (p.food <= 0) {
      addToast('No food — pick berries from bushes');
      return events | EVENT_DENIED;
    }
    if (p.hunger >= METERS.maxHunger - 1) {
      addToast('Already full');
      return events | EVENT_DENIED;
    }
    p.food -= 1;
    p.hunger = Math.min(METERS.maxHunger, p.hunger + METERS.foodValue);
    p.hp = Math.min(METERS.maxHealth, p.hp + 4);
    addFloat(p.x, p.y - 34, `+${METERS.foodValue} Hunger`, '#ffb066');
    return events | EVENT_EAT;
  }

  function spawnWolves(count) {
    const p = state.player;
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const dist = 560 + random() * 180;
      const x = Math.max(90, Math.min(WORLD.width - 90, p.x + Math.cos(angle) * dist));
      const y = Math.max(90, Math.min(WORLD.height - 90, p.y + Math.sin(angle) * dist));
      state.wolves.push({ x, y, hp: WOLF.hp, angle, biteCd: 0, kx: 0, ky: 0, dead: false, phase: random() * Math.PI * 2 });
    }
  }

  function dawnRegrow() {
    for (const node of state.nodes) node.amount = node.max;
    for (const kind of ['tree', 'rock', 'bush']) {
      const count = state.nodes.filter((n) => n.kind === kind).length;
      if (count >= NODE_CAPS[kind]) continue;
      const p = state.player;
      let x = 0;
      let y = 0;
      let ok = false;
      for (let tries = 0; tries < 80 && !ok; tries += 1) {
        x = 130 + random() * (WORLD.width - 260);
        y = 130 + random() * (WORLD.height - 260);
        ok = Math.hypot(x - p.x, y - p.y) > 160
          && state.nodes.every((n) => Math.hypot(n.x - x, n.y - y) > 95);
      }
      if (ok) state.nodes.push({ kind, x, y, amount: NODE[kind].amount, max: NODE[kind].amount, phase: random() * Math.PI * 2 });
    }
  }

  function step(dt, move, actions) {
    let events = 0;
    const p = state.player;
    if (state.over) return events;

    // ---- clock ----
    state.time += dt / DAY_SECONDS;
    if (state.time >= 1) {
      state.time -= 1;
      state.day += 1;
      dawnRegrow();
      state.wolves.length = 0;
      addToast(`Day ${state.day} — you survived another day`);
      events |= EVENT_DAWN;
    }
    const night = isNight();
    if (night && !state.wasNight) {
      const pack = Math.min(2 + Math.floor((state.day - 1) / 2), 5);
      spawnWolves(pack);
      addToast('Night falls — wolves are hunting!');
      events |= EVENT_NIGHT;
    }
    state.wasNight = night;
    if (night) {
      state.wolfSpawnTimer += dt;
      if (state.wolfSpawnTimer > 25 && state.wolves.length < 2) {
        state.wolfSpawnTimer = 0;
        spawnWolves(1);
      }
    } else {
      state.wolfSpawnTimer = 0;
    }

    // ---- actions ----
    if (actions & ACTION_GATHER) events = gather(events);
    if (actions & ACTION_ATTACK) events = attack(events);
    if (actions & ACTION_EAT) events = eat(events);
    if (actions & ACTION_CRAFT_FIRE) events = craft('fire', events);
    if (actions & ACTION_CRAFT_AXE) events = craft('axe', events);
    if (actions & ACTION_CRAFT_SHELTER) events = craft('shelter', events);

    // ---- movement ----
    let mx = 0;
    let my = 0;
    if (move) {
      mx = move.x;
      my = move.y;
      p.moveTarget = null;
    } else if (p.moveTarget) {
      const dx = p.moveTarget.x - p.x;
      const dy = p.moveTarget.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 10) p.moveTarget = null;
      else {
        mx = dx / dist;
        my = dy / dist;
      }
    }
    const moving = mx !== 0 || my !== 0;
    p.moving = moving;
    const tired = p.energy <= 0;
    const speed = PLAYER.speed * (tired ? PLAYER.tiredSpeed : 1);
    if (moving) {
      p.facing = Math.atan2(my, mx);
      p.walkPhase += dt * 11;
      p.x += mx * speed * dt;
      p.y += my * speed * dt;
      p.energy = Math.max(0, p.energy - METERS.moveDrain * dt);
    } else {
      p.energy = Math.min(METERS.maxEnergy, p.energy + (nearRest() ? METERS.restRegen : METERS.idleRegen) * dt);
    }
    p.x = Math.max(80, Math.min(WORLD.width - 80, p.x));
    p.y = Math.max(80, Math.min(WORLD.height - 80, p.y));
    // Push out of solid nodes and structures.
    for (const node of state.nodes) {
      const r = NODE_RADIUS[node.kind];
      if (!r) continue;
      const dx = p.x - node.x;
      const dy = p.y - node.y;
      const d = Math.hypot(dx, dy);
      const min = r + PLAYER.radius - 6;
      if (d > 0 && d < min) {
        p.x = node.x + (dx / d) * min;
        p.y = node.y + (dy / d) * min;
      }
    }
    for (const list of [state.fires, state.shelters]) {
      for (const s of list) {
        const dx = p.x - s.x;
        const dy = p.y - s.y;
        const d = Math.hypot(dx, dy);
        const min = 26 + PLAYER.radius - 4;
        if (d > 0 && d < min) {
          p.x = s.x + (dx / d) * min;
          p.y = s.y + (dy / d) * min;
        }
      }
    }

    // ---- meters ----
    p.hunger = Math.max(0, p.hunger - METERS.hungerDrain * dt * (night ? 1.15 : 1));
    if (p.hunger <= 0) {
      p.hp -= METERS.starveDamage * dt;
    } else if (p.hunger > 50 && p.hp < METERS.maxHealth) {
      p.hp = Math.min(METERS.maxHealth, p.hp + METERS.regenPerSecond * dt * (nearRest() ? 1.6 : 1));
    }
    if (p.swingT > 0) p.swingT -= dt;
    if (p.attackCd > 0) p.attackCd -= dt;
    if (p.hurtT > 0) p.hurtT -= dt;

    // ---- wolves ----
    for (const wolf of state.wolves) {
      if (wolf.dead) continue;
      const dx = p.x - wolf.x;
      const dy = p.y - wolf.y;
      const dist = Math.hypot(dx, dy) || 1;
      const nearFire = state.fires.some((f) => Math.hypot(f.x - wolf.x, f.y - wolf.y) < WOLF.fireKeepAway);
      wolf.angle = Math.atan2(dy, dx);
      wolf.phase += dt * 9;
      let vx = 0;
      let vy = 0;
      if (dist > 34) {
        if (nearFire && dist < WOLF.fireKeepAway + 60) {
          // Circle the firelight at a wary distance instead of charging in.
          const tangent = wolf.angle + Math.PI / 2;
          vx = Math.cos(tangent) * WOLF.speed * 0.55;
          vy = Math.sin(tangent) * WOLF.speed * 0.55;
        } else {
          vx = (dx / dist) * WOLF.speed;
          vy = (dy / dist) * WOLF.speed;
        }
      }
      wolf.x += (vx + wolf.kx) * dt;
      wolf.y += (vy + wolf.ky) * dt;
      wolf.kx *= Math.max(0, 1 - dt * 6);
      wolf.ky *= Math.max(0, 1 - dt * 6);
      wolf.x = Math.max(70, Math.min(WORLD.width - 70, wolf.x));
      wolf.y = Math.max(70, Math.min(WORLD.height - 70, wolf.y));
      if (wolf.biteCd > 0) wolf.biteCd -= dt;
      if (dist < 36 && wolf.biteCd <= 0 && p.hurtT <= 0) {
        wolf.biteCd = WOLF.biteCooldown;
        p.hp -= WOLF.biteDamage;
        p.hurtT = PLAYER.hurtSeconds;
        const push = 190;
        p.x += (dx / dist) * -push * 0.12;
        p.y += (dy / dist) * -push * 0.12;
        burst(p.x, p.y, '#ff6b5e', 8, 110);
        addFloat(p.x, p.y - 34, `-${WOLF.biteDamage}`, '#ff8f86');
        events |= EVENT_HURT;
      }
    }
    state.wolves = state.wolves.filter((w) => !w.dead);

    // ---- particles, floats, toasts ----
    for (const pt of state.particles) {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 160 * dt;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0);
    for (const f of state.floats) {
      f.life -= dt;
      f.y -= 34 * dt;
    }
    state.floats = state.floats.filter((f) => f.life > 0);
    for (const t of state.toasts) t.life -= dt;
    state.toasts = state.toasts.filter((t) => t.life > 0);

    // ---- death ----
    if (p.hp <= 0) {
      p.hp = 0;
      state.over = true;
      state.cause = p.hunger <= 0 ? 'Starved on the island' : 'Mauled by wolves in the dark';
      events |= EVENT_OVER;
    }
    return events;
  }

  reset();

  return {
    state,
    reset,
    step,
    brightness,
    isNight,
    timeLabel,
    nearestNode,
    nodeVerb,
    canAfford,
    addToast,
    /** Days survived so far — the score. */
    score() {
      return state.day;
    },
  };
}
