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
