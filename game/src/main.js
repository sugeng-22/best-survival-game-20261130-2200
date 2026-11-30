// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play, paused
// and game over.
//
// ?seed=N fixes the island. ?shot=start|play|night|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, METERS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CRAFT, EVENT_DAWN, EVENT_DENIED, EVENT_EAT, EVENT_HURT, EVENT_NIGHT, EVENT_OVER, EVENT_PICKUP, EVENT_WOLF_DIE } from './world.js';
import { ACTION_ATTACK, ACTION_CONFIRM, ACTION_CRAFT_AXE, ACTION_CRAFT_FIRE, ACTION_CRAFT_SHELTER, ACTION_EAT, ACTION_GATHER, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
/** Action flags that belong to play, not to screen switching. */
const PLAY_ACTIONS = ACTION_GATHER | ACTION_ATTACK | ACTION_EAT | ACTION_CRAFT_FIRE | ACTION_CRAFT_AXE | ACTION_CRAFT_SHELTER;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas, world);
const audio = createAudio();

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
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, 3.5);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let elapsed = 0;
  let cricketTimer = 4;
  /** Play actions pressed since the last fixed step; taken once, never twice. */
  let queuedActions = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    world.reset();
    accumulator = 0;
    queuedActions = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Survive as many days as you can.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.gameOver();
    if (world.state.day > best) {
      best = world.state.day;
      saveBest(best);
    }
    announce(`Game over. You survived ${world.state.day} days. Best ${best}.`);
  }

  function handleClick(click) {
    const target = renderer.toWorld(click.x, click.y);
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      startGame();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    audio.unlock();
    const p = world.state.player;
    // A click on a nearby resource gathers it; anywhere else sets a walk target.
    const node = world.nearestNode(target.x, target.y, 70);
    if (node && Math.hypot(node.x - p.x, node.y - p.y) < 84) {
      queuedActions |= ACTION_GATHER;
    } else {
      p.moveTarget = { x: target.x, y: target.y };
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    const click = input.takeClick();
    if (click) handleClick(click);
    queuedActions |= actions & PLAY_ACTIONS;
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function playSounds(events) {
    if (events & EVENT_HURT) audio.hurt();
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_CRAFT) audio.craft();
    if (events & EVENT_DENIED) audio.denied();
    if (events & EVENT_EAT) audio.eat();
    if (events & EVENT_WOLF_DIE) audio.wolfDie();
    if (events & EVENT_NIGHT) audio.nightfall();
    if (events & EVENT_DAWN) audio.dawn();
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // Attract mode: the island lives behind the title, but the survivor cannot
      // starve or die before the game starts.
      world.step(STEP, null, 0);
      const p = world.state.player;
      p.hp = METERS.maxHealth;
      p.hunger = METERS.maxHunger;
      if (world.state.over) world.reset();
      return;
    }
    const actions = queuedActions;
    queuedActions = 0;
    if (actions & ACTION_ATTACK) audio.swing();
    if (actions & ACTION_GATHER) {
      const node = world.nearestNode(world.state.player.x, world.state.player.y, 84);
      if (node) audio.chop();
    }
    const events = world.step(STEP, input.moveVector(), actions);
    playSounds(events);
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_HURT) announce(`A wolf bit you. ${Math.ceil(world.state.player.hp)} health left.`);
    else if (events & EVENT_NIGHT) announce('Night falls. Wolves are hunting.');
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    elapsed += dt;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      accumulator += dt;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    // Night crickets, sparingly.
    if (screen === SCREEN_PLAY && world.isNight()) {
      cricketTimer -= dt;
      if (cricketTimer <= 0) {
        cricketTimer = 2.5 + Math.random() * 3.5;
        audio.cricket();
      }
    }
    renderer.draw(world.state, screen, best, elapsed);
  }

  // Leaving the tab pauses a running game rather than letting wolves bite unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Stranded: Isle of Embers. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
