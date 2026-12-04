// The screenshot scenes behind ?shot=start|play|discover|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (fly to the nearest unsurveyed site, scan it, load its cargo, move on;
// head home when fuel runs low), so the frame is what a real game looks like and
// the same seed always gives the same frame.

import { HOMEPORT, STEP } from './config.js';
import { EVENT_COMPLETE, EVENT_FAIL, STATUS_COMPLETE, STATUS_FAIL } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 34;
const END_LIMIT_SECONDS = 900;
const SAMPLE = STEP;

/**
 * One autopilot decision for this step: pick a destination (the nearest unsurveyed
 * site, or the homeport when fuel is low), fly there, scan on arrival, collect once
 * surveyed. Returns the input object the world step reads.
 */
function autopilot(state, world) {
  const ship = state.ship;
  const input = { thrust: false, left: false, right: false, scan: false, collect: false };
  const homeDist = Math.hypot(ship.x - HOMEPORT.x, ship.y - HOMEPORT.y);
  const nearest = world.nearestUnsurveyed();
  let target = null;
  if (ship.fuel < 22 && homeDist > 200) target = HOMEPORT;
  else if (nearest) target = nearest;
  else target = HOMEPORT;

  // If a site is close enough to work, work it instead of flying past it.
  let workSite = null;
  let workDist = Infinity;
  for (const site of state.sites) {
    const p = world.sitePos(site);
    const d = Math.hypot(p.x - ship.x, p.y - ship.y) - site.radius;
    if (d < workDist) { workDist = d; workSite = site; }
  }
  if (workSite && workDist < 110) {
    if (!workSite.surveyed) {
      input.scan = true;
      state.autoTarget = null;
      return input;
    }
    if (workSite.collected < workSite.yield) {
      input.collect = true;
      state.autoTarget = null;
      return input;
    }
  }
  if (target) {
    const p = target === HOMEPORT ? HOMEPORT : world.sitePos(target);
    input.clickX = p.x;
    input.clickY = p.y;
  }
  return input;
}

/**
 * Set `world` to the named scene (start, play, discover or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  let events = 0;
  if (name !== 'play' && name !== 'discover' && name !== 'end') {
    state.status = 'title';
    for (let i = 0; i < START_SECONDS / SAMPLE; i += 1) world.step(SAMPLE, {}, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  // The discover scene wants a scan caught mid-way, progress arc visible, with
  // log entries already in the book: fly the autopilot until some site is between
  // 30% and 95% scanned (or the cap, if the run never lines one up).
  if (name === 'discover') {
    for (let i = 0; i < 300 / SAMPLE; i += 1) {
      events = world.step(SAMPLE, autopilot(state, world), false);
      if (state.status === STATUS_COMPLETE || state.status === STATUS_FAIL) break;
      const midScan = state.sites.some((site) => !site.surveyed && site.scanProgress >= 0.3 && site.scanProgress <= 0.95);
      if (midScan && state.surveyedCount >= 3) break;
    }
    const over = state.status === STATUS_COMPLETE || state.status === STATUS_FAIL;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let i = 0; i < limit / SAMPLE; i += 1) {
    events = world.step(SAMPLE, autopilot(state, world), false);
    if (events & (EVENT_COMPLETE | EVENT_FAIL)) break;
    if (state.status === STATUS_COMPLETE || state.status === STATUS_FAIL) break;
  }
  const over = state.status === STATUS_COMPLETE || state.status === STATUS_FAIL;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
}
