// Starlight Surveyor — every tuning number, colour and site definition in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window.
// The survey map itself is a 3600x2400 star system the camera pans across.

export const FIELD = { width: 1280, height: 720 };
export const WORLD = { width: 3600, height: 2400 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 16,
  thrust: 320,
  turnRate: 4.2,
  maxSpeed: 470,
  drag: 0.35,
  fuelMax: 100,
  fuelBurn: 2.4,
  hullMax: 100,
  scanTime: 1.6,
  collectRate: 7,
  cargoMax: 120,
};

export const SCAN_RANGE = 110;
export const COLLECT_RANGE = 90;
export const HOMEPORT_RANGE = 170;

export const ASTEROIDS = 26;
export const ASTEROID_HIT = 10;

/** Survey sites worth reaching. Each holds one resource; surveying it logs a discovery. */
export const SITES = [
  {
    id: 'aurelia',
    name: 'Aurelia Prime',
    kind: 'planet',
    x: 2620, y: 620,
    radius: 86,
    resource: 'Helium-3',
    unit: 'He-3',
    yield: 14,
    colour: '#f2b84c',
    colour2: '#c47a2e',
    blurb: 'A banded gas giant bleeding Helium-3 from its storms.',
  },
  {
    id: 'vesper',
    name: 'Vesper Moon',
    kind: 'moon',
    x: 940, y: 1820,
    radius: 58,
    resource: 'Water Ice',
    unit: 'H2O',
    yield: 12,
    colour: '#cfd8e6',
    colour2: '#7e8ea6',
    blurb: 'A cratered ice moon. Its glaciers are drinking water for the fleet.',
  },
  {
    id: 'kestrel',
    name: 'Kestrel-9 Derelict',
    kind: 'derelict',
    x: 3100, y: 1780,
    radius: 62,
    resource: 'Ancient Relics',
    unit: 'Relic',
    yield: 8,
    colour: '#b48ce8',
    colour2: '#5e3f8f',
    blurb: 'A dead survey ship, adrift for a century. Its vaults are intact.',
  },
  {
    id: 'thalassa',
    name: 'Thalassa',
    kind: 'crystal',
    x: 1520, y: 420,
    radius: 70,
    resource: 'Xenocrystals',
    unit: 'Xeno',
    yield: 10,
    colour: '#4fe0c8',
    colour2: '#1d7a6b',
    blurb: 'A crystal world that hums. Its shards focus starlight into power.',
  },
  {
    id: 'ember',
    name: 'Ember Drift',
    kind: 'planet',
    x: 620, y: 700,
    radius: 64,
    resource: 'Plasma Ore',
    unit: 'Ore',
    yield: 12,
    colour: '#e85d3d',
    colour2: '#8f2f1d',
    blurb: 'A scorched ember world. Plasma ore glows in its cracks.',
  },
  {
    id: 'nadir',
    name: 'Nadir Station',
    kind: 'station',
    x: 2050, y: 1500,
    radius: 56,
    resource: 'Salvage Alloy',
    unit: 'Alloy',
    yield: 10,
    colour: '#8fb8d8',
    colour2: '#3d6a8f',
    blurb: 'An abandoned ring station. Its hull plates are pure salvage alloy.',
  },
  {
    id: 'halo',
    name: 'Halo Garden',
    kind: 'comet',
    x: 2900, y: 1180,
    radius: 46,
    resource: 'Star Spores',
    unit: 'Spore',
    yield: 9,
    colour: '#9fe870',
    colour2: '#3f7a2e',
    blurb: 'A living comet trailing luminous spores. Handle with wonder.',
  },
];

export const HOMEPORT = {
  name: 'Meridian Homeport',
  x: 1800, y: 1200,
  radius: 74,
};

export const PALETTE = {
  space: '#05070f',
  nebula1: '#1b2a52',
  nebula2: '#3d1f4d',
  nebula3: '#0e3a34',
  panel: 'rgba(8, 14, 28, 0.82)',
  panelBorder: '#2e4a6b',
  text: '#eef4ff',
  muted: '#9fb2cc',
  gold: '#f2c94c',
  green: '#7ee787',
  red: '#ff6b5e',
  cyan: '#4fd8e8',
  ship: '#e8f0ff',
  shipAccent: '#ff9f43',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const FONT_MONO = '"SF Mono", "Cascadia Mono", Consolas, monospace';

/** Where the best survey is kept between visits (this browser only). */
export const BEST_KEY = 'starlight-surveyor.best';
