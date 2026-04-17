import * as math from 'mathjs';

export type ColorScheme = 'rainbow' | 'thermal' | 'ocean' | 'monochrome' | 'terrain';

function preprocessExpression(expr: string): string {
  let processed = expr.trim();
  processed = processed.replace(/^[zf]\s*\(?\s*[xy]?\s*,?\s*[xy]?\s*\)?\s*=\s*/i, '');
  processed = processed.replace(/(\d)([a-zA-Z(])/g, '$1*$2');
  processed = processed.replace(/(?<![a-zA-Z])([a-zA-Z])([xyzt])(?![a-zA-Z])/g, (_, a, b) => {
    if (a === b) return a + b;
    return a + '*' + b;
  });
  processed = processed.replace(/\)\(/g, ')*(');
  processed = processed.replace(/\)(\d)/g, ')*$1');
  processed = processed.replace(/\bln\b/g, 'log');
  processed = processed.replace(/√/g, 'sqrt');
  processed = processed.replace(/π/g, 'pi');
  processed = processed.replace(/θ/g, 'theta');
  return processed;
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h * 12) % 12;
    return l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
  };
  return [f(0), f(8), f(4)];
}

function getColor(t: number, scheme: ColorScheme): [number, number, number] {
  switch (scheme) {
    case 'rainbow': {
      const hue = (1 - t) * 240;
      return hslToRgb(hue / 360, 0.85, 0.55);
    }
    case 'thermal': {
      // Black -> Red -> Yellow -> White
      if (t < 0.33) return [t * 3, 0, 0];
      if (t < 0.66) return [1, (t - 0.33) * 3, 0];
      return [1, 1, (t - 0.66) * 3];
    }
    case 'ocean': {
      // Deep blue -> Cyan -> White
      if (t < 0.5) return [0, t, 0.3 + t * 1.4];
      return [t * 2 - 1, 0.5 + t * 0.5, 1];
    }
    case 'monochrome': {
      const v = 0.15 + t * 0.75;
      return [v * 0.4, v * 0.9, v * 0.5];
    }
    case 'terrain': {
      // Deep blue -> green -> brown -> white (like topographic maps)
      if (t < 0.2) return [0, 0.1 + t * 2, 0.4 + t * 2];
      if (t < 0.45) return [0.1 + (t - 0.2) * 2, 0.5 + (t - 0.2), 0.1];
      if (t < 0.75) return [0.5 + (t - 0.45), 0.4 - (t - 0.45) * 0.5, 0.1];
      return [0.8 + (t - 0.75), 0.8 + (t - 0.75) * 0.8, 0.7 + (t - 0.75) * 1.2];
    }
    default:
      return hslToRgb((1 - t) * 240 / 360, 0.8, 0.55);
  }
}

export interface Surface3DData {
  positions: Float32Array;
  colors: Float32Array;
  indices: Uint32Array;
  zValues: number[];
  resolution: number;
  xRange: [number, number];
  yRange: [number, number];
  minZ: number;
  maxZ: number;
}

