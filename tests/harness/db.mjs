// Starts a throwaway Postgres in the system's temp folder and loads every migration into it.
// Needs Postgres 15 or newer installed on this computer.
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import url from 'node:url';
import pg from 'pg';

const here = path.dirname(url.fileURLToPath(import.meta.url));
const root = path.join(here, '../..');

function findPostgres() {
  for (const v of [18, 17, 16, 15]) {
    for (const d of [`/usr/lib/postgresql/${v}/bin`, `/opt/homebrew/opt/postgresql@${v}/bin`, `/usr/local/opt/postgresql@${v}/bin`]) {
      if (fs.existsSync(d + '/initdb')) return d + '/';
    }
  }
  return '';
}

export async function startDb({ port = 55432 } = {}) {
  const bin = findPostgres();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vouch-db-'));
  const asRoot = process.getuid?.() === 0;
  if (asRoot) execFileSync('chown', ['postgres', dir]);
  const run = (cmd, args) => (asRoot ? ['runuser', ['-u', 'postgres', '--', bin + cmd, ...args]] : [bin + cmd, args]);
  execFileSync(...run('initdb', ['-D', dir + '/d', '-U', 'postgres', '-A', 'trust', '--no-sync', '-E', 'UTF8', '--locale=C.UTF-8']), { stdio: 'ignore' });
  const p = spawn(...run('postgres', ['-D', dir + '/d', '-p', String(port), '-k', dir, '-c', 'fsync=off', '-c', 'listen_addresses=127.0.0.1']), { stdio: 'ignore' });
  // the server's own id: under root the direct child is only the program that switched user
  const kill = () => {
    try { process.kill(+fs.readFileSync(dir + '/d/postmaster.pid', 'utf8').split('\n')[0], 'SIGINT'); } catch { p.kill('SIGINT'); }
  };
  const cfg = { host: '127.0.0.1', port, user: 'postgres', database: 'postgres' };
  for (let i = 0; ; i++) {
    try {
      const c = new pg.Client(cfg);
      await c.connect();
      await c.end();
      break;
    } catch (e) {
      if (i > 80) throw e;
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  const c = new pg.Client(cfg);
  await c.connect();
  await c.query(fs.readFileSync(path.join(here, 'shim.sql'), 'utf8'));
  const folder = path.join(root, 'supabase/migrations');
  for (const f of fs.readdirSync(folder).sort()) {
    const sql = fs.readFileSync(path.join(folder, f), 'utf8');
    try {
      await c.query(sql);
    } catch (e) {
      kill();
      throw new Error(`${f} line ${sql.slice(0, e.position || 0).split('\n').length}: ${e.message} ${e.where || ''}`);
    }
  }
  await c.end();
  const pool = new pg.Pool({ ...cfg, max: 20 });
  pool.on('error', () => {}); // idle connections close when the server stops
  const stop = async () => {
    await pool.end().catch(() => {});
    const gone = new Promise((r) => p.on('exit', r));
    kill();
    await gone;
  };
  return { pool, cfg, stop };
}

const known = new Map();

/** Calls a public function the way the API does: as the signed-in person, with only their rights. */
export async function callAs(pool, uid, fn, body = {}, role = 'authenticated') {
  if (!known.has(fn)) {
    const r = await pool.query(
      `select p.proargnames[1:p.pronargs] n, array(select format_type(t,null) from unnest(p.proargtypes) t) t
       from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='public' and proname=$1`, [fn]);
    if (!r.rows[0]) throw Object.assign(new Error(`no function ${fn}`), { code: 'PGRST202' });
    known.set(fn, Object.fromEntries((r.rows[0].n || []).map((n, i) => [n, r.rows[0].t[i]])));
  }
  const types = known.get(fn);
  const keys = Object.keys(body).filter((k) => body[k] !== undefined);
  for (const k of keys) if (!types[k]) throw Object.assign(new Error(`${fn} has no ${k}`), { code: 'PGRST202' });
  const sql = `select public.${fn}(${keys.map((k, i) => `${k} => $${i + 1}::${types[k]}`).join(', ')}) r`;
  const c = await pool.connect();
  try {
    await c.query('begin');
    await c.query(`set local role ${role}`);
    await c.query(`select set_config('request.jwt.claims',$1,true)`, [JSON.stringify({ sub: uid, role })]);
    const r = await c.query(sql, keys.map((k) => (types[k] === 'jsonb' ? JSON.stringify(body[k]) : body[k])));
    await c.query('commit');
    return r.rows[0].r;
  } catch (e) {
    await c.query('rollback').catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}
