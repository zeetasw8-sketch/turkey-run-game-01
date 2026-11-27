// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between five screens: title, play, paused, caught and escaped.
//
// ?seed=N fixes the random pattern. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_CORN, EVENT_CORN_GOLD, EVENT_DASH, EVENT_ESCAPED, EVENT_HIT, EVENT_OVER, EVENT_SPOTTED, EVENT_STAGE } from './world.js';
import { ACTION_CONFIRM, ACTION_DASH, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_ESCAPED, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();
let screen = SCREEN_TITLE;
let best = readBest();
let lastTime = performance.now();
let accumulator = 0;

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

function setStatus(text) {
  if (status.textContent !== text) status.textContent = text;
}

function playEventSounds(events) {
  for (const e of events) {
    if (e === EVENT_CORN) audio.corn(false);
    else if (e === EVENT_CORN_GOLD) audio.corn(true);
    else if (e === EVENT_DASH) audio.dash();
    else if (e === EVENT_HIT) audio.hit();
    else if (e === EVENT_SPOTTED) audio.spotted();
    else if (e === EVENT_STAGE) audio.stageClear();
    else if (e === EVENT_ESCAPED) audio.escaped();
    else if (e === EVENT_OVER) audio.caught();
  }
}

function frame(now) {
  const frameTime = Math.min((now - lastTime) / 1000, MAX_FRAME);
  lastTime = now;
  const actions = input.takeActions();

  if (screen === SCREEN_TITLE) {
    if ((actions & ACTION_CONFIRM) !== 0) {
      world.reset();
      screen = SCREEN_PLAY;
      audio.gobble();
      setStatus('Running! Reach the forest gate.');
    }
  } else if (screen === SCREEN_PLAY) {
    if ((actions & ACTION_PAUSE) !== 0) {
      screen = SCREEN_PAUSED;
    } else {
      accumulator += frameTime;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        world.update(STEP, input, actions);
        playEventSounds(world.takeEvents());
        if (world.over) {
          screen = SCREEN_OVER;
          if (world.score > best) {
            best = world.score;
            saveBest(best);
          }
          setStatus('Caught! Score ' + world.score + '.');
          break;
        }
        if (world.escaped) {
          screen = SCREEN_ESCAPED;
          if (world.score > best) {
            best = world.score;
            saveBest(best);
          }
          setStatus('Escaped! Score ' + world.score + '.');
          break;
        }
      }
    }
  } else if (screen === SCREEN_PAUSED) {
    if ((actions & ACTION_PAUSE) !== 0 || (actions & ACTION_CONFIRM) !== 0) screen = SCREEN_PLAY;
  } else if (screen === SCREEN_OVER || screen === SCREEN_ESCAPED) {
    if ((actions & ACTION_CONFIRM) !== 0) {
      world.reset();
      screen = SCREEN_PLAY;
      audio.gobble();
      setStatus('Running! Reach the forest gate.');
    }
  }

  // Mute is a key, not an action flag: read it from the keydown state via a fresh listener.
  renderer.draw(screen, world, best, now / 1000, audio.isMuted());
  requestAnimationFrame(frame);
}

window.addEventListener('keydown', (event) => {
  if (event.code === 'KeyM' && !event.repeat) audio.toggleMute();
});

if (shot) {
  const staged = stageShot(shot, world, input, seed);
  renderer.draw(staged.screen, staged.world, best, staged.time, false);
  renderer.draw(staged.screen, staged.world, best, staged.time, false);
  window.__shotReady = true;
} else {
  setStatus('Gobble Run: press Enter to run from the farmer.');
  requestAnimationFrame(frame);
}
