// Hands two people on a Ring a private line: short-lived relay logins, so neither phone learns the other's address.
// Needs two secrets on the project, CALL_KEY_ID and CALL_KEY_TOKEN, from Cloudflare's TURN service.
// The platform has already checked the sign-in (verify_jwt stays on). The rule about who may call lives in the database.
const answer = (status: number, body: unknown) => Response.json(body, { status, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return answer(200, {});
  const id = Deno.env.get('CALL_KEY_ID'), token = Deno.env.get('CALL_KEY_TOKEN');
  if (!id || !token) return answer(503, { error: 'Calls aren’t set up yet' });
  const ring = await req.json().then((b) => String(b?.ring || '')).catch(() => '');
  if (!/^[0-9a-f-]{36}$/i.test(ring)) return answer(400, { error: 'Which call?' });
  // asked as the caller, with only their rights: ring_state answers only the two people on it
  const state = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/ring_state`, {
    method: 'POST', body: JSON.stringify({ p_ring: ring }),
    headers: { 'content-type': 'application/json', authorization: req.headers.get('authorization') ?? '', apikey: req.headers.get('apikey') ?? '' },
  });
  if (!state.ok || (await state.json())?.state !== 'yes') return answer(403, { error: 'That call is over' });
  const relay = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${id}/credentials/generate-ice-servers`, {
    method: 'POST', body: JSON.stringify({ ttl: 7200 }), headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
  });
  if (!relay.ok) return answer(502, { error: 'The line didn’t open' });
  return answer(200, { iceServers: (await relay.json()).iceServers });
});
