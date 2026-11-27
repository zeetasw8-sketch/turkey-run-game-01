// The game world: the turkey, the farmer, the knives, the corn, the obstacles, the oven
// and the exit gate. One fixed-step update per call; the renderer only reads this state.
// The farmer has three minds: SEARCH (wander to waypoints, or to where it last saw the
// turkey), CHASE (run at the turkey when it is close and in sight) and STAGGER (stood
// confused for a moment after the turkey dashes through it). Hay bales block both movement
// and the farmer's sight, so hiding behind one is a real escape.

import { CORN, FARMER, FIELD, KNIFE, LIVES, OVEN, STAGES, TURKEY } from './config.js';

export const EVENT_HIT = 'hit';
export const EVENT_OVER = 'over';
export const EVENT_ESCAPED = 'escaped';
export const EVENT_STAGE = 'stage';
export const EVENT_CORN = 'corn';
export const EVENT_CORN_GOLD = 'corn:gold';
export const EVENT_DASH = 'dash';
export const EVENT_SPOTTED = 'spotted';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function circleRect(cx, cy, r, rect) {
  const nx = clamp(cx, rect.x, rect.x + rect.w);
  const ny = clamp(cy, rect.y, rect.y + rect.h);
  return dist2(cx, cy, nx, ny) < r * r;
}

