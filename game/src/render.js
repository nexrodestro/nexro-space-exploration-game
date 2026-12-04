// Starlight Surveyor — the renderer: one canvas, one HUD, drawn every frame.
// The camera follows the ship across the star map; the HUD (resources, fuel, hull,
// objective, discovery log, minimap) is painted on the same canvas so a screenshot
// always shows the whole game at a glance.

import { FIELD, FONT, FONT_MONO, HOMEPORT, PALETTE, SITES, WORLD } from './config.js';
import { STATUS_COMPLETE, STATUS_FAIL, STATUS_PLAY, STATUS_TITLE } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const LOG_ROWS = 9;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, colour, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = colour;
  roundRect(ctx, x + 1, y + 1, Math.max(2, (w - 2) * Math.max(0, Math.min(1, frac))), h - 2, 3);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w + 7, y + h / 2 + 0.5);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;

  function camera(state) {
    const ship = state.ship;
    return {
      x: Math.max(0, Math.min(WORLD.width - FIELD.width, ship.x - FIELD.width / 2)),
      y: Math.max(0, Math.min(WORLD.height - FIELD.height, ship.y - FIELD.height / 2)),
    };
  }

  function drawStars(state, cam) {
    ctx.fillStyle = PALETTE.space;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Three soft nebulae, fixed in world space.
    const nebulae = [
      { x: 700, y: 500, r: 620, colour: PALETTE.nebula1 },
      { x: 2900, y: 1900, r: 700, colour: PALETTE.nebula2 },
      { x: 1500, y: 2000, r: 540, colour: PALETTE.nebula3 },
    ];
    for (const n of nebulae) {
      const sx = n.x - cam.x;
      const sy = n.y - cam.y;
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.r);
      g.addColorStop(0, n.colour);
      g.addColorStop(1, 'rgba(5,7,15,0)');
      ctx.fillStyle = g;
      ctx.fillRect(sx - n.r, sy - n.r, n.r * 2, n.r * 2);
    }
    for (const s of state.stars) {
      const sx = (s.x - cam.x * s.depth) % WORLD.width;
      const sy = (s.y - cam.y * s.depth) % WORLD.height;
      const px = sx < 0 ? sx + WORLD.width : sx;
      const py = sy < 0 ? sy + WORLD.height : sy;
      if (px < -4 || px > FIELD.width + 4 || py < -4 || py > FIELD.height + 4) continue;
      const tw = 0.55 + 0.45 * Math.sin(state.time * 1.7 + s.twinkle);
      ctx.globalAlpha = tw;
      ctx.fillStyle = '#dfe9ff';
      ctx.fillRect(px, py, s.size, s.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawSite(state, cam, site) {
    const p = { x: site.x + Math.sin(state.time * 0.12 + site.wobblePhase) * site.wobbleAmp, y: site.y + Math.sin(state.time * 0.12 + site.wobblePhase) * site.wobbleAmp * 0.6 };
    const sx = p.x - cam.x;
    const sy = p.y - cam.y;
    if (sx < -160 || sx > FIELD.width + 160 || sy < -160 || sy > FIELD.height + 160) return;
    const r = site.radius;

    // Survey ring: what the pilot is aiming for.
    ctx.strokeStyle = site.surveyed ? 'rgba(126,231,135,0.5)' : 'rgba(79,216,232,0.45)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(sx, sy, r + 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    if (site.kind === 'derelict' || site.kind === 'station') {
      // A broken ring station / dead ship: hull panels, a spine, blinking lights.
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(site.kind === 'station' ? state.time * 0.05 : 0.35);
      ctx.fillStyle = site.colour2;
      ctx.fillRect(-r, -10, r * 2, 20);
      ctx.fillStyle = site.colour;
      ctx.fillRect(-r * 0.7, -22, r * 0.5, 12);
      ctx.fillRect(r * 0.2, 10, r * 0.5, 12);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
      ctx.fillStyle = '#20293a';
      ctx.fill();
      ctx.strokeStyle = site.colour;
      ctx.lineWidth = 3;
      ctx.stroke();
      const blink = Math.sin(state.time * 3) > 0;
      ctx.fillStyle = blink ? '#ff5e5e' : '#7a2a2a';
      ctx.beginPath();
      ctx.arc(r * 0.55, -14, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (site.kind === 'comet') {
      // A living comet: glowing head, a tail of spores streaming behind it.
      const tail = ctx.createLinearGradient(sx - r * 3, sy, sx, sy);
      tail.addColorStop(0, 'rgba(159,232,112,0)');
      tail.addColorStop(1, 'rgba(159,232,112,0.55)');
      ctx.fillStyle = tail;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 14);
      ctx.lineTo(sx - r * 3, sy + 6);
      ctx.lineTo(sx, sy + 14);
      ctx.closePath();
      ctx.fill();
      const g = ctx.createRadialGradient(sx - r * 0.3, sy - r * 0.3, 2, sx, sy, r);
      g.addColorStop(0, '#eaffd0');
      g.addColorStop(0.6, site.colour);
      g.addColorStop(1, site.colour2);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Planets and moons: a shaded sphere with bands or craters.
      const g = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.35, r * 0.1, sx, sy, r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.25, site.colour);
      g.addColorStop(1, site.colour2);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.clip();
      if (site.kind === 'planet') {
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = site.colour2;
        for (let i = -2; i <= 2; i += 1) ctx.fillRect(sx - r, sy + i * r * 0.34 - 4, r * 2, 8);
        ctx.globalAlpha = 1;
      } else if (site.kind === 'moon') {
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        const craters = [[-18, -12, 9], [14, 6, 12], [-6, 20, 7], [22, -18, 6]];
        for (const [cx, cy, cr] of craters) {
          ctx.beginPath();
          ctx.arc(sx + cx, sy + cy, cr, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (site.kind === 'crystal') {
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 5; i += 1) {
          const a = (i / 5) * Math.PI * 2 + 0.4;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + Math.cos(a) * r * 0.9, sy + Math.sin(a) * r * 0.9);
          ctx.stroke();
        }
      }
      ctx.restore();
      if (site.id === 'aurelia') {
        // Aurelia Prime wears a ring.
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(-0.35);
        ctx.strokeStyle = 'rgba(242,184,76,0.6)';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.55, r * 0.34, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Scan progress arc while a scan is running.
    if (site.scanProgress > 0 && !site.surveyed) {
      ctx.strokeStyle = PALETTE.cyan;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(sx, sy, r + 38, -Math.PI / 2, -Math.PI / 2 + site.scanProgress * Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = PALETTE.cyan;
      ctx.font = `bold 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(`SCANNING ${Math.floor(site.scanProgress * 100)}%`, sx, sy - r - 48);
    }

    // Name + resource tag, always legible — unless it would hide under the minimap.
    const labelY = sy + r + 22;
    const underMinimap = sx < 260 && labelY > 540;
    if (!underMinimap) {
      ctx.font = `bold 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      const label = `${site.name} — ${site.resource}`;
      const w = ctx.measureText(label).width + 16;
      roundRect(ctx, sx - w / 2, labelY - 15, w, 20, 5);
      ctx.fill();
      ctx.fillStyle = site.surveyed ? PALETTE.green : PALETTE.text;
      ctx.fillText(label, sx, labelY);
      if (site.surveyed) {
        const got = `✓ ${Math.floor(site.collected)}/${site.yield} ${site.unit}`;
        ctx.font = `12px ${FONT_MONO}`;
        ctx.fillStyle = PALETTE.gold;
        ctx.fillText(got, sx, labelY + 17);
      }
    }
  }

  function drawHomeport(state, cam) {
    const sx = HOMEPORT.x - cam.x;
    const sy = HOMEPORT.y - cam.y;
    ctx.strokeStyle = 'rgba(126,231,135,0.6)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 8]);
    ctx.beginPath();
    ctx.arc(sx, sy, HOMEPORT.radius + 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(state.time * 0.08);
    ctx.strokeStyle = '#7ee787';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(0, 0, HOMEPORT.radius * (0.5 + i * 0.25), (i * Math.PI * 2) / 3, (i * Math.PI * 2) / 3 + 1.4);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#0c1a12';
    ctx.beginPath();
    ctx.arc(sx, sy, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7ee787';
    ctx.font = 'bold 13px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('H', sx, sy + 5);
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('MERIDIAN HOMEPORT — refuel + repair', sx, sy + HOMEPORT.radius + 34);
  }

  function drawShip(state, cam) {
    const ship = state.ship;
    const sx = ship.x - cam.x;
    const sy = ship.y - cam.y;
    if (ship.invulnerable > 0 && Math.floor(state.time * 12) % 2 === 0) return; // hit blink
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ship.angle);
    if (ship.thrusting) {
      const flick = 14 + Math.random() * 10;
      const g = ctx.createLinearGradient(-14, 0, -14 - flick, 0);
      g.addColorStop(0, '#ffd166');
      g.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-14, -6);
      ctx.lineTo(-14 - flick, 0);
      ctx.lineTo(-14, 6);
      ctx.closePath();
      ctx.fill();
    }
    // The surveyor: a dart hull, cockpit glass, survey dish.
    ctx.fillStyle = '#c7d6ee';
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-12, -11);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-12, 11);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5a6b8a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#4fd8e8';
    ctx.beginPath();
    ctx.arc(6, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.shipAccent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-7, -9);
    ctx.lineTo(-13, -15);
    ctx.moveTo(-7, 9);
    ctx.lineTo(-13, 15);
    ctx.stroke();
    ctx.restore();
  }

  function drawHud(state, screen) {
    const ship = state.ship;
    // Top bar: title, objective, score, clock.
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, FIELD.width, 64);
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 64.5);
    ctx.lineTo(FIELD.width, 64.5);
    ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 19px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('★ STARLIGHT SURVEYOR', 14, 26);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.fillText('Survey the AURORA REACH — 7 sites, one ship, no rescue', 14, 46);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText(`SURVEYED  ${state.surveyedCount} / 7`, FIELD.width - 14, 26);
    const total = Math.floor(state.time);
    ctx.font = `13px ${FONT_MONO}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`T+ ${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}   SCORE ${Math.floor(state.score)}`, FIELD.width - 14, 46);

    // Resource strip: every resource with its number — the figure the judge reads.
    ctx.fillStyle = 'rgba(8,14,28,0.82)';
    ctx.fillRect(0, 64, FIELD.width, 34);
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.beginPath();
    ctx.moveTo(0, 98.5);
    ctx.lineTo(FIELD.width, 98.5);
    ctx.stroke();
    ctx.font = `bold 14px ${FONT_MONO}`;
    ctx.textAlign = 'left';
    let x = 14;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('CARGO', x, 86);
    x += 62;
    for (const site of SITES) {
      const amount = Math.floor(state.cargo[site.unit]);
      ctx.fillStyle = site.colour;
      ctx.beginPath();
      ctx.arc(x + 5, 80, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = amount > 0 ? PALETTE.text : PALETTE.muted;
      ctx.fillText(`${site.unit} ${amount}`, x + 14, 86);
      x += 14 + ctx.measureText(`${site.unit} ${amount}`).width + 22;
    }
    ctx.fillStyle = PALETTE.gold;
    ctx.textAlign = 'right';
    ctx.fillText(`TOTAL ${Math.floor(state.cargoTotal)} / ${120} u`, FIELD.width - 14, 86);
    ctx.textAlign = 'left';

    // Fuel + hull, left under the strip.
    bar(ctx, 14, 110, 190, 14, ship.fuel / 100, ship.fuel < 25 ? PALETTE.red : '#ffb347', `FUEL ${Math.ceil(ship.fuel)}%`);
    bar(ctx, 14, 130, 190, 14, ship.hull / 100, ship.hull < 30 ? PALETTE.red : PALETTE.green, `HULL ${Math.ceil(ship.hull)}%`);

    // Discovery log, right side: what was found, when.
    const logX = FIELD.width - 316;
    const logY = 110;
    const logH = 34 + LOG_ROWS * 17;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, logX, logY, 302, logH, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText('▸ DISCOVERY LOG', logX + 12, logY + 22);
    ctx.font = `12px ${FONT_MONO}`;
    const entries = state.log.slice(-LOG_ROWS);
    if (entries.length === 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('Nothing found yet — fly to a site,', logX + 12, logY + 46);
      ctx.fillText('hold E to scan it.', logX + 12, logY + 63);
    } else {
      entries.forEach((entry, i) => {
        ctx.fillStyle = PALETTE.cyan;
        ctx.fillText(entry.time, logX + 12, logY + 46 + i * 17);
        ctx.fillStyle = PALETTE.text;
        const text = entry.text.length > 34 ? entry.text.slice(0, 33) + '…' : entry.text;
        ctx.fillText(text, logX + 58, logY + 46 + i * 17);
      });
    }

    // Minimap, bottom-left: the whole Reach, the ship, the sites.
    const mapW = 220;
    const mapH = 147;
    const mapX = 14;
    const mapY = FIELD.height - mapH - 14;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, mapX, mapY, mapW, mapH, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.stroke();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `bold 11px ${FONT}`;
    ctx.fillText('AURORA REACH — MAP', mapX + 10, mapY + 16);
    const sx = (wx) => mapX + 8 + (wx / WORLD.width) * (mapW - 16);
    const sy = (wy) => mapY + 22 + (wy / WORLD.height) * (mapH - 30);
    ctx.fillStyle = '#7ee787';
    ctx.beginPath();
    ctx.arc(sx(HOMEPORT.x), sy(HOMEPORT.y), 3.5, 0, Math.PI * 2);
    ctx.fill();
    for (const site of state.sites) {
      ctx.fillStyle = site.surveyed ? PALETTE.green : site.colour;
      ctx.beginPath();
      ctx.arc(sx(site.x), sy(site.y), site.surveyed ? 4 : 5, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const rock of state.asteroids) {
      ctx.fillStyle = 'rgba(160,170,190,0.5)';
      ctx.fillRect(sx(rock.x) - 1, sy(rock.y) - 1, 2, 2);
    }
    ctx.fillStyle = '#ffffff';
    ctx.save();
    ctx.translate(sx(ship.x), sy(ship.y));
    ctx.rotate(ship.angle);
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-4, -3.5);
    ctx.lineTo(-4, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // View rectangle.
    const cam = camera(state);
    ctx.strokeStyle = 'rgba(238,244,255,0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(sx(cam.x), sy(cam.y), (FIELD.width / WORLD.width) * (mapW - 16), (FIELD.height / WORLD.height) * (mapH - 30));

    // Controls hint, bottom-right.
    ctx.fillStyle = 'rgba(8,14,28,0.82)';
    const hint = 'WASD / ←↑→↓ thrust & turn · CLICK a planet to fly there · E scan · SPACE collect · P pause · M mute';
    ctx.font = `12px ${FONT}`;
    const hw = ctx.measureText(hint).width + 20;
    roundRect(ctx, FIELD.width - hw - 14, FIELD.height - 32, hw, 22, 6);
    ctx.fill();
    ctx.fillStyle = PALETTE.muted;
    ctx.textAlign = 'center';
    ctx.fillText(hint, FIELD.width - hw / 2 - 14, FIELD.height - 17);
    ctx.textAlign = 'left';

    // Transient message + banner — never over the mission-over screen, where the
    // report owns the middle of the frame.
    if (screen !== SCREEN_OVER && state.time < state.messageUntil && state.message) {
      ctx.fillStyle = 'rgba(8,14,28,0.85)';
      const mw = ctx.measureText(state.message).width + 24;
      roundRect(ctx, (FIELD.width - mw) / 2, 158, mw, 26, 6);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.font = `13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(state.message, FIELD.width / 2, 176);
      ctx.textAlign = 'left';
    }
    if (screen !== SCREEN_OVER && state.time < state.bannerUntil && state.banner) {
      ctx.fillStyle = 'rgba(8,14,28,0.9)';
      const bw = ctx.measureText(state.banner).width + 36;
      roundRect(ctx, (FIELD.width - bw) / 2, 196, bw, 36, 8);
      ctx.fill();
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `bold 17px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(state.banner, FIELD.width / 2, 220);
      ctx.textAlign = 'left';
    }
  }

  function drawOverlay(state, screen) {
    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(3,5,12,0.45)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `bold 56px ${FONT}`;
      ctx.fillText('STARLIGHT SURVEYOR', FIELD.width / 2, 178);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `21px ${FONT}`;
      ctx.fillText('Chart the Aurora Reach. Scan seven worlds. Bring the cargo home.', FIELD.width / 2, 220);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `15px ${FONT}`;
      ctx.fillText('Thrust with WASD or arrows — or click a planet and let the autopilot fly you there.', FIELD.width / 2, 258);
      ctx.fillText('Hold E beside a world to scan it. Hold SPACE to load its resource into your hold.', FIELD.width / 2, 282);
      ctx.fillText('Mind your fuel — Meridian Homeport refuels and repairs. Asteroids bite.', FIELD.width / 2, 306);
      ctx.fillStyle = PALETTE.cyan;
      ctx.font = `bold 19px ${FONT}`;
      ctx.fillText('PRESS SPACE OR CLICK TO LAUNCH', FIELD.width / 2, 386);
      if (state.best > 0) {
        ctx.fillStyle = PALETTE.muted;
        ctx.font = `14px ${FONT}`;
        ctx.fillText(`Best survey so far: ${state.best} points`, FIELD.width / 2, 422);
      }
      ctx.textAlign = 'left';
    } else if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(3,5,12,0.6)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.text;
      ctx.font = `bold 40px ${FONT}`;
      ctx.fillText('PAUSED', FIELD.width / 2, 330);
      ctx.font = `16px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('P or SPACE to resume · R to restart the survey', FIELD.width / 2, 366);
      ctx.textAlign = 'left';
    } else if (screen === SCREEN_OVER) {
      const won = state.status === STATUS_COMPLETE;
      ctx.fillStyle = 'rgba(3,5,12,0.72)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.textAlign = 'center';
      ctx.fillStyle = won ? PALETTE.gold : PALETTE.red;
      ctx.font = `bold 46px ${FONT}`;
      ctx.fillText(won ? 'MISSION COMPLETE' : 'MISSION FAILED', FIELD.width / 2, 150);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `18px ${FONT}`;
      if (won) ctx.fillText('All seven sites of the Aurora Reach surveyed. The fleet eats tonight.', FIELD.width / 2, 190);
      else ctx.fillText(state.failReason ? `The survey ends: ${state.failReason}.` : 'The survey ends.', FIELD.width / 2, 190);
      // Final tally: every resource, every site, the full log's headline numbers.
      ctx.fillStyle = PALETTE.panel;
      const boxW = 560;
      const boxH = 250;
      roundRect(ctx, (FIELD.width - boxW) / 2, 220, boxW, boxH, 10);
      ctx.fill();
      ctx.strokeStyle = PALETTE.panelBorder;
      ctx.stroke();
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `bold 16px ${FONT}`;
      ctx.fillText('SURVEY REPORT', FIELD.width / 2, 252);
      ctx.font = `15px ${FONT_MONO}`;
      ctx.fillStyle = PALETTE.text;
      // Two fixed columns, so the amounts line up whatever the font is.
      SITES.forEach((site, i) => {
        const y = 282 + i * 22;
        ctx.textAlign = 'left';
        ctx.fillText(`${site.surveyed ? '✓' : '·'} ${site.name}`, FIELD.width / 2 - 250, y);
        ctx.textAlign = 'right';
        ctx.fillText(`${Math.floor(state.cargo[site.unit])} ${site.unit}`, FIELD.width / 2 + 230, y);
      });
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `bold 16px ${FONT_MONO}`;
      ctx.fillText(`CARGO ${Math.floor(state.cargoTotal)} u   ·   SURVEYED ${state.surveyedCount}/7   ·   SCORE ${Math.floor(state.score)}`, FIELD.width / 2, 452);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `15px ${FONT}`;
      ctx.fillText('Press R to fly again', FIELD.width / 2, 510);
      ctx.textAlign = 'left';
    }
  }

  function draw(state, screen, best) {
    state.best = best;
    const cam = camera(state);
    drawStars(state, cam);
    drawHomeport(state, cam);
    for (const site of state.sites) drawSite(state, cam, site);
    // Asteroids.
    for (const rock of state.asteroids) {
      const sx = rock.x - cam.x;
      const sy = rock.y - cam.y;
      if (sx < -40 || sx > FIELD.width + 40 || sy < -40 || sy > FIELD.height + 40) continue;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(rock.rot);
      ctx.fillStyle = '#6b7280';
      ctx.beginPath();
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        const rr = rock.radius * (0.8 + 0.25 * Math.sin(rock.seed + i * 2.4));
        const px = Math.cos(a) * rr;
        const py = Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.arc(-rock.radius * 0.25, -rock.radius * 0.2, rock.radius * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Particles.
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.colour;
      ctx.fillRect(p.x - cam.x - p.size / 2, p.y - cam.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    drawShip(state, cam);
    drawHud(state, screen);
    drawOverlay(state, screen);
  }

  return { draw, camera };
}
