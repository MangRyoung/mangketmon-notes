"""src/original.html(정리기 원본 = claude.ai 「맵툴 로그 정리기 (슬라임)」 판) + oremas-addon.html → index.html
원본이 바뀌면 src/original.html 만 바꾸고 python build.py 를 다시 돌린다.

합치면서 문서 구조도 바로잡는다 (원본 파일은 건드리지 않는다).
- <html lang="ko">
- <body> 안에 들어 있던 <title> · <link> · <script src> 를 <head> 로 옮긴다
"""
import base64, hashlib, pathlib, re

root = pathlib.Path(__file__).parent
base = (root / 'src' / 'original.html').read_text(encoding='utf-8')
addon = (root / 'oremas-addon.html').read_text(encoding='utf-8')
# AI 덧붙임(웹소설화 등)은 따로 둔 파일을 뒤에 잇는다
_ai = root / 'ai-addon.html'
if _ai.exists():
    addon = addon + '\n' + _ai.read_text(encoding='utf-8')
# 화면 다듬기 · 읽기 도구(찾기 · 통계 · 인쇄)는 맨 뒤에 (2026-11-26)
_ui = root / 'ui-addon.html'
if _ui.exists():
    addon = addon + '\n' + _ui.read_text(encoding='utf-8')

# 무대 판 — 대사창 · 스탠딩 (2026-12-10)
_st = root / 'stage-addon.html'
if _st.exists():
    addon = addon + '\n' + _st.read_text(encoding='utf-8')

# 디코 링크로 불러오기 (2026-12-05)
_dc = root / 'discord-addon.html'
if _dc.exists():
    addon = addon + '\n' + _dc.read_text(encoding='utf-8')

# 새 로그 한 번에 정리 — 세션 노트 로그 탭이 숨은 창으로 부른다 (2026-12-23)
_td = root / 'tidy-addon.html'
if _td.exists():
    addon = addon + '\n' + _td.read_text(encoding='utf-8')

# 0) 바깥 CDN 스크립트(jszip)는 저장소 안 사본으로 바꾼다 — 배포처가 바뀌어도 키를 다루는 쪽에 남의 코드가 들어오지 않게 (2026-11-25)
_cdn = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js'
assert _cdn in base, 'jszip CDN 주소가 원본에서 바뀜'
base = base.replace(_cdn, 'vendor/jszip.min.js')

# 0-1) 캠페인 범위(?camp=, 2026-12-06): 원본의 목록 · 폴더 읽기와 저장에 MTL_SCOPE 를 끼운다 (scope-addon.html 이 <head> 맨 앞에서 정의)
for a, b in (
    ("S.index=(await idb.get('index'))||[];", "S.index=MTL_SCOPE.inIndex((await idb.get('index'))||[]);"),
    ("S.folders=(await idb.get('folders'))||[];", "S.folders=MTL_SCOPE.inFolders((await idb.get('folders'))||[]);"),
    ("async set(k,v){mem.set(k,v);", "async set(k,v){v=MTL_SCOPE.out(k,v);mem.set(k,v);"),
):
    assert base.count(a) == 1, '원본에서 바뀜: ' + a
    base = base.replace(a, b)
# 0-2) 무대 판(2026-12-10): 줄 묶음에 그 줄의 스탠딩(data-st)을 싣고, 스탠딩이 바뀌면 묶음을 끊는다 (stage-addon.html 의 MTL_ST · MTL_ST_SAME)
for a, b in (
    ("g.name===m.name)g.items.push(m);", "g.name===m.name&&(!window.MTL_ST_SAME||MTL_ST_SAME(g.items[0],m)))g.items.push(m);"),
    ('`<div class="grp emote" style="--h:${h}">', '`<div class="grp emote" style="--h:${h}"${window.MTL_ST?MTL_ST(m0):\'\'}>'),
    ('`<div class="grp" style="--h:${h}">', '`<div class="grp" style="--h:${h}"${window.MTL_ST?MTL_ST(m0):\'\'}>'),
):
    assert base.count(a) == 1, '원본에서 바뀜: ' + a
    base = base.replace(a, b)
_scope = (root / 'scope-addon.html').read_text(encoding='utf-8')
_h = re.search(r'<head[^>]*>', base, flags=re.I)
assert _h, '<head> 가 없음'
base = base[:_h.end()] + '\n' + _scope + base[_h.end():]

# 1) 덧붙임은 </body> 바로 앞에
i = base.lower().rfind('</body>')
out = base[:i] + '\n' + addon + '\n' + base[i:] if i >= 0 else base + '\n' + addon

# 2) <html lang="ko">
out = re.sub(r'<html(?![^>]*\blang=)', '<html lang="ko"', out, count=1, flags=re.I)

# 3) <body> 첫머리에 붙어 있는 <title> · <link> · <script src></script> 를 <head> 끝으로 옮긴다
m = re.search(r'<body[^>]*>', out, flags=re.I)
head_end = out.lower().find('</head>')
if m and 0 <= head_end < m.start():
    pos = m.end()
    pat = re.compile(r'\s*(<title>[^<]*</title>|<link\b[^>]*>|<script\b[^>]*\bsrc=[^>]*>\s*</script>)', re.I)
    moved = []
    while True:
        mm = pat.match(out, pos)
        if not mm:
            break
        moved.append(mm.group(1))
        pos = mm.end()
    if moved:
        out = out[:head_end] + ''.join(moved) + out[head_end:m.end()] + out[pos:]

# 4) 탭 제목: 바탕이 claude.ai 의 「… (슬라임)」 판이라 붙은 꼬리를 뗀다
out = out.replace('<title>맵툴 로그 정리기 (슬라임)</title>', '<title>맵툴 로그 정리기</title>', 1)

# 5) 보안(12-29 · CSP): 여기서 만든 줄 안 스크립트(글자 하나까지 같은 것)와 우리 사이트의 js 만 돌게 한다
#    로그 글 · 이름에 숨겨 넣은 스크립트는 막힌다. onclick= 처럼 태그에 적는 처리기도 막히니 addEventListener 로 쓴다
def _hash(code):
    return "'sha256-" + base64.b64encode(hashlib.sha256(code.encode('utf-8')).digest()).decode() + "'"


_inline = [m.group(2) for m in re.finditer(r'<script([^>]*)>(.*?)</script>', out, flags=re.S | re.I) if 'src=' not in m.group(1)]
_csp = "script-src 'self' https://mangryoung.github.io " + ' '.join(_hash(c) for c in _inline) + "; object-src 'none'; base-uri 'none'"
_h = re.search(r'<head[^>]*>', out, flags=re.I)
out = out[:_h.end()] + '\n<meta http-equiv="Content-Security-Policy" content="' + _csp + '">' + out[_h.end():]

(root / 'index.html').write_text(out, encoding='utf-8')
print('index.html', f'{len(out.encode("utf-8")):,} bytes', f'({len(out):,} chars)')
