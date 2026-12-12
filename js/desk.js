/* 🎯 비서실 지시 — 한 명에게 1회 질문, 25초 폴링 */
(function () {
  const State = window.OfficeState;
  const Api = window.OfficeApi;
  const { $, escapeHtml, fmtTime, toast, memberOf } = window.U;

  const TIER_ORDER = [
    { key: "cloud", label: "상시 비서", hint: "항상 대기" },
    { key: "api", label: "API 연동", hint: "브리지·폴링" },
    { key: "local_pc", label: "PC 로컬", hint: "PC가 켜져 있을 때" }
  ];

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

  function presenceText(id) {
    const presence = presenceOf(id);
    if (!presence) return "대기";
    if (presence.presence_state === "pc_offline") return "PC 꺼짐";
    if (presence.presence_state === "api_standby") return "API 대기";
    return presence.online ? (window.STATUS_LABEL[presence.status] || "온라인") : "오프라인";
  }

  function renderMembers() {
    const holder = $("#desk-members");
    const target = State.prefs.deskTarget || "muse";
    holder.innerHTML = TIER_ORDER.map(function (tier) {
      const members = window.MEMBERS.filter(function (m) { return m.tier === tier.key; });
      if (!members.length) return "";
      return '<div class="desk-group">' +
        '<div class="desk-group-title">' + escapeHtml(tier.label) + ' <span>· ' + escapeHtml(tier.hint) + "</span></div>" +
        '<div class="desk-member-grid">' + members.map(function (member) {
          return '<button type="button" class="desk-member' + (member.id === target ? " is-active" : "") + '" data-member="' + member.id + '">' +
            '<span class="dm-av" style="background:' + (member.avatarBg || member.color) + '">' + escapeHtml(member.initial) + "</span>" +
            '<span class="dm-text"><b>' + escapeHtml(member.name) + "</b><span>" + escapeHtml(member.title) + " · " + escapeHtml(presenceText(member.id)) + "</span></span>" +
            '<i class="dm-dot ' + presenceClass(member.id) + '"></i>' +
            "</button>";
        }).join("") + "</div></div>";
    }).join("");
    updateTargetLabel();
  }

  function updateTargetLabel() {
    const member = memberOf(State.prefs.deskTarget || "muse");
    if (member) $("#desk-target").textContent = "대상: " + member.name + " · " + presenceText(member.id);
  }

  function selectMember(id) {
    State.prefs.deskTarget = id;
    State.savePrefs();
    renderMembers();
  }

  function renderLog() {
    const holder = $("#desk-log");
    const items = (State.items || []).filter(function (item) {
      return item.author === "user" && !item.meeting_id;
    }).slice(-12).reverse();

    if (!items.length) {
      holder.innerHTML = '<div class="desk-empty">아직 보낸 지시가 없습니다</div>';
      return;
    }
    holder.innerHTML = items.map(function (item) {
      const member = memberOf(item.source) || { name: item.source, color: "#C3CFD9" };
      const done = item.status === "done" && item.reply;
      const canceled = item.status === "canceled";
      return '<div class="desk-item" style="--c:' + member.color + '">' +
        '<div class="desk-item-head"><b>' + escapeHtml(member.name) + "</b><span>" + fmtTime(item.created_at) + "</span>" +
        (canceled ? "<span>· 중단됨</span>" : "") + "</div>" +
        '<div class="desk-item-q">' + escapeHtml(item.message) + "</div>" +
        '<div class="desk-item-a' + (done ? "" : " is-waiting") + '">' +
        (done ? escapeHtml(item.reply) : canceled ? "중단되었습니다" : "답변을 기다리는 중…") +
        "</div></div>";
    }).join("");
  }

  async function sendDesk() {
    const input = $("#desk-input");
    const text = input.value.trim();
    if (!text) { toast("지시 내용을 적어 주세요"); return; }
    const target = State.prefs.deskTarget || "muse";

    if (!State.isLive()) {
      State.items.push({
        id: (State.items.reduce(function (max, item) { return Math.max(max, item.id || 0); }, 0)) + 1,
        author: "user", source: target, message: text, topic: text,
        status: "pending", reply: null, created_at: new Date().toISOString(), replied_at: null,
        acked: false, meeting_id: null, turn_index: 1, max_turns: 1, turns_left: 0, participants: [target]
      });
      input.value = "";
      renderLog();
      if (window.Chat) window.Chat.render();
      const presence = presenceOf(target);
      setTimeout(function () {
        const last = State.items[State.items.length - 1];
        if (presence && presence.presence_state === "pc_offline") {
          toast("데모: " + memberOf(target).name + "는 PC가 꺼져 있어 답하지 못합니다");
        } else {
          last.status = "done";
          last.reply = "데모 미리보기 답변입니다. RELAY_URL을 연결하면 실제 " + memberOf(target).name + "의 답변이 이 자리에 옵니다.";
          last.replied_at = new Date().toISOString();
          renderLog();
          if (window.Chat) window.Chat.render();
        }
      }, 1500);
      toast(memberOf(target).name + "에게 지시를 보냈습니다");
      return;
    }

    try {
      await Api.send({ message: text, target: target, meeting_turns: 1 });
      input.value = "";
      toast(memberOf(target).name + "에게 지시를 보냈습니다");
      await window.Chat.refresh();
      renderLog();
    } catch (error) {
      toast(error.message || "전송에 실패했습니다");
    }
  }

  function bind() {
    $("#desk-members").addEventListener("click", function (event) {
      const button = event.target.closest(".desk-member");
      if (button) selectMember(button.dataset.member);
    });
    $("#desk-send").addEventListener("click", sendDesk);
    $("#desk-input").addEventListener("keydown", function (event) {
      if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) sendDesk();
    });
  }

  function init() {
    bind();
    renderMembers();
    renderLog();
    $("#desk-poll").classList.toggle("is-live", State.isLive());
    $("#desk-poll").textContent = State.isLive() ? "25초마다 확인" : "데모 모드";
  }

  function refresh() {
    renderMembers();
    renderLog();
  }

  window.Desk = { init: init, refresh: refresh, select: selectMember, send: sendDesk };
})();
