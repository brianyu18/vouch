// Builds the web version of the app, pointed at the stand-in server, for the walk-through test.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import url from 'node:url';
const root = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '../..');
const r = spawnSync('npx', ['expo', 'export', '-p', 'web', '--output-dir', '.expo/walk', '--no-minify'], { cwd: root, stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, EXPO_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54399', EXPO_PUBLIC_SUPABASE_KEY: 'local', EXPO_PUBLIC_SIGN_IN: 'email', EXPO_PUBLIC_CALLS: 'on', EXPO_NO_TELEMETRY: '1', EXPO_OFFLINE: '1' } });
process.exit(r.status ?? 1);
