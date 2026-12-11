import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import http from 'node:http';
import net from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import test from 'node:test';

const shellQuote = (value) => `'${value.replaceAll("'", "'\\''")}'`;

async function availablePort() {
  const probe = net.createServer();
  probe.listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const port = probe.address().port;
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

const apiPort = await availablePort();
let webPort;
do { webPort = await availablePort(); } while (webPort === apiPort);

async function until(check, description) {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    if (await check()) return;
    await delay(50);
  }
  throw new Error(`Timed out: ${description}`);
}

async function listening(port) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: '127.0.0.1', port });
    socket.on('connect', () => { socket.destroy(); resolve(true); });
    socket.on('error', () => resolve(false));
  });
}

async function fixture(t, extraEnv = {}) {
  const root = await mkdtemp(join(tmpdir(), 'roleprep-dev-'));
  for (const dir of ['scripts', 'bin', 'backend', 'node_modules/.bin']) await mkdir(join(root, dir), { recursive: true });
  // Remap the fixed development ports only in this disposable copy so tests can
  // run while the developer's real 8080/5173 services remain untouched.
  const source = await readFile(new URL('./dev.mjs', import.meta.url), 'utf8');
  await writeFile(join(root, 'scripts/dev.mjs'), source.replaceAll('8080', String(apiPort)).replaceAll('5173', String(webPort)));
  await writeFile(join(root, '.env'), `ROLEPREP_ADDR=127.0.0.1:${apiPort}\n`);
  await writeFile(join(root, 'node_modules/.bin/vite'), 'fixture');
  // Fake npm owns a real HTTP-serving grandchild, matching npm -> go run -> server.
  await writeFile(join(root, 'runner.mjs'), `
    import { spawn } from 'node:child_process';
    import { appendFileSync } from 'node:fs';
    const name = process.argv[3];
    if (name === 'dev:web' && process.env.FAIL_WEB === 'true') process.exit(7);
    const child = spawn(process.execPath, ['service.mjs', name], { stdio: 'inherit' });
    appendFileSync('pids', process.pid + '\\n' + child.pid + '\\n');
    appendFileSync('pids-' + name, process.pid + '\\n' + child.pid + '\\n');
    child.on('exit', code => process.exit(code ?? 1));
  `);
  await writeFile(join(root, 'service.mjs'), `
    import http from 'node:http';
    const server = http.createServer((req, res) => res.end('ok'));
    server.listen(process.argv[2] === 'server' ? ${apiPort} : ${webPort}, '127.0.0.1');
    process.on('SIGTERM', () => server.close());
  `);
  for (const tool of ['npm', 'go', 'cc']) {
    const body = tool === 'npm'
      ? `if [ "$1" = "--version" ]; then exit 0; fi\nexec ${shellQuote(process.execPath)} ${shellQuote(join(root, 'runner.mjs'))} "$@"\n`
      : 'exit 0\n';
    await writeFile(join(root, 'bin', tool), `#!/bin/sh\n${body}`);
    await chmod(join(root, 'bin', tool), 0o755);
  }
  const children = [];
  function run(command) {
    const child = spawn(process.execPath, ['scripts/dev.mjs', command], {
      cwd: root, env: { ...process.env, ...extraEnv, PATH: `${root}/bin:${process.env.PATH}` },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    children.push(child);
    let output = '';
    child.stdout.on('data', (chunk) => { output += chunk; });
    child.stderr.on('data', (chunk) => { output += chunk; });
    const done = once(child, 'exit').then(([code, signal]) => ({ code, signal, output }));
    return { child, done, output: () => output };
  }
  async function ready() {
    const supervisor = run('start');
    await until(() => {
      if (supervisor.child.exitCode !== null) throw new Error(supervisor.output());
      return supervisor.output().includes('[RolePrep] Ready');
    }, 'services ready');
    return supervisor;
  }
  async function pids(name) {
    try { return (await readFile(join(root, name ? `pids-${name}` : 'pids'), 'utf8')).trim().split('\n').map(Number).filter((pid) => Number.isSafeInteger(pid) && pid > 0); }
    catch (error) { if (error.code === 'ENOENT') return []; throw error; }
  }
  async function assertStopped() {
    await until(async () => !await listening(apiPort) && !await listening(webPort), 'both ports released');
    for (const pid of await pids()) {
      await until(() => {
        try { process.kill(pid, 0); return false; }
        catch (error) { if (error.code === 'ESRCH') return true; throw error; }
      }, `owned process ${pid} exited`);
    }
  }
  t.after(async () => {
    for (const child of children) if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM');
    await Promise.all(children.map((child) => child.exitCode !== null || child.signalCode !== null ? undefined : once(child, 'exit')));
    // Test-only fallback for a failed supervisor; all recorded PIDs belong to this fixture.
    for (const pid of await pids()) {
      try { process.kill(pid, 'SIGKILL'); } catch (error) { if (error.code !== 'ESRCH') throw error; }
    }
    await rm(root, { recursive: true, force: true });
  });
  return { root, run, ready, pids, assertStopped };
}

test('start/stop are idempotent, clean grandchildren, and permit restart', { timeout: 60000 }, async (t) => {
  const f = await fixture(t);
  assert.equal((await f.run('stop').done).code, 0);
  const first = await f.ready();
  assert.equal((await fetch(`http://127.0.0.1:${apiPort}/api/bootstrap`)).status, 200);
  assert.equal((await fetch(`http://127.0.0.1:${webPort}/`)).status, 200);
  const duplicate = await f.run('start').done;
  assert.equal(duplicate.code, 0);
  assert.match(duplicate.output, /Already running/);
  assert.equal((await f.run('stop').done).code, 0);
  assert.equal((await first.done).code, 0);
  await f.assertStopped();
  assert.match((await f.run('stop').done).output, /not running/);
  const second = await f.ready();
  second.child.kill('SIGINT');
  assert.equal((await second.done).code, 0);
  await f.assertStopped();
});

test('startup failure stops the sibling service', { timeout: 30000 }, async (t) => {
  const f = await fixture(t, { FAIL_WEB: 'true' });
  const result = await f.run('start').done;
  assert.equal(result.code, 1);
  assert.match(result.output, /Web exited unexpectedly/);
  await f.assertStopped();
});

test('backend edits restart only the API and preserve Vite', { timeout: 30000 }, async (t) => {
  const f = await fixture(t);
  const supervisor = await f.ready();
  const initial = await f.pids();
  const initialAPI = await f.pids('server');
  const initialWeb = await f.pids('dev:web');
  assert.equal(initial.length, 4);
  await writeFile(join(f.root, 'backend/main.go'), 'package main\n');
  await until(async () => (await f.pids()).length === 6, 'API replacement launched');
  await until(() => supervisor.output().includes('Ready: API updated.'), 'API replacement ready');
  assert.equal((await fetch(`http://127.0.0.1:${webPort}/`)).status, 200);
  // The initial Web process group survives; the API gets a new owned group.
  for (const pid of initialWeb) process.kill(pid, 0);
  for (const pid of initialAPI) assert.throws(() => process.kill(pid, 0), { code: 'ESRCH' });
  await writeFile(join(f.root, 'backend/models.json'), '{}');
  await until(async () => (await f.pids()).length === 8, 'embedded asset change restarts API');
  await until(() => listening(apiPort), 'updated API available');
  assert.equal((await f.run('stop').done).code, 0);
  assert.equal((await supervisor.done).code, 0);
  await f.assertStopped();
});

test('unexpected exit after readiness cleans the remaining process group', { timeout: 30000 }, async (t) => {
  const f = await fixture(t);
  const supervisor = await f.ready();
  const owned = await f.pids();
  assert.equal(owned.length, 4);
  process.kill(owned[0], 'SIGTERM');
  assert.equal((await supervisor.done).code, 1);
  await f.assertStopped();
});

for (const port of [apiPort, webPort]) {
  test(`occupied port ${port} is preserved`, { timeout: 30000 }, async (t) => {
    const external = http.createServer((req, res) => res.end('external'));
    external.listen(port, '127.0.0.1');
    await once(external, 'listening');
    t.after(() => new Promise((resolve) => external.close(resolve)));
    const f = await fixture(t);
    const result = await f.run('start').done;
    assert.equal(result.code, 1);
    assert.match(result.output, new RegExp(`Cannot use 127.0.0.1:${port}`));
    const response = await fetch(`http://127.0.0.1:${port}/`);
    assert.equal(await response.text(), 'external');
    assert.deepEqual(await f.pids(), []);
  });
}

test('missing setup and incompatible backend address fail before spawning', { timeout: 30000 }, async (t) => {
  const f = await fixture(t);
  await rm(join(f.root, '.env'));
  assert.match((await f.run('start').done).output, /Run npm run setup first/);
  await writeFile(join(f.root, '.env'), 'ROLEPREP_ADDR=127.0.0.1:9090\n');
  assert.match((await f.run('start').done).output, /match the Vite proxy/);
  await writeFile(join(f.root, '.env'), `ROLEPREP_ADDR=127.0.0.1:${apiPort}\n`);
  await rm(join(f.root, 'node_modules'), { recursive: true });
  assert.match((await f.run('start').done).output, /Run npm ci first/);
  assert.deepEqual(await f.pids(), []);
});
