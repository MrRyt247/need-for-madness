// The minimap at the left (see drawHud), shown or hidden with G: the stage's path seen from
// above, its start, and the cars on it (the player's in white, the car the arrow points at
// ringed, wasted cars grey, in teams each in its team's colour). With J it turns with the
// player's car, or stays fixed with the start's direction up.

import { t } from "../core/language.js";
import { game } from "../core/state.js";
import { loadSetting, saveSetting } from "../core/storage.js";
import { TEAM_COLORS, teamOf } from "../net/roomCars.js";
import { car, racers } from "../race/racers.js";
import { track } from "../race/track.js";
import { camera } from "../render/camera.js";
import { rd, view } from "./view.js";

// rotates: whether the map turns with the player's car (J), or stays fixed
export const minimap = { shown: false, rotates: false };

export const loadMinimap = () => {
  minimap.shown = loadSetting("minimap") == 1;
  minimap.rotates = loadSetting("minimapRotates") == 1;
};

export const toggleMinimap = () => {
  minimap.shown = !minimap.shown;
  saveSetting("minimap", minimap.shown ? 1 : 0);
};

export const toggleMinimapRotation = () => {
  minimap.rotates = !minimap.rotates;
  saveSetting("minimapRotates", minimap.rotates ? 1 : 0);
};

// where it stands and how big it is at most, in the 1280 x 720 layout
const LEFT = 20;
const SIZE = 240;
const MARGIN = 20;

const PATH = "#322d32";
const OPPONENT = "#ff5a3c";
const WASTED = "#a0a0a0cc";

// the speed line under the map: its height, and miles an hour per unit of a car's speed
// (the fastest cars, at about 31, top out near 200 MPH)
const SPEED_LINE = 32;
const MPH_PER_SPEED = 6.586;
const KMH_PER_MPH = 1.609344;
// The map's axes: the start's direction (from the first path point to the second) up,
// and to its right what is right of a car driving that way.
const axesOfStart = () => {
  const dx = track.x[1] - track.x[0];
  const dz = track.z[1] - track.z[0];
  const length = Math.hypot(dx, dz) || 1;
  const forward = { x: dx / length, z: dz / length };
  return { forward, right: { x: -forward.z, z: forward.x } };
};

// A point on the map's axes: across to the right and along upwards.
const onAxes = (axes, x, z) => ({
  across: x * axes.right.x + z * axes.right.z,
  along: x * axes.forward.x + z * axes.forward.z,
});

// The path's extent on the map's axes.
const extentOfPath = (axes) => {
  let left = Infinity;
  let right = -Infinity;
  let bottom = Infinity;
  let top = -Infinity;
  for (let i = 0; i < track.n; i++) {
    const { across, along } = onAxes(axes, track.x[i], track.z[i]);
    left = Math.min(left, across);
    right = Math.max(right, across);
    bottom = Math.min(bottom, along);
    top = Math.max(top, along);
  }
  return { left, right, bottom, top };
};

// The fixed map: the start's direction up, the whole path in the middle, as big as fits.
const fixedView = (inner) => {
  const axes = axesOfStart();
  const extent = extentOfPath(axes);
  return {
    axes,
    middleAcross: (extent.left + extent.right) / 2,
    middleAlong: (extent.bottom + extent.top) / 2,
    zoom:
      inner /
      Math.max(extent.right - extent.left, extent.top - extent.bottom, 1),
  };
};

// The map turning with the player's car: where it heads up, the car in the middle, as big
// as the fixed map unless the path would reach beyond the map's edges, then smaller.
// Where it heads is the camera's heading (see swingCameraHeading in race/physics.js): the
// way it really moves, held while it is slow or in the air, not swung round by a spin.
const headingUpView = (inner) => {
  const player = car[game.player];
  // (a heading h points along (-sin h, cos h), see gripGround in race/physics.js)
  const heading = (racers[game.player].cameraHeading * Math.PI) / 180;
  const forward = { x: -Math.sin(heading), z: Math.cos(heading) };
  const axes = { forward, right: { x: -forward.z, z: forward.x } };
  const { across: middleAcross, along: middleAlong } = onAxes(
    axes,
    player.x,
    player.z,
  );
  // the path's farthest reach from the car, across or along
  let reach = 1;
  for (let i = 0; i < track.n; i++) {
    const { across, along } = onAxes(axes, track.x[i], track.z[i]);
    reach = Math.max(
      reach,
      Math.abs(across - middleAcross),
      Math.abs(along - middleAlong),
    );
  }
  return {
    axes,
    middleAcross,
    middleAlong,
    zoom: Math.min(fixedView(inner).zoom, inner / 2 / reach),
  };
};

const drawCar = (x, y, radius, fill) => {
  rd.beginPath();
  rd.arc(x, y, radius, 0, 2 * Math.PI);
  rd.fillStyle = fill;
  rd.fill();
};

