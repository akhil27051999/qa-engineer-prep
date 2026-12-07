import { isMain, readInput } from './lib/cli.ts';

export interface RangeSpec {
  min: number;
  max: number;
  /** Smallest meaningful change: 1 for whole numbers, 0.01 for money. */
  step?: number;
  /** 2-value BVA: each boundary and its outside neighbour. 3-value adds the inside neighbour. */
  mode?: 'two-value' | 'three-value';
  /** Adds one typical value from the middle of the range. */
  includeNominal?: boolean;
}

export interface BoundaryCases {
  valid: number[];
  invalid: number[];
}

/** Number of decimal places in step, so 0.1 + 0.2 style float noise can be rounded away. */
function decimalsOf(step: number): number {
  const text = String(step);
  if (text.includes('e-')) return Number(text.split('e-')[1]);
  return text.includes('.') ? text.split('.')[1].length : 0;
}

export function boundaryValues(spec: RangeSpec): BoundaryCases {
  const { min, max, step = 1, mode = 'three-value', includeNominal = true } = spec;
  if (![min, max, step].every(Number.isFinite)) throw new RangeError('min, max and step must be finite numbers');
  if (step <= 0) throw new RangeError('step must be > 0');
  if (min > max) throw new RangeError(`min (${min}) must be <= max (${max})`);

  const d = decimalsOf(step);
  const round = (x: number) => Number(x.toFixed(d));
  const inRange = (x: number) => x >= min && x <= max;

  const candidates = [min, max];
  if (mode === 'three-value') candidates.push(round(min + step), round(max - step));
  if (includeNominal) candidates.push(round(min + Math.floor((max - min) / step / 2) * step));

  const valid = [...new Set(candidates.filter(inRange))].sort((a, b) => a - b);
  const invalid = [round(min - step), round(max + step)];
  return { valid, invalid };
}

if (isMain(import.meta.url)) {
  const { text } = readInput('samples/17-fields.json');
  const fields = JSON.parse(text) as Array<RangeSpec & { field: string }>;
  for (const { field, ...spec } of fields) {
    const { valid, invalid } = boundaryValues(spec);
    console.log(`${field.padEnd(12)} [${spec.min}..${spec.max}] step ${spec.step ?? 1}`);
    console.log(`  valid:   ${valid.join(', ')}`);
    console.log(`  invalid: ${invalid.join(', ')}`);
  }
}
