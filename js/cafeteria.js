/* ☕ 카페테리아 — 9인이 실제로 돌아다니는 비주얼 라운지 */
(function () {
  const State = window.OfficeState;
  const U = window.U;
  const canvas = document.getElementById("cafe-canvas");
  const ctx = canvas.getContext("2d");

  const W = 1000;
  let H = 760;
  let viewScale = 1;
  let running = false;
  let spawned = false;
  let lastFrame = 0;
  let elapsed = 0;
  let scene = null;
  const chars = [];

  const SPEED = 120;
  const FONT = "'Pretendard Variable', 'Pretendard', 'Noto Sans KR', 'Noto Sans CJK KR', 'Malgun Gothic', sans-serif";
  const boxOf = (id) => (window.Characters ? window.Characters.box(id) : { w: 90, h: 140 });

  /* ─────────────────────────── helpers ─────────────────────────── */
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

  function roundRect(x, y, w, h, r) {
    const radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function ellipse(x, y, rx, ry, fill) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
    if (fill) ctx.fillStyle = fill;
    ctx.fill();
  }

  function parseColor(color) {
    if (!color) return [180, 190, 200];
    if (color[0] === "#") {
      const hex = color.slice(1);
      const full = hex.length === 3 ? hex.split("").map((c) => c + c).join("") : hex;
      return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
    }
    const match = String(color).match(/rgba?\(([^)]+)\)/);
    if (match) {
      const parts = match[1].split(",").map((v) => parseFloat(v));
      return [parts[0] || 0, parts[1] || 0, parts[2] || 0];
    }
    return [180, 190, 200];
  }

  function mix(color, target, amount) {
    const a = parseColor(color);
    const b = parseColor(target);
    return "rgb(" + Math.round(a[0] * (1 - amount) + b[0] * amount) + "," +
      Math.round(a[1] * (1 - amount) + b[1] * amount) + "," +
      Math.round(a[2] * (1 - amount) + b[2] * amount) + ")";
  }

  function linear(x0, y0, x1, y1, stops) {
    const gradient = ctx.createLinearGradient(x0, y0, x1, y1);
    stops.forEach((stop) => gradient.addColorStop(stop[0], stop[1]));
    return gradient;
  }

  function presenceOf(id) {
    return (State.cafeteria || []).find((m) => m.id === id) || null;
  }

  /* ─────────────────────────── layout ─────────────────────────── */
  function buildScene() {
    const tall = H > 980;
    const wallH = clamp(H * (tall ? 0.21 : 0.30), 240, 340);
    const floor = H - wallH;
    const f = (a) => wallH + floor * a;
    const s = {
      tall, wallH, floor,
      window: { x: 56, y: 38, w: 300, h: clamp(wallH * 0.58, 130, 196) },
      board: { x: 398, y: 52, w: 176, h: 120 },
      shelf: { x: 612, y: 62, w: 190 },
      counter: { x: 552, y: wallH - 42, w: 428, h: 26 },
      machine: { x: 872, y: wallH - 42 },
      sofa: { x: 62, y: f(tall ? 0.09 : 0.22), w: 330 },
      tableA: { x: tall ? 296 : 566, y: f(tall ? 0.40 : 0.48), r: 106 },
      tableB: { x: tall ? 690 : 268, y: f(tall ? 0.63 : 0.76), r: 96 },
      tableC: tall ? { x: 716, y: f(0.25), r: 88 } : null,
      rug: { x: tall ? 520 : 512, y: f(tall ? 0.52 : 0.52), rx: 300, ry: 160 },
      rug2: tall ? { x: 690, y: f(0.63), rx: 210, ry: 118 } : null,
      pcDesk: { x: tall ? 600 : 664, y: f(tall ? 0.88 : 0.82), w: 320, h: 22 },
      plantA: { x: 78, y: H - 56 },
      plantB: { x: 964, y: H - 78 },
      plantC: { x: 470, y: wallH + 16 },
      plantD: tall ? { x: 62, y: f(0.585) } : null,
      plantE: tall ? { x: 944, y: f(0.30) } : null,
      plantF: tall ? { x: 902, y: f(0.60) } : null,
      lamp: { x: 424, y: f(tall ? 0.30 : 0.28) },
      lamp2: tall ? { x: 232, y: f(0.665) } : null,
      shelfUnit: { x: 26, y: wallH + (tall ? 4 : 22), w: 128, h: clamp(floor * (tall ? 0.085 : 0.24), 88, 170) },
      shelfUnit2: tall ? { x: 20, y: f(0.70), w: 128, h: 150 } : null,
      sideTable: { x: tall ? 300 : 442, y: f(tall ? 0.16 : 0.34) },
      sign: { x: tall ? 916 : 886, y: f(tall ? 0.72 : 0.62) }
    };
    const seat = (x, y) => ({ x, y });
    /* 테이블 둘레 — 발이 상판 앞쪽 가장자리에 오도록 */
    const tableSeats = (t) => t ? [
      seat(t.x - t.r * 0.95, t.y + t.r * 0.52),
      seat(t.x + t.r * 0.95, t.y + t.r * 0.52),
      seat(t.x, t.y + t.r * 1.02)
    ] : [];
    s.seats = {
      sofa: [
        seat(s.sofa.x + 52, s.sofa.y + 46),
        seat(s.sofa.x + 134, s.sofa.y + 46),
        seat(s.sofa.x + 216, s.sofa.y + 46)
      ],
      tableA: tableSeats(s.tableA),
      tableB: tableSeats(s.tableB).slice(0, 2),
      tableC: tableSeats(s.tableC).slice(0, 2),
      counter: [
        seat(592, s.wallH + 86),
        seat(672, s.wallH + 86)
      ],
      machine: seat(906, s.wallH + 92),
      window: seat(s.sofa.x + 150, s.sofa.y + (tall ? 96 : 96)),
      lounge: seat(s.sofa.x + 410, s.sofa.y + (tall ? 92 : 88)),
      pc: [
        seat(s.pcDesk.x + 70, s.pcDesk.y + 56),
        seat(s.pcDesk.x + 208, s.pcDesk.y + 56)
      ],
      wander: [
        seat(470, f(0.78)), seat(340, f(0.50)), seat(740, f(0.56)),
        seat(150, f(0.52)), seat(830, f(0.34)), seat(560, f(0.24)),
        seat(600, f(0.70)), seat(210, f(0.76)), seat(860, f(0.46))
      ]
    };
    return s;
  }

  /* 모든 좌석 후보 */
  function allSpots() {
    const s = scene.seats;
    return [].concat(
      s.sofa, s.counter, [s.window, s.lounge, s.machine],
      s.tableA, s.tableB, s.tableC || [], s.pc, s.wander
    ).filter(Boolean);
  }

  /* 서로 가장 멀리 떨어진 자리부터 n개 고르기 */
  function pickSpread(list, n) {
    const pool = list.slice();
    if (!pool.length) return [];
    const chosen = [pool.shift()];
    while (chosen.length < n && pool.length) {
      let bestIndex = 0;
      let bestScore = -1;
      pool.forEach(function (spot, index) {
        let nearest = Infinity;
        chosen.forEach(function (picked) {
          const d = Math.hypot(picked.x - spot.x, picked.y - spot.y);
          if (d < nearest) nearest = d;
        });
        if (nearest > bestScore) { bestScore = nearest; bestIndex = index; }
      });
      chosen.push(pool.splice(bestIndex, 1)[0]);
    }
    return chosen;
  }

  /* 바닥을 위·중간·아래로 나눠 고르게 앉힌다 */
  function spawnSpots(n) {
    const all = allSpots();
    const rows = n <= 4 ? 2 : 3;
    const top = scene.wallH + 40;
    const bottom = H - 70;
    const rowH = (bottom - top) / rows;
    const picked = [];
    for (let r = 0; r < rows && picked.length < n; r++) {
      const lo = top + rowH * r;
      const hi = lo + rowH;
      let band = all.filter(function (spot) { return spot.y >= lo - 44 && spot.y < hi + 44; });
      band = band.filter(function (spot) { return picked.indexOf(spot) < 0; });
      if (!band.length) band = all.filter(function (spot) { return picked.indexOf(spot) < 0; });
      const need = Math.ceil((n - picked.length) / (rows - r));
      pickSpread(band, need).forEach(function (spot) { picked.push(spot); });
    }
    if (picked.length < n) {
      pickSpread(all.filter(function (spot) { return picked.indexOf(spot) < 0; }), n - picked.length)
        .forEach(function (spot) { picked.push(spot); });
    }
    return picked.slice(0, n);
  }

  /* ─────────────────────────── characters ─────────────────────────── */
  function spawn() {
    chars.length = 0;
    spawned = true;
    const s = scene.seats;
    const spots = spawnSpots(window.MEMBERS.length);
    window.MEMBERS.forEach(function (member, index) {
      const presence = presenceOf(member.id);
      const offline = presence && presence.presence_state === "pc_offline";
      const standby = presence && presence.presence_state === "api_standby";
      let spot = spots[index % spots.length];
      if (offline) spot = s.pc[index % s.pc.length];
      else if (standby) spot = { x: s.lounge.x + (index % 2) * 46, y: s.lounge.y + (index % 2) * 10 };
      chars.push({
        id: member.id, x: spot.x, y: spot.y, tx: null, ty: null,
        home: { x: spot.x, y: spot.y },
        moving: false, wait: 2 + Math.random() * 6,
        phase: Math.random() * 6.28, facing: 1,
        dim: offline ? 0.45 : 1
      });
    });
  }

  /* 상태에 어울리는 자리로, 지금 자리에서 너무 멀지 않게 옮긴다
     — 캐릭터들이 서로 몰리지 않고 방 전체에 고르게 흘어져 있도록. */
  function pickTarget(c) {
    const presence = presenceOf(c.id);
    const status = presence ? presence.status : "idle";
    const s = scene.seats;
    const spotOf = (o) => ({ x: o.tx !== null && o.tx !== undefined ? o.tx : o.x, y: o.ty !== null && o.ty !== undefined ? o.ty : o.y });
    const others = chars.filter((other) => other !== c).map(spotOf);

    const pools = {
      coffee: [s.machine].concat(s.counter, [s.machine]),
      resting: s.sofa,
      working: s.pc.concat([s.tableA[2]]),
      thinking: [s.window, s.lounge],
      chatting: s.tableB.concat(s.tableC || [], s.tableA.slice(0, 2)),
      idle: s.wander
    };
    const pool = (pools[status] || pools.idle).filter(Boolean);
    let candidates = pool.concat(s.wander, s.tableA, s.tableB, s.tableC || [], s.sofa, s.counter, s.pc, [s.window, s.lounge])
      .filter(Boolean);
    /* 자기 자리 근처에서만 움직여 방 전체에 사람이 고르게 남게 한다 */
    if (c.home) {
      const near = candidates.filter(function (spot) {
        return Math.hypot(spot.x - c.home.x, spot.y - c.home.y) < 430;
      });
      if (near.length) candidates = near;
    }

    let best = pool[0] || candidates[0];
    let bestScore = -1e9;
    candidates.forEach(function (spot) {
      const dist = Math.hypot(spot.x - c.x, spot.y - c.y);
      const homeDist = c.home ? Math.hypot(spot.x - c.home.x, spot.y - c.home.y) : 0;
      let crowd = 0;
      let nearest = 9999;
      others.forEach(function (other) {
        const d = Math.hypot(other.x - spot.x, other.y - spot.y);
        if (d < 120) crowd += 1;
        if (d < nearest) nearest = d;
      });
      const inPool = pool.indexOf(spot) >= 0;
      const score = (inPool ? 240 : 0) - dist * 0.45 - homeDist * 0.55 - crowd * 420 + Math.min(nearest, 200) * 0.35;
      if (score > bestScore) { bestScore = score; best = spot; }
    });

    c.tx = clamp(best.x + (Math.random() - 0.5) * 14, 80, W - 80);
    c.ty = clamp(best.y + (Math.random() - 0.5) * 10, scene.wallH + 62, H - 44);
  }

  /* ─────────────────────────── update ─────────────────────────── */
  function update(dt) {
    elapsed += dt;
    chars.forEach(function (c) {
      const presence = presenceOf(c.id);
      const offline = presence && presence.presence_state === "pc_offline";
      const standby = presence && presence.presence_state === "api_standby";
      c.dim += ((offline ? 0.45 : 1) - c.dim) * Math.min(1, dt * 3);

      if (offline) {
        const index = window.MEMBERS.findIndex((m) => m.id === c.id);
        const seat = scene.seats.pc[index % scene.seats.pc.length];
        if (Math.abs(c.x - seat.x) > 4 || Math.abs(c.y - seat.y) > 4) { c.tx = seat.x; c.ty = seat.y; }
      }
      if (standby && c.tx === null) {
        const index = window.MEMBERS.findIndex((m) => m.id === c.id);
        const spot = { x: scene.seats.lounge.x + (index % 2) * 46, y: scene.seats.lounge.y + (index % 2) * 10 };
        if (Math.abs(c.x - spot.x) > 6 || Math.abs(c.y - spot.y) > 6) { c.tx = spot.x; c.ty = spot.y; }
      }

      if (c.tx !== null && c.ty !== null) {
        const dx = c.tx - c.x;
        const dy = c.ty - c.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        if (distance < 3) {
          c.x = c.tx; c.y = c.ty;
          c.tx = null; c.ty = null;
          c.moving = false;
          c.wait = 6 + Math.random() * 10;
        } else {
          const step = Math.min(distance, SPEED * dt);
          c.x += (dx / distance) * step;
          c.y += (dy / distance) * step;
          c.moving = true;
          if (Math.abs(dx) > 2) c.facing = dx > 0 ? 1 : -1;
        }
      } else {
        c.moving = false;
        c.wait -= dt;
        if (c.wait <= 0 && !offline && !standby) pickTarget(c);
      }
    });

    // 서로 겹치지 않게 살짝 밀어낸다
    const gap = 104;
    for (let i = 0; i < chars.length; i++) {
      for (let j = i + 1; j < chars.length; j++) {
        const a = chars[i];
        const b = chars[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        if (distance > 0.1 && distance < gap) {
          const push = (gap - distance) * 0.5;
          const nx = dx / distance;
          const ny = dy / distance;
          a.x -= nx * push * 0.5; b.x += nx * push * 0.5;
          a.y -= ny * push * 0.24; b.y += ny * push * 0.24;
        }
      }
    }
  }

  /* ─────────────────────────── room ─────────────────────────── */
  function drawWall() {
    const wallH = scene.wallH;
    ctx.fillStyle = linear(0, 0, 0, wallH, [[0, "#FCF4E8"], [1, "#EFDFC9"]]);
    ctx.fillRect(0, 0, W, wallH);
    ctx.strokeStyle = "rgba(190,160,120,.09)";
    ctx.lineWidth = 2;
    for (let x = 26; x < W; x += 50) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, wallH - 52); ctx.stroke();
    }
    // 걸레받이
    ctx.fillStyle = "#EAD6B9";
    ctx.fillRect(0, wallH - 52, W, 52);
    ctx.fillStyle = "rgba(160,120,80,.16)";
    ctx.fillRect(0, wallH - 54, W, 3);
    ctx.fillStyle = "#D7BC97";
    ctx.fillRect(0, wallH - 10, W, 10);
  }

  function drawFloor() {
    const top = scene.wallH;
    ctx.fillStyle = linear(0, top, 0, H, [[0, "#E8D3B2"], [0.6, "#D8B994"], [1, "#C7A379"]]);
    ctx.fillRect(0, top, W, H - top);
    ctx.strokeStyle = "rgba(150,112,74,.14)";
    ctx.lineWidth = 1.5;
    for (let y = top + 30; y < H; y += 46) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    ctx.strokeStyle = "rgba(150,112,74,.09)";
    for (let row = 0, y = top + 30; y < H; y += 46, row++) {
      for (let x = (row % 2) * 110; x < W; x += 220) {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 46); ctx.stroke();
      }
    }
    const glow = ctx.createRadialGradient(210, scene.wallH + 40, 30, 210, scene.wallH + 60, 460);
    glow.addColorStop(0, "rgba(255,247,222,.5)");
    glow.addColorStop(1, "rgba(255,247,222,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, scene.wallH, W, H - scene.wallH);
  }

  function drawRug(rugOpt) {
    const rug = rugOpt || scene.rug;
    const rx = rug.r ? rug.r : rug.rx;
    const ry = rug.r ? rug.r * 0.52 : rug.ry;
    ctx.save();
    ellipse(rug.x, rug.y, rx, ry, "rgba(176,110,76,.30)");
    ctx.strokeStyle = "rgba(255,240,222,.5)";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(rug.x, rug.y, Math.max(10, rx - 18), Math.max(8, ry - 14), 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "rgba(120,70,45,.14)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(rug.x, rug.y, Math.max(8, rx - 46), Math.max(6, ry - 36), 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  function drawWindow() {
    const win = scene.window;
    ctx.save();
    ctx.shadowColor = "rgba(120,90,50,.25)";
    ctx.shadowBlur = 18;
    ctx.fillStyle = "#FFF9F0";
    roundRect(win.x - 12, win.y - 12, win.w + 24, win.h + 24, 16);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = linear(win.x, win.y, win.x, win.y + win.h, [[0, "#BFE4FF"], [0.62, "#E5F5FF"], [1, "#FAFDFF"]]);
    roundRect(win.x, win.y, win.w, win.h, 10); ctx.fill();

    const sun = ctx.createRadialGradient(win.x + win.w * 0.74, win.y + win.h * 0.30, 4, win.x + win.w * 0.74, win.y + win.h * 0.30, 54);
    sun.addColorStop(0, "rgba(255,238,176,.95)");
    sun.addColorStop(1, "rgba(255,238,176,0)");
    ctx.fillStyle = sun;
    ctx.fillRect(win.x, win.y, win.w, win.h);

    ctx.fillStyle = "rgba(255,255,255,.92)";
    [[0.24, 0.36, 38], [0.31, 0.31, 26], [0.55, 0.62, 30], [0.60, 0.57, 21]].forEach(function (cloud) {
      ellipse(win.x + win.w * cloud[0], win.y + win.h * cloud[1], cloud[2], cloud[2] * 0.6);
    });

    ctx.strokeStyle = "#FFFDF8";
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(win.x + win.w / 2, win.y); ctx.lineTo(win.x + win.w / 2, win.y + win.h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(win.x, win.y + win.h * 0.56); ctx.lineTo(win.x + win.w, win.y + win.h * 0.56); ctx.stroke();
    ctx.strokeStyle = "#E0CBAC";
    ctx.lineWidth = 4;
    roundRect(win.x, win.y, win.w, win.h, 10); ctx.stroke();

    // 창턱 + 화분
    ctx.fillStyle = "#E4D0B2";
    roundRect(win.x - 16, win.y + win.h + 6, win.w + 32, 12, 5); ctx.fill();
    ctx.fillStyle = "#C98A5E";
    roundRect(win.x + 20, win.y + win.h - 6, 46, 24, 6); ctx.fill();
    ctx.fillStyle = "#4E8F63";
    for (let i = 0; i < 6; i++) {
      ellipse(win.x + 30 + i * 7, win.y + win.h - 12 - (i % 2) * 8, 8, 14);
    }
  }

  function drawBoard() {
    const board = scene.board;
    ctx.fillStyle = "#2E3A33";
    roundRect(board.x, board.y, board.w, board.h, 10); ctx.fill();
    ctx.strokeStyle = "#8C6A45";
    ctx.lineWidth = 5;
    roundRect(board.x - 5, board.y - 5, board.w + 10, board.h + 10, 13); ctx.stroke();
    ctx.fillStyle = "#F3E6CE";
    ctx.font = "800 27px " + FONT;
    ctx.textAlign = "center";
    ctx.fillText("CAFÉ AI", board.x + board.w / 2, board.y + 40);
    ctx.fillStyle = "rgba(243,230,206,.75)";
    ctx.font = "500 13px " + FONT;
    ctx.fillText("espresso · latte · matcha", board.x + board.w / 2, board.y + 64);
    ctx.strokeStyle = "rgba(243,230,206,.3)";
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      const y = board.y + 82 + i * 10;
      ctx.beginPath(); ctx.moveTo(board.x + 24, y); ctx.lineTo(board.x + board.w - 24, y); ctx.stroke();
    }
    ctx.textAlign = "left";
  }

  function drawShelfUnit(unit) {
    const u = unit || scene.shelfUnit;
    ellipse(u.x + u.w / 2, u.y + u.h + 8, u.w / 2, 12, "rgba(110,80,50,.16)");
    ctx.fillStyle = linear(u.x, u.y, u.x, u.y + u.h, [[0, "#A8764C"], [1, "#8A5C38"]]);
    roundRect(u.x, u.y, u.w, u.h, 8); ctx.fill();
    ctx.strokeStyle = "rgba(70,45,28,.3)";
    ctx.lineWidth = 2;
    roundRect(u.x, u.y, u.w, u.h, 8); ctx.stroke();
    for (let row = 0; row < 3; row++) {
      const y = u.y + 44 + row * 46;
      ctx.fillStyle = "rgba(60,40,25,.35)";
      ctx.fillRect(u.x + 8, y, u.w - 16, 4);
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = ["#C1663F", "#3F7A6B", "#D9B36C", "#7A5B8E"][(i + row) % 4];
        const bh = 24 + ((i * 7 + row * 5) % 10);
        ctx.fillRect(u.x + 16 + i * 27, y - bh, 19, bh);
        ctx.fillStyle = "rgba(255,255,255,.18)";
        ctx.fillRect(u.x + 16 + i * 27, y - bh, 4, bh);
      }
    }
    // 화분 하나
    ctx.fillStyle = "#D08C5C";
    roundRect(u.x + u.w - 40, u.y - 6, 32, 26, 5); ctx.fill();
    ctx.fillStyle = "#4C8E62";
    for (let i = 0; i < 4; i++) ellipse(u.x + u.w - 34 + i * 7, u.y - 12 - (i % 2) * 7, 6, 11);
  }

  function drawCoatRack() {
    const x = 512;
    const y = scene.wallH + 44;
    ctx.strokeStyle = "#6B4A32";
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 118); ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x - 26, y - 84); ctx.lineTo(x + 26, y - 84); ctx.stroke();
    ellipse(x, y + 2, 22, 7, "#5C4A38");
    // 가방 + 목도리
    ctx.fillStyle = "#C1663F";
    roundRect(x + 20, y - 92, 26, 34, 6); ctx.fill();
    ctx.strokeStyle = "#C1663F";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x + 33, y - 92, 10, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = "#6E9C8C";
    roundRect(x - 34, y - 96, 14, 52, 6); ctx.fill();
  }

  function drawSideTable() {
    const t = scene.sideTable;
    ellipse(t.x, t.y + 26, 34, 10, "rgba(105,72,44,.18)");
    ctx.fillStyle = "#6F4E33";
    roundRect(t.x - 4, t.y, 8, 28, 3); ctx.fill();
    ellipse(t.x, t.y + 28, 20, 7, "#7C583A");
    ellipse(t.x, t.y, 40, 20, linear(t.x - 40, t.y - 10, t.x + 40, t.y + 10, [[0, "#D8AC7B"], [1, "#A9764A"]]));
    // 꽃병
    ctx.fillStyle = "#E9DFD2";
    roundRect(t.x - 8, t.y - 30, 16, 24, 5); ctx.fill();
    ctx.strokeStyle = "#5F8F63";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(t.x, t.y - 30); ctx.lineTo(t.x - 6, t.y - 44); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(t.x, t.y - 30); ctx.lineTo(t.x + 7, t.y - 42); ctx.stroke();
    ctx.fillStyle = "#E58A9B";
    ellipse(t.x - 7, t.y - 46, 6, 5);
    ellipse(t.x + 8, t.y - 44, 5, 4);
  }

  function drawSign() {
    const s = scene.sign;
    ellipse(s.x, s.y + 34, 40, 9, "rgba(105,72,44,.18)");
    ctx.strokeStyle = "#7A563C";
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(s.x - 24, s.y - 34); ctx.lineTo(s.x - 30, s.y + 34); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s.x + 24, s.y - 34); ctx.lineTo(s.x + 30, s.y + 34); ctx.stroke();
    ctx.fillStyle = "#2E3A33";
    roundRect(s.x - 34, s.y - 62, 68, 46, 6); ctx.fill();
    ctx.strokeStyle = "#8C6A45";
    ctx.lineWidth = 4;
    roundRect(s.x - 36, s.y - 64, 72, 50, 8); ctx.stroke();
    ctx.fillStyle = "#F3E6CE";
    ctx.font = "800 15px " + FONT;
    ctx.textAlign = "center";
    ctx.fillText("OPEN", s.x, s.y - 40);
    ctx.font = "600 9px " + FONT;
    ctx.fillText("9:00 – 22:00", s.x, s.y - 24);
    ctx.textAlign = "left";
  }

  function drawShelf() {
    const shelf = scene.shelf;
    ctx.fillStyle = "#B4885A";
    roundRect(shelf.x, shelf.y + 30, shelf.w, 10, 4); ctx.fill();
    for (let i = 0; i < 4; i++) {
      const x = shelf.x + 22 + i * 44;
      ctx.fillStyle = ["#F6F1E7", "#EAD9C4", "#F6F1E7", "#D9C3A6"][i];
      roundRect(x, shelf.y + 6, 22, 24, 5); ctx.fill();
      ctx.strokeStyle = "rgba(140,105,70,.28)";
      ctx.lineWidth = 1.5;
      roundRect(x, shelf.y + 6, 22, 24, 5); ctx.stroke();
    }
    // 벽시계
    ctx.fillStyle = "#FFFDF8";
    ellipse(540, 128, 26, 26, "#FFFDF8");
    ctx.strokeStyle = "#B4885A";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(540, 128, 26, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "#5C4A38";
    ctx.lineWidth = 3;
    const t = elapsed * 0.05;
    ctx.beginPath(); ctx.moveTo(540, 128); ctx.lineTo(540 + Math.sin(t) * 14, 128 - Math.cos(t) * 14); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(540, 128); ctx.lineTo(540 + Math.sin(t * 6) * 18, 128 - Math.cos(t * 6) * 18); ctx.stroke();
  }

  function drawCounter() {
    const counter = scene.counter;
    ctx.fillStyle = "rgba(120,84,52,.16)";
    roundRect(counter.x + 6, counter.y + 24, counter.w, scene.wallH + 34 - counter.y, 6); ctx.fill();
    ctx.fillStyle = linear(counter.x, counter.y, counter.x, counter.y + counter.h, [[0, "#D8AC7B"], [1, "#BC8C59"]]);
    roundRect(counter.x, counter.y, counter.w, counter.h, 7); ctx.fill();
    ctx.fillStyle = linear(0, counter.y + counter.h, 0, scene.wallH + 30, [[0, "#A9764A"], [1, "#8F5F3A"]]);
    ctx.fillRect(counter.x + 8, counter.y + counter.h, counter.w - 16, scene.wallH + 30 - counter.y - counter.h);
    ctx.strokeStyle = "rgba(80,52,30,.22)";
    ctx.lineWidth = 2;
    for (let x = counter.x + 52; x < counter.x + counter.w; x += 66) {
      ctx.beginPath(); ctx.moveTo(x, counter.y + counter.h); ctx.lineTo(x, scene.wallH + 26); ctx.stroke();
    }
    for (let i = 0; i < 4; i++) {
      const x = counter.x + 34 + i * 28;
      ctx.fillStyle = "#FBF7F0";
      roundRect(x, counter.y - 16, 17, 16, 4); ctx.fill();
      ctx.strokeStyle = "rgba(140,105,70,.3)";
      ctx.lineWidth = 1.2;
      roundRect(x, counter.y - 16, 17, 16, 4); ctx.stroke();
    }
    scene.seats.counter.forEach(function (seat) { drawStool(seat.x, seat.y - 6); });
  }

  function drawStool(x, y) {
    ctx.fillStyle = "rgba(90,60,35,.16)";
    ellipse(x, y + 6, 26, 8);
    ctx.fillStyle = "#6B4B33";
    roundRect(x - 4, y - 40, 8, 44, 4); ctx.fill();
    ctx.fillStyle = linear(x - 26, y - 48, x + 26, y - 30, [[0, "#C08B5B"], [1, "#9C6B41"]]);
    ellipse(x, y - 44, 28, 11, linear(x - 26, y - 48, x + 26, y - 30, [[0, "#C08B5B"], [1, "#9C6B41"]]));
    ctx.fillStyle = "rgba(255,255,255,.2)";
    ellipse(x - 8, y - 47, 11, 4);
  }

  function drawEspresso() {
    const m = scene.machine;
    const x = m.x;
    const y = m.y;
    ctx.save();
    ctx.shadowColor = "rgba(80,60,40,.3)";
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 5;
    ctx.fillStyle = linear(x - 44, y - 92, x + 44, y, [[0, "#EDF1F4"], [0.5, "#C6CED5"], [1, "#9CA6AF"]]);
    roundRect(x - 44, y - 92, 88, 92, 10); ctx.fill();
    ctx.restore();

    ctx.fillStyle = "#8E99A2";
    roundRect(x - 44, y - 96, 88, 8, 4); ctx.fill();
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = "#FDF8F0";
      roundRect(x - 30 + i * 22, y - 112, 15, 14, 3); ctx.fill();
    }
    ctx.fillStyle = "#2C343B";
    ellipse(x - 22, y - 60, 12, 12, "#2C343B");
    ctx.strokeStyle = "#E3EAEF"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - 22, y - 60); ctx.lineTo(x - 15, y - 67); ctx.stroke();
    ctx.fillStyle = "#5C666E";
    roundRect(x + 6, y - 50, 28, 28, 5); ctx.fill();
    ctx.fillStyle = "#3A4248";
    roundRect(x + 17, y - 22, 8, 14, 3); ctx.fill();
    ctx.fillStyle = "#7A4B2A";
    roundRect(x, y - 16, 22, 6, 3); ctx.fill();
    ctx.strokeStyle = "#B7C0C7"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x + 38, y - 32); ctx.lineTo(x + 45, y - 4); ctx.stroke();
    ctx.fillStyle = "#D9534F";
    ellipse(x - 22, y - 82, 3.6, 3.6);
    for (let i = 0; i < 3; i++) {
      const t = elapsed * 0.8 + i * 1.4;
      const offset = Math.sin(t) * 7;
      const height = 26 + ((elapsed * 20 + i * 16) % 36);
      ctx.strokeStyle = "rgba(255,255,255,.32)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + 22 + offset * 0.4, y - 26);
      ctx.quadraticCurveTo(x + 14 + offset, y - 26 - height * 0.5, x + 22 + offset * 1.4, y - 26 - height);
      ctx.stroke();
    }
  }

  function drawSofa() {
    const sofa = scene.sofa;
    const x = sofa.x;
    const y = sofa.y;
    ellipse(x + sofa.w / 2, y + 44, sofa.w / 2 + 8, 20, "rgba(110,80,50,.18)");
    // 등받이
    ctx.fillStyle = linear(0, y - 74, 0, y, [[0, "#74A493"], [1, "#4E7A6B"]]);
    roundRect(x, y - 76, sofa.w, 82, 22); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.14)";
    roundRect(x + 16, y - 66, sofa.w - 32, 26, 12); ctx.fill();
    // 쿠션
    [0, 1, 2].forEach(function (i) {
      ctx.fillStyle = i === 1 ? "#7FB0A0" : "#76A796";
      roundRect(x + 22 + i * (sofa.w - 44) / 3, y - 46, (sofa.w - 58) / 3, 34, 14); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.16)";
      ctx.lineWidth = 2;
      roundRect(x + 22 + i * (sofa.w - 44) / 3, y - 46, (sofa.w - 58) / 3, 34, 14); ctx.stroke();
    });
    // 시트
    ctx.fillStyle = "#577F70";
    roundRect(x + 8, y - 6, sofa.w - 16, 34, 14); ctx.fill();
    // 팔걸이
    ctx.fillStyle = "#4B7263";
    roundRect(x - 12, y - 52, 28, 82, 14); ctx.fill();
    roundRect(x + sofa.w - 16, y - 52, 28, 82, 14); ctx.fill();
    // 다리
    ctx.fillStyle = "#6B4A32";
    roundRect(x + 18, y + 30, 10, 16, 4); ctx.fill();
    roundRect(x + sofa.w - 28, y + 30, 10, 16, 4); ctx.fill();
    // 담요
    ctx.fillStyle = "rgba(248,234,210,.92)";
    ctx.beginPath();
    ctx.moveTo(x + sofa.w - 96, y - 34);
    ctx.quadraticCurveTo(x + sofa.w - 42, y - 6, x + sofa.w - 66, y + 26);
    ctx.lineTo(x + sofa.w - 118, y + 18);
    ctx.quadraticCurveTo(x + sofa.w - 122, y - 12, x + sofa.w - 96, y - 34);
    ctx.fill();
  }

  function drawTable(table) {
    const r = table.r;
    ellipse(table.x, table.y + r * 0.78, r + 8, r * 0.3, "rgba(105,72,44,.20)");
    // 기둥
    ctx.fillStyle = "#6F4E33";
    roundRect(table.x - 8, table.y, 16, r * 0.82, 5); ctx.fill();
    ctx.fillStyle = "#7C583A";
    ellipse(table.x, table.y + r * 0.8, r * 0.38, r * 0.13);
    // 상판
    ellipse(table.x, table.y, r, r * 0.52,
      linear(table.x - r, table.y - r * 0.4, table.x + r, table.y + r * 0.4,
        [[0, "#C9915C"], [0.55, "#B27A47"], [1, "#97633A"]]));
    ctx.strokeStyle = "rgba(90,58,32,.35)";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(table.x, table.y, r - 2, r * 0.52 - 2, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "rgba(255,240,215,.35)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(table.x, table.y, r - 14, r * 0.52 - 10, 0, 0, Math.PI * 2); ctx.stroke();

    // 컵 + 접시
    [[-0.44, -0.06], [0.40, 0.12]].forEach(function (pos) {
      const cx = table.x + r * pos[0];
      const cy = table.y + r * pos[1];
      ctx.fillStyle = "rgba(255,255,255,.55)";
      ellipse(cx, cy + 4, 16, 6);
      ctx.fillStyle = "#FDF9F2";
      roundRect(cx - 11, cy - 12, 22, 16, 4); ctx.fill();
      ctx.fillStyle = "#C98A5E";
      ellipse(cx, cy - 10, 9, 4);
      ctx.strokeStyle = "#CBB79C"; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(cx + 12, cy - 5, 6, -Math.PI / 2, Math.PI / 2); ctx.stroke();
    });
  }

  function drawPlant(plant, scale) {
    ctx.save();
    ctx.translate(plant.x, plant.y);
    ctx.scale(scale, scale);
    ellipse(0, 10, 28, 9, "rgba(110,80,50,.18)");
    ctx.fillStyle = linear(-22, -20, 22, 12, [[0, "#D4905E"], [1, "#A9663C"]]);
    ctx.beginPath();
    ctx.moveTo(-22, -20); ctx.lineTo(22, -20); ctx.lineTo(15, 10); ctx.lineTo(-15, 10); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#B0703F";
    roundRect(-24, -25, 48, 9, 4); ctx.fill();
    [[-16, -52, -0.5], [0, -66, 0], [16, -52, 0.5], [-9, -80, -0.25], [11, -84, 0.3]].forEach(function (leaf, index) {
      ctx.save();
      ctx.translate(leaf[0], leaf[1]);
      ctx.rotate(leaf[2]);
      ctx.fillStyle = index % 2 ? "#4C8E62" : "#3C7A50";
      ctx.beginPath(); ctx.ellipse(0, 0, 12, 25, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
    ctx.restore();
  }

  function drawLamp(lampOpt) {
    const lamp = lampOpt || scene.lamp;
    ctx.fillStyle = "#6B5A48";
    roundRect(lamp.x - 3, lamp.y - 120, 6, 122, 3); ctx.fill();
    ellipse(lamp.x, lamp.y + 2, 20, 7, "#5C4A38");
    ctx.fillStyle = "rgba(255,240,200,.95)";
    ctx.beginPath();
    ctx.moveTo(lamp.x - 26, lamp.y - 118);
    ctx.lineTo(lamp.x + 26, lamp.y - 118);
    ctx.lineTo(lamp.x + 16, lamp.y - 148);
    ctx.lineTo(lamp.x - 16, lamp.y - 148);
    ctx.closePath();
    ctx.fill();
    const glow = ctx.createRadialGradient(lamp.x, lamp.y - 130, 4, lamp.x, lamp.y - 130, 90);
    glow.addColorStop(0, "rgba(255,238,190,.35)");
    glow.addColorStop(1, "rgba(255,238,190,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(lamp.x, lamp.y - 130, 90, 0, Math.PI * 2); ctx.fill();
  }

  function drawPcDesk() {
    const desk = scene.pcDesk;
    ellipse(desk.x + desk.w / 2, desk.y + desk.h + 46, desk.w / 2, 18, "rgba(80,50,30,.20)");
    ctx.fillStyle = linear(0, desk.y, 0, desk.y + desk.h + 40, [[0, "#7A563C"], [1, "#5A3E2A"]]);
    roundRect(desk.x, desk.y, desk.w, desk.h, 7); ctx.fill();
    ctx.fillStyle = "#4E3524";
    roundRect(desk.x + 22, desk.y + desk.h, 14, 50, 4); ctx.fill();
    roundRect(desk.x + desk.w - 36, desk.y + desk.h, 14, 50, 4); ctx.fill();

    [0, 1].forEach(function (i) {
      const mx = desk.x + 40 + i * 126;
      const my = desk.y - 104;
      ctx.fillStyle = "#1E2530";
      roundRect(mx, my, 108, 70, 9); ctx.fill();
      ctx.fillStyle = i === 0 ? "#152438" : "#1B2A44";
      roundRect(mx + 6, my + 6, 96, 58, 5); ctx.fill();
      const colors = ["#6366F1", "#38BDF8", "#34D399", "#FBBF24"];
      for (let line = 0; line < 5; line++) {
        ctx.fillStyle = colors[(line + i) % colors.length];
        ctx.globalAlpha = 0.72;
        const width = 28 + ((line * 15 + i * 9) % 44);
        ctx.fillRect(mx + 14, my + 16 + line * 10, width, 3);
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = "#39424E";
      roundRect(mx + 44, my + 70, 18, 16, 3); ctx.fill();
      roundRect(mx + 28, my + 86, 50, 7, 3); ctx.fill();
    });

    ctx.fillStyle = "#D9DEE4";
    roundRect(desk.x + 96, desk.y - 14, 124, 14, 3); ctx.fill();
    ctx.fillStyle = "#B9C1C9";
    for (let i = 0; i < 10; i++) ctx.fillRect(desk.x + 102 + i * 12, desk.y - 11, 8, 4);

    ctx.fillStyle = "rgba(30,37,48,.85)";
    roundRect(desk.x + desk.w - 92, desk.y - 146, 84, 26, 9); ctx.fill();
    ctx.fillStyle = "#F6E7C8";
    ctx.font = "700 13px " + FONT;
    ctx.textAlign = "center";
    ctx.fillText("PC ZONE", desk.x + desk.w - 50, desk.y - 128);
    ctx.textAlign = "left";

    /* PC 좌석 의자 */
    scene.seats.pc.forEach(function (seat) {
      ctx.fillStyle = "rgba(50,40,30,.13)";
      ellipse(seat.x, seat.y + 4, 30, 8);
      ctx.fillStyle = "#3F3A56";
      roundRect(seat.x - 3, seat.y - 26, 6, 28, 3); ctx.fill();
      roundRect(seat.x - 24, seat.y - 36, 48, 12, 6); ctx.fill();
      roundRect(seat.x - 22, seat.y - 78, 44, 13, 6); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.12)";
      roundRect(seat.x - 20, seat.y - 33, 40, 5, 3); ctx.fill();
    });
  }

  /* ─────────────────────────── characters ─────────────────────────── */
  function drawCharacter(c) {
    const member = window.MEMBER_MAP[c.id];
    if (!member || !window.Characters) return;
    const presence = presenceOf(c.id);
    const status = presence ? presence.status : "idle";
    const offline = presence && presence.presence_state === "pc_offline";
    const standby = presence && presence.presence_state === "api_standby";
    const box = boxOf(c.id);

    const walk = c.moving ? Math.abs(Math.sin(elapsed * 9 + c.phase)) * 5 : 0;
    const idle = Math.sin(elapsed * 1.8 + c.phase) * 1.4;
    const floating = c.id === "antigravity";
    const lift = floating ? 18 + Math.sin(elapsed * 1.5 + c.phase) * 5 : 0;
    const bob = walk + idle;
    const x = c.x;
    const y = c.y - bob - lift;
    const blink = Math.sin(elapsed * 1.3 + c.phase * 3) > 0.96 ? 0.15 : 1;
    const lean = c.moving ? (c.facing > 0 ? 0.07 : -0.07) : 0;
    const sitting = c.id === "codex" && scene && scene.seats.pc.some(function (spot) {
      return Math.abs(c.x - spot.x) < 46 && Math.abs(c.y - spot.y) < 34;
    });

    ctx.save();
    ctx.globalAlpha = c.dim;

    /* 바닥 그림자 */
    ctx.save();
    ctx.globalAlpha = c.dim * (floating ? 0.10 : 0.16);
    ellipse(x, c.y + 3, floating ? 24 : 30, 8, "rgb(90,62,35)");
    ctx.restore();

    window.Characters.draw(ctx, c.id, x, y, {
      blink, lean, float: floating, t: elapsed, sitting
    });

    /* 상태 소품 — 커피 */
    if (status === "coffee" && !offline && !standby) {
      const cupX = x + box.w / 2 - 10;
      const cupY = y - box.h * 0.50;
      ctx.fillStyle = "#FDF9F2";
      roundRect(cupX, cupY, 22, 20, 5); ctx.fill();
      ctx.fillStyle = "#C98A5E";
      ellipse(cupX + 11, cupY + 2, 9, 4);
      ctx.strokeStyle = "#CBB79C"; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(cupX + 23, cupY + 10, 6, -Math.PI / 2, Math.PI / 2); ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,.75)";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cupX + 11, cupY - 4);
      ctx.quadraticCurveTo(cupX + 17, cupY - 14, cupX + 8, cupY - 22);
      ctx.stroke();
    }
    /* 상태 소품 — 잠 */
    if (status === "resting" && !offline) {
      const rise = (elapsed * 18) % 24;
      ctx.fillStyle = "rgba(255,255,255,.85)";
      ctx.font = "700 18px " + FONT;
      ctx.fillText("z", x + box.w * 0.34, y - box.h - 6 - rise);
      ctx.font = "700 12px " + FONT;
      ctx.fillText("z", x + box.w * 0.34 + 15, y - box.h - 22 - rise * 0.7);
    }
    if (standby || offline) {
      ctx.strokeStyle = standby ? "rgba(96,165,250,.85)" : "rgba(140,158,175,.7)";
      ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 7]);
      roundRect(x - box.w / 2 - 7, y - box.h - 6, box.w + 14, box.h + 10, 30);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  function bubbleText(presence) {
    if (!presence) return null;
    if (presence.presence_state === "pc_offline") return "PC 꺼짐";
    if (presence.presence_state === "api_standby") return "API 대기";
    if (presence.mood_text) return presence.mood_text;
    if (presence.status === "coffee") return "커피 한 잔";
    if (presence.status === "resting") return "잠깐 쉬는 중";
    if (presence.status === "thinking") return "생각 중…";
    if (presence.status === "working") return "작업 중";
    if (presence.status === "chatting") return "이야기 중";
    return null;
  }

  function drawBubble(c, allowed) {
    if (allowed && !allowed.has(c.id)) return;
    const presence = presenceOf(c.id);
    const member = window.MEMBER_MAP[c.id];
    const text = bubbleText(presence);
    if (!text) return;

    ctx.font = "700 14px " + FONT;
    const maxWidth = 190;
    const words = String(text).split(" ");
    const lines = [];
    let line = "";
    words.forEach(function (word) {
      const test = line ? line + " " + word : word;
      if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = word; }
      else line = test;
    });
    if (line) lines.push(line);

    const lineHeight = 19;
    const padding = 11;
    let width = 0;
    lines.forEach((l) => { width = Math.max(width, ctx.measureText(l).width); });
    width += padding * 2;
    const height = lines.length * lineHeight + padding * 2 - 4;
    const box = boxOf(c.id);
    const lift = c.id === "antigravity" ? 18 : 0;
    let bx = c.x - width / 2;
    let by = c.y - lift - box.h - height - 4 + Math.sin(elapsed * 1.6 + c.phase) * 2;
    bx = clamp(bx, 8, W - width - 8);
    by = Math.max(8, by);

    const color = presence.presence_state === "pc_offline" ? "#94A3B8"
      : presence.presence_state === "api_standby" ? "#3B82F6" : member.color;

    ctx.save();
    ctx.shadowColor = "rgba(60,40,20,.18)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = "rgba(255,255,255,.97)";
    roundRect(bx, by, width, height, 14); ctx.fill();
    ctx.restore();

    ctx.strokeStyle = color;
    ctx.lineWidth = 1.8;
    ctx.globalAlpha = 0.6;
    roundRect(bx, by, width, height, 14); ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.fillStyle = "rgba(255,255,255,.97)";
    ctx.beginPath();
    ctx.moveTo(clamp(c.x - 7, bx + 10, bx + width - 22), by + height - 1);
    ctx.lineTo(clamp(c.x + 7, bx + 26, bx + width - 6), by + height - 1);
    ctx.lineTo(c.x + 1, by + height + 10);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#2B3A47";
    ctx.font = "700 14px " + FONT;
    ctx.textAlign = "center";
    lines.forEach((l, index) => ctx.fillText(l, bx + width / 2, by + padding + 12 + index * lineHeight));
    ctx.textAlign = "left";
  }

  /* ─────────────────────────── frame ─────────────────────────── */
  function draw() {
    ctx.setTransform(viewScale, 0, 0, viewScale, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawWall();
    drawFloor();
    drawRug();
    if (scene.rug2) drawRug(scene.rug2);
    drawWindow();
    drawBoard();
    drawShelf();
    drawShelfUnit();
    drawCounter();
    drawEspresso();
    drawCoatRack();
    drawPlant(scene.plantC, 0.7);
    drawSofa();
    drawLamp();
    if (scene.lamp2) drawLamp(scene.lamp2);
    drawSideTable();
    if (scene.tableC) drawTable(scene.tableC);
    drawTable(scene.tableA);
    drawTable(scene.tableB);
    drawSign();
    if (scene.shelfUnit2) drawShelfUnit(scene.shelfUnit2);
    if (scene.plantD) drawPlant(scene.plantD, 0.85);
    if (scene.plantE) drawPlant(scene.plantE, 0.95);
    if (scene.plantF) drawPlant(scene.plantF, 1.0);
    drawPcDesk();
    drawPlant(scene.plantA, 0.9);
    drawPlant(scene.plantB, 1.15);

    const sorted = chars.slice().sort((a, b) => a.y - b.y);
    sorted.forEach(drawCharacter);

    const allowed = new Set();
    const onlineWithMood = [];
    chars.forEach(function (c) {
      const presence = presenceOf(c.id);
      if (!presence) return;
      if (presence.presence_state !== "online") { allowed.add(c.id); return; }
      if (presence.mood_text) onlineWithMood.push(c.id);
    });
    const offset = onlineWithMood.length ? Math.floor(elapsed / 9) % onlineWithMood.length : 0;
    for (let i = 0; i < Math.min(3, onlineWithMood.length); i++) {
      allowed.add(onlineWithMood[(offset + i) % onlineWithMood.length]);
    }
    sorted.forEach((c) => drawBubble(c, allowed));

    // 가장자리 비네팅
    const vignette = ctx.createRadialGradient(W / 2, H * 0.42, H * 0.24, W / 2, H * 0.55, H * 0.95);
    vignette.addColorStop(0, "rgba(90,60,30,0)");
    vignette.addColorStop(1, "rgba(90,60,30,.16)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  function loop(timestamp) {
    if (!running) return;
    const dt = Math.min(0.05, (timestamp - lastFrame) / 1000 || 0.016);
    lastFrame = timestamp;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const visible = rect.width > 0 && rect.height > 0;
    const width = Math.max(280, rect.width);
    const height = Math.max(240, rect.height);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    viewScale = (width * dpr) / W;
    H = Math.round((height / width) * W);
    scene = buildScene();
    /* 패널이 보이기 전에는 캔버스 크기를 알 수 없어, 처음 보일 때 자리를 배정한다 */
    if (!spawned && visible) { spawn(); return; }
    chars.forEach(function (c) {
      c.x = clamp(c.x, 50, W - 50);
      c.y = clamp(c.y, scene.wallH + 60, H - 30);
      c.tx = null; c.ty = null;
    });
  }

  /* ─────────────────────────── public ─────────────────────────── */
  function renderLegend() {
    const holder = document.getElementById("cafe-legend");
    if (!holder) return;
    holder.innerHTML = window.MEMBERS.map(function (member) {
      const presence = presenceOf(member.id);
      const standby = presence && presence.presence_state === "api_standby";
      const offline = presence && presence.presence_state === "pc_offline";
      const stateText = offline ? "PC 꺼짐" : standby ? "API 대기"
        : (presence && presence.online ? (window.STATUS_LABEL[presence.status] || "온라인") : "오프라인");
      return '<button type="button" class="legend-chip' + (standby ? " is-standby" : "") + (offline ? " is-off" : "") +
        '" data-member="' + member.id + '" style="--c:' + member.color + '">' +
        window.Faces.img(member.id, 34, "legend-face") + U.escapeHtml(member.name) +
        '<span class="st">' + U.escapeHtml(stateText) + "</span></button>";
    }).join("");
  }

  function updateHud() {
    const list = State.cafeteria || [];
    const online = list.filter((m) => m.online).length;
    const pc = list.filter((m) => m.presence_state === "pc_offline").length;
    const api = list.filter((m) => m.presence_state === "api_standby").length;
    const badge = document.getElementById("cafe-online");
    if (badge) {
      badge.textContent = online + "명 활동 중" + (api ? " · API 대기 " + api : "") + (pc ? " · PC 꺼짐 " + pc : "");
    }
    const cafeBadge = document.getElementById("cafe-badge");
    if (cafeBadge) {
      cafeBadge.dataset.mode = State.isLive() ? "live" : "demo";
      cafeBadge.querySelector("b").textContent = State.isLive() ? "실시간 연결" : "데모 미리보기";
    }
  }

  function setData(members) {
    State.cafeteria = members || [];
    renderLegend();
    updateHud();
  }

  function init() {
    scene = buildScene();
    resize();
    window.addEventListener("resize", function () {
      resize();
      renderLegend();
    });

    canvas.addEventListener("click", function (event) {
      const rect = canvas.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * W;
      const y = ((event.clientY - rect.top) / rect.height) * H;
      let best = null;
      let bestDistance = 1e9;
      chars.forEach(function (c) {
        const box = boxOf(c.id);
        const cx = c.x;
        const cy = c.y - box.h * 0.5;
        const dx = (c.x - x) / (box.w * 0.72);
        const dy = ((c.y - box.h * 0.5) - y) / (box.h * 0.62);
        const distance = Math.sqrt(dx * dx + dy * dy);
        if (distance < bestDistance) { bestDistance = distance; best = c; }
      });
      if (best && bestDistance < 1.5 && window.App) window.App.openMemberSheet(best.id);
      const tip = document.getElementById("cafe-tip");
      if (tip) tip.classList.add("is-hidden");
    });

    document.getElementById("cafe-legend").addEventListener("click", function (event) {
      const chip = event.target.closest(".legend-chip");
      if (chip && window.App) window.App.openMemberSheet(chip.dataset.member);
    });
  }

  function setVisible(visible) {
    if (visible && !running) {
      if (!spawned) resize();
      running = true;
      lastFrame = performance.now();
      requestAnimationFrame(loop);
    } else if (!visible && running) {
      running = false;
    }
  }

  function setStatuses() {
    renderLegend();
    updateHud();
  }

  window.Cafeteria = {
    init, setVisible, setData, refresh: setStatuses, resize,
    debug: function () { return { H: H, scene: scene, chars: chars }; }
  };
})();
