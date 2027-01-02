/* ---------- 저장소 어댑터 (Supabase nt_* 표 · 없으면 localStorage) ----------
   앱(app.js)은 이 인터페이스만 쓴다:
     camps() · campMaps() · campPcs() · create(name,secret) · whoami(camp,secret) · campUpdate · campDel · gmSecret
     seats(camp) · seatSet(camp,secret,seat,plSecret,name) · claim(camp,seat,secret,name)
     all(camp,secret,since) → [{kind,id,data,vis,updated_at}] · ids(camp,secret) · get(camp,secret,kind,id)
     put(camp,secret,kind,id,data,vis) → updated_at · del · putMany(camp,secret,rows)
     uploadImage(path,blob) → 공개 주소 · subscribe(camp,{onDoc,onDel,onPing}) → 해제 함수 · ping(camp,msg)
     makerDocs(kind) → 제작기 문서 [{id,data}]
     acct.{login,signup,logout,me,campNew,adminList,adminMember} · online(key,info,{onSync,onRole}) — 10-29 계정 · 접속자 (공유 DB 일 때만)
     campPatch(camp,secret,patch,name) · claim2 · claimDecide · history(camp,secret,kind,id,limit) · deleted(camp,secret,since) · omBroadcast — 11-03 (patch_2026-11-03_노트.sql · 없으면 예전 방식) */
