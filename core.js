/* 화면과 무관한 계산 로직. 브라우저(window.Core)와 Node 테스트에서 함께 쓴다. */
(function (root, make) {
  const api = make();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Core = api;
})(typeof self !== 'undefined' ? self : this, function () {
  const SCHEMA = 1;
  const emptyState = () => ({
    schema: SCHEMA, visits: [], expenses: [], places: [], pins: {}, favorites: [],
    budgets: {}, defaultBudget: 0,
  });

  const pad = n => String(n).padStart(2, '0');
  const localDate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const isDate = s => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
    if (!m) return false;
    const d = new Date(+m[1], +m[2] - 1, +m[3]);
    return d.getFullYear() === +m[1] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[3];
  };
  const shiftMonth = (ym, n) => {
    const [y, m] = ym.split('-').map(Number);
    const d = new Date(y, m - 1 + n, 1);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  };

  /* "12,000원" 같은 입력도 받는다. 잘못된 값은 null */
  const parseWon = v => {
    if (typeof v === 'number') return Number.isSafeInteger(v) && v >= 0 ? v : null;
    const s = String(v ?? '').replace(/[,\s원₩]/g, '');
    if (s === '') return 0;
    if (!/^\d{1,9}$/.test(s)) return null;
    return Number(s);
  };
  const won = n => `${Number(n || 0).toLocaleString('ko-KR')}원`;

  const distance = (a, b) => {
    const R = 6371000, r = Math.PI / 180;
    const x = Math.sin((b.lat - a.lat) * r / 2), y = Math.sin((b.lng - a.lng) * r / 2);
    const h = x * x + Math.cos(a.lat * r) * Math.cos(b.lat * r) * y * y;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  };
  const distText = m => m < 1000 ? `${Math.round(m / 10) * 10}m` : `${(m / 1000).toFixed(1)}km`;

  /* 내림차순 비교. 값이 없으면 항상 뒤로 보낸다. */
  const desc = (a, b) => (a == null ? 1 : 0) - (b == null ? 1 : 0) || (b ?? 0) - (a ?? 0);
  const asc = (a, b) => (a == null ? 1 : 0) - (b == null ? 1 : 0) || (a ?? 0) - (b ?? 0);
  const byName = (a, b) => a.name.localeCompare(b.name, 'ko');

  function sortPlaces(list, how, ctx = {}) {
    const mine = ctx.mine || {};
    const cmp = {
      rating: (a, b) => desc(a.rating, b.rating) || desc(a.count, b.count),
      count: (a, b) => desc(a.count, b.count) || desc(a.rating, b.rating),
      near: (a, b) => asc(a.dist, b.dist),
      mine: (a, b) => desc(mine[a.id]?.score, mine[b.id]?.score) || desc(a.rating, b.rating),
    }[how];
    if (!cmp) throw new Error('알 수 없는 정렬: ' + how);
    return [...list].sort((a, b) => cmp(a, b) || byName(a, b));
  }

  const norm = s => String(s || '').toLowerCase().replace(/\s+/g, '');
  function filterPlaces(list, f = {}, ctx = {}) {
    const q = norm(f.q);
    return list.filter(p =>
      (!f.cat || p.cat === f.cat) &&
      (!f.dong || p.dong === f.dong) &&
      (!f.parking || p.parking === 'yes') &&
      (!f.fav || (ctx.favorites || []).includes(p.id)) &&
      (!f.visited || !!(ctx.mine || {})[p.id]) &&
      (!q || norm([p.name, p.menu, p.cat, p.dong, p.addr].join(' ')).includes(q)));
  }

  const visitTotal = v => v.total != null ? v.total : v.items.reduce((s, i) => s + (i.price || 0) * (i.qty || 1), 0);

  /* 식당별 내 평가: 방문 횟수, 맛 평균, 최근 방문일 */
  function myStats(visits) {
    const out = {};
    for (const v of visits) {
      if (!v.placeId) continue;
      const s = out[v.placeId] ||= { n: 0, sum: 0, rated: 0, last: '', spent: 0 };
      s.n++; s.spent += visitTotal(v);
      if (v.taste) { s.sum += v.taste; s.rated++; }
      if (v.date > s.last) s.last = v.date;
    }
    for (const s of Object.values(out)) s.score = s.rated ? Math.round(s.sum / s.rated * 10) / 10 : null;
    return out;
  }

  /* 방문 기록과 직접 입력한 지출을 하나의 장부로 합친다. 방문은 복사하지 않으므로 이중 집계가 없다. */
  function ledger(state, ym) {
    const rows = [
      ...state.visits.map(v => ({ kind: 'visit', id: v.id, date: v.date, title: v.placeName, cat: v.cat || '기타', pay: v.pay || '', amount: visitTotal(v), memo: v.items.map(i => i.name).join(', ') })),
      ...state.expenses.map(e => ({ kind: 'expense', id: e.id, date: e.date, title: e.title, cat: e.cat || '기타', pay: e.pay || '', amount: e.amount, memo: e.memo || '' })),
    ];
    return rows.filter(r => !ym || r.date.slice(0, 7) === ym)
      .sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title, 'ko'));
  }
  const groupSum = (rows, key) => {
    const m = new Map();
    for (const r of rows) m.set(r[key] || '미지정', (m.get(r[key] || '미지정') || 0) + r.amount);
    return [...m].map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name, 'ko'));
  };
  const budgetOf = (state, ym) => state.budgets[ym] ?? state.defaultBudget ?? 0;
  function monthSummary(state, ym) {
    const rows = ledger(state, ym);
    const total = rows.reduce((s, r) => s + r.amount, 0);
    const prev = ledger(state, shiftMonth(ym, -1)).reduce((s, r) => s + r.amount, 0);
    const budget = budgetOf(state, ym);
    return { rows, total, prev, budget, left: budget - total, count: rows.length, cats: groupSum(rows, 'cat'), pays: groupSum(rows, 'pay') };
  }

  /* 엑셀에서 수식으로 실행될 수 있는 문자로 시작하면 작은따옴표를 붙인다 */
  const cell = v => {
    let s = String(v ?? '');
    if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const toCSV = rows => '\ufeff' + [['날짜', '구분', '사용처', '분류', '결제수단', '금액', '메뉴/메모'],
    ...rows.map(r => [r.date, r.kind === 'visit' ? '맛집 방문' : '직접 입력', r.title, r.cat, r.pay, r.amount, r.memo])]
    .map(r => r.map(cell).join(',')).join('\r\n');

  /* 백업 파일 검사. 하나라도 어긋나면 기존 기록을 건드리지 않도록 예외를 던진다. */
  function parseBackup(text) {
    let d;
    try { d = JSON.parse(text); } catch { throw new Error('백업 파일을 읽을 수 없습니다. JSON 형식이 아닙니다.'); }
    if (!d || typeof d !== 'object' || d.schema !== SCHEMA) throw new Error('이 앱에서 만든 백업 파일이 아닙니다.');
    const bad = w => { throw new Error(`백업 파일의 ${w} 내용이 올바르지 않습니다.`); };
    const str = x => typeof x === 'string', amt = x => Number.isSafeInteger(x) && x >= 0;
    const num = (x, lo, hi) => typeof x === 'number' && x >= lo && x <= hi;
    const obj = x => x && typeof x === 'object' && !Array.isArray(x);
    for (const k of ['visits', 'expenses', 'places', 'favorites']) if (!Array.isArray(d[k])) bad(k);
    if (!obj(d.pins) || !obj(d.budgets)) bad('설정');
    for (const v of d.visits) if (!obj(v) || !str(v.id) || !str(v.placeName) || !isDate(v.date) || !Array.isArray(v.items) ||
      !(v.taste == null || num(v.taste, 0, 5)) || !(v.total == null || amt(v.total)) ||
      v.items.some(i => !obj(i) || !str(i.name) || !amt(i.price) || !(Number.isSafeInteger(i.qty) && i.qty > 0) || !(i.taste == null || num(i.taste, 0, 5)))) bad('방문 기록');
    for (const e of d.expenses) if (!obj(e) || !str(e.id) || !str(e.title) || !isDate(e.date) || !amt(e.amount)) bad('지출');
    for (const p of d.places) if (!obj(p) || !str(p.id) || !str(p.name) || !str(p.cat) || !(p.rating == null || num(p.rating, 0, 5)) ||
      !(p.lat == null || num(p.lat, 33, 39)) || !(p.lng == null || num(p.lng, 124, 132))) bad('식당');
    for (const p of Object.values(d.pins)) if (!obj(p) || !num(p.lat, 33, 39) || !num(p.lng, 124, 132)) bad('위치');
    if (!d.favorites.every(str) || !Object.values(d.budgets).every(amt) || !amt(d.defaultBudget ?? 0)) bad('설정');
    const out = emptyState();
    for (const k of Object.keys(out)) if (d[k] !== undefined) out[k] = d[k];
    return out;
  }

  /* 길찾기 주소. 좌표가 추정값이면 엉뚱한 곳으로 안내하지 않도록 주소 검색으로 연결한다. */
  function navLinks(p) {
    const e = encodeURIComponent, exact = p.lat != null && p.geo === 'exact';
    const road = (/^.*?(?:[로길동읍면리])\s*\d+(?:-\d+)?(?=\s|$)/.exec(p.addr || '') || [p.addr || ''])[0].trim();
    const q = e(`${road || '청주 ' + p.dong} ${p.name}`.trim()), byAddr = e(road || `청주 ${p.name}`);
    return {
      exact,
      kakao: exact ? `https://map.kakao.com/link/to/${e(p.name.replace(/,/g, ' '))},${p.lat},${p.lng}` : `https://map.kakao.com/link/search/${byAddr}`,
      naver: exact ? `nmap://route/car?dlat=${p.lat}&dlng=${p.lng}&dname=${e(p.name)}&appname=cheongju.matjip` : `nmap://search?query=${byAddr}&appname=cheongju.matjip`,
      naverWeb: `https://map.naver.com/p/search/${e(`청주 ${p.name}`)}`,
      tmap: exact ? `tmap://route?goalname=${e(p.name)}&goalx=${p.lng}&goaly=${p.lat}` : `tmap://search?name=${byAddr}`,
      google: `https://www.google.com/maps/dir/?api=1&destination=${exact ? `${p.lat},${p.lng}` : q}&travelmode=driving`,
    };
  }

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  return { SCHEMA, emptyState, localDate, isDate, shiftMonth, parseWon, won, distance, distText, sortPlaces, filterPlaces, visitTotal, myStats, ledger, monthSummary, budgetOf, toCSV, parseBackup, navLinks, esc };
});
