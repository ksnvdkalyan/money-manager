import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { test } from 'node:test';

// Metro looks for every .ts name before any .tsx name, so index.ts is used instead of index.android.tsx.
test('a .ts fallback never hides a .tsx platform file', () => {
  const files = new Set(readdirSync('src', { recursive: true }).map(String));
  const hidden = [...files].filter((f) => /\.(android|ios|native|web)\.tsx$/.test(f) && files.has(f.replace(/\.\w+\.tsx$/, '.ts')));
  assert.deepEqual(hidden, []);
});
