/*
 * shared.js — seoul-transit-tui M1 목업 공용 코드
 *
 * 이 파일 하나에 세 가지가 들어 있다.
 *   1. 글자 칸 격자(Grid)  — 터미널처럼 가로 n칸 × 세로 m줄. 한글은 2칸.
 *   2. 칠하기(paint)       — 격자를 <span> 칸으로 그린다. 상자 · 블록 문자는 칸을 꽉 채워 그린다.
 *   3. 장면(scene) A · B · C와 재생기 — 초당 8프레임으로 장면을 다시 그린다.
 *
 * brick으로 옮길 때 대응: Grid ≈ brick의 Widget 결과(Image), 프레임 ≈ 타이머 이벤트(BChan) 하나.
 * 밖에서 아무것도 부르지 않는다(CDN · 웹 글꼴 없음). 예시 데이터는 모두 지어낸 것이다.
 */
(function (G) {
'use strict';

/* ------------------------------------------------------------------ *
 * 1. 글자 폭 — vty(brick 아래층)와 같게: 한글 · CJK · 전각은 2칸, 나머지 1칸.
 *    ○ ◉ ▶ · 같은 "애매한 폭" 기호는 1칸이다(D2Coding 글리프도 반 칸, 2026-12-12 글꼴 파일로 확인).
 * ------------------------------------------------------------------ */
function cpw(cp) {
  if (cp < 0x1100) return 1;
  if (cp <= 0x115F) return 2;                       // 한글 자모(초성)
  if (cp >= 0x2E80 && cp <= 0xA4CF && cp !== 0x303F) return 2;
  if (cp >= 0xAC00 && cp <= 0xD7A3) return 2;       // 한글 음절
  if (cp >= 0xF900 && cp <= 0xFAFF) return 2;
  if (cp >= 0xFE30 && cp <= 0xFE4F) return 2;
  if (cp >= 0xFF00 && cp <= 0xFF60) return 2;       // 전각
  if (cp >= 0xFFE0 && cp <= 0xFFE6) return 2;
  return 1;
}
function tw(s) { let n = 0; for (const ch of s) n += cpw(ch.codePointAt(0)); return n; }
/* 표시 폭 n칸에 맞춘다(넘치면 자르고 모자라면 띄운다). align: 'l' | 'r' | 'c' */
function fit(s, n, align) {
  let out = '', w = 0;
  for (const ch of s) { const k = cpw(ch.codePointAt(0)); if (w + k > n) break; out += ch; w += k; }
  const pad = n - w;
  if (align === 'r') return ' '.repeat(pad) + out;
  if (align === 'c') { const l = pad >> 1; return ' '.repeat(l) + out + ' '.repeat(pad - l); }
  return out + ' '.repeat(pad);
}

/* ------------------------------------------------------------------ *
 * 2. 격자
 *    칸 = { ch, w(1 보통 · 2 넓은 글자의 앞 칸 · 0 넓은 글자의 뒤 칸), fg, bg, a(속성) }
 *    속성은 터미널이 할 수 있는 넷뿐: 굵게 · 흐리게 · 반전 · 밑줄.
 * ------------------------------------------------------------------ */
const AB = 1, AD = 2, AR = 4, AU = 8;
function attrOf(st) { return (st.b ? AB : 0) | (st.d ? AD : 0) | (st.r ? AR : 0) | (st.u ? AU : 0); }

class Grid {
  constructor(w, h, fg, bg) {
    this.w = w; this.h = h; this.fg0 = fg || '#cccccc'; this.bg0 = bg || '#000000';
    this.c = new Array(w * h); this.clear();
  }
  clear() {
    for (let i = 0; i < this.c.length; i++) this.c[i] = { ch: ' ', w: 1, fg: this.fg0, bg: this.bg0, a: 0 };
    this.hits = []; this.items = 0;
  }
  at(x, y) { return (x >= 0 && y >= 0 && x < this.w && y < this.h) ? this.c[y * this.w + x] : null; }
  /* 칸 하나를 쓴다. 넓은 글자를 반쯤 덮으면 남은 반쪽은 빈칸이 된다(터미널과 같다). */
  _cell(x, y, ch, w, st) {
    const W = this.w, i = y * W + x, old = this.c[i];
    if (old.w === 0 && x > 0) { const h = this.c[i - 1]; h.ch = ' '; h.w = 1; }
    if (old.w === 2 && x + 1 < W) { const n = this.c[i + 1]; n.ch = ' '; n.w = 1; }
    if (w === 2) { const n = this.c[i + 1]; if (n.w === 2 && x + 2 < W) { const m = this.c[i + 2]; m.ch = ' '; m.w = 1; } }
    const bg = st.bg !== undefined ? st.bg : old.bg;
    const fg = st.fg !== undefined ? st.fg : this.fg0;
    const a = attrOf(st);
    this.c[i] = { ch, w, fg, bg, a };
    if (w === 2) this.c[i + 1] = { ch: '', w: 0, fg, bg, a };
  }
  /* 글자열을 (x, y)부터 쓴다. clip = [왼쪽, 오른쪽) 칸 범위. 돌려주는 값 = 다음 칸 x */
  text(x, y, s, st, clip) {
    st = st || {};
    if (y < 0 || y >= this.h) return x + tw(s);
    const L = clip ? Math.max(0, clip[0]) : 0, R = clip ? Math.min(this.w, clip[1]) : this.w;
    for (const chr of s) {
      const w = cpw(chr.codePointAt(0));
      if (x >= R) { x += w; continue; }
      if (x < L) { if (x + w > L) this._cell(L, y, ' ', 1, st); x += w; continue; }
      if (x + w > R) { this._cell(x, y, ' ', 1, st); x += w; continue; }
      this._cell(x, y, chr, w, st); x += w;
    }
    return x;
  }
  rtext(xr, y, s, st) { return this.text(xr - tw(s), y, s, st); }
  ctext(x, w, y, s, st) { return this.text(x + ((w - tw(s)) >> 1), y, s, st); }
  fill(x, y, w, h, ch, st) {
    const line = (ch || ' ').repeat(Math.max(0, w));
    for (let j = 0; j < h; j++) this.text(x, y + j, line, st, [x, x + w]);
  }
  /* 글자는 두고 색만 바꾼다 */
  paintBg(x, y, w, h, bg) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { const c = this.at(i, j); if (c) c.bg = bg; }
  }
  paintFg(x, y, w, h, fg, attrs) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
      const c = this.at(i, j); if (!c) continue;
      if (fg) c.fg = fg; if (attrs !== undefined) c.a = attrs;
    }
  }
  hline(x, y, n, ch, st) { this.text(x, y, (ch || '─').repeat(Math.max(0, n)), st, [x, x + n]); }
  vline(x, y, n, ch, st) { for (let j = 0; j < n; j++) this.text(x, y + j, ch || '│', st); }
  box(x, y, w, h, st, kind) {
    const K = BOXK[kind || 'light'];
    this.text(x, y, K[0] + K[4].repeat(w - 2) + K[1], st);
    this.text(x, y + h - 1, K[2] + K[4].repeat(w - 2) + K[3], st);
    for (let j = 1; j < h - 1; j++) { this.text(x, y + j, K[5], st); this.text(x + w - 1, y + j, K[5], st); }
  }
  /* 클릭 자리(brick의 clickable 이름과 같은 역할) */
  hit(x, y, w, h, act) { this.hits.push({ x, y, w, h, act }); }
  hitAt(x, y) {
    for (let k = this.hits.length - 1; k >= 0; k--) {
      const r = this.hits[k]; if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return r.act;
    }
    return null;
  }
  /* 다른 격자의 줄 [y0, y1)을 그대로 옮긴다(관제실 스캔선에 씀) */
  copyRows(src, y0, y1) {
    for (let y = Math.max(0, y0); y < Math.min(this.h, y1); y++)
      for (let x = 0; x < this.w; x++) { const s = src.c[y * this.w + x]; this.c[y * this.w + x] = Object.assign({}, s); }
  }
  /* 검증 · 디버그용 글자 그림 */
  toText() {
    const out = [];
    for (let y = 0; y < this.h; y++) {
      let s = '';
      for (let x = 0; x < this.w; x++) { const c = this.c[y * this.w + x]; if (c.w !== 0) s += c.ch; }
      out.push(s);
    }
    return out;
  }
}
const BOXK = {
  light: ['┌', '┐', '└', '┘', '─', '│'],
  heavy: ['┏', '┓', '┗', '┛', '━', '┃'],
  double: ['╔', '╗', '╚', '╝', '═', '║'],
};

/* ------------------------------------------------------------------ *
 * 3. 칠하기 — 격자 → <span> 칸
 *    칸 너비 0.5em(D2Coding 영문 폭 500/1000), 높이 1.16em(D2Coding 위 850 + 아래 230 + 줄 간격 80).
 *    상자 문자는 칸 가운데로 선을 그어 위아래 칸과 이어지게 하고, 블록 문자는 칸을 칠한다.
 *    터미널(Windows Terminal)도 이 문자들을 글꼴 대신 직접 그린다.
 * ------------------------------------------------------------------ */
// 상자 문자: [위, 아래, 왼, 오른] 1 가는 선 · 2 굵은 선 · 3 겹선
const BX = {};
(function () {
  const L = [['─',0,0,1,1],['│',1,1,0,0],['┌',0,1,0,1],['┐',0,1,1,0],['└',1,0,0,1],['┘',1,0,1,0],
    ['├',1,1,0,1],['┤',1,1,1,0],['┬',0,1,1,1],['┴',1,0,1,1],['┼',1,1,1,1],['╴',0,0,1,0],['╶',0,0,0,1],['╵',1,0,0,0],['╷',0,1,0,0]];
  const Hv = [['━',0,0,1,1],['┃',1,1,0,0],['┏',0,1,0,1],['┓',0,1,1,0],['┗',1,0,0,1],['┛',1,0,1,0],
    ['┣',1,1,0,1],['┫',1,1,1,0],['┳',0,1,1,1],['┻',1,0,1,1],['╋',1,1,1,1],['╸',0,0,1,0],['╺',0,0,0,1],['╹',1,0,0,0],['╻',0,1,0,0]];
  const D = [['═',0,0,1,1],['║',1,1,0,0],['╔',0,1,0,1],['╗',0,1,1,0],['╚',1,0,0,1],['╝',1,0,1,0],
    ['╠',1,1,0,1],['╣',1,1,1,0],['╦',0,1,1,1],['╩',1,0,1,1],['╬',1,1,1,1]];
  for (const [c, u, d, l, r] of L) BX[c] = { v: u || d ? 1 : 0, h: l || r ? 1 : 0, u, d, l, r };
  for (const [c, u, d, l, r] of Hv) BX[c] = { v: u || d ? 2 : 0, h: l || r ? 2 : 0, u, d, l, r };
  for (const [c, u, d, l, r] of D) BX[c] = { v: u || d ? 3 : 0, h: l || r ? 3 : 0, u, d, l, r };
  BX['╪'] = { v: 1, h: 3, u: 1, d: 1, l: 1, r: 1 }; BX['╫'] = { v: 3, h: 1, u: 1, d: 1, l: 1, r: 1 };
  BX['╞'] = { v: 1, h: 3, u: 1, d: 1, l: 0, r: 1 }; BX['╡'] = { v: 1, h: 3, u: 1, d: 1, l: 1, r: 0 };
  BX['┿'] = { v: 1, h: 2, u: 1, d: 1, l: 1, r: 1 }; BX['╂'] = { v: 2, h: 1, u: 1, d: 1, l: 1, r: 1 };
  BX['┯'] = { v: 1, h: 2, u: 0, d: 1, l: 1, r: 1 }; BX['┷'] = { v: 1, h: 2, u: 1, d: 0, l: 1, r: 1 };
  BX['╤'] = { v: 1, h: 3, u: 0, d: 1, l: 1, r: 1 }; BX['╧'] = { v: 1, h: 3, u: 1, d: 0, l: 1, r: 1 };
})();
const LW = { 1: 'max(1px,.08em)', 2: 'max(2px,.2em)', 3: 'max(3px,.26em)' };
const LS = { 1: 'solid', 2: 'solid', 3: 'double' };
// 블록 문자: 칸 안의 직사각형들 [x, y, w, h] (칸 = 1)
const BK = {
  '█': [[0,0,1,1]], '▀': [[0,0,1,.5]], '▄': [[0,.5,1,.5]], '▌': [[0,0,.5,1]], '▐': [[.5,0,.5,1]],
  '▁': [[0,.875,1,.125]], '▂': [[0,.75,1,.25]], '▃': [[0,.625,1,.375]], '▅': [[0,.375,1,.625]],
  '▆': [[0,.25,1,.75]], '▇': [[0,.125,1,.875]], '▔': [[0,0,1,.125]], '▕': [[.875,0,.125,1]], '▏': [[0,0,.125,1]],
  '▖': [[0,.5,.5,.5]], '▗': [[.5,.5,.5,.5]], '▘': [[0,0,.5,.5]], '▝': [[.5,0,.5,.5]],
  '▙': [[0,0,.5,1],[.5,.5,.5,.5]], '▛': [[0,0,1,.5],[0,.5,.5,.5]], '▜': [[0,0,1,.5],[.5,.5,.5,.5]],
  '▟': [[.5,0,.5,1],[0,.5,.5,.5]], '▚': [[0,0,.5,.5],[.5,.5,.5,.5]], '▞': [[.5,0,.5,.5],[0,.5,.5,.5]],
};
const SH = { '░': 1, '▒': 2, '▓': 3 };   // 음영: 점 무늬로 그린다

function hex2rgb(h) { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
function rgb2hex(r, g, b) { return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''); }
/* a를 b 쪽으로 t만큼 섞는다(t=0이면 a) */
function mix(a, b, t) { const A = hex2rgb(a), B = hex2rgb(b); return rgb2hex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); }
/* 터미널 속성을 실제 글자색 · 배경색으로 푼다(흐리게 = 배경 쪽으로 45%) */
function resolve(c) {
  let fg = c.fg, bg = c.bg;
  if (c.a & AR) { const t = fg; fg = bg; bg = t; }
  if (c.a & AD) fg = mix(fg, bg, 0.45);
  return [fg, bg];
}

