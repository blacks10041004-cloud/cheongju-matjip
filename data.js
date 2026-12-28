/* 공개 웹페이지에서 확인한 자료(2026-12-28 조사). 확인하지 못한 값은 null 또는 'unknown'으로 둔다.
   parking: yes(가능) / limited(협소·유료·갓길) / no(불가) / unknown(미확인·엇갈림) */
(function (root) {
  const D = 'https://www.diningcode.com/profile.php?rid=', DN = '다이닝코드';
  const P = (id, name, dong, cat, menu, addr, rating, count, parking, park, src, srcName, note, tel) =>
    ({ id, name, dong, cat, menu, addr: '충북 청주시 ' + addr, rating, count, parking, park, src, srcName, note: note || '', tel: tel || '' });
  root.PLACES = [
    P('gg-hoegwan', '가경회관', '가경동', '일식·회', '반반회 세트', '흥덕구 경산로 42 1층', 4.9, 2, 'yes', '무료주차', D + 'xPCaHnNgXGso', DN, '수요일 휴무'),
    P('gg-myeonsikdang', '면식당 가경점', '가경동', '면요리', '매운 라멘, 돈카츠', '흥덕구 풍산로 28 1층 102호', 4.7, 4, 'limited', '맞은편 공터를 이용했다는 후기', D + 'mHP1U9ntTZDG', DN),
    P('gg-hoons', '훈스돈까스 가경점', '가경동', '양식·돈까스', '돈까스, 치즈돈까스', '흥덕구 풍년로 26 1층 113호', 4.0, 1, 'yes', '무료주차', D + 'Qz80SNlloqXc', DN),
    P('gg-saesiljae', '새실재 청주가경점', '가경동', '양식·돈까스', '라따뚜이 파스타', '흥덕구 풍산로33번길 38-7', 3.9, 4, 'limited', '매장 앞 1대, 선착순', 'https://polle.com/place/5yrSod/%EC%83%88%EC%8B%A4%EC%9E%AC', '폴레'),
    P('gg-gukdae', '국가대표 가경점', '가경동', '고기·구이', '고기 무한리필', '흥덕구 풍년로 89', null, null, 'unknown', '', D + '4D6CZKUxbxd7', DN),
    P('gg-chamchi', '참치나라 가경점', '가경동', '일식·회', '참치회 정식, 알탕', '흥덕구 풍년로172번길 14', null, null, 'yes', '지하 1층 1시간 무료라는 후기', D + 'KIZPaBV8A3Qp', DN),
    P('gg-gisa', '가경점기사식당', '가경동', '한식', '동태찌개, 제육볶음', '흥덕구 풍년로 78-1', null, null, 'unknown', '', D + 'vDepaDFeJs2F', DN),
    P('gg-osungdang', '오성당', '가경동', '분식', '쫄면, 꽈배기', '흥덕구 풍산로 55 1층', null, null, 'no', '주차시설 없음', 'https://m.tripinfo.co.kr/info.html?content_id=2860155&content_type_id=39', '트립인포', '일요일 휴무 여부가 출처마다 다름', '043-256-7197'),

    P('bd-pyeon', '편편집 청주복대점', '복대동', '샤브샤브', '편백찜·월남쌈·샤브 무한리필', '흥덕구 죽천로 97-8 202호', 4.8, 4, 'yes', '무료주차', D + 'qIx1vV6AL1W1', DN),
    P('bd-gogi', '고기명작 복대점', '복대동', '고기·구이', '이베리코 세트', '흥덕구 진재로 90', 5.0, 3, 'yes', '가게 앞 무료주차', D + 'amtYq5PAL6xJ', DN),
    P('bd-wangcheon', '왕천파닭 복대점', '복대동', '치킨·족발', '왕천파닭', '흥덕구 복대로 116', 5.0, 2, 'unknown', '', D + '0oh7ddd3Ij51', DN),
    P('bd-yangsim', '양심 청주복대점', '복대동', '고기·구이', '양갈비, 프렌치렉', '흥덕구 복대동 3212-1', 4.5, 1, 'yes', '건물 뒤편 주차장', D + 'vyDZuPJJkgcK', DN),
    P('bd-shabuall', '샤브올데이 청주복대점', '복대동', '샤브샤브', '샤브샤브 뷔페', '흥덕구 2순환로 1063 2층', 4.2, 8, 'yes', '무료주차', D + 'lchXpf9X0CGE', DN),
    P('bd-segwang', '세광양대창 청주복대점', '복대동', '고기·구이', '양대창', '흥덕구 진재로 106', 4.0, 3, 'unknown', '주차불가와 지하 2시간 무료로 정보가 엇갈림', D + 'SrTlw65T48dX', DN),
    P('bd-mukseong', '먹성집 본점', '복대동', '고기·구이', '오겹살, 목살', '흥덕구 진재로 110 1층', null, null, 'unknown', '', 'https://www.siksinhot.com/P/1281820', '식신', '', '0507-1386-0138'),

    P('sn-shabu20', '샤브20 청주산남점', '산남동', '샤브샤브', '샤브샤브 무한리필', '서원구 산남동 319-4', 3.8, null, 'yes', '매장 앞 무료주차장', D + '7uW5M9GEnYtM', DN, '', '0507-1422-4920'),
    P('sn-heuk', '흙에서', '산남동', '한식', '명품정식, 보리굴비', '서원구 산남동 42-27', 3.6, null, 'yes', '주차장 있음', D + 'LvRr95vq15Z7', DN),
    P('sn-cheongwoo', '청주한우 청우', '산남동', '고기·구이', '구이용 한우, 육회비빔밥', '서원구 원흥로 3', null, null, 'yes', '무료주차', D + 'JHXAa4r8AmiI', DN),
    P('sn-nakwon', '낙원갈비집 산남점', '산남동', '고기·구이', '생갈비살, 양념갈비', '서원구 산미로 95', null, null, 'yes', '매장 앞 전용 주차장', D + 'aj8AgUbpAkP3', DN),
    P('sn-uldae', '산남동울대집', '산남동', '고기·구이', '돌판구이, 울대찌개', '서원구 산남로24번길 18-2', null, null, 'unknown', '', D + 'tB3MAAh5xjBQ', DN, '', '043-297-2979'),
    P('sn-palgakdo', '팔각도 청주산남점', '산남동', '닭요리', '숯불닭갈비', '서원구 산남로62번길 20 1층', null, null, 'limited', '가게 뒤편, 공간 좁음', D + 'qZlCikJB63l8', DN),
    P('sn-wijjim', '위찜 청주 산남점', '산남동', '한식', '조개찜, 갈비찜', '서원구 두꺼비로78번길 63-1 1층', null, null, 'limited', '주변 유료주차장 이용', D + 'XJuacWpfaR8Z', DN),
    P('sn-udong', '청주우동', '산남동', '면요리', '우동, 돈까스', '서원구 산남동 1077', null, null, 'unknown', '', D + 'qJsJ6DvFGxhv', DN, '일요일 휴무'),
    P('sn-gimbap', '김밥세상 산남점', '산남동', '분식', '김밥, 라면', '서원구 산남로 60 RS타워 101호', null, null, 'no', '주차장 없음', D + 'hR8kctGgihtY', DN),

    P('sh-masil', '마실', '성화동', '한식', '퓨전 한정식', '서원구 서부로 1434', 4.1, 6, 'yes', '무료주차', D + 'cgsZBRh1FM8T', DN, '월요일 휴무', '043-237-8200'),
    P('sh-nokgak', '서울녹각삼계탕 성화점', '성화동', '닭요리', '누룽지삼계탕', '서원구 2순환로 1496', 5.0, 1, 'yes', '무료주차', D + 'VOjfOHYuFgxl', DN, '', '0507-1361-3332'),
    P('sh-otdak', '성화옻닭', '성화동', '닭요리', '옻닭, 엄나무삼계탕', '서원구 신성화로46번길 5-2', null, null, 'yes', '무료주차', 'https://info.koreacharts.com/tour/2860611/contents.html', '코리아차트', '', '043-283-4578'),
    P('sh-chuncheon', '정통 춘천닭갈비 성화점', '성화동', '닭요리', '치즈닭갈비', '서원구 신성화로 38', null, null, 'yes', '주차 가능', 'https://www.tabling.co.kr/place/677cc86166de5f069876bf12', '테이블링'),
    P('sh-tosirae', '토시래 청주성화점', '성화동', '치킨·족발', '마늘족발, 보쌈', '서원구 구룡산로51번가길 11 1층', null, null, 'unknown', '골목주차와 넓은 주차장으로 후기가 엇갈림', D + 'eH7KPhUk04E4', DN, '일요일 휴무', '043-232-7826'),
    P('sh-parkgun', '박군치킨 청주성화점', '성화동', '치킨·족발', '옛날치킨, 똥집튀김', '서원구 장전로20번길 62', null, null, 'limited', '전용 주차장 없음, 골목 주차', D + '4tXmaTAxjwDA', DN, '', '043-232-9080'),
    P('sh-maru', '마루왕족발 성화점', '성화동', '치킨·족발', '족발', '서원구 신화로 43', null, null, 'limited', '매장 뒤편 2~3대', D + 'I9Q0DFKUzuUZ', DN),
    P('sh-coffeehole', '커피홀베이커리 청주성화점', '성화동', '카페', '바닐라라떼', '서원구 장전로12번길 10', null, null, 'yes', '넓은 주차공간이라는 후기', 'https://www.siksinhot.com/P/985475', '식신', '', '043-234-2885'),

    P('cb-janggun', '장군집', '충북대 주변', '고기·구이', '돼지부속구이, 술국', '서원구 성봉로220번길 156', 4.4, 20, 'yes', '무료주차', D + 'Ym3z4NQdkO7A', DN, '일요일 휴무라는 후기 있음', '043-267-0023'),
    P('cb-daege', '대게나라', '충북대 주변', '일식·회', '대게, 킹크랩', '서원구 개신동 682', null, null, 'yes', '무료주차, 공간은 넓지 않음', D + '4V9AmX89cQbU', DN, '화요일 휴무'),
    P('cb-myeonsikdang', '면식당 충북대점', '충북대 주변', '면요리', '덮밥, 라멘', '서원구 1순환로674번길 48 1층', 4.8, null, 'limited', '매장 앞·공용주차장, 협소', 'https://www.daangn.com/kr/local-profile/%EB%A9%B4%EC%8B%9D%EB%8B%B9-%EC%B6%A9%EB%B6%81%EB%8C%80%EC%A0%90-e2kk1dwouci4/', '당근', '16~17시 휴식', '0507-1332-3334'),
    P('cb-macho', '마초불고기', '충북대 주변', '한식', '마초불고기덮밥정식', '서원구 1순환로672번길 52 1층', 4.0, 1, 'unknown', '', D + 'QcCStZEw7hRK', DN, '일요일 휴무'),
    P('cb-boseung', '보승회관 충북대점', '충북대 주변', '국밥·탕', '수육국밥', '서원구 사창동 420-1', 5.0, 3, 'unknown', '', D + 'vnMMhbVW9ADw', DN),
    P('cb-ttuk', '기울어진 뚝배기 청주충북대점', '충북대 주변', '국밥·탕', '돼지국밥, 수육국밥', '서원구 사창동 386-8', null, null, 'unknown', '', D + 'ri7xNFhNCDKY', DN),
    P('cb-jjoreureu', '청주포장마차 쪼르르', '충북대 주변', '일식·회', '숙성회', '서원구 사창동 520', 4.8, 3, 'unknown', '', D + 'eMatmDJZNnOr', DN, '월요일 휴무'),
    P('cb-super', '슈퍼포차 청주충대본점', '충북대 주변', '술집', '한우 곱도리탕', '서원구 사창동 407', 4.0, 2, 'unknown', '', D + 'oQF5t2gNqAlA', DN),
    P('cb-heesook', '희숙이네', '충북대 주변', '술집', '샤브샤브, 육회비빔면', '서원구 사창동 411', 4.0, 1, 'unknown', '', D + '2Rrs1oO4xZtR', DN),
  ];
})(typeof self !== 'undefined' ? self : globalThis);