export function evaluate3DSurfaceEnhanced(
  expr: string,
  xRange: [number, number],
  yRange: [number, number],
  sliderValues: Record<string, number>,
  resolution: number = 60,
  colorScheme: ColorScheme = 'rainbow'
): Surface3DData {
  const processed = preprocessExpression(expr);
  let compiledExpr: math.EvalFunction;
  try {
    compiledExpr = math.compile(processed);
  } catch {
    return { positions: new Float32Array(0), colors: new Float32Array(0), indices: new Uint32Array(0), zValues: [], resolution, xRange, yRange, minZ: 0, maxZ: 0 };
  }

  const xStep = (xRange[1] - xRange[0]) / resolution;
  const yStep = (yRange[1] - yRange[0]) / resolution;
  const vertCount = (resolution + 1) * (resolution + 1);

  const positions = new Float32Array(vertCount * 3);
  const colors = new Float32Array(vertCount * 3);
  const indices: number[] = [];

  let minZ = Infinity, maxZ = -Infinity;
  const zValues: number[] = [];

  for (let i = 0; i <= resolution; i++) {
    for (let j = 0; j <= resolution; j++) {
      const x = xRange[0] + i * xStep;
      const y = yRange[0] + j * yStep;
      let z = 0;
      try {
        z = compiledExpr.evaluate({ x, y, ...sliderValues });
        if (typeof z !== 'number' || !isFinite(z)) z = 0;
      } catch { z = 0; }
      zValues.push(z);
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
  }

  const zRange = maxZ - minZ || 1;

  for (let i = 0; i <= resolution; i++) {
    for (let j = 0; j <= resolution; j++) {
      const idx = i * (resolution + 1) + j;
      const x = xRange[0] + i * xStep;
      const y = yRange[0] + j * yStep;
      const z = zValues[idx];

      positions[idx * 3] = x;
      positions[idx * 3 + 1] = z;
      positions[idx * 3 + 2] = y;

      const t = (z - minZ) / zRange;
      const [r, g, b] = getColor(t, colorScheme);
      colors[idx * 3] = r;
      colors[idx * 3 + 1] = g;
      colors[idx * 3 + 2] = b;
    }
  }

  for (let i = 0; i < resolution; i++) {
    for (let j = 0; j < resolution; j++) {
      const a = i * (resolution + 1) + j;
      const b = a + 1;
      const c = (i + 1) * (resolution + 1) + j;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  return { positions, colors, indices: new Uint32Array(indices), zValues, resolution, xRange, yRange, minZ, maxZ };
}

/** Generate contour lines at evenly spaced z-levels */
export function generateContourLines(
  data: Surface3DData,
  levels: number = 10
): Float32Array {
  if (data.positions.length === 0) return new Float32Array(0);
  const { zValues, resolution, xRange, yRange, minZ, maxZ } = data;
  const pts: number[] = [];
  const zStep = (maxZ - minZ) / (levels + 1);
  const xStep = (xRange[1] - xRange[0]) / resolution;
  const yStep = (yRange[1] - yRange[0]) / resolution;

  for (let l = 1; l <= levels; l++) {
    const zLevel = minZ + l * zStep;

    for (let i = 0; i < resolution; i++) {
      for (let j = 0; j < resolution; j++) {
        const idx00 = i * (resolution + 1) + j;
        const idx10 = (i + 1) * (resolution + 1) + j;
        const idx01 = i * (resolution + 1) + j + 1;
        const idx11 = (i + 1) * (resolution + 1) + j + 1;

        const z00 = zValues[idx00], z10 = zValues[idx10];
        const z01 = zValues[idx01], z11 = zValues[idx11];

        const edges: [number, number, number, number, number, number][] = [
          [i, j, z00, i + 1, j, z10],
          [i, j, z00, i, j + 1, z01],
          [i + 1, j, z10, i + 1, j + 1, z11],
          [i, j + 1, z01, i + 1, j + 1, z11],
        ];

        const crossings: [number, number, number][] = [];
        for (const [i1, j1, za, i2, j2, zb] of edges) {
          if ((za - zLevel) * (zb - zLevel) < 0) {
            const t = (zLevel - za) / (zb - za);
            const x = xRange[0] + (i1 + t * (i2 - i1)) * xStep;
            const y = yRange[0] + (j1 + t * (j2 - j1)) * yStep;
            crossings.push([x, zLevel, y]);
          }
        }

        if (crossings.length >= 2) {
          pts.push(crossings[0][0], crossings[0][1], crossings[0][2]);
          pts.push(crossings[1][0], crossings[1][1], crossings[1][2]);
        }
      }
    }
  }

  return new Float32Array(pts);
}

/** Find critical points (maxima, minima, saddle points) numerically */
export interface CriticalPoint3D {
  x: number;
  y: number;
  z: number;
  type: 'maximum' | 'minimum' | 'saddle';
}

export function findCriticalPoints3D(
  expr: string,
  xRange: [number, number],
  yRange: [number, number],
  sliderValues: Record<string, number>
): CriticalPoint3D[] {
  const processed = preprocessExpression(expr);
  let compiled: math.EvalFunction;
  try {
    compiled = math.compile(processed);
  } catch { return []; }

  const evalZ = (x: number, y: number): number => {
    try {
      const z = compiled.evaluate({ x, y, ...sliderValues });
      return typeof z === 'number' && isFinite(z) ? z : NaN;
    } catch { return NaN; }
  };

  const h = 0.01;
  const points: CriticalPoint3D[] = [];
  const step = (xRange[1] - xRange[0]) / 20;

  for (let xi = xRange[0] + step; xi < xRange[1]; xi += step) {
    for (let yi = yRange[0] + step; yi < yRange[1]; yi += step) {
      // Gradient descent to find critical point
      let x = xi, y = yi;
      for (let iter = 0; iter < 100; iter++) {
        const z = evalZ(x, y);
        const dzdx = (evalZ(x + h, y) - evalZ(x - h, y)) / (2 * h);
        const dzdy = (evalZ(x, y + h) - evalZ(x, y - h)) / (2 * h);
        if (isNaN(dzdx) || isNaN(dzdy)) break;
        if (Math.abs(dzdx) < 1e-6 && Math.abs(dzdy) < 1e-6) {
          // Found critical point - classify using Hessian
          const fxx = (evalZ(x + h, y) - 2 * z + evalZ(x - h, y)) / (h * h);
          const fyy = (evalZ(x, y + h) - 2 * z + evalZ(x, y - h)) / (h * h);
          const fxy = (evalZ(x + h, y + h) - evalZ(x + h, y - h) - evalZ(x - h, y + h) + evalZ(x - h, y - h)) / (4 * h * h);
          const D = fxx * fyy - fxy * fxy;

          let type: CriticalPoint3D['type'];
          if (D > 0 && fxx < 0) type = 'maximum';
          else if (D > 0 && fxx > 0) type = 'minimum';
          else type = 'saddle';

          if (x >= xRange[0] && x <= xRange[1] && y >= yRange[0] && y <= yRange[1]) {
            const isDup = points.some(p => Math.abs(p.x - x) < 0.1 && Math.abs(p.y - y) < 0.1);
            if (!isDup) {
              points.push({
                x: parseFloat(x.toFixed(4)),
                y: parseFloat(y.toFixed(4)),
                z: parseFloat(evalZ(x, y).toFixed(4)),
                type
              });
            }
          }
          break;
        }
        x -= dzdx * 0.1;
        y -= dzdy * 0.1;
        if (x < xRange[0] - 1 || x > xRange[1] + 1 || y < yRange[0] - 1 || y > yRange[1] + 1) break;
      }
    }
  }

  return points;
}

/** Generate cross-section points at a given plane position */
export function generateCrossSection(
  expr: string,
  axis: 'x' | 'y',
  value: number,
  range: [number, number],
  sliderValues: Record<string, number>,
  resolution: number = 200
): Float32Array {
  const processed = preprocessExpression(expr);
  let compiled: math.EvalFunction;
  try {
    compiled = math.compile(processed);
  } catch { return new Float32Array(0); }

  const pts: number[] = [];
  const step = (range[1] - range[0]) / resolution;

  for (let i = 0; i <= resolution; i++) {
    const v = range[0] + i * step;
    const scope = axis === 'x'
      ? { x: value, y: v, ...sliderValues }
      : { x: v, y: value, ...sliderValues };
    try {
      const z = compiled.evaluate(scope);
      if (typeof z === 'number' && isFinite(z)) {
        if (axis === 'x') {
          pts.push(value, z, v);
        } else {
          pts.push(v, z, value);
        }
      }
    } catch { /* skip */ }
  }

  return new Float32Array(pts);
}
