// Starlight Surveyor — the world: ship physics, scanning, collecting, the discovery
// log, asteroids, fuel and hull. Pure simulation: no DOM, no canvas, so the same code
// can be stepped headlessly in a test and painted by render.js in the browser.

import { ASTEROID_HIT, ASTEROIDS, COLLECT_RANGE, HOMEPORT, HOMEPORT_RANGE, SCAN_RANGE, SHIP, SITES, STEP, WORLD } from './config.js';

export const EVENT_SURVEY = 1;
export const EVENT_COLLECT = 2;
export const EVENT_HIT = 4;
export const EVENT_COMPLETE = 8;
export const EVENT_FAIL = 16;
export const EVENT_DEPLETED = 32;
export const EVENT_REFUEL = 64;

export const STATUS_TITLE = 'title';
export const STATUS_PLAY = 'play';
export const STATUS_COMPLETE = 'complete';
export const STATUS_FAIL = 'fail';

/** A fresh ship, docked at Meridian Homeport. */
function freshShip() {
  return {
    x: HOMEPORT.x, y: HOMEPORT.y + HOMEPORT.radius + 40,
    vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: SHIP.fuelMax, hull: SHIP.hullMax,
    invulnerable: 0, thrusting: false,
  };
}

function freshSites(random) {
  return SITES.map((site) => ({
    ...site,
    surveyed: false,
    collected: 0,
    scanProgress: 0,
    // A slow orbital wobble so the map feels alive; seeded, so it is deterministic.
    wobblePhase: random.range(0, Math.PI * 2),
    wobbleAmp: random.range(4, 10),
  }));
}

function freshAsteroids(random) {
  const rocks = [];
  for (let i = 0; i < ASTEROIDS; i += 1) {
    let x = random.range(120, WORLD.width - 120);
    let y = random.range(120, WORLD.height - 120);
    // Keep the homeport and the first hops clear so a new pilot is never ambushed.
    if (Math.hypot(x - HOMEPORT.x, y - HOMEPORT.y) < 420) {
      x = random.range(2400, WORLD.width - 120);
      y = random.range(120, 700);
    }
    rocks.push({
      x, y,
      vx: random.range(-26, 26), vy: random.range(-26, 26),
      radius: random.range(12, 30),
      rot: random.range(0, Math.PI * 2),
      rotSpeed: random.range(-0.4, 0.4),
      seed: random.range(0, 1000),
    });
  }
  return rocks;
}

function freshStars(random) {
  const stars = [];
  for (let i = 0; i < 420; i += 1) {
    stars.push({
      x: random.range(0, WORLD.width),
      y: random.range(0, WORLD.height),
      size: random.range(0.6, 2.2),
      twinkle: random.range(0, Math.PI * 2),
      depth: random.range(0.25, 1),
    });
  }
  return stars;
}

