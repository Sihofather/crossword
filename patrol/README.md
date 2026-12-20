# 오늘의 안전순찰

공장 현장(생산동·창고·실험실)을 걸어 다니는 작업자 중 안전 규정 위반자를 찾아
적발하고, 위반 이유를 고르고, 조치까지 하는 모바일 웹 게임.

- `index.html` — 게임 전체 (HTML·CSS·JS 한 파일). 브라우저에서 `img/`와 함께 열면 동작.
- `img/` — 배경, 지게차, 캐릭터 그림 (GPT로 그린 원본을 잘라 줄인 webp).

## 주요 규칙
- 위반 8가지: 턱끈 미체결, 안전모·보안경·내화학 가운·머리망 미착용, 지게차 통행로 보행, 외부업체 단독 이동, 우수로 폐수 투기
- 장소마다 나오는 위반과 위험 지점이 다름. 실험실은 안전모 없음·흰 안전화·머리망 불필요.
- 위반자가 위험 지점에서 일을 시작한 뒤 제때 못 잡으면 사고.
- 단계(1~5): 무사고로 다 잡으면 올라가고, 사고 2건 이상이면 내려감.
- 돌발: 순간 위반(보호구를 벗음), 동행자 이탈(외부업체 혼자 됨).
- 보호구함: 조치에 쓰는 보호구 재고가 있고, 채우러 가면 5초가 지나감.

## 식당 TV · 포스터 · 단계
- `tv.html` — 식당 TV 화면 (16:9). 게임 소개(실제 게임 자동 시연) 30초 → 부서 순위 15초 → 개인 순위 TOP 20 15초를 반복. 참여 QR·D-day·1위 요약은 항상 표시.
- `tv.html`은 **파일 하나만 보내도** 되도록 QR 라이브러리와 랭킹 코드를 안에 넣었음(인터넷 필요: 시연·순위). `rank.js`를 고치면 `tv.html` 안의 복사본도 같이 바꿀 것.
- `index.html?demo=1` — 자동 시연 모드 (TV 소개 화면용). 랭킹에 저장하지 않음.
- `poster.html` — A4 세로 참여 포스터 (QR·방법·단계·공지). 브라우저에서 열고 「A4로 인쇄하기」.
- `qrcode.js` — QR 생성 라이브러리 (qrcode-generator 1.4.4, MIT). 외부 서버 없이 QR을 그림.
- 단계: 1단계 60초(점수 ×1) → 2단계 40초(×1.5) → 3단계 20초(×2). 무사고로 다 잡으면 올라가고 사고 2건 이상이면 내려감.
- 공지: 여러 번 참여 가능, 같은 이름은 가장 높은 기록 하나만 개인 순위에 표시.

## 랭킹 (Firebase)
- 시작할 때 이름·부서를 직접 입력 (띄어쓰기 차이는 같은 사람·부서로 봄).
- Firestore 컬렉션 (`rank.js`)
  - `patrol_scores`: 판마다 기록 1건 (보관용, 화면에서는 안 읽음)
  - `patrol_best`: 사람마다 최고점 1건 → 개인 랭킹
  - `patrol_dept`: 부서마다 합계 1건 (부서원 최고점 합계) → 부서 랭킹
- 화면은 상위 10명과 부서 합계만 읽고, TV(`tv.html`)는 바뀐 것만 실시간으로 받아서 Firestore 무료 읽기 한도(하루 5만)를 넘지 않게 함.
- 규칙: `deploy/safety-ox-run/firestore.rules` (점수는 올리기만 가능, 수정·삭제 불가). 에뮬레이터로 시험함.
- Firebase에 연결이 안 되는 곳(미리보기 링크 등)에서는 그 기기에만 저장.

## Firebase에 배포하기 (safety-ox-run을 배포했던 PC에서)
1. Firebase 프로젝트 폴더의 호스팅 폴더(`firebase.json`의 `"public"`에 적힌 폴더, 보통 `public`) 안에
   이 `patrol` 폴더를 통째로 복사 → `public/patrol/`
2. 프로젝트 폴더의 `firestore.rules`에 `firestore.rules.patrol`의 블록을 붙여 넣기
3. 실행: `firebase deploy --only hosting,firestore:rules`
4. 주소
   - 게임: https://safety-ox-run.web.app/patrol/
   - 식당 TV: https://safety-ox-run.web.app/patrol/tv.html
   - 포스터: https://safety-ox-run.web.app/patrol/poster.html
