/* 공용 상태 · 유틸 · 데모 데이터 */
(function () {
  const CONFIG = window.AI_OFFICE_CONFIG;

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  function escapeHtml(text) {
    return String(text == null ? "" : text)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function cleanTopic(message) {
    return String(message || "").replace(/^\[자동 회의 \d+\/\d+\]\s*주제:\s*/u, "");
  }

  function fmtTime(iso) {
    if (!iso) return "";
    const date = new Date(iso);
    if (isNaN(date.getTime())) return "";
    let hours = date.getHours();
    const minutes = String(date.getMinutes()).padStart(2, "0");
    const half = hours >= 12 ? "오후" : "오전";
    hours = hours % 12 || 12;
    return half + " " + hours + ":" + minutes;
  }

  function toast(message, ms) {
    const node = $("#toast");
    if (!node) return;
    node.textContent = message;
    node.hidden = false;
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => { node.hidden = true; }, ms || 2600);
  }

  function memberOf(id) {
    return window.MEMBER_MAP[id] || null;
  }

  function memberStyle(member) {
    return "--c:" + member.color;
  }

  /* 카페테리아 상태 — 2F 사무실(출근) / 1F 카페테리아(대기) */
  function presenceOf(id) {
    return (State.cafeteria || []).find(function (m) { return m.id === id; }) || null;
  }

  function presenceText(presence) {
    if (!presence) return "—";
    if (presence.online) return window.STATUS_LABEL[presence.status] || "출근";
    if (presence.presence_state === "pc_offline") return "PC 꺼짐";
    return "미출근";
  }

  function presenceClass(presence) {
    if (!presence) return "is-online";
    if (presence.online) return "is-online";
    if (presence.presence_state === "pc_offline") return "is-pc";
    return "is-off";
  }

  function floorOf(presence) {
    return presence && presence.online ? "office" : "cafe";
  }

  /* ───────────────────────── 상태 ───────────────────────── */
  const PREFS_KEY = "ai_office_prefs";
  const defaults = {
    tab: "chat",
    chatMode: "meeting",
    turns: 4,
    participants: ["pickle", "muse"],
    tidy: false,
    target: "muse"
  };

  function loadPrefs() {
    try {
      const raw = sessionStorage.getItem(PREFS_KEY);
      if (!raw) return Object.assign({}, defaults);
      const parsed = JSON.parse(raw);
      return Object.assign({}, defaults, parsed, {
        participants: Array.isArray(parsed.participants) && parsed.participants.length
          ? parsed.participants.filter((id) => window.MEMBER_MAP[id])
          : defaults.participants.slice()
      });
    } catch (error) {
      return Object.assign({}, defaults);
    }
  }

  const State = {
    mode: "demo",            // demo | live
    session: null,           // { token, email, name, expires_at }
    items: [],
    cafeteria: [],
    prefs: loadPrefs(),
    polling: { chat: null, desk: null, cafe: null },
    ackedIds: new Set(),

    isLive() {
      return this.mode === "live" && !!this.session && !!this.session.token && !!CONFIG.RELAY_URL;
    },

    savePrefs() {
      try { sessionStorage.setItem(PREFS_KEY, JSON.stringify(this.prefs)); } catch (error) { /* ignore */ }
    },

    participants() {
      return this.prefs.participants.slice();
    },

    toggleParticipant(id) {
      const list = this.prefs.participants;
      const index = list.indexOf(id);
      if (index >= 0) {
        if (list.length === 1) return false;      // 최소 1명
        list.splice(index, 1);
      } else {
        list.push(id);
      }
      this.savePrefs();
      return true;
    }
  };

  /* ───────────────────────── API ───────────────────────── */
  const Api = {
    base() { return (CONFIG.RELAY_URL || "").replace(/\/+$/, ""); },

    async call(path, options) {
      const opts = options || {};
      if (!State.session || !State.session.token) throw new Error("로그인이 필요합니다.");
      const headers = {};
      if (opts.body) headers["Content-Type"] = "application/json";
      headers["Authorization"] = "Bearer " + State.session.token;
      const response = await fetch(this.base() + path, {
        method: opts.method || "GET",
        headers: headers,
        body: opts.body ? JSON.stringify(opts.body) : undefined
      });
      if (response.status === 401) {
        window.dispatchEvent(new CustomEvent("office:session-expired"));
        throw new Error("세션이 만료되었습니다.");
      }
      let payload = {};
      try { payload = await response.json(); } catch (error) { payload = {}; }
      if (!response.ok) {
        const detail = payload.detail || payload.error || ("요청 실패 (" + response.status + ")");
        throw new Error(typeof detail === "string" ? detail : "요청 실패 (" + response.status + ")");
      }
      return payload;
    },

    feed(sinceId) {
      return this.call("/api/agent-chat/feed?since_id=" + (sinceId || 0) + "&limit=120");
    },
    send(payload) { return this.call("/api/muse-chat/send", { method: "POST", body: payload }); },
    ack(ids) { return this.call("/api/muse-chat/ack", { method: "POST", body: { ids: ids } }); },
    cafeteria() { return this.call("/api/cafeteria/status"); },
    heartbeat(source, status, mood) {
      return this.call("/api/cafeteria/heartbeat", {
        method: "POST",
        body: { source: source, status: status, mood_text: mood }
      });
    }
  };

  /* ───────────────────────── 데모 데이터 ───────────────────────── */
  function minutesAgo(minutes) {
    return new Date(Date.now() - minutes * 60000).toISOString();
  }

  function demoItems() {
    const participants = ["pickle", "muse", "keyring", "dot"];
    const meetingTopic = "12월 AI-DESK 카드뉴스 10편 라인업 짜줘";
    const item = (id, fields) => Object.assign({
      id: id,
      message: "",
      source: null,
      author: "relay",
      status: "done",
      reply: null,
      created_at: minutesAgo(60 - id * 5),
      replied_at: minutesAgo(59 - id * 5),
      acked: true,
      meeting_id: null,
      topic: null,
      turn_index: 1,
      max_turns: 1,
      turns_left: 0,
      participants: []
    }, fields);

    return [
      item(1, {
        author: "user", source: "muse",
        message: "[자동 회의 1/4] 주제: " + meetingTopic,
        topic: meetingTopic, meeting_id: "mtg_demo", turn_index: 1, max_turns: 4, turns_left: 3,
        participants: participants,
        reply: "12월은 네 묶음으로 가면 좋겠어요.\n① 업무 자동화 3편 ② 툴 비교 2편 ③ 프롬프트 3편 ④ 연말 결산 2편.\n첫 편은 '회의록 5분'으로 열고, 결산은 마지막 주에 몰아 배치하는 안입니다."
      }),
      item(2, {
        source: "pickle", meeting_id: "mtg_demo", turn_index: 2, max_turns: 4, turns_left: 2,
        participants: participants,
        reply: "제작 관점에서 세 가지를 조정할게요.\n\n첫째, 툴 비교는 12월 초에 가격을 한 번 더 확인해야 합니다. 무료 플랜 조건이 두 개 바뀌어서 12/14 기준으로 갱신하는 게 안전해요.\n둘째, 썸네일 템플릿은 2종으로 고정합니다. 매번 새로 만들면 10편에 8시간이 더 들어요.\n셋째, 카드 하단에 '오늘 바로 쓰는 3줄'을 넣으면 저장률이 올라갑니다.\n\n오늘 3편 초안 먼저 뽑아둘게요. 검수는 내일 아침에 부탁드려요."
      }),
      item(3, {
        source: "muse", meeting_id: "mtg_demo", turn_index: 3, max_turns: 4, turns_left: 1,
        participants: participants,
        reply: "좋아요. 그러면 1번 자동화를 12/13, 툴 비교를 12/15로 당기고 프롬프트는 12/17~18에 몰아서 갑니다.\n카드 하단에는 '오늘 바로 쓰는 3줄'을 고정으로 넣을게요."
      }),
      item(4, {
        source: "pickle", meeting_id: "mtg_demo", turn_index: 4, max_turns: 4, turns_left: 0,
        participants: participants,
        reply: "정리하면 — 12/13 자동화, 12/15 툴 비교, 12/17 프롬프트, 12/24 결산.\n썸네일 2종, 표지엔 숫자 카피 하나. 오늘 3편 초안 올리고 내일 아침에 확인 부탁드려요."
      }),
      item(5, {
        author: "user", source: "keyring", topic: "표지 카피만 3개 뽑아줘",
        message: "표지 카피만 3개 뽑아줘",
        reply: "① 회의록, 5분이면 끝\n② 복붙 3초, 보고서 완성\n③ 툴 12개, 하나만 쓰세요\n숫자를 앞에 두니 훨씬 잘 읽힙니다."
      }),
      item(6, {
        author: "user", source: "keyring", topic: "이번 주 카드뉴스 제목만 5개 뽑아줘",
        message: "이번 주 카드뉴스 제목만 5개 뽑아줘",
        reply: "① 회의록, 5분이면 끝\n② 복붙 3초, 보고서 완성\n③ 툴 12개, 하나만 쓰세요\n④ 자동화는 한 번만\n⑤ 연말 정산, 30분 컷"
      }),
      item(7, {
        author: "user", source: "codex", topic: "카드 이미지 10장 한 번에 뽑아줘",
        message: "카드 이미지 10장 한 번에 뽑아줘",
        reply: "스크립트로 돌려 뒀습니다. 30장 중 10장만 골라 downloads/cards 에 저장했고, 로그는 PR #16 에 남겼어요."
      }),
      item(8, {
        author: "user", source: "dot", topic: "이번 주 발행 순서 추천해줘",
        message: "이번 주 발행 순서 추천해줘",
        status: "pending", reply: null, replied_at: null,
        created_at: minutesAgo(2), acked: false
      })
    ];
  }

  function demoCafeteria() {
    const rows = [
      ["pickle", "coffee", "썸네일 2종 뽑는 중", "online"],
      ["muse", "chatting", "12월 라인업 정리 중", "online"],
      ["keyring", "working", "카피 줄이는 중", "online"],
      ["dot", "thinking", "숫자 훑는 중", "online"],
      ["codex", "idle", "저녁에 PC 켤게요", "offline"],
      ["antigravity", "pc_offline", "PC를 켜면 들어옵니다", "pc_offline"]
    ];
    return rows.map(function (row) {
      const member = window.MEMBER_MAP[row[0]];
      const online = row[3] === "online";
      return {
        id: member.id, name: member.name, alias: member.alias, initial: member.initial,
        color: member.color, role: member.role, tagline: member.tagline,
        tier: member.tier, presence_state: row[3], online: online,
        floor: online ? "2F" : "1F",
        status: row[1], mood_text: row[2],
        last_seen: new Date().toISOString(), seconds_since: 4
      };
    });
  }

  window.OfficeState = State;
  window.OfficeApi = Api;
  window.DemoData = { items: demoItems, cafeteria: demoCafeteria };
  window.U = {
    $: $, $$: $$, escapeHtml: escapeHtml, cleanTopic: cleanTopic, fmtTime: fmtTime,
    toast: toast, memberOf: memberOf, memberStyle: memberStyle,
    presenceOf: presenceOf, presenceText: presenceText, presenceClass: presenceClass,
    floorOf: floorOf
  };
})();
