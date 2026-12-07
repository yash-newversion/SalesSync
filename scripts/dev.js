const { spawn } = require('child_process');

const isWindows = process.platform === 'win32';
const npmCmd = isWindows ? 'npm.cmd' : 'npm';

const server = spawn(process.execPath, ['--watch', 'server/server.js'], {
  stdio: 'inherit',
  env: process.env,
});

const client = spawn(npmCmd, ['run', 'dev:client'], {
  stdio: 'inherit',
  env: process.env,
  shell: isWindows,
});

function shutdown(code = 0) {
  if (!server.killed) server.kill();
  if (!client.killed) client.kill();
  process.exit(code);
}

server.on('exit', (code) => {
  if (code && code !== 0) shutdown(code);
});

client.on('exit', (code) => {
  if (code && code !== 0) shutdown(code);
});

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

