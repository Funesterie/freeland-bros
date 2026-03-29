import assert from "node:assert/strict";
import {
  buildBrosTransitionPlan,
  diagnoseBrosCompatibility,
  projectBrosCubeToRgba,
  resolveBrosCube,
  rotateBrosCube
} from "../dist/index.js";

const resolution = await resolveBrosCube(
  'manifest:json:{"kind":"executable","variants":{"windows":"path:./bin/tool.exe","linux":"path:./bin/tool","default":"path:./bin/tool"}}',
  { runtime: "railway", readFiles: false }
);

assert.equal(resolution.value.kind, "executable");
assert.equal(resolution.cube.r, "executable");
assert.equal(resolution.cube.b, "railway");

const rgba = projectBrosCubeToRgba(resolution.cube);
assert.equal(rgba.length, 4);

const rotated = rotateBrosCube(resolution.cube, "forward");
assert.equal(rotated.r, resolution.cube.g);

const diagnostic = diagnoseBrosCompatibility(resolution.value, "railway");
assert.equal(diagnostic.ok, true);
assert.equal(diagnostic.plan[0].type, "noop");

const mismatchPlan = buildBrosTransitionPlan(
  { r: "executable", g: "native-binary", b: "windows", a: "incompatible" },
  "railway"
);
assert.equal(mismatchPlan.length, 2);

console.log("freeland-bros smoke test passed");
