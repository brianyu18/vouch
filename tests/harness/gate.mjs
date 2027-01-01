// A stand-in for the hosted server, for trying Vouch on one computer and for the walk-through test.
// It speaks just enough of Supabase's sign-in, data, photo and live-update addresses, on top of the real rules
// in a real Postgres. Never put it on the internet: every sign-in code here is 123456.
import http from 'node:http';
import crypto from 'node:crypto';
import pg from 'pg';
import { WebSocketServer } from 'ws';
import { startDb, callAs } from './db.mjs';

const b64 = (x) => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url');

export async function startGate({ port = 54321, dbPort = 55432, host = '127.0.0.1' } = {}) {
  const db = await startDb({ port: dbPort }), q = (s, a) => db.pool.query(s, a);
  const secret = crypto.randomBytes(32), files = new Map(), fresh = new Map(), log = [];
  const sign = (body) => { const x = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(body)}`; return `${x}.${crypto.createHmac('sha256', secret).update(x).digest('base64url')}`; };
  const read = (t) => { const [h, b, s] = String(t || '').replace(/^Bearer /, '').split('.'); if (!s || crypto.createHmac('sha256', secret).update(`${h}.${b}`).digest('base64url') !== s) return null; const j = JSON.parse(Buffer.from(b, 'base64url')); return j.exp > Date.now() / 1000 ? j : null; };
  const session = async (uid) => {
    const u = (await q('select id,email,phone from auth.users where id=$1', [uid])).rows[0], now = Math.floor(Date.now() / 1000), refresh = crypto.randomUUID();
    fresh.set(refresh, uid);
    const user = { id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, phone: u.phone || '', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
    return { access_token: sign({ sub: uid, role: 'authenticated', aud: 'authenticated', exp: now + 3600 }), token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, refresh_token: refresh, user };
  };
  // runs a storage or live-update check with only that person's rights, so the real access rules decide
  const as = async (uid, sql, args = [], topic) => {
    const c = await db.pool.connect();
    try { await c.query('begin'); await c.query('set local role authenticated'); await c.query(`select set_config('request.jwt.claims',$1,true), set_config('realtime.topic',$2,true)`, [JSON.stringify({ sub: uid, role: 'authenticated' }), topic || '']); const r = await c.query(sql, args); await c.query('commit'); return r; } catch (e) { await c.query('rollback'); throw e; } finally { c.release(); }
  };

  const routes = async (req, url, body) => {
    const p = url.pathname, me = read(req.headers.authorization)?.sub, json = () => (body.length ? JSON.parse(body) : {});
    if (p === '/auth/v1/otp') { const { email, phone } = json(); await q('insert into auth.users(email,phone) values ($1,$2) on conflict do nothing', [email || null, phone?.replace('+', '') || null]); return [200, {}]; }
    if (p === '/auth/v1/verify') { const { email, phone, token } = json(); if (token !== '123456') return [403, { code: 403, error_code: 'otp_expired', msg: 'Token has expired or is invalid' }]; const r = await q(`update auth.users set email_confirmed_at=case when email is not null then now() end, phone_confirmed_at=case when phone is not null then now() end where email=$1 or phone=$2 returning id`, [email || null, phone?.replace('+', '') || null]); return r.rows[0] ? [200, await session(r.rows[0].id)] : [403, { msg: 'invalid' }]; }
    if (p === '/auth/v1/token') { const t = json().refresh_token, uid = fresh.get(t); fresh.delete(t); return uid ? [200, await session(uid)] : [400, { error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token' }]; }
    if (p === '/auth/v1/logout') return [204];
    if (!me) return [401, { code: 'PGRST301', message: 'Sign in first' }];
    if (p === '/auth/v1/user') return [200, (await session(me)).user];
    if (p.startsWith('/rest/v1/rpc/')) {
      const fn = p.slice(13);
      try { const r = await callAs(db.pool, me, fn, json()); log.push(fn); return [200, r]; } catch (e) { log.push(`${fn}: ${e.message}`); return [e.code === 'PGRST202' ? 404 : 400, { code: e.code, message: e.message, details: null, hint: null }]; }
    }
    if (p === '/functions/v1/call-relay') { const { ring } = json(); try { const r = await callAs(db.pool, me, 'ring_state', { p_ring: ring }); return r.state === 'yes' ? [200, { iceServers: [] }] : [403, {}]; } catch { return [403, {}]; } }
    if (p.startsWith('/storage/v1/object/')) {
      const rest = decodeURIComponent(p.slice(19));
      try {
        if (rest === 'sign/photos') { const ok = (await as(me, 'select name from storage.objects where name=any($1)', [json().paths])).rows.map((r) => r.name); return [200, json().paths.map((path) => (ok.includes(path) ? { path, error: null, signedURL: `/object/sign/photos/${path}?token=${sign({ path, exp: Date.now() / 1000 + 3600 })}` } : { path, error: 'Either the object does not exist or you do not have access to it', signedURL: null }))]; }
        if (rest === 'list/photos') return [200, (await as(me, 'select id,name from storage.objects where name like $1', [json().prefix + '/%'])).rows.map((r) => ({ id: r.id, name: r.name.split('/').pop() }))];
        if (rest === 'photos' && req.method === 'DELETE') { const r = await as(me, 'delete from storage.objects where name=any($1) returning name', [json().prefixes]); r.rows.forEach((x) => files.delete(x.name)); return [200, r.rows]; }
        if (rest.startsWith('photos/') && req.method === 'POST') { const name = rest.slice(7); await as(me, `insert into storage.objects(bucket_id,name,owner_id) values ('photos',$1,$2)`, [name, me]); files.set(name, body); return [200, { Id: crypto.randomUUID(), Key: rest }]; }
      } catch (e) { return [403, { statusCode: '403', error: 'Unauthorized', message: e.message }]; }
    }
    return [404, { message: 'not here' }];
  };
  const server = http.createServer(async (req, res) => {
    const chunks = []; for await (const c of req) chunks.push(c);
    const url = new URL(req.url, 'http://x'), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization, apikey, content-type, x-client-info, x-supabase-api-version, x-upsert, accept-profile, content-profile, prefer, cache-control', 'access-control-allow-methods': '*, GET, POST, DELETE, PUT' };
    if (req.method === 'OPTIONS') return res.writeHead(204, cors).end();
    if (url.pathname.startsWith('/storage/v1/object/sign/photos/') && req.method === 'GET') { const t = read(url.searchParams.get('token')), f = t && files.get(t.path); return f ? res.writeHead(200, { ...cors, 'content-type': 'image/jpeg' }).end(f) : res.writeHead(400, cors).end(); }
    let out; try { out = await routes(req, url, Buffer.concat(chunks)); } catch (e) { out = [500, { message: String(e.message) }]; }
    res.writeHead(out[0], { ...cors, 'content-type': 'application/json' }).end(out[0] === 204 ? undefined : JSON.stringify(out[1]));
  });

  // live updates
  const wss = new WebSocketServer({ server, path: '/realtime/v1/websocket' }), subs = new Set();
  wss.on('connection', (ws) => {
    ws.on('message', async (raw, bin) => {
      if (bin) { // a broadcast from a phone: 7 header bytes, then join ref, ref, topic, event, metadata, body
        const [, a, b, c, d, e] = raw, at = (o, n) => raw.subarray(o, o + n).toString(); let o = 7; const join = at(o, a); o += a + b; const topic = at(o, c); o += c; const event = at(o, d); o += d + e; const mine = [...subs].find((x) => x.ws === ws && x.topic === topic && x.join === join);
        if (mine && topic.startsWith('realtime:call:')) { try { await as(mine.uid, `insert into realtime.messages(topic) values ($1)`, [topic.slice(9)], topic.slice(9)); subs.forEach((x) => x.topic === topic && x.ws !== ws && x.ws.send(JSON.stringify([x.join, null, topic, 'broadcast', { type: 'broadcast', event, payload: JSON.parse(raw.subarray(o)) }]))); } catch {} }
        return;
      }
      const [join, ref, topic, event, payload] = JSON.parse(raw), say = (status, response = {}) => ws.send(JSON.stringify([join, ref, topic, 'phx_reply', { status, response }]));
      if (event === 'phx_join') {
        const uid = read(payload.access_token)?.sub, name = topic.replace(/^realtime:/, ''); let ok = false;
        if (uid) try { await db.pool.query('insert into realtime.messages(topic) select $1 where not exists (select 1 from realtime.messages where topic=$1)', [name]); ok = (await as(uid, 'select 1 from realtime.messages where topic=$1 limit 1', [name], name)).rowCount > 0; } catch {}
        if (!ok) return say('error', { reason: 'Unauthorized: You do not have permissions to read from this Channel topic: ' + name });
        subs.add({ ws, topic, join, uid }); say('ok', { postgres_changes: [] });
      } else if (event === 'phx_leave') { subs.forEach((x) => x.ws === ws && x.topic === topic && subs.delete(x)); say('ok'); } else say('ok');
    });
    ws.on('close', () => subs.forEach((x) => x.ws === ws && subs.delete(x)));
  });
  const ear = new pg.Client(db.cfg); ear.on('error', () => {}); await ear.connect(); await ear.query('listen rt');
  ear.on('notification', (n) => { const m = JSON.parse(n.payload); subs.forEach((x) => x.topic === `realtime:${m.topic}` && x.ws.send(JSON.stringify([x.join, null, x.topic, 'broadcast', { type: 'broadcast', event: m.event, payload: m.payload }]))); });
  const clock = setInterval(() => q('select app.tick()').catch(() => {}), 60_000);
  await new Promise((r) => server.listen(port, host, r));
  const stop = async () => { clearInterval(clock); wss.clients.forEach((w) => w.terminate()); server.closeAllConnections?.(); await new Promise((r) => server.close(r)); await ear.end().catch(() => {}); await db.stop(); };
  return { url: `http://${host}:${port}`, q, db, files, log, stop, call: (uid, fn, body) => callAs(db.pool, uid, fn, body) };
}
