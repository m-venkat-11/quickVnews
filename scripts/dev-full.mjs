/**
 * dev-full.mjs — Starts the Next.js dev server and the live auto-ingest
 * background scheduler side-by-side.
 */
import { spawn } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');

function spawnProcess(label, cmd, args) {
  const proc = spawn(cmd, args, {
    cwd: root,
    stdio: 'pipe',
    env: { ...process.env },
  });

  proc.stdout.on('data', (data) => {
    for (const line of data.toString().split('\n').filter(Boolean)) {
      console.log(`[${label}] ${line}`);
    }
  });

  proc.stderr.on('data', (data) => {
    for (const line of data.toString().split('\n').filter(Boolean)) {
      console.error(`[${label}] ${line}`);
    }
  });

  proc.on('exit', (code) => {
    console.log(`[${label}] Exited with code ${code}`);
  });

  return proc;
}

console.log('============================================================');
console.log('  MERIDIAN BRIEF — Full Development Mode');
console.log('  Next.js server + dynamic live feed scheduler');
console.log('============================================================\n');

const devServer = spawnProcess('APP', 'node', ['node_modules/next/dist/bin/next', 'dev', '-p', '3210']);
const scheduler = spawnProcess('SYNC', 'node', ['scripts/auto-ingest.mjs']);

function cleanup() {
  console.log('\n[MAIN] Shutting down...');
  devServer.kill();
  scheduler.kill();
  process.exit(0);
}

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
process.on('exit', cleanup);
