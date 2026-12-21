import test from 'node:test';
import assert from 'node:assert/strict';
import { parseScoreInput } from './scoreInput.js';

test('empty score fields are confirmed as zero', () => {
  for (const [input, expected] of [
    [['3', ''], [3, 0]],
    [['', '3'], [0, 3]],
    [['', ''], [0, 0]],
    [['0', ''], [0, 0]],
    [['0', '99'], [0, 99]],
  ]) {
    assert.deepEqual(input.map(parseScoreInput), expected);
  }
});

test('invalid scores do not become zero or get truncated', () => {
  for (const input of ['-1', '1.5', '3a', '1e1', ' ', '100', undefined]) {
    assert.ok(Number.isNaN(parseScoreInput(input)));
  }
});
