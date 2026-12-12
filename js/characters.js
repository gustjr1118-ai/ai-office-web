/* 🎭 9인 대표 캐릭터 — canvas 드로잉 라이브러리
   카페테리아·범례·시트·아바타가 모두 이 한 벌의 그림을 씁니다.
   좌표계: 발이 (0,0), 위쪽이 -y.  draw() 가 (x,y) 로 옮겨 그립니다. */
(function () {
  const TAU = Math.PI * 2;

  /* ─────────────────────────── 그리기 도우미 ─────────────────────────── */
  function rr(g, x, y, w, h, r) {
    const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    g.beginPath();
    g.moveTo(x + rad, y);
    g.arcTo(x + w, y, x + w, y + h, rad);
    g.arcTo(x + w, y + h, x, y + h, rad);
    g.arcTo(x, y + h, x, y, rad);
    g.arcTo(x, y, x + w, y, rad);
    g.closePath();
  }
  function frr(g, x, y, w, h, r, fill) { rr(g, x, y, w, h, r); g.fillStyle = fill; g.fill(); }
  function srr(g, x, y, w, h, r, stroke, lw) { rr(g, x, y, w, h, r); g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
  function ell(g, x, y, rx, ry, fill) {
    g.beginPath();
    g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU);
    if (fill) g.fillStyle = fill;
    g.fill();
  }
  function ring(g, x, y, r, w, stroke) {
    g.beginPath(); g.arc(x, y, r, 0, TAU);
    g.strokeStyle = stroke; g.lineWidth = w; g.stroke();
  }
  function line(g, x1, y1, x2, y2, stroke, w) {
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2);
    g.strokeStyle = stroke; g.lineWidth = w; g.lineCap = "round"; g.stroke();
  }
  function lg(g, x0, y0, x1, y1, stops) {
    const gr = g.createLinearGradient(x0, y0, x1, y1);
    stops.forEach(function (s) { gr.addColorStop(s[0], s[1]); });
    return gr;
  }
  function star(g, cx, cy, outer, inner, points, rot, fill) {
    g.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const rad = i % 2 ? inner : outer;
      const a = rot + (i * Math.PI) / points;
      const px = cx + Math.sin(a) * rad;
      const py = cy - Math.cos(a) * rad;
      if (i) g.lineTo(px, py); else g.moveTo(px, py);
    }
    g.closePath();
    g.fillStyle = fill; g.fill();
  }
  function hexagon(g, cx, cy, r, rot) {
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (rot || 0) + (i * TAU) / 6;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i) g.lineTo(px, py); else g.moveTo(px, py);
    }
    g.closePath();
  }

  /* 눈 — blink 0.2~1 (작을수록 감은 눈) */
  function eyes(g, lx, rx, y, r, blink, color) {
    const open = blink === undefined ? 1 : blink;
    g.fillStyle = color || "#23323F";
    if (open < 0.5) {
      line(g, lx - r, y, lx + r, y, color || "#23323F", Math.max(1.8, r * 0.55));
      line(g, rx - r, y, rx + r, y, color || "#23323F", Math.max(1.8, r * 0.55));
      return;
    }
    ell(g, lx, y, r, r * open, color || "#23323F");
    ell(g, rx, y, r, r * open, color || "#23323F");
    g.fillStyle = "rgba(255,255,255,.9)";
    ell(g, lx - r * 0.34, y - r * 0.42, r * 0.34, r * 0.34);
    ell(g, rx - r * 0.34, y - r * 0.42, r * 0.34, r * 0.34);
  }
  function smile(g, cx, cy, w, depth, stroke, lw) {
    g.beginPath();
    g.moveTo(cx - w, cy);
    g.quadraticCurveTo(cx, cy + depth, cx + w, cy);
    g.strokeStyle = stroke; g.lineWidth = lw; g.lineCap = "round"; g.stroke();
  }

  /* ─────────────────────────── ① 피클 (ㅎ) ─────────────────────────── */
  function pickle(g, o) {
    const sky = "#38BDF8", light = "#7DD3FC", deep = "#0EA5E9", pale = "#EAF8FF";
    frr(g, -26, -14, 20, 14, 7, deep);
    frr(g, 6, -14, 20, 14, 7, deep);
    /* ㅎ — 위 획 */
    frr(g, -13, -136, 26, 11, 4, light);
    /* ㅎ — 가운데 획 */
    frr(g, -36, -118, 72, 13, 5, lg(g, -36, -118, 36, -105, [[0, light], [1, sky]]));
    /* ㅎ — 아래 동그라미 = 얼굴 */
    ring(g, 0, -66, 26, 13, lg(g, -26, -92, 26, -40, [[0, light], [1, sky]]));
    ell(g, 0, -66, 19.5, 19.5, pale);
    eyes(g, -7.5, 7.5, -71, 4, o.blink, "#1F3B4A");
    smile(g, 0, -64, 6.5, 6, "#1F3B4A", 2.4);
    g.fillStyle = "rgba(255,150,160,.4)";
    ell(g, -13.5, -66, 4.6, 3.4);
    ell(g, 13.5, -66, 4.6, 3.4);
  }

  /* ─────────────────────────── ② 뮤즈 (크리에이티브 디렉터) ─────────────────────────── */
  function muse(g, o) {
    const green = "#1E6B5A", dark = "#134E43", lav = "#A78BFA", lavDark = "#7C5CE0", gold = "#E9C46A", skin = "#F8E5D3";
    frr(g, -24, -12, 22, 12, 6, lavDark);
    frr(g, 2, -12, 22, 12, 6, lavDark);
    /* 코트 */
    frr(g, -26, -100, 52, 90, 24, lg(g, -26, -100, 26, -10, [[0, green], [1, dark]]));
    /* 셔츠 + 라벤더 스카프 */
    g.beginPath(); g.moveTo(-11, -101); g.lineTo(11, -101); g.lineTo(0, -74); g.closePath();
    g.fillStyle = "#F7F3FF"; g.fill();
    frr(g, -14, -103, 28, 9, 4.5, lav);
    /* 팔 */
    ell(g, -27, -64, 9, 17, green);
    ell(g, 27, -64, 9, 17, green);
    /* 머리카락 뒤 */
    ell(g, 0, -121, 26, 25, lav);
    /* 얼굴 */
    ell(g, 0, -122, 22, 21, skin);
    /* 앞머리 */
    g.beginPath(); g.ellipse(0, -133, 23, 14, 0, Math.PI, TAU);
    g.fillStyle = lav; g.fill();
    /* 동그란 안경 */
    ring(g, -10.5, -119, 9, 2.3, gold);
    ring(g, 10.5, -119, 9, 2.3, gold);
    line(g, -1.5, -119, 1.5, -119, gold, 2.3);
    eyes(g, -10.5, 10.5, -119, 3.5, o.blink, "#2B2340");
    smile(g, 0, -108, 5, 4, "#8A6F5E", 2);
    /* 베레모 */
    g.save();
    g.translate(-7, -137); g.rotate(-0.16);
    ell(g, 0, 0, 24, 11, "#0F4F42");
    ell(g, 1, -9, 5, 4, "#0F4F42");
    g.restore();
    /* 기획 노트(클립보드) */
    g.save();
    g.translate(38, -72); g.rotate(-0.2);
    frr(g, -11, -16, 24, 32, 4, "#FFFBF4");
    srr(g, -11, -16, 24, 32, 4, "rgba(120,90,60,.35)", 1.6);
    frr(g, -5, -20, 13, 6, 3, "#B4885A");
    line(g, -6, -6, 7, -6, "rgba(90,110,130,.5)", 1.8);
    line(g, -6, 0, 7, 0, "rgba(90,110,130,.5)", 1.8);
    line(g, -6, 6, 3, 6, "rgba(90,110,130,.5)", 1.8);
    g.restore();
    ell(g, 33, -72, 8, 8, skin);
  }

  /* ─────────────────────────── ③ 하크 (올빼미 검수관) ─────────────────────────── */
  function hark(g, o) {
    const em = "#34D399", deep = "#0F5F4A", mint = "#DBFBEC", gold = "#F5A623";
    frr(g, -20, -8, 12, 8, 4, gold);
    frr(g, 8, -8, 12, 8, 4, gold);
    /* 몸통 */
    g.beginPath();
    g.moveTo(0, -126);
    g.bezierCurveTo(30, -126, 38, -94, 35, -58);
    g.bezierCurveTo(33, -24, 18, -4, 0, -4);
    g.bezierCurveTo(-18, -4, -33, -24, -35, -58);
    g.bezierCurveTo(-38, -94, -30, -126, 0, -126);
    g.closePath();
    g.fillStyle = lg(g, -35, -122, 35, -4, [[0, em], [1, deep]]);
    g.fill();
    /* 귀깃 */
    g.beginPath(); g.moveTo(-26, -114); g.lineTo(-33, -134); g.lineTo(-11, -122); g.closePath();
    g.fillStyle = deep; g.fill();
    g.beginPath(); g.moveTo(26, -114); g.lineTo(33, -134); g.lineTo(11, -122); g.closePath();
    g.fillStyle = deep; g.fill();
    /* 얼굴판 */
    ell(g, 0, -90, 29, 28, mint);
    /* 눈 */
    ell(g, -12, -92, 11.5, 12, "#FFFFFF");
    ell(g, 12, -92, 11.5, 12, "#FFFFFF");
    eyes(g, -12, 12, -92, 5.4, o.blink, "#123A2E");
    /* 부리 */
    g.beginPath(); g.moveTo(-6, -83); g.lineTo(6, -83); g.lineTo(0, -71); g.closePath();
    g.fillStyle = gold; g.fill();
    /* 배 */
    ell(g, 0, -42, 20, 22, "rgba(219,251,236,.18)");
    /* 날개 */
    g.save(); g.translate(-33, -64); g.rotate(0.26); ell(g, 0, 0, 9, 20, deep); g.restore();
    g.save(); g.translate(33, -64); g.rotate(-0.26); ell(g, 0, 0, 9, 20, deep); g.restore();
    /* 돋보기 */
    g.save();
    g.translate(34, -34); g.rotate(0.55);
    ring(g, 0, -4, 12, 4.5, "#B4C0CC");
    ell(g, 0, -4, 9.4, 9.4, "rgba(191,219,254,.62)");
    line(g, 6, 10, 12, 22, "#8A6A48", 6);
    g.restore();
  }

  /* ─────────────────────────── ④ 키링 (열쇠고리) ─────────────────────────── */
  function keyring(g, o) {
    const coral = "#FB7185", deep = "#E11D48", pale = "#FFB3C0";
    /* 금속 링 */
    ring(g, 0, -138, 12, 6, "#B9C2CC");
    g.beginPath(); g.arc(0, -138, 12, Math.PI * 1.1, Math.PI * 1.6);
    g.strokeStyle = "rgba(255,255,255,.9)"; g.lineWidth = 2.4; g.stroke();
    frr(g, -5, -128, 10, 16, 5, "#B9C2CC");
    frr(g, -3, -124, 6, 10, 3, "#E6EBF0");
    /* 발 */
    frr(g, -22, -18, 18, 18, 8, deep);
    frr(g, 4, -18, 18, 18, 8, deep);
    /* 몸통 */
    frr(g, -30, -116, 60, 96, 28, lg(g, -30, -116, 30, -20, [[0, "#FFA5B4"], [1, coral]]));
    /* 얼굴 */
    eyes(g, -11, 11, -84, 5.4, o.blink, "#4A1D24");
    smile(g, 0, -72, 7, 6, "#4A1D24", 2.6);
    g.fillStyle = "rgba(255,255,255,.4)";
    ell(g, -18, -74, 6, 4);
    ell(g, 18, -74, 6, 4);
    /* 팔 */
    ell(g, -32, -60, 7, 10, pale);
    ell(g, 32, -60, 7, 10, pale);
    /* 별 참 */
    line(g, 30, -50, 40, -44, "#C7CED6", 2);
    star(g, 44, -36, 12, 5, 5, 0, "#FBBF24");
    star(g, 44, -36, 6, 2.6, 5, 0, "#FDE68A");
    /* 작은 붓 */
    g.save();
    g.translate(-42, -50); g.rotate(-0.5);
    frr(g, -3, -12, 6, 20, 2, "#8B5CF6");
    frr(g, -4, 8, 8, 7, 2, "#F9A8D4");
    g.restore();
  }

  /* ─────────────────────────── ⑤ GPT 닷 (미니 로봇) ─────────────────────────── */
  function dot(g, o) {
    const wine = "#7B2D45", dark = "#4A1729", gold = "#FBBF24";
    line(g, 0, -106, 0, -128, gold, 3);
    ell(g, 0, -132, 5.4, 5.4, gold);
    frr(g, -22, -16, 18, 16, 7, "#E7A93A");
    frr(g, 4, -16, 18, 16, 7, "#E7A93A");
    /* 몸통 */
    frr(g, -30, -108, 60, 94, 28, lg(g, -30, -108, 30, -16, [[0, "#9D3A57"], [1, dark]]));
    /* 바이저 */
    frr(g, -23, -96, 46, 26, 13, "#1B0E16");
    g.save();
    g.shadowColor = "rgba(251,191,36,.9)";
    g.shadowBlur = 8;
    ell(g, -9, -83, 3.8, 4.6, "#FDE68A");
    ell(g, 9, -83, 3.8, 4.6, "#FDE68A");
    g.restore();
    smile(g, 0, -66, 6, 5, "#FCD34D", 2.2);
    /* 골드 띠 + 배 */
    frr(g, -30, -34, 60, 10, 5, "rgba(251,191,36,.75)");
    ell(g, 0, -52, 4, 4, "rgba(251,191,36,.4)");
    /* 팔 */
    ell(g, -34, -64, 8, 12, "#E7A93A");
    ell(g, 34, -64, 8, 12, "#E7A93A");
  }

  /* ─────────────────────────── ⑥ ChatGPT (CSO·감사) ─────────────────────────── */
  function chatgpt(g, o) {
    const slate = "#334155", light = "#475569", dark = "#1E293B";
    frr(g, -24, -10, 22, 10, 5, "#111827");
    frr(g, 2, -10, 22, 10, 5, "#111827");
    /* 바지 */
    frr(g, -22, -42, 18, 34, 6, dark);
    frr(g, 4, -42, 18, 34, 6, dark);
    /* 재킷 */
    frr(g, -25, -104, 50, 66, 17, lg(g, -25, -104, 25, -38, [[0, light], [1, slate]]));
    /* 셔츠 */
    g.beginPath(); g.moveTo(-9, -104); g.lineTo(9, -104); g.lineTo(0, -74); g.closePath();
    g.fillStyle = "#F8FAFC"; g.fill();
    /* 넥타이 */
    g.beginPath(); g.moveTo(0, -100); g.lineTo(4, -93); g.lineTo(0, -74); g.lineTo(-4, -93); g.closePath();
    g.fillStyle = "#0F172A"; g.fill();
    line(g, -9, -104, 0, -78, "rgba(15,23,42,.45)", 2);
    line(g, 9, -104, 0, -78, "rgba(15,23,42,.45)", 2);
    /* 육각 매듭 배지 */
    g.save();
    g.translate(14, -90);
    hexagon(g, 0, 0, 9.5, Math.PI / 6); g.fillStyle = "#FFFFFF"; g.fill();
    hexagon(g, 0, 0, 6.8, Math.PI / 6); g.strokeStyle = slate; g.lineWidth = 1.5; g.stroke();
    hexagon(g, 0, 0, 3.2, 0); g.strokeStyle = slate; g.lineWidth = 1.3; g.stroke();
    g.restore();
    /* 팔 */
    ell(g, -26, -64, 8.5, 17, slate);
    ell(g, 26, -64, 8.5, 17, slate);
    ell(g, -26, -48, 6, 6, "#F3E7DC");
    ell(g, 26, -48, 6, 6, "#F3E7DC");
    /* 머리 */
    frr(g, -7, -108, 14, 10, 4, "#E7D6C6");
    ell(g, 0, -124, 22, 21, "#F3E7DC");
    g.beginPath(); g.ellipse(0, -132, 22.6, 15, 0, Math.PI, TAU);
    g.fillStyle = "#243244"; g.fill();
    eyes(g, -8, 8, -123, 4.2, o.blink, "#243244");
    smile(g, 0, -113, 4.5, 3, "#9A7F6C", 2);
  }

  /* ─────────────────────────── ⑦ 제미나이 (별빛) ─────────────────────────── */
  function gemini(g, o) {
    const blue = "#3B82F6", light = "#93C5FD", deep = "#1D4ED8", gold = "#FDE68A";
    /* 망토 */
    g.beginPath();
    g.moveTo(-20, -104);
    g.bezierCurveTo(-44, -78, -52, -34, -46, -6);
    g.lineTo(46, -6);
    g.bezierCurveTo(52, -34, 44, -78, 20, -104);
    g.closePath();
    g.fillStyle = "rgba(147,197,253,.5)"; g.fill();
    /* 망토 깃 */
    g.beginPath(); g.moveTo(-24, -106); g.lineTo(0, -88); g.lineTo(24, -106); g.closePath();
    g.fillStyle = "rgba(191,219,254,.85)"; g.fill();
    /* 발 */
    frr(g, -20, -8, 16, 8, 4, deep);
    frr(g, 4, -8, 16, 8, 4, deep);
    /* 몸통 */
    frr(g, -26, -104, 52, 92, 24, lg(g, -26, -104, 26, -12, [[0, light], [1, blue]]));
    star(g, -13, -58, 7, 3, 4, 0, "rgba(255,255,255,.85)");
    star(g, 13, -40, 5, 2.2, 4, 0, "rgba(255,255,255,.7)");
    /* 머리 */
    ell(g, 0, -122, 20, 19, "#EEF6FF");
    g.beginPath(); g.ellipse(0, -130, 21, 12, 0, Math.PI, TAU);
    g.fillStyle = "#2563EB"; g.fill();
    eyes(g, -7.5, 7.5, -121, 3.8, o.blink, "#1E3A8A");
    smile(g, 0, -113, 5, 4, "#7C93C6", 2);
    /* 왕관 별 */
    g.save();
    g.shadowColor = "rgba(253,230,138,.9)";
    g.shadowBlur = 12;
    star(g, 0, -152, 15, 5, 4, 0, gold);
    g.restore();
    star(g, 0, -152, 7, 2.4, 4, 0, "#FFFBEB");
    star(g, 20, -140, 6, 2.4, 4, 0, "rgba(255,255,255,.95)");
    star(g, -21, -142, 4.5, 1.8, 4, 0, "rgba(255,255,255,.8)");
  }

  /* ─────────────────────────── ⑧ 코덱스 (개발자) ─────────────────────────── */
  function codexBadge(g, y) {
    frr(g, -16, y, 32, 19, 6, "rgba(255,255,255,.95)");
    const c = "#4338CA", w = 2.3;
    line(g, -6, y + 5, -11, y + 9.5, c, w);
    line(g, -11, y + 9.5, -6, y + 14, c, w);
    line(g, 1, y + 4, -2, y + 15, c, w);
    line(g, 6, y + 5, 11, y + 9.5, c, w);
    line(g, 11, y + 9.5, 6, y + 14, c, w);
  }

  function codex(g, o) {
    const indigo = "#6366F1", hood = "#4F46E5", deep = "#3730A3", skin = "#F6E3D0";
    if (o.sitting) {
      /* PC 데스크 앞에 앉아 코딩 */
      frr(g, -24, -34, 30, 13, 6, "#312E81");
      frr(g, -24, -12, 12, 18, 6, "#312E81");
      frr(g, 6, -34, 12, 22, 6, "#1E1B4B");
      frr(g, -30, -92, 54, 60, 20, lg(g, -30, -92, 24, -32, [[0, indigo], [1, hood]]));
      ell(g, -4, -96, 24, 14, deep);
      ell(g, -2, -108, 17, 16, skin);
      g.beginPath(); g.arc(-2, -108, 19, Math.PI * 0.95, Math.PI * 2.05);
      g.strokeStyle = deep; g.lineWidth = 5; g.stroke();
      g.beginPath(); g.arc(-2, -112, 23, Math.PI * 1.05, Math.PI * 1.95);
      g.strokeStyle = "#312E81"; g.lineWidth = 5.5; g.stroke();
      frr(g, -27, -116, 9, 16, 4.5, "#312E81");
      frr(g, 14, -116, 9, 16, 4.5, "#312E81");
      eyes(g, -8, 4, -106, 3.6, o.blink, "#3B2A21");
      smile(g, -2, -99, 4.5, 3.5, "#8A6F5E", 2);
      /* 노트북 */
      g.save();
      g.translate(-2, -42);
      frr(g, -26, -2, 54, 7, 3, "#CBD5E1");
      g.beginPath();
      g.moveTo(-22, -2); g.lineTo(-18, -30); g.lineTo(20, -30); g.lineTo(22, -2); g.closePath();
      g.fillStyle = "#1E293B"; g.fill();
      g.fillStyle = "#38BDF8";
      g.fillRect(-15, -26, 30, 2.4);
      g.fillStyle = "#A78BFA";
      g.fillRect(-15, -21, 20, 2.4);
      g.fillStyle = "#34D399";
      g.fillRect(-15, -16, 26, 2.4);
      g.restore();
      return;
    }
    /* 서 있는 자세 */
    frr(g, -20, -36, 16, 36, 7, "#312E81");
    frr(g, 4, -36, 16, 36, 7, "#312E81");
    frr(g, -22, -8, 20, 8, 4, "#1E1B4B");
    frr(g, 4, -8, 20, 8, 4, "#1E1B4B");
    frr(g, -28, -104, 56, 76, 22, lg(g, -28, -104, 28, -32, [[0, indigo], [1, hood]]));
    ell(g, 0, -108, 26, 15, deep);
    ell(g, 0, -122, 18, 17, skin);
    g.beginPath(); g.arc(0, -122, 20, Math.PI * 0.95, Math.PI * 2.05);
    g.strokeStyle = deep; g.lineWidth = 5; g.stroke();
    /* 헤드폰 */
    g.beginPath(); g.arc(0, -126, 24, Math.PI * 1.03, Math.PI * 1.97);
    g.strokeStyle = "#312E81"; g.lineWidth = 6; g.stroke();
    frr(g, -29, -130, 10, 18, 5, "#312E81");
    frr(g, 19, -130, 10, 18, 5, "#312E81");
    eyes(g, -7, 7, -120, 4, o.blink, "#3B2A21");
    smile(g, 0, -112, 5, 4, "#8A6F5E", 2);
    line(g, -6, -100, -4, -88, "rgba(255,255,255,.85)", 2.2);
    line(g, 6, -100, 4, -88, "rgba(255,255,255,.85)", 2.2);
    codexBadge(g, -82);
    ell(g, -29, -64, 9, 16, indigo);
    ell(g, 29, -64, 9, 16, indigo);
  }

  /* ─────────────────────────── ⑨ 안티그래비티 (우주비행사) ─────────────────────────── */
  function antigravity(g, o) {
    const orange = "#F97316", brown = "#7C2D12", cream = "#FFF7ED";
    /* 제트팩 */
    frr(g, -42, -98, 17, 48, 8, brown);
    frr(g, 25, -98, 17, 48, 8, brown);
    frr(g, -40, -56, 13, 8, 3, "#5A2A10");
    frr(g, 27, -56, 13, 8, 3, "#5A2A10");
    /* 추진 불꽃 */
    if (o.float) {
      const flick = 0.75 + Math.sin((o.t || 0) * 12) * 0.25;
      const glow = g.createRadialGradient(0, -44, 2, 0, -44, 30);
      glow.addColorStop(0, "rgba(253,186,116," + (0.55 * flick).toFixed(2) + ")");
      glow.addColorStop(1, "rgba(253,186,116,0)");
      g.fillStyle = glow;
      ell(g, -34, -46, 16, 14);
      ell(g, 34, -46, 16, 14);
    }
    /* 산소 튜브 + 장갑 */
    line(g, 20, -78, 30, -70, "rgba(120,53,15,.6)", 3);
    ell(g, -31, -62, 7, 8, "#FDE68A");
    ell(g, 31, -62, 7, 8, "#FDE68A");
    /* 부츠 */
    frr(g, -24, -10, 20, 12, 5, brown);
    frr(g, 4, -10, 20, 12, 5, brown);
    /* 몸통 */
    frr(g, -28, -102, 56, 90, 24, lg(g, -28, -102, 28, -12, [[0, "#FDBA74"], [1, orange]]));
    frr(g, -13, -78, 26, 15, 6, "rgba(255,247,237,.9)");
    line(g, -13, -70, 13, -70, "rgba(249,115,22,.5)", 1.6);
    /* 헬멧 */
    ell(g, 0, -122, 25, 24, cream);
    ring(g, 0, -122, 24, 2.4, "#E7D9C8");
    ell(g, 0, -121, 16, 14, "#22304A");
    eyes(g, -5.8, 5.8, -123, 3.2, o.blink, "#FDE68A");
    smile(g, 0, -117, 4, 3.4, "#FCD34D", 1.8);
    g.beginPath(); g.arc(-7, -127, 9, Math.PI * 1.05, Math.PI * 1.65);
    g.strokeStyle = "rgba(255,255,255,.45)"; g.lineWidth = 2.6; g.stroke();
    /* 안테나 */
    line(g, 18, -142, 25, -154, "#E2E8F0", 2.2);
    ell(g, 26, -156, 3.4, 3.4, "#FCA5A5");
  }

  /* ─────────────────────────── 표 ─────────────────────────── */
  const DRAW = {
    pickle, muse, hark, keyring, dot, chatgpt, gemini, codex, antigravity
  };
  /* w·h = 캐릭터가 차지하는 상자, focus = 아이콘으로 쓸 때 확대할 얼굴 위치(로컬 y)·배율 */
  const BOX = {
    pickle: { w: 96, h: 142, focus: { y: -78, zoom: 1.42 } },
    muse: { w: 100, h: 158, focus: { y: -112, zoom: 1.5 } },
    hark: { w: 96, h: 142, focus: { y: -88, zoom: 1.5 } },
    keyring: { w: 96, h: 158, focus: { y: -82, zoom: 1.45 } },
    dot: { w: 88, h: 142, focus: { y: -80, zoom: 1.52 } },
    chatgpt: { w: 92, h: 150, focus: { y: -112, zoom: 1.5 } },
    gemini: { w: 112, h: 164, focus: { y: -118, zoom: 1.42 } },
    codex: { w: 100, h: 152, focus: { y: -116, zoom: 1.46 } },
    antigravity: { w: 110, h: 162, focus: { y: -118, zoom: 1.42 } }
  };

  function box(id) { return BOX[id] || { w: 90, h: 140 }; }

  function draw(g, id, x, y, opts) {
    const fn = DRAW[id];
    if (!fn) return;
    const o = opts || {};
    g.save();
    g.translate(x, y);
    if (o.lean) g.transform(1, 0, o.lean, 1, 0, 0);
    fn(g, o);
    g.restore();
  }

  /* ─────────────────────────── 작은 얼굴 아이콘 (data URL) ─────────────────────────── */
  const cache = {};
  function icon(id, size) {
    const key = id + "@" + size;
    if (cache[key]) return cache[key];
    const px = Math.round(size * 2);
    const canvas = document.createElement("canvas");
    canvas.width = px;
    canvas.height = px;
    const g = canvas.getContext("2d");
    const b = box(id);
    const m = 0.94;
    const focus = b.focus || { y: -b.h * 0.5, zoom: 1 };
    const scale = Math.min((px * m) / b.w, (px * m) / b.h) * focus.zoom;
    g.translate(px / 2, px / 2 - focus.y * scale);
    g.scale(scale, scale);
    draw(g, id, 0, 0, { blink: 1, still: true, float: id === "antigravity" });
    cache[key] = canvas.toDataURL("image/png");
    return cache[key];
  }

  function img(id, size, cls) {
    return '<img class="' + (cls || "face") + '" src="' + icon(id, size) + '" alt="" aria-hidden="true" />';
  }

  window.Characters = { draw, box, ids: Object.keys(DRAW), DRAW: DRAW };
  window.Faces = { url: icon, img: img };
})();
