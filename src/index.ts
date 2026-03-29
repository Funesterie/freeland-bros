import {
  adaptFreelandValue,
  resolveFreelandValue,
  toFreelandCube,
  type FreelandResolveOptions,
  type FreelandRuntime,
  type FreelandValue
} from "freeland";
import { cubeToRgba, type MorphCube, type RgbaTuple } from "@funeste38/morphing";

export type BrosCube = MorphCube<string>;
export type BrosRotationAxis = "forward" | "backward" | "kind-format" | "runtime-state";

export interface BrosResolution {
  value: FreelandValue;
  cube: BrosCube;
  rgba: RgbaTuple;
}

export interface BrosTransitionStep {
  type: "retarget-runtime" | "change-state" | "change-format" | "noop";
  from: string;
  to: string;
  reason: string;
}

export interface BrosDiagnostic {
  ok: boolean;
  summary: string;
  issues: string[];
  cube: BrosCube;
  rgba: RgbaTuple;
  targetRuntime: FreelandRuntime;
  plan: BrosTransitionStep[];
}

function normalizeCube(cube: MorphCube<string | number>): BrosCube {
  return {
    r: String(cube.r),
    g: String(cube.g),
    b: String(cube.b),
    a: String(cube.a)
  };
}

export function brosCubeFromValue(
  value: FreelandValue,
  runtime: FreelandRuntime = value.runtime || "node"
): BrosCube {
  return normalizeCube(toFreelandCube(value, runtime));
}

export async function resolveBrosCube(
  input: unknown,
  options?: FreelandResolveOptions
): Promise<BrosResolution> {
  const value = await resolveFreelandValue(input, options);
  const cube = brosCubeFromValue(value, value.runtime || options?.runtime || "node");
  return {
    value,
    cube,
    rgba: projectBrosCubeToRgba(cube)
  };
}

export function projectBrosCubeToRgba(cube: BrosCube): RgbaTuple {
  return cubeToRgba(cube);
}

export function rotateBrosCube(cube: BrosCube, axis: BrosRotationAxis, turns = 1): BrosCube {
  const normalizedTurns = ((turns % 4) + 4) % 4;
  let current = { ...cube };

  for (let i = 0; i < normalizedTurns; i += 1) {
    if (axis === "forward") {
      current = { r: current.g, g: current.b, b: current.a, a: current.r };
      continue;
    }
    if (axis === "backward") {
      current = { r: current.a, g: current.r, b: current.g, a: current.b };
      continue;
    }
    if (axis === "kind-format") {
      current = { r: current.g, g: current.r, b: current.b, a: current.a };
      continue;
    }
    current = { r: current.r, g: current.g, b: current.a, a: current.b };
  }

  return current;
}

export function buildBrosTransitionPlan(
  valueOrCube: FreelandValue | BrosCube,
  targetRuntime: FreelandRuntime
): BrosTransitionStep[] {
  const cube = "kind" in valueOrCube ? brosCubeFromValue(valueOrCube, valueOrCube.runtime || targetRuntime) : valueOrCube;
  const plan: BrosTransitionStep[] = [];

  if (cube.b !== targetRuntime) {
    plan.push({
      type: "retarget-runtime",
      from: cube.b,
      to: targetRuntime,
      reason: "Runtime axis must match the target deployment environment."
    });
  }

  if (cube.a === "incompatible") {
    plan.push({
      type: "change-state",
      from: "incompatible",
      to: "compatible",
      reason: "The value needs a compatible variant or adapter before use."
    });
  }

  if (plan.length === 0) {
    plan.push({
      type: "noop",
      from: cube.a,
      to: cube.a,
      reason: "The cube is already aligned with the requested runtime."
    });
  }

  return plan;
}

export function diagnoseBrosCompatibility(
  valueOrCube: FreelandValue | BrosCube,
  targetRuntime: FreelandRuntime
): BrosDiagnostic {
  const cube = "kind" in valueOrCube ? brosCubeFromValue(valueOrCube, valueOrCube.runtime || targetRuntime) : valueOrCube;
  const plan = buildBrosTransitionPlan(cube, targetRuntime);
  const issues: string[] = [];

  if (cube.b !== targetRuntime) {
    issues.push(`runtime mismatch: ${cube.b} -> ${targetRuntime}`);
  }
  if (cube.a === "incompatible") {
    issues.push("cube state is incompatible");
  }

  return {
    ok: issues.length === 0,
    summary: issues.length === 0
      ? `Cube ready for ${targetRuntime}.`
      : `Cube needs ${issues.length} adjustment(s) for ${targetRuntime}.`,
    issues,
    cube,
    rgba: projectBrosCubeToRgba(cube),
    targetRuntime,
    plan
  };
}

export async function retargetBrosValue(
  value: FreelandValue,
  targetRuntime: FreelandRuntime,
  options?: FreelandResolveOptions
): Promise<BrosResolution> {
  const adapted = await adaptFreelandValue(value, targetRuntime, options);
  const cube = brosCubeFromValue(adapted, targetRuntime);
  return {
    value: adapted,
    cube,
    rgba: projectBrosCubeToRgba(cube)
  };
}
