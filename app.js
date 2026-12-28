{
  const C = window.Core, { esc, won } = C;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const KEY = 'cj-matjip-v1', GKEY = 'cj-matjip-google', UI = 'cj-matjip-ui';
  const CENTER = { lat: 36.6235, lng: 127.4455 };
  const CATS = ['한식', '고기·구이', '국밥·탕', '닭요리', '치킨·족발', '일식·회', '중식', '면요리', '양식·돈까스', '샤브샤브', '분식', '카페', '술집', '기타'];
  const DONGS = ['가경동', '복대동', '산남동', '성화동', '충북대 주변', '기타'];
  const PAYS = ['신용카드', '체크카드', '현금', '지역화폐', '간편결제', '기타'];
  const EXTRA = [...CATS.slice(0, -1), '배달', '간식', '기타'];
  const PARK = { yes: '주차 가능', limited: '주차 불편', no: '주차 불가', unknown: '주차 미확인' };

  /* ---------- 저장 ---------- */
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  let broken = false;
  const load = () => {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch { broken = true; }
    if (!raw) return C.emptyState();
    try { return C.parseBackup(raw); } catch { broken = true; return C.emptyState(); }
  };
  let state = load();
  let ui = { cat: '', dong: '', sort: 'rating', parking: false, visited: false, fav: false, ...read(UI, {}) };
  let google = { key: '', ids: {}, ...read(GKEY, {}) };
  const live = {};                      /* 구글 평점은 약관에 따라 저장하지 않고 이 화면이 열려 있는 동안만 쓴다 */
  let q = '', me = null, selected = '', month = C.localDate().slice(0, 7), pinFor = '';

  /* 저장에 실패하면 화면 상태도 되돌려, 저장된 것처럼 보이지 않게 한다 */
  function commit(change) {
    if (broken) { toast('저장된 기록을 읽지 못해 새로 저장하지 않았습니다. 설정에서 확인해 주세요.'); return false; }
    const next = structuredClone(state);
    change(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); }
    catch { toast('저장하지 못했습니다. 브라우저 저장 공간이나 시크릿 모드를 확인해 주세요.'); return false; }
    state = next; render(); return true;
  }
  const saveUI = () => { try { localStorage.setItem(UI, JSON.stringify(ui)); } catch {} };
  const saveGoogle = () => { try { localStorage.setItem(GKEY, JSON.stringify(google)); return true; } catch { return false; } };
  addEventListener('storage', e => { if (e.key === KEY) { broken = false; state = load(); render(); } });
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  /* ---------- 식당 목록 ---------- */
  function places() {
    return [...window.PLACES, ...state.places].map(p => {
      const g = window.GEO[p.id], pin = state.pins[p.id], l = live[p.id];
      const o = { ...p, custom: String(p.id).startsWith('my-') };
      if (g) { o.lat = g[0]; o.lng = g[1]; o.geo = g[2]; }
      if (l) Object.assign(o, { rating: l.rating ?? null, count: l.count ?? null, srcName: '구글', src: l.url, lat: l.lat, lng: l.lng, geo: 'exact' });
      if (l?.parking) { o.parking = 'yes'; o.park = l.parking; }
      if (pin) Object.assign(o, pin, { geo: 'exact' });
      if (me && o.lat != null) o.dist = C.distance(me, o);
      return o;
    });
  }
  const placeOf = id => places().find(p => p.id === id);

  /* ---------- 지도: 키가 없으면 OpenStreetMap, 구글 키가 있으면 구글 지도 ---------- */
  let map = null, needFit = false;
  const pinClass = (p, been) => `pin${p.geo === 'exact' ? '' : ' est'}${been ? ' been' : ''}${p.rating == null ? ' na' : ''}${p.id === selected ? ' on' : ''}`;
  const pinText = p => p.rating == null ? (p.id === selected ? '선택' : '·') : p.rating.toFixed(1);
  function leafletMap() {
    const m = L.map('map', { zoomControl: false }).setView(CENTER, 13), layer = L.layerGroup().addTo(m);
    let failed = 0, loaded = 0, meMark;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> 기여자' })
      .on('tileerror', () => { if (++failed >= 4 || !loaded) mapMsg('지도 그림을 불러오지 못했습니다. 인터넷 연결을 확인해 주세요. 목록과 길찾기는 쓸 수 있습니다.'); })
      .on('tileload', () => { loaded++; if (failed) { failed = 0; mapMsg(''); } }).addTo(m);
    m.attributionControl.setPrefix('Leaflet');
    L.control.zoom({ position: 'bottomright', zoomInTitle: '확대', zoomOutTitle: '축소' }).addTo(m);
    let width = $('#map').clientWidth, wait = 0, refit = false;
    new ResizeObserver(() => {
      m.invalidateSize();
      const w = $('#map').clientWidth;
      /* 휴대폰을 접거나 펴서 폭이 바뀌면 핀 전체가 보이게 다시 맞춘다 */
      if (w && width && Math.abs(w - width) > 20 && !pinFor && !dlg.open) refit = true;
      if (w) width = w;
      /* 폭과 높이가 차례로 바뀌므로 변화가 멈춘 뒤에 맞춘다 */
      clearTimeout(wait); wait = setTimeout(() => { if (refit) { refit = false; needFit = true; fitNow(); } }, 180);
    }).observe($('#map'));
    return {
      draw(list, mine) {
        layer.clearLayers();
        for (const p of list) if (p.lat != null)
          L.marker([p.lat, p.lng], { icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<div class="${pinClass(p, mine[p.id])}"><b>${esc(pinText(p))}</b></div>` }), title: p.name, alt: p.name, zIndexOffset: p.id === selected ? 1000 : Math.round((p.rating || 0) * 10) })
            .on('click', () => openPlace(p.id)).addTo(layer);
        if (me) { meMark?.remove(); meMark = L.marker([me.lat, me.lng], { icon: L.divIcon({ className: '', iconSize: [18, 18], html: '<div class="me"></div>' }), title: '내 위치' }).addTo(m); }
      },
      fit(list) { m.invalidateSize({ animate: false }); const b = list.filter(p => p.lat != null).map(p => [p.lat, p.lng]); if (b.length) m.fitBounds(b, { paddingTopLeft: [24, 30], paddingBottomRight: [24, 8], maxZoom: 16, animate: false }); },
      go(p, z = 17) { needFit = false; m.invalidateSize({ animate: false }); m.setView([p.lat, p.lng], z, { animate: false }); },
      center() { const c = m.getCenter(); return { lat: c.lat, lng: c.lng }; },
    };
  }
  function googleMap() {
    const G = google_maps(), m = new G.Map($('#map'), { center: CENTER, zoom: 13, disableDefaultUI: true, zoomControl: true, gestureHandling: 'greedy' });
    let marks = [];
    return {
      draw(list, mine) {
        marks.forEach(k => k.setMap(null));
        marks = list.filter(p => p.lat != null).map(p => {
          const been = mine[p.id], fill = p.id === selected ? '#241512' : been ? '#ffcf2e' : p.rating == null ? '#6d5550' : '#b5231c';
          const k = new G.Marker({ map: m, position: { lat: p.lat, lng: p.lng }, title: p.name, label: { text: pinText(p), color: been && p.id !== selected ? '#241512' : '#fff', fontSize: '13px', fontWeight: '600' }, icon: { path: 'M-20,-30 h40 v20 h-14 l-6,10 l-6,-10 h-14 z', fillColor: fill, fillOpacity: 1, strokeColor: '#fff', strokeWeight: 2, labelOrigin: new G.Point(0, -20) } });
          k.addListener('click', () => openPlace(p.id));
          return k;
        });
        if (me) marks.push(new G.Marker({ map: m, position: me, title: '내 위치' }));
      },
      fit(list) { const b = new G.LatLngBounds(), l = list.filter(p => p.lat != null); l.forEach(p => b.extend({ lat: p.lat, lng: p.lng })); if (l.length) m.fitBounds(b, 36); },
      go(p, z = 17) { m.setCenter({ lat: p.lat, lng: p.lng }); m.setZoom(z); },
      center() { const c = m.getCenter(); return { lat: c.lat(), lng: c.lng() }; },
    };
  }
  const google_maps = () => window.google.maps;
  const loadGoogle = key => new Promise((ok, no) => {
    const t = setTimeout(() => no(new Error('구글 지도가 응답하지 않습니다.')), 15000);
    window.gm_authFailure = () => { clearTimeout(t); no(new Error('구글이 이 키를 거절했습니다.')); mapMsg('구글이 이 키를 거절했습니다. 설정에서 키를 확인하거나 연결을 끊어 주세요.'); };
    window.__gm = () => { clearTimeout(t); ok(); };
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&callback=__gm&loading=async&language=ko&region=KR`;
    s.onerror = () => { clearTimeout(t); no(new Error('구글 지도를 불러오지 못했습니다.')); };
    document.head.append(s);
  });
  function mapMsg(t) { $('#mapmsg').textContent = t; $('#mapmsg').hidden = !t; }

  /* ---------- 구글 평점 ---------- */
  const core = s => String(s).replace(/\s+/g, '').replace(/(청주|충북대|가경|복대|산남|성화|본점|점$)/g, '');
  async function fetchRating(p) {
    const H = { 'Content-Type': 'application/json', 'X-Goog-Api-Key': google.key };
    const F = ['id', 'displayName', 'location', 'rating', 'userRatingCount', 'googleMapsUri', 'parkingOptions', 'businessStatus'];
    const known = google.ids[p.id];
    const r = known
      ? await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(known)}?languageCode=ko`, { headers: { ...H, 'X-Goog-FieldMask': F.join() } })
      : await fetch('https://places.googleapis.com/v1/places:searchText', { method: 'POST', headers: { ...H, 'X-Goog-FieldMask': F.map(f => 'places.' + f).join() },
        body: JSON.stringify({ textQuery: `${p.name} ${p.addr}`, languageCode: 'ko', regionCode: 'KR', pageSize: 1, locationBias: { circle: { center: { latitude: CENTER.lat, longitude: CENTER.lng }, radius: 6000 } } }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(d.error?.message || `HTTP ${r.status}`), { status: r.status });
    const g = known ? d : d.places?.[0];
    if (!g?.location) return null;
    const at = { lat: g.location.latitude, lng: g.location.longitude }, a = core(p.name), b = core(g.displayName?.text || '');
    /* 이름이 다르거나 멀리 떨어진 결과는 다른 가게로 보고 버린다 */
    if (!known && (!a || !b || !(a.includes(b) || b.includes(a)) || C.distance(p.lat != null ? p : CENTER, at) > (p.lat != null ? 1500 : 7000))) return null;
    const o = g.parkingOptions || {}, free = o.freeParkingLot || o.freeStreetParking || o.freeGarageParking, paid = o.paidParkingLot || o.paidStreetParking || o.paidGarageParking || o.valetParking;
    google.ids[p.id] = g.id;
    return { rating: g.rating, count: g.userRatingCount, url: g.googleMapsUri, ...at, closed: g.businessStatus === 'CLOSED_PERMANENTLY', parking: free ? '무료주차(구글)' : paid ? '유료·발레주차(구글)' : '' };
  }
  async function refreshRatings(btn) {
    const list = places(); let ok = 0, miss = 0;
    btn.disabled = true;
    try {
      for (const [i, p] of list.entries()) {
        btn.textContent = `불러오는 중 ${i + 1}/${list.length}`;
        const g = await fetchRating(p);
        if (g) { live[p.id] = g; ok++; } else miss++;
      }
      toast(`구글 평점 ${ok}곳을 불러왔습니다.${miss ? ` ${miss}곳은 일치하는 가게가 없어 기존 정보를 씁니다.` : ''}`);
    } catch (e) {
      toast(e.status === 400 || e.status === 403 ? '구글이 요청을 거절했습니다. 키와 Places API (New) 사용 설정을 확인해 주세요.' : `평점을 불러오다 멈췄습니다(${ok}곳 완료). ${e.message}`);
    }
    saveGoogle(); render();
  }

  /* ---------- 그리기 ---------- */
  const stars = n => n ? `<span class="st" aria-label="맛 ${n}점">${'★'.repeat(Math.round(n))}${'☆'.repeat(5 - Math.round(n))}</span>` : '';
  let shown = [];
  function renderMap(fit) {
    const mine = C.myStats(state.visits);
    shown = C.sortPlaces(C.filterPlaces(places(), { ...ui, q }, { mine, favorites: state.favorites }), ui.sort, { mine });
    $('#cats').innerHTML = ['', ...CATS].map(c => `<button class="chip" data-cat="${c}" aria-pressed="${ui.cat === c}">${c || '전체'}</button>`).join('');
    $('#dong').innerHTML = ['', ...DONGS].map(d => `<option value="${d}">${d || '모든 동네'}</option>`).join('');
    $('#dong').value = ui.dong; $('#sort').value = ui.sort;
    for (const k of ['parking', 'visited', 'fav']) $('#f-' + k).setAttribute('aria-pressed', !!ui[k]);
    const noPin = shown.filter(p => p.lat == null).length;
    $('#count').textContent = `${shown.length}곳${noPin ? `, 지도 위치 미등록 ${noPin}곳` : ''}. 점선 핀은 추정 위치, 갈색 점은 평점 미확인입니다.`;
    $('#list').innerHTML = shown.map(p => {
      const m = mine[p.id];
      return `<li><button class="row" data-open="${esc(p.id)}"><span class="score${p.rating == null ? ' none' : ''}">${p.rating == null ? '–' : p.rating.toFixed(1)}<small>${p.rating == null ? '미확인' : p.count == null ? esc(p.srcName || '') : `${p.count}명`}</small></span>
      <span><strong>${esc(p.name)}</strong><span class="menu">${esc(p.menu || '대표메뉴 미입력')}</span><span>${esc(p.dong)}, ${esc(p.cat)}</span></span>
      <span class="r"><span class="p-${esc(p.parking)}">${PARK[p.parking] || PARK.unknown}</span>${p.dist != null ? `<span>${C.distText(p.dist)}</span>` : ''}${m ? `<mark>내 평가 ${m.score ?? '없음'}</mark>` : ''}${state.favorites.includes(p.id) ? ' <mark>찜</mark>' : ''}</span></button></li>`;
    }).join('') || '<li class="empty">조건에 맞는 식당이 없습니다. 필터를 줄여 보세요.</li>';
    map?.draw(shown, mine);
    if (fit) needFit = true;
    fitNow();
  }

  /* 숨겨진 탭에서는 지도 크기가 0이라 범위를 맞출 수 없다. 보일 때까지 미룬다. */
  function fitNow() { if (needFit && map && !$('#p-map').hidden) { needFit = false; map.fit(shown); } }

  const visitHTML = v => `<li><strong>${esc(v.placeName)}</strong><span class="amt">${won(C.visitTotal(v))}</span>
    <span class="mute">${v.date}${v.pay ? `, ${esc(v.pay)}` : ''}</span>${stars(v.taste)}
    <div class="dishes">${v.items.map(i => `<div>${esc(i.name)}${i.qty > 1 ? ` ${i.qty}개` : ''} <span class="mute">${won(i.price * i.qty)}</span> ${stars(i.taste)}</div>`).join('')}${v.memo ? `<p>${esc(v.memo)}</p>` : ''}${v.again ? `<p><span class="tag">${v.again === 'yes' ? '또 갈 곳' : '다시 안 감'}</span></p>` : ''}</div>
    <div class="acts"><button data-edit-visit="${esc(v.id)}">수정</button><button class="danger" data-del-visit="${esc(v.id)}">삭제</button></div></li>`;
  function renderLog() {
    const vs = [...state.visits].sort((a, b) => b.date.localeCompare(a.date)), n = new Set(vs.map(v => v.placeId || v.placeName)).size;
    $('#p-log').innerHTML = `<div class="page"><div class="top"><h2>내가 다녀온 맛집</h2><button class="main" data-new-visit="">방문 기록하기</button></div>
    ${vs.length ? `<p>${n}곳을 ${vs.length}번 다녀왔습니다.</p><ul class="entries">${vs.map(visitHTML).join('')}</ul>` : '<p class="empty">아직 기록이 없습니다. 먹은 메뉴와 맛, 금액을 남기면 가계부에도 함께 들어갑니다.</p>'}</div>`;
  }
  const bars = list => { const max = Math.max(1, ...list.map(x => x.amount)); return `<ul class="bars">${list.map(x => `<li><span>${esc(x.name)}</span><span class="track"><i style="width:${x.amount / max * 100}%"></i></span><span>${won(x.amount)}</span></li>`).join('')}</ul>`; };
  function renderBook() {
    const s = C.monthSummary(state, month), [y, m] = month.split('-').map(Number), d = s.total - s.prev;
    $('#p-book').innerHTML = `<div class="page"><div class="top"><div class="month"><button data-month="-1" aria-label="이전 달">‹</button><h2>${y}년 ${m}월</h2><button data-month="1" aria-label="다음 달">›</button></div><button class="main" id="new-exp">지출 추가</button></div>
    <div class="sum"><p>이번 달 외식비</p><p class="big" id="total">${won(s.total)}</p>
    ${s.budget ? `<div class="track" role="img" aria-label="예산의 ${Math.round(s.total / s.budget * 100)}% 사용"><i style="width:${Math.min(100, s.total / s.budget * 100)}%"></i></div><p id="left">예산 ${won(s.budget)} 중 ${s.left >= 0 ? `${won(s.left)} 남음` : `<strong class="err">${won(-s.left)} 초과</strong>`}</p>` : '<p>월 예산을 정하면 남은 금액을 보여드립니다.</p>'}
    <p class="mute">지난달 ${won(s.prev)}${d ? `, ${won(Math.abs(d))} ${d > 0 ? '더 씀' : '덜 씀'}` : ''}</p><div class="btns"><button id="set-budget">예산 정하기</button><button id="csv">엑셀용 CSV</button></div></div>
    ${s.count ? `<div class="card"><h3>업종별 지출</h3>${bars(s.cats)}</div><div class="card"><h3>결제수단별 지출</h3>${bars(s.pays)}</div>
    <div class="card"><h3>내역 ${s.count}건</h3><ul class="entries">${s.rows.map(r => `<li><strong>${esc(r.title)}</strong><span class="amt">${won(r.amount)}</span><span class="mute">${r.date}, ${esc(r.cat)}${r.pay ? `, ${esc(r.pay)}` : ''}${r.memo ? `<br>${esc(r.memo)}` : ''}</span>${r.kind === 'visit' ? '<span class="tag">방문 기록</span>' : '<span></span>'}<div class="acts"><button data-edit-${r.kind}="${esc(r.id)}">수정</button><button class="danger" data-del-${r.kind}="${esc(r.id)}">삭제</button></div></li>`).join('')}</ul></div>` : '<p class="empty">이 달의 지출이 없습니다.</p>'}</div>`;
  }
  function renderSet() {
    const n = places().length;
    $('#p-set').innerHTML = `<div class="page"><h2>설정</h2>
    ${broken ? '<div class="card"><h3>저장된 기록을 읽지 못했습니다</h3><p>원본은 지우지 않고 그대로 두었습니다. 원본을 내려받은 뒤 초기화하거나 백업을 불러오세요.</p><div class="btns"><button id="raw">원본 내려받기</button></div></div>' : ''}
    <div class="card"><h3>기록 백업</h3><p>방문 기록과 가계부는 이 기기의 브라우저에만 저장됩니다. 브라우저 데이터를 지우면 사라지므로 가끔 백업해 주세요.</p><p class="mute">방문 ${state.visits.length}건, 직접 입력한 지출 ${state.expenses.length}건, 추가한 식당 ${state.places.length}곳</p>
    <div class="btns"><button id="export" class="main">백업 파일 저장</button><button id="import">백업 불러오기</button><input type="file" id="file" accept=".json,application/json" hidden></div></div>
    <div class="card"><h3>구글 평점 연결</h3><p>구글 지도 API 키를 넣으면 지도가 구글 지도로 바뀌고 최신 별점과 주차 정보를 불러올 수 있습니다. 키는 이 기기에만 저장되고 백업 파일에는 들어가지 않습니다.</p>
    ${google.key ? `<p><span class="tag">연결됨</span> 끝자리 ${esc(google.key.slice(-4))}</p><div class="btns"><button id="g-refresh" class="main">구글 평점 ${n}곳 불러오기</button><button id="g-off" class="danger">연결 끊기</button></div><p class="mute">한 번 누르면 요청 ${n}건이 사용됩니다. 무료 한도를 넘으면 구글이 요금을 청구할 수 있습니다.</p>`
      : `<label>API 키<input id="gkey" type="password" autocomplete="off" spellcheck="false"></label><div class="btns"><button id="g-on" class="main">연결하기</button></div><p class="mute">구글 클라우드에서 Maps JavaScript API와 Places API (New)를 켜고, 키에 웹사이트 제한과 일일 한도를 걸어 주세요. <a href="https://developers.google.com/maps/billing-and-pricing/pricing" target="_blank" rel="noopener">요금표</a></p>`}</div>
    <div class="card"><h3>자료 안내</h3><p>기본 식당 ${window.PLACES.length}곳은 2026년 12월 28일에 공개 웹페이지에서 확인한 정보입니다. 평점은 평가 인원이 적은 곳이 많습니다. 영업 여부, 주차, 가격은 방문 전에 확인해 주세요.</p><p class="mute">위치 자료: Overture Maps, © OpenStreetMap 기여자. 점선 핀은 앞뒤 번지로 계산한 추정 위치라 수십 미터 이상 어긋날 수 있습니다.</p></div>
    <div class="card"><h3>모두 지우기</h3><div class="btns"><button id="wipe" class="danger">모든 기록 삭제</button></div></div></div>`;
  }
  function render() { renderMap(); renderLog(); renderBook(); renderSet(); }

  const TABS = ['map', 'log', 'book', 'set'];
  function show(t) {
    if (!TABS.includes(t)) t = 'map';
    for (const x of TABS) { $('#p-' + x).hidden = x !== t; x === t ? $('#tab-' + x).setAttribute('aria-current', 'page') : $('#tab-' + x).removeAttribute('aria-current'); }
    fitNow();
    const h = t === 'map' ? 'home' : t;   /* #map이면 브라우저가 지도 요소에 초점을 준다 */
    if (location.hash.slice(1) !== h) history.replaceState(null, '', '#' + h);
  }

  /* ---------- 알림과 대화상자 ---------- */
  let tt;
  function toast(msg, undo) {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    if (undo) { const b = document.createElement('button'); b.textContent = '되돌리기'; b.onclick = () => { undo(); t.hidden = true; }; t.append(b); }
    /* 대화상자가 열려 있으면 그 안에 넣어야 가려지지 않는다 */
    ($('#dlg').open ? $('#dlg') : document.body).append(t);
    clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; }, undo ? 7000 : 4500);
  }
  const dlg = $('#dlg');
  function open(html) { document.body.append($('#toast')); dlg.innerHTML = `<div class="sheet">${html}</div>`; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }
  const close = () => { document.body.append($('#toast')); dlg.close(); };
  let dirty = false;
  dlg.addEventListener('close', () => { document.body.append($('#toast')); selected = ''; dirty = false; renderMap(); });
  dlg.addEventListener('click', e => { if (e.target === dlg && !dirty) close(); });
  dlg.addEventListener('input', () => { dirty = true; });
  function confirmBox(title, text, yes, act) {
    open(`<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="btns"><button id="yes" class="main">${esc(yes)}</button><button data-close>취소</button></div>`);
    $('#yes').onclick = () => { close(); act(); };
  }
  function saveFile(name, text, type) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }

  function openPlace(id) {
    const p = placeOf(id); if (!p) return;
    selected = id; renderMap(); if (p.lat != null && !dlg.open) map?.go(p, 16);
    const s = C.myStats(state.visits)[id], n = C.navLinks(p), fav = state.favorites.includes(id);
    const vs = state.visits.filter(v => v.placeId === id).sort((a, b) => b.date.localeCompare(a.date));
    open(`<div class="top"><h2>${esc(p.name)}</h2><button data-close>닫기</button></div>
    ${live[id]?.closed ? '<p class="err">구글에 폐업으로 표시된 곳입니다.</p>' : ''}
    <dl><dt>평점</dt><dd>${p.rating == null ? '미확인' : `<strong>${p.rating.toFixed(1)}</strong>${p.count != null ? ` (${p.count}명)` : ' (평가 인원 미확인)'}`} ${/^https:\/\//.test(p.src || '') ? `<a href="${esc(p.src)}" target="_blank" rel="noopener">${esc(p.srcName || '출처')}에서 보기</a>` : p.custom ? '직접 입력' : ''}</dd>
    <dt>대표메뉴</dt><dd>${esc(p.menu || '미입력')}</dd><dt>주차</dt><dd>${PARK[p.parking] || PARK.unknown}${p.park ? `<br><span class="mute">${esc(p.park)}</span>` : ''}</dd>
    <dt>주소</dt><dd>${esc(p.addr || '미입력')}</dd>${p.tel ? `<dt>전화</dt><dd><a href="tel:${esc(p.tel)}">${esc(p.tel)}</a></dd>` : ''}${p.note ? `<dt>참고</dt><dd>${esc(p.note)}</dd>` : ''}
    <dt>내 평가</dt><dd>${s ? `${stars(s.score)} ${s.n}번 방문, ${won(s.spent)}` : '아직 안 가봄'}</dd></dl>
    <h3>길찾기</h3><div class="nav4"><a id="nv-kakao" href="${esc(n.kakao)}" target="_blank" rel="noopener">카카오맵</a><a id="nv-naver" href="${esc(n.naver)}">네이버지도</a><a id="nv-tmap" href="${esc(n.tmap)}">티맵</a><a id="nv-google" href="${esc(n.google)}" target="_blank" rel="noopener">구글지도</a></div>
    <p class="mute">${n.exact ? '' : '정확한 좌표가 없어 주소 검색으로 연결됩니다. '}네이버지도와 티맵은 앱이 설치된 휴대폰에서 열립니다. <a href="${esc(n.naverWeb)}" target="_blank" rel="noopener">네이버지도 웹으로 보기</a></p>
    <div class="btns"><button class="main" data-new-visit="${esc(id)}">다녀왔어요</button><button data-fav="${esc(id)}" aria-pressed="${fav}">${fav ? '찜 해제' : '찜하기'}</button><button data-pin="${esc(id)}">위치 고치기</button>${p.custom ? `<button data-edit-place="${esc(id)}">식당 수정</button><button class="danger" data-del-place="${esc(id)}">식당 삭제</button>` : ''}</div>
    ${vs.length ? `<h3>방문 기록</h3><ul class="entries">${vs.map(visitHTML).join('')}</ul>` : ''}`);
  }

  const starInput = (id, v, label) => `<div class="stars" role="group" aria-label="${label}" data-stars="${id}">${[1, 2, 3, 4, 5].map(i => `<button type="button" data-v="${i}" aria-label="${i}점" class="${i <= v ? 'on' : ''}">★</button>`).join('')}<span>${v ? v + '점' : label}</span><input type="hidden" id="${id}" value="${v || ''}"></div>`;
  const opts = (list, v, blank) => (blank ? `<option value="">${blank}</option>` : '') + [...new Set([...list, ...(v ? [v] : [])])].map(x => `<option${x === v ? ' selected' : ''}>${esc(x)}</option>`).join('');
  let rowNo = 0;
  const itemRow = (i = { name: '', price: '', qty: 1, taste: 0 }) => { const k = ++rowNo; return `<div class="item"><div class="g"><input data-f="name" id="i${k}n" aria-label="먹은 메뉴" placeholder="먹은 메뉴" maxlength="60" value="${esc(i.name)}"><input data-f="qty" id="i${k}q" aria-label="수량" inputmode="numeric" value="${esc(i.qty)}"></div>
    <div class="g" style="grid-template-columns:minmax(0,1fr) auto"><input data-f="price" id="i${k}p" aria-label="1개 가격" inputmode="numeric" placeholder="1개 가격(원)" value="${esc(i.price)}"><button type="button" data-rm-item>빼기</button></div>${starInput(`i${k}t`, i.taste, '이 메뉴의 맛')}</div>`; };

  function visitForm(v, placeId) {
    const p = placeOf(v?.placeId || placeId), all = places().sort((a, b) => a.name.localeCompare(b.name, 'ko'));
    open(`<h2>${v ? '방문 기록 수정' : '방문 기록'}</h2><form id="vf" novalidate>
    <div class="sheet" style="padding:0"><label>식당<select id="v-place"><option value="">목록에 없는 곳(직접 입력)</option>${all.map(x => `<option value="${esc(x.id)}"${x.id === p?.id ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
    <div class="two" id="v-free"${p ? ' hidden' : ''}><label>식당 이름<input id="v-name" maxlength="60" value="${esc(p ? '' : v?.placeName)}"></label><label>업종<select id="v-cat">${opts(CATS, p ? '' : v?.cat)}</select></label></div>
    <label>날짜<input id="v-date" type="date" value="${esc(v?.date || C.localDate())}"></label>
    <div class="lab"><span>먹은 메뉴</span><div id="items" class="sheet" style="padding:0">${(v?.items.length ? v.items : [undefined]).map(i => itemRow(i)).join('')}</div><button type="button" id="add-item">메뉴 더하기</button></div>
    <div class="lab"><span>전체 맛평가</span>${starInput('v-taste', v?.taste || 0, '전체 맛')}</div>
    <div class="two"><label>실제 결제금액<input id="v-total" inputmode="numeric" placeholder="할인 등으로 다를 때" value="${v?.total ?? ''}"></label><label>결제수단<select id="v-pay">${opts(PAYS, v?.pay, '선택 안 함')}</select></label></div>
    <label>또 갈까요?<select id="v-again"><option value="">정하지 않음</option><option value="yes"${v?.again === 'yes' ? ' selected' : ''}>또 가고 싶다</option><option value="no"${v?.again === 'no' ? ' selected' : ''}>다시 안 간다</option></select></label>
    <label>맛평가 메모<textarea id="v-memo" rows="3" maxlength="1000">${esc(v?.memo)}</textarea></label>
    <p>가계부에 들어갈 금액 <strong id="v-sum"></strong></p><p class="err" id="v-err" role="alert"></p><div class="btns"><button class="main">저장</button><button type="button" data-close>취소</button></div></div></form>`);
    const readItems = () => $$('#items .item').map(d => { const f = k => d.querySelector(`[data-f=${k}]`).value.trim(); return { name: f('name'), price: C.parseWon(f('price')), qty: /^[1-9]\d{0,2}$/.test(f('qty')) ? +f('qty') : null, taste: +d.querySelector('[type=hidden]').value || 0 }; })
      .filter(i => i.name || i.price !== 0 || i.taste);
    const total = () => $('#v-total').value.trim() === '' ? null : C.parseWon($('#v-total').value);
    const sum = () => { const its = readItems(), t = total(), bad = its.some(i => i.price == null || i.qty == null) || ($('#v-total').value.trim() && t == null); $('#v-sum').textContent = bad ? '금액을 확인해 주세요' : won(C.visitTotal({ items: its, total: t })); };
    $('#vf').addEventListener('input', sum); sum();
    $('#v-place').onchange = e => { $('#v-free').hidden = !!e.target.value; };
    $('#add-item').onclick = () => { $('#items').insertAdjacentHTML('beforeend', itemRow()); $('#items .item:last-child input').focus(); };
    $('#items').onclick = e => { if (e.target.closest('[data-rm-item]')) { e.target.closest('.item').remove(); if (!$('#items .item')) $('#items').innerHTML = itemRow(); sum(); } };
    $('#vf').onsubmit = e => {
      e.preventDefault();
      const err = t => { $('#v-err').textContent = t; }, pl = placeOf($('#v-place').value), items = readItems(), t = total();
      const name = pl ? pl.name : $('#v-name').value.trim();
      if (!name) return err('식당을 고르거나 이름을 적어 주세요.');
      if (!C.isDate($('#v-date').value)) return err('날짜를 확인해 주세요.');
      if ($('#v-date').value > C.localDate()) return err('아직 오지 않은 날짜입니다.');
      if (!items.length) return err('먹은 메뉴를 하나 이상 적어 주세요.');
      if (items.some(i => !i.name)) return err('이름이 빈 메뉴가 있습니다.');
      if (items.some(i => i.price == null) || ($('#v-total').value.trim() && t == null)) return err('금액은 숫자로 적어 주세요.');
      if (items.some(i => i.qty == null)) return err('수량은 1 이상의 숫자로 적어 주세요.');
      const rec = { id: v?.id || uid(), placeId: pl?.id || '', placeName: name, cat: pl ? pl.cat : $('#v-cat').value, date: $('#v-date').value, items, taste: +$('#v-taste').value || 0, total: t, pay: $('#v-pay').value, again: $('#v-again').value, memo: $('#v-memo').value.trim() };
      if (commit(s => { const i = s.visits.findIndex(x => x.id === rec.id); i < 0 ? s.visits.push(rec) : s.visits[i] = rec; })) { month = rec.date.slice(0, 7); renderBook(); close(); toast('방문 기록과 가계부에 저장했습니다.'); }
    };
  }
  function expenseForm(x) {
    const now = C.localDate();
    open(`<h2>${x ? '지출 수정' : '지출 추가'}</h2><form id="ef" novalidate><div class="sheet" style="padding:0"><label>사용처<input id="e-title" maxlength="60" value="${esc(x?.title)}"></label>
    <div class="two"><label>금액<input id="e-amt" inputmode="numeric" value="${x?.amount ?? ''}"></label><label>날짜<input id="e-date" type="date" value="${esc(x?.date || (now.startsWith(month) ? now : month + '-01'))}"></label></div>
    <div class="two"><label>분류<select id="e-cat">${opts(EXTRA, x?.cat || '배달')}</select></label><label>결제수단<select id="e-pay">${opts(PAYS, x?.pay, '선택 안 함')}</select></label></div>
    <label>메모<input id="e-memo" maxlength="200" value="${esc(x?.memo)}"></label><p class="err" id="e-err" role="alert"></p><div class="btns"><button class="main">저장</button><button type="button" data-close>취소</button></div></div></form>`);
    $('#ef').onsubmit = e => {
      e.preventDefault();
      const err = t => { $('#e-err').textContent = t; }, amount = C.parseWon($('#e-amt').value), title = $('#e-title').value.trim(), date = $('#e-date').value;
      if (!title) return err('사용처를 적어 주세요.');
      if (!amount) return err('금액은 1원 이상의 숫자로 적어 주세요.');
      if (!C.isDate(date)) return err('날짜를 확인해 주세요.');
      const rec = { id: x?.id || uid(), title, amount, date, cat: $('#e-cat').value, pay: $('#e-pay').value, memo: $('#e-memo').value.trim() };
      if (commit(s => { const i = s.expenses.findIndex(y => y.id === rec.id); i < 0 ? s.expenses.push(rec) : s.expenses[i] = rec; })) { month = date.slice(0, 7); renderBook(); close(); toast('지출을 저장했습니다.'); }
    };
  }
  function placeForm(x) {
    open(`<h2>${x ? '식당 수정' : '식당 추가'}</h2><form id="pf" novalidate><div class="sheet" style="padding:0"><label>식당 이름<input id="n-name" maxlength="60" value="${esc(x?.name)}"></label>
    <div class="two"><label>업종<select id="n-cat">${opts(CATS, x?.cat)}</select></label><label>동네<select id="n-dong">${opts(DONGS, x?.dong)}</select></label></div>
    <label>대표메뉴<input id="n-menu" maxlength="80" value="${esc(x?.menu)}"></label><label>주소<input id="n-addr" maxlength="120" value="${esc(x?.addr)}"></label>
    <div class="two"><label>지도 앱에서 본 평점<input id="n-rating" inputmode="decimal" placeholder="예: 4.3" value="${x?.rating ?? ''}"></label><label>주차<select id="n-park">${Object.entries(PARK).map(([k, t]) => `<option value="${k}"${k === (x?.parking || 'unknown') ? ' selected' : ''}>${t}</option>`).join('')}</select></label></div>
    <p class="mute">저장한 뒤 지도에서 위치를 맞춥니다.</p><p class="err" id="n-err" role="alert"></p><div class="btns"><button class="main">저장</button><button type="button" data-close>취소</button></div></div></form>`);
    $('#pf').onsubmit = e => {
      e.preventDefault();
      const name = $('#n-name').value.trim(), r = $('#n-rating').value.trim().replace(',', '.'), rating = r === '' ? null : Number(r);
      if (!name) { $('#n-err').textContent = '식당 이름을 적어 주세요.'; return; }
      if (rating != null && !(rating >= 0 && rating <= 5)) { $('#n-err').textContent = '평점은 0에서 5 사이 숫자로 적어 주세요.'; return; }
      const rec = { id: x?.id || 'my-' + uid(), name, cat: $('#n-cat').value, dong: $('#n-dong').value, menu: $('#n-menu').value.trim(), addr: $('#n-addr').value.trim(), rating, count: null, parking: $('#n-park').value, park: '', src: '', srcName: '직접 입력', note: '', tel: '' };
      if (commit(s => { const i = s.places.findIndex(y => y.id === rec.id); i < 0 ? s.places.push(rec) : s.places[i] = rec; })) { close(); toast('식당을 저장했습니다.'); if (!x) startPin(rec.id); }
    };
  }
  function startPin(id) {
    const p = placeOf(id); if (dlg.open) close(); show('map'); pinFor = id;
    if (p.lat != null) map?.go(p); $('#cross').hidden = $('#pinbar').hidden = false;
  }
  const endPin = () => { pinFor = ''; $('#cross').hidden = $('#pinbar').hidden = true; };
  function remove(kind, id, label) {
    const key = { visit: 'visits', expense: 'expenses', place: 'places' }[kind], old = state[key].find(x => x.id === id); if (!old) return;
    if (dlg.open) close();
    if (commit(s => { s[key] = s[key].filter(x => x.id !== id); })) toast(`${label} 삭제했습니다.`, () => commit(s => { s[key].push(old); }));
  }

  /* ---------- 동작 연결 ---------- */
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (d.tab) return show(d.tab);
    if ('close' in d) return close();
    if ('cat' in d) { ui.cat = d.cat; saveUI(); return renderMap(true); }
    if (d.open) return openPlace(d.open);
    if ('newVisit' in d) return visitForm(null, d.newVisit);
    if (d.editVisit) return visitForm(state.visits.find(v => v.id === d.editVisit));
    if (d.delVisit) return remove('visit', d.delVisit, '방문 기록을');
    if (d.editExpense) return expenseForm(state.expenses.find(v => v.id === d.editExpense));
    if (d.delExpense) return remove('expense', d.delExpense, '지출을');
    if (d.editPlace) return placeForm(state.places.find(v => v.id === d.editPlace));
    if (d.delPlace) return remove('place', d.delPlace, '식당을');
    if (d.pin) return startPin(d.pin);
    if (d.fav) { commit(s => { s.favorites = s.favorites.includes(d.fav) ? s.favorites.filter(x => x !== d.fav) : [...s.favorites, d.fav]; }); return openPlace(d.fav); }
    if (d.month) { month = C.shiftMonth(month, +d.month); return renderBook(); }
    const st = b.closest('[data-stars]');
    if (st) {
      const inp = st.querySelector('input'), v = +inp.value === +d.v ? 0 : +d.v; inp.value = v || ''; dirty = true;
      st.querySelectorAll('button').forEach(x => x.classList.toggle('on', +x.dataset.v <= v)); st.querySelector('span').textContent = v ? v + '점' : st.getAttribute('aria-label'); return;
    }
    const act = {
      'f-parking': () => toggle('parking'), 'f-visited': () => toggle('visited'), 'f-fav': () => toggle('fav'),
      locate, 'add-place': () => placeForm(), 'new-exp': () => expenseForm(),
      'pin-cancel': endPin, 'pin-save': () => { const c = map.center(), id = pinFor; if (commit(s => { s.pins[id] = { lat: +c.lat.toFixed(6), lng: +c.lng.toFixed(6) }; })) { endPin(); toast('위치를 저장했습니다.'); } },
      'set-budget': budgetForm,
      csv: () => { const r = C.ledger(state, month); r.length ? saveFile(`외식비_${month}.csv`, C.toCSV(r), 'text/csv;charset=utf-8') : toast('이 달의 지출이 없습니다.'); },
      export: () => saveFile(`청주맛집장부_${C.localDate()}.json`, JSON.stringify(state, null, 1), 'application/json'),
      raw: () => saveFile('청주맛집장부_원본.json', localStorage.getItem(KEY) || '', 'application/json'),
      import: () => $('#file').click(),
      wipe: () => confirmBox('모든 기록을 지울까요?', `방문 ${state.visits.length}건, 지출 ${state.expenses.length}건, 추가한 식당 ${state.places.length}곳이 지워집니다. 되돌릴 수 없으니 먼저 백업해 주세요.`, '모두 삭제', () => { broken = false; if (commit(s => { Object.assign(s, C.emptyState()); })) toast('모든 기록을 지웠습니다.'); }),
      'g-on': () => { const k = $('#gkey').value.trim(); if (!/^[\w-]{20,}$/.test(k)) return toast('API 키 형식을 확인해 주세요.'); google = { key: k, ids: {} }; saveGoogle() ? location.reload() : toast('키를 저장하지 못했습니다.'); },
      'g-off': () => { google = { key: '', ids: {} }; saveGoogle(); location.reload(); },
      'g-refresh': () => refreshRatings(b),
    }[b.id];
    act?.();
  });
  function toggle(k) { ui[k] = !ui[k]; saveUI(); renderMap(true); }
  function budgetForm() {
    open(`<h2>월 예산</h2><form id="bf" novalidate><div class="sheet" style="padding:0"><label>외식비 예산(원)<input id="b-amt" inputmode="numeric" value="${C.budgetOf(state, month) || ''}"></label><label>적용 범위<select id="b-scope"><option value="all">매달 같은 예산</option><option value="one">${month} 한 달만</option></select></label><p class="err" id="b-err" role="alert"></p><div class="btns"><button class="main">저장</button><button type="button" data-close>취소</button></div></div></form>`);
    $('#bf').onsubmit = e => {
      e.preventDefault(); const n = C.parseWon($('#b-amt').value); if (n == null) { $('#b-err').textContent = '금액은 숫자로 적어 주세요.'; return; }
      const all = $('#b-scope').value === 'all';
      if (commit(s => { if (all) { s.defaultBudget = n; delete s.budgets[month]; } else s.budgets[month] = n; })) { close(); toast('예산을 저장했습니다.'); }
    };
  }
  function locate() {
    if (!navigator.geolocation || !isSecureContext) return toast('위치 기능은 https 주소로 열었을 때만 쓸 수 있습니다.');
    toast('현재 위치를 찾는 중입니다.');
    navigator.geolocation.getCurrentPosition(r => { me = { lat: r.coords.latitude, lng: r.coords.longitude }; ui.sort = 'near'; saveUI(); renderMap(); map?.go(me, 15); toast('가까운 순으로 정렬했습니다.'); },
      x => toast(x.code === 1 ? '위치 권한이 꺼져 있습니다. 브라우저 설정에서 허용해 주세요.' : '현재 위치를 찾지 못했습니다.'), { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
  }
  $('#q').addEventListener('input', e => { q = e.target.value; renderMap(); });
  $('#dong').addEventListener('change', e => { ui.dong = e.target.value; saveUI(); renderMap(true); });
  $('#sort').addEventListener('change', e => { ui.sort = e.target.value; saveUI(); if (ui.sort === 'near' && !me) locate(); renderMap(); });
  document.addEventListener('change', async e => {
    if (e.target.id !== 'file' || !e.target.files[0]) return;
    const f = e.target.files[0]; e.target.value = '';
    try {
      const next = C.parseBackup(await f.text());
      confirmBox('백업을 불러올까요?', `지금 기록(방문 ${state.visits.length}건, 지출 ${state.expenses.length}건)이 백업 내용(방문 ${next.visits.length}건, 지출 ${next.expenses.length}건)으로 바뀝니다.`, '불러오기', () => { broken = false; if (commit(s => { Object.assign(s, next); })) toast('백업을 불러왔습니다.'); });
    } catch (x) { toast(x.message); }
  });
  addEventListener('hashchange', () => show(location.hash.slice(1)));

  /* ---------- 시작 ---------- */
  render(); show(location.hash.slice(1));
  (async () => {
    if (google.key) {
      try { await loadGoogle(google.key); map = googleMap(); return renderMap(true); }
      catch (e) { mapMsg(`${e.message} 기본 지도로 표시합니다.`); }
    }
    if (window.L) { map = leafletMap(); renderMap(true); } else mapMsg('지도를 불러오지 못했습니다.');
  })();
  if (broken) toast('저장된 기록을 읽지 못했습니다. 설정에서 확인해 주세요.');
  if ('serviceWorker' in navigator && isSecureContext && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
}
