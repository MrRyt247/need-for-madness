// The paints a car can have in a room's races besides its own (the lobby chooses one per
// player and bot). A skin is either a preset paint, by its index (the bots'): the car's
// coloured parts take the paint's hue, saturation and brightness scaled, so their shading
// stays, and grey, black and white parts (tyres, grilles, glass) stay as they are. Or it is
// the player's own colours (COLORS), chosen in the car select: the parts in the car's first
// colour take the first chosen, those in its second the second.

import { hsbToRgb, rgbToHsb } from "../classic/color.js";
import { CAR } from "../data/carStats.js";
import { hslToRgb, rgbToHsl } from "../ui/hsl.js";

// name, hue, saturation times, brightness plus and times. A skin is its index, kept in
// storage and sent to the room: new paints only ever go at the end.
const PAINTS = [
  ["Standard"],
  ["Red", 0, 1, 0, 1],
  ["Orange", 0.07, 1, 0, 1],
  ["Yellow", 0.15, 1, 0, 1],
  ["Green", 0.33, 1, 0, 1],
  ["Blue", 0.6, 1, 0, 1],
  ["Purple", 0.78, 1, 0, 1],
  ["Black", 0, 0, 0, 0.3],
  ["White", 0, 0, 0.6, 0.4],
  ["Pink", 0.92, 0.75, 0.15, 0.85],
  ["Lime", 0.25, 1, 0.1, 0.9],
  ["Cyan", 0.5, 1, 0, 1],
  ["Grey", 0, 0, 0.3, 0.4],
  ["Maroon", 0.96, 1, 0.1, 0.5],
  ["Teal", 0.48, 1, 0.1, 0.6],
  ["Dark green", 0.36, 1, 0.1, 0.45],
  ["Navy", 0.65, 1, 0.1, 0.55],
  ["Sky blue", 0.55, 0.45, 0.35, 0.65],
];
export const SKINS = PAINTS.map(([name]) => name);
// parts less saturated than this keep their colour
const GREY = 0.25;

// A player's own colours: [first, second], each null (the car's own) or [hue, saturation,
// lightness], from 0 to 1. Both the car's own is no skin of its own: 0.
const isHsl = (color) =>
  Array.isArray(color) &&
  color.length == 3 &&
  color.every((part) => Number.isFinite(part) && part >= 0 && part <= 1);

export const isColors = (skin) =>
  Array.isArray(skin) &&
  skin.length == 2 &&
  skin.every((color) => color === null || isHsl(color)) &&
  skin.some((color) => color !== null);

export const isSkin = (skin) =>
  (Number.isInteger(skin) && skin >= 0 && skin < SKINS.length) ||
  isColors(skin);

// The colours as kept and sent: 0 when both are the car's own, each part to a thousandth.
export const colorsSkin = ([first, second]) => {
  const rounded = (color) =>
    color && color.map((part) => Math.round(part * 1000) / 1000);
  const skin = [rounded(first), rounded(second)];
  return isColors(skin) ? skin : 0;
};

// A skin as text, the same for the same paint: for keys and the lobby's previews' data.
export const skinKey = (skin) =>
  isColors(skin)
    ? skin.map((color) => (color ? color.join(",") : "-")).join("/")
    : String(skin);

export const skinOfKey = (key) => {
  if (!key.includes("/")) {
    const skin = Number(key);
    return isSkin(skin) ? skin : 0;
  }
  const skin = key
    .split("/")
    .map((color) => (color == "-" ? null : color.split(",").map(Number)));
  return isColors(skin) ? skin : 0;
};

// By car type, its first and second colour, as the original's models mark the parts to
// paint (1stColor and 2ndColor in data/classic); for the three it never had, those of
// their models most of the body has.
export const CAR_COLORS = {
  [CAR.tornadoShark]: [
    [133, 186, 255],
    [255, 150, 89],
  ],
  [CAR.formula7]: [
    [255, 84, 22],
    [145, 71, 28],
  ],
  [CAR.wowCaninaro]: [
    [247, 201, 49],
    [224, 224, 66],
  ],
  [CAR.laVitaCrab]: [
    [116, 61, 198],
    [125, 138, 255],
  ],
  [CAR.nimi]: [
    [86, 179, 52],
    [206, 255, 189],
  ],
  [CAR.maxRevenge]: [
    [140, 86, 38],
    [140, 86, 37],
  ],
  [CAR.leadOxide]: [
    [63, 76, 117],
    [63, 76, 116],
  ],
  [CAR.tragdor]: [
    [250, 107, 16],
    [99, 99, 99],
  ],
  [CAR.koolKat]: [
    [103, 22, 255],
    [255, 255, 255],
  ],
  [CAR.iceCream]: [
    [209, 221, 235],
    [122, 214, 234],
  ],
  [CAR.drifterX]: [
    [255, 143, 39],
    [55, 55, 55],
  ],
  [CAR.shadowRider]: [
    [85, 98, 114],
    [127, 121, 130],
  ],
  [CAR.swordOfJustice]: [
    [67, 67, 67],
    [230, 230, 230],
  ],
  [CAR.highRider]: [
    [71, 133, 219],
    [19, 32, 66],
  ],
  [CAR.elKing]: [
    [82, 143, 168],
    [54, 93, 120],
  ],
  [CAR.mightyEight]: [
    [166, 208, 248],
    [94, 159, 255],
  ],
  [CAR.masheen]: [
    [240, 198, 87],
    [70, 70, 70],
  ],
  [CAR.radicalOne]: [
    [211, 222, 254],
    [156, 176, 217],
  ],
  [CAR.drMonstaa]: [
    [162, 171, 29],
    [217, 200, 50],
  ],
};

