/* AI 비서실 — 공개 설정만. 비밀값(RELAY_SHARED_KEY 등)은 절대 여기에 넣지 않습니다. */
window.AI_OFFICE_CONFIG = {
  // Google Cloud > 사용자 인증 정보 > OAuth 2.0 클라이언트 ID (웹 애플리케이션)
  GOOGLE_CLIENT_ID: "26919345256-f1of12tmoa11ic86151em62cpt7qdb4g.apps.googleusercontent.com",

  // Render 에 배포한 릴레이 주소 (끝에 / 없이)
  RELAY_URL: "https://ai-office-relay-mjlg.onrender.com",

  // 로그인 안내에 보여줄 허용 이메일 (선택)
  ALLOWED_HINT: "gustjr1118@gmail.com",

  // 동기화 주기
  CHAT_POLL_MS: 28000,
  DESK_POLL_MS: 25000,
  CAFE_POLL_MS: 20000,

  APP_NAME: "AI 비서실"
};
