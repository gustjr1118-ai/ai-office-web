/* Google 로그인 게이트 */
(function () {
  const CONFIG = window.AI_OFFICE_CONFIG;
  const State = window.OfficeState;
  const { $, toast } = window.U;
  const SESSION_KEY = "ai_office_session";
  let gisLoading = false;

  function loadSession() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const session = JSON.parse(raw);
      if (!session.token) return null;
      if (session.expires_at && session.expires_at * 1000 < Date.now()) return null;
      return session;
    } catch (error) {
      return null;
    }
  }

  function saveSession(session) {
    State.session = session;
    try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch (error) { /* ignore */ }
  }

  function renderGateAvatars() {
    const holder = $("#gate-avatars");
    if (!holder) return;
    holder.innerHTML = window.MEMBERS.map(function (member) {
      return '<span class="gav" style="background:linear-gradient(150deg,' + member.color + ',#0F172A22),' + member.color + '">' +
        window.U.escapeHtml(member.initial) + "</span>";
    }).join("");
  }

  function setupGoogle() {
    const button = $("#google-button");
    const hint = $("#gate-hint");
    const notice = $("#gate-notice");

    if (!CONFIG.GOOGLE_CLIENT_ID || !CONFIG.RELAY_URL) {
      button.hidden = true;
      const missing = [];
      if (!CONFIG.GOOGLE_CLIENT_ID) missing.push("GOOGLE_CLIENT_ID");
      if (!CONFIG.RELAY_URL) missing.push("RELAY_URL");
      notice.hidden = false;
      notice.innerHTML = "아직 <code>js/config.js</code> 에 " + missing.map(function (m) { return "<code>" + m + "</code>"; }).join(", ") +
        " 값이 없어 로그인을 켤 수 없습니다.<br />값을 채우면 이 화면에서 바로 Google 로그인이 동작합니다. 지금은 아래 <b>미리보기</b>로 화면을 볼 수 있어요.";
      hint.textContent = "허용 이메일: " + (CONFIG.ALLOWED_HINT || "설정 후 표시");
      return;
    }

    hint.textContent = "허용된 계정만 입장할 수 있습니다 (" + (CONFIG.ALLOWED_HINT || "지정 계정") + ")";

    if (gisLoading) return;
    gisLoading = true;
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = function () {
      try {
        window.google.accounts.id.initialize({
          client_id: CONFIG.GOOGLE_CLIENT_ID,
          callback: onCredential,
          ux_mode: "popup",
          auto_select: false
        });
        window.google.accounts.id.renderButton(button, {
          theme: "outline", size: "large", width: 300, text: "signin_with", locale: "ko", shape: "pill"
        });
      } catch (error) {
        notice.hidden = false;
        notice.textContent = "Google 로그인 버튼을 만들지 못했습니다: " + error.message;
      }
    };
    script.onerror = function () {
      notice.hidden = false;
      notice.textContent = "Google 로그인 스크립트를 불러오지 못했습니다. 네트워크를 확인해 주세요.";
    };
    document.head.appendChild(script);
  }

  async function onCredential(response) {
    const hint = $("#gate-hint");
    hint.textContent = "확인 중…";
    try {
      const result = await fetch(CONFIG.RELAY_URL.replace(/\/+$/, "") + "/api/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential: response.credential })
      });
      const payload = await result.json().catch(function () { return {}; });
      if (!result.ok) {
        hint.textContent = payload.detail || "로그인에 실패했습니다.";
        return;
      }
      saveSession({
        token: payload.token, email: payload.email, name: payload.name || payload.email,
        expires_at: payload.expires_at
      });
      State.mode = "live";
      showApp();
      toast(payload.email + " 님, 입장했습니다");
    } catch (error) {
      hint.textContent = "릴레이 서버에 연결하지 못했습니다. 주소를 확인해 주세요.";
    }
  }

  function showApp() {
    $("#gate").hidden = true;
    $("#app").hidden = false;
    if (window.App && window.App.start) window.App.start();
  }

  function enterDemo() {
    State.mode = "demo";
    State.session = null;
    const url = new URL(location.href);
    url.searchParams.set("demo", "1");
    history.replaceState(null, "", url.toString());
    showApp();
  }

  function logout() {
    State.session = null;
    State.mode = "demo";
    try { sessionStorage.removeItem(SESSION_KEY); } catch (error) { /* ignore */ }
    location.href = location.pathname;
  }

  function init() {
    renderGateAvatars();
    const params = new URLSearchParams(location.search);
    if (params.get("demo") === "1") {
      enterDemo();
      return;
    }
    const session = loadSession();
    if (session && CONFIG.RELAY_URL) {
      State.session = session;
      State.mode = "live";
      showApp();
      return;
    }
    $("#gate").hidden = false;
    setupGoogle();
  }

  window.addEventListener("office:session-expired", function () {
    toast("세션이 만료되었습니다. 다시 로그인해 주세요.");
    try { sessionStorage.removeItem(SESSION_KEY); } catch (error) { /* ignore */ }
    setTimeout(logout, 900);
  });
  window.addEventListener("office:logout", logout);

  window.Auth = {
    init: init,
    enterDemo: enterDemo,
    logout: logout,
    showApp: showApp
  };
})();
