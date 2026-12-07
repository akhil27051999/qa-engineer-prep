import { isMain, readInput } from './lib/cli.ts';

export type Nested<T> = T | Nested<T>[];

/** Flattens nested arrays up to `depth` levels (default: all), without Array.prototype.flat. */
export function flattenArray<T>(input: readonly Nested<T>[], depth = Infinity): Nested<T>[] {
  if (depth < 0) throw new RangeError('depth must be >= 0');
  const out: Nested<T>[] = [];
  for (const item of input) {
    if (Array.isArray(item) && depth > 0) out.push(...flattenArray(item, depth - 1));
    else out.push(item);
  }
  return out;
}

/** Iterative version with an explicit stack, so very deep input cannot overflow the call stack. */
export function flattenArrayDeep<T>(input: readonly Nested<T>[]): T[] {
  const stack: Nested<T>[] = [...input].reverse();
  const out: T[] = [];
  while (stack.length > 0) {
    const item = stack.pop() as Nested<T>;
    if (Array.isArray(item)) {
      for (let i = item.length - 1; i >= 0; i--) stack.push(item[i]);
    } else {
      out.push(item);
    }
  }
  return out;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) && !(value instanceof Date);
}

/**
 * Turns a nested object into one level of path keys, e.g. { order: { items: [{ sku: 'A1' }] } }
 * becomes { 'order.items[0].sku': 'A1' }. Empty objects and arrays are kept as leaf values so no
 * information is lost. Throws on circular references instead of looping forever.
 */
export function flattenObject(input: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const inProgress = new Set<object>();

  const walk = (value: unknown, path: string): void => {
    const isArr = Array.isArray(value);
    if (!isArr && !isPlainObject(value)) {
      out[path] = value;
      return;
    }
    const entries: Array<[string, unknown]> = isArr
      ? (value as unknown[]).map((v, i) => [`[${i}]`, v])
      : Object.entries(value as Record<string, unknown>).map(([k, v]) => [path ? `.${k}` : k, v]);
    if (entries.length === 0) {
      if (path) out[path] = isArr ? [] : {};
      return;
    }
    if (inProgress.has(value as object)) throw new TypeError(`circular reference at "${path}"`);
    inProgress.add(value as object);
    for (const [suffix, child] of entries) walk(child, path + suffix);
    inProgress.delete(value as object);
  };

  walk(input, '');
  return out;
}

if (isMain(import.meta.url)) {
  const { text } = readInput('samples/10-nested.json');
  const { array, object } = JSON.parse(text) as { array: Nested<number>[]; object: Record<string, unknown> };
  console.log(`array:            ${JSON.stringify(array)}`);
  console.log(`flatten depth 1:  ${JSON.stringify(flattenArray(array, 1))}`);
  console.log(`flatten all:      ${JSON.stringify(flattenArrayDeep(array))}`);
  console.log('flattenObject:');
  for (const [path, value] of Object.entries(flattenObject(object))) {
    console.log(`  ${path} = ${JSON.stringify(value)}`);
  }
}
