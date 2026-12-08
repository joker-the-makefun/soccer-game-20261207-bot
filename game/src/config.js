// config.js — every fixed number for Ember Strikers: pitch, teams, tuning.
// One place to tune the game; no other file hard-codes a dimension.

export const VIEW = { width: 1280, height: 720 };

export const PITCH = { x: 96, y: 96, w: 1088, h: 528 };
export const PITCH_CENTER = {
  x: PITCH.x + PITCH.w / 2,
  y: PITCH.y + PITCH.h / 2,
};

// Goal mouth height on the goal line, and how deep the net sticks out.
export const GOAL = { mouth: 150, depth: 30, post: 5 };

export const MATCH_LENGTH = 120; // seconds

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Ember Foxes',
    short: 'EMBER',
    color: '#e8492f',
    trim: '#ffb347',
    dark: '#a92c17',
    attack: 1, // attacks the right-hand goal
  },
  away: {
    key: 'away',
    name: 'Azure Herons',
    short: 'AZURE',
    color: '#2f7de8',
    trim: '#8fd4ff',
    dark: '#1d4f9e',
    attack: -1, // attacks the left-hand goal
  },
};

// Formation spots as fractions of the pitch, from each team's own left.
// GK, DF, DF, MF, FW — a 5v5 street-soccer shape.
export const FORMATION = {
  home: [
    { role: 'GK', num: 1, fx: 0.04, fy: 0.5 },
    { role: 'DF', num: 4, fx: 0.24, fy: 0.27 },
    { role: 'DF', num: 5, fx: 0.24, fy: 0.73 },
    { role: 'MF', num: 8, fx: 0.48, fy: 0.5 },
    { role: 'FW', num: 9, fx: 0.72, fy: 0.5 },
  ],
  away: [
    { role: 'GK', num: 1, fx: 0.96, fy: 0.5 },
    { role: 'DF', num: 2, fx: 0.76, fy: 0.27 },
    { role: 'DF', num: 3, fx: 0.76, fy: 0.73 },
    { role: 'MF', num: 6, fx: 0.52, fy: 0.5 },
    { role: 'FW', num: 10, fx: 0.28, fy: 0.5 },
  ],
};

export const TUNING = {
  playerRadius: 13,
  ballRadius: 8,
  walkSpeed: 175, // px per second
  sprintSpeed: 255,
  aiSpeed: 185,
  gkSpeed: 205,
  diveSpeed: 330,
  staminaDrain: 30, // per second while sprinting
  staminaRegen: 15, // per second while not sprinting
  tiredSpeed: 0.8, // speed factor below 25 stamina
  ballFriction: 0.985, // velocity kept per frame at 60 fps
  gravity: 900, // px per second squared, for rising shots
  trapSpeed: 320, // a ball slower than this is trapped on touch
  passSpeed: 430,
  shotBaseSpeed: 430,
  shotChargeSpeed: 450,
  shotRise: 300, // upward speed of a fully charged shot
  chargeTime: 0.9, // seconds to reach a full charge
  tackleCooldown: 0.6,
  goalPause: 2.6, // seconds the GOAL banner holds
  deadBallPause: 1.1, // seconds a throw-in / corner / goal kick holds
  kickoffPause: 0.9,
  crowdCount: 420,
};
