// Which parts of each car's model (data/3D/carN.r3d) are its 1st and its 2nd colour, as
// the original's model of it (data/classic, its 1stColor and 2ndColor) marks them, for the
// modern look's paint (see src/render/skins.js): each triangle takes the role of the
// original's polygon it lies on, found by where it lies (the models were made apart, alike
// in shape). Writes src/data/carParts.js.
// usage: npx vite-node tools/classic/carParts.mjs (vite-node: the car data is JSON
// imported as Vite does)
import { readFileSync, writeFileSync } from "node:fs";
import { parseRad } from "../../src/classic/rad.js";
import { CAR_FILES } from "../../src/classic/cars.js";
import { parseModel } from "../../src/data/modelFormat.js";
import { CAR_COLORS } from "../../src/render/skins.js";

const root = new URL("../../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");

// a triangle further than this from every polygon (the original's units) takes no colour
const FAR = 12;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

// How far point p is from a (flat, convex enough) polygon: from its plane, and how far
// outside its edges it falls in that plane.
const distanceTo = (p, points) => {
  let normal = [0, 0, 0];
  for (let i = 1; i < points.length - 1; i++) {
    const n = cross(sub(points[i], points[0]), sub(points[i + 1], points[0]));
    normal = [normal[0] + n[0], normal[1] + n[1], normal[2] + n[2]];
  }
  const length = Math.hypot(...normal);
  if (length == 0) {
    return Infinity;
  }
  normal = normal.map((value) => value / length);
  const off = dot(sub(p, points[0]), normal);
  const onPlane = p.map((value, k) => value - off * normal[k]);
  // outside: the most it falls beyond an edge (edges wound either way)
  let beyond = [0, 0];
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const inward = cross(normal, sub(b, a));
    const inwardLength = Math.hypot(...inward) || 1;
    const by = dot(sub(onPlane, a), inward) / inwardLength;
    beyond = [Math.max(beyond[0], -by), Math.max(beyond[1], by)];
  }
  return Math.hypot(off, Math.min(...beyond));
};

const scaleOf = (model, command) => {
  const directive = model.directives.find((d) => d.command == command);
  return directive ? parseFloat(directive.value) : 1;
};

// The roles of a car's triangles: "1" its 1st colour, "2" its 2nd, "0" neither.
const partsOf = (type) => {
  const model = parseModel(read(`public/data/3D/car${type}.r3d`));
  const rad = parseRad(read(`public/data/classic/${CAR_FILES[type]}.rad`));
  const [first, second] = CAR_COLORS[type].map((rgb) => rgb.join());
  const polys = rad.polys
    .filter((poly) => !poly.glass && poly.points.length >= 3)
    .map((poly) => ({
      points: poly.points,
      role:
        poly.color.join() == first
          ? "1"
          : poly.color.join() == second
            ? "2"
            : "0",
    }));
  const scale = scaleOf(model, "scale");
  const scaleX = scaleOf(model, "Xscale");
  const { vertices, triangles } = model;
  // (as tools/classic/carToRad.mjs: ten times ours, y the other way; x either way, the one
  // that fits)
  const corner = (k, flip) => [
    flip * 10 * vertices[k * 3] * scale * scaleX,
    -10 * vertices[k * 3 + 1] * scale,
    10 * vertices[k * 3 + 2] * scale,
  ];
  const fit = (flip) => {
    let total = 0;
    const roles = [];
    for (let t = 0; t < triangles.length; t += 9) {
      const corners = [t, t + 3, t + 6].map((i) => corner(triangles[i], flip));
      const middle = [0, 1, 2].map(
        (axis) => (corners[0][axis] + corners[1][axis] + corners[2][axis]) / 3,
      );
      let nearest = null;
      let nearestBy = Infinity;
      for (const poly of polys) {
        const by = distanceTo(middle, poly.points);
        if (by < nearestBy) {
          nearest = poly;
          nearestBy = by;
        }
      }
      total += Math.min(nearestBy, FAR);
      roles.push(nearest && nearestBy < FAR ? nearest.role : "0");
    }
    return { total, roles: roles.join("") };
  };
  const [plain, flipped] = [fit(1), fit(-1)];
  const best = plain.total <= flipped.total ? plain : flipped;
  const count = (role) => best.roles.split(role).length - 1;
  console.log(
    `${type} ${CAR_FILES[type]}: ${count("1")} 1st, ${count("2")} 2nd, ${count("0")} other` +
      ` (off by ${(best.total / (triangles.length / 9)).toFixed(1)} on average)`,
  );
  return best.roles;
};

const parts = Object.keys(CAR_FILES)
  .map(Number)
  .sort((a, b) => a - b)
  .map(partsOf);

writeFileSync(
  new URL("src/data/carParts.js", root),
  "// Which triangles of each car's model (data/3D/carN.r3d, in their order) are its 1st\n" +
    '// colour ("1"), its 2nd ("2") or neither ("0"), by car type, as the original\'s models\n' +
    "// mark them. Made by tools/classic/carParts.mjs.\n\n" +
    `export const CAR_PARTS = [\n${parts.map((roles) => `  "${roles}",`).join("\n")}\n];\n`,
);