// How fast a car really moves, on the ground and in the air alike: its wheels' speeds
// averaged (as moveWheelPoints moves it), up and down included. (racer.speed is the
// pedals' speed, which holds still while the car flies.)
const speedOf = (racer) => {
  let x = 0;
  let y = 0;
  let z = 0;
  for (let i = 0; i < 4; i++) {
    x += racer.wheelSpeedX[i];
    y += racer.wheelSpeedY[i];
    z += racer.wheelSpeedZ[i];
  }
  return Math.hypot(x, y, z) / 4;
};

// The player's speed, just under the map and spread across its width, in the look of the
// lap and wasted count (see drawStanding): labels black, values blue.
const drawSpeed = (left, top, width) => {
  const scale = view.scale;
  const mph = Math.round(speedOf(racers[game.player]) * MPH_PER_SPEED);
  const kmh = Math.round(mph * KMH_PER_MPH);
  const pieces = [
    { text: t("Speed"), value: false },
    { text: String(kmh), value: true },
    { text: "KM/H", value: false },
    { text: String(mph), value: true },
    { text: "MPH", value: false },
  ];
  rd.save();
  rd.textAlign = "left";
  rd.textBaseline = "middle";
  rd.letterSpacing = "1px";
  // the standing's size, made smaller only if it would not fit the map's width
  let font = 11 * (view.scaleY + view.scaleX);
  const measure = () => {
    rd.font = `${font}px junk`;
    for (const piece of pieces) {
      piece.width = rd.measureText(piece.text).width;
    }
    return pieces.reduce((sum, piece) => sum + piece.width, 0);
  };
  const least = 6 * scale * (pieces.length - 1);
  let used = measure();
  if (used + least > width) {
    font *= (width - least) / used;
    used = measure();
  }
  const gap = (width - used) / (pieces.length - 1);
  let x = left;
  for (const piece of pieces) {
    rd.fillStyle = piece.value ? "#000078" : "#000000";
    rd.fillText(piece.text, x, top + (SPEED_LINE / 2) * scale);
    x += piece.width + gap;
  }
  rd.restore();
};

// From top (in pixels) down, as big as it fits above bottom with the speed line under
// it; too small to tell anything it is left out.
export const drawMinimap = (top, bottom) => {
  const scale = view.scale;
  const size = Math.min(SIZE * scale, bottom - top - SPEED_LINE * scale);
  if (!minimap.shown || track.n < 2 || size < (SIZE / 2) * scale) {
    return;
  }
  const left = LEFT * scale;
  rd.fillStyle = "rgba(10, 20, 40, 0.2)";
  rd.beginPath();
  rd.roundRect(left, top, size, size, 12 * scale);
  rd.fill();

  const inner = size - 2 * MARGIN * scale;
  const { axes, middleAcross, middleAlong, zoom } = minimap.rotates
    ? headingUpView(inner)
    : fixedView(inner);
  const toMap = (x, z) => {
    const { across, along } = onAxes(axes, x, z);
    return [
      left + size / 2 + (across - middleAcross) * zoom,
      top + size / 2 - (along - middleAlong) * zoom,
    ];
  };

  // (cars off the path may lie beyond the map: they are cut off at its edge)
  rd.save();
  rd.beginPath();
  rd.roundRect(left, top, size, size, 12 * scale);
  rd.clip();
  rd.strokeStyle = PATH;
  rd.lineWidth = 2 * scale;
  rd.lineJoin = "round";
  rd.beginPath();
  rd.moveTo(...toMap(track.x[0], track.z[0]));
  for (let i = 1; i < track.n; i++) {
    rd.lineTo(...toMap(track.x[i], track.z[i]));
  }
  rd.closePath();
  rd.stroke();
  // the start
  const [startX, startY] = toMap(track.x[0], track.z[0]);
  rd.fillStyle = "#ffffff";
  rd.fillRect(startX - 3 * scale, startY - 3 * scale, 6 * scale, 6 * scale);

  const radius = 3 * scale;
  for (let c = 0; c < game.carCount; c++) {
    if (c == game.player) {
      continue;
    }
    const [x, y] = toMap(car[c].x, car[c].z);
    const team = teamOf(c);
    const color = team == -1 ? OPPONENT : TEAM_COLORS[team];
    drawCar(x, y, radius, track.dested[c] ? WASTED : color);
    if (c == (camera.lockedCar >= 0 ? camera.lockedCar : camera.aimedCar)) {
      rd.strokeStyle = "#ffe14a";
      rd.lineWidth = 2 * scale;
      rd.beginPath();
      rd.arc(x, y, radius + 3 * scale, 0, 2 * Math.PI);
      rd.stroke();
    }
  }
  // the player's car last, on top
  const [x, y] = toMap(car[game.player].x, car[game.player].z);
  drawCar(x, y, radius + 1.5 * scale, "#000000");
  drawCar(x, y, radius + 0.5 * scale, "#ffffff");
  rd.restore();

  drawSpeed(left, top + size, size);
};
