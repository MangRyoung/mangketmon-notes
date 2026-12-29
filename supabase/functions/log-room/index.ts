/* 2026-12-25 망령 「로그 등록할 때 로그방에도 파일 같이 올라가게」
   로그 정리기가 보관소에 새 로그를 올린 뒤 원본 파일을 여기로 보내면, 그 캠페인의 로그방 웹후크(nt_log_hook)로 파일을 붙여 올린다.
   · 보관소(docs kind 'mtlog')에 있는 로그만 · 한 로그는 한 번만(nt_log_sent) · 파일이 디스코드 한도를 넘으면 글만 올린다.
   · 2026-12-29 망령 「보안조치를 전체적으로 검토하자고」: 로그인한 계정만(token = 웹툴 · 노트 로그인 표) · 파일 이름은 .html / .txt 만 — 전에는 누구나 로그방에 아무 파일이나 올릴 수 있었다.
   · {test, camp, secret} = GM 이 설정 창에서 누르는 「시험 보내기」.
   설정 표와 함수: supabase/patch_2026-12-25_로그방.sql. JWT 확인은 끈다(공개 키가 JWT 가 아니다) — 대신 위 조건을 여기서 본다. */
const BASE = Deno.env.get('SUPABASE_URL') ?? '';
const KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const FILE_MAX = 24 * 1024 * 1024;

type Hook = { url: string; thread: string; on: boolean };

function reply(body: Record<string, unknown>, status = 200): Response {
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

const rpc = (fn: string, args: Record<string, unknown>) => db(`rpc/${fn}`, { method: 'POST', body: JSON.stringify(args) });

async function hookFor(camp: string): Promise<Hook> {
  return (await rpc('nt_log_hook_for', { p_camp: camp || '*' })) as Hook;
}

/* 디스코드에 글(+ 파일)을 올린다. 돌려주는 값 = {ok, status, code, message} */
async function post(hook: Hook, content: string, file?: File, name?: string) {
  const url = new URL(hook.url);
  url.searchParams.set('wait', 'true');
  if (hook.thread) url.searchParams.set('thread_id', hook.thread);
  const form = new FormData();
  form.set('payload_json', JSON.stringify({ content: content.slice(0, 1900), allowed_mentions: { parse: [] } }));
  if (file) form.set('files[0]', file, name || 'log.html');
  const res = await fetch(url, { method: 'POST', body: form });
  const text = await res.text();
  let code = 0;
  let message = '';
  try {
    const j = JSON.parse(text);
    code = j.code || 0;
    message = j.message || '';
  } catch (_e) {
    message = text.slice(0, 120);
  }
  return { ok: res.ok, status: res.status, code, message };
}

const plain = (t: string) =>
  String(t || '')
    .replace(/[*_`~|>\\[\]()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/* 파일 이름: 못 쓰는 글자를 빼고, 확장자는 로그가 될 수 있는 둘(.html · .txt)로만 */
function logName(raw: string): string {
  const base = raw.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/\.(html?|txt)$/i, '');
  return (base.slice(0, 110) || 'log') + (/\.txt$/i.test(raw) ? '.txt' : '.html');
}

async function sendTest(camp: string, secret: string): Promise<Response> {
  const who = await rpc('nt_who', { p_camp: camp, p_secret: secret });
  if (who !== 'gm') return reply({ ok: false, why: 'gm' }, 403);
  const hook = await hookFor(camp);
  if (!hook.url) return reply({ ok: false, why: 'nohook' });
  const r = await post(hook, '세션 노트 로그방 연결 시험이에요. 새 로그를 보관소에 올리면 여기에 파일이 같이 올라와요.');
  return reply({ ok: r.ok, status: r.status, code: r.code, message: r.message });
}

async function sendLog(form: FormData): Promise<Response> {
  const id = String(form.get('id') || '');
  const file = form.get('file');
  if (!id) return reply({ ok: false, why: 'noid' }, 400);
  const uid = await rpc('om_uid', { p_token: String(form.get('token') || '') });
  if (!uid) return reply({ ok: false, why: 'login' }, 401);
  const rows = (await db(`docs?kind=eq.mtlog&id=eq.${encodeURIComponent(id)}&select=title:data->>title,camp:data->>camp`)) as {
    title: string;
    camp: string | null;
  }[];
  const row = rows && rows[0];
  if (!row) return reply({ ok: false, why: 'nolog' }, 404);
  const camp = row.camp || '';
  const hook = await hookFor(camp);
  if (!hook.url || !hook.on) return reply({ ok: false, why: 'off' });
  const claimed = (await db('nt_log_sent?on_conflict=id', {
    method: 'POST',
    headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
    body: JSON.stringify([{ id, camp: camp || null }])
  })) as unknown[];
  if (!claimed || !claimed.length) return reply({ ok: false, why: 'sent' });
  try {
    const camps = camp ? ((await db(`nt_camp?id=eq.${encodeURIComponent(camp)}&select=name`)) as { name: string }[]) : [];
    const head = `📜 **${plain(row.title) || '세션 로그'}**${camps[0] ? ` · ${plain(camps[0].name)}` : ''}`;
    const name = logName(String(form.get('name') || ''));
    const fits = file instanceof File && file.size > 0 && file.size <= FILE_MAX;
    const big = head + '\n(파일이 디스코드에 올리기엔 커서 글만 남겨요. 세션 노트 로그 탭에서 볼 수 있어요.)';
    let withFile = fits;
    let r = fits ? await post(hook, head, file as File, name) : await post(hook, big);
    if (!r.ok && fits && (r.status === 413 || r.code === 40005)) {
      withFile = false;
      r = await post(hook, big);
    }
    if (!r.ok) throw new Error(`디스코드 ${r.status} ${r.message}`);
    return reply({ ok: true, file: withFile });
  } catch (err) {
    await db(`nt_log_sent?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => null);
    return reply({ ok: false, why: 'fail', message: String((err as Error).message || err) });
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return reply({ ok: false, why: 'method' }, 405);
  try {
    const type = req.headers.get('content-type') || '';
    if (/application\/json/i.test(type)) {
      const j = await req.json();
      if (j && j.test) return await sendTest(String(j.camp || ''), String(j.secret || ''));
      return reply({ ok: false, why: 'bad' }, 400);
    }
    return await sendLog(await req.formData());
  } catch (err) {
    return reply({ ok: false, why: 'error', message: String((err as Error).message || err) }, 500);
  }
});
