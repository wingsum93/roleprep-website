import { spawn, spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, realpathSync, unlinkSync, watch } from 'node:fs';
import net from 'node:net';
import { dirname, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = realpathSync(join(dirname(fileURLToPath(import.meta.url)), '..'));
const socketPath = join(root, '.cache', 'roleprep-dev.sock');
const command = process.argv[2];
const log = (message) => console.log(`[RolePrep] ${message}`);

function request(message) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection(socketPath);
    let response = '';
    socket.setTimeout(15000, () => socket.destroy(new Error('Dev task did not respond.')));
    socket.on('connect', () => socket.write(`${message}\n`));
    socket.on('data', (chunk) => { response += chunk; });
    socket.on('end', () => resolve(response.trim()));
    socket.on('error', reject);
  });
}

function absent(error) {
  return error.code === 'ENOENT' || error.code === 'ECONNREFUSED';
}

async function listen(server) {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(socketPath, () => {
      server.off('error', reject);
      resolve();
    });
  });
}

async function claimSocket(server) {
  mkdirSync(join(root, '.cache'), { recursive: true });
  try {
    await listen(server);
    return true;
  } catch (error) {
    if (error.code !== 'EADDRINUSE') throw error;
  }
  try {
    log(`Already running. ${await request('status')}`);
    return false;
  } catch (error) {
    if (!absent(error)) throw error;
  }
  // Only remove a stale socket, never a regular file at the control path.
  if (!lstatSync(socketPath).isSocket()) throw new Error(`Control path is not a socket: ${socketPath}`);
  unlinkSync(socketPath);
  await listen(server);
  return true;
}

async function checkPort(port) {
  const probe = net.createServer();
  try {
    await new Promise((resolve, reject) => {
      probe.once('error', reject);
      probe.listen(port, '127.0.0.1', resolve);
    });
  } catch (error) {
    throw new Error(`Cannot use 127.0.0.1:${port} (${error.code}). Stop its existing service or free the port first.`);
  }
  await new Promise((resolve) => probe.close(resolve));
}

async function preflight() {
  if (process.platform === 'win32') throw new Error('These dev tasks require macOS or Linux process groups.');
  if (Number(process.versions.node.split('.')[0]) < 24) throw new Error('Node.js 24+ is required.');
  for (const tool of ['npm', 'go', 'cc']) {
    const result = spawnSync(tool, [tool === 'go' ? 'version' : '--version'], { cwd: root, stdio: 'ignore' });
    if (result.error || result.status !== 0) throw new Error(`${tool} is missing from PATH. See README setup requirements.`);
  }
  if (!existsSync(join(root, '.env'))) throw new Error('Missing .env. Run npm run setup first.');
  if (!existsSync(join(root, 'node_modules', '.bin', 'vite'))) throw new Error('Missing dependencies. Run npm ci first.');
  // Match server.sh shell semantics without reading or printing credentials.
  const config = spawnSync('/bin/sh', ['-c', 'set -a; . ./.env || exit; printf "%s" "${ROLEPREP_ADDR:-127.0.0.1:8080}"'], {
    cwd: root, encoding: 'utf8',
  });
  if (config.status !== 0) throw new Error('Cannot load .env. Check its shell syntax.');
  if (config.stdout !== '127.0.0.1:8080') throw new Error('Set ROLEPREP_ADDR=127.0.0.1:8080 in .env to match the Vite proxy.');
  await checkPort(8080);
  await checkPort(5173);
}

function signalGroup(pid, signal) {
  try { process.kill(-pid, signal); }
  catch (error) { if (error.code !== 'ESRCH') throw error; }
}

function groupAlive(pid) {
  try { process.kill(-pid, 0); return true; }
  catch (error) { if (error.code === 'ESRCH') return false; throw error; }
}

