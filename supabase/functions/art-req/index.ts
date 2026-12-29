/* 2026-12-29 망령 「이 그림 뽑기는 왜 세션노트에서 자체적으로 요청 보내는 기능 없어?」
   각성체 탭 「🎨 그림 뽑기 묶음」에서 누른 부탁을 받아, 감우가 일하는 프로젝트의 예약 작업을 불러 새 스레드를 연다.
   · get · hook · send = 관리자 계정만(token = 웹툴 · 노트 로그인 표). 망령 님 Claude 사용량을 쓰고 PC 에 저장하는 일이라 다른 GM 에게는 열지 않는다.
   · state = 그림을 뽑는 스레드가 진행 상황을 적는다. 부탁마다 따로 만든 열쇠(key)로만, 그 부탁 한 줄만 바꾼다.
   · 예약 작업의 열쇠는 서버에만 두고 화면에는 끝 4글자만 보낸다.
   표: supabase/patch_2026-12-29_그림부탁.sql. JWT 확인은 끈다(공개 키가 JWT 가 아니다) — 대신 위 조건을 여기서 본다. */
const BASE = Deno.env.get('SUPABASE_URL') ?? '';
const KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const HOOK_URL = /^https:\/\/api\.anthropic\.com\/v1\/claude_code\/routines\/trig_[A-Za-z0-9]+\/fire$/;
const HOOK_TOKEN = /^sk-ant-[A-Za-z0-9_-]{20,}$/;
const TEXT_MAX = 60000;
const STATES = ['work', 'done', 'fail'];

type Body = Record<string, unknown>;
type Hook = { url: string; token: string };

const str = (v: unknown) => String(v ?? '').trim();

function reply(body: Body, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

async function db(path: string, init: RequestInit = {}): Promise<unknown> {
  const res = await fetch(`${BASE}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', ...(init.headers || {}) }
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`DB ${res.status} ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}

const rpc = (fn: string, args: Body) => db(`rpc/${fn}`, { method: 'POST', body: JSON.stringify(args) });
const patchReq = (id: string, row: Body) =>
  db(`nt_art_req?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ ...row, upd: new Date().toISOString() }) });

async function readHook(): Promise<Hook> {
  const rows = (await db('nt_art_hook?id=eq.main&select=url,token')) as Hook[];
  return rows[0] || { url: '', token: '' };
}

async function view(camp: string): Promise<Response> {
  const hook = await readHook();
  const list = await db(`nt_art_req?camp=eq.${encodeURIComponent(camp)}&select=id,title,targets,state,note,url,at,upd&order=at.desc&limit=8`);
  return reply({ ok: true, set: !!(hook.url && hook.token), tail: hook.token.slice(-4), url: hook.url, list });
}

async function saveHook(j: Body, by: string): Promise<Response> {
  const hook = await readHook();
  const url = str(j.url) || hook.url;
  const token = str(j.key) || hook.token;
  if (!HOOK_URL.test(url)) return reply({ ok: false, why: 'url' });
  if (!HOOK_TOKEN.test(token)) return reply({ ok: false, why: 'key' });
  await db('nt_art_hook?on_conflict=id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify([{ id: 'main', url, token, by, at: new Date().toISOString() }])
  });
  return view(str(j.camp));
}

/* 예약 작업을 부른다. 돌려주는 값 = {ok, status, url, message} */
async function fire(hook: Hook, text: string) {
  const res = await fetch(hook.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${hook.token}`,
      'anthropic-version': '2026-10-21',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ text })
  });
  const raw = await res.text();
  let j: { claude_code_session_url?: string; error?: { message?: string } } = {};
  try {
    j = JSON.parse(raw);
  } catch (_e) {
    j = { error: { message: raw.slice(0, 120) } };
  }
  return { ok: res.ok, status: res.status, url: j.claude_code_session_url || '', message: (j.error && j.error.message) || '' };
}

async function send(j: Body, by: string): Promise<Response> {
  const text = str(j.text);
  if (!text) return reply({ ok: false, why: 'empty' });
  if (text.length > TEXT_MAX) return reply({ ok: false, why: 'long' });
  const hook = await readHook();
  if (!hook.url || !hook.token) return reply({ ok: false, why: 'nohook' });
  const id = crypto.randomUUID().slice(0, 8);
  const key = crypto.randomUUID().replace(/-/g, '');
  const targets = Array.isArray(j.targets) ? j.targets.map(str).slice(0, 80) : [];
  await db('nt_art_req', {
    method: 'POST',
    body: JSON.stringify([{ id, key, camp: str(j.camp), by, title: str(j.title).slice(0, 200), targets, text }])
  });
  const tail = ['', `상태 주소: ${BASE}/functions/v1/art-req`, `부탁 번호: ${id}`, `열쇠: ${key}`].join('\n');
  let r = { ok: false, status: 0, url: '', message: '' };
  try {
    r = await fire(hook, text + '\n' + tail);
  } catch (err) {
    r.message = String((err as Error).message || err);
  }
  if (!r.ok) {
    await patchReq(id, { state: 'fail', note: `보내지 못했어요 (${r.status || '연결 안 됨'})` });
    return reply({ ok: false, why: 'fire', status: r.status, message: r.message });
  }
  /* 스레드가 먼저 「뽑는 중」이라고 적었을 수 있어 상태는 new 일 때만 sent 로 바꾼다 */
  await patchReq(id, { url: r.url });
  await db(`nt_art_req?id=eq.${id}&state=eq.new`, { method: 'PATCH', body: JSON.stringify({ state: 'sent' }) });
  return reply({ ok: true, id, url: r.url });
}

async function setState(j: Body): Promise<Response> {
  const id = str(j.id);
  const key = str(j.key);
  const state = str(j.state);
  if (!id || key.length < 32 || !STATES.includes(state)) return reply({ ok: false, why: 'bad' }, 400);
  const rows = (await db(`nt_art_req?id=eq.${encodeURIComponent(id)}&key=eq.${encodeURIComponent(key)}&select=id`)) as unknown[];
  if (!rows.length) return reply({ ok: false, why: 'noreq' }, 404);
  await patchReq(id, { state, note: str(j.note).slice(0, 200) });
  return reply({ ok: true });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return reply({ ok: false, why: 'method' }, 405);
  try {
    const j = (await req.json()) as Body;
    if (j.act === 'state') return await setState(j);
    const token = str(j.token);
    if ((await rpc('om_is_admin', { p_token: token })) !== true) return reply({ ok: false, why: 'admin' }, 403);
    const by = str(await rpc('om_uid', { p_token: token }));
    if (j.act === 'get') return await view(str(j.camp));
    if (j.act === 'hook') return await saveHook(j, by);
    if (j.act === 'send') return await send(j, by);
    return reply({ ok: false, why: 'bad' }, 400);
  } catch (err) {
    return reply({ ok: false, why: 'error', message: String((err as Error).message || err) }, 500);
  }
});