// The car's own first and second colour, as hue, saturation and lightness (what the car
// select's palettes start from).
const ownHsl = new Map();
export const carColors = (type) => {
  if (!ownHsl.has(type)) {
    ownHsl.set(
      type,
      (CAR_COLORS[type] ?? CAR_COLORS[CAR.tornadoShark]).map((rgb) =>
        rgbToHsl(...rgb),
      ),
    );
  }
  return ownHsl.get(type);
};

// The original's models: a polygon in exactly the car's first or second colour takes the
// chosen one (as the original painted its cars), else null.
export const paintPolygon = (rgb, type, skin) => {
  const own = CAR_COLORS[type];
  for (const k of [0, 1]) {
    if (own && skin[k] && own[k].every((channel, i) => channel == rgb[i])) {
      return hslToRgb(...skin[k]);
    }
  }
  return null;
};

// Our textures have no parts marked: a pixel takes the chosen colour of the car's colour
// it is near, its shading kept as its lightness and saturation away from that colour's.
// A grey colour (drifter's dark grey, the police car's white) only takes greys near its
// lightness; a coloured one, pixels near its hue.
const GREYISH = 0.15;
const NEAR = 0.3;

const distance = ([h, s, l], [ownH, ownS, ownL]) => {
  if (ownS < GREYISH) {
    return s < 0.2 ? Math.abs(l - ownL) * 2 : Infinity;
  }
  if (s < GREYISH) {
    return Infinity;
  }
  const hues = Math.abs(h - ownH);
  return (
    Math.min(hues, 1 - hues) * 4 +
    Math.abs(s - ownS) * 0.5 +
    Math.abs(l - ownL) * 0.3
  );
};

const within = (part) => Math.min(Math.max(part, 0), 1);

// A pixel about as near both (MAX Revenge's and Lead Oxide's two differ by one in blue)
// is the 1st colour's: the 2nd only where it is clearly nearer.
const CLEARLY = 0.03;

export const paintPixel = (rgb, type, skin) => {
  const hsl = rgbToHsl(...rgb);
  const own = carColors(type);
  const [first, second] = own.map((color) => distance(hsl, color));
  let nearest = -1;
  if (second < NEAR && (first >= NEAR || second + CLEARLY < first)) {
    nearest = 1;
  } else if (first < NEAR) {
    nearest = 0;
  }
  if (nearest == -1 || !skin[nearest]) {
    return rgb;
  }
  const [, s, l] = hsl;
  const [, ownS, ownL] = own[nearest];
  const [chosenH, chosenS, chosenL] = skin[nearest];
  return hslToRgb(
    chosenH,
    within(ownS < GREYISH ? chosenS : (chosenS * s) / ownS),
    within(chosenL + (l - ownL)),
  );
};

// A colour of a car of the type painted with skin.
export const paint = (r, g, b, skin, type) => {
  if (isColors(skin)) {
    return paintPixel([r, g, b], type, skin);
  }
  const [, saturation, brightness] = rgbToHsb(r, g, b);
  if (skin == 0 || saturation < GREY) {
    return [r, g, b];
  }
  const [, hue, timesSaturation, plus, timesBrightness] = PAINTS[skin];
  return hsbToRgb(
    hue,
    saturation * timesSaturation,
    plus + brightness * timesBrightness,
  );
};

// Paints the pixels (RGBA) of a car's texture in place, but where keep(pixels, p) says.
export const paintPixels = (pixels, skin, keep, type) => {
  for (let p = 0; p < pixels.length; p += 4) {
    if (!keep(pixels, p)) {
      const [r, g, b] = paint(
        pixels[p],
        pixels[p + 1],
        pixels[p + 2],
        skin,
        type,
      );
      pixels[p] = r;
      pixels[p + 1] = g;
      pixels[p + 2] = b;
    }
  }
  return pixels;
};
