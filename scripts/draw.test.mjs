import assert from 'node:assert/strict'
import test from 'node:test'
import { streaks } from './draw.mjs'

const list = (...counts) => counts.map((count) => ({ count }))

test('counts the running and the longest streak', () => {
  assert.deepEqual(streaks(list(1, 2, 3, 0, 4, 5)), { current: 2, longest: 3 })
})
test('a quiet today keeps the streak, a quiet yesterday ends it', () => {
  assert.deepEqual(streaks(list(1, 1, 0)), { current: 2, longest: 2 })
  assert.deepEqual(streaks(list(1, 1, 0, 0)), { current: 0, longest: 2 })
})
test('no contributions at all', () => {
  assert.deepEqual(streaks(list(0, 0)), { current: 0, longest: 0 })
  assert.deepEqual(streaks([]), { current: 0, longest: 0 })
})
