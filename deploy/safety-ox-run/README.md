# safety-ox-run 배포 폴더

`public/` = 지금 safety-ox-run.web.app 에 올라가 있는 「안전 3종 챌린지」 (2026-12-16 라이브 사이트에서 그대로 받음)
+ 배포할 때 `../../patrol` 이 `public/patrol/` 로 복사됨.

## 처음 한 번 (PC)
1. Node.js 설치 후 `npm install -g firebase-tools`, `firebase login` (safety-ox-run 프로젝트 권한 있는 구글 계정)
2. 이 저장소를 PC에 받고 이 폴더의 `배포.bat` 더블클릭 → 사이트 + 점수 규칙 배포

## 이후 자동 배포 (선택)
`.github/workflows/deploy-safety-ox-run.yml` — main 에 올리면 자동 배포.
GitHub 저장소 Settings → Secrets and variables → Actions 에 `FIREBASE_SA_KEY` (safety-ox-run 서비스 계정 키 JSON) 를 넣으면 동작.

주의: Firebase 배포는 사이트 전체를 바꿔요. 3종 챌린지를 고칠 때도 이 `public/` 을 고쳐서 배포해야 함께 유지돼요.