'use strict';
window.NT_STORE = (() => {
  const cfg = () => window.NT_CONFIG || {};
  const configured = () => !!(cfg().supabaseUrl && cfg().supabaseKey && window.supabase);
  let client = null;
  const sb = () => {
    if (!client) {
      /* 12-29: 저장 요청에 로그인 표를 붙인다 — 제작기 자료(docs)는 로그인한 계정만 고칠 수 있다(웹툴 js/dcauth.js) */
      client = window.supabase.createClient(cfg().supabaseUrl, cfg().supabaseKey, {
        realtime: { params: { eventsPerSecond: 5 } },
        global: window.OM_DC ? { fetch: window.OM_DC.fetch } : {}
      });
    }
    return client;
  };
  const err = e => {
    const m = (e && (e.message || e.details)) || String(e);
    const x = new Error(m.replace(/^.*?:\s*/, ''));
    x.raw = e;
    return x;
  };
  async function rpc(fn, args) {
    const r = await sb().rpc(fn, args);
    if (r.error) throw err(r.error);
    return r.data;
  }
  const noFn = e => /PGRST202|Could not find the function|does not exist|schema cache/i.test(String((e && (e.message || e.code)) || ''));
  const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
  /* nt_camp_patch 와 같은 규칙: 객체는 안쪽까지 합치고, null 은 그 칸을 지우고, 배열은 통째로 */
  function deepMerge(a, b) {
    if (!isObj(b)) return b;
    const r = Object.assign({}, isObj(a) ? a : {});
    for (const k in b) {
      const v = b[k];
      if (v === null) delete r[k];
      else if (isObj(v) && isObj(r[k])) r[k] = deepMerge(r[k], v);
      else r[k] = v;
    }
    return r;
  }

  /* ===== Supabase ===== */
  const S = {
    mode: 'supabase',
    async camps() {
      const r = await sb().from('nt_camp').select('id,name,data,created_at,updated_at').order('created_at');
      if (r.error) throw err(r.error);
      return r.data || [];
    },
    /* 로비의 방 그림으로 쓸 공개 지도 [{camp, order, img}] */
    async campMaps() {
      const r = await sb().from('nt_docs').select('camp,order:data->order,img:data->>img').eq('kind', 'maps').eq('vis', 'pub');
      if (r.error) throw err(r.error);
      return (r.data || []).filter(x => x.img);
    },
    /* 로비의 방 카드에 얼굴로 보일 공개 PC 시트 [{camp, cls, order, name, img}] */
    async campPcs() {
      const r = await sb()
        .from('nt_docs')
        .select('camp,cls:data->>cls,order:data->order,name:data->>name,img:data->>image')
        .eq('kind', 'pc')
        .eq('vis', 'pub');
      if (r.error) throw err(r.error);
      return r.data || [];
    },
    whoami: (camp, secret) => (secret ? rpc('nt_whoami', { p_camp: camp, p_secret: secret }) : Promise.resolve(null)),
    campUpdate: (camp, secret, name, data) =>
      rpc('nt_camp_update', { p_camp: camp, p_secret: secret, p_name: name == null ? null : name, p_data: data == null ? null : data }),
    campDel: (camp, secret) => rpc('nt_camp_del', { p_camp: camp, p_secret: secret }),
    /* 11-03 감우: 캠페인 설정을 칸 단위로 합친다 (nt_camp_patch · 깊은 합치기 · null 이면 그 칸 지움). 함수가 없으면 지금 DB 값을 받아 여기서 합친 뒤 통째 쓰기 */
    async campPatch(camp, secret, patch, name) {
      const r = await sb().rpc('nt_camp_patch', { p_camp: camp, p_secret: secret, p_patch: patch || {}, p_name: name == null ? null : name });
      if (!r.error) return r.data;
      if (!noFn(r.error)) throw err(r.error);
      const c = await sb().from('nt_camp').select('data').eq('id', camp).maybeSingle();
      if (c.error) throw err(c.error);
      const d = deepMerge((c.data && c.data.data) || {}, patch || {});
      await this.campUpdate(camp, secret, name == null ? null : name, d);
      return d;
    },
    gmSecret: (camp, secret, nw) => rpc('nt_gm_secret', { p_camp: camp, p_secret: secret, p_new: nw }),
    seats: camp => rpc('nt_seats', { p_camp: camp }),
    seatSet: (camp, secret, seat, pl, name) =>
      rpc('nt_seat_set', { p_camp: camp, p_secret: secret, p_seat: seat, p_pl_secret: pl, p_name: name || '' }),
    claim: (camp, seat, secret, name) => rpc('nt_claim', { p_camp: camp, p_seat: seat, p_secret: secret, p_name: name || '' }),
    /* 11-03: 자리 앉기 2 — 'ok' | 'taken' | 'pending'(GM 승인 대기) | 'up'. 함수가 없으면 예전 nt_claim (true → ok · false → taken) */
    async claim2(camp, seat, secret, name) {
      const r = await sb().rpc('nt_claim2', { p_camp: camp, p_seat: seat, p_secret: secret, p_name: name || '' });
      if (!r.error) return r.data;
      if (!noFn(r.error)) throw err(r.error);
      const ok = await this.claim(camp, seat, secret, name);
      return ok ? (seat ? 'ok' : 'up') : 'taken';
    },
    claimDecide: (camp, secret, uid, ok) => rpc('nt_claim_decide', { p_camp: camp, p_secret: secret, p_uid: uid, p_ok: !!ok }),
    /* 11-04 여러 자리: 이미 앉은 자리 중 하나로 바꾸기 (patch_2026-11-04_여러자리.sql) */
    seatUse: (camp, secret, seat) => rpc('nt_seat_use', { p_camp: camp, p_secret: secret, p_seat: seat }),
    /* 12-15 아컴호러: 계정 PL 이 제 자리(PC 시트)를 새로 만들고 앉는다 (patch_2026-12-15_아컴호러_새자리_파티.sql) */
    seatNew: (camp, secret, seat, data) => rpc('nt_seat_new', { p_camp: camp, p_secret: secret, p_seat: seat, p_data: data || {} }),
    /* 11-03: 변경 이력 · 휴지통 (patch_2026-11-03_노트.sql). 함수가 없으면 null */
    async history(camp, secret, kind, id, limit) {
      const r = await sb().rpc('nt_history', { p_camp: camp, p_secret: secret, p_kind: kind, p_id: id, p_limit: limit || 20 });
      if (!r.error) return r.data || [];
      if (noFn(r.error)) return null;
      throw err(r.error);
    },
    async deleted(camp, secret, since) {
      const r = await sb().rpc('nt_deleted', { p_camp: camp, p_secret: secret, p_since: since || null });
      if (!r.error) return r.data || [];
      if (noFn(r.error)) return null;
      throw err(r.error);
    },
    all: (camp, secret, since) => rpc('nt_all', { p_camp: camp, p_secret: secret || '', p_since: since || null }),
    ids: (camp, secret) => rpc('nt_ids', { p_camp: camp, p_secret: secret || '' }),
    async get(camp, secret, kind, id) {
      const r = await rpc('nt_get', { p_camp: camp, p_secret: secret || '', p_kind: kind, p_id: id });
      return (r || [])[0] || null;
    },
    put: (camp, secret, kind, id, data, vis) =>
      rpc('nt_put', { p_camp: camp, p_secret: secret, p_kind: kind, p_id: id, p_data: data, p_vis: vis || null }),
    del: (camp, secret, kind, id) => rpc('nt_del', { p_camp: camp, p_secret: secret, p_kind: kind, p_id: id }),
    putMany: (camp, secret, rows) => rpc('nt_put_many', { p_camp: camp, p_secret: secret, p_rows: rows }),
    async uploadImage(path, src) {
      const blob = await NT_IMG.forUpload(src);
      const ext = (blob.type || '').includes('png')
        ? 'png'
        : (blob.type || '').includes('webp')
          ? 'webp'
          : (blob.type || '').includes('gif')
            ? 'gif'
            : 'jpg';
      const key = `${path}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}.${ext}`;
      const r = await sb()
        .storage.from(cfg().bucket || 'oremas')
        .upload(key, blob, { contentType: blob.type || 'image/jpeg', cacheControl: '31536000', upsert: false });
      if (r.error) throw err(r.error);
      return sb()
        .storage.from(cfg().bucket || 'oremas')
        .getPublicUrl(key).data.publicUrl;
    },
    subscribe(camp, h) {
      const ch = sb().channel('nt:' + camp, { config: { broadcast: { self: false } } });
      ch.on('postgres_changes', { event: '*', schema: 'public', table: 'nt_docs', filter: 'camp=eq.' + camp }, p => {
        try {
          if (p.eventType === 'DELETE') {
            const o = p.old || {};
            if (o.kind && o.id) h.onDel && h.onDel(o.kind, o.id);
          } else {
            const n = p.new || {};
            if (n.kind && n.id) h.onDoc && h.onDoc(n.kind, n.id, n.data, n.vis, n.updated_at);
          }
        } catch (e) {
          console.warn('rt', e);
        }
      });
      ch.on('broadcast', { event: 'nt' }, ({ payload }) => {
        try {
          h.onPing && h.onPing(payload || {});
        } catch (e) {}
      });
      ch.subscribe(st => {
        h.onStatus && h.onStatus(st);
      });
      S._ch = ch;
      return () => {
        try {
          sb().removeChannel(ch);
        } catch (e) {}
      };
    },
    ping(camp, msg) {
      try {
        if (S._ch) S._ch.send({ type: 'broadcast', event: 'nt', payload: msg });
      } catch (e) {}
    },
    async makerDocs(kind) {
      const out = [];
      let from = 0;
      const PAGE = 1000;
      for (;;) {
        const r = await sb()
          .from(cfg().makerTable || 'docs')
          .select('id,data')
          .eq('kind', kind)
          .order('id')
          .range(from, from + PAGE - 1);
        if (r.error) throw err(r.error);
        const rows = r.data || [];
        out.push(...rows);
        if (rows.length < PAGE) break;
        from += PAGE;
      }
      return out;
    },
    /* 10-26 망령: 노트 → 제작기 보내기. 제작기 문서 한 장 읽기 · 쓰기 (트레이너 doc = {ord, data:{…, pids}}) */
    /* 10-29 변동 사항만: since 뒤에 바뀐 제작기 문서(updated_at) · 지금 있는 id 목록(내용 없이) */
    async makerSince(kind, since) {
      const out = [];
      let from = 0;
      for (;;) {
        let q = sb()
          .from(cfg().makerTable || 'docs')
          .select('id,data,updated_at')
          .eq('kind', kind);
        if (since) q = q.gt('updated_at', since);
        const r = await q
          .order('updated_at')
          .order('id')
          .range(from, from + 999);
        if (r.error) throw err(r.error);
        const rows = r.data || [];
        out.push(...rows);
        if (rows.length < 1000) break;
        from += rows.length;
      }
      return out;
    },
    async makerIds(kind) {
      const out = [];
      let from = 0;
      for (;;) {
        const r = await sb()
          .from(cfg().makerTable || 'docs')
          .select('id')
          .eq('kind', kind)
          .order('id')
          .range(from, from + 999);
        if (r.error) throw err(r.error);
        const rows = r.data || [];
        out.push(...rows.map(x => x.id));
        if (rows.length < 1000) break;
        from += rows.length;
      }
      return out;
    },
    async makerGet(kind, id) {
      const r = await sb()
        .from(cfg().makerTable || 'docs')
        .select('id,data')
        .eq('kind', kind)
        .eq('id', id)
        .maybeSingle();
      if (r.error) throw err(r.error);
      return r.data || null;
    },
    /* 10-30 용량: 문서 한 장의 수정 시각만 (사본이 최신인지 가볍게 확인) */
    async makerStamp(kind, id) {
      const r = await sb()
        .from(cfg().makerTable || 'docs')
        .select('updated_at')
        .eq('kind', kind)
        .eq('id', id)
        .maybeSingle();
      if (r.error) throw err(r.error);
      return (r.data && r.data.updated_at) || '';
    },
    async makerPut(kind, id, data) {
      const r = await sb()
        .from(cfg().makerTable || 'docs')
        .upsert({ kind, id, data }, { onConflict: 'kind,id' });
      if (r.error) throw err(r.error);
      return true;
    },
    /* 10-29 망령: PC 시트 휴대폰 — 이어 둔 웹툴 방(om_*)의 방 코드(파티) · 문자를 웹툴과 같은 표 · 같은 함수로 읽고 쓴다.
     신분은 같은 주소의 웹툴이 이 브라우저에 남긴 계정 · GM 비밀값 · 좌석 비밀값으로 om_whoami 에 묻는다 */
    omWho: (room, secret) => rpc('om_whoami', { p_room: room, p_secret: secret || '' }),
    async omPhoneState(room) {
      const r = await sb()
        .from('om_state')
        .select('tr:data->roster->trainers,pub:data->pub,nodes:data->graph->nodes,sms:data->rp->sms,seats:data->seats,cal:data->calendar')
        .eq('room', room)
        .maybeSingle();
      if (r.error) throw err(r.error);
      return r.data || null;
    },
    async omSms(room, after) {
      let q = sb()
        .from('om_log')
        .select('id,at,who,kind,data')
        .eq('room', room)
        .eq('kind', 'chat')
        .not('data->>sms', 'is', null)
        .order('id', { ascending: false })
        .limit(400);
      if (after) q = q.gt('id', after);
      const r = await q;
      if (r.error) throw err(r.error);
      return (r.data || []).reverse();
    },
    async omClues(room) {
      const r = await sb().from('om_state').select('lib:data->rp->clueLib,log:data->rp->clueLog').eq('room', room).maybeSingle();
      if (r.error) throw err(r.error);
      return r.data || {};
    } /* 11-10 도안 단서 ↔ 웹툴 단서 카드 */,
    omLogAdd: (room, secret, kind, who, data) => rpc('om_log_add', { p_room: room, p_secret: secret, p_kind: kind, p_who: who, p_data: data || {} }),
    omRpc: (fn, args) => rpc(fn, args) /* 11-02 망령: 학교 게시판(om_bbs_*) — 웹툴 bbs_ui 가 이 함수로 부른다 */,
    async omPut(room, secret, path, value) {
      const args = { p_room: room, p_secret: secret, p_path: path, p_value: value === undefined ? null : value };
      const r = await sb().rpc('om_put', args);
      if (!r.error) return r.data;
      if (/PGRST202|Could not find the function|does not exist/i.test(String(r.error.message || r.error.code || '')))
        return rpc('om_set_state', args);
      throw err(r.error);
    },
    /* 11-03: 웹툴 방의 문자 줄(om_log)과 신호(broadcast 'ev' — 게시판 새 글 등)를 받고, 거꾸로 신호도 보낸다(omBroadcast)
       12-22 망령 「목표는 무료로 운용하기」: 웹툴 방 채널('om:'+방)에 같이 붙으면 방의 상태 · 입력 중 · 접속 신호까지 노트 창마다 받아 실시간 건수가 는다 —
       노트는 제 채널('omn:'+방)에 붙고, 웹툴과 주고받는 신호는 붙지 않고 보내는 길(omSignal)로 건넨다 */
    omSub(room, onLog, onEvent) {
      const ch = sb()
        .channel('omn:' + room, { config: { broadcast: { self: false } } })
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'om_log', filter: 'room=eq.' + room }, p => {
          try {
            if (p.new) onLog(p.new);
          } catch (e) {}
        })
        .on('broadcast', { event: 'ev' }, p => {
          try {
            if (onEvent && p.payload) onEvent(p.payload);
          } catch (e) {}
        })
        .subscribe();
      S._om = S._om || {};
      S._om[room] = ch;
      return () => {
        try {
          if (S._om && S._om[room] === ch) delete S._om[room];
          sb().removeChannel(ch);
        } catch (e) {}
      };
    },
    /* 다른 노트 창에는 제 채널로, 웹툴 방에는 omSignal 로 */
    omBroadcast(room, payload) {
      try {
        const ch = S._om && S._om[room];
        if (ch) ch.send({ type: 'broadcast', event: 'ev', payload });
        this.omSignal('om:' + room, payload);
      } catch (e) {}
    },
    /* 채널에 붙지 않고 신호 한 번 보내기(실시간 서버의 broadcast 주소) — 못 보내도 조용히 넘어간다(받는 쪽은 주기 읽기가 안전망) */
    omSignal(topic, payload) {
      const head = { apikey: cfg().supabaseKey, 'Content-Type': 'application/json' };
      const body = JSON.stringify({ messages: [{ topic, event: 'ev', payload }] });
      fetch(cfg().supabaseUrl + '/realtime/v1/api/broadcast', { method: 'POST', headers: head, body }).catch(() => {});
    },
    /* 12-16: 4판 제작기 조우 목록 — 이름 · 폴더 · 일행 레벨만(본문은 한 개에 100KB 가까이 돼서 안 받는다) */
    async encIndex() {
      const r = await sb()
        .from(cfg().makerTable || 'docs')
        .select('id,n:data->>name,f:data->>fold,lv:data->>plv')
        .eq('kind', 'dnd4e_enc')
        .order('id');
      if (r.error) throw err(r.error);
      return r.data || [];
    },
    /* 12-16 망령 「세션 노트 4판 버전 — 제작기랑 연동되도록」(js/d4_maker.js): 4판 제작기 시트 · 팀 · 조우를 요약만 받는다 — 그림 · 룰 본문은 안 받는다 */
    async d4Chars() {
      const r = await sb()
        .from(cfg().makerTable || 'docs')
        .select('id,name:data->>name,owner:data->>owner,team:data->>team,priv:data->priv,at:data->at,level:data->level,sum:data->sum,bio:data->bio')
        .eq('kind', 'dnd4e_char')
        .order('id');
      if (r.error) throw err(r.error);
      return r.data || [];
    },
    /* 팀(team_*)과 메이킹 세팅(set_*) */
    async d4Cfg() {
      const r = await sb()
        .from(cfg().makerTable || 'docs')
        .select('id,name:data->>name')
        .eq('kind', 'dnd4e_cfg')
        .or('id.like.team_%,id.like.set_%');
      if (r.error) throw err(r.error);
      return r.data || [];
    },
    async d4Encs() {
      const r = await sb()
        .from(cfg().makerTable || 'docs')
        .select('id,n:data->>name,f:data->>fold,plv:data->plv,pn:data->pn,at:data->at,sum:data->sum')
        .eq('kind', 'dnd4e_enc')
        .order('id');
      if (r.error) throw err(r.error);
      return r.data || [];
    },
    async d4EncPics(ids) {
      const r = await sb()
        .from(cfg().makerTable || 'docs')
        .select('id,th:data->>th')
        .eq('kind', 'dnd4e_enc')
        .in('id', ids);
      if (r.error) throw err(r.error);
      return r.data || [];
    },
    /* 4판 몬스터(dnd4e_mon): 목록은 수치만, 그림은 보이는 것만 */
    async d4Mons() {
      const r = await sb()
        .from(cfg().makerTable || 'docs')
        .select(
          'id,n:data->>n,lv:data->lv,role:data->>role,tier:data->>tier,type:data->>type,hp:data->hp,ac:data->ac,fort:data->fort,ref:data->ref,will:data->will,at:data->at,wild:data->wild->parts'
        )
        .eq('kind', 'dnd4e_mon')
        .order('id');
      if (r.error) throw err(r.error);
      return r.data || [];
    },
    async d4MonPics(ids) {
      const r = await sb()
        .from(cfg().makerTable || 'docs')
        .select('id,img:data->>img')
        .eq('kind', 'dnd4e_mon')
        .in('id', ids);
      if (r.error) throw err(r.error);
      return r.data || [];
    },
    async makerDel(kind, id) {
      const r = await sb()
        .from(cfg().makerTable || 'docs')
        .delete()
        .eq('kind', kind)
        .eq('id', id);
      if (r.error) throw err(r.error);
      return true;
    },
    /* 로그 정리기 보관소 (kind mtlog): 목록은 제목 · 폴더 · 줄 수 · 날짜 · 세션 정보 · 캠페인(12-06)만 (본문은 안 받는다) */
    async mtlogIndex() {
      const r = await sb()
        .from(cfg().makerTable || 'docs')
        .select(
          'id,title:data->>title,folder:data->>folder,count:data->>count,created:data->>created,updated:data->>updated,meta:data->meta,camp:data->>camp'
        )
        .eq('kind', 'mtlog')
        .order('id');
      if (r.error) throw err(r.error);
      return r.data || [];
    },
    /* 12-06 로그 탭 카드에 등장인물을 띄우려고 한 로그의 줄(messages)만 받는다 — 그림(imgs)은 안 받는다. 받은 결과는 logs_ui 가 이 브라우저에 남긴다 */
    async mtlogMsgs(id) {
      const r = await sb()
        .from(cfg().makerTable || 'docs')
        .select('msgs:data->messages')
        .eq('kind', 'mtlog')
        .eq('id', id);
      if (r.error) throw err(r.error);
      return ((r.data || [])[0] || {}).msgs || [];
    },
    /* 12-23 로그 한 번에 정리: 준 로그 중 삽화가 하나라도 들어 있는 것의 id (본문은 받지 않는다) */
    async mtlogIll(ids) {
      const r = await sb()
        .from(cfg().makerTable || 'docs')
        .select('id')
        .eq('kind', 'mtlog')
        .in('id', ids)
        .contains('data->messages', JSON.stringify([{ ill: 1 }]));
      if (r.error) throw err(r.error);
      return (r.data || []).map(x => x.id);
    },
    async mtlogMeta() {
      const r = await sb()
        .from(cfg().makerTable || 'docs')
        .select('id,data')
        .eq('kind', 'mtlogmeta');
      if (r.error) throw err(r.error);
      return r.data || [];
    },
    /* 12-10 망령 「로그 탭에서 삭제 기능이 없네」: 보관소에서 완전히 지우기 — 로그 문서를 지우고, 폴더 나무(mtlogmeta tree · tree:<캠페인>)의 gone 에 적어
      정리기를 연 다른 브라우저가 이 브라우저 사본을 다시 올리지 않게 한다(정리기 oremas-addon 「지우기」와 같은 약속) */
    async mtlogDel(id, camp) {
      const T = cfg().makerTable || 'docs';
      const d = await sb().from(T).delete().eq('kind', 'mtlog').eq('id', id);
      if (d.error) throw err(d.error);
      const r = await sb()
        .from(T)
        .select('id,data')
        .eq('kind', 'mtlogmeta')
        .in('id', camp ? ['tree', 'tree:' + camp] : ['tree']);
      if (r.error) throw err(r.error);
      for (const x of r.data || []) {
        const gone = [...new Set([...((x.data && x.data.gone) || []), id])].slice(-500);
        const u = await sb()
          .from(T)
          .update({ data: Object.assign({}, x.data, { gone }) })
          .eq('kind', 'mtlogmeta')
          .eq('id', x.id);
        if (u.error) throw err(u.error);
      }
      return true;
    },
    /* 12-25: 디스코드 로그방 설정 (patch_2026-12-25_로그방.sql) · 시험 보내기는 Edge Function log-room */
    logHookGet: (camp, secret) => rpc('nt_log_hook_get', { p_camp: camp, p_secret: secret }),
    logHookPut: (camp, secret, url, thread, on, all) =>
      rpc('nt_log_hook_put', { p_camp: camp, p_secret: secret, p_url: url, p_thread: thread || '', p_on: !!on, p_all: !!all }),
    async logHookTest(camp, secret) {
      const res = await fetch(cfg().supabaseUrl + '/functions/v1/log-room', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ test: 1, camp, secret })
      });
      return res.json();
    },
    /* 12-29: 그림 뽑기 부탁 보내기 · 보낸 목록 (Edge Function art-req — 화면은 js/art_req.js) */
    async artReq(body) {
      const res = await fetch(cfg().supabaseUrl + '/functions/v1/art-req', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      return res.json();
    },
    /* 12-07: 웹툴 「정리기에도 올리기」 받은편지함 — 본문(html) 없이 이름표만 */
    async mtlogInbox() {
      const r = await sb()
        .from(cfg().makerTable || 'docs')
        .select('id,title:data->>title,room:data->>room,by:data->>by,at:data->>at,camp:data->>camp')
        .eq('kind', 'mtloginbox')
        .order('id', { ascending: false })
        .limit(60);
      if (r.error) throw err(r.error);
      return r.data || [];
    },
    /* 10-29 망령 「세션 노트랑 웹툴이랑 로그인 체계를 같게」: 웹툴(오레마스) 계정 그대로. 로그인 · 가입 · 로그아웃은 웹툴 함수(om_*), 캠페인 권한은 nt_* (supabase/patch_2026-10-29_계정.sql) */
    acct: {
      login: (id, pw, dev) => rpc('om_login', { p_id: id, p_pw: pw, p_device: dev || '' }),
      signup: (id, pw, name) => rpc('om_signup', { p_id: id, p_pw: pw, p_name: name }),
      logout: t => rpc('om_logout', { p_token: t }),
      me: t => rpc('nt_me', { p_token: t }),
      join: (t, camp) => rpc('nt_join', { p_token: t, p_camp: camp }),
      campNew: (t, name) => rpc('nt_camp_new', { p_token: t, p_name: name }),
      adminList: t => rpc('nt_admin_list', { p_token: t }),
      adminMember: (t, camp, uid, role, seat) =>
        rpc('nt_admin_member', { p_token: t, p_camp: camp, p_uid: uid, p_role: role ?? null, p_seat: seat ?? null })
    },
    /* 접속자: 실시간 presence 채널 하나(mk_online)에 노트를 연 사람이 저마다 {uid,name,camp,…} 를 올린다. 권한을 바꾸면 같은 채널로 「role」 알림 */
    online(key, info, h) {
      const ch = sb().channel('mk_online', { config: { presence: { key }, broadcast: { self: false } } });
      let cur = info;
      ch.on('presence', { event: 'sync' }, () => {
        try {
          h.onSync && h.onSync(ch.presenceState());
        } catch (e) {}
      });
      ch.on('broadcast', { event: 'role' }, ({ payload }) => {
        try {
          h.onRole && h.onRole(payload || {});
        } catch (e) {}
      });
      ch.subscribe(st => {
        if (st === 'SUBSCRIBED') ch.track(cur).catch(() => {});
      });
      return {
        update(i) {
          cur = i;
          ch.track(i).catch(() => {});
        },
        send(p) {
          try {
            ch.send({ type: 'broadcast', event: 'role', payload: p });
          } catch (e) {}
        },
        state: () => ch.presenceState(),
        leave() {
          try {
            sb().removeChannel(ch);
          } catch (e) {}
        }
      };
    }
  };

  /* ===== localStorage (시험 · 설정 없을 때) ===== */
  const LK = 'nt_local_v1';
  const L = {
    mode: 'local',
    _d: null,
    _load() {
      if (!this._d) {
        try {
          this._d = JSON.parse(localStorage.getItem(LK) || 'null');
        } catch (e) {}
        this._d = this._d || { camps: {}, auth: {}, docs: {} };
      }
      return this._d;
    },
    _save() {
      try {
        localStorage.setItem(LK, JSON.stringify(this._d));
      } catch (e) {}
    },
    _who(camp, secret) {
      const a = this._load().auth[camp] || {};
      if (!secret) return null;
      if (a.gm === secret) return 'gm';
      for (const s in a.pl || {}) if (a.pl[s].secret === secret) return s;
      return null;
    },
    _see(w, vis) {
      return vis === 'pub' || w === 'gm' || (w && vis === 'pl:' + w);
    },
    async camps() {
      return Object.values(this._load().camps).sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''));
    },
    _pubDocs(kind) {
      return Object.entries(this._load().docs).flatMap(([camp, docs]) =>
        Object.values(docs)
          .filter(d => d.kind === kind && d.vis === 'pub')
          .map(d => ({ camp, ...d.data }))
      );
    },
    async campMaps() {
      return this._pubDocs('maps').filter(x => x.img);
    },
    async campPcs() {
      return this._pubDocs('pc').map(x => ({ camp: x.camp, cls: x.cls, order: x.order, name: x.name, img: x.image }));
    },
    async create(name, secret) {
      const d = this._load();
      const id = Math.random().toString(36).slice(2, 10);
      const t = new Date().toISOString();
      d.camps[id] = { id, name, data: {}, created_at: t, updated_at: t };
      d.auth[id] = { gm: secret, pl: {} };
      d.docs[id] = {};
      this._save();
      return id;
    },
    async whoami(camp, secret) {
      return this._who(camp, secret);
    },
    async campUpdate(camp, secret, name, data) {
      const c = this._load().camps[camp];
      if (!c) throw new Error('없는 캠페인');
      if (name != null) c.name = name;
      if (data != null) c.data = data;
      c.updated_at = new Date().toISOString();
      this._save();
      return true;
    },
    async campDel(camp) {
      const d = this._load();
      delete d.camps[camp];
      delete d.auth[camp];
      delete d.docs[camp];
      this._save();
      return true;
    },
    async campPatch(camp, secret, patch, name) {
      const c = this._load().camps[camp];
      if (!c) throw new Error('없는 캠페인');
      c.data = deepMerge(c.data || {}, patch || {});
      if (name != null) c.name = name;
      c.updated_at = new Date().toISOString();
      this._save();
      return c.data;
    },
    async claim2(camp, seat, secret, name) {
      const ok = await this.claim(camp, seat, secret, name);
      return ok ? (seat ? 'ok' : 'up') : 'taken';
    },
    async claimDecide() {
      return true;
    },
    async history(camp, secret, kind, id) {
      const L = (this._hist || {})[camp + '/' + kind + '/' + id] || [];
      return L.slice().reverse();
    },
    async deleted(camp) {
      const out = [];
      const D = this._load().docs[camp] || {};
      for (const [k, L] of Object.entries(this._hist || {})) {
        const [c, kind, id] = k.split('/');
        if (c !== camp || D[kind + '/' + id]) continue;
        const last = L[L.length - 1];
        if (last && last.op === 'DELETE') out.push({ hid: L.length, kind, id, at: last.at, vis: last.vis, data: last.data });
      }
      return out;
    },
    _histPush(camp, kind, id, x, op) {
      if (!x) return;
      this._hist = this._hist || {};
      const k = camp + '/' + kind + '/' + id;
      (this._hist[k] = this._hist[k] || []).push({ op, at: new Date().toISOString(), vis: x.vis, data: x.data });
    },
    async gmSecret(camp, secret, nw) {
      this._load().auth[camp].gm = nw;
      this._save();
      return true;
    },
    async seats(camp) {
      const a = this._load().auth[camp] || {};
      return Object.entries(a.pl || {}).map(([seat, v]) => ({ seat, name: v.name || '' }));
    },
    async seatSet(camp, secret, seat, pl, name) {
      const a = this._load().auth[camp];
      a.pl = a.pl || {};
      if (pl == null) delete a.pl[seat];
      else a.pl[seat] = { secret: pl, name: name || '' };
      this._save();
      return true;
    },
    async claim(camp, seat, secret, name) {
      const a = this._load().auth[camp];
      a.pl = a.pl || {};
      const cur = a.pl[seat];
      if (cur && cur.secret !== secret) return false;
      a.pl[seat] = { secret, name: name || (cur || {}).name || '' };
      this._save();
      return true;
    },
    async all(camp, secret, since) {
      const w = this._who(camp, secret);
      return Object.values(this._load().docs[camp] || {}).filter(x => this._see(w, x.vis) && (!since || x.updated_at > since));
    },
    async ids(camp, secret) {
      return (await this.all(camp, secret)).map(x => ({ kind: x.kind, id: x.id }));
    },
    async get(camp, secret, kind, id) {
      const w = this._who(camp, secret);
      const x = (this._load().docs[camp] || {})[kind + '/' + id];
      return x && this._see(w, x.vis) ? x : null;
    },
    async put(camp, secret, kind, id, data, vis) {
      const w = this._who(camp, secret);
      if (!w) throw new Error('비밀구가 맞지 않습니다');
      const D = (this._load().docs[camp] = this._load().docs[camp] || {});
      const cur = D[kind + '/' + id];
      const v = vis || (cur ? cur.vis : 'pub');
      const t = new Date().toISOString();
      if (cur) this._histPush(camp, kind, id, cur, 'UPDATE');
      D[kind + '/' + id] = { kind, id, data: JSON.parse(JSON.stringify(data)), vis: v, updated_at: t };
      this._save();
      setTimeout(() => L._h && L._h.onDoc && L._h.onDoc(kind, id, data, v, t), 0);
      return t;
    },
    async del(camp, secret, kind, id) {
      const D = this._load().docs[camp] || {};
      this._histPush(camp, kind, id, D[kind + '/' + id], 'DELETE');
      delete D[kind + '/' + id];
      this._save();
      setTimeout(() => L._h && L._h.onDel && L._h.onDel(kind, id), 0);
      return true;
    },
    async putMany(camp, secret, rows) {
      for (const r of rows) await this.put(camp, secret, r.kind, r.id, r.data, r.vis);
      return rows.length;
    },
    async uploadImage(path, blob) {
      return await new Promise(r => {
        const fr = new FileReader();
        fr.onload = () => r(fr.result);
        fr.readAsDataURL(blob);
      });
    },
    subscribe(camp, h) {
      this._h = h;
      setTimeout(() => h.onStatus && h.onStatus('SUBSCRIBED'), 10);
      return () => {
        this._h = null;
      };
    },
    ping() {},
    async makerDocs(kind) {
      return Object.entries(this._mk || {})
        .filter(([k]) => k.startsWith(kind + '/'))
        .map(([k, v]) => ({ id: k.slice(kind.length + 1), data: v }));
    },
    async makerGet(kind, id) {
      const v = (this._mk || {})[kind + '/' + id];
      return v ? { id, data: v } : null;
    },
    async makerPut(kind, id, data) {
      this._mk = this._mk || {};
      this._mk[kind + '/' + id] = JSON.parse(JSON.stringify(data));
      return true;
    },
    async mtlogIndex() {
      return [
        {
          id: 'lg1',
          title: '1세션 · 무진 도착 (예시)',
          folder: 'f1',
          count: 420,
          created: Date.now() - 86400000 * 7,
          updated: Date.now(),
          meta: {
            ep: '①',
            date: '2026.10.19',
            players: '명운 · 소라',
            tags: ['무진', '도입'],
            summary: '밀수입로로 들어와 눈먼 갈매기 술집에서 네 사람을 만났다.'
          }
        },
        {
          id: 'lg2',
          title: '2세션 · 번역소 공통 배틀 (예시)',
          folder: 'f1',
          count: 610,
          created: Date.now() - 86400000,
          updated: Date.now(),
          meta: { ep: '②', date: '2026.10.26', players: '명운 · 소라', tags: ['배틀'], summary: '' }
        }
      ];
    },
    /* 시험용 웹툴 방 (휴대폰) */
    async omWho() {
      return this._omWho === undefined ? 'gm' : this._omWho;
    },
    async omPhoneState() {
      return this._om || null;
    },
    async omClues() {
      const rp = (this._om || {}).rp || {};
      return { lib: rp.clueLib || [], log: rp.clueLog || [] };
    },
    async omSms(room, after) {
      return (this._omLog || []).filter(r => r.kind === 'chat' && r.data && r.data.sms && (!after || r.id > after));
    },
    async omLogAdd(room, secret, kind, who, data) {
      this._omLog = this._omLog || [];
      const r = { id: (this._omLog.length ? this._omLog[this._omLog.length - 1].id : 0) + 1, at: new Date().toISOString(), who, kind, data };
      this._omLog.push(r);
      setTimeout(() => (this._omSubs || []).forEach(f => f(r)), 20);
      return r.id;
    },
    async omPut(room, secret, path, value) {
      this._om = this._om || {};
      let o = this._om;
      const P = path[0] === 'pub' ? ['pub', ...path.slice(1)] : path;
      for (let i = 0; i < P.length - 1; i++) {
        o[P[i]] = o[P[i]] || {};
        o = o[P[i]];
      }
      o[P[P.length - 1]] = value;
      return true;
    },
    omSub(room, f) {
      this._omSubs = (this._omSubs || []).concat(f);
      return () => {
        this._omSubs = (this._omSubs || []).filter(x => x !== f);
      };
    },
    omBroadcast() {},
    async omRpc(fn) {
      return /feed|boards/.test(fn) ? [] : true;
    },
    acct: null,
    online: null,
    async encIndex() {
      const made = await this.d4Encs();
      if (made.length) return made.map(e => ({ id: e.id, n: e.n, f: e.f, lv: e.plv }));
      return [
        { id: 'enc_a', n: '1화 · 탈출 (예시)', f: '', lv: '6' },
        { id: 'enc_b', n: '2화 · 거미집 (예시)', f: '', lv: '6' }
      ];
    },
    async d4Chars() {
      return (await this.makerDocs('dnd4e_char')).map(({ id, data: d }) => ({ ...d, id }));
    },
    async d4Cfg() {
      return (await this.makerDocs('dnd4e_cfg')).filter(x => /^(team|set)_/.test(x.id)).map(({ id, data: d }) => ({ id, name: d.name }));
    },
    async d4Encs() {
      return (await this.makerDocs('dnd4e_enc')).map(({ id, data: d }) => ({ ...d, id, n: d.name, f: d.fold }));
    },
    async d4EncPics() {
      return [];
    },
    async d4Mons() {
      return (await this.makerDocs('dnd4e_mon')).map(({ id, data: d }) => ({ ...d, id }));
    },
    async d4MonPics() {
      return [];
    },
    async makerDel(kind, id) {
      delete (this._mk || {})[kind + '/' + id];
      return true;
    },
    async mtlogMsgs() {
      return [];
    },
    async mtlogIll() {
      return [];
    },
    async mtlogDel() {
      return true;
    },
    async mtlogInbox() {
      return [];
    },
    async logHookGet() {
      return { set: false, tail: '', thread: '', on: false, own: false };
    },
    async logHookPut() {
      throw new Error('로그방은 Supabase 에 이어진 노트에서만 쓸 수 있어요');
    },
    async logHookTest() {
      return { ok: false, why: 'nohook' };
    },
    async mtlogMeta() {
      return [
        {
          id: 'tree',
          data: {
            folders: [{ id: 'f1', name: '무진' }],
            order: [
              ['lg1', 'f1'],
              ['lg2', 'f1']
            ]
          }
        }
      ];
    }
  };
  const api = configured() ? S : L;
  api.configured = configured;
  return api;
})();
