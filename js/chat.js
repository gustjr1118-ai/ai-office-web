/* 💬 단톡방 — 카카오톡 스타일 렌더링 · 자동 회의 · 멘션 · 긴급 중지 */
(function () {
  const State = window.OfficeState;
  const Api = window.OfficeApi;
  const { $, escapeHtml, cleanTopic, fmtTime, toast, memberOf } = window.U;

  let demoTimers = [];
  let lastPendingSig = "";
  let firstRender = true;

  /* ─────────────────────────────── 유틸 ─────────────────────────────── */
  function dayLabel() {
    const date = new Date();
    const days = ["일", "월", "화", "수", "목", "금", "토"];
    return date.getFullYear() + "년 " + (date.getMonth() + 1) + "월 " + date.getDate() + "일 " + days[date.getDay()] + "요일";
  }

  function presenceOf(id) {
    return State.cafeteria.find(function (m) { return m.id === id; }) || null;
  }

  function presenceClass(id) {
    const presence = presenceOf(id);
    if (!presence) return "is-online";
    if (presence.presence_state === "pc_offline") return "is-pc";
    if (presence.presence_state === "api_standby") return "is-api";
    return presence.online ? "is-online" : "";
  }

  function avatarBg(member) {
    const bg = member.avatarBg || member.color;
    return bg.indexOf("gradient") >= 0 ? bg : bg;
  }

  function avatarHtml(member, extraClass) {
    return '<div class="av ' + (extraClass || "") + '" style="background:' + avatarBg(member) + '">' +
      escapeHtml(member.initial) +
      '<span class="presence ' + presenceClass(member.id) + '"></span></div>';
  }

  function bubbleHtml(text, opts) {
    const options = opts || {};
    const quote = options.quote ? '<div class="quote">' + options.quote + "</div>" : "";
    return '<div class="bubble">' + quote +
      '<div class="txt">' + escapeHtml(text) + "</div>" +
      '<div class="fade"></div>' +
      '<button class="more-btn" type="button">더보기</button>' +
      "</div>";
  }

  /* ─────────────────────────────── 렌더 ─────────────────────────────── */
  function renderChat() {
    const log = $("#chat-log");
    const items = State.items || [];
    let html = '<div class="day-divider"><span>' + dayLabel() + "</span></div>";

    if (!items.length) {
      html += '<div class="empty-chat"><div class="em">💬</div><b>아직 대화가 없습니다</b>' +
        "<p>아래에 지시를 적고 보내면<br />뮤즈가 먼저 말을 겁니다.</p></div>";
    }

    let lastAgent = null;
    let lastAt = 0;

    items.forEach(function (item) {
      const member = memberOf(item.source);
      if (!member) return;
      const isMeeting = !!item.meeting_id;
      const maxTurns = item.max_turns || 1;
      const turn = item.turn_index || 1;
      const created = item.created_at ? new Date(item.created_at).getTime() : 0;

      /* ① 사용자가 보낸 말풍선 */
      if (item.author === "user") {
        const head = isMeeting
          ? '<div class="quote">🤝 자동 회의 ' + turn + "/" + maxTurns + " · " + escapeHtml(item.participants.map(function (id) {
              const p = memberOf(id);
              return p ? p.name : id;
            }).join(" · ")) + "</div>"
          : "";
        const text = isMeeting ? cleanTopic(item.message) : item.message;
        html += '<div class="msg me">' +
          '<div class="msg-body"><div class="msg-name"></div>' +
          '<div class="bubble">' + head + '<div class="txt">' + escapeHtml(text) + "</div></div>" +
          "</div>" +
          '<div class="msg-time">' + fmtTime(item.created_at) + "</div>" +
          "</div>";
        lastAgent = null;
        lastAt = created;
      } else if (isMeeting && turn > 1) {
        /* ② 회의 중계 — 노란 말풍선 대신 가운데 한 줄 */
        html += '<div class="relay-pill"><span>🤝 회의 ' + turn + "/" + maxTurns +
          " · " + escapeHtml(member.name) + "에게 전달 중</span></div>";
      }

      if (item.status === "canceled") {
        html += '<div class="relay-pill"><span>■ 중단됨 · ' + escapeHtml(item.canceled_reason || "긴급 중지") + "</span></div>";
        lastAgent = null;
        return;
      }

      /* ③ 답변 말풍선 */
      if (item.reply) {
        const cont = lastAgent === item.source && created - lastAt < 180000 && item.author !== "user";
        const chip = isMeeting
          ? ' <span class="turn-chip' + (turn >= maxTurns ? " final" : "") + '">' + (turn >= maxTurns ? "마지막 " : "") + turn + "/" + maxTurns + "</span>"
          : "";
        const quote = (isMeeting && turn > 1) ? "↳ #" + (item.id - 1) : "";
        html += '<div class="msg' + (cont ? " cont" : "") + '">' +
          (cont ? '<div class="av" style="visibility:hidden"></div>' : avatarHtml(member)) +
          '<div class="msg-body">' +
          '<div class="msg-name"><b>' + escapeHtml(member.name) + "</b><small>" + escapeHtml(member.title || member.short) + "</small>" + chip + "</div>" +
          bubbleHtml(item.reply, { quote: quote }) +
          "</div>" +
          '<div class="msg-time">' + fmtTime(item.replied_at) + "</div>" +
          "</div>";
        lastAgent = item.source;
        lastAt = item.replied_at ? new Date(item.replied_at).getTime() : created;
      } else if (item.status === "pending") {
        /* ④ 답변 작성 중 */
        const offline = presenceOf(item.source) && presenceOf(item.source).presence_state !== "online";
        if (!offline) {
          html += '<div class="typing-row">' + avatarHtml(member) +
            '<div><div class="typing-bubble"><i></i><i></i><i></i></div>' +
            '<div class="typing-text">' + escapeHtml(member.name) + " 답변 작성 중</div></div></div>";
        } else {
          html += '<div class="relay-pill"><span>⏳ ' + escapeHtml(member.name) + " · " +
            (presenceOf(item.source).presence_state === "pc_offline" ? "PC가 꺼져 있어 대기 중" : "API 대기 중") + "</span></div>";
        }
        lastAgent = null;
      }
    });

    const nearBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 160;
    log.innerHTML = html;
    applyClamp(log);
    if (firstRender) {
      log.scrollTop = 0;
      firstRender = false;
    } else if (nearBottom) {
      log.scrollTop = log.scrollHeight;
    }
    ackVisible();
  }

  function applyClamp(root) {
    root.querySelectorAll(".bubble").forEach(function (bubble) {
      if (bubble.classList.contains("is-open")) return;
      const text = bubble.querySelector(".txt");
      if (!text) return;
      const lines = (text.textContent || "").split("\n").length;
      if (text.scrollHeight > 196 || lines > 7) {
        bubble.classList.add("is-clamped");
        const button = bubble.querySelector(".more-btn");
        if (button) button.textContent = "더보기";
      }
    });
  }

  async function ackVisible() {
    if (!State.isLive()) return;
    const ids = (State.items || [])
      .filter(function (item) { return item.status === "done" && !item.acked && !State.ackedIds.has(item.id); })
      .map(function (item) { return item.id; });
    if (!ids.length) return;
    ids.forEach(function (id) { State.ackedIds.add(id); });
    try { await Api.ack(ids); } catch (error) { /* 확인 실패는 다음 폴링에서 재시도 */ }
  }

  /* ─────────────────────────────── 멘션 바 ─────────────────────────────── */
  function renderMentionBar() {
    const bar = $("#mention-bar");
    const participants = State.participants();
    const cloud = window.MEMBERS.filter(function (m) { return m.tier === "cloud"; })
      .slice()
      .sort(function (a, b) {
        const order = { muse: 0, pickle: 1 };
        return (order[a.id] === undefined ? 9 : order[a.id]) - (order[b.id] === undefined ? 9 : order[b.id]);
      });
    const api = window.MEMBERS.filter(function (m) { return m.tier === "api"; });
    const local = window.MEMBERS.filter(function (m) { return m.tier === "local_pc"; });

    const chip = function (member) {
      const on = participants.indexOf(member.id) >= 0;
      const local_class = member.tier === "local_pc" ? " local" : "";
      const label = member.id === "dot" ? "@DOT" : member.id === "gemini" ? "@Gemini" : member.id === "chatgpt" ? "@ChatGPT" :
        member.id === "codex" ? "@CODEX" : member.id === "antigravity" ? "@Antigravity" : "@" + member.name;
      const icon = member.tier === "local_pc" ? '<span class="emoji">💻</span>' : "";
      return '<button type="button" class="mention' + local_class + (on ? " is-on" : "") + '" data-mention="' + member.id + '">' +
        icon + '<span>' + escapeHtml(label) + "</span></button>";
    };

    let html = '<button type="button" class="mention main" data-action="call-pickle">✨ 피클 부르기</button>';
    cloud.forEach(function (m) { html += chip(m); });
    api.forEach(function (m) { html += chip(m); });
    local.forEach(function (m) { html += chip(m); });
    html += '<button type="button" class="mention all" data-action="select-all">@전체</button>';
    bar.innerHTML = html;
  }

  function updateMentionStates() {
    const participants = State.participants();
    document.querySelectorAll("#mention-bar .mention[data-mention]").forEach(function (node) {
      node.classList.toggle("is-on", participants.indexOf(node.dataset.mention) >= 0);
    });
  }

  function insertMention(member) {
    const input = $("#chat-input");
    const token = "@" + (member.mention || member.name) + " ";
    input.value = input.value && !/\s$/.test(input.value) ? input.value + " " + token : input.value + token;
    autoGrow();
    input.focus();
    if (State.prefs.participants.indexOf(member.id) < 0) {
      State.prefs.participants.push(member.id);
      State.savePrefs();
      updateMentionStates();
    }
    renderParticipantHint();
  }

  function parseMentions(text) {
    const found = [];
    const regex = /@([A-Za-z가-힣]+)/g;
    let match;
    while ((match = regex.exec(text)) !== null) {
      const key = match[1].toLowerCase();
      const id = window.MENTION_MAP[key];
      if (id && found.indexOf(id) < 0) found.push(id);
    }
    return found;
  }

  /* ─────────────────────────────── 전송 ─────────────────────────────── */
  function currentPayload(text) {
    const mentions = parseMentions(text);
    if (State.prefs.chatMode === "meeting") {
      let participants = State.participants().slice();
      mentions.forEach(function (id) { if (participants.indexOf(id) < 0) participants.push(id); });
      if (!participants.length) participants = ["muse", "pickle"];
      return { message: text, meeting_turns: State.prefs.turns, participants: participants };
    }
    const target = mentions[0] || (State.prefs.participants[0] || "muse");
    return { message: text, target: target, participants: [target] };
  }

  async function send() {
    const input = $("#chat-input");
    const text = input.value.trim();
    if (!text) return;
    const payload = currentPayload(text);
    const button = $("#chat-send");
    button.disabled = true;

    if (!State.isLive()) {
      input.value = "";
      autoGrow();
      demoExchange(payload);
      button.disabled = false;
      return;
    }

    try {
      await Api.send(payload);
      input.value = "";
      autoGrow();
      await refresh();
      toast(payload.meeting_turns > 1 ? "자동 회의를 시작했습니다" : "지시를 보냈습니다");
    } catch (error) {
      toast(error.message || "전송에 실패했습니다");
    } finally {
      button.disabled = false;
    }
  }

  /* ─────────────────────────────── 데모 시뮬레이션 ─────────────────────────────── */
  const DEMO_LINES = {
    muse: [
      "좋아요. 세 갈래로 나눠 볼게요 — ① 콘텐츠 3편 ② 자동화 1편 ③ 정리 1편.\n첫 편은 지난주에 반응 좋았던 '회의록'으로 여는 걸 추천합니다.",
      "구성을 이렇게 잡으면 10편이 한 달에 무리 없이 들어갑니다.\n제작 순서는 자동화 → 비교 → 정리로 가고, 마지막 주는 결산에 씁니다."
    ],
    pickle: [
      "실행 계획으로 바꾸면 이렇습니다.\n오늘 초안 2편, 내일 검수, 모레 예약 발행. 템플릿은 지난번 화이트 노트 그대로 쓰면 제작이 30분 줄어요.",
      "정리해서 올렸습니다 — 12/13 ①, 12/15 ②, 12/17 ③, 12/24 결산.\n초안 2편은 오늘 밤에 올려 둘게요."
    ],
    keyring: [
      "카피는 이렇게 가요 — '회의록, 5분이면 끝'.\n숫자를 앞에 두고 두 번째 줄은 결론부터. 표지에는 한 줄만 남깁니다."
    ],
    hark: [
      "근거 확인했습니다. 무료 플랜 조건이 바뀐 툴이 2개라 비교표는 12/14 기준으로 갱신할게요.\n본문에 '확인일'을 꼭 적어 두겠습니다."
    ],
    dot: [
      "지난 30일 저장률로 보면 '자동화'가 '툴 비교'보다 1.8배 잘 읽혔습니다.\n자동화를 앞에 두는 배치를 추천합니다."
    ],
    chatgpt: [
      "감사 관점에서 한 가지 — 가격·조건이 들어가는 카드에는 확인일과 출처를 반드시 넣읍시다.\n틀린 숫자 하나가 계정 신뢰를 깎습니다."
    ],
    gemini: [
      "이미지·영상 자료 3건을 찾았습니다. 라이선스가 명확한 것만 골라 링크와 함께 정리해 둘게요."
    ],
    codex: [
      "카드 이미지 10장을 한 번에 뽑는 스크립트를 돌려 뒀어요.\n결과물은 downloads/cards 폴더에 있고, 30분 걸렸습니다."
    ],
    antigravity: [
      "로컬 작업 큐에 넣어 두고 돌려놨어요. 결과는 아침에 확인하시면 됩니다."
    ]
  };

  function demoAnswer(memberId, turn) {
    const lines = DEMO_LINES[memberId] || ["확인했습니다."];
    return lines[turn % lines.length];
  }

  function nextLocalId() {
    return (State.items || []).reduce(function (max, item) { return Math.max(max, item.id || 0); }, 0) + 1;
  }

  function isOffline(memberId) {
    const presence = presenceOf(memberId);
    return presence && presence.presence_state === "pc_offline";
  }

  function demoExchange(payload) {
    demoTimers.forEach(clearTimeout);
    demoTimers = [];
    const topic = payload.message;
    const base = nextLocalId();

    if (payload.meeting_turns > 1) {
      const participants = payload.participants;
      const maxTurns = payload.meeting_turns;
      let currentId = base;
      const first = {
        id: currentId, author: "user", source: participants[0],
        message: "[자동 회의 1/" + maxTurns + "] 주제: " + topic, topic: topic,
        status: "pending", reply: null, created_at: new Date().toISOString(), replied_at: null,
        acked: false, meeting_id: "mtg_demo_" + Date.now(), turn_index: 1, max_turns: maxTurns,
        turns_left: maxTurns - 1, participants: participants
      };
      State.items.push(first);
      renderChat();
      scheduleTurn(first, payload, 1);
      return;
    }

    const target = payload.target;
    const single = {
      id: base, author: "user", source: target, message: topic, topic: topic,
      status: "pending", reply: null, created_at: new Date().toISOString(), replied_at: null,
      acked: false, meeting_id: null, turn_index: 1, max_turns: 1, turns_left: 0, participants: [target]
    };
    State.items.push(single);
    renderChat();

    if (isOffline(target)) {
      demoTimers.push(setTimeout(function () {
        toast("데모: " + memberOf(target).name + "는 PC가 꺼져 있어 대기 상태입니다");
        renderChat();
      }, 600));
      return;
    }
    demoTimers.push(setTimeout(function () {
      single.status = "done";
      single.reply = demoAnswer(target, 0);
      single.replied_at = new Date().toISOString();
      renderChat();
    }, 1400));
  }

  function scheduleTurn(item, payload, turn) {
    if (isOffline(item.source)) {
      demoTimers.push(setTimeout(function () {
        toast("데모: " + memberOf(item.source).name + "는 PC가 꺼져 있어 다음 턴에서 멈춥니다");
        renderChat();
      }, 700));
      return;
    }
    demoTimers.push(setTimeout(function () {
      item.status = "done";
      item.reply = demoAnswer(item.source, turn - 1);
      item.replied_at = new Date().toISOString();
      renderChat();

      const maxTurns = payload.meeting_turns;
      if (turn >= maxTurns) return;
      const nextTurn = turn + 1;
      const nextSource = payload.participants[(nextTurn - 1) % payload.participants.length];
      const next = {
        id: nextIdLocal(),
        author: "relay", source: nextSource,
        message: "[자동 회의 " + nextTurn + "/" + maxTurns + "] 주제: " + payload.message,
        topic: payload.message, status: "pending", reply: null,
        created_at: new Date().toISOString(), replied_at: null, acked: false,
        meeting_id: item.meeting_id, turn_index: nextTurn, max_turns: maxTurns,
        turns_left: maxTurns - nextTurn, participants: payload.participants
      };
      State.items.push(next);
      renderChat();
      scheduleTurn(next, payload, nextTurn);
    }, 1500));
  }

  function nextIdLocal() { return nextLocalId(); }

  /* ─────────────────────────────── 긴급 중지 ─────────────────────────────── */
  async function emergencyStop() {
    if (!State.isLive()) {
      demoTimers.forEach(clearTimeout);
      demoTimers = [];
      let count = 0;
      (State.items || []).forEach(function (item) {
        if (item.status === "pending") {
          item.status = "canceled";
          item.canceled_reason = "긴급 중지";
          count += 1;
        }
      });
      renderChat();
      toast(count ? count + "개 턴을 중단했습니다" : "진행 중인 회의가 없습니다");
      return;
    }
    try {
      const result = await Api.call("/api/muse-chat/stop", { method: "POST", body: { reason: "긴급 중지" } });
      toast(result.stopped ? result.stopped + "개 턴을 중단했습니다" : "진행 중인 회의가 없습니다");
      await refresh();
    } catch (error) {
      toast(error.message || "중지에 실패했습니다");
    }
  }

  /* ─────────────────────────────── 동기화 ─────────────────────────────── */
  async function refresh() {
    if (!State.isLive()) return;
    try {
      const data = await Api.feed(0);
      State.items = data.items || [];
      renderChat();
      if (window.App) window.App.refreshStatus();
    } catch (error) {
      if (String(error.message).indexOf("만료") < 0) console.warn(error);
    }
  }

  /* ─────────────────────────────── UI 바인딩 ─────────────────────────────── */
  function autoGrow() {
    const input = $("#chat-input");
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 104) + "px";
    $("#chat-send").classList.toggle("is-ready", !!input.value.trim());
  }

  function renderParticipantHint() {
    const count = State.participants().length;
    const names = State.participants().map(function (id) {
      const m = memberOf(id);
      return m ? m.name : id;
    }).join(" · ");
    const hint = $("#brand-sub");
    if (hint) hint.textContent = State.prefs.chatMode === "meeting"
      ? "자동 회의 " + State.prefs.turns + "턴 · " + names
      : "1회 질문 · " + (count ? names : "대상 없음");
  }

  function bind() {
    const input = $("#chat-input");
    input.addEventListener("input", autoGrow);
    input.addEventListener("keydown", function (event) {
      if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        send();
      }
    });
    $("#chat-send").addEventListener("click", send);

    document.querySelectorAll("#mode-toggle .mode-btn").forEach(function (button) {
      button.addEventListener("click", function () {
        State.prefs.chatMode = button.dataset.mode;
        State.savePrefs();
        document.querySelectorAll("#mode-toggle .mode-btn").forEach(function (node) {
          node.classList.toggle("is-active", node.dataset.mode === State.prefs.chatMode);
        });
        $("#turn-picker").style.display = State.prefs.chatMode === "meeting" ? "" : "none";
        renderParticipantHint();
      });
    });

    document.querySelectorAll("#turn-picker .turn-pill").forEach(function (button) {
      button.addEventListener("click", function () {
        State.prefs.turns = Number(button.dataset.turns) || 4;
        State.savePrefs();
        document.querySelectorAll("#turn-picker .turn-pill").forEach(function (node) {
          node.classList.toggle("is-active", Number(node.dataset.turns) === State.prefs.turns);
        });
        renderParticipantHint();
      });
    });

    $("#tidy-button").addEventListener("click", function () {
      State.prefs.tidy = !State.prefs.tidy;
      State.savePrefs();
      applyTidy();
    });

    $("#mention-bar").addEventListener("click", function (event) {
      const button = event.target.closest(".mention");
      if (!button) return;
      if (button.dataset.action === "call-pickle") {
        State.prefs.chatMode = "single";
        State.prefs.target = "pickle";
        State.savePrefs();
        document.querySelectorAll("#mode-toggle .mode-btn").forEach(function (node) {
          node.classList.toggle("is-active", node.dataset.mode === "single");
        });
        $("#turn-picker").style.display = "none";
        insertMention(memberOf("pickle"));
        toast("피클에게 1회 질문을 준비했습니다");
        return;
      }
      if (button.dataset.action === "select-all") {
        State.prefs.participants = window.MEMBERS.map(function (m) { return m.id; });
        State.savePrefs();
        updateMentionStates();
        renderParticipantHint();
        toast("9명 전체를 회의에 부릅니다");
        return;
      }
      const member = memberOf(button.dataset.mention);
      if (member) insertMention(member);
    });

    $("#chat-log").addEventListener("click", function (event) {
      const button = event.target.closest(".more-btn");
      if (!button) return;
      const bubble = button.closest(".bubble");
      const open = bubble.classList.toggle("is-open");
      bubble.classList.toggle("is-clamped", !open);
      button.textContent = open ? "접기" : "더보기";
    });

    $("#stop-btn").addEventListener("click", emergencyStop);
  }

  function applyTidy() {
    $("#chat-log").classList.toggle("is-tidy", !!State.prefs.tidy);
    const button = $("#tidy-button");
    button.dataset.on = State.prefs.tidy ? "1" : "0";
    button.textContent = State.prefs.tidy ? "되돌리기" : "정리";
  }

  function restoreUi() {
    document.querySelectorAll("#mode-toggle .mode-btn").forEach(function (node) {
      node.classList.toggle("is-active", node.dataset.mode === State.prefs.chatMode);
    });
    $("#turn-picker").style.display = State.prefs.chatMode === "meeting" ? "" : "none";
    document.querySelectorAll("#turn-picker .turn-pill").forEach(function (node) {
      node.classList.toggle("is-active", Number(node.dataset.turns) === State.prefs.turns);
    });
    applyTidy();
    renderMentionBar();
    renderParticipantHint();
    autoGrow();
  }

  function init() {
    bind();
    restoreUi();
    $("#day-label").textContent = dayLabel();
    if (!State.isLive()) {
      State.items = window.DemoData.items();
      renderChat();
    }
  }

  window.Chat = { init: init, refresh: refresh, render: renderChat, stop: emergencyStop };
})();
