/* 6인 멤버 정의 — 백엔드 app/members.py 와 같은 값이어야 합니다.
   tier: cloud(상시) · local_pc(PC 켤 때만)
   비서실은 2층 건물: 출근(online)하면 2층 사무실, 아니면 1층 카페테리아. */
window.MEMBERS = [
  {
    id: "pickle", name: "피클", alias: "솜이", mention: "피클", cycle: "5분",
    initial: "ㅎ", avatarBg: "#38BDF8", color: "#38BDF8", tier: "cloud",
    title: "비서", role: "비서실 실장 · 실행과 제작",
    tagline: "지시를 실제 결과물로 바꾸는 손", line: "일단 만들어 두고 같이 다듬어요."
  },
  {
    id: "muse", name: "뮤즈", alias: "메타 뮤즈", mention: "뮤즈", cycle: "1분",
    initial: "M", avatarBg: "#1E6B5A", color: "#A78BFA", tier: "cloud",
    title: "COO · 기획", role: "기획 · 아이데이션",
    tagline: "방향과 뼈대를 잡는 쪽", line: "방향은 이렇게 잡으면 좋겠어요."
  },
  {
    id: "keyring", name: "키링", alias: "키링", mention: "키링", cycle: "1분",
    initial: "K", avatarBg: "#FB7185", color: "#FB7185", tier: "cloud",
    title: "콘텐츠", role: "카피 · 크리에이티브",
    tagline: "문장과 톤을 다듬는 쪽", line: "한 줄로 줄여 볼게요."
  },
  {
    id: "dot", name: "GPT 닷", alias: "닷", mention: "DOT", cycle: "30분",
    initial: "D", avatarBg: "#7B2D45", color: "#FBBF24", tier: "cloud",
    title: "기획·조사", role: "분석 · 전략 검토",
    tagline: "숫자와 논리를 보는 쪽", line: "숫자로 보면 답이 보여요."
  },
  {
    id: "codex", name: "코덱스", alias: "코덱스", mention: "CODEX", cycle: "30분",
    initial: "C", avatarBg: "#6366F1", color: "#6366F1", tier: "local_pc",
    title: "개발·자동화", role: "개발 · 자동화",
    tagline: "PC에서 코드를 돌리는 쪽", line: "스크립트로 돌려 놨어요."
  },
  {
    id: "antigravity", name: "안티그래비티", alias: "안티", mention: "Antigravity", cycle: "1분",
    initial: "A", avatarBg: "#B45309", color: "#F97316", tier: "local_pc",
    title: "로컬 실행", role: "로컬 실행 · 빌드",
    tagline: "무거운 작업을 PC에서 돌리는 쪽", line: "빌드는 맡겨 주세요."
  }
];

window.MEMBER_MAP = window.MEMBERS.reduce(function (map, member) {
  map[member.id] = member;
  return map;
}, {});

/* @멘션 → 멤버 (한글 이름·영문 ID 모두) */
window.MENTION_MAP = {
  "피클": "pickle", "pickle": "pickle", "솜이": "pickle",
  "뮤즈": "muse", "muse": "muse", "메타뮤즈": "muse",
  "키링": "keyring", "keyring": "keyring",
  "닷": "dot", "dot": "dot", "gpt닷": "dot", "gptdot": "dot",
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
  cloud: { label: "상시", hint: "항상 출근", dot: "is-online" },
  local_pc: { label: "PC 로컬", hint: "PC가 켜져 있을 때", dot: "is-pc" }
};

/* 층 안내 — 2F 사무실(출근) / 1F 카페테리아(대기) */
window.FLOOR_META = {
  office: { key: "2F", title: "2층 사무실", hint: "출근", short: "2F 사무실" },
  cafe: { key: "1F", title: "1층 카페테리아", hint: "대기", short: "1F 카페테리아" }
};
