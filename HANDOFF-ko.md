# 청재영어전문학원 v58 비공개 소스 인계

- 운영 기준: v58, 커밋 `01df30b8ae66547be6f19f6d839388d63041fa31`
- 현재 주소: https://cheongjae-english-academy.logincj.chatgpt.site/
- 화면, 기능, 원본 소스 파일은 그대로입니다. 운영 프로젝트에 연결된 `.openai/hosting.json`은 오배포 방지를 위해 제외했습니다. 운영 D1 레코드, 업로드 파일, 세션, 비밀 키는 추출하지 않았습니다.
- 저장소에 원래 들어 있던 승인 회원 전용 단어장과 학습 자료는 포함합니다. 이 ZIP은 **비공개 인계 전용**이며 공개 저장소나 공개 링크에 올리지 마세요.

## 실행 준비

1. Node.js 22.13 이상에서 `npm run install:ci`로 프로젝트의 잠긴 의존성을 설치합니다.
2. `npm run dev`로 개발 화면을 열거나, `npm run build`로 빌드합니다. Worker 산출물이 준비되면 `npm start`로 로컬 실행합니다.
3. 새 호스팅에는 별도의 테스트 환경과 D1(`DB`), R2(`BUCKET`) 바인딩을 마련합니다. DB 구조와 마이그레이션은 `db/`와 `drizzle/`에 있습니다. 운영 회원 DB 연결이나 운영 사이트 배포를 이 ZIP으로 실행하지 마세요.
4. 기존 Sites 로그인·연결 앱은 Sites 환경 구성이 필요합니다. 문자 발송을 쓸 때만 `SMS_ENABLED`, `SOLAPI_API_KEY`, `SOLAPI_API_SECRET`을 새 환경에 별도로 설정합니다. 값은 저장소에 넣지 않습니다.

기존 환경의 자세한 기능 및 검증 안내는 `README.md`를 참고하세요.

## 2026-12-15 Cloudflare 이전 준비 (Claude)

- 메뉴 정리(원장 지시): '나의 MBTI 학습법'(이청 Edu로 이관)과 '청재의 서재'(이청 Radio '이청의 서재'로 이관 예정)를 메뉴와 첫 화면 카드에서 뺌. 화면 코드(mbti-library, thoughts 등)는 남겨 두어 되돌릴 수 있음.
- 보안: `oai-authenticated-*` 헤더는 ChatGPT Sites 밖에서는 누구나 보낼 수 있으므로 `TRUST_PLATFORM_HEADERS=1`일 때만 믿는다.
- 원장 로그인: ChatGPT 확인 대신 '원장 계정 설정(처음 한 번)' — Worker 비밀값 `OWNER_SETUP_CODE`로 원장 아이디·비밀번호를 한 번 정한다. 기존 원장 행이 있으면 그 행(id 유지)에 비밀번호를 넣고, 없으면 새 원장 행을 만든다.
- `.openai/hosting.json`은 바인딩 이름만 담은 빌드용 파일(`{"d1":"DB","r2":"BUCKET"}`). 배포: `npm run build` → `CHEONGJAE_D1_ID=… node scripts/cloudflare-deploy.mjs`.
- 운영 D1 자료(회원·기록)와 R2 파일은 ChatGPT Sites에 남아 있음. 자료를 옮기기 전까지 운영 주소는 ChatGPT Sites 그대로.

## 2026-12-28 영단어 메뉴를 이청 Vocab으로 연결 (Claude)

- '플래시카드 암기' 메뉴 이름을 '이청 Vocab · 영단어 학습'으로 바꾸고, 열면 https://icheong-vocab.icheong.workers.dev/ 로 가는 버튼과 가입 안내를 보여 줌. 승인 회원에게만 보임. 주소(`#english-flashcards`)는 그대로.
- 기존 단어장 자료·학습 기록·API는 지우지 않음. 예전 화면은 `#english-wordbook`으로 열림.
- 바뀐 파일: `public/portal.js`(메뉴 이름, `vocabPage`), `app/home.html`(portal.js 버전). DB 변경 없음.
- 운영 주소(ChatGPT Sites)에는 그쪽에서 반영해야 함.

## 2026-12-28 운영을 Cloudflare로 이전 시작 (Claude)

- 원장 지시로 관리 주체를 Claude로 옮김. 새 주소: https://cheongjae-english.icheong.workers.dev (D1·R2 이름 `cheongjae-english`).
- 순서: 새 버전 배포 → 원장이 옛 사이트에서 이전 토큰 발급 → 새 사이트 `/api/migrate`에서 DB 백업·파일 복사 → Claude가 D1에 반영하고 행 수·파일 크기 대조 → 새 주소 안내. 옛 사이트 자료는 지우지 않음.
- 문자·안내문에 붙는 앱 주소는 접속한 주소(`location.origin`)를 따름.
- 2026-12-28 자료 이전 완료: 옛 DB 백업(2026-12-28T10:19Z)을 새 D1에 추가·갱신(221건, 삭제 없음)하고 전체 행을 비교해 일치 확인. 파일 155개는 개수·크기·공개 여부가 옛 앱과 같음. 백업 원본은 R2 `migration/`에 보관(외부에서 열리지 않음).
- 이후 수정·배포는 이 저장소에서 `scripts/cloudflare-deploy.mjs`로 한다. 옛 주소(ChatGPT Sites)는 학생 안내가 끝날 때까지 그대로 두되 새 자료를 넣지 않는다.
