/* 사용법: node tests/e2e.js <묶음> <스크린샷 폴더>   묶음: map | log | data | google | offline */
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), [, , group, out] = process.argv, T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/json' };
const ok = (n, v, x = '') => { console.log(v ? 'OK  ' : 'FAIL', `[${group}]`, n, v ? '' : x); if (!v) process.exitCode = 1; };
const KEY = 'cj-matjip-v1';
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split('?')[0]); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || 'text/plain' }); r.end(b); }); });
  await new Promise(r => srv.listen(0, r));
  const url = `http://localhost:${srv.address().port}/index.html`, b = await chromium.launch(), errs = [];
  const page = async (o = {}) => { const c = await b.newContext({ ...devices['Galaxy S9+'], deviceScaleFactor: 1, ...o }), p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.message)); return p; };
  const saved = p => p.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY), shot = (p, n) => p.screenshot({ path: `${out}/${n}.png` });
  const toast = p => p.textContent('#toast');
  const visit = async (p, id, items, o = {}) => {
    await p.click('#tab-map'); await p.click(`[data-open="${id}"]`); await p.click('#dlg [data-new-visit]');
    for (const [i, [n, pr, q, t]] of items.entries()) { if (i) await p.click('#add-item'); const r = p.locator('#items .item').nth(i); await r.locator('[data-f=name]').fill(n); await r.locator('[data-f=price]').fill(String(pr)); await r.locator('[data-f=qty]').fill(String(q)); if (t) await r.locator(`[data-v="${t}"]`).click(); }
    if (o.taste) await p.click(`[data-stars="v-taste"] [data-v="${o.taste}"]`); if (o.total != null) await p.fill('#v-total', String(o.total)); if (o.pay) await p.selectOption('#v-pay', o.pay); if (o.date) await p.fill('#v-date', o.date);
  };
  const G = {
    async map() {
      const p = await page({ permissions: ['geolocation'], geolocation: { latitude: 36.6287, longitude: 127.4562 } }), tiles = [];
      p.on('response', r => r.url().includes('tile.openstreetmap') && tiles.push(r.status()));
      await p.goto(url); await p.waitForFunction(() => { const t = [...document.querySelectorAll('.leaflet-tile')]; return t.length > 0 && t.every(x => x.naturalWidth === 256); });
      ok('시작 시 불필요한 초점 없음', await p.evaluate(() => document.activeElement === document.body)); ok('실제 지도 그림 수신', tiles.length > 0 && tiles.every(s => s === 200), tiles.join());
      ok('핀 39개', await p.locator('.pin').count() === 39, await p.locator('.pin').count());
      ok('미등록 2곳 안내', (await p.textContent('#count')).includes('미등록 2곳'));
      const sc = async () => (await p.locator('#list .score').evaluateAll(l => l.map(e => parseFloat(e.firstChild.textContent)))).map(x => isNaN(x) ? -1 : x), desc = a => a.every((x, i) => !i || a[i - 1] >= x);
      ok('전체 평점 내림차순', desc(await sc()));
      let all = true; for (const c of ['고기·구이', '면요리', '한식', '닭요리', '일식·회']) { await p.click(`[data-cat="${c}"]`); const n = await p.locator('#list .row').count(), pins = await p.locator('.pin').count(); all &&= desc(await sc()) && n > 0 && pins <= n; } ok('업종별 평점 내림차순, 핀 일치', all);
      await p.click('[data-cat=""]'); await p.selectOption('#dong', '성화동'); ok('동네 필터', await p.locator('#list .row').count() === 8); await p.selectOption('#dong', '');
      await p.fill('#q', '삼계탕'); ok('검색', await p.locator('#list .row').count() === 2, await p.locator('#list .row').count()); await p.fill('#q', '없는식당'); ok('빈 결과 안내', await p.locator('.empty').first().isVisible()); await p.fill('#q', '');
      await p.click('#f-parking'); ok('주차 가능 필터', await p.locator('#list .row').count() === await p.locator('#list .p-yes').count()); await p.click('#f-parking');
      await shot(p, 'map');
      await p.click('#locate'); await p.waitForFunction(() => document.querySelector('#sort').value === 'near'); await p.waitForTimeout(200);
      const d = await p.locator('#list .r').evaluateAll(l => l.map(e => e.innerText.match(/([\d.]+)(km|m)\b/)).filter(Boolean).map(m => m[1] * (m[2] === 'km' ? 1000 : 1))); ok('내 위치와 가까운 순', d.length === 39 && d.every((x, i) => !i || d[i - 1] <= x), d.join());
      await p.selectOption('#sort', 'rating');
      await p.click('[data-open="gg-osungdang"]'); const h = async i => p.getAttribute(i, 'href');
      ok('확정 좌표 길찾기', (await h('#nv-kakao')).endsWith(',36.627598,127.436295') && (await h('#nv-naver')).includes('dlat=36.627598') && (await h('#nv-tmap')).includes('goaly=36.627598')); await shot(p, 'detail'); await p.keyboard.press('Escape');
      await p.click('[data-open="cb-jjoreureu"]'); ok('좌표 없는 곳은 주소 검색', (await h('#nv-kakao')).includes('/link/search/'));
      await p.click('[data-pin]'); await p.click('#pin-save'); ok('위치 직접 지정 저장', !!(await saved(p)).pins['cb-jjoreureu'] && await p.locator('.pin').count() === 40);
      await p.click('[data-open="cb-jjoreureu"]'); ok('지정 뒤 길찾기 전환', (await h('#nv-kakao')).includes('/link/to/')); await p.click('[data-fav]'); await p.keyboard.press('Escape'); await p.click('#f-fav'); ok('찜 필터', await p.locator('#list .row').count() === 1); await p.click('#f-fav');
      const pt = await p.evaluate(() => { for (const b of document.querySelectorAll('.pin b')) { const r = b.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; if (document.elementFromPoint(x, y) === b) return [x, y]; } }); await p.mouse.click(...pt); ok('핀을 누르면 상세', await p.locator('#dlg').isVisible());
      for (const w of [360, 720, 1280]) { const q = await page({ viewport: { width: w, height: 760 }, isMobile: false, colorScheme: w === 720 ? 'dark' : 'light' }); await q.goto(url); await q.waitForTimeout(1200); ok(`가로 ${w}px 넘침 없음`, await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.body.scrollWidth <= innerWidth)); await shot(q, 'w' + w); }
      const inside = q => q.evaluate(() => { const m = document.querySelector('#map').getBoundingClientRect(); return [Math.round(m.width), Math.round(m.height), [...document.querySelectorAll('.pin b')].filter(b => { const r = b.getBoundingClientRect(); return r.x >= m.x && r.right <= m.right && r.y >= m.y && r.bottom <= m.bottom; }).length]; });
      const fold = await page({ viewport: { width: 720, height: 631 }, colorScheme: 'dark' }); await fold.goto(url); await fold.waitForTimeout(1500); let f = await inside(fold); ok('펼친 폴드: 지도 높이 400px 이상, 핀 전체 표시', f[1] >= 400 && f[2] === 39, f.join()); await shot(fold, 'fold-open');
      await fold.setViewportSize({ width: 360, height: 780 }); await fold.waitForTimeout(1200); f = await inside(fold); ok('접으면 지도 범위 다시 맞춤', f[1] >= 220 && f[2] === 39, f.join()); await shot(fold, 'fold-closed'); await fold.setViewportSize({ width: 720, height: 631 }); await fold.waitForTimeout(700); f = await inside(fold); ok('다시 펴도 핀 전체 표시', f[2] === 39, f.join());
      const hid = await page(); await hid.goto(url + '#book'); await hid.waitForTimeout(500); await hid.click('#tab-map'); await hid.waitForTimeout(500); const vis = await hid.evaluate(() => { const m = document.querySelector('#map').getBoundingClientRect(); return [...document.querySelectorAll('.pin b')].filter(b => { const r = b.getBoundingClientRect(); return r.x >= m.x && r.right <= m.right && r.y >= m.y && r.bottom <= m.bottom; }).length; }); ok('다른 탭으로 열어도 핀 전체가 지도 안에 보임', vis === 39, vis);
      const one = await page(); await one.goto('file://' + path.join(root, 'dist', '청주맛집장부.html')); await one.waitForFunction(() => { const t = [...document.querySelectorAll('.leaflet-tile')]; return t.length > 0 && t.every(x => x.naturalWidth === 256); }); ok('단일 파일판 작동', await one.locator('.pin').count() === 39); await shot(one, 'single');
      const off = await page(); await off.route('**/tile.openstreetmap.org/**', r => r.abort()); await off.goto(url); await off.waitForFunction(() => !document.querySelector('#mapmsg').hidden); ok('지도 서버 장애 시 안내, 목록 유지', await off.locator('#list .row').count() === 41);
    },
    async log() {
      const p = await page(); await p.goto(url);
      await visit(p, 'gg-osungdang', [['쫄면', '7,000', 2, 5], ['꽈배기', 1500, 3, 3]], { taste: 4, pay: '신용카드' });
      ok('합계 자동 계산', await p.textContent('#v-sum') === '18,500원', await p.textContent('#v-sum')); await shot(p, 'form'); await p.click('#vf .main');
      let s = await saved(p); ok('메뉴별 맛평가 저장', s.visits[0].items.map(i => i.taste).join() === '5,3' && s.visits[0].taste === 4);
      await p.click('#tab-log'); ok('내 기록 표시', (await p.textContent('#p-log')).includes('쫄면')); await shot(p, 'log');
      await p.click('#p-log [data-edit-visit]'); ok('수정 화면에 기존 값', await p.inputValue('#v-pay') === '신용카드' && await p.locator('#items .item').count() === 2); await p.fill('#v-total', '17000'); await p.click('#vf .main');
      await p.click('#tab-book'); ok('할인 금액이 가계부에 반영', await p.textContent('#total') === '17,000원'); s = await saved(p); ok('수정 시 중복 없음', s.visits.length === 1);
      await p.click('#p-book [data-del-visit]'); ok('삭제', await p.textContent('#total') === '0원'); await p.click('#toast button'); ok('되돌리기', await p.textContent('#total') === '17,000원');
      await visit(p, 'gg-hoons', [['돈까스', 'abc', 1]]); await p.click('#vf .main'); ok('잘못된 금액 거절', (await p.textContent('#v-err')).includes('숫자'));
      await p.locator('[data-f=price]').fill('9000'); await p.locator('[data-f=qty]').fill('0'); await p.click('#vf .main'); ok('수량 0 거절', (await p.textContent('#v-err')).includes('수량')); await p.locator('[data-f=qty]').fill('1');
      await p.fill('#v-date', '2099-01-01'); await p.click('#vf .main'); ok('미래 날짜 거절', (await p.textContent('#v-err')).includes('오지 않은')); await p.click('#vf [data-close]');
      await p.click('#tab-log'); await p.click('#p-log .top .main'); await p.click('#vf .main'); ok('이름 없으면 거절', (await p.textContent('#v-err')).includes('식당'));
      await p.fill('#v-name', '<img src=x onerror=window.hacked=1>'); await p.locator('[data-f=name]').fill('<b>메뉴</b>'); await p.click('#vf .main'); ok('입력한 태그는 글자로만 표시', await p.evaluate(() => !window.hacked && !document.querySelector('#p-log img')));
      await p.click('#tab-map'); await p.click('#add-place'); await p.fill('#n-name', '우리동네집'); await p.fill('#n-rating', '9'); await p.click('#pf .main'); ok('평점 범위 검사', (await p.textContent('#n-err')).includes('5'));
      await p.fill('#n-rating', '4.95'); await p.selectOption('#n-cat', '중식'); await p.click('#pf .main'); await p.click('#pin-save'); await p.click('[data-cat="중식"]'); ok('식당 추가', await p.locator('#list .row').count() === 1);
      await p.click('#list .row'); await p.click('[data-del-place]'); ok('추가한 식당 삭제', (await saved(p)).places.length === 0); await p.click('[data-cat=""]');
      await p.click('#f-visited'); ok('다녀온 곳 필터', await p.locator('#list .row').count() === 1); ok('다녀온 핀 구분', await p.locator('.pin.been').count() === 1);
    },
    async data() {
      const p = await page({ acceptDownloads: true }); await p.goto(url); await p.click('#tab-book');
      const add = async (t, a, d) => { await p.click('#new-exp'); await p.fill('#e-title', t); await p.fill('#e-amt', a); if (d) await p.fill('#e-date', d); await p.click('#ef .main'); };
      await p.click('#set-budget'); await p.fill('#b-amt', '30,000'); await p.click('#bf .main'); await add('배달 치킨', '21000'); ok('예산 잔액', (await p.textContent('#left')).includes('9,000원 남음')); await add('=회식', '15,000'); ok('예산 초과 표시', (await p.textContent('#left')).includes('6,000원 초과'));
      await visit(p, 'gg-hoons', [['돈까스', 11000, 1, 4]], { taste: 4 }); await p.click('#vf .main'); await p.click('#tab-book'); ok('방문과 직접 입력 합산', await p.textContent('#total') === '47,000원'); await shot(p, 'book');
      let [dl] = await Promise.all([p.waitForEvent('download'), p.click('#csv')]); const csv = fs.readFileSync(await dl.path(), 'utf8'); ok('CSV 한글·수식 안전', csv.charCodeAt(0) === 0xfeff && csv.includes("'=회식") && csv.split('\r\n').length === 4);
      await add('지난해', '5000', '2025-12-31'); ok('과거 날짜는 해당 월로 이동', (await p.textContent('#p-book h2')).includes('2025년 12월')); await p.click('[data-month="1"]'); ok('해 넘김 이동', (await p.textContent('#p-book h2')).includes('2026년 1월'));
      await p.click('#tab-set'); [dl] = await Promise.all([p.waitForEvent('download'), p.click('#export')]); const bak = fs.readFileSync(await dl.path(), 'utf8'), before = await saved(p); ok('백업에 구글 키 없음', !/google|key/i.test(bak));
      await p.setInputFiles('#file', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"schema":1,"visits":[{}]}') }); await p.waitForFunction(() => !document.querySelector('#toast').hidden && document.querySelector('#toast').textContent.includes('올바르지')); ok('손상된 백업 거절, 기록 유지', JSON.stringify(await saved(p)) === JSON.stringify(before));
      await p.click('#wipe'); await p.click('#yes'); ok('전체 삭제', (await saved(p)).expenses.length === 0);
      await p.setInputFiles('#file', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(bak) }); await p.click('#yes'); ok('백업 복원 일치', JSON.stringify(await saved(p)) === JSON.stringify(before)); await shot(p, 'set');
      await p.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('full'); }; }); await p.click('#tab-book'); const t0 = await p.textContent('#total'); await p.click('#new-exp'); await p.fill('#e-title', 'x'); await p.fill('#e-amt', '1'); await p.click('#ef .main'); ok('저장 실패를 성공으로 표시하지 않음', (await toast(p)).includes('저장하지 못했습니다') && await p.textContent('#total') === t0 && await p.locator('#dlg').isVisible());
      const c = await page(); await c.addInitScript(k => { if (!localStorage.getItem(k)) localStorage.setItem(k, '{깨짐'); }, KEY); await c.goto(url); await c.click('#tab-book'); await c.click('#new-exp'); await c.fill('#e-title', 'x'); await c.fill('#e-amt', '1'); await c.click('#ef .main'); ok('깨진 저장소를 덮어쓰지 않음', await c.evaluate(k => localStorage.getItem(k), KEY) === '{깨짐');
      const x = await page(), y = await x.context().newPage(); await x.goto(url); await y.goto(url); await x.click('#tab-book'); await y.click('#tab-book'); await x.click('#new-exp'); await x.fill('#e-title', 'a'); await x.fill('#e-amt', '700'); await x.click('#ef .main'); await y.waitForFunction(() => document.querySelector('#total').textContent === '700원'); ok('두 탭 동기화', true);
    },
    async offline() {
      const w = await page(); await w.goto(url); ok('오프라인용 저장 완료', await w.evaluate(() => Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise(r => setTimeout(r, 8000, false))])));
      await w.context().setOffline(true); await w.reload(); ok('인터넷이 끊겨도 앱 열림', await w.locator('#list .row').count() === 41);
      await w.goto(url.replace('index.html', '')); ok('기본 주소로도 열림', await w.locator('#list .row').count() === 41);
      await w.click('#tab-book'); await w.click('#new-exp'); await w.fill('#e-title', '배달'); await w.fill('#e-amt', '9000'); await w.click('#ef .main'); await w.reload(); ok('오프라인 기록 유지', await w.textContent('#total') === '9,000원');
    },
    async google() {
      const STUB = `window.google={maps:{Map:class{constructor(e){window.gmap=this;e.dataset.g=1}fitBounds(){}setCenter(c){this.c=c}setZoom(){}getCenter(){return{lat:()=>36.62,lng:()=>127.44}}},Marker:class{constructor(o){this.o=o;(window.gm=window.gm||new Set).add(this)}setMap(m){m||window.gm.delete(this)}addListener(){}},Point:class{},LatLngBounds:class{extend(){}}}};__gm();`;
      const p = await page(); let calls = 0, mode = 'ok'; await p.route('**/maps.googleapis.com/**', r => r.fulfill({ contentType: 'text/javascript', body: STUB }));
      await p.route('**/places.googleapis.com/**', r => {
        const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }; if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H }); calls++;
        if (mode === 'deny') return r.fulfill({ status: 403, headers: H, json: { error: { message: 'denied' } } });
        const q = r.request().postDataJSON()?.textQuery || '', mk = (n, la, ln) => ({ places: [{ id: 'g' + calls, displayName: { text: n }, location: { latitude: la, longitude: ln }, rating: 4.6, userRatingCount: 321, googleMapsUri: 'https://maps.google.com/?cid=1', parkingOptions: { freeParkingLot: true } }] });
        r.fulfill({ headers: H, json: q.startsWith('오성당') ? mk('오성당', 36.6276, 127.4363) : q.startsWith('훈스') ? mk('전혀다른집', 36.6161, 127.4408) : q.startsWith('참치나라') ? mk('참치나라', 37.5, 127.0) : r.request().method() === 'GET' ? mk('오성당', 36.6276, 127.4363).places[0] : {} });
      });
      await p.goto(url + '#set'); await p.fill('#gkey', 'AIzaTESTTESTTESTTESTTEST1234'); await Promise.all([p.waitForNavigation(), p.click('#g-on')]); await p.waitForFunction(() => document.querySelector('#map').dataset.g);
      ok('키 입력 후 구글 지도로 전환', await p.evaluate(() => window.gm.size === 39 && !document.querySelector('.leaflet-container')));
      await p.click('#g-refresh'); await p.waitForFunction(() => document.querySelector('#toast').textContent.includes('구글 평점')); ok('식당당 요청 1건', calls === 41, calls);
      ok('이름·위치가 다른 결과는 버림', (await toast(p)).includes('1곳을') && (await toast(p)).includes('40곳은'), await toast(p));
      await p.click('#tab-map'); await p.fill('#q', '오성당'); ok('구글 평점 표시', (await p.textContent('#list .score')).includes('4.6') && (await p.textContent('#list')).includes('321명'));
      ok('평점은 저장하지 않음', await p.evaluate(() => !JSON.stringify({ ...localStorage }).includes('321')));
      mode = 'deny'; calls = 0; await p.click('#tab-set'); await p.click('#g-refresh'); await p.waitForFunction(() => document.querySelector('#toast').textContent.includes('거절')); ok('거절되면 즉시 중단', calls === 1, calls);
      await Promise.all([p.waitForNavigation(), p.click('#g-off')]); await p.waitForSelector('.leaflet-container', { state: 'attached' }); ok('연결 끊기', await p.evaluate(() => JSON.parse(localStorage.getItem('cj-matjip-google')).key === ''));
      const z = await page(); await z.route('**/maps.googleapis.com/**', x => x.abort()); await z.addInitScript(() => localStorage.setItem('cj-matjip-google', '{"key":"AIzaTESTTESTTESTTESTTEST1234","ids":{}}')); await z.goto(url + '#set'); await z.click('#g-refresh', { timeout: 20000 }); await z.waitForFunction(() => document.querySelector('#toast').textContent.includes('구글이 요청을 거절')); ok('실제 구글 서버의 잘못된 키 응답 처리', true);
      const r = await page(); await r.route('**/maps.googleapis.com/**', x => x.abort()); await r.addInitScript(() => localStorage.setItem('cj-matjip-google', '{"key":"AIzaTESTTESTTESTTESTTEST1234","ids":{}}')); await r.goto(url); await r.waitForSelector('.leaflet-container'); ok('구글 장애 시 기본 지도로 전환', (await r.textContent('#mapmsg')).includes('기본 지도'));
    },
  };
  try { await G[group](); } catch (e) { ok('중단: ' + e.message.split('\n').slice(0, 4).join(' '), false); }
  ok('스크립트 오류 없음', !errs.length, errs.join(' | ')); await b.close(); srv.close();
})();
