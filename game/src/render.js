// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Everything is drawn from canvas shapes (an original turkey, farmer, farm and
// kitchen in an autumn palette) — no images, no network. Text that holds a number is
// rebuilt only when the number changes, so a frame allocates nothing.
import { FIELD, FONT, LIVES, OVEN, PALETTE, STAGES, TURKEY } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_ESCAPED = 'escaped';

const PANEL = { width: 640, top: 110, line: 34, bottom: 76 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return (v) => {
    if (v !== value) {
      value = v;
      text = prefix + v;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const scoreLabel = cachedLabel('SCORE ');
  const timeLabel = cachedLabel('TIME ');
  const distLabel = cachedLabel('DIST ');
  let dpr = 1;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
  }
  resize();
  window.addEventListener('resize', resize);

  function transform() {
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    const ox = (canvas.width - FIELD.width * scale) / 2;
    const oy = (canvas.height - FIELD.height * scale) / 2;
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    return { scale, ox, oy };
  }

  function drawTurkey(t, time) {
    const bob = Math.sin(time * 10) * 2;
    const blink = t.invulnerable > 0 && Math.floor(time * 12) % 2 === 0;
    ctx.save();
    ctx.translate(t.x, t.y + bob);
    if (blink) ctx.globalAlpha = 0.35;
    // Tail fan.
    for (let i = 0; i < 5; i++) {
      const ang = Math.PI + (i - 2) * 0.36;
      const tx = Math.cos(ang) * 26;
      const ty = Math.sin(ang) * 26 - 6;
      ctx.fillStyle = PALETTE.tail[i % PALETTE.tail.length];
      ctx.beginPath();
      ctx.ellipse(tx, ty, 9, 20, ang - Math.PI / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Body.
    ctx.fillStyle = PALETTE.turkeyBody;
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.turkeyWing;
    ctx.beginPath();
    ctx.ellipse(-4, 2, 13, 9, -0.4, 0, Math.PI * 2);
    ctx.fill();
    // Head.
    const hx = t.facing * 22;
    ctx.fillStyle = PALETTE.head;
    ctx.beginPath();
    ctx.arc(hx, -18, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.wattle;
    ctx.beginPath();
    ctx.ellipse(hx + t.facing * 4, -8, 4, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.beak;
    ctx.beginPath();
    ctx.moveTo(hx + t.facing * 10, -20);
    ctx.lineTo(hx + t.facing * 20, -16);
    ctx.lineTo(hx + t.facing * 10, -13);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(hx + t.facing * 4, -21, 2, 0, Math.PI * 2);
    ctx.fill();
    // Dash cooldown ring.
    if (t.dashCooldown > 0) {
      ctx.strokeStyle = 'rgba(255,246,224,0.7)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - t.dashCooldown / 1.1));
      ctx.stroke();
    }
    // Heat ring (oven).
    if (t.heat > 0) {
      ctx.strokeStyle = PALETTE.ovenGlow;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * t.heat);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawFarmer(f, time) {
    const bob = Math.sin(time * 8) * 2;
    ctx.save();
    ctx.translate(f.x, f.y + bob);
    if (f.stagger > 0) ctx.globalAlpha = 0.6;
    // Legs (overalls).
    ctx.fillStyle = PALETTE.farmerOveralls;
    ctx.fillRect(-14, 8, 12, 20);
    ctx.fillRect(2, 8, 12, 20);
    // Body (shirt + overalls).
    ctx.fillStyle = PALETTE.farmerShirt;
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.farmerOveralls;
    ctx.fillRect(-14, -4, 28, 14);
    // Head.
    ctx.fillStyle = PALETTE.farmerSkin;
    ctx.beginPath();
    ctx.arc(0, -26, 13, 0, Math.PI * 2);
    ctx.fill();
    // Straw hat.
    ctx.fillStyle = PALETTE.farmerHat;
    ctx.beginPath();
    ctx.ellipse(0, -32, 22, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -34, 10, Math.PI, 0);
    ctx.fill();
    // Eyes (angry when chasing, dizzy when staggered).
    ctx.fillStyle = '#222';
    if (f.state === 'chase') {
      ctx.beginPath();
      ctx.moveTo(-8, -28);
      ctx.lineTo(-2, -26);
      ctx.lineTo(-8, -24);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(8, -28);
      ctx.lineTo(2, -26);
      ctx.lineTo(8, -24);
      ctx.closePath();
      ctx.fill();
    } else if (f.stagger > 0) {
      ctx.font = 'bold 16px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText('x x', 0, -24);
    } else {
      ctx.beginPath();
      ctx.arc(-5, -26, 2, 0, Math.PI * 2);
      ctx.arc(5, -26, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    // "!" when it spots the turkey.
    if (f.state === 'chase') {
      ctx.fillStyle = PALETTE.danger;
      ctx.font = 'bold 28px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText('!', 0, -52);
    }
    ctx.restore();
  }

  function drawKnife(k) {
    ctx.save();
    ctx.translate(k.x, k.y);
    const ang = Math.atan2(k.vy, k.vx);
    ctx.rotate(ang);
    ctx.fillStyle = PALETTE.knife;
    ctx.beginPath();
    ctx.moveTo(-KNIFE_LEN / 2, -6);
    ctx.lineTo(KNIFE_LEN / 2 - 12, -6);
    ctx.lineTo(KNIFE_LEN / 2, 0);
    ctx.lineTo(KNIFE_LEN / 2 - 12, 6);
    ctx.lineTo(-KNIFE_LEN / 2, 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.knifeHandle;
    ctx.fillRect(-KNIFE_LEN / 2 - 12, -5, 12, 10);
    ctx.restore();
  }
  const KNIFE_LEN = 54;

  function drawField(world, time) {
    const stage = world.stage;
    // Ground.
    ctx.fillStyle = stage === 2 ? PALETTE.kitchenFloor : PALETTE.yard;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    if (stage === 2) {
      ctx.fillStyle = PALETTE.kitchenTile;
      for (let x = 0; x < FIELD.width; x += 80) {
        for (let y = 0; y < FIELD.height; y += 80) {
          if (((x + y) / 80) % 2 === 0) ctx.fillRect(x, y, 80, 80);
        }
      }
    } else {
      // Straw strokes + grass tufts.
      ctx.strokeStyle = PALETTE.yardDark;
      ctx.lineWidth = 2;
      for (let i = 0; i < 40; i++) {
        const x = (i * 173) % FIELD.width;
        const y = (i * 97) % FIELD.height;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 14, y + 3);
        ctx.stroke();
      }
      ctx.fillStyle = PALETTE.grass;
      for (let i = 0; i < 24; i++) {
        const x = (i * 211 + 40) % FIELD.width;
        const y = (i * 131 + 60) % FIELD.height;
        ctx.beginPath();
        ctx.ellipse(x, y, 16, 6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Fences.
    ctx.fillStyle = PALETTE.fence;
    for (const f of world.fences) {
      ctx.fillRect(f.x, f.y, f.w, f.h);
      ctx.fillStyle = 'rgba(0,0,0,0.15)';
      for (let x = 20; x < f.w; x += 60) ctx.fillRect(x, f.y, 4, f.h);
      ctx.fillStyle = PALETTE.fence;
    }
    // Hay bales.
    for (const b of world.bales) {
      ctx.fillStyle = PALETTE.hay;
      ctx.beginPath();
      ctx.ellipse(b.x + b.w / 2, b.y + b.h / 2, b.w / 2, b.h / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#a8842f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(b.x + b.w / 2, b.y + b.h / 2, b.w / 2 - 8, b.h / 2 - 8, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Oven (kitchen stage).
    if (STAGES[stage].oven) {
      const o = OVEN;
      ctx.fillStyle = PALETTE.oven;
      ctx.fillRect(o.x, o.y, o.w, o.h);
      ctx.fillStyle = '#22262e';
      ctx.fillRect(o.x + 16, o.y + 30, o.w - 32, o.h - 60);
      const glow = 0.5 + 0.5 * Math.sin(time * 6);
      ctx.fillStyle = 'rgba(255,122,47,' + (0.35 + 0.45 * glow) + ')';
      ctx.fillRect(o.x + 24, o.y + 44, o.w - 48, o.h - 90);
      ctx.fillStyle = '#fff6e0';
      ctx.font = 'bold 20px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText('OVEN', o.x + o.w / 2, o.y + 22);
      // Burn range ring.
      ctx.strokeStyle = 'rgba(255,122,47,0.35)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.arc(o.x + o.w / 2, o.y + o.h / 2, OVEN.burnRange + 40, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // Exit gate.
    const g = world.gate;
    ctx.fillStyle = PALETTE.gate;
    ctx.fillRect(g.x, g.y, g.w, g.h);
    ctx.fillStyle = '#fff6e0';
    ctx.font = 'bold 18px ' + FONT;
    ctx.textAlign = 'center';
    ctx.save();
    ctx.translate(g.x + g.w / 2, g.y + g.h / 2);
    ctx.rotate(Math.PI / 2);
    ctx.fillText('FOREST GATE', 0, 6);
    ctx.restore();
    // Corn.
    for (const c of world.corn) {
      const bobY = Math.sin(c.bob) * 3;
      ctx.save();
      ctx.translate(c.x, c.y + bobY);
      ctx.fillStyle = PALETTE.cornHusk;
      ctx.beginPath();
      ctx.ellipse(-8, 6, 6, 12, 0.5, 0, Math.PI * 2);
      ctx.ellipse(8, 6, 6, 12, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c.golden ? '#ffd94d' : PALETTE.corn;
      ctx.beginPath();
      ctx.ellipse(0, 0, 9, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      if (c.golden) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, 12, 17, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
    // Knife warnings (flashing edge markers).
    for (const w of world.warnings) {
      ctx.fillStyle = Math.floor(time * 10) % 2 === 0 ? PALETTE.danger : 'rgba(229,83,75,0.35)';
      ctx.beginPath();
      ctx.arc(clamp(w.x, 20, FIELD.width - 20), clamp(w.y, 20, FIELD.height - 20), 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 16px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText('!', clamp(w.x, 20, FIELD.width - 20), clamp(w.y, 20, FIELD.height - 20) + 6);
    }
    for (const k of world.knives) drawKnife(k);
    drawFarmer(world.farmer, time);
    drawTurkey(world.turkey, time);
  }

  function drawHud(world, best) {
    ctx.fillStyle = 'rgba(43,32,22,0.85)';
    ctx.fillRect(0, 0, FIELD.width, 44);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 20px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText(scoreLabel(world.score), 16, 29);
    ctx.fillText('STAGE ' + (world.stage + 1) + '/3  ' + STAGES[world.stage].name, 240, 29);
    ctx.fillText(distLabel(Math.floor(world.distance)) + 'm', 560, 29);
    ctx.fillText(timeLabel(Math.floor(world.time)) + 's', 760, 29);
    // Lives as hearts.
    for (let i = 0; i < LIVES; i++) {
      const x = 920 + i * 34;
      const y = 22;
      ctx.fillStyle = i < world.lives ? PALETTE.wattle : 'rgba(255,246,224,0.25)';
      ctx.beginPath();
      ctx.moveTo(x, y + 8);
      ctx.bezierCurveTo(x - 12, y - 4, x - 6, y - 14, x, y - 6);
      ctx.bezierCurveTo(x + 6, y - 14, x + 12, y - 4, x, y + 8);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '16px ' + FONT;
    ctx.textAlign = 'right';
    ctx.fillText('BEST ' + best, FIELD.width - 16, 28);
    if (world.stageClearTimer > 0) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = 'bold 40px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText('STAGE CLEAR! +200', FIELD.width / 2, 140);
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    ctx.fillStyle = 'rgba(43,32,22,0.92)';
    ctx.fillRect((FIELD.width - PANEL.width) / 2, PANEL.top - 60, PANEL.width, height);
    ctx.strokeStyle = PALETTE.hay;
    ctx.lineWidth = 3;
    ctx.strokeRect((FIELD.width - PANEL.width) / 2, PANEL.top - 60, PANEL.width, height);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 44px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(title, FIELD.width / 2, PANEL.top);
    ctx.font = '20px ' + FONT;
    lines.forEach((line, i) => {
      ctx.fillText(line, FIELD.width / 2, PANEL.top + 44 + i * PANEL.line);
    });
    ctx.fillStyle = PALETTE.hay;
    ctx.font = 'bold 22px ' + FONT;
    ctx.fillText(prompt, FIELD.width / 2, PANEL.top + 44 + lines.length * PANEL.line + 24);
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  return {
    draw(screen, world, best, time, muted) {
      const { scale, ox, oy } = transform();
      ctx.fillStyle = '#1a1208';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(scale, scale);
      ctx.clearRect(0, 0, FIELD.width, FIELD.height);
      if (screen === SCREEN_TITLE) {
        // A staged farmyard behind the title panel.
        drawField(world, time);
        drawPanel('GOBBLE RUN', [
          'Thanksgiving is coming. You are the turkey.',
          'The farmer wants you for dinner. RUN.',
          '',
          'WASD / Arrows — run    SPACE — dash (through the farmer!)',
          'Hide behind hay bales. Grab corn. Reach the FOREST GATE.',
          'Farmyard, then Barn, then the Kitchen with the hot OVEN.',
          'M — mute    P — pause',
        ], 'Press ENTER to run');
        ctx.fillStyle = PALETTE.muted;
        ctx.font = '18px ' + FONT;
        ctx.textAlign = 'center';
        ctx.fillText('Best score: ' + best, FIELD.width / 2, PANEL.top + 44 + 7 * PANEL.line + 52);
      } else if (screen === SCREEN_PLAY) {
        drawField(world, time);
        drawHud(world, best);
        if (muted) {
          ctx.fillStyle = PALETTE.muted;
          ctx.font = '16px ' + FONT;
          ctx.textAlign = 'right';
          ctx.fillText('MUTED (M)', FIELD.width - 16, 68);
        }
      } else if (screen === SCREEN_PAUSED) {
        drawField(world, time);
        drawHud(world, best);
        drawPanel('PAUSED', ['Take a breath. The farmer waits.'], 'Press P to keep running');
      } else if (screen === SCREEN_OVER) {
        drawField(world, time);
        drawPanel('CAUGHT!', [
          'The farmer got you. Dinner is served.',
          '',
          'Score: ' + world.score + '    Best: ' + best,
          'Stage reached: ' + STAGES[world.stage].name,
        ], 'Press ENTER to try again');
      } else if (screen === SCREEN_ESCAPED) {
        drawField(world, time);
        drawPanel('ESCAPED!', [
          'You made it to the forest. No dinner today!',
          '',
          'Score: ' + world.score + '    Best: ' + best,
          'Time: ' + Math.floor(world.time) + 's    Lives left: ' + world.lives,
        ], 'Press ENTER to run again');
      }
      ctx.restore();
    },
  };
}