function cellCss(c) {
  const [fg, bg] = resolve(c);
  let cls = 'c', css = 'color:' + fg + ';background-color:' + bg + ';', txt = c.ch;
  if (c.w === 2) cls += ' w2';
  if (c.a & AB) cls += ' b';
  if (c.a & AU) cls += ' u';
  const bx = BX[c.ch], bk = BK[c.ch], sh = SH[c.ch];
  if (bx) {
    cls += ' bx'; txt = '';
    if (bx.v) css += '--vd:block;--vw:' + LW[bx.v] + ';--vs:' + LS[bx.v] + ';--vt:' + (bx.u ? '0' : 'calc(50% - ' + (bx.h ? LW[bx.h] : '0px') + '/2)') + ';--vb:' + (bx.d ? '0' : 'calc(50% - ' + (bx.h ? LW[bx.h] : '0px') + '/2)') + ';';
    if (bx.h) css += '--hd:block;--hw:' + LW[bx.h] + ';--hs:' + LS[bx.h] + ';--hl:' + (bx.l ? '0' : 'calc(50% - ' + (bx.v ? LW[bx.v] : '0px') + '/2)') + ';--hr:' + (bx.r ? '0' : 'calc(50% - ' + (bx.v ? LW[bx.v] : '0px') + '/2)') + ';';
  } else if (bk) {
    txt = '';
    const L = [], P = [], S = [];
    for (const [x, y, w, h] of bk) {
      L.push('linear-gradient(' + fg + ',' + fg + ')');
      P.push((w < 1 ? x / (1 - w) * 100 : 0) + '% ' + (h < 1 ? y / (1 - h) * 100 : 0) + '%');
      S.push(w * 100 + '% ' + (h * 100 + 0.6) + '%');
    }
    css += 'background-image:' + L.join(',') + ';background-position:' + P.join(',') + ';background-size:' + S.join(',') + ';background-repeat:no-repeat;';
  } else if (sh) {
    txt = ''; cls += ' sh';
    if (sh === 3) css += 'background-color:' + fg + ';--dot:' + bg + ';--r:34%;';
    else css += '--dot:' + fg + ';--r:' + (sh === 1 ? '30%' : '46%') + ';';
  }
  return [cls, css, txt];
}

function mount(el, W, H) {
  el.classList.add('term');
  el.innerHTML = '';
  const spans = new Array(W * H);
  for (let y = 0; y < H; y++) {
    const row = document.createElement('div'); row.className = 'row';
    for (let x = 0; x < W; x++) { const s = document.createElement('span'); s.className = 'c'; row.appendChild(s); spans[y * W + x] = s; }
    el.appendChild(row);
  }
  return { el, W, H, spans, prev: new Array(W * H) };
}
function paint(t, g) {
  for (let i = 0; i < g.c.length; i++) {
    const c = g.c[i];
    const key = c.w === 0 ? 'k' : c.ch + '\u0001' + c.w + c.fg + c.bg + c.a;
    if (t.prev[i] === key) continue;
    t.prev[i] = key;
    const sp = t.spans[i];
    if (c.w === 0) { sp.className = 'c k'; sp.textContent = ''; sp.style.cssText = ''; continue; }
    const [cls, css, txt] = cellCss(c);
    sp.className = cls; sp.style.cssText = css; sp.textContent = txt;
  }
}

/* 작은 도우미 */
function hash(a, b, c) { let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; h ^= h >>> 16; return ((h >>> 0) % 10000) / 10000; }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function ease(t) { t = clamp(t, 0, 1); return 1 - (1 - t) * (1 - t); }

Object.assign(G.STM = G.STM || {}, { cpw, tw, fit, Grid, mount, paint, mix, resolve, hash, clamp, ease, BX, BK, SH, AB, AD, AR, AU });

/* ------------------------------------------------------------------ *
 * 4. 예시 데이터 — 전부 지어낸 것이다(역 · 정류장 · 열차 번호). 노선색만 실제 서울 노선색.
 *    API가 실제로 주는 모양만 쓴다: 열차 위치는 역(사이) 단위, 남은 시간은 초 또는 메시지,
 *    연착 정보는 없음("늦음"은 앱이 정한 기준 10분), 버스는 남은 분 · 정류장 수.
 * ------------------------------------------------------------------ */
const LINE = { name: '2호선', short: '2', color: '#00A84D', dir: '솔내 방면', bound: '솔내행' };
const STATIONS = ['하늘', '바람', '가온', '누리', '다솜', '한빛', '솔내', '새벽'];
const ME = 5;                     // 한빛 = 내 역
const BUS = { name: '간선 701', no: '701', color: '#0068B7', stop: '가람정류장', short: '가람' };
const STOPS = ['별빛', '은행', '구름', '시장', '가람', '역앞'];
const STOPS_FULL = ['별빛사거리', '은행나무길', '구름다리', '시장입구', '가람정류장', '한빛역앞'];
const BME = 4;                    // 가람정류장 = 내 정류장
const LIMIT = 10;                 // 늦음 기준(분) — 앱이 정한 값
const ALTS = [
  { kind: '지하철', name: '4호선', short: '4', color: '#00A5DE', place: '미르역', pshort: '미르', walk: 6, min: 8, stops: 3, unit: '정거장' },
  { kind: '버스', name: '지선 5517', short: '5517', color: '#53B332', place: '누리시장정류장', pshort: '누리시장', walk: 3, min: 4, stops: 2, unit: '정류장' },
  { kind: '버스', name: '광역 9802', short: '9802', color: '#E60012', place: '버들정류장', pshort: '버들', walk: 4, min: 7, stops: 3, unit: '정류장' },
];
const TRAIN_NO = ['2147', '2151'];

