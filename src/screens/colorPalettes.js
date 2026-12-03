// The lobby's car select paints the car: two palettes, the car's 1st colour beside Prev
// and its 2nd beside Next, under the strength bars. Each has a hue bar and a lightness
// bar standing (dragged up and down), an intensity bar lying (its saturation, dragged
// sideways) and a Reset. A car shows its own colours until a palette of it is changed;
// then it keeps those, the next car and the one before showing theirs, until Reset (as a
// field its user changed). They change the colours menu.lobbyCar holds by car, which the
// lobby keeps with OK (see ui/multiplayerMenu.js).

import { t } from "../core/language.js";
import { pointer } from "../input/pointer.js";
import { texturePartColors } from "../render/generated.js";
import { LOOK, look } from "../render/look.js";
import { carColors } from "../render/skins.js";
import { cssRgb, hslToRgb } from "../ui/color.js";
import { rd, view } from "../ui/view.js";
import { BUTTON, buttons, drawButton, fillRoundedRect } from "../ui/widgets.js";

// a palette, in units of view.scale: its panel, and where its parts are in it
const WIDTH = 120;
const HEIGHT = 275;
const BAR = 22;
const BARS_TOP = 62;
const BARS_HEIGHT = 150;
const HUE_X = 22;
const LIGHT_X = WIDTH - HUE_X - BAR;
const INTENSITY_TOP = 235;
const INTENSITY_HEIGHT = 22;

const PART = { hue: 0, light: 1, intensity: 2 };
// button ids of the palettes' parts (the car select's own buttons are 1 to 9)
const ID = 20;

// the part being dragged: its palette (0 or 1), the part and the pointer dragging it
let dragging = null;
// whether a pointer was down the last tick: a drag starts only where it goes down
let wasDown = false;

// The colour a palette shows: the one the car was given, else its own.
// (the car's own: in the modern look what its texture's part has, in the classic its
// model's colour)
const shownColor = (colors, k, type) =>
  colors[k] ??
  (look.current == LOOK.modern ? texturePartColors(type)?.[k] : null) ??
  carColors(type)[k];

// Each part's area on the screen, in pixels, of the palette at x, y.
const areas = (x, y) => {
  const s = view.scale;
  return [
    [x + HUE_X * s, y + BARS_TOP * s, BAR * s, BARS_HEIGHT * s],
    [x + LIGHT_X * s, y + BARS_TOP * s, BAR * s, BARS_HEIGHT * s],
    [
      x + HUE_X * s,
      y + INTENSITY_TOP * s,
      (WIDTH - 2 * HUE_X) * s,
      INTENSITY_HEIGHT * s,
    ],
  ];
};

const inside = (px, py, [ax, ay, aw, ah], margin) =>
  px > ax - margin &&
  px < ax + aw + margin &&
  py > ay - margin &&
  py < ay + ah + margin;

const within = (value) => Math.min(Math.max(value, 0), 1);

// The colour with the part dragged to the pointer at px, py.
const dragged = ([h, s, l], part, [ax, ay, aw, ah], px, py) => {
  if (part == PART.hue) {
    return [within((py - ay) / ah), s, l];
  }
  if (part == PART.light) {
    return [h, s, within(1 - (py - ay) / ah)];
  }
  return [h, within((px - ax) / aw), l];
};

// Starts, follows and ends dragging a part of either palette.
const drag = (colors, type, places) => {
  const count = Math.max(pointer.count, 1);
  if (!pointer.down) {
    dragging = null;
    wasDown = false;
    return;
  }
  if (!dragging && !wasDown) {
    for (let i = 0; i < count && !dragging; i++) {
      places.forEach(([x, y], k) => {
        areas(x, y).forEach((area, part) => {
          if (
            !dragging &&
            inside(pointer.x[i], pointer.y[i], area, 6 * view.scale)
          ) {
            dragging = { palette: k, part, pointer: i };
          }
        });
      });
    }
  }
  wasDown = true;
  if (!dragging || dragging.pointer >= count) {
    return;
  }
  const { palette, part, pointer: i } = dragging;
  // (no button under the finger takes the press meanwhile)
  buttons.pressedBy[i] = ID + palette;
  const [x, y] = places[palette];
  colors[palette] = dragged(
    shownColor(colors, palette, type),
    part,
    areas(x, y)[part],
    pointer.x[i],
    pointer.y[i],
  );
};

// A small triangle beside a bar pointing at the value: at x, y, pointing left (-1), right
// (1) or up (0, under a lying bar).
const marker = (x, y, pointing) => {
  const size = 7 * view.scale;
  rd.beginPath();
  if (pointing == 0) {
    rd.moveTo(x, y);
    rd.lineTo(x - size, y + size * 1.4);
    rd.lineTo(x + size, y + size * 1.4);
  } else {
    rd.moveTo(x, y);
    rd.lineTo(x - pointing * size * 1.4, y - size);
    rd.lineTo(x - pointing * size * 1.4, y + size);
  }
  rd.closePath();
  rd.fillStyle = "#FFFFFF";
  rd.strokeStyle = "#00284A";
  rd.lineWidth = 2 * view.scale;
  rd.fill();
  rd.stroke();
};