async function start() {
  const children = [];
  const retiring = new Set();
  let apiChild;
  let watcher;
  let restartTimer;
  let restartPending = false;
  let restarting = false;
  let shutdown;
  let status = 'Starting dev services.';
  const server = net.createServer((socket) => {
    socket.setEncoding('utf8');
    socket.setTimeout(15000, () => socket.destroy());
    socket.on('error', () => {});
    let input = '';
    socket.on('data', (chunk) => {
      input += chunk;
      if (!input.includes('\n')) return;
      socket.removeAllListeners('data');
      if (input.trim() === 'stop') {
        void stop(0).then(() => socket.end('Stopped dev services.\n'));
      } else {
        socket.end(`${status}\n`);
      }
    });
  });

  async function stop(code) {
    if (shutdown) return shutdown;
    status = 'Stopping dev services.';
    process.exitCode = code;
    shutdown = (async () => {
      watcher?.close();
      clearTimeout(restartTimer);
      for (const child of children) if (child.pid) signalGroup(child.pid, 'SIGTERM');
      const deadline = Date.now() + 5000;
      while (children.some((child) => child.pid && groupAlive(child.pid)) && Date.now() < deadline) await delay(100);
      for (const child of children) if (child.pid && groupAlive(child.pid)) signalGroup(child.pid, 'SIGKILL');
      log('Stopped dev services.');
      // Keep the socket claimed throughout cleanup; Stop clients receive their reply next.
      server.close();
    })();
    return shutdown;
  }

  function launch(name, args) {
    const child = spawn('npm', args, { cwd: root, stdio: 'inherit', detached: true });
    children.push(child);
    child.on('error', (error) => {
      console.error(`[RolePrep] ${name} could not start (${error.code}).`);
      void stop(1);
    });
    child.on('exit', (code, signal) => {
      if (shutdown || retiring.has(child)) return;
      if (name === 'API' && watcher && code !== null) {
        status = 'API exited. Fix the backend and save to retry; Vite is still running.';
        log(status);
        return;
      }
      console.error(`[RolePrep] ${name} exited unexpectedly (${signal ?? code}).`);
      void stop(1);
    });
    return child;
  }

  async function restartAPI() {
    restartPending = true;
    if (restarting || shutdown) return;
    restarting = true;
    try {
      while (restartPending && !shutdown) {
        restartPending = false;
        status = 'Restarting API after a backend change.';
        log(status);
        const previous = apiChild;
        retiring.add(previous);
        signalGroup(previous.pid, 'SIGTERM');
        const deadline = Date.now() + 5000;
        while (!shutdown && groupAlive(previous.pid) && Date.now() < deadline) await delay(50);
        if (shutdown) return;
        if (groupAlive(previous.pid)) signalGroup(previous.pid, 'SIGKILL');
        while (!shutdown && groupAlive(previous.pid)) await delay(50);
        if (shutdown) return;
        children.splice(children.indexOf(previous), 1);
        retiring.delete(previous);
        apiChild = launch('API', ['run', 'server']);
        const readyDeadline = Date.now() + 120000;
        while (!shutdown && !restartPending && apiChild.exitCode === null && apiChild.signalCode === null && Date.now() < readyDeadline) {
          try {
            const response = await fetch('http://127.0.0.1:8080/api/bootstrap', { signal: AbortSignal.timeout(1000) });
            await response.body?.cancel();
            if (response.ok) {
              status = 'Ready: API updated. Frontend hot reload remains enabled at http://127.0.0.1:5173.';
              log(status);
              break;
            }
          } catch { /* The replacement API may still be compiling. */ }
          await delay(250);
        }
      }
    } catch (error) {
      console.error(`[RolePrep] API restart failed: ${error.message}`);
      await stop(1);
    } finally {
      restarting = false;
    }
  }

  if (!await claimSocket(server)) return;
  server.on('error', (error) => {
    console.error(`[RolePrep] Control socket failed (${error.code}).`);
    void stop(1);
  });
  process.on('SIGINT', () => void stop(0));
  process.on('SIGTERM', () => void stop(0));
  log(status);
  try {
    await preflight();
    if (shutdown) return;
    apiChild = launch('API', ['run', 'server']);
    launch('Web', ['run', 'dev:web', '--', '--port', '5173', '--strictPort']);
    const deadline = Date.now() + 120000;
    while (!shutdown && Date.now() < deadline) {
      const ready = await Promise.all(['http://127.0.0.1:8080/api/bootstrap', 'http://127.0.0.1:5173/'].map(async (url) => {
        try {
          const response = await fetch(url, { signal: AbortSignal.timeout(1000) });
          await response.body?.cancel();
          return response.ok;
        } catch { return false; }
      }));
      if (shutdown) return;
      if (ready.every(Boolean)) {
        status = 'Ready: http://127.0.0.1:5173 (API: http://127.0.0.1:8080; backend auto-restart enabled)';
        log(status);
        watcher = watch(join(root, 'backend'), { recursive: true }, (_event, filename) => {
          if (!filename || !/(?:\.go|\.json|(?:^|[\\/])go\.(?:mod|sum))$/.test(filename)) return;
          clearTimeout(restartTimer);
          restartTimer = setTimeout(() => void restartAPI(), 300);
        });
        watcher.on('error', (error) => {
          console.error(`[RolePrep] Backend watcher failed (${error.code}).`);
          void stop(1);
        });
        return;
      }
      await delay(250);
    }
    if (!shutdown) throw new Error('Services did not become ready within 120 seconds. Check the service logs above.');
  } catch (error) {
    console.error(`[RolePrep] ${error.message}`);
    await stop(1);
  }
}

try {
  if (command === 'start') await start();
  else if (command === 'stop') {
    try { log(await request('stop')); }
    catch (error) {
      if (!absent(error)) throw error;
      log('Dev services are not running.');
    }
  } else throw new Error('Usage: node scripts/dev.mjs start|stop');
} catch (error) {
  console.error(`[RolePrep] ${error.message}`);
  process.exitCode = 1;
}
