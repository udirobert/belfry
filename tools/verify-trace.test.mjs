// Regression tests for the public verifier receipt:
//   npm test
// Proves the demo trace, its published claim, and tamper rejection.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { verifyTrace, formatTraceTime, runCardText } from '../src/trace.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const DEMO_PATH = path.join(ROOT, 'demo-trace.json');
const CLI = path.join(ROOT, 'tools/verify-trace.mjs');
const demo = JSON.parse(fs.readFileSync(DEMO_PATH, 'utf8'));
const clone = () => JSON.parse(JSON.stringify(demo));

test('demo trace verifies to the published 0:29.54 crossing', () => {
  const res = verifyTrace(demo);
  assert.equal(res.ok, true);
  assert.equal(res.reason, null);
  assert.equal(formatTraceTime(res.time), '0:29.54');
  assert.equal(res.gates, 3);
  assert.equal(res.gatesTotal, 3);
  assert.equal(res.bestStreak, 2);
  assert.equal(res.steps, 3545);
  assert.equal(res.rings, 21);
  assert.equal(res.finished, true);
  assert.equal(res.hash, 'fa6a09d7edb31fce7914bdb2ce2d2a03a2fd06753483dfc1bec4f9b289697d6a');
});

test('the published claim matches the replay', () => {
  assert.deepEqual(demo.claim, {
    time: 29.542,
    gates: 3,
    bestStreak: 2,
    hash: 'fa6a09d7edb31fce7914bdb2ce2d2a03a2fd06753483dfc1bec4f9b289697d6a',
  });
  assert.equal(verifyTrace(demo).ok, true);
});

test('tampered claimed time is rejected', () => {
  const t = clone();
  t.claim.time = 27.0;
  const res = verifyTrace(t);
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'claimed time does not match replay');
  assert.ok(Math.abs(res.time - 29.541666666666668) < 1e-9); // replay is unchanged
});

test('tampered claim hash is rejected', () => {
  const t = clone();
  t.claim.hash = '0'.repeat(64);
  const res = verifyTrace(t);
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'claim hash does not match trace hash');
});

test('tampered gate count and streak are rejected', () => {
  const gates = clone();
  gates.claim.gates = 2;
  assert.equal(verifyTrace(gates).reason, 'claimed gates do not match replay');
  const streak = clone();
  streak.claim.bestStreak = 99;
  assert.equal(verifyTrace(streak).reason, 'claimed streak does not match replay');
});

test('tampered input stream does not match the published claim', () => {
  const t = clone();
  const bytes = Buffer.from(t.input, 'base64url');
  bytes[Math.floor(bytes.length / 2)] ^= 32; // flip one haul bit mid-run
  t.input = bytes.toString('base64url');
  const res = verifyTrace(t);
  assert.equal(res.ok, false);
  assert.match(res.reason, /claim hash does not match trace hash|claimed .* does not match replay/);
});

test('offline CLI exits 0 for the demo and 1 for a tampered claim', () => {
  const good = spawnSync(process.execPath, [CLI, DEMO_PATH], { encoding: 'utf8' });
  assert.equal(good.status, 0);
  assert.equal(JSON.parse(good.stdout).hash, demo.claim.hash);

  const bad = clone();
  bad.claim.time = 27.0;
  const rejected = spawnSync(process.execPath, [CLI, '-'], {
    encoding: 'utf8',
    input: JSON.stringify(bad),
  });
  assert.equal(rejected.status, 1);
  assert.equal(JSON.parse(rejected.stdout).reason, 'claimed time does not match replay');

  const card = spawnSync(process.execPath, [CLI, '--card', DEMO_PATH], { encoding: 'utf8' });
  assert.equal(card.status, 0);
  assert.match(card.stdout, /TIME 0:29\.54/);
  assert.match(card.stdout, /GATES 3\/3/);
});

test('run card text carries the verified stats', () => {
  const res = verifyTrace(demo);
  const text = runCardText({ ...res, verifyUrl: 'https://belfry.tiiny.site/verify.html' });
  assert.match(text, /TIME 0:29\.54/);
  assert.match(text, /GATES 3\/3/);
  assert.match(text, /BEST STREAK ×2/);
  assert.match(text, /REPLAY HASH fa6a09d7edb3/);
  assert.match(text, /VERIFY https:\/\/belfry\.tiiny\.site\/verify\.html/);
});
