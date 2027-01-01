#!/usr/bin/env node
// Offline Bellwake run scorer:
//   node tools/verify-trace.mjs trace.json
//   cat trace.json | node tools/verify-trace.mjs -
//   node tools/verify-trace.mjs --card trace.json
import fs from 'node:fs';
import { verifyTrace, decodeTraceParam, runCardText } from '../src/trace.js';

const args = process.argv.slice(2);
const card = args.includes('--card');
const inputPath = args.find(a => !a.startsWith('--'));

function fail(msg) {
  console.error(msg);
  process.exit(2);
}

if (!inputPath) {
  fail('usage: verify-trace.mjs [--card] <trace.json | ->');
}

let text;
try {
  text = inputPath === '-' ? fs.readFileSync(0, 'utf8') : fs.readFileSync(inputPath, 'utf8');
} catch (e) {
  fail('could not read trace: ' + e.message);
}

let trace;
try {
  const trimmed = text.trim();
  trace = trimmed.startsWith('{') ? JSON.parse(trimmed) : decodeTraceParam(trimmed);
} catch (e) {
  fail('could not parse trace: ' + e.message);
}

const res = verifyTrace(trace);
if (card) {
  if (!res.ok) fail(runCardText({ ...res, verifyUrl: '' }) + '\nINVALID: ' + res.reason);
  console.log(runCardText({ ...res, verifyUrl: '' }));
  process.exit(0);
}
console.log(JSON.stringify(res, null, 2));
process.exit(res.ok ? 0 : 1);
