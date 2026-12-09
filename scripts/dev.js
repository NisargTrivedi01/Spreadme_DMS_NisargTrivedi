import { spawn } from 'node:child_process';

function startNpm(label, args) {
  const child =
    process.platform === 'win32'
      ? spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', 'npm', ...args], {
          stdio: 'inherit',
        })
      : spawn('npm', args, {
          stdio: 'inherit',
        });

  child.on('error', (err) => {
    console.error(`[${label}] failed to start:`, err);
    shutdown(1);
  });

  child.on('exit', (code) => {
    if (!shuttingDown && code !== 0) {
      console.error(`[${label}] exited with code ${code}`);
      shutdown(code || 1);
    }
  });

  return child;
}

let shuttingDown = false;
const children = [
  startNpm('backend', ['--prefix', 'backend', 'run', 'dev']),
  startNpm('frontend', ['--prefix', 'frontend', 'start']),
];

function shutdown(exitCode = 0) {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;

  for (const child of children) {
    if (!child || !child.pid) {
      continue;
    }
    if (process.platform === 'win32') {
      spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    } else if (!child.killed) {
      child.kill('SIGTERM');
    }
  }
  process.exit(exitCode);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
