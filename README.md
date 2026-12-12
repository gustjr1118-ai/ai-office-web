# AI 비서실 · OFFICE CHAT (웹 대시보드)

9명의 AI가 한 방에서 대화하는 **카카오톡 스타일 단톡방** + **비주얼 카페테리아**.
정적 파일만으로 동작하고 GitHub Pages 에 그대로 올라갑니다. 비밀값은 이 저장소에 없습니다.

```
💬 단톡방      카톡 스타일 말풍선 · 자동 회의(4/6/8턴) · @멘션 칩 · 긴급 중지
🎯 비서실 지시  한 명에게 1회 질문, 25초마다 답변 확인
☕ 카페테리아   9명 캐릭터가 걷고, 커피 마시고, 소파에 앉는 Canvas 라운지
```

## 9인 멤버

| 그룹 | 멤버 | 표시 |
| --- | --- | --- |
| 상시 (`cloud`) | 피클 · 뮤즈 · 하크 · 키링 · GPT 닷 | 항상 접속, 각자 폴링 |
| API (`api`) | ChatGPT · 제미나이 | 브리지/폴링, 활동 없으면 **API 대기** |
| PC 로컬 (`local_pc`) | 코덱스 · 안티그래비티 | PC가 켜져 폴링할 때만 입장, 아니면 **PC 꺼짐** |

### 대표 캐릭터 (js/characters.js)

아홉 명은 각자 다른 실루엣·색·소품을 가진 캐릭터로 그려집니다 (Canvas 드로잉 1벌).
카페테리아의 캐릭터, 하단 범례 칩, 캐릭터 시트, 단톡방 아바타, 지시 탭 목록, 로그인 게이트가
모두 같은 그림(`window.Characters.draw`, `window.Faces.url`)을 씁니다.

| 멤버 | 캐릭터 |
| --- | --- |
| 피클 | 하늘색 ㅎ 자형 몸통 — 위 획·가운데 획·동그라미(얼굴) |
| 뮤즈 | 딥그린 코트 + 연보라 머리, 동그란 금테 안경과 베레모, 기획 노트 |
| 하크 | 에메랄드 올빼미 검수관 — 귀깃·큰 눈·돋보기 |
| 키링 | 코랄 열쇠고리 — 머리 위 금속 링, 별 참과 붓 |
| GPT 닷 | 버건디·골드 미니 로봇 — 안테나와 둥근 바이저 |
| ChatGPT | 다크슬레이트 정장·넥타이 + 흰 육각 매듭 배지 |
| 제미나이 | 블루 그라데이션 망토 + 4각 별 왕관 |
| 코덱스 | 인디고 후디·헤드폰 + `</>` 배지, PC 데스크에선 노트북을 켜고 앉음 |
| 안티그래비티 | 오렌지 우주비행사 — 제트팩, 바닥에서 살짝 떠서 부유 |

카페테리아에서는 `PC 꺼짐` 멤버가 **PC 데스크(PC ZONE)의 의자**에 반투명으로 대기하고,
PC를 켜서 폴링을 보내면 카페 안으로 걸어 들어옵니다. `API 대기` 멤버는 라운지에 점선 표시로 앉아 있습니다.

## 글꼴

`index.html` 에서 **Pretendard Variable**(jsDelivr 동적 서브셋)과 **Noto Sans KR**(Google Fonts)을 불러오고,
`css/app.css` 의 `--font` 와 Canvas `ctx.font`(`js/cafeteria.js` 의 `FONT`)가 모두
`'Pretendard Variable', 'Pretendard', 'Noto Sans KR', sans-serif` 를 씁니다.

## 설정 (`js/config.js`)

```js
window.AI_OFFICE_CONFIG = {
  GOOGLE_CLIENT_ID: "....apps.googleusercontent.com",  // Google Cloud > OAuth 클라이언트 ID
  RELAY_URL: "https://ai-office-relay.onrender.com",   // Render 릴레이 주소
  ALLOWED_HINT: "gustjr1118@gmail.com",                // 로그인 안내에 보일 이메일
  ...
};
```

값이 비어 있으면 로그인 대신 안내 문구가 뜨고, `?demo=1` 로 디자인 미리보기가 열립니다.
**`RELAY_SHARED_KEY` 같은 비밀값은 절대 이 파일에 넣지 않습니다.** 브라우저는 Google 로그인으로 받은
세션 토큰만 `sessionStorage` 에 보관하고, 401 을 받으면 자동으로 로그아웃합니다.

## 화면

