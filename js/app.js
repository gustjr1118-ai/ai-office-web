/* 앱 셸 — 탭 · 헤더 · 상태 동기화 · 캐릭터 시트 */
(function () {
  const CONFIG = window.AI_OFFICE_CONFIG;
  const State = window.OfficeState;
  const Api = window.OfficeApi;
  const U = window.U;
  const { $, escapeHtml, toast, memberOf } = U;

  const TITLES = { chat: "OFFICE CHAT", desk: "비서실 지시", cafe: "카페테리아" };
  const TIER_LABEL = { cloud: "상시", api: "API 연동", local_pc: "PC 로컬" };
  let timers = [];

  /* ─────────────────────────── 헤더 ─────────────────────────── */
  function renderCluster() {
    const holder = $("#cluster");
    const picks = ["pickle", "muse", "hark"];
    holder.innerHTML = picks.map(function (id) {
      const member = memberOf(id);
      return '<span class="cv" style="background:' + (member.avatarBg || member.color) + '">' +
        escapeHtml(member.initial) + "</span>";
    }).join("");
  }

  function setConn() {
    const live = State.isLive();
    const status = document.querySelector(".ch-status");
    status.classList.toggle("live", live);
    $("#conn-text").textContent = live ? "실시간 연결" : "데모 모드";
    $("#svc-pill").textContent = live ? "실서버" : "데모";
    $("#menu-mode").textContent = live ? "Google 로그인 (실서버)" : "데모 미리보기";
    $("#menu-account").textContent = State.session && State.session.email ? State.session.email : "데모";
    $("#menu-relay").textContent = CONFIG.RELAY_URL ? CONFIG.RELAY_URL.replace(/^https?:\/\//, "") : "미설정";
    $("#menu-logout").hidden = !live;
  }

  /* ─────────────────────────── 탭 ─────────────────────────── */
  function switchTab(name) {
    State.prefs.tab = name;
    State.savePrefs();
    document.querySelectorAll(".tab").forEach(function (tab) {
      const active = tab.dataset.tab === name;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", active ? "true" : "false");
    });
    document.querySelectorAll(".panel").forEach(function (panel) {
      panel.classList.toggle("is-active", panel.id === "panel-" + name);
    });
    $("#header-title").textContent = TITLES[name] || "OFFICE CHAT";
    if (window.Cafeteria) window.Cafeteria.setVisible(name === "cafe");
    if (name === "cafe" && window.Cafeteria) {
      setTimeout(function () { window.Cafeteria.resize(); }, 30);
    }
    if (name === "desk" && window.Desk) window.Desk.refresh();
    if (name === "chat") window.Chat.render();
  }

  /* ─────────────────────────── 상태 ─────────────────────────── */
  async function refreshStatus() {
    if (!State.isLive()) {
      if (!State.cafeteria.length) {
        window.Cafeteria.setData(window.DemoData.cafeteria());
      }
      return;
    }
    try {
      const data = await Api.cafeteria();
      window.Cafeteria.setData(data.members);
      if (window.Desk) window.Desk.refresh();
    } catch (error) {
      if (String(error.message).indexOf("만료") < 0) console.warn(error);
    }
  }

  /* ─────────────────────────── 시트 ─────────────────────────── */
  function openMemberSheet(id) {
    const member = memberOf(id);
    if (!member) return;
    const presence = State.cafeteria.find(function (m) { return m.id === id; }) || null;
    const stateText = !presence ? "—"
      : presence.presence_state === "pc_offline" ? "PC 꺼짐"
      : presence.presence_state === "api_standby" ? "API 대기"
      : presence.online ? (window.STATUS_LABEL[presence.status] || "온라인") : "오프라인";

    $("#sheet-avatar").textContent = member.initial;
    $("#sheet-avatar").style.background = member.avatarBg || member.color;
    $("#sheet-name").textContent = member.name;
    $("#sheet-role").textContent = member.role;
    $("#sheet-tier").textContent = TIER_LABEL[member.tier] || "상시";
    $("#sheet-state").textContent = stateText;
    $("#sheet-line").textContent = (presence && presence.mood_text) ? presence.mood_text : member.line;
    $("#sheet-quote").textContent = member.tagline;
    $("#sheet-talk").dataset.member = id;

    $("#sheet-backdrop").hidden = false;
    $("#sheet").hidden = false;
  }

  function closeSheet() {
    $("#sheet-backdrop").hidden = true;
    $("#sheet").hidden = true;
  }

  function talkTo(memberId) {
    closeSheet();
    switchTab("desk");
    if (window.Desk) window.Desk.select(memberId);
    setTimeout(function () {
      const input = $("#desk-input");
      if (input) input.focus();
    }, 120);
  }

  /* ─────────────────────────── 폴링 ─────────────────────────── */
  function startPolling() {
    timers.forEach(clearInterval);
    timers = [];
    if (!State.isLive()) return;
    timers.push(setInterval(function () { window.Chat.refresh(); }, CONFIG.CHAT_POLL_MS || 28000));
    timers.push(setInterval(function () { refreshStatus(); }, CONFIG.CAFE_POLL_MS || 20000));
    timers.push(setInterval(function () { if (window.Desk) window.Desk.refresh(); }, CONFIG.DESK_POLL_MS || 25000));
  }

  /* ─────────────────────────── 부팅 ─────────────────────────── */
  function start() {
    renderCluster();
    setConn();

    document.querySelectorAll(".tab").forEach(function (tab) {
      tab.addEventListener("click", function () { switchTab(tab.dataset.tab); });
    });

    $("#settings-btn").addEventListener("click", function (event) {
      event.stopPropagation();
      const menu = $("#settings-menu");
      menu.hidden = !menu.hidden;
    });
    document.addEventListener("click", function (event) {
      const menu = $("#settings-menu");
      if (!menu.hidden && !event.target.closest("#settings-menu") && !event.target.closest("#settings-btn")) {
        menu.hidden = true;
      }
    });
    $("#menu-logout").addEventListener("click", function () { window.Auth.logout(); });

    $("#sheet-backdrop").addEventListener("click", closeSheet);
    $("#sheet-close").addEventListener("click", closeSheet);
    $("#sheet-talk").addEventListener("click", function () {
      talkTo($("#sheet-talk").dataset.member || "muse");
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closeSheet();
    });

    // 데모/실서버 공통: 카페테리아 상태부터 채운 뒤 각 탭 초기화
    const boot = State.isLive() ? refreshStatus() : Promise.resolve();
    boot.then(function () {
      if (!State.cafeteria.length) window.Cafeteria.setData(window.DemoData.cafeteria());
      window.Cafeteria.init();
      window.Chat.init();
      window.Desk.init();
      switchTab(State.prefs.tab || "chat");
      startPolling();
      if (State.isLive()) window.Chat.refresh();
    });
  }

  window.App = {
    start: start,
    switchTab: switchTab,
    refreshStatus: refreshStatus,
    openMemberSheet: openMemberSheet,
    closeSheet: closeSheet
  };

  document.addEventListener("DOMContentLoaded", function () {
    if ($("#gate-demo-button")) {
      $("#gate-demo-button").addEventListener("click", function () { window.Auth.enterDemo(); });
    }
    window.Auth.init();
  });
})();
