# 청주 맛집 장부

가경동·복대동·산남동·성화동과 충북대 주변 맛집 지도, 방문 기록, 외식비 가계부를 한데 묶은 휴대폰용 웹앱입니다.

## 바로 쓰기
`dist/청주맛집장부.html` 한 파일로 실행됩니다. PC에서는 두 번 눌러 엽니다. 이 방식에서는 '내 위치'와 홈 화면 설치를 쓸 수 없습니다.

## 휴대폰에서 제대로 쓰기
이 폴더를 https 주소에 올려야 합니다(GitHub Pages, Netlify 등). 휴대폰 브라우저로 연 뒤 '홈 화면에 추가'를 누르면 앱처럼 쓸 수 있습니다.
기록은 주소와 브라우저별로 따로 저장됩니다. 주소를 바꾸기 전에 설정에서 백업 파일을 저장하세요.

## 구글 평점 연결(선택)
1. 구글 클라우드에서 Maps JavaScript API와 Places API (New)를 켜고 API 키를 만듭니다.
2. 키에 웹사이트 제한과 일일 사용 한도를 겁니다.
3. 앱 설정에 키를 넣고 '구글 평점 불러오기'를 누릅니다. 요금은 구글 정책을 따릅니다.

## 식당 자료 고치기
`data.js`(식당), `geo.js`(좌표)를 고친 뒤 `node tools/build-single.js`를 실행하면 단일 파일판에 반영됩니다.

## 검사
`node --test tests/core.test.js`, `node tests/e2e.js map|log|data|google|offline <스크린샷 폴더>`

## 자료와 사용권
- 식당 정보: 각 항목에 연결된 공개 웹페이지(2026-12-28 확인)
- 위치: Overture Maps(장소 CDLA-Permissive-2.0), 도로와 지도 © OpenStreetMap 기여자(ODbL)
- 지도 도구: Leaflet 1.9.4(BSD-2-Clause, `vendor/LICENSE`)
