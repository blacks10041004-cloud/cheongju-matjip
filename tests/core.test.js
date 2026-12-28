const test = require('node:test'), a = require('node:assert/strict'), C = require('../core.js'); require('../data.js');
const v = o => ({ id: 'v1', placeId: 'x', placeName: '가게', cat: '한식', date: '2026-12-01', items: [{ name: '밥', price: 9000, qty: 2, taste: 4 }], taste: 4, total: null, ...o });
const st = o => ({ ...C.emptyState(), ...o });
test('평점순: 내림차순, 동점은 평가 인원, 미확인은 맨 뒤', () => {
  const s = C.sortPlaces(PLACES, 'rating'), r = s.map(p => p.rating), k = r.indexOf(null);
  a.ok(r.slice(k).every(x => x === null)); for (let i = 1; i < k; i++) { a.ok(r[i - 1] >= r[i]); if (r[i - 1] === r[i]) a.ok((s[i - 1].count ?? -1) >= (s[i].count ?? -1)); }
});
test('업종 필터와 정렬 결합', () => { for (const c of new Set(PLACES.map(p => p.cat))) { const l = C.sortPlaces(C.filterPlaces(PLACES, { cat: c }), 'rating'); a.ok(l.length && l.every(p => p.cat === c)); } });
test('검색: 메뉴와 띄어쓰기', () => { a.ok(C.filterPlaces(PLACES, { q: '매운라멘' }).some(p => p.id === 'gg-myeonsikdang')); a.equal(C.filterPlaces(PLACES, { q: 'zzz' }).length, 0); });
test('주차 필터는 가능만', () => a.ok(C.filterPlaces(PLACES, { parking: true }).every(p => p.parking === 'yes')));
test('금액 입력', () => { a.equal(C.parseWon('12,000원'), 12000); a.equal(C.parseWon(''), 0); for (const x of ['-1', '1.5', 'abc', '1e5', NaN, Infinity]) a.equal(C.parseWon(x), null); });
test('방문 합계: 수량, 실제 결제금액, 0원', () => { a.equal(C.visitTotal(v()), 18000); a.equal(C.visitTotal(v({ total: 15000 })), 15000); a.equal(C.visitTotal(v({ total: 0 })), 0); });
test('월 합계, 전월, 예산', () => {
  const s = st({ visits: [v(), v({ id: 'v2', date: '2026-11-30' })], expenses: [{ id: 'e', title: '배달', amount: 20000, date: '2026-12-31', cat: '배달' }], defaultBudget: 30000, budgets: { '2026-11': 10000 } });
  const m = C.monthSummary(s, '2026-12'); a.deepEqual([m.total, m.prev, m.left, m.count], [38000, 18000, -8000, 2]); a.equal(m.cats.reduce((x, y) => x + y.amount, 0), m.total); a.equal(m.pays.reduce((x, y) => x + y.amount, 0), m.total); a.equal(C.monthSummary(s, '2026-11').budget, 10000);
});
test('연도 넘김', () => { a.equal(C.shiftMonth('2026-12', 1), '2027-01'); a.equal(C.shiftMonth('2027-01', -1), '2026-12'); });
test('날짜 검사', () => { a.ok(C.isDate('2028-02-29')); for (const x of ['2026-02-29', '2026-13-01', '', null]) a.ok(!C.isDate(x)); });
test('내 평가 평균은 평가 없는 방문을 빼고 계산', () => { const m = C.myStats([v(), v({ id: '2', taste: 5 }), v({ id: '3', taste: 0 })]); a.equal(m.x.score, 4.5); a.equal(m.x.n, 3); });
test('CSV: 수식 차단, 따옴표, 줄바꿈', () => { const t = C.toCSV([{ date: '2026-12-01', kind: 'expense', title: '=1+1', cat: '"a"', pay: '', amount: 5, memo: 'a\nb' }]); a.ok(t.startsWith('\ufeff') && t.includes("'=1+1") && t.includes('"""a"""') && t.includes('"a\nb"')); });
test('백업 왕복과 손상 파일 거절', () => {
  const s = st({ visits: [v()] }); a.deepEqual(C.parseBackup(JSON.stringify(s)), s);
  for (const x of ['x', 'null', '{}', JSON.stringify(st({ visits: [v({ date: 'x' })] })), JSON.stringify(st({ visits: [v({ items: [{ name: 'a', price: -1, qty: 1 }] })] })), JSON.stringify(st({ expenses: [{ id: '1', title: 'a', date: '2026-01-01', amount: '5' }] })), JSON.stringify(st({ pins: { a: { lat: 0, lng: 0 } } }))]) a.throws(() => C.parseBackup(x));
});
test('길찾기: 정확한 좌표는 도착지, 추정 좌표는 주소 검색', () => {
  const p = { name: 'A,B&C', addr: '충북 청주시 흥덕구 풍산로 28 1층 102호', dong: '가경동', lat: 36.62, lng: 127.43, geo: 'exact' }, n = C.navLinks(p);
  a.equal(n.kakao, 'https://map.kakao.com/link/to/A%20B%26C,36.62,127.43'); a.ok(n.tmap.includes('goalx=127.43&goaly=36.62')); a.ok(n.naver.includes('dlat=36.62&dlng=127.43'));
  const e = C.navLinks({ ...p, geo: 'road' }); a.ok(!JSON.stringify(e).includes('36.62')); a.equal(decodeURIComponent(e.kakao), 'https://map.kakao.com/link/search/충북 청주시 흥덕구 풍산로 28');
});
test('길찾기 주소에서 층·호만 제거', () => { for (const p of PLACES) { const u = decodeURIComponent(C.navLinks(p).kakao).split('/search/')[1]; a.ok(p.addr.startsWith(u) && /\d$/.test(u), u); } });
test('자료: 출처와 값 범위', () => { for (const p of PLACES) { a.ok(p.src.startsWith('https://') && p.srcName && p.menu && p.addr); a.ok(p.rating === null || (p.rating >= 0 && p.rating <= 5)); } });
