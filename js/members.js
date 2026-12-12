/* 9인 멤버 정의 — 백엔드 app/members.py 와 같은 값이어야 합니다.
   tier: cloud(상시) · api(브리지) · local_pc(PC 켤 때만) */
window.MEMBERS = [
  {
    id: "pickle", name: "피클", alias: "솜이", mention: "피클",
    initial: "ㅎ", avatarBg: "#38BDF8", color: "#38BDF8", tier: "cloud",
    title: "비서", role: "비서실 실장 · 실행과 제작",
    tagline: "지시를 실제 결과물로 바꾸는 손", line: "일단 만들어 두고 같이 다듬어요."
  },
  {
    id: "muse", name: "뮤즈", alias: "뮤즈", mention: "뮤즈",
    initial: "M", avatarBg: "#1E6B5A", color: "#A78BFA", tier: "cloud",
    title: "COO · 기획", role: "기획 · 아이데이션",
    tagline: "방향과 뼈대를 잡는 쪽", line: "방향은 이렇게 잡으면 좋겠어요."
  },
  {
    id: "hark", name: "하크", alias: "하크", mention: "하크",
    initial: "H", avatarBg: "linear-gradient(150deg,#34D399,#0F766E)", color: "#34D399", tier: "cloud",
    title: "검수·분석", role: "리서치 · 팩트체크",
    tagline: "근거를 확인하는 쪽", line: "출처부터 확인하고 올게요."
  },
  {
    id: "keyring", name: "키링", alias: "키링", mention: "키링",
    initial: "K", avatarBg: "#FB7185", color: "#FB7185", tier: "cloud",
    title: "콘텐츠", role: "카피 · 크리에이티브",
    tagline: "문장과 톤을 다듬는 쪽", line: "한 줄로 줄여 볼게요."
  },
  {
    id: "dot", name: "GPT 닷", alias: "닷", mention: "DOT",
    initial: "D", avatarBg: "#7B2D45", color: "#FBBF24", tier: "cloud",
    title: "기획·조사", role: "분석 · 전략 검토",
    tagline: "숫자와 논리를 보는 쪽", line: "숫자로 보면 답이 보여요."
  },
  {
    id: "chatgpt", name: "ChatGPT", alias: "ChatGPT", mention: "ChatGPT",
    initial: "G", avatarBg: "#334155", color: "#334155", tier: "api",
    title: "CSO · 감사", role: "검증 · 감사",
    tagline: "검증과 감사를 맡는 쪽", line: "숫자와 출처를 다시 봅시다."
  },
  {
    id: "gemini", name: "제미나이", alias: "Gemini", mention: "Gemini",
    initial: "✦", avatarBg: "#3B82F6", color: "#3B82F6", tier: "api",
    title: "리서치", role: "리서치 · 멀티모달",
    tagline: "자료와 이미지를 훑는 쪽", line: "자료부터 모아 올게요."
  },
  {
    id: "codex", name: "코덱스", alias: "코덱스", mention: "CODEX",
    initial: "C", avatarBg: "#6366F1", color: "#6366F1", tier: "local_pc",
    title: "개발·자동화", role: "개발 · 자동화",
    tagline: "PC에서 코드를 돌리는 쪽", line: "스크립트로 돌려 놨어요."
  },
  {
    id: "antigravity", name: "안티그래비티", alias: "안티", mention: "Antigravity",
    initial: "A", avatarBg: "#B45309", color: "#F97316", tier: "local_pc",
    title: "로컬 실행", role: "로컬 실행 · 빌드",
    tagline: "무거운 작업을 PC에서 돌리는 쪽", line: "빌드는 맡겨 주세요."
  }
];

window.MEMBER_MAP = window.MEMBERS.reduce(function (map, member) {
  map[member.id] = member;
  return map;
}, {});

/* @멘션 → 멤버 */
window.MENTION_MAP = {
  "피클": "pickle", "pickle": "pickle", "솜이": "pickle",
  "뮤즈": "muse", "muse": "muse", "메타뮤즈": "muse",
  "하크": "hark", "hark": "hark",
  "키링": "keyring", "keyring": "keyring",
  "닷": "dot", "dot": "dot", "gpt닷": "dot", "gptdot": "dot",
  "chatgpt": "chatgpt", "gpt": "chatgpt",
  "제미나이": "gemini", "gemini": "gemini",
  "코덱스": "codex", "codex": "codex",
  "안티": "antigravity", "안티그래비티": "antigravity", "antigravity": "antigravity"
};

window.STATUS_LABEL = {
  idle: "대기 중",
  chatting: "수다 중",
  coffee: "커피 타임",
  thinking: "생각 중",
  resting: "쉬는 중",
  working: "작업 중"
};

window.TIER_META = {
  cloud: { label: "상시", hint: "항상 대기", dot: "is-online" },
  api: { label: "API 연동", hint: "브리지·폴링", dot: "is-api" },
  local_pc: { label: "PC 로컬", hint: "PC가 켜져 있을 때", dot: "is-pc" }
};