export function createWorld(random) {
  const state = {
    status: STATUS_TITLE,
    time: 0,
    score: 0,
    ship: freshShip(),
    sites: freshSites(random),
    asteroids: freshAsteroids(random),
    stars: freshStars(random),
    particles: [],
    log: [],
    cargo: {},
    cargoTotal: 0,
    surveyedCount: 0,
    message: '',
    messageUntil: 0,
    banner: '',
    bannerUntil: 0,
    failReason: '',
    seed: 0,
    completeTimer: null,
    autoTarget: null,
    autoScan: false,
    autoCollect: false,
    best: 0,
  };
  for (const site of SITES) state.cargo[site.unit] = 0;

  function stamp() {
    const total = Math.floor(state.time);
    const mm = String(Math.floor(total / 60)).padStart(2, '0');
    const ss = String(total % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }

  function addLog(text) {
    state.log.push({ time: stamp(), text });
    if (state.log.length > 40) state.log.shift();
  }

  function say(text, seconds = 3) {
    state.message = text;
    state.messageUntil = state.time + seconds;
  }

  function shout(text, seconds = 3.5) {
    state.banner = text;
    state.bannerUntil = state.time + seconds;
  }

  function burst(x, y, colour, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = random.range(0, Math.PI * 2);
      const v = random.range(speed * 0.3, speed);
      state.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: random.range(0.4, 1.1), maxLife: 1.1,
        size: random.range(1.5, 3.5), colour,
      });
    }
    if (state.particles.length > 420) state.particles.splice(0, state.particles.length - 420);
  }

  function sitePos(site) {
    const wob = Math.sin(state.time * 0.12 + site.wobblePhase) * site.wobbleAmp;
    return { x: site.x + wob, y: site.y + wob * 0.6 };
  }

  function nearestUnsurveyed() {
    let bestSite = null;
    let bestDist = Infinity;
    for (const site of state.sites) {
      if (site.surveyed) continue;
      const p = sitePos(site);
      const d = Math.hypot(p.x - state.ship.x, p.y - state.ship.y);
      if (d < bestDist) { bestDist = d; bestSite = site; }
    }
    return bestSite;
  }

  function completeMission() {
    state.status = STATUS_COMPLETE;
    const timeBonus = Math.max(0, 3600 - Math.floor(state.time) * 5);
    state.score += timeBonus;
    addLog(`MISSION COMPLETE — all 7 sites surveyed, ${Math.floor(state.cargoTotal)} units aboard.`);
    shout(`MISSION COMPLETE — ${state.cargoTotal} units surveyed!`);
  }

  function failMission(reason) {
    state.status = STATUS_FAIL;
    state.failReason = reason;
    addLog(`MISSION FAILED — ${reason}`);
    shout(`MISSION FAILED — ${reason}`);
  }

  function reset() {
    const keepBest = state.best;
    const fresh = createWorld(random);
    // createWorld consumed the shared random; reuse its fresh state wholesale.
    for (const key of Object.keys(fresh)) state[key] = fresh[key];
    state.best = keepBest;
    state.status = STATUS_PLAY;
    addLog('Launched from Meridian Homeport. Survey all 7 sites.');
    say('Survey all 7 sites — fly close, hold E to scan, hold SPACE to collect.');
  }

  /**
   * One fixed step. `input` is { thrust, left, right, scan, collect, clickX, clickY } in
   * world coordinates for a click-to-fly target. Returns an event bitmask.
   */
  function step(dt, input, attract = false) {
    let events = 0;
    state.time += dt;
    const ship = state.ship;

    if (state.status === STATUS_TITLE) {
      // The title screen drifts the camera: the ship idles at the homeport.
      ship.angle += dt * 0.1;
    }

    if (state.status === STATUS_PLAY) {
      // Click-to-fly: an autopilot course set by mouse, or by the shot autopilot.
      // A click persists as the ship's course until it arrives or a new click lands.
      if (input.clickX !== undefined) state.autoTarget = { x: input.clickX, y: input.clickY };
      const target = state.autoTarget;
      if (target) {
        const dx = target.x - ship.x;
        const dy = target.y - ship.y;
        const dist = Math.hypot(dx, dy);
        const want = Math.atan2(dy, dx);
        let diff = want - ship.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const turn = Math.max(-SHIP.turnRate * dt, Math.min(SHIP.turnRate * dt, diff));
        ship.angle += turn;
        const speed = Math.hypot(ship.vx, ship.vy);
        const braking = dist < 260 && speed > 120;
        if (braking) {
          // Kill velocity head-on so the ship settles on the target instead of orbiting it.
          ship.vx -= (ship.vx / speed) * SHIP.thrust * dt;
          ship.vy -= (ship.vy / speed) * SHIP.thrust * dt;
          ship.thrusting = true;
          ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
        } else if (Math.abs(diff) < 0.6 && dist > 50 && ship.fuel > 0) {
          ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
          ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
          ship.thrusting = true;
          ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
          burst(
            ship.x - Math.cos(ship.angle) * 18, ship.y - Math.sin(ship.angle) * 18,
            '#ff9f43', 2, 90,
          );
        } else {
          ship.thrusting = false;
        }
        if (dist < 46) {
          state.autoTarget = null;
          if (input.clickX !== undefined) input.clickX = undefined;
        }
      } else {
        // Manual flight: rotate with the keys, thrust with W / Up.
        if (input.left) ship.angle -= SHIP.turnRate * dt;
        if (input.right) ship.angle += SHIP.turnRate * dt;
        if (input.thrust && ship.fuel > 0) {
          ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
          ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
          ship.thrusting = true;
          ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
          burst(
            ship.x - Math.cos(ship.angle) * 18, ship.y - Math.sin(ship.angle) * 18,
            '#ff9f43', 2, 90,
          );
        } else {
          ship.thrusting = false;
        }
      }

      // Drag and the speed cap keep the drift readable instead of endless.
      const drag = Math.exp(-SHIP.drag * dt);
      ship.vx *= drag;
      ship.vy *= drag;
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed > SHIP.maxSpeed) {
        ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
        ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
      }
      ship.x += ship.vx * dt;
      ship.y += ship.vy * dt;
      ship.x = Math.max(40, Math.min(WORLD.width - 40, ship.x));
      ship.y = Math.max(40, Math.min(WORLD.height - 40, ship.y));
      if (ship.invulnerable > 0) ship.invulnerable -= dt;

      // Homeport: refuel and patch the hull while docked close.
      const homeDist = Math.hypot(ship.x - HOMEPORT.x, ship.y - HOMEPORT.y);
      if (homeDist < HOMEPORT_RANGE) {
        const before = ship.fuel;
        ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + 30 * dt);
        ship.hull = Math.min(SHIP.hullMax, ship.hull + 4 * dt);
        if (ship.fuel > before + 0.01 && ship.fuel >= SHIP.fuelMax - 0.01 && before < SHIP.fuelMax - 1) events |= EVENT_REFUEL;
      }

      // Scanning and collecting, one site at a time — the nearest in range.
      let near = null;
      let nearDist = Infinity;
      for (const site of state.sites) {
        const p = sitePos(site);
        const d = Math.hypot(p.x - ship.x, p.y - ship.y) - site.radius;
        if (d < nearDist) { nearDist = d; near = site; }
      }
      const scanning = input.scan || state.autoScan;
      const collecting = input.collect || state.autoCollect;
      if (near && nearDist < SCAN_RANGE) {
        if (!near.surveyed && scanning) {
          near.scanProgress += dt / SHIP.scanTime;
          if (near.scanProgress >= 1) {
            near.surveyed = true;
            state.surveyedCount += 1;
            state.score += 100;
            events |= EVENT_SURVEY;
            const p = sitePos(near);
            burst(p.x, p.y, near.colour, 26, 160);
            addLog(`Surveyed ${near.name} — ${near.resource} detected (${near.yield} units).`);
            shout(`DISCOVERED: ${near.name} — ${near.resource}!`);
            say(`${near.name}: ${near.blurb}`);
          }
        } else if (near.surveyed && near.collected < near.yield && collecting) {
          const gain = Math.min(SHIP.collectRate * dt, near.yield - near.collected, SHIP.cargoMax - state.cargoTotal);
          if (gain > 0) {
            near.collected += gain;
            state.cargo[near.unit] += gain;
            state.cargoTotal += gain;
            state.score += gain * 10;
            events |= EVENT_COLLECT;
            if (Math.floor(state.cargoTotal) % 3 === 0) {
              const p = sitePos(near);
              burst(p.x, p.y, near.colour, 2, 70);
            }
            if (near.collected >= near.yield) {
              events |= EVENT_DEPLETED;
              addLog(`${near.name} depleted — ${Math.floor(near.collected)} ${near.unit} aboard.`);
              say(`${near.name} depleted. Next site, surveyor.`);
            }
          }
        }
      } else {
        for (const site of state.sites) site.scanProgress = 0;
      }

      // Asteroids drift, bounce off the map edges, and hurt on impact.
      for (const rock of state.asteroids) {
        rock.x += rock.vx * dt;
        rock.y += rock.vy * dt;
        rock.rot += rock.rotSpeed * dt;
        if (rock.x < 30 || rock.x > WORLD.width - 30) rock.vx *= -1;
        if (rock.y < 30 || rock.y > WORLD.height - 30) rock.vy *= -1;
        const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
        if (d < rock.radius + SHIP.radius - 2 && ship.invulnerable <= 0) {
          ship.hull -= ASTEROID_HIT;
          ship.invulnerable = 1;
          events |= EVENT_HIT;
          burst(ship.x, ship.y, '#ff6b5e', 18, 200);
          // Shove the ship clear of the rock so one hit is one hit.
          const push = Math.atan2(ship.y - rock.y, ship.x - rock.x);
          ship.vx += Math.cos(push) * 160;
          ship.vy += Math.sin(push) * 160;
          if (ship.hull <= 0) {
            ship.hull = 0;
            failMission('hull breached by an asteroid');
            events |= EVENT_FAIL;
          } else {
            say(`Hull hit! ${Math.ceil(ship.hull)}% integrity left.`);
          }
        }
      }

      // Out of fuel far from home is a stranding, not a drift: the mission ends.
      if (ship.fuel <= 0 && homeDist > HOMEPORT_RANGE + 60 && Math.hypot(ship.vx, ship.vy) < 12) {
        failMission('fuel exhausted, adrift in the dark');
        events |= EVENT_FAIL;
      }

      // All seven surveyed: give the pilot a few seconds to finish loading the
      // last site before the mission closes, so the final report is full.
      if (state.surveyedCount >= SITES.length && state.status === STATUS_PLAY) {
        if (state.completeTimer === null) {
          state.completeTimer = 4;
          shout('ALL SITES SURVEYED — finish the load!');
        } else {
          state.completeTimer -= dt;
          if (state.completeTimer <= 0) {
            completeMission();
            events |= EVENT_COMPLETE;
          }
        }
      }
    }

    // Particles fade whatever the screen.
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    return events;
  }

  return {
    state,
    reset,
    step,
    sitePos,
    nearestUnsurveyed,
    addLog,
    say,
    shout,
    burst,
  };
}