/* tick = 새로고침 횟수(0부터). late = 늦음 장면의 데이터 */
function snap(tick, late) {
  const k = Math.min(tick, 2);
  const clock = ['08:12:30', '08:13:00', '08:13:30'][k];
  const calls = 214 + k;
  if (late) {
    return [
      { clock, calls, T1: { min: 14, sec: 840, stops: 5, pos: 0, msg: null }, T2: { min: null, sec: null, stops: 8, pos: null, msg: '8번째 전역 출발' }, B1: { min: 5, stops: 3, pos: 1 }, B2: { min: 12, stops: 7 } },
      { clock, calls, T1: { min: 13, sec: 790, stops: 5, pos: 0.5, msg: '하늘 출발' }, T2: { min: null, sec: null, stops: 7, pos: null, msg: '7번째 전역 출발' }, B1: { min: 4, stops: 2, pos: 2 }, B2: { min: 11, stops: 6 } },
      { clock, calls, T1: { min: 12, sec: 731, stops: 4, pos: 1, msg: null }, T2: { min: null, sec: null, stops: 7, pos: null, msg: '7번째 전역 도착' }, B1: { min: 3, stops: 2, pos: 2 }, B2: { min: 10, stops: 6 } },
    ][k];
  }
  return [
    { clock, calls, T1: { min: 3, sec: 182, stops: 2, pos: 3, msg: null }, T2: { min: null, sec: null, stops: 4, pos: 1.5, msg: '4번째 전역 출발' }, B1: { min: 5, stops: 3, pos: 1 }, B2: { min: 12, stops: 7 } },
    { clock, calls, T1: { min: 2, sec: 118, stops: 1, pos: 4.5, msg: '전역 출발' }, T2: { min: null, sec: null, stops: 3, pos: 2.5, msg: '3번째 전역 출발' }, B1: { min: 4, stops: 2, pos: 2 }, B2: { min: 11, stops: 6 } },
    { clock, calls, T1: { min: 1, sec: 41, stops: 1, pos: 4.75, msg: '전역 출발' }, T2: { min: null, sec: null, stops: 3, pos: 2.5, msg: '3번째 전역 도착' }, B1: { min: 3, stops: 1, pos: 3 }, B2: { min: 10, stops: 5 } },
  ][k];
}
function mmss(sec) { const m = Math.floor(sec / 60), s = sec % 60; return m + '분 ' + String(s).padStart(2, '0') + '초'; }
function mmssColon(sec) { const m = Math.floor(sec / 60), s = sec % 60; return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0'); }
const ERR_NOW = '08:15:04';

/* 아래 한 줄 키 안내. sty = { key, lab } 방향마다 모양만 다르다 */
const KEYS = [['r', '새로고침', 'r'], ['a', '대안', 'a'], ['↑↓', '고르기', 'ArrowDown'], ['?', '도움말', '?'], ['q', '끝내기', 'q']];
function keyline(g, x, y, sty, gap) {
  for (let i = 0; i < KEYS.length; i++) {
    const [k, l, act] = KEYS[i], sx = x;
    x = g.text(x, y, ' ' + k + ' ', sty.key);
    x = g.text(x, y, ' ' + l, sty.lab);
    g.hit(sx, y, x - sx, 1, { key: act });
    if (i < KEYS.length - 1) x = g.text(x, y, ' '.repeat(gap), sty.lab);
  }
  return x;
}
/* 흐르는 글자(전광판 안내 방송 등). 넓은 글자가 왼쪽 끝에 반쯤 걸리면 빈칸이 된다 — 터미널과 같다 */
function marquee(g, x, y, w, s, f, st) {
  const n = tw(s); if (n === 0) return;
  const off = ((f % n) + n) % n;
  g.text(x - off, y, s + s + s, st, [x, x + w]);
}
/* 도움말 · 끝내기 겹창 */
function overlay(g, title, lines, P) {
  const W = g.w, H = g.h;
  const iw = Math.min(W - 6, Math.max(tw(title) + 6, ...lines.map(l => tw(l[0]) + tw(l[1] || '') + 6)));
  const bw = iw + 4, bh = lines.length + 4, x = (W - bw) >> 1, y = (H - bh) >> 1;
  g.fill(x, y, bw, bh, ' ', { bg: P.bg });
  g.box(x, y, bw, bh, { fg: P.frame, bg: P.bg }, P.kind || 'light');
  g.text(x + 2, y, ' ' + title + ' ', { fg: P.title, bg: P.bg, b: 1 });
  lines.forEach((l, j) => {
    const yy = y + 2 + j;
    if (l[1] === undefined) { g.text(x + 2, yy, fit(l[0], iw), { fg: P.text, bg: P.bg }); return; }
    g.text(x + 2, yy, fit(l[0], 6), { fg: P.key, bg: P.bg, b: 1 });
    g.text(x + 8, yy, fit(l[1], iw - 6), { fg: P.text, bg: P.bg });
  });
  g.hit(0, 0, W, H, { key: 'Escape' });
}

/* ================================================================== *
 * 방향 A · 승강장 전광판
 *   검은 바탕에 앰버 LED 도트. 남은 분이 도트 숫자로 크게 뜬다.
 *   새로고침 → 도트가 한 줄씩 넘어가며 바뀐다. 전역을 떠나면 "전역 출발" 줄이 깜빡인다.
 *   늦음 → 도트가 흐려지고 끊긴다. 대안은 아래 보조 안내판에 넘어가며 나온다.
 *   말투: 안내 방송체.
 * ================================================================== */
const PA = {
  bg: '#0A0806', ceil: '#16110B', rod: '#3B3024', frame: '#4D3B27', frameHi: '#8C6A3C', inner: '#0D0906',
  am: '#FFB01F', amHi: '#FFD27E', amMid: '#B4740F', amLo: '#6A4306', off: '#2E1E09', sel: '#2E200B',
  tx: '#EED9B2', mu: '#8F7A5E', line: LINE.color, bus: BUS.color,
};
/* 도트 글꼴: 숫자 5×7, "분" 7×7. '#' = 켜진 LED */
const DOT = {
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['#####', '...#.', '..#..', '...#.', '....#', '#...#', '.###.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['..##.', '.#...', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '...#.', '.##..'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  ' ': ['..', '..', '..', '..', '..', '..', '..'],
  '분': ['.#...#.', '.#####.', '.#...#.', '.#####.', '#######', '#..#...', '#######'],
};
/* 글자열 → 도트 그림(7줄). 글자 사이 1도트 */
function dotBitmap(s) {
  const rows = ['', '', '', '', '', '', ''];
  [...s].forEach((ch, i) => { const gl = DOT[ch] || DOT['-']; for (let r = 0; r < 7; r++) rows[r] += (i ? '.' : '') + gl[r]; });
  return rows;
}
/* LED 바탕(꺼진 도트) — 짝수 칸마다 ▄ 하나. 도트 하나 = 2칸 × 1줄이라 사이가 떠서 LED처럼 보인다 */
function ledField(g, x, y, w, h, color) {
  for (let j = 0; j < h; j++) for (let i = 0; i + 1 < w; i += 2) g.text(x + i, y + j, '▄', { fg: color, bg: PA.inner });
}
/* 도트 그림을 그린다. opt.color, opt.lost(px, py) → 이 도트를 끌지 */
function ledDraw(g, x, y, rows, opt) {
  for (let r = 0; r < rows.length; r++) for (let p = 0; p < rows[r].length; p++) {
    if (rows[r][p] !== '#') continue;
    if (opt.lost && opt.lost(p, r)) continue;
    g.text(x + p * 2, y + r, '▄', { fg: opt.color, bg: PA.inner });
  }
}
/* 숫자 부분만 한 줄씩 넘기는 전광판 넘김. k = 0(옛 숫자) … 8(새 숫자) */
function ledRoll(oldRows, newRows, k) {
  const wd = Math.max(oldRows[0].length, newRows[0].length);
  const pad = rs => rs.map(r => r.padEnd(wd, '.'));
  const seq = pad(oldRows).concat(['.'.repeat(wd)], pad(newRows));
  return seq.slice(k, k + 7);
}
function boardFrame(g, x, y, w, h, title, hi) {
  g.fill(x + 1, y + 1, w - 2, h - 2, ' ', { bg: PA.inner });
  g.box(x, y, w, h, { fg: hi ? PA.frameHi : PA.frame, bg: PA.bg }, 'double');
  if (title) g.text(x + 3, y, ' ' + title + ' ', { fg: PA.mu, bg: PA.bg });
}
function badge(g, x, y, s, color) { return g.text(x, y, ' ' + s + ' ', { fg: '#FFFFFF', bg: color, b: 1 }); }

/* 큰 도트 숫자 + "분". rf 동안 숫자가 넘어간다 */
function bigMinutes(g, x, y, from, to, rf, look) {
  const digNew = to == null ? '--' : String(to), digOld = from == null ? '--' : String(from);
  const nr = dotBitmap(digNew), or_ = dotBitmap(digOld);
  const rows = (rf < 9 && digOld !== digNew) ? ledRoll(or_, nr, rf) : nr;
  ledDraw(g, x, y, rows, look);
  const ux = x + rows[0].length * 2 + 2;
  ledDraw(g, ux, y, DOT['분'], look);
  return ux + 14;
}

function sceneA(g, v) {
  const W = g.w, H = g.h, N = W < 100, P = PA;
  const st = v.state, late = st === 'late', D = v.D1, D0 = v.D0, rf = v.rf, f = v.f;
  g.fill(0, 0, W, H, ' ', { bg: P.bg });

  /* 천장 · 이름표 · 갱신 시각 */
  g.fill(0, 0, W, 1, ' ', { bg: P.ceil });
  g.text(1, 0, '▌', { fg: P.am, bg: P.ceil });
  g.text(2, 0, N ? ' 한빛역 승강장 ' : ' 한빛역  2호선 승강장 ', { fg: P.amHi, bg: P.ceil, b: 1 });
  let clockTxt = D.clock, callTxt = D.calls + '/1000';
  if (st === 'loading') { clockTxt = '--:--:--'; callTxt = '213/1000'; }
  if (st === 'empty') { clockTxt = '--:--:--'; callTxt = '0/1000'; }
  if (st === 'error') { clockTxt = v.err === 'net' ? '08:12:30' : '--:--:--'; callTxt = v.err === 'quota' ? '1000/1000' : '214/1000'; }
  const busy = rf < 8;
  const right = (N ? '' : '갱신 ') + clockTxt + (N ? ' · ' : '   오늘 호출 ') + callTxt + ' ';
  g.rtext(W - 1, 0, right, { fg: busy ? P.amHi : P.mu, bg: P.ceil, b: busy ? 1 : 0 });
  // 매다는 쇠막대
  const rods = N ? [6, 53] : [8, 70, 86, 110];
  for (const x of rods) g.text(x, 1, '║', { fg: P.rod, bg: P.bg });

  if (st === 'empty') return emptyA(g, v);

  /* --- 판 자리 --- */
  const M = N ? { x: 0, y: 2, w: 60, h: 15 } : { x: 2, y: 2, w: 76, h: 16 };
  const B = N ? { x: 0, y: 17, w: 60, h: 6 } : { x: 80, y: 2, w: 38, h: 16 };
  const S = N ? { x: 0, y: 23, w: 60, h: 10 } : { x: 2, y: 19, w: 116, h: 13 };

  const errKey = st === 'error' && v.err === 'key', errQ = st === 'error' && v.err === 'quota', errNet = st === 'error' && v.err === 'net';
  const loading = st === 'loading';

  /* 도트 모양: 보통 · 늦음(흐리고 끊김) · 끊김(더 많이 끊김) · 멈춤(흐림) */
  const lostLate = (p, r) => hash(p, r, Math.floor(f / 2)) < 0.30 || (hash(r, 7, Math.floor(f / 5)) < 0.12);
  const lostNet = (p, r) => hash(p, r, Math.floor(f / 1)) < 0.55;
  let look = { color: P.am };
  if (late) look = { color: P.amMid, lost: v.still ? (p, r) => hash(p, r, 3) < 0.3 : lostLate };
  if (errNet) look = { color: P.amLo, lost: v.still ? (p, r) => hash(p, r, 5) < 0.5 : lostNet };
  if (errKey || errQ) look = { color: P.amLo };

  /* ===== 지하철 판 ===== */
  boardFrame(g, M.x, M.y, M.w, M.h, null, false);
  const ix = M.x + 2, iw = M.w - 4;
  let x = badge(g, ix, M.y + 1, LINE.short, P.line);
  x = g.text(x + 1, M.y + 1, LINE.name + '  ', { fg: P.tx, bg: P.inner });
  g.text(x, M.y + 1, LINE.bound, { fg: P.amHi, bg: P.inner, b: 1 });
  let tag = '이번 열차', tagSt = { fg: P.mu, bg: P.inner };
  if (late) { tag = '늦어짐 · 기준 ' + LIMIT + '분 넘음'; tagSt = { fg: P.amHi, bg: P.inner, b: 1, r: v.still || (f % 8) < 5 }; }
  if (st === 'error') { tag = errNet ? '수신 끊김' : '안내 중지'; tagSt = { fg: P.amHi, bg: P.inner, b: 1, r: errNet ? (v.still || (f % 6) < 3) : 1 }; }
  if (loading) { tag = '수신 대기'; }
  g.rtext(ix + iw, M.y + 1, ' ' + tag + ' ', tagSt);

  const fy = M.y + 3, fw = N ? iw : 44;
  ledField(g, ix, fy, fw, 7, P.off);
  if (loading) {
    // 켜지는 중: 도트가 비스듬히 줄지어 지나간다
    for (let r = 0; r < 7; r++) for (let p = 0; p * 2 + 1 < fw; p++)
      if (((p + r * 2 - v.af) % 14 + 14) % 14 < 2) g.text(ix + p * 2, fy + r, '▄', { fg: P.amMid, bg: P.inner });
  } else if (errQ) {
    ledDraw(g, ix + 2, fy, dotBitmap('1000'), look);
  } else if (errKey) {
    bigMinutes(g, ix + 2, fy, null, null, 99, look);
  } else {
    bigMinutes(g, ix + 2, fy, D0.T1.min, D.T1.min, rf, look);
  }

  /* 글자 안내: 넓으면 오른쪽 칸, 좁으면 도트 아래 한 줄 */
  const blinkDep = D.T1.msg === '전역 출발' && rf >= 8 && rf < 22 && !v.still;
  const depOn = !blinkDep || (rf % 4) < 2;
  const lines = [];
  if (loading) lines.push(['전광판을 켜는 중입니다', P.amHi], ['잠시만 기다려 주십시오', P.tx], ['첫 안내를 받는 중입니다', P.mu]);
  else if (errKey) lines.push(['인증키가 없습니다', P.amHi], ['열차 안내를 멈췄습니다', P.tx], ['.env 에 SEOUL_SUBWAY_KEY', P.tx], ['를 넣고 r 을 눌러 주십시오', P.tx]);
  else if (errQ) lines.push(['오늘 안내 횟수를', P.amHi], ['모두 썼습니다', P.amHi], ['0시에 다시 안내합니다', P.tx], ['마지막 안내 08:12:30', P.mu]);
  else if (errNet) lines.push(['통신이 끊겼습니다', P.amHi], ['08:12:30 안내 기준', P.tx], ['다시 연결하는 중' + ' ▄▄▄'.slice(0, 1 + (v.still ? 3 : (f >> 2) % 4)), P.mu]);
  else {
    lines.push(['도착까지', P.mu]);
    lines.push([D.T1.sec != null ? mmss(D.T1.sec) : D.T1.msg, late ? P.amMid : P.amHi, 1]);
    lines.push([D.T1.msg ? D.T1.msg : D.T1.stops + '정거장 전', P.tx, 0, D.T1.msg === '전역 출발']);
    lines.push(['지금 ' + STATIONS[Math.floor(D.T1.pos)] + (D.T1.pos % 1 ? ' ~ ' + STATIONS[Math.ceil(D.T1.pos)] : ''), P.mu]);
    if (late) lines.push(['늦어지고 있습니다', P.amHi, 1]);
  }
  if (!N) {
    const tx0 = ix + fw + 2, tw0 = ix + iw - tx0;
    lines.forEach((l, j) => {
      const yy = fy + (j < 2 ? j : j + 1);
      const dep = l[3];
      g.text(tx0, yy, fit(l[0], tw0), { fg: l[1], bg: P.inner, b: l[2] || dep, r: dep && !depOn });
    });
  } else {
    // 좁은 판은 한 줄. 상태마다 따로 적는다("도착까지" 같은 머리말만 뺀다)
    let sOne;
    if (loading) sOne = '전광판을 켜는 중 · 첫 안내를 받아 오고 있습니다';
    else if (errKey) sOne = '인증키가 없습니다 · .env 에 SEOUL_SUBWAY_KEY';
    else if (errQ) sOne = '오늘 안내 횟수를 모두 썼습니다 · 0시에 다시';
    else if (errNet) sOne = '통신이 끊겼습니다 · 08:12:30 안내 기준';
    else sOne = lines.slice(1, 4).map(l => l[0]).join(' · ');
    const dep = lines.some(l => l[3]);
    g.text(ix, fy + 7, fit(sOne, iw), { fg: late || st === 'error' ? P.amHi : P.tx, bg: P.inner, r: dep && !depOn, b: dep });
  }

  // 구분선 · 다음 열차 · 안내 방송
  const sy = N ? M.y + 11 : M.y + 11;
  g.text(ix, sy, '╌'.repeat(iw), { fg: P.amLo, bg: P.inner });
  const ny = sy + 1;
  if (!loading && !errKey) {
    x = g.text(ix, ny, '다음 열차  ', { fg: P.mu, bg: P.inner });
    x = g.text(x, ny, LINE.bound + '  ', { fg: P.tx, bg: P.inner });
    g.text(x, ny, D.T2.msg, { fg: errNet || errQ ? P.amLo : P.am, bg: P.inner });
  } else g.text(ix, ny, '다음 열차  --', { fg: P.mu, bg: P.inner });
  const my = N ? M.y + 13 : M.y + 14;
  let ann;
  if (loading) ann = '잠시만 기다려 주십시오 · 첫 운행 정보를 받아 오고 있습니다 · ';
  else if (errKey) ann = '열차 운행 정보를 받을 수 없습니다 · 인증키를 확인해 주십시오 · ';
  else if (errQ) ann = '오늘 안내를 마쳤습니다 · 마지막 안내는 08:12:30 기준입니다 · ';
  else if (errNet) ann = '통신이 끊겨 마지막 안내를 보여 드리고 있습니다 · ';
  else if (late) ann = '이번 열차는 ' + D.T1.min + '분 후 도착할 예정입니다 · 늦어지고 있으니 보조 안내판의 다른 길을 이용해 주시기 바랍니다 · ';
  else if (D.T1.msg === '전역 출발') ann = '이번 열차는 전역을 출발하였습니다 · ' + D.T1.min + '분 후 도착합니다 · 안전선 밖으로 물러서 주시기 바랍니다 · ';
  else ann = '이번 열차는 ' + D.T1.min + '분 후 도착합니다 · 안전선 밖으로 한 걸음 물러서 주시기 바랍니다 · ';
  g.text(ix, my, ' 안내 ', { fg: P.inner, bg: P.amMid, b: 1 });
  marquee(g, ix + 7, my, iw - 7, ann + '   ', v.still ? 0 : f, { fg: P.am, bg: P.inner });

  /* ===== 버스 판 ===== */
  boardFrame(g, B.x, B.y, B.w, B.h, null, false);
  const bx = B.x + 2, bw = B.w - 4;
  x = badge(g, bx, B.y + 1, BUS.no, P.bus);
  g.text(x + 1, B.y + 1, BUS.stop, { fg: P.amHi, bg: P.inner, b: 1 });
  const busDead = loading;
  const busStale = errNet;
  if (!N) {
    g.rtext(bx + bw, B.y + 1, '이번 버스', { fg: P.mu, bg: P.inner });
    ledField(g, bx, B.y + 3, bw, 7, P.off);
    if (busDead) {
      for (let r = 0; r < 7; r++) for (let p = 0; p * 2 + 1 < bw; p++)
        if (((p + r * 2 - v.af - 5) % 14 + 14) % 14 < 2) g.text(bx + p * 2, B.y + 3 + r, '▄', { fg: P.amMid, bg: P.inner });
    } else bigMinutes(g, bx + 2, B.y + 3, D0.B1.min, D.B1.min, rf, busStale ? look : { color: P.am });
    g.text(bx, B.y + 11, '╌'.repeat(bw), { fg: P.amLo, bg: P.inner });
    if (!busDead) {
      g.text(bx, B.y + 12, fit(D.B1.stops + '정류장 전 · 지금 ' + STOPS_FULL[D.B1.pos], bw), { fg: busStale ? P.mu : P.tx, bg: P.inner });
      g.text(bx, B.y + 13, fit('다음 버스  ' + D.B2.min + '분 후 · ' + D.B2.stops + '정류장 전', bw), { fg: P.mu, bg: P.inner });
    }
    g.text(bx, B.y + 14, ' 안내 ', { fg: P.inner, bg: P.amMid, b: 1 });
    const bann = busDead ? '버스 안내를 준비하고 있습니다 · ' : busStale ? '마지막 안내 08:12:30 기준입니다 · ' :
      BUS.no + '번 버스가 ' + D.B1.min + '분 후 도착합니다 · ';
    marquee(g, bx + 7, B.y + 14, bw - 7, bann + '   ', v.still ? 0 : f + 11, { fg: P.am, bg: P.inner });
  } else {
    const t1 = busDead ? '이번 버스  --' : '이번 버스  ' + D.B1.min + '분 후 · ' + D.B1.stops + '정류장 전';
    const t2 = busDead ? '다음 버스  --' : '다음 버스  ' + D.B2.min + '분 후 · ' + D.B2.stops + '정류장 전';
    g.text(bx, B.y + 2, fit(t1, bw), { fg: busStale ? P.mu : P.am, bg: P.inner, b: 1 });
    g.text(bx, B.y + 3, fit(t2, bw), { fg: P.mu, bg: P.inner });
    if (!busDead) g.text(bx, B.y + 4, fit('지금 ' + STOPS_FULL[D.B1.pos], bw), { fg: P.mu, bg: P.inner });
  }

  /* ===== 보조 안내판 ===== */
  subBoardA(g, v, S);

  /* 키 안내 */
  g.fill(0, H - 2, W, 1, ' ', { bg: P.bg });
  g.text(N ? 1 : 2, H - 2, N ? '30초마다 자동으로 다시 안내합니다' : '30초마다 자동으로 다시 안내합니다 · 키를 누르시거나 글자를 누르십시오', { fg: P.mu, bg: P.bg });
  keyline(g, N ? 1 : 2, H - 1, { key: { fg: P.bg, bg: P.am, b: 1 }, lab: { fg: P.tx, bg: P.bg } }, N ? 1 : 2);
}

function subBoardA(g, v, S) {
  const P = PA, N = g.w < 100, st = v.state, D = v.D1, f = v.f;
  const late = st === 'late';
  boardFrame(g, S.x, S.y, S.w, S.h, late ? '보조 안내판 · 다른 길 안내' : '보조 안내판', late);
  const ix = S.x + 2, iw = S.w - 4;
  const selBg = P.sel;
  if (st === 'loading') {
    g.text(ix, S.y + 2, '첫 안내를 준비하고 있습니다', { fg: P.tx, bg: P.inner });
    const k = v.still ? 3 : (v.af >> 1) % 4;
    for (let i = 0; i < 3; i++) g.text(ix + 28 + i * 2, S.y + 2, '▄', { fg: i < k ? P.am : P.off, bg: P.inner });
    return;
  }
  if (late) {
    /* 넘어가는 안내 카드 한 장 + 목록 */
    const n = ALTS.length;
    const PER = 24;
    const cur = v.userSel ? v.sel : (v.still ? 0 : Math.floor(v.af / PER) % n);
    const phase = v.userSel ? (v.f - v.selAt) : (v.still ? 99 : v.af % PER);
    const prev = v.userSel ? (v.prevSel == null ? cur : v.prevSel) : (cur + n - 1) % n;
    const card = a => {
      const l1 = [[' ' + a.short + ' ', { fg: '#FFFFFF', bg: a.color, b: 1 }], ['  ' + a.name + '  ' + a.place, { fg: P.amHi, bg: P.inner, b: 1 }]];
      const l2 = [[(a.kind === '지하철' ? '열차 ' : '버스 ') + a.min + '분 후 도착합니다 · ' + a.stops + a.unit + ' 전 · 걸어서 ' + a.walk + '분', { fg: P.am, bg: P.inner }]];
      return [l1, l2];
    };
    const blank = [[['', {}]]];
    const seq = [...card(ALTS[prev]), blank[0], ...card(ALTS[cur])];
    const k = (phase < 3 && prev !== cur) ? phase + 1 : 3;
    const view = seq.slice(k, k + 2);
    view.forEach((segs, j) => { let x = ix; for (const [s, sty] of segs) x = g.text(x, S.y + 1 + j, s, Object.assign({ bg: P.inner }, sty)); });
    g.rtext(ix + iw, S.y + 1, (cur + 1) + ' / ' + n + ' ', { fg: P.mu, bg: P.inner });
    g.text(ix, S.y + 3, '╌'.repeat(iw), { fg: P.amLo, bg: P.inner });
    g.items = n;
    ALTS.forEach((a, i) => {
      const y = S.y + 4 + i, on = i === cur;
      const st0 = { fg: on ? P.amHi : P.tx, bg: on ? selBg : P.inner, b: on ? 1 : 0 };
      g.fill(ix - 1, y, iw + 2, 1, ' ', { bg: st0.bg });
      let x = g.text(ix, y, on ? '▸ ' : '  ', st0);
      x = g.text(x, y, (i + 1) + ' ', { fg: P.mu, bg: st0.bg });
      // 줄마다 작은 LED 조각: 가까울수록 많이 켜진다
      const lit = Math.max(1, 5 - Math.floor(a.min / 2));
      for (let d = 0; d < 5; d++) g.text(x + d * 2, y, '▄', { fg: d < lit ? (on ? P.amHi : P.am) : P.off, bg: st0.bg });
      x += N ? 10 : 11;
      x = g.text(x, y, fit(a.name, N ? 10 : 11), st0);
      x = g.text(x, y, fit(N ? a.pshort : a.place, N ? 9 : 16), st0);
      x = g.text(x, y, fit(a.min + '분 후', N ? 7 : 9), { fg: on ? P.amHi : P.am, bg: st0.bg, b: 1 });
      g.text(x, y, fit('걸어서 ' + a.walk + '분' + (N ? '' : ' · ' + a.stops + a.unit + ' 전'), ix + iw - x), { fg: P.mu, bg: st0.bg });
      g.hit(S.x, y, S.w, 1, { sel: i });
    });
    g.text(ix, S.y + S.h - 2, fit(v.userSel ? '↑↓ 로 다른 길을 넘겨 보실 수 있습니다' : N ? '다른 길을 차례로 넘깁니다 · ↑↓ 로 고르십시오' : '다른 길 안내를 차례로 넘겨 드리고 있습니다 · ↑↓ 로 고르십시오', iw), { fg: P.mu, bg: P.inner });
    return;
  }
  /* 보통: 지켜보는 줄 넷 */
  const errKey = st === 'error' && v.err === 'key', stale = st === 'error' && v.err !== 'key';
  const rows = [
    { badge: LINE.short, color: LINE.color, name: LINE.name, dir: LINE.bound, kind: '이번 열차', t: D.T1, sub: 1 },
    { badge: LINE.short, color: LINE.color, name: LINE.name, dir: LINE.bound, kind: '다음 열차', t: D.T2, sub: 1 },
    { badge: BUS.no, color: BUS.color, name: BUS.name, dir: BUS.short, kind: '이번 버스', t: D.B1, bus: 1 },
    { badge: BUS.no, color: BUS.color, name: BUS.name, dir: BUS.short, kind: '다음 버스', t: D.B2, bus: 1 },
  ];
  g.items = rows.length;
  rows.forEach((r, i) => {
    const y = S.y + 1 + i * (N ? 1 : 2), on = i === v.sel;
    const dead = errKey && r.sub;
    const st0 = { fg: on ? P.amHi : (dead ? P.mu : P.tx), bg: on ? selBg : P.inner, b: on ? 1 : 0 };
    g.fill(ix - 1, y, iw + 2, 1, ' ', { bg: st0.bg });
    let x = g.text(ix, y, on ? '▸ ' : '  ', st0);
    const lit = dead ? 0 : r.t.stops == null ? 1 : Math.max(1, 5 - r.t.stops + (r.bus ? 1 : 0));
    for (let d = 0; d < 5; d++) g.text(x + d * 2, y, '▄', { fg: d < lit ? (stale ? P.amLo : on ? P.amHi : P.am) : P.off, bg: st0.bg });
    x += 11;
    x = g.text(x, y, fit(r.badge, 5, 'c'), { fg: '#FFFFFF', bg: r.color, b: 1 }) + 1;   // 배지 폭을 5칸으로 맞춰 열을 세운다
    if (!N) x = g.text(x, y, fit(r.dir, 7), st0);
    x = g.text(x, y, fit(r.kind, 10), { fg: P.mu, bg: st0.bg });
    let main, sub;
    if (dead) { main = '--'; sub = '인증키 없음'; }
    else if (r.t.min != null) { main = r.t.min + '분 후'; sub = r.t.stops + (r.bus ? '정류장' : '정거장') + ' 전'; }
    else { main = r.t.msg; sub = ''; }
    if (r.sub && r.t.msg === '전역 출발' && !dead) sub = '전역 출발';
    const blinking = r.sub && i === 0 && r.t.msg === '전역 출발' && v.rf >= 8 && v.rf < 22 && !v.still && (v.rf % 4) >= 2;
    x = g.text(x, y, fit(main, N ? 16 : 18), { fg: stale ? P.amLo : on ? P.amHi : P.am, bg: st0.bg, b: 1 });
    x = g.text(x, y, fit(sub, N ? ix + iw - x : 14), { fg: P.tx, bg: st0.bg, r: blinking });
    if (!N) g.text(x, y, fit(stale ? '08:12:30 기준' : '', ix + iw - x), { fg: P.mu, bg: st0.bg });
    g.hit(S.x, y, S.w, 1, { sel: i });
  });
  const hy = S.y + S.h - 2;
  g.text(ix, hy, fit(errKey ? '버스 안내는 따로 받고 있어 계속 나옵니다' : stale ? '마지막으로 받은 안내를 흐리게 보여 드리고 있습니다' : N ? '늦어지면 이 판에 다른 길이 나옵니다 · a 로 미리 보기' : '늦어지면 이 판에 다른 길을 안내해 드립니다 · a 로 미리 보실 수 있습니다', iw), { fg: P.mu, bg: P.inner });
}

function emptyA(g, v) {
  const W = g.w, H = g.h, N = W < 100, P = PA, f = v.f;
  const M = N ? { x: 0, y: 2, w: 60, h: 31 } : { x: 2, y: 2, w: 116, h: 31 };
  boardFrame(g, M.x, M.y, M.w, M.h, '승강장 미지정', false);
  const ix = M.x + 2, iw = M.w - 4;
  ledField(g, ix, M.y + 2, iw, 15, P.off);
  // 대기 중인 LED가 군데군데 깜빡인다
  if (!v.still) for (let r = 0; r < 15; r++) for (let p = 0; p * 2 + 1 < iw; p++)
    if (hash(p, r, Math.floor(f / 3)) < 0.012) g.text(ix + p * 2, M.y + 2 + r, '▄', { fg: P.amLo, bg: P.inner });
  const big = dotBitmap('--');
  const bwid = big[0].length * 2 + 2 + 14;
  const bx = ix + ((iw - bwid) >> 1) & ~1;
  const pulse = v.still ? 1 : (Math.floor(f / 6) % 2);
  ledDraw(g, bx, M.y + 6, big, { color: pulse ? P.am : P.amMid });
  ledDraw(g, bx + big[0].length * 2 + 2, M.y + 6, DOT['분'], { color: pulse ? P.am : P.amMid });
  let y = M.y + 18;
  g.ctext(ix, iw, y, '안내할 승강장이 정해지지 않았습니다', { fg: P.amHi, bg: P.inner, b: 1 }); y += 2;
  g.ctext(ix, iw, y, N ? '경로 파일 route.toml 을 만드시면' : '경로 파일 route.toml 을 만드시면 이 전광판에 내 승강장이 뜹니다', { fg: P.tx, bg: P.inner }); y++;
  if (N) { g.ctext(ix, iw, y, '이 전광판에 내 승강장이 뜹니다', { fg: P.tx, bg: P.inner }); }
  y += 2;
  const ex = ['[[지하철]]  역 = "한빛"   노선 = "2호선"   방면 = "솔내"', '[[버스]]    정류장 = "가람"   노선 = "701"'];
  const exN = ['[[지하철]] 역="한빛" 노선="2호선" 방면="솔내"', '[[버스]]   정류장="가람" 노선="701"'];
  const E = N ? exN : ex, ew = Math.max(...E.map(tw)) + 4, ex0 = ix + ((iw - ew) >> 1);
  g.fill(ex0, y, ew, E.length + 2, ' ', { bg: '#140E07' });
  E.forEach((l, j) => g.text(ex0 + 2, y + 1 + j, l, { fg: P.am, bg: '#140E07' }));
  y += E.length + 3;
  g.ctext(ix, iw, y, '(예시 · 파일 이름과 형식은 M2에서 정합니다)', { fg: P.mu, bg: P.inner });
  const my = M.y + M.h - 2;
  g.text(ix, my, ' 안내 ', { fg: P.inner, bg: P.amMid, b: 1 });
  marquee(g, ix + 7, my, iw - 7, '승강장이 정해지면 바로 안내를 시작합니다 · 경로 파일을 기다리고 있습니다 ·    ', v.still ? 0 : f, { fg: P.am, bg: P.inner });
  g.text(N ? 1 : 2, H - 2, fit('파일을 만든 뒤 r 을 누르시면 다시 읽습니다', W - 2), { fg: P.mu, bg: P.bg });
  keyline(g, N ? 1 : 2, H - 1, { key: { fg: P.bg, bg: P.am, b: 1 }, lab: { fg: P.tx, bg: P.bg } }, N ? 1 : 2);
}

const HELP_A = {
  title: '도움말 · 키 안내',
  lines: [['r', '지금 바로 다시 안내합니다'], ['a', '다른 길 안내를 켜고 끕니다'], ['↑ ↓', '안내 줄을 고릅니다'], ['?', '이 안내를 닫습니다'], ['q', '안내를 마칩니다'], ['', ''], ['30초마다 자동으로 다시 안내합니다']],
  quit: ['안내를 마칩니다', [['오늘도 안전한 출근길 되십시오'], ['q 를 한 번 더 누르시면 터미널로 돌아갑니다'], ['(목업에서는 Esc 로 닫습니다)']]],
  pal: { bg: '#0D0906', frame: PA.frameHi, title: PA.amHi, text: PA.tx, key: PA.am, kind: 'double' },
};

/* ================================================================== *
 * 방향 B · 노선 띠
 *   내 출퇴근 길만 오려 낸 가로 노선도. 역 ○ · 내 역 ◉ · 열차 ▶ · 선은 실제 노선색.
 *   새로고침 → ▶가 다음 칸으로 미끄러진다. 늦음 → 선이 ╌로 끊기고 갈림길이 갈라져 나온다.
 *   말투: 짧은 메모체.
 * ================================================================== */
const PB = {
  bg: '#0F1215', paper: '#1A1F25', tx: '#DDE2E7', mu: '#828C96', faint: '#3A424B', rule: '#232930',
  line: LINE.color, bus: BUS.color, accent: '#FF4F9A', train: '#FFFFFF', sel: '#1D252D', trunk: '#5D6873',
};
/* 모눈종이 점: 다 그린 뒤 비어 있는 줄에만 찍는다(글자 줄은 깨끗하게) */
function paperB(g, y0, y1) {
  for (let y = y0; y < y1; y++) {
    let empty = true;
    for (let x = 0; x < g.w; x++) { const c = g.at(x, y); if (c.ch !== ' ' || c.bg !== PB.bg) { empty = false; break; } }
    if (empty) for (let x = 2; x < g.w; x += 4) g.text(x, y, '·', { fg: PB.paper, bg: PB.bg });
  }
}
/*
 * 띠 하나. o = { y, idx(보이는 역 번호들), x0, dx, me, names, color, ch(선 글자), trains[{pos, from, cap, capBelow, bold}],
 *               broken(끊긴 구간 [a, b] 역 번호), grey, dimAll, rf, still, drawTo(그려진 끝 x · 로딩) }
 */
function stripB(g, o) {
  const P = PB, first = o.idx[0], last = o.idx[o.idx.length - 1];
  const X = p => Math.round(o.x0 + o.dx * (p - first));
  const xL = 1, xR = g.w - 2, y = o.y;
  let col = o.grey ? P.faint : o.color;
  if (o.dimAll) col = mix(col, P.bg, 0.45);
  const dashCol = mix(o.color, P.bg, 0.55);
  // 선
  for (let x = xL; x <= xR; x++) {
    if (o.drawTo != null && x > o.drawTo) break;
    let ch = o.ch, c = col;
    if (o.broken && x > X(o.broken[0]) && x < X(o.broken[1])) { ch = o.ch === '━' ? '╍' : '╌'; c = dashCol; }
    if (o.cutAfter != null && x > o.cutAfter) { ch = '╌'; c = P.faint; }
    g.text(x, y, ch, { fg: c, bg: P.bg });
  }
  if (o.drawTo == null || o.drawTo >= xR) g.text(xR + 1, y, '▸', { fg: col, bg: P.bg });
  // 역
  o.idx.forEach(i => {
    const x = X(i); if (o.drawTo != null && x > o.drawTo) return;
    const me = i === o.me;
    g.text(x, y, me ? '◉' : '○', { fg: me ? P.accent : col, bg: P.bg, b: me });
    const nm = o.names[i];
    if (me) {
      const lab = ' ' + nm + ' ';
      g.text(x - (tw(lab) >> 1), y + 1, lab, { fg: P.bg, bg: P.accent, b: 1 });
      g.text(x, y - 1, '▼', { fg: P.accent, bg: P.bg });
    } else g.text(x - (tw(nm) >> 1) + (tw(nm) % 2 ? 0 : 0), y + 1, nm, { fg: o.grey ? P.faint : P.mu, bg: P.bg });
  });
  // 열차
  for (const t of o.trains || []) {
    if (t.pos == null) {
      if (t.cap) g.text(xL, t.capBelow ? y + 2 : y - 2, '◂ ' + t.cap, { fg: t.bold ? P.tx : P.mu, bg: P.bg, b: t.bold });
      continue;
    }
    let p = t.pos;
    const moving = t.from != null && t.from !== t.pos && o.rf < 9 && !o.still;
    if (moving) p = t.from + (t.pos - t.from) * ease(o.rf / 8);
    let x = Math.round(o.x0 + o.dx * (p - first));
    if (x < xL) {   // 화면 왼쪽 밖
      g.text(xL, y, '◂', { fg: P.train, bg: P.bg, b: 1 });
      if (t.cap) g.text(xL, t.capBelow ? y + 2 : y - 2, '◂ ' + t.cap, { fg: t.bold ? P.tx : P.mu, bg: P.bg, b: t.bold });
      continue;
    }
    // 지나온 자리가 잠깐 밝다(미끄러진 흔적)
    if (t.from != null && t.from !== t.pos && o.rf < 14 && !o.still) {
      const x0 = Math.round(o.x0 + o.dx * (t.from - first));
      const glow = mix(o.color, '#FFFFFF', 0.55 * (1 - clamp((o.rf - 6) / 8, 0, 1)));
      for (let k = x0; k < x; k++) { const c = g.at(k, y); if (c && (c.ch === o.ch)) g.text(k, y, o.ch, { fg: glow, bg: P.bg }); }
    }
    g.text(x, y, '▶', { fg: o.grey ? P.faint : P.train, bg: P.bg, b: 1 });
    if (t.cap) {
      const cy = t.capBelow ? y + 2 : y - 2;
      const s = '▶ ' + t.cap;
      const cx = Math.min(Math.max(xL, x - 1), g.w - 1 - tw(s));
      g.text(cx, cy, '▶', { fg: o.dimAll ? P.mu : o.color, bg: P.bg });
      g.text(cx + 2, cy, t.cap, { fg: t.bold ? P.tx : P.mu, bg: P.bg, b: t.bold });
      if (!t.capBelow) g.text(x, y - 1, '╷', { fg: P.faint, bg: P.bg });
    }
  }
}
/* 줄 앞의 작은 노선 띠 조각(9칸): 내 역 ◉ 은 7번째 칸, 열차 ▶ 는 남은 정거장만큼 왼쪽 */
function miniStrip(g, x, y, stops, dep, color, ch, bg, bus) {
  for (let i = 0; i < 9; i++) g.text(x + i, y, ch, { fg: color, bg });
  for (let i = 0; i <= 6; i += 2) g.text(x + i, y, '○', { fg: color, bg });
  g.text(x + 6, y, '◉', { fg: PB.accent, bg, b: 1 });
  if (stops == null) return;
  const c = 6 - stops * 2 + (dep ? 1 : 0);
  if (c < 0) g.text(x, y, '◂', { fg: PB.train, bg, b: 1 });
  else g.text(x + c, y, '▶', { fg: PB.train, bg, b: 1 });
}

function sceneB(g, v) {
  const W = g.w, H = g.h, N = W < 100, P = PB;
  const st = v.state, late = st === 'late', D = v.D1, D0 = v.D0, f = v.f, rf = v.rf;
  const errKey = st === 'error' && v.err === 'key', errQ = st === 'error' && v.err === 'quota', errNet = st === 'error' && v.err === 'net';
  g.fill(0, 0, W, H, ' ', { bg: P.bg });

  /* 머리 줄 */
  g.fill(0, 0, W, 1, ' ', { bg: P.bg });
  let x = g.text(1, 0, '출근', { fg: P.tx, bg: P.bg, b: 1 });
  x = g.text(x, 0, ' · 내 길', { fg: P.mu, bg: P.bg });
  let clock = D.clock, calls = D.calls + '/1000';
  if (st === 'loading' || st === 'empty') { clock = '--:--'; calls = st === 'empty' ? '0/1000' : '213/1000'; }
  if (st === 'error') { clock = v.err === 'net' ? '08:12:30' : '--:--'; calls = errQ ? '1000/1000' : '214/1000'; }
  const busy = rf < 8;
  g.rtext(W - 1, 0, (busy ? '갱신 중 · ' : '갱신 ') + clock + ' · 호출 ' + calls, { fg: busy ? P.tx : P.mu, bg: P.bg, b: busy });
  g.hline(0, 1, W, '─', { fg: P.rule, bg: P.bg });

  if (st === 'empty') return emptyB(g, v);

  /* 2호선 띠 */
  // 좁은 화면은 역 여섯. 늦으면 늦은 열차가 보이게 한 역 왼쪽으로 민다
  const idx = N ? (late ? [0, 1, 2, 3, 4, 5] : [1, 2, 3, 4, 5, 6]) : [0, 1, 2, 3, 4, 5, 6, 7];
  const geo = N ? { x0: 4, dx: 10 } : { x0: 6, dx: 15 };
  const xMe = Math.round(geo.x0 + geo.dx * (ME - idx[0]));
  const y1 = 5;
  x = g.text(1, 2, '━━', { fg: errKey ? P.faint : P.line, bg: P.bg });
  x = g.text(x + 1, 2, LINE.name, { fg: P.tx, bg: P.bg, b: 1 });
  x = g.text(x, 2, ' · ' + LINE.dir, { fg: P.mu, bg: P.bg });
  let note = null;
  if (late) note = ['늦음 · ' + D.T1.min + '분 > 기준 ' + LIMIT + '분', P.tx];
  if (errKey) note = ['키 없음 · .env 에 SEOUL_SUBWAY_KEY', P.tx];
  if (errQ) note = ['오늘 1000/1000 다 씀 · 0시에 다시', P.tx];
  if (errNet) note = ['연결 끊김 · 08:12:30 기준' + (v.still || (f >> 2) % 2 ? ' · 다시 붙는 중' : ''), P.tx];
  if (st === 'loading') note = ['노선 펴는 중 · 첫 응답 기다림', P.mu];
  if (note) g.rtext(W - 2, 2, note[0], { fg: note[1], bg: P.bg, b: 1 });

  const T = [];
  if (st === 'loading') { /* 열차 없음 */ }
  else if (errKey) { /* 키가 없으면 열차를 모른다 */ }
  else {
    const cap1 = late ? D.T1.min + '분 · ' + D.T1.stops + '정거장 전 · 늦음' :
      errQ || errNet ? '3분이었음 · 08:12:30' :
      D.T1.min + '분 · ' + (D.T1.msg ? D.T1.msg : D.T1.stops + '정거장 전');
    T.push({ pos: D.T1.pos, from: D0.T1.pos, cap: cap1, bold: 1 });
    if (!late) T.push({ pos: D.T2.pos, from: D0.T2.pos, cap: '다음 · ' + D.T2.msg, capBelow: 1 });
  }
  const loadTo = st === 'loading' ? (v.still ? W : ((v.af * 5) % (W + 40))) : null;
  stripB(g, { y: y1, idx, x0: geo.x0, dx: geo.dx, me: ME, names: STATIONS, color: P.line, ch: '━', trains: T,
    broken: late ? [D.T1.pos, ME] : null, grey: errKey, dimAll: errQ || errNet, rf, still: v.still, drawTo: loadTo,
    cutAfter: errNet ? xMe + 6 : null });

  /* 늦음: 내 역에서 갈림길이 갈라진다 */
  let busY = 12, memoY = 18;
  if (late) {
    busY = 15; memoY = 21;
    const trunkTop = y1 + 2, n = ALTS.length;
    const grow = v.still ? 999 : v.af;
    const tlen = Math.min(n * 2, Math.floor(grow / 1));
    for (let j = 0; j < tlen; j++) g.text(xMe, trunkTop + j, '┃', { fg: P.trunk, bg: P.bg });
    ALTS.forEach((a, i) => {
      const by = trunkTop + 1 + i * 2, on = i === v.sel;
      const xEnd = 2, full = xMe - xEnd;
      const len = clamp((grow - 2 - i * 3) * 7, 0, full);
      if (len <= 0) return;
      const ac = on ? a.color : mix(a.color, P.bg, 0.25);
      g.text(xMe, by, i === n - 1 ? '┛' : '┫', { fg: P.trunk, bg: P.bg });
      for (let k = 1; k <= len; k++) g.text(xMe - k, by, '━', { fg: ac, bg: P.bg });
      if (len >= full) {
        g.text(xEnd, by, '○', { fg: ac, bg: P.bg, b: 1 });
        const lab = ' ' + (N ? a.pshort : a.place) + ' · ' + (N ? a.short : a.name) + ' · ' + a.min + '분 · 걸어서 ' + a.walk + '분 ';
        const lx = xEnd + 3;
        g.text(lx, by, lab, on ? { fg: P.bg, bg: a.color, b: 1 } : { fg: ac, bg: P.bg, b: 1 });
      }
      g.hit(0, by, xMe + 1, 1, { sel: i });
    });
  }

  /* 버스 띠 */
  const bidx = N ? [1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5];
  const bgeo = N ? { x0: 4, dx: 12 } : { x0: 10, dx: 19 };
  x = g.text(1, busY, '══', { fg: P.bus, bg: P.bg });
  x = g.text(x + 1, busY, BUS.name, { fg: P.tx, bg: P.bg, b: 1 });
  x = g.text(x, busY, ' · ' + BUS.stop + '까지', { fg: P.mu, bg: P.bg });
  const BT = st === 'loading' ? [] : [
    { pos: D.B1.pos, from: D0.B1.pos, cap: errNet ? '5분이었음' : D.B1.min + '분 · ' + D.B1.stops + '정류장 전', bold: 1 },
    { pos: null, cap: '다음 · ' + D.B2.min + '분 · ' + D.B2.stops + '정류장 전', capBelow: 1 },
  ];
  stripB(g, { y: busY + 3, idx: bidx, x0: bgeo.x0, dx: bgeo.dx, me: BME, names: STOPS, color: P.bus, ch: '═', trains: BT,
    rf, still: v.still, dimAll: errNet, drawTo: st === 'loading' ? (v.still ? W : ((v.af * 5 - 20) % (W + 40))) : null,
    cutAfter: errNet ? Math.round(bgeo.x0 + bgeo.dx * (BME - bidx[0])) + 6 : null });

  /* 메모 줄 */
  g.hline(1, memoY - 1, W - 2, '─', { fg: P.rule, bg: P.bg });
  g.text(2, memoY - 1, ' 메모 ', { fg: P.mu, bg: P.bg });
  const rows = [];
  if (late) {
    ALTS.forEach((a, i) => rows.push({ alt: a, i }));
  } else {
    rows.push({ t: D.T1, color: P.line, ch: '━', main: LINE.short + '호선 · ' + (errKey ? '키 없음' : D.T1.min + '분 · ' + (D.T1.msg || D.T1.stops + '정거장 전')), side: errKey ? '' : LINE.bound + ' · ' + mmss(D.T1.sec), dep: D.T1.msg === '전역 출발', dead: errKey });
    rows.push({ t: D.T2, color: P.line, ch: '━', main: LINE.short + '호선 · 다음 · ' + (errKey ? '-' : D.T2.msg), side: errKey ? '' : '초 없음 · 메시지만 옴', dead: errKey });
    rows.push({ t: D.B1, color: P.bus, ch: '═', main: BUS.no + ' · ' + D.B1.min + '분 · ' + D.B1.stops + '정류장 전', side: BUS.short + ' · 지금 ' + STOPS_FULL[D.B1.pos], bus: 1 });
    rows.push({ t: D.B2, color: P.bus, ch: '═', main: BUS.no + ' · 다음 · ' + D.B2.min + '분 · ' + D.B2.stops + '정류장 전', side: '', bus: 1 });
  }
  g.items = rows.length;
  const step = N ? 2 : 2;
  rows.forEach((r, i) => {
    const y = memoY + 1 + i * step, on = i === v.sel;
    const bg = on ? P.sel : P.bg;
    g.fill(1, y, W - 2, 1, ' ', { bg });
    g.text(1, y, on ? '▸' : ' ', { fg: P.accent, bg, b: 1 });
    if (st === 'loading') { g.text(3, y, '·····  ··· · ···', { fg: P.faint, bg }); return; }
    if (r.alt) {
      const a = r.alt;
      g.text(3, y, '○', { fg: a.color, bg, b: 1 });
      for (let k = 4; k < 11; k++) g.text(k, y, '━', { fg: a.color, bg });
      g.text(11, y, i === ALTS.length - 1 ? '┛' : '┫', { fg: P.trunk, bg });
      let xx = g.text(13, y, a.pshort + ' · ' + a.short + ' · ' + a.min + '분', { fg: on ? P.tx : P.tx, bg, b: 1 });
      xx = g.text(xx, y, ' · 걸어서 ' + a.walk + '분', { fg: P.mu, bg });
      if (!N) g.rtext(W - 2, y, a.kind + ' · ' + a.stops + a.unit + ' 전 ', { fg: P.mu, bg });
      g.hit(0, y, W, 1, { sel: i });
      return;
    }
    const stale = errQ || errNet;
    if (r.dead) { for (let k = 0; k < 9; k++) g.text(3 + k, y, r.ch, { fg: P.faint, bg }); }
    else miniStrip(g, 3, y, r.t.stops, r.dep, stale ? mix(r.color, P.bg, 0.45) : r.color, r.ch, bg, r.bus);
    const blinking = r.dep && i === 0 && rf >= 8 && rf < 20 && !v.still && (rf % 4) >= 2;
    g.text(14, y, fit(r.main, N ? 44 : 50), { fg: stale && !r.bus ? P.mu : P.tx, bg, b: on || i === 0, r: blinking });
    if (!N && r.side) g.rtext(W - 2, y, (stale && !r.bus ? '08:12:30 기준 · ' : '') + r.side + ' ', { fg: P.mu, bg });
    g.hit(0, y, W, 1, { sel: i });
  });
  const hy = memoY + 1 + rows.length * step;
  const hint = late ? '갈림길 ' + ALTS.length + '개 · ↑↓ 로 하나 짚기 · a 로 접기' :
    errKey ? '버스 키는 따로라 버스는 계속 옴' : '늦으면 ◉ 에서 갈림길이 갈라짐 · a 로 미리 보기';
  g.text(3, hy, fit(hint, W - 4), { fg: P.mu, bg: P.bg });

  /* 키 */
  g.hline(0, H - 2, W, '─', { fg: P.rule, bg: P.bg });
  keyline(g, 1, H - 1, { key: { fg: P.bg, bg: P.tx, b: 1 }, lab: { fg: P.mu, bg: P.bg } }, N ? 1 : 2);
  if (!N) g.rtext(W - 1, H - 1, '30초마다 자동', { fg: P.faint, bg: P.bg });
  paperB(g, 2, H - 2);
}

function emptyB(g, v) {
  const W = g.w, H = g.h, N = W < 100, P = PB, f = v.f;
  // 흐린 도시 노선망 — 아직 아무 길도 오려 내지 않은 종이
  const dim = c => mix(c, P.bg, 0.72);
  const L = N ? [
    ['#00A84D', [[0, 6], [26, 6], [26, 28], [59, 28]]],
    ['#00A5DE', [[12, 2], [12, 33]]],
    ['#EF7C1C', [[0, 16], [59, 16]]],
    ['#996CAC', [[0, 31], [44, 31], [44, 3], [59, 3]]],
    ['#0068B7', [[52, 2], [52, 21], [0, 21]]],
  ] : [
    ['#00A84D', [[0, 6], [50, 6], [50, 27], [119, 27]]],
    ['#00A5DE', [[30, 2], [30, 33]]],
    ['#EF7C1C', [[0, 16], [119, 16]]],
    ['#996CAC', [[0, 30], [90, 30], [90, 4], [119, 4]]],
    ['#0068B7', [[104, 2], [104, 22], [12, 22], [12, 33]]],
    ['#B7C452', [[64, 2], [64, 12], [119, 12]]],
  ];
  for (const [c, pts] of L) {
    const col = dim(c);
    for (let k = 0; k + 1 < pts.length; k++) {
      const [ax, ay] = pts[k], [bx, by] = pts[k + 1];
      if (ay === by) for (let xx = Math.min(ax, bx); xx <= Math.max(ax, bx); xx++) g.text(xx, ay, (xx - Math.min(ax, bx)) % 9 === 4 ? '○' : '━', { fg: col, bg: P.bg });
      else for (let yy = Math.min(ay, by); yy <= Math.max(ay, by); yy++) g.text(ax, yy, (yy - Math.min(ay, by)) % 5 === 2 ? '○' : '┃', { fg: col, bg: P.bg });
      if (k > 0) {
        const [px, py] = pts[k - 1];
        // 꺾이는 자리: 이전 점과 다음 점이 있는 쪽 둘로 모서리 글자를 고른다
        const side = (qx, qy) => qy < ay ? 'U' : qy > ay ? 'D' : qx < ax ? 'L' : 'R';
        const set = [side(px, py), side(bx, by)].sort().join('');
        const ch = { RU: '┗', LU: '┛', DR: '┏', DL: '┓' }[set] || '╋';
        g.text(ax, ay, ch, { fg: col, bg: P.bg });
      }
    }
  }
  // 오려 낼 자리
  const F = N ? { x: 3, y: 7, w: 54, h: 20 } : { x: 22, y: 8, w: 76, h: 19 };
  g.fill(F.x, F.y, F.w, F.h, ' ', { bg: P.bg });
  const per = [];
  for (let i = 0; i < F.w; i++) per.push([F.x + i, F.y]);
  for (let j = 1; j < F.h; j++) per.push([F.x + F.w - 1, F.y + j]);
  for (let i = F.w - 2; i >= 0; i--) per.push([F.x + i, F.y + F.h - 1]);
  for (let j = F.h - 2; j > 0; j--) per.push([F.x, F.y + j]);
  const head = v.still ? -100 : (f * 3) % per.length;
  per.forEach(([xx, yy], k) => {
    const corner = (xx === F.x || xx === F.x + F.w - 1) && (yy === F.y || yy === F.y + F.h - 1);
    const vert = xx === F.x || xx === F.x + F.w - 1;
    let ch = corner ? (yy === F.y ? (xx === F.x ? '┌' : '┐') : (xx === F.x ? '└' : '┘')) : vert ? '╎' : '╌';
    const d = (head - k + per.length) % per.length;
    const lit = d < 8;
    g.text(xx, yy, ch, { fg: lit ? mix(P.accent, P.bg, d / 10) : P.mu, bg: P.bg, b: lit });
  });
  const cx = F.x + 4, cw = F.w - 8;
  let y = F.y + 2;
  g.text(cx, y, '오려 낼 길이 아직 없음', { fg: P.tx, bg: P.bg, b: 1 }); y += 2;
  g.text(cx, y, fit('route.toml 에 역 · 노선을 적으면', cw), { fg: P.tx, bg: P.bg }); y++;
  g.text(cx, y, fit('여기에 내 길이 한 줄로 펴짐', cw), { fg: P.tx, bg: P.bg }); y += 2;
  // 미리 보기: 빈 띠
  const gx = cx, gw = Math.min(cw, 44);
  for (let k = 0; k < gw; k++) g.text(gx + k, y, '╌', { fg: P.faint, bg: P.bg });
  for (let k = 0; k < gw; k += 8) g.text(gx + k, y, '○', { fg: P.faint, bg: P.bg });
  const pinX = gx + 32 > gx + gw - 1 ? gx + gw - 4 : gx + 32;
  g.text(pinX, y, '◉', { fg: P.accent, bg: P.bg, b: 1 });
  g.text(pinX, y - 1, '▼', { fg: P.accent, bg: P.bg });
  g.text(pinX - 1, y + 1, '?', { fg: P.accent, bg: P.bg, b: 1 });
  y += 3;
  const ex = ['역 = "한빛" · 노선 = "2호선" · 방면 = "솔내"', '정류장 = "가람" · 노선 = "701"'];
  ex.forEach(l => { g.text(cx, y, '  ' + fit(l, cw - 2), { fg: P.mu, bg: P.bg }); y++; });
  y++;
  g.text(cx, y, fit('예시 · 파일 이름 · 형식은 M2에서', cw), { fg: P.faint, bg: P.bg });
  g.text(2, H - 3, fit('적고 나서 r · 다시 읽음', W - 4), { fg: P.mu, bg: P.bg });
  g.hline(0, H - 2, W, '─', { fg: P.rule, bg: P.bg });
  keyline(g, 1, H - 1, { key: { fg: P.bg, bg: P.tx, b: 1 }, lab: { fg: P.mu, bg: P.bg } }, N ? 1 : 2);
}

const HELP_B = {
  title: '키 · 메모',
  lines: [['r', '지금 다시 · 30초마다 자동'], ['a', '갈림길 펴기 · 접기'], ['↑ ↓', '줄 짚기'], ['?', '이 메모 닫기'], ['q', '끝']],
  quit: ['끝', [['수고 · 터미널로'], ['q 한 번 더 · 목업은 Esc']]],
  pal: { bg: '#151A1F', frame: PB.mu, title: PB.tx, text: PB.tx, key: PB.accent, kind: 'light' },
};

/* ================================================================== *
 * 방향 C · 관제실
 *   어두운 형광 초록 화면. 선로도와 구간 램프, 7세그먼트 숫자.
 *   새로고침 → 주사선이 위에서 아래로 훑고, 지나간 줄부터 램프가 옮겨 간다.
 *   늦음 → 열차가 있는 구간 램프 하나가 빨갛게 깜빡이고, 우회 선로가 점선으로 나타난다.
 *   말투: 관제 무전체.
 * ================================================================== */
const PC = {
  bg: '#03110A', bg2: '#04160D', panel: '#05170D', dim: '#0F3F21', mid: '#1E8F44', hi: '#5BF58C', tx: '#8CEFA7',
  white: '#D4FFE1', red: '#FF3B2F', redLo: '#3A0E0A', sel: '#0B2E17', mu: '#3F8F5A',
};
const SEG = { '0': 'abcdef', '1': 'bc', '2': 'abdeg', '3': 'abcdg', '4': 'bcfg', '5': 'acdfg', '6': 'acdefg', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg', '-': 'g', ' ': '' };
/* 7세그먼트: 숫자 하나 6칸 × 5줄, 꺼진 마디도 흐리게 남긴다(실제 표시기처럼). ':'는 2칸 */
function seg7(g, x, y, s, on, off, colonOn) {
  for (const ch of s) {
    if (ch === ':') { const c = colonOn ? on : off; g.text(x, y + 1, '▪', { fg: c, bg: PC.bg }); g.text(x, y + 3, '▪', { fg: c, bg: PC.bg }); x += 2; continue; }
    const m = SEG[ch] || '';
    const C = k => ({ fg: m.includes(k) ? on : off, bg: PC.bg, b: m.includes(k) });
    g.text(x + 1, y, '━━━━', C('a'));
    g.text(x, y + 1, '┃', C('f')); g.text(x + 5, y + 1, '┃', C('b'));
    g.text(x + 1, y + 2, '━━━━', C('g'));
    g.text(x, y + 3, '┃', C('e')); g.text(x + 5, y + 3, '┃', C('c'));
    g.text(x + 1, y + 4, '━━━━', C('d'));
    x += 7;
  }
  return x;
}
function lampC(g, x, y, c) { g.text(x - 1, y, '▐█▌', { fg: c, bg: PC.panel }); }
function panelC(g, x, y, w, h, title, hi) {
  g.fill(x + 1, y + 1, w - 2, h - 2, ' ', { bg: PC.panel });
  g.box(x, y, w, h, { fg: hi ? PC.mid : PC.dim, bg: PC.bg }, 'light');
  if (title) g.text(x + 2, y, ' ' + title + ' ', { fg: hi ? PC.hi : PC.mu, bg: PC.bg, b: hi ? 1 : 0 });
}
/*
 * 선로도 한 칸. o = { y(램프 줄), idx, x0, dx, me, names, trains[{pos, no}], mode('live'|'stale'|'dead'|'test'),
 *                    redAt(빨간 램프를 켤 열차 번호), f, af, still, noise }
 * 램프 줄 y, 선로 y+1, 승강장 y+2, 역 이름 y+3. 열차 번호표는 y-1.
 */
function trackC(g, o) {
  const P = PC, first = o.idx[0];
  const X = p => Math.round(o.x0 + o.dx * (p - first));
  const xL = 2, xR = g.w - 3, y = o.y;
  const occ = new Map();   // 램프 자리 → 열차
  for (const t of o.trains) {
    if (t.pos == null) continue;
    const a = Math.floor(t.pos), b = Math.ceil(t.pos);
    occ.set(a === b ? 's' + a : 'g' + a, t);
  }
  // 선로
  for (let x = xL; x <= xR; x++) g.text(x, y + 1, o.rail || '═', { fg: o.mode === 'dead' ? P.dim : P.mid, bg: P.panel });
  // 점유 구간을 밝힌다
  for (const t of o.trains) {
    if (t.pos == null || o.mode === 'dead') continue;
    const a = Math.floor(t.pos), b = Math.ceil(t.pos);
    const s = a === b ? X(a) - 2 : X(a) + 2, e = a === b ? X(a) + 2 : X(b) - 2;
    const red = o.redAt === t.no && (o.still || (o.f % 6) < 3);
    const c = o.redAt === t.no ? (red ? P.red : P.redLo) : (o.mode === 'stale' ? P.tx : P.hi);
    for (let x = Math.max(xL, s); x <= Math.min(xR, e); x++) g.text(x, y + 1, o.rail || '═', { fg: c, bg: P.panel, b: 1 });
  }
  const lampColor = key => {
    if (o.mode === 'test') { const n = o.idx.length * 2; const k = (o.af >> 1) % (n + 4); const pos = key[0] === 's' ? (+key.slice(1) - first) * 2 : (+key.slice(1) - first) * 2 + 1; return o.still || pos <= k ? P.hi : P.dim; }
    const t = occ.get(key);
    if (!t || o.mode === 'dead') return P.dim;
    if (o.redAt === t.no) return o.still || (o.f % 6) < 3 ? P.red : P.redLo;
    return o.mode === 'stale' ? P.tx : P.hi;
  };
  o.idx.forEach((i, j) => {
    const x = X(i), me = i === o.me;
    lampC(g, x, y, lampColor('s' + i));
    if (j + 1 < o.idx.length) { const xm = Math.round((x + X(o.idx[j + 1])) / 2); g.text(xm, y, '▪', { fg: lampColor('g' + i), bg: P.panel }); }
    g.text(x - 2, y + 2, '▀▀▀▀▀', { fg: me ? P.tx : P.dim, bg: P.panel });
    const nm = o.names[i];
    if (me) g.text(x - 3, y + 3, ' ' + nm + ' ', { fg: P.panel, bg: P.white, b: 1 });
    else g.text(x - (tw(nm) >> 1), y + 3, nm, { fg: P.mu, bg: P.panel });
  });
  // 앞쪽에 화면 밖 구간이 있으면 표시
  if (first > 0) { g.text(xL, y, '◀', { fg: P.dim, bg: P.panel }); }
  // 열차 번호표
  if (o.mode !== 'dead' && o.mode !== 'test') for (const t of o.trains) {
    if (t.no == null) continue;
    if (t.pos == null || X(t.pos) < xL + 2) {
      if (t.off) g.text(xL, y - 1, '◀' + t.no + (t.offNote ? ' ' + t.offNote : ''), { fg: P.tx, bg: P.panel });
      continue;
    }
    const x = X(t.pos);
    const st = { fg: o.redAt === t.no ? P.white : (o.mode === 'stale' ? P.tx : P.hi), bg: P.panel, b: 1 };
    g.text(x - tw(t.no), y - 1, t.no, st);
    g.text(x, y - 1, '▼', st);
  }
  // 전파 잡음(수신 두절)
  if (o.noise) for (let yy = y - 1; yy <= y + 2; yy++) for (let x = xL; x <= xR; x++) {   // 역 이름 줄은 읽히게 둔다
    const h = hash(x, yy, o.still ? 1 : o.f);
    if (h < 0.10) g.text(x, yy, h < 0.04 ? '▒' : '░', { fg: P.dim, bg: P.panel });
  }
}

function drawC(g, v) {
  const W = g.w, H = g.h, N = W < 100, P = PC;
  const st = v.state, late = st === 'late', D = v.D1, f = v.f;
  const errKey = st === 'error' && v.err === 'key', errQ = st === 'error' && v.err === 'quota', errNet = st === 'error' && v.err === 'net';
  const loading = st === 'loading';
  g.fill(0, 0, W, H, ' ', { bg: P.bg });

  /* 머리 */
  let x = g.text(1, 0, ' 관제 ', { fg: P.bg, bg: P.mid, b: 1 });
  g.text(x + 1, 0, N ? '2호선 한빛 구간' : '2호선 솔내 방면 · 한빛 구간 · 간선 701 가람', { fg: P.tx, bg: P.bg });
  let clock = D.clock, calls = D.calls;
  if (loading) { clock = '--:--:--'; calls = 213; }
  if (st === 'empty') { clock = '--:--:--'; calls = 0; }
  if (st === 'error') { clock = errNet ? '08:12:30' : '--:--:--'; calls = errQ ? 1000 : 214; }
  const busy = v.rf < 12;
  g.rtext(W - 1, 0, (busy ? '교신 중 ' : '수신 ') + clock + (N ? ' · ' : ' · 교신 ') + calls + '/1000 ', { fg: busy ? P.hi : P.mu, bg: P.bg, b: busy });
  g.hline(0, 1, W, '═', { fg: P.dim, bg: P.bg });

  if (st === 'empty') return emptyC(g, v);

  /* 위: 7세그먼트 + 교신 내용 + 상태판 */
  const el = v.still ? 0 : (v.rf < 400 ? Math.floor(v.rf / 8) : Math.floor(v.af / 8) % 30);
  let segStr, segOn = P.hi, colon = v.still || (f % 8) < 4;
  if (loading) { segStr = '88:88'; segOn = (v.af % 4) < 2 || v.still ? P.hi : P.mid; }
  else if (errKey) { segStr = '--:--'; segOn = P.mid; }
  else if (errQ) { segStr = '1000'; segOn = P.mid; }
  else if (errNet) { segStr = mmssColon(D.T1.sec); segOn = P.mid; colon = false; }
  else segStr = mmssColon(Math.max(0, D.T1.sec - el));
  g.text(2, 2, errQ ? '오늘 교신 수' : '한빛 도착까지 · 2147', { fg: P.mu, bg: P.bg });
  const sx = seg7(g, 2, 3, segStr, segOn, P.dim, colon);
  const tx0 = N ? 35 : sx + 3, tw0 = (N ? W - 1 : 82) - tx0;
  const L = [];
  if (loading) L.push(['램프 점검 중.', P.hi, 1], ['첫 교신 기다림.', P.tx], ['30초 주기 대기.', P.mu]);
  else if (errKey) L.push(['인증키 미등록.', P.hi, 1], ['.env 에 SEOUL_SUBWAY_KEY', P.tx], ['등록 후 r.', P.tx], ['버스 교신은 정상.', P.mu]);
  else if (errQ) L.push(['교신 한도 소진.', P.hi, 1], ['1000/1000. 0시 재개.', P.tx], ['08:12:30 기록 유지.', P.mu]);
  else if (errNet) L.push(['수신 두절.', P.hi, 1, 1], ['08:12:30 기준 정보.', P.tx], ['재접속 시도 중' + '.'.repeat(v.still ? 3 : 1 + (f >> 2) % 3), P.mu]);
  else {
    const where = D.T1.pos % 1 ? STATIONS[Math.floor(D.T1.pos)] + '~' + STATIONS[Math.ceil(D.T1.pos)] + ' 사이' : STATIONS[D.T1.pos] + ' 정차';
    L.push(['2147, 한빛 접근.', late ? P.white : P.hi, 1]);
    L.push([D.T1.msg === '전역 출발' ? '전역 출발. ' + D.T1.stops + '구간 전.' : D.T1.stops + '구간 전. ' + where + '.', P.tx, 0, D.T1.msg === '전역 출발']);
    if (N) L.push(['후속 2151,', P.mu], [D.T2.msg + '.', P.mu]);
    else L.push(['후속 2151, ' + D.T2.msg + '.', P.mu]);
    if (late) L.push([(N ? '늦음. 기준 ' : '늦음 판정. 기준 ') + LIMIT + '분 초과.', P.white, 1, 1]);
  }
  const blinkOn = v.still || (f % 6) < 3;
  L.forEach((l, j) => {
    const dep = l[3] && (late || errNet ? true : (v.rf >= 8 && v.rf < 22));
    g.text(tx0, 3 + j, fit(l[0], tw0).replace(/ +$/, ''), { fg: l[1], bg: P.bg, b: l[2], r: dep && !blinkOn });
  });
  if (!N) {
    panelC(g, 84, 2, W - 85, 6, '상태판', late || st === 'error');
    let stat = ['정상', P.hi];
    if (late) stat = ['늦음 · 경보', P.white];
    if (loading) stat = ['점검 중', P.tx];
    if (errKey) stat = ['키 없음', P.white];
    if (errQ) stat = ['한도 소진', P.white];
    if (errNet) stat = ['수신 두절', P.white];
    const rows = [['교신', calls + ' / 1000'], ['수신', clock], ['주기', '30초 자동'], ['상태', stat[0]]];
    rows.forEach(([k, s], j) => {
      g.text(86, 3 + j, k, { fg: P.mu, bg: P.panel });
      g.text(92, 3 + j, s, { fg: j === 3 ? stat[1] : P.tx, bg: P.panel, b: j === 3 });
    });
  }

  /* 선로도 */
  // 좁은 화면은 역 여섯. 늦으면 늦은 열차(빨간 램프)가 보이게 한 역 왼쪽으로 민다
  const idx = N ? (late ? [0, 1, 2, 3, 4, 5] : [1, 2, 3, 4, 5, 6]) : [0, 1, 2, 3, 4, 5, 6, 7];
  const geo = N ? { x0: 5, dx: 10 } : { x0: 9, dx: 15 };
  const xMe = Math.round(geo.x0 + geo.dx * (ME - idx[0]));
  panelC(g, 0, 8, W, 8, '선로 · 2호선 솔내 방면', true);
  const mode = loading ? 'test' : errKey ? 'dead' : (errQ || errNet) ? 'stale' : 'live';
  // 늦음일 때 후속 열차는 구간 밖(8번째 전역)이라 선로도에는 늦은 열차 하나만 둔다
  const trains = late ? [{ pos: D.T1.pos, no: TRAIN_NO[0], off: 1 }] : [{ pos: D.T1.pos, no: TRAIN_NO[0], off: 1 }, { pos: D.T2.pos, no: TRAIN_NO[1], off: 1 }];
  trackC(g, { y: 10, idx, x0: geo.x0, dx: geo.dx, me: ME, names: STATIONS, trains, mode, redAt: late ? TRAIN_NO[0] : null, f, af: v.af, still: v.still, noise: errNet });
  if (errKey) g.ctext(1, W - 2, 9, ' 신호 없음 · 인증키 미등록 ', { fg: P.tx, bg: P.panel });
  const legend = late ? '빨간 램프 = 늦은 열차 · 아래 점선 = 우회 선로' : '▐█▌ 열차 있음 · ▪ 역 사이 구간 · 흰 이름 = 내 역';
  if (!N || late) g.text(2, 14, fit(legend, W - 4), { fg: P.mu, bg: P.panel });

  /* 아래 둘째 판: 늦으면 우회 선로, 아니면 버스 */
  let logY;
  if (late) {
    panelC(g, 0, 16, W, 8, '우회 선로', true);
    g.text(xMe, 15, '┬', { fg: P.mid, bg: P.bg });
    g.text(xMe, 16, '┴', { fg: P.mid, bg: P.bg });
    const grow = v.still ? 999 : v.af;
    const n = ALTS.length;
    for (let j = 17; j <= 17 + n * 2 - 2; j++) if (grow > (j - 17)) g.text(xMe, j, '╎', { fg: P.mid, bg: P.panel });
    ALTS.forEach((a, i) => {
      const by = 17 + i * 2, on = i === v.sel;
      const full = xMe - 3, len = clamp((grow - 2 - i * 3) * 8, 0, full);
      if (len <= 0) return;
      g.text(xMe, by, i === n - 1 ? '┘' : '┤', { fg: P.mid, bg: P.panel });
      const c = on ? P.hi : P.mid;
      for (let k = 1; k <= len; k++) g.text(xMe - k, by, on ? '─' : '╌', { fg: c, bg: P.panel, b: on });
      if (len >= full) {
        g.text(2, by, '◇', { fg: c, bg: P.panel, b: 1 });
        const lab = ' 우회 ' + (i + 1) + ' · ' + (N ? a.short : a.name) + ' ' + (N ? a.pshort : a.place) + ' · ' + a.min + '분 · 도보 ' + a.walk + '분 ';
        g.text(4, by, fit(lab, xMe - 6).replace(/ +$/, ' '), on ? { fg: P.panel, bg: P.hi, b: 1 } : { fg: P.tx, bg: P.panel });
      }
      g.hit(0, by, W, 1, { sel: i });
    });
    if (!N) g.text(xMe + 3, 19, fit('한빛에서 갈라짐 · ↑↓ 로 짚기', W - xMe - 6), { fg: P.mu, bg: P.panel });
    logY = 24;
  } else {
    panelC(g, 0, 16, W, 6, '노선 버스 · 간선 701 → 가람', true);
    const bidx = N ? [1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5];
    const bgeo = N ? { x0: 6, dx: 12 } : { x0: 12, dx: 19 };
    const bmsg = loading ? '버스 램프 점검 중.' : errNet ? '701, 08:12:30 기준. 가람 ' + D.B1.stops + '정류장 전.' :
      '701, 가람 접근. ' + D.B1.stops + '정류장 전, ' + D.B1.min + '분. 후속 ' + D.B2.min + '분.';
    g.text(2, 17, fit(bmsg, W - 4), { fg: loading ? P.tx : P.hi, bg: P.panel, b: 1 });
    // 버스 선로는 가는 선 한 줄(도로)
    const BX0 = p => Math.round(bgeo.x0 + bgeo.dx * (p - bidx[0]));
    for (let xx = 2; xx <= W - 3; xx++) g.text(xx, 19, '─', { fg: P.mid, bg: P.panel });
    if (!loading) { const xb = BX0(D.B1.pos); for (let xx = xb - 2; xx <= xb + 2; xx++) g.text(xx, 19, '━', { fg: errNet ? P.tx : P.hi, bg: P.panel }); }
    bidx.forEach((i, j) => {
      const xx = BX0(i), me = i === BME;
      const lit = loading ? (v.still || ((v.af >> 1) % 8) >= j) : (!errNet && i === D.B1.pos) || (errNet && i === D.B1.pos);
      lampC(g, xx, 18, lit ? (errNet ? P.tx : P.hi) : P.dim);
      const nm = STOPS[i];
      if (me) g.text(xx - 3, 20, ' ' + nm + ' ', { fg: P.panel, bg: P.white, b: 1 });
      else g.text(xx - (tw(nm) >> 1), 20, nm, { fg: P.mu, bg: P.panel });
    });
    if (bidx[0] > 0) g.text(2, 18, '◀', { fg: P.dim, bg: P.panel });
    if (errNet) for (let yy = 18; yy <= 19; yy++) for (let xx = 2; xx <= W - 3; xx++) { const h = hash(xx, yy, v.still ? 2 : f + 3); if (h < 0.08) g.text(xx, yy, '░', { fg: P.dim, bg: P.panel }); }
    logY = 22;
  }

  /* 교신 기록(최신이 위). 위 몇 줄은 고를 수 있다 */
  const logH = H - 2 - logY;
  panelC(g, 0, logY, W, logH, '교신 기록 · 최신 위', false);
  const rows = [];
  const tC = errNet || errQ ? '08:12:30' : D.clock;
  if (loading) {
    rows.push({ t: '--:--:--', who: '관제', msg: '관제 개시. 램프 점검.', dead: 1 });
  } else if (late) {
    ALTS.forEach((a, i) => rows.push({ t: D.clock, who: '우회' + (i + 1), msg: (N ? a.short + ' ' + a.pshort : a.name + ' ' + a.place) + ', ' + a.min + '분. 도보 ' + a.walk + '분.', side: a.stops + a.unit + ' 전', frag: { alt: a } }));
  } else {
    const dead = errKey;
    rows.push({ t: tC, who: TRAIN_NO[0], msg: dead ? '신호 없음.' : '한빛 접근. ' + D.T1.stops + '구간 전, ' + mmssColon(D.T1.sec) + '.', side: LINE.bound, frag: { stops: dead ? null : D.T1.stops }, dep: D.T1.msg === '전역 출발' });
    rows.push({ t: tC, who: TRAIN_NO[1], msg: dead ? '신호 없음.' : D.T2.msg + '.', side: '초 정보 없음', frag: { stops: dead ? null : D.T2.stops } });
    rows.push({ t: errNet ? '08:12:30' : D.clock, who: BUS.no, msg: '가람 접근. ' + D.B1.stops + '정류장 전, ' + D.B1.min + '분.', side: STOPS_FULL[D.B1.pos], frag: { stops: D.B1.stops, bus: 1 } });
    rows.push({ t: errNet ? '08:12:30' : D.clock, who: BUS.no, msg: '후속. ' + D.B2.stops + '정류장 전, ' + D.B2.min + '분.', side: '', frag: { stops: D.B2.stops, bus: 1 } });
  }
  g.items = loading ? 0 : rows.length;
  const old = [];
  if (late) old.push(['경보', '2147 한빛 도착 ' + D.T1.min + '분. 기준 ' + LIMIT + '분 초과. 우회 ' + ALTS.length + '건.']);
  if (errNet) old.push(['관제', '수신 두절. 마지막 수신 08:12:30.']);
  if (errQ) old.push(['관제', '교신 한도 1000 소진. 0시 재개.']);
  if (errKey) old.push(['관제', '지하철 인증키 미등록. 버스 교신만 유지.']);
  old.push(['2147', '누리 진입. 3구간 전.'], ['2151', '5번째 전역 출발.'], ['관제', '관제 개시. 주기 30초.']);
  let y = logY + 1;
  rows.forEach((r, i) => {
    const on = i === v.sel && !loading, bg = on ? P.sel : P.panel;
    g.fill(1, y, W - 2, 1, ' ', { bg });
    let xx = g.text(2, y, on ? '▶ ' : '  ', { fg: P.hi, bg, b: 1 });
    xx = g.text(xx, y, (N ? r.t.slice(0, 5) : r.t) + ' ', { fg: P.mu, bg });
    // 작은 램프 조각: ▮ 넷 + ◆ 내 역. 열차가 있는 칸이 켜진다
    if (r.frag && r.frag.alt) { for (let k = 0; k < 4; k++) g.text(xx + k, y, '╌', { fg: on ? P.hi : P.mid, bg }); g.text(xx + 4, y, '┤', { fg: P.mid, bg }); }
    else if (r.frag) {
      const s = r.frag.stops;
      for (let k = 0; k < 4; k++) g.text(xx + k, y, '▮', { fg: s != null && k === 4 - s ? (errQ || errNet ? P.tx : P.hi) : P.dim, bg });
      if (s != null && s > 4) g.text(xx, y, '◀', { fg: P.tx, bg });
      g.text(xx + 4, y, '◆', { fg: P.white, bg });
    }
    xx += 6;
    xx = g.text(xx, y, fit(r.who, 6), { fg: P.tx, bg, b: 1 });
    const blinking = r.dep && v.rf >= 8 && v.rf < 22 && !v.still && (v.rf % 4) >= 2;
    const mw = N ? W - 2 - xx : 54;
    g.text(xx, y, fit(r.msg, mw), { fg: r.dead ? P.mu : (errQ || errNet) && !r.frag?.bus ? P.tx : P.hi, bg, b: on, r: blinking });
    if (!N && r.side) g.rtext(W - 3, y, r.side, { fg: P.mu, bg });
    if (!loading) g.hit(0, y, W, 1, { sel: i });
    y++;
  });
  g.text(2, y, '┄'.repeat(W - 4), { fg: P.dim, bg: P.panel }); y++;
  const oldT = ['08:12:00', '08:11:30', '08:11:00'];
  old.forEach((o, j) => {
    if (y >= logY + logH - 1) return;
    const t = j < old.length - 3 ? tC : oldT[j - (old.length - 3)];
    const warn = o[0] === '경보';
    let xx = g.text(4, y, (N ? t.slice(0, 5) : t) + ' ', { fg: P.dim, bg: P.panel });
    xx = g.text(xx + 6, y, fit(o[0], 6), { fg: warn ? P.white : P.mu, bg: P.panel, b: warn });
    g.text(xx, y, fit(o[1], W - 3 - xx), { fg: warn ? P.tx : P.mu, bg: P.panel });
    y++;
  });

  /* 키 */
  const hint = late ? '우회 선로 ' + ALTS.length + '건 · ↑↓ 로 하나 짚기 · a 로 끄기' : errKey ? '버스 키는 따로라 버스 교신은 이어짐' :
    N ? '30초 주기 자동 교신 · a 로 우회 미리 보기' : '30초 주기 자동 교신 · 늦으면 우회 선로 표시(a 로 미리 보기)';
  g.text(1, H - 2, fit(hint, W - 2), { fg: P.mu, bg: P.bg });
  keyline(g, 1, H - 1, { key: { fg: P.bg, bg: P.mid, b: 1 }, lab: { fg: P.tx, bg: P.bg } }, N ? 1 : 2);
}

function emptyC(g, v) {
  const W = g.w, H = g.h, N = W < 100, P = PC, f = v.f;
  panelC(g, 0, 2, W, 12, '선로 · 등록 없음', false);
  // 이어지지 않은 선로 토막들
  const stubs = N ? [[3, 5, 12], [20, 5, 9], [36, 5, 18], [6, 9, 15], [30, 9, 20], [12, 12, 30]] :
    [[4, 5, 18], [30, 5, 12], [50, 5, 26], [86, 5, 28], [10, 9, 24], [44, 9, 16], [70, 9, 40], [20, 12, 50], [80, 12, 30]];
  stubs.forEach(([x, y, n], k) => {
    for (let i = 0; i < n; i++) g.text(x + i, y, '═', { fg: P.dim, bg: P.panel });
    g.text(x - 1, y, '╞', { fg: P.dim, bg: P.panel }); g.text(x + n, y, '╡', { fg: P.dim, bg: P.panel });
    const lx = x + (n >> 1);
    const on = !v.still && hash(k, 3, Math.floor(f / 4)) < 0.15;
    g.text(lx - 1, y - 1, '▐█▌', { fg: on ? P.mid : P.dim, bg: P.panel });
  });
  const B = N ? { x: 3, y: 15, w: 54, h: 16 } : { x: 24, y: 15, w: 72, h: 16 };
  panelC(g, B.x, B.y, B.w, B.h, '관제 대상', true);
  const ix = B.x + 3, iw = B.w - 6;
  let y = B.y + 2;
  const blink = v.still || (f % 8) < 5;
  g.text(ix, y, '▐█▌', { fg: blink ? P.hi : P.dim, bg: P.panel });
  g.text(ix + 4, y, '관제 대상 노선 없음.', { fg: P.white, bg: P.panel, b: 1 }); y += 2;
  g.text(ix, y, fit('경로 파일 route.toml 등록 바람.', iw), { fg: P.tx, bg: P.panel }); y++;
  g.text(ix, y, fit('등록되면 이 판에 내 구간이 뜬다.', iw), { fg: P.tx, bg: P.panel }); y += 2;
  ['슬롯 1  지하철   비어 있음', '슬롯 2  버스     비어 있음'].forEach(s => { g.text(ix, y, fit(s, iw), { fg: P.mu, bg: P.panel }); y++; });
  y++;
  const ex = N ? ['[[지하철]] 역="한빛" 노선="2호선"', '[[버스]] 정류장="가람" 노선="701"'] : ['[[지하철]]  역 = "한빛"   노선 = "2호선"   방면 = "솔내"', '[[버스]]    정류장 = "가람"   노선 = "701"'];
  ex.forEach(l => { g.fill(ix - 1, y, iw + 2, 1, ' ', { bg: P.sel }); g.text(ix, y, fit(l, iw), { fg: P.hi, bg: P.sel }); y++; });
  y++;
  g.text(ix, y, fit('(예시 · 파일 이름 · 형식은 M2에서)', iw), { fg: P.mu, bg: P.panel });
  g.text(1, H - 2, fit('등록 후 r · 다시 읽음', W - 2), { fg: P.mu, bg: P.bg });
  keyline(g, 1, H - 1, { key: { fg: P.bg, bg: P.mid, b: 1 }, lab: { fg: P.tx, bg: P.bg } }, N ? 1 : 2);
}

/* 새로고침이면 주사선이 위에서 아래로 훑는다: 선 위쪽 = 새 정보, 아래쪽 = 옛 정보 */
function sceneC(g, v) {
  const scanning = !v.still && v.rf < 13 && v.state !== 'empty';
  if (!scanning) { drawC(g, v); scanlines(g); return; }
  const g0 = new Grid(g.w, g.h, g.fg0, g.bg0);
  drawC(g0, Object.assign({}, v, { D1: v.D0, rf: 999 }));
  drawC(g, Object.assign({}, v, { rf: 999 }));
  const items = g.items;
  const sy = v.rf * 3;
  g.copyRows(g0, sy + 1, g.h);
  g.items = items;
  for (let x = 0; x < g.w; x++) {
    const c = g.at(x, sy); if (!c) continue;
    c.bg = mix(PC.mid, PC.bg, 0.45);
    if (c.ch === ' ') { c.ch = '▔'; c.fg = PC.hi; }
  }
  // 머리 줄의 "교신 중"은 계속 보이게
  scanlines(g);
}
/* 브라운관처럼 한 줄 건너 바탕을 아주 조금 밝힌다 */
function scanlines(g) {
  for (let y = 1; y < g.h; y += 2) for (let x = 0; x < g.w; x++) {
    const c = g.at(x, y);
    if (c.bg === PC.bg) c.bg = PC.bg2; else if (c.bg === PC.panel) c.bg = '#061A0F';
  }
}

const HELP_C = {
  title: '관제 키',
  lines: [['r', '즉시 교신(30초 주기와 별개)'], ['a', '우회 선로 표시 · 끄기'], ['↑ ↓', '교신 기록 선택'], ['?', '이 표 닫기'], ['q', '관제 종료']],
  quit: ['관제 종료', [['관제 종료. 교신 끝.'], ['q 한 번 더 · 목업은 Esc']]],
  pal: { bg: PC.panel, frame: PC.mid, title: PC.hi, text: PC.tx, key: PC.hi, kind: 'heavy' },
};

/* ================================================================== *
 * 5. 재생기 — 초당 8프레임. brick으로 치면 타이머 이벤트 하나 = 프레임 하나.
 *    URL 인자: ?dir=A|B|C &state=normal|refresh|late|loading|empty|error &err=key|quota|net
 *             &still=1(움직임 없이 마지막 프레임) &bare=1(위 도구 줄 숨김)
 * ================================================================== */
const DIRS = {
  A: { scene: sceneA, help: HELP_A, name: '승강장 전광판', bg: PA.bg, fg: PA.tx, gist: '앰버 LED 도트 · 남은 분이 크게 · 안내 방송체' },
  B: { scene: sceneB, help: HELP_B, name: '노선 띠', bg: PB.bg, fg: PB.tx, gist: '내 길만 오려 낸 노선 · ▶가 미끄러짐 · 메모체' },
  C: { scene: sceneC, help: HELP_C, name: '관제실', bg: PC.bg, fg: PC.tx, gist: '형광 초록 선로도 · 구간 램프 · 관제 무전체' },
};
const STATES = ['normal', 'refresh', 'late', 'loading', 'empty', 'error'];
const STATE_KO = { normal: '보통', refresh: '새로고침', late: '늦음', loading: '불러오는 중', empty: '빈 화면', error: '오류' };
const ERRS = ['key', 'quota', 'net'];
const ERR_KO = { key: '키 없음', quota: '한도 다 씀', net: '연결 끊김' };
const FPS = 8, CYCLE = 48, RF_AT = 16;

function newCtx(dir, state, err) {
  return { dir, base: state, err, alt: state === 'late', sel: 0, help: false, quit: false, tick: 0, prevTick: 0, rfStart: -9999, f0: 0, userSel: false, selAt: 0, prevSel: null, items: 0 };
}
/* 상태 → 장면에 넘길 값 */
function viewOf(ctx, f, still) {
  let state = ctx.base === 'refresh' ? 'normal' : ctx.base;
  if (state === 'normal' || state === 'late') state = ctx.alt ? 'late' : 'normal';
  const late = state === 'late';
  let D0 = snap(ctx.prevTick, late), D1 = snap(ctx.tick, late), rf = f - ctx.rfStart;
  if (ctx.base === 'refresh' && ctx.rfStart < 0) {   // 자동 새로고침 시연: 48프레임마다 16번째에서 갱신
    const cyc = (f - ctx.f0) % CYCLE;
    D0 = snap(0, late); D1 = snap(cyc >= RF_AT ? 1 : 0, late); rf = cyc >= RF_AT ? cyc - RF_AT : 9999;
    if (still) { D1 = snap(1, late); }
  }
  if (still) rf = 9999;
  return { state, err: ctx.err, sel: ctx.sel, f: still ? 0 : f, af: still ? 9999 : f - ctx.f0, rf, D0, D1, still: !!still, userSel: ctx.userSel, selAt: ctx.selAt, prevSel: ctx.prevSel };
}
function render(g, ctx, f, still) {
  g.clear();
  const d = DIRS[ctx.dir];
  d.scene(g, viewOf(ctx, f, still));
  ctx.items = g.items;
  if (ctx.help) overlay(g, d.help.title, d.help.lines, d.help.pal);
  if (ctx.quit) overlay(g, d.help.quit[0], d.help.quit[1], d.help.pal);
  return g;
}
/* 키 하나 처리(brick의 handleEvent 자리) */
function onKey(ctx, k, f) {
  if (k === 'Escape') { ctx.help = false; ctx.quit = false; return; }
  if (ctx.quit) { return; }
  if (ctx.help) { if (k === '?') ctx.help = false; return; }
  if (k === '?') { ctx.help = true; return; }
  if (k === 'q') { ctx.quit = true; return; }
  if (k === 'r') { ctx.prevTick = ctx.tick; ctx.tick = (ctx.tick + 1) % 3; ctx.rfStart = f; if (ctx.base === 'refresh') ctx.base = 'normal'; return; }
  if (k === 'a') {
    if (['normal', 'refresh', 'late'].includes(ctx.base)) { ctx.alt = !ctx.alt; ctx.f0 = f; ctx.sel = 0; ctx.userSel = false; ctx.tick = ctx.prevTick = 0; ctx.rfStart = -9999; if (ctx.base === 'refresh') ctx.base = 'normal'; }
    return;
  }
  if (k === 'ArrowDown' || k === 'ArrowUp' || k === 'j' || k === 'k') {
    const n = ctx.items; if (!n) return;
    ctx.prevSel = ctx.sel;
    ctx.sel = (ctx.sel + (k === 'ArrowDown' || k === 'j' ? 1 : n - 1)) % n;
    ctx.userSel = true; ctx.selAt = f;
  }
}

/* ---------- 페이지 ---------- */
function qs() {
  const p = new URLSearchParams(location.search);
  const dir = (p.get('dir') || 'A').toUpperCase();
  const state = p.get('state') || 'normal';
  const err = p.get('err') || 'key';
  return { dir: DIRS[dir] ? dir : 'A', state: STATES.includes(state) ? state : 'normal', err: ERRS.includes(err) ? err : 'key', still: p.get('still') === '1', bare: p.get('bare') === '1' };
}
function link(href, txt, on) { return '<a href="' + href + '"' + (on ? ' class="on"' : '') + '>' + txt + '</a>'; }
function toolbar(page, q, extra) {
  const u = o => { const p = new URLSearchParams(); const m = Object.assign({ dir: q.dir, state: q.state, err: q.err }, o);
    if (page !== 'Directions.html') p.set('dir', m.dir); p.set('state', m.state); if (m.state === 'error') p.set('err', m.err); if (q.still) p.set('still', '1'); return page + '?' + p.toString(); };
  let h = '<nav class="bar">';
  if (page !== 'Directions.html') h += '<span class="grp"><b>방향</b>' + Object.keys(DIRS).map(d => link(u({ dir: d }), d + ' ' + DIRS[d].name, d === q.dir)).join('') + '</span>';
  h += '<span class="grp"><b>상태</b>' + STATES.map(s => link(u({ state: s }), STATE_KO[s], s === q.state)).join('') + '</span>';
  if (q.state === 'error') h += '<span class="grp"><b>오류</b>' + ERRS.map(e => link(u({ err: e }), ERR_KO[e], e === q.err)).join('') + '</span>';
  h += '<span class="grp"><b>보기</b>' + (extra || '') + '</span>';
  h += '<span class="tip">키: r · a · ↑↓ · ? · q · Esc · 글자를 눌러도 된다</span></nav>';
  return h;
}
function reduced() { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; }

/* 화면 하나(터미널 하나)를 만든다 */
function screen(el, dir, W, H, q) {
  const d = DIRS[dir];
  const t = mount(el, W, H);
  el.style.background = d.bg;
  const g = new Grid(W, H, d.fg, d.bg);
  const ctx = newCtx(dir, q.state, q.err);
  const s = { t, g, ctx, el };
  el.addEventListener('click', e => {
    const sp = e.target.closest('span.c'); if (!sp) return;
    const i = t.spans.indexOf(sp); if (i < 0) return;
    const act = g.hitAt(i % W, Math.floor(i / W));
    if (!act) return;
    if (act.sel !== undefined) { ctx.prevSel = ctx.sel; ctx.sel = act.sel; ctx.userSel = true; ctx.selAt = s.f || 0; }
    else if (act.key) onKey(ctx, act.key === 'ArrowDown' ? 'ArrowDown' : act.key, s.f || 0);
    s.draw();
  });
  return s;
}
function run(screens, q) {
  const still = q.still || reduced();
  let f = 0;
  const draw = () => { for (const s of screens) { s.f = f; render(s.g, s.ctx, f, still); paint(s.t, s.g); } };
  screens.forEach(s => { s.draw = draw; });
  document.addEventListener('keydown', e => {
    const map = { ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown', Escape: 'Escape' };
    const k = map[e.key] || (e.key.length === 1 ? e.key.toLowerCase() : null);
    if (!k || !['r', 'a', '?', 'q', 'j', 'k', 'ArrowUp', 'ArrowDown', 'Escape'].includes(k)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    for (const s of screens) onKey(s.ctx, k, f);
    draw();
  });
  draw();
  if (!still) setInterval(() => { f++; draw(); }, 1000 / FPS);
}
/* 글자 크기: 창에 맞춘다(칸 너비 0.5em · 줄 높이 1.16em) */
function fitFont(root, colsEm, rowsEm, extraW, extraH) {
  const set = () => {
    const fs = Math.max(6, Math.min((innerWidth - extraW) / colsEm, (innerHeight - extraH) / rowsEm));
    root.style.setProperty('--fs', Math.floor(fs * 10) / 10 + 'px');
  };
  addEventListener('resize', set); set();
}

function withParam(file, key, val) {
  const p = new URLSearchParams(location.search);
  if (val == null) p.delete(key); else p.set(key, val);
  const t = p.toString(); return file + (t ? '?' + t : '');
}
function boardPage(W, H) {
  const q = qs();
  document.body.classList.toggle('bare', q.bare);
  const file = W >= 100 ? 'Board.wide.html' : 'Board.narrow.html';
  const other = W >= 100 ? 'Board.narrow.html' : 'Board.wide.html';
  const p = new URLSearchParams(location.search); p.delete('dir');
  const extra = link(other + location.search, W >= 100 ? '좁게 60×36' : '넓게 120×36', false) +
    link('Directions.html' + (p.toString() ? '?' + p.toString() : ''), 'A · B · C 비교', false) +
    (q.still ? link(withParam(file, 'still', null), '움직임 켜기', false) : link(withParam(file, 'still', '1'), '멈춤', false));
  document.getElementById('bar').innerHTML = q.bare ? '' : toolbar(file, q, extra);
  const host = document.getElementById('term');
  const cap = document.getElementById('cap');
  if (cap && !q.bare) cap.textContent = q.dir + ' · ' + DIRS[q.dir].name + ' — ' + DIRS[q.dir].gist + ' · ' + W + '×' + H + ' · ' + STATE_KO[q.state] + (q.state === 'error' ? ' · ' + ERR_KO[q.err] : '');
  fitFont(document.documentElement, W * 0.5 + 2, H * 1.16 + 1, 0, q.bare ? 8 : 96);
  run([screen(host, q.dir, W, H, q)], q);
}
function directionsPage() {
  const q = qs();
  document.body.classList.toggle('bare', q.bare);
  const extra = q.still ? link(withParam('Directions.html', 'still', null), '움직임 켜기', false) : link(withParam('Directions.html', 'still', '1'), '멈춤', false);
  document.getElementById('bar').innerHTML = q.bare ? '' : toolbar('Directions.html', q, extra);
  const grid = document.getElementById('cmp');
  const screens = [];
  for (const dir of Object.keys(DIRS)) {
    const col = document.createElement('section'); col.className = 'col';
    col.innerHTML = '<h2>' + dir + ' · ' + DIRS[dir].name + '</h2><p>' + DIRS[dir].gist + '</p>';
    const a = document.createElement('div'), b = document.createElement('div');
    const la = document.createElement('div'), lb = document.createElement('div');
    la.className = lb.className = 'lab'; la.textContent = '넓게 120×36'; lb.textContent = '좁게 60×36';
    col.append(la, a, lb, b); grid.appendChild(col);
    screens.push(screen(a, dir, 120, 36, q), screen(b, dir, 60, 36, q));
  }
  // 넓은 화면 셋이 가로로 들어가게: 120칸 = 60em, 셋 + 틈
  fitFont(document.documentElement, 3 * 60 + 3, 2 * 36 * 1.16 + 8, 48, q.bare ? 40 : 150);
  run(screens, q);
}

Object.assign(G.STM, { DIRS, STATES, ERRS, newCtx, viewOf, render, onKey, boardPage, directionsPage, snap });
})(typeof window !== 'undefined' ? window : globalThis);