const label = (text, x, y, align) => {
  rd.textAlign = align;
  rd.strokeStyle = "#00284A";
  rd.lineWidth = 5 * view.scale;
  rd.strokeText(text, x, y);
  rd.fillStyle = "#A3D5FF";
  rd.fillText(text, x, y);
};

// The sun over the lightness bar, as the original's palettes have it.
const sun = (x, y) => {
  const r = 4 * view.scale;
  rd.strokeStyle = "#A3D5FF";
  rd.fillStyle = "#A3D5FF";
  rd.lineWidth = 1.5 * view.scale;
  rd.beginPath();
  rd.arc(x, y, r, 0, Math.PI * 2);
  rd.fill();
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    rd.beginPath();
    rd.moveTo(x + Math.cos(a) * r * 1.6, y + Math.sin(a) * r * 1.6);
    rd.lineTo(x + Math.cos(a) * r * 2.4, y + Math.sin(a) * r * 2.4);
    rd.stroke();
  }
};

const frame = ([ax, ay, aw, ah]) => {
  rd.strokeStyle = "#29C2F0";
  rd.lineWidth = 2 * view.scale;
  rd.strokeRect(ax, ay, aw, ah);
};

const drawPalette = (x, y, title, [h, s, l]) => {
  const scale = view.scale;
  rd.fillStyle = "rgba(0, 16, 40, 0.72)";
  fillRoundedRect(x, y, WIDTH * scale, HEIGHT * scale, 12 * scale);
  rd.strokeStyle = "#29C2F0";
  rd.lineWidth = 2 * scale;
  rd.stroke();
  rd.letterSpacing = "1px";
  rd.textBaseline = "middle";
  rd.font = "" + 9 * (view.scaleY + view.scaleX) + "px junk";
  label(title, x + (WIDTH / 2) * scale, y + 18 * scale, "center");
  rd.font = "" + 6.5 * (view.scaleY + view.scaleX) + "px junk";
  label(t("Hue"), x + (HUE_X + BAR / 2) * scale, y + 48 * scale, "center");
  sun(x + (LIGHT_X + BAR / 2) * scale, y + 48 * scale);
  const [hue, light, intensity] = areas(x, y);
  // the hue: red at the top, round the rainbow to red at the bottom
  const hues = rd.createLinearGradient(0, hue[1], 0, hue[1] + hue[3]);
  for (let k = 0; k <= 6; k++) {
    hues.addColorStop(k / 6, cssRgb(hslToRgb(k / 6, 1, 0.5)));
  }
  rd.fillStyle = hues;
  rd.fillRect(...hue);
  frame(hue);
  marker(hue[0] + hue[2] + 2 * scale, hue[1] + h * hue[3], -1);
  // the lightness: white at the top, the colour in the middle, black at the bottom
  const lights = rd.createLinearGradient(0, light[1], 0, light[1] + light[3]);
  lights.addColorStop(0, "#FFFFFF");
  lights.addColorStop(0.5, cssRgb(hslToRgb(h, s, 0.5)));
  lights.addColorStop(1, "#000000");
  rd.fillStyle = lights;
  rd.fillRect(...light);
  frame(light);
  marker(light[0] + light[2] + 2 * scale, light[1] + (1 - l) * light[3], -1);
  // the intensity: grey on the left, the full colour on the right
  label(t("Intensity"), intensity[0], intensity[1] - 12 * scale, "left");
  const intensities = rd.createLinearGradient(
    intensity[0],
    0,
    intensity[0] + intensity[2],
    0,
  );
  intensities.addColorStop(0, cssRgb(hslToRgb(h, 0, l)));
  intensities.addColorStop(1, cssRgb(hslToRgb(h, 1, l)));
  rd.fillStyle = intensities;
  rd.fillRect(...intensity);
  frame(intensity);
  marker(
    intensity[0] + s * intensity[2],
    intensity[1] + intensity[3] + 2 * scale,
    0,
  );
};

const resetButton = (id, x, y) =>
  drawButton({
    id,
    x: x + (WIDTH / 2) * view.scale,
    y: y + (HEIGHT + 10) * view.scale,
    width: 60,
    height: 26,
    faceTop: "#4B00F6",
    faceBottom: "#CB81FF",
    shadowTop: "#0600F6",
    shadowBottom: "#5700F6",
    layout: BUTTON.textOnly,
    text: "Reset",
    fontSize: 8,
    textOpacity: 0.9,
    image: null,
    imageOpacity: 0,
    pulsing: false,
  });

// The two palettes for a tick: the 1st colour's right of Prev, the 2nd's left of Next
// (left and right: the screen's middle part, as the car select lays out its buttons).
export const drawColorPalettes = (colors, type, left, right) => {
  const y = 315 * view.scaleY;
  const places = [
    [left + 230 * view.scale, y],
    [right - (230 + WIDTH) * view.scale, y],
  ];
  drag(colors, type, places);
  places.forEach(([x, py], k) => {
    drawPalette(
      x,
      py,
      t(k == 0 ? "1st Colour" : "2nd Colour"),
      shownColor(colors, k, type),
    );
    if (resetButton(ID + 2 + k, x, py)) {
      colors[k] = null;
    }
  });
};