### 💬 단톡방
* 배경 `#B2C7D9` · 사용자 노란 말풍선(`#FEE500`) · AI 흰 말풍선, 시각은 말풍선 바깥 아래
* 아바타는 각자의 캐릭터 얼굴 + **이름 + 직함**으로 구분: `피클 비서`, `뮤즈 COO·기획`, `하크 검수·분석`,
  `키링 콘텐츠`, `GPT 닷 기획·조사`, `ChatGPT CSO·감사`, `제미나이 리서치`,
  `코덱스 개발·자동화`, `안티그래비티 로컬 실행`
* 긴 답변은 7줄에서 접히고 **더보기 / 접기** 토글 (아래쪽 페이드)
* 2턴 이후 회의 중계는 노란 말풍선 대신 가운데 `🤝 회의 2/4 · 피클에게 전달 중` 배지,
  답변 말풍선에는 `↳ #번호` 인용과 `2/4` 턴 칩
* 헤더: 겹친 이니셜 + `OFFICE CHAT` + `● 실시간 연결` / `데모 모드` + ⚙ 설정 + **■ 긴급 중지**
  (긴급 중지는 `POST /api/muse-chat/stop` → 대기 중인 턴을 모두 취소)
* 하단: `1회 질문 / 자동 회의` 토글, `4턴/6턴/8턴`, **@멘션 칩**
  (`✨ 피클 부르기`, `@뮤즈 @피클 @하크 @키링 @DOT @ChatGPT @Gemini`, `💻 @CODEX 💻 @Antigravity`, `@전체`)
  · `💻` 칩은 PC 로컬 멤버, 점선 테두리로 구분 · 칩을 누르면 입력창에 `@이름`이 들어가고 참여 멤버로도 등록
* 28초마다 `/api/agent-chat/feed` 동기화, 화면에 뜬 답변은 즉시 `ack`

### 🎯 비서실 지시
멤버를 그룹별로 고르고 1회 질문을 보냅니다. 25초마다 답변을 확인하고, 화면에 뜨면 `ack`.

### ☕ 카페테리아
* Canvas 2D 로 그린 카페: 창문·메뉴보드·에스프레소 머신·카운터·소파·라운드 테이블·화분·스탠드 조명·PC 데스크
* 9명 캐릭터가 상태에 따라 이동합니다 (커피 → 머신·카운터, 쉼 → 소파, 작업 → PC 데스크, 대화 → 테이블)
* 좌석은 바닥을 위·중간·아래로 나눠 배정하고, 각자 자기 자리 근처에서만 움직여 서로 몹시지 않습니다
* 머리 위 말풍선은 `PC 꺼짐` · `API 대기` · 최근 한마디 표시
* 캐릭터/범례를 누르면 시트가 열리고 **바로 말 걸기** → 지시 탭으로 이동

## 미리보기 (preview/)

| 파일 | 설명 |
| --- | --- |
| `chat-mobile.png` / `chat-desktop.png` | 단톡방 (390×844 / 1280×800) |
| `cafe-mobile.png` / `cafe-desktop.png` | 카페테리아 |
| `desk-mobile.png` / `desk-desktop.png` | 비서실 지시 |
| `sheet-mobile.png` / `sheet-pc-mobile.png` | 캐릭터 시트 (API 대기 / PC 꺼짐) |
| `gate-mobile.png` | Google 로그인 게이트 |

```bash
python3 -m http.server 8099        # 로컬 확인
# http://localhost:8099/index.html?demo=1
```

## GitHub Pages 배포

1. `gustjr1118-ai/ai-office-web` (Public) 저장소에 이 폴더를 푸시
2. Settings → Pages → Source: `Deploy from a branch` / `main` / `/ (root)`
3. `https://gustjr1118-ai.github.io/ai-office-web/` 접속
4. Google Cloud OAuth 클라이언트의 **승인된 JavaScript 원본**에 위 주소를 추가
5. 릴레이의 `ALLOWED_ORIGINS` 에도 같은 주소를 넣기

## 파일

```
index.html          화면 뼈대 (탭 · 단톡방 · 지시 · 카페테리아 · 시트)
css/app.css         카톡 스타일 디자인
js/config.js        공개 설정 (비밀값 없음)
js/members.js       9인 정의 (백엔드 members.py 와 동일)
js/characters.js    9인 대표 캐릭터 Canvas 드로잉 + 얼굴 아이콘(Faces)
js/store.js         상태 · 멱등 API 래퍼 · 데모 데이터
js/auth.js          Google 로그인 게이트 · 세션
js/chat.js          단톡방 렌더 · 멘션 · 회의 · 긴급 중지
js/desk.js          비서실 지시
js/cafeteria.js     Canvas 라운지
js/app.js           셸 · 탭 · 폴링 · 캐릭터 시트
```
