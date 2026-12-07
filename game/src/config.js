// config.js — INJURY TIME: every tunable number of the match lives here.
// The match is a floodlit cup-final night game: a kampung street team one
// goal down in stoppage time, one last attack, golden goal decides the cup.
export const VIEW = { w: 1280, h: 720 };

// The pitch, seen from the side. The ground line is where boots meet grass;
// players carry a small lane offset for pseudo-depth.
export const PITCH = {
  left: 40,
  right: 1240,
  groundY: 560,
  farY: 452,
  nearY: 720,
  laneMin: -26,
  laneMax: 34,
};

// A goal mouth at each end of the pitch. The ball scores when it crosses the
// goal line inside the mouth band and below the crossbar height. The depth
// band is in lane coordinates (the same units as player.lane and ball.y:
// 6 is the ground line, negative is farther from the camera).
export const GOALS = {
  left: { lineX: 78, postX: 58, mouthTop: 468, mouthBottom: 560, depthMin: -30, depthMax: 40 },
  right: { lineX: 1202, postX: 1222, mouthTop: 468, mouthBottom: 560, depthMin: -30, depthMax: 40 },
};
export const CROSSBAR_Z = 92;

export const CLOCK = {
  startMinute: 91.0, // 90+1'
  endMinute: 95.0, // 90+5' — full time
  minutesPerSecond: 0.1, // one match minute every 10 real seconds
};

export const TEAMS = {
  home: { key: 'home', name: 'Kampung United', short: 'KPG', kit: '#d7263d', kit2: '#ffffff', shorts: '#1c2733', socks: '#d7263d' },
  away: { key: 'away', name: 'Akademi Biru', short: 'AKA', kit: '#2563eb', kit2: '#dbeafe', shorts: '#0f2a5c', socks: '#2563eb' },
  keeperHome: { kit: '#f5b301', kit2: '#1c2733', shorts: '#1c2733', socks: '#f5b301' },
  keeperAway: { kit: '#22c55e', kit2: '#052e16', shorts: '#052e16', socks: '#22c55e' },
};

export const PLAYER = {
  radius: 13,
  walkSpeed: 168,
  sprintSpeed: 252,
  accel: 1400,
  staminaMax: 100,
  sprintDrain: 26,
  staminaRegen: 15,
  lowStaminaSpeed: 0.72,
  dribbleOffset: 20,
};

export const BALL = {
  radius: 7,
  friction: 0.92, // ground roll, per 1/60 step at rest-ish speeds
  bounce: 0.45,
  gravity: 1500,
  passSpeed: 520,
  shotMinSpeed: 430,
  shotMaxSpeed: 980,
  chargeTime: 0.9, // seconds holding SPACE for a full-power shot
};

export const DEFENCE = {
  pressRadius: 340,
  tackleRange: 30,
  tackleCooldown: 2.4,
  tackleLunge: 300,
  stumbleTime: 0.55,
  interceptRadius: 24,
};

export const KEEPER = {
  reactionBase: 0.16, // seconds before the keeper starts moving on a shot
  diveSpeed: 620,
  reach: 34,
  saveSkill: 0.62, // share of on-target shots the keeper gets a glove to
};

export const STRIPER = {
  name: 'Bima',
  number: 9,
};

// Scoreboard text the HUD draws. Kept here so render and moments agree.
export function clockLabel(minute) {
  const whole = Math.floor(minute);
  const extra = whole - 90;
  if (extra <= 0) return `${whole}'`;
  return `90+${extra}'`;
}