export function createWorld(random) {
  const events = [];
  let stage = 0;
  let score = 0;
  let lives = LIVES;
  let time = 0;
  let over = false;
  let escaped = false;
  let stageClearTimer = 0;

  const turkey = {
    x: 90, y: FIELD.height / 2, vx: 0, vy: 0,
    dash: 0, dashCooldown: 0, invulnerable: 0, facing: 1, heat: 0,
  };
  const farmer = {
    x: FIELD.width - 260, y: FIELD.height / 2,
    state: 'search', tx: FIELD.width / 2, ty: FIELD.height / 2,
    stagger: 0, wander: 0, spotted: false,
  };
  const knives = [];
  const corn = [];
  const warnings = [];
  let knifeTimer = KNIFE.interval[0];
  let distance = 0;

  // Hay bales: block movement and the farmer's sight. Positions are baked, not random.
  const bales = [
    { x: 300, y: 130, w: 90, h: 60 },
    { x: 300, y: 530, w: 90, h: 60 },
    { x: 620, y: 300, w: 90, h: 60 },
    { x: 900, y: 130, w: 90, h: 60 },
    { x: 900, y: 530, w: 90, h: 60 },
  ];
  const fences = [
    { x: 0, y: 0, w: FIELD.width, h: 26 },
    { x: 0, y: FIELD.height - 26, w: FIELD.width, h: 26 },
  ];
  const gate = { x: FIELD.width - 70, y: FIELD.height / 2 - 70, w: 46, h: 140 };

  function spawnCorn(n) {
    corn.length = 0;
    for (let i = 0; i < n; i++) {
      corn.push({
        x: 140 + random.next() * (FIELD.width - 320),
        y: 60 + random.next() * (FIELD.height - 120),
        golden: random.next() < CORN.goldenChance,
        bob: random.next() * 6.28,
      });
    }
  }

  function resetStage() {
    turkey.x = 90;
    turkey.y = FIELD.height / 2;
    turkey.vx = 0;
    turkey.vy = 0;
    turkey.dash = 0;
    turkey.dashCooldown = 0;
    turkey.invulnerable = 1;
    turkey.heat = 0;
    farmer.x = FIELD.width - 260;
    farmer.y = FIELD.height / 2;
    farmer.state = 'search';
    farmer.stagger = 0;
    farmer.spotted = false;
    knives.length = 0;
    warnings.length = 0;
    knifeTimer = KNIFE.interval[stage];
    distance = 0;
    spawnCorn(CORN.count[stage]);
  }

  resetStage();

  function blocked(x, y, r) {
    for (const b of bales) if (circleRect(x, y, r, b)) return true;
    for (const f of fences) if (circleRect(x, y, r, f)) return true;
    return false;
  }

  function lineBlocked(x0, y0, x1, y1) {
    // Cheap sight check: sample the segment; a bale on it blocks the farmer's sight.
    for (let t = 0.1; t < 1; t += 0.1) {
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t;
      for (const b of bales) {
        if (x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) return true;
      }
    }
    return false;
  }

  function hurtTurkey() {
    if (turkey.invulnerable > 0 || over || escaped) return;
    lives -= 1;
    turkey.invulnerable = TURKEY.invulnerable;
    turkey.heat = 0;
    events.push(EVENT_HIT);
    if (lives <= 0) {
      over = true;
      events.push(EVENT_OVER);
    }
  }

  function update(dt, input, actions) {
    if (over || escaped) return;
    time += dt;

    // --- Turkey movement ---
    const v = input.vector();
    let mx = v.x;
    let my = v.y;
    const len = Math.hypot(mx, my);
    if (len > 0) {
      mx /= len;
      my /= len;
      turkey.facing = mx !== 0 ? Math.sign(mx) : turkey.facing;
    }
    if ((actions & 4) !== 0 && turkey.dashCooldown <= 0 && len > 0) {
      turkey.dash = TURKEY.dashTime;
      turkey.dashCooldown = TURKEY.dashCooldown;
      events.push(EVENT_DASH);
    }
    turkey.dashCooldown = Math.max(0, turkey.dashCooldown - dt);
    turkey.invulnerable = Math.max(0, turkey.invulnerable - dt);
    const speed = turkey.dash > 0 ? TURKEY.dashSpeed : TURKEY.speed;
    turkey.dash = Math.max(0, turkey.dash - dt);
    turkey.vx = mx * speed;
    turkey.vy = my * speed;
    const nx = turkey.x + mx * speed * dt;
    const ny = turkey.y + my * speed * dt;
    if (!blocked(nx, turkey.y, TURKEY.radius)) turkey.x = clamp(nx, TURKEY.radius, FIELD.width - TURKEY.radius);
    if (!blocked(turkey.x, ny, TURKEY.radius)) turkey.y = clamp(ny, TURKEY.radius, FIELD.height - TURKEY.radius);
    distance = Math.max(distance, turkey.x - 90);

    // --- Farmer AI ---
    const dFarmer = Math.sqrt(dist2(turkey.x, turkey.y, farmer.x, farmer.y));
    const seen = dFarmer < FARMER.spotRange[stage] && !lineBlocked(farmer.x, farmer.y, turkey.x, turkey.y);
    if (farmer.stagger > 0) {
      farmer.stagger -= dt;
    } else if (seen) {
      if (farmer.state !== 'chase') {
        farmer.state = 'chase';
        if (!farmer.spotted) events.push(EVENT_SPOTTED);
        farmer.spotted = true;
      }
    } else if (farmer.state === 'chase' && dFarmer > FARMER.loseRange[stage]) {
      farmer.state = 'search';
      farmer.spotted = false;
      farmer.tx = turkey.x;
      farmer.ty = turkey.y;
    }
    const fSpeed = farmer.state === 'chase' ? FARMER.chaseSpeed[stage] : FARMER.searchSpeed[stage];
    let fx = 0;
    let fy = 0;
    if (farmer.state === 'chase') {
      // Cut the turkey off: aim slightly ahead of it, not at it.
      const px = turkey.x + turkey.vx * 0.25;
      const py = turkey.y + turkey.vy * 0.25;
      const d = Math.hypot(px - farmer.x, py - farmer.y) || 1;
      fx = (px - farmer.x) / d;
      fy = (py - farmer.y) / d;
    } else {
      farmer.wander -= dt;
      if (farmer.wander <= 0 || Math.hypot(farmer.tx - farmer.x, farmer.ty - farmer.y) < 24) {
        farmer.tx = 150 + random.next() * (FIELD.width - 300);
        farmer.ty = 70 + random.next() * (FIELD.height - 140);
        farmer.wander = 2 + random.next() * 2;
      }
      const d = Math.hypot(farmer.tx - farmer.x, farmer.ty - farmer.y) || 1;
      fx = (farmer.tx - farmer.x) / d;
      fy = (farmer.ty - farmer.y) / d;
    }
    if (farmer.stagger <= 0) {
      const fNx = farmer.x + fx * fSpeed * dt;
      const fNy = farmer.y + fy * fSpeed * dt;
      if (!blocked(fNx, farmer.y, FARMER.radius)) farmer.x = clamp(fNx, FARMER.radius, FIELD.width - FARMER.radius);
      if (!blocked(farmer.x, fNy, FARMER.radius)) farmer.y = clamp(fNy, FARMER.radius, FIELD.height - FARMER.radius);
    }
    // The farmer catches the turkey — unless the turkey dashes through him (stagger instead).
    if (dFarmer < TURKEY.radius + FARMER.radius - 6) {
      if (turkey.dash > 0) {
        farmer.stagger = FARMER.staggerTime;
        farmer.state = 'search';
        farmer.spotted = false;
        score += 25;
      } else {
        hurtTurkey();
        turkey.x = clamp(turkey.x - fx * 70, TURKEY.radius, FIELD.width - TURKEY.radius);
        turkey.y = clamp(turkey.y - fy * 70, TURKEY.radius, FIELD.height - TURKEY.radius);
      }
    }

    // --- Knives: a warning flash at the edge, then the blade flies across. ---
    knifeTimer -= dt;
    if (knifeTimer <= 0) {
      knifeTimer = KNIFE.interval[stage] * (0.8 + random.next() * 0.4);
      const edge = Math.floor(random.next() * 4);
      const sp = KNIFE.speed[stage] * (0.9 + random.next() * 0.2);
      let k;
      if (edge === 0) k = { x: -40, y: 60 + random.next() * 600, vx: sp, vy: 0 };
      else if (edge === 1) k = { x: FIELD.width + 40, y: 60 + random.next() * 600, vx: -sp, vy: 0 };
      else if (edge === 2) k = { x: 60 + random.next() * 1160, y: -40, vx: 0, vy: sp };
      else k = { x: 60 + random.next() * 1160, y: FIELD.height + 40, vx: 0, vy: -sp };
      warnings.push({ x: k.x, y: k.y, vx: k.vx, vy: k.vy, t: KNIFE.warnTime });
    }
    for (let i = warnings.length - 1; i >= 0; i--) {
      warnings[i].t -= dt;
      if (warnings[i].t <= 0) {
        knives.push({ x: warnings[i].x, y: warnings[i].y, vx: warnings[i].vx, vy: warnings[i].vy });
        warnings.splice(i, 1);
      }
    }
    for (let i = knives.length - 1; i >= 0; i--) {
      const k = knives[i];
      k.x += k.vx * dt;
      k.y += k.vy * dt;
      if (k.x < -80 || k.x > FIELD.width + 80 || k.y < -80 || k.y > FIELD.height + 80) {
        knives.splice(i, 1);
        score += KNIFE.dodgePoints;
        continue;
      }
      const dx = turkey.x - k.x;
      const dy = turkey.y - k.y;
      const ux = k.vx !== 0 ? Math.sign(k.vx) : 0;
      const uy = k.vy !== 0 ? Math.sign(k.vy) : 0;
      const along = Math.abs(dx * ux + dy * uy);
      const across = Math.abs(dx * uy + dy * ux);
      if (along < KNIFE.length / 2 + TURKEY.radius && across < 14 + TURKEY.radius * 0.6) {
        knives.splice(i, 1);
        hurtTurkey();
      }
    }

    // --- Corn ---
    for (let i = corn.length - 1; i >= 0; i--) {
      const c = corn[i];
      c.bob += dt * 3;
      if (dist2(turkey.x, turkey.y, c.x, c.y) < (TURKEY.radius + CORN.radius) * (TURKEY.radius + CORN.radius)) {
        score += c.golden ? CORN.goldenPoints : CORN.points;
        events.push(c.golden ? EVENT_CORN_GOLD : EVENT_CORN);
        corn.splice(i, 1);
        corn.push({
          x: 140 + random.next() * (FIELD.width - 320),
          y: 60 + random.next() * (FIELD.height - 120),
          golden: random.next() < CORN.goldenChance,
          bob: 0,
        });
      }
    }

    // --- The oven (kitchen stage): standing near it builds heat; a full meter burns. ---
    if (STAGES[stage].oven) {
      const ox = clamp(turkey.x, OVEN.x, OVEN.x + OVEN.w);
      const oy = clamp(turkey.y, OVEN.y, OVEN.y + OVEN.h);
      const dOven = Math.hypot(turkey.x - ox, turkey.y - oy);
      if (dOven < OVEN.burnRange) {
        turkey.heat = Math.min(1, turkey.heat + dt / 0.8);
        if (turkey.heat >= 1) hurtTurkey();
      } else {
        turkey.heat = Math.max(0, turkey.heat - dt * 1.5);
      }
    }

    // --- The exit gate ---
    if (turkey.x + TURKEY.radius > gate.x && turkey.y > gate.y && turkey.y < gate.y + gate.h) {
      if (stage >= STAGES.length - 1) {
        escaped = true;
        score += 500 + lives * 150 + Math.max(0, Math.floor(600 - time));
        events.push(EVENT_ESCAPED);
      } else {
        stage += 1;
        score += 200;
        stageClearTimer = 1.2;
        events.push(EVENT_STAGE);
        resetStage();
      }
    }
    if (stageClearTimer > 0) stageClearTimer -= dt;
  }

  return {
    get stage() { return stage; },
    get score() { return score; },
    get lives() { return lives; },
    get time() { return time; },
    get over() { return over; },
    get escaped() { return escaped; },
    get distance() { return distance; },
    get stageClearTimer() { return stageClearTimer; },
    turkey, farmer, knives, corn, warnings, bales, fences, gate,
    takeEvents() {
      const taken = events.slice();
      events.length = 0;
      return taken;
    },
    update,
    reset() {
      stage = 0;
      score = 0;
      lives = LIVES;
      time = 0;
      over = false;
      escaped = false;
      stageClearTimer = 0;
      resetStage();
    },
  };
}
