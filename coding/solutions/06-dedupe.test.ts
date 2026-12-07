import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { dedupe, dedupeBy, dedupeStrings } from './06-dedupe.ts';

describe('dedupe', () => {
  test('keeps first occurrence and order', () => assert.deepEqual(dedupe([3, 1, 3, 2, 1]), [3, 1, 2]));
  test('empty input', () => assert.deepEqual(dedupe([]), []));
  test('no duplicates returns same values', () => assert.deepEqual(dedupe(['a', 'b']), ['a', 'b']));
  test('all duplicates collapse to one', () => assert.deepEqual(dedupe([7, 7, 7]), [7]));
  test('1 and "1" are different values', () => assert.deepEqual(dedupe<unknown>([1, '1', 1]), [1, '1']));
  test('NaN is treated as equal to NaN', () => assert.equal(dedupe([NaN, NaN]).length, 1));
  test('does not mutate the input', () => {
    const input = [1, 1, 2];
    dedupe(input);
    assert.deepEqual(input, [1, 1, 2]);
  });
  test('objects with the same content are NOT removed (compared by reference)', () => {
    assert.equal(dedupe([{ id: 1 }, { id: 1 }]).length, 2);
  });
});

describe('dedupeStrings', () => {
  test('same result as Set version', () => {
    const input = ['b', 'a', 'b', 'c', 'a'];
    assert.deepEqual(dedupeStrings(input), dedupe(input));
  });
  test('handles keys that exist on Object.prototype', () => {
    assert.deepEqual(dedupeStrings(['constructor', 'toString', 'constructor']), ['constructor', 'toString']);
  });
});

describe('dedupeBy', () => {
  test('dedupes objects by normalised key, keeps the first object', () => {
    const users = [
      { id: 1, email: 'Ana@Example.com' },
      { id: 2, email: 'bo@example.com' },
      { id: 3, email: ' ana@example.com' },
    ];
    const result = dedupeBy(users, (u) => u.email.trim().toLowerCase());
    assert.deepEqual(result.map((u) => u.id), [1, 2]);
  });
});
