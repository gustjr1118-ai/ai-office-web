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
  let lastFrame = 0;
  let elapsed = 0;
  let scene = null;
  const chars = [];

  const SPEED = 120;
  const BODY_W = 64;
  const BODY_H = 86;
  const HEAD_R = 38;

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
    const wallH = clamp(H * 0.27, 250, 330);
    const floor = H - wallH;
    const s = {
      wallH, floor,
      window: { x: 56, y: 38, w: 300, h: clamp(wallH * 0.58, 130, 200) },
      board: { x: 398, y: 52, w: 176, h: 120 },
      shelf: { x: 612, y: 62, w: 190 },
      counter: { x: 552, y: wallH - 42, w: 428, h: 26 },
      machine: { x: 872, y: wallH - 42 },
      sofa: { x: 62, y: wallH + floor * 0.24, w: 330 },
      tableA: { x: 566, y: wallH + floor * 0.42, r: 112 },
      tableB: { x: 268, y: wallH + floor * 0.68, r: 96 },
      rug: { x: 512, y: wallH + floor * 0.50, rx: 300, ry: 156 },
      pcDesk: { x: 664, y: wallH + floor * 0.86, w: 320, h: 22 },
      plantA: { x: 78, y: H - 56 },
      plantB: { x: 964, y: H - 78 },
      plantC: { x: 470, y: wallH + 16 },
      lamp: { x: 424, y: wallH + floor * 0.28 },
      shelfUnit: { x: 26, y: wallH + 22, w: 128, h: clamp(floor * 0.26, 88, 170) },
      sideTable: { x: 442, y: wallH + floor * 0.34 },
      sign: { x: 886, y: wallH + floor * 0.62 }
    };
    s.seats = {
      sofa: [
        { x: s.sofa.x + 52, y: s.sofa.y + 18 },
        { x: s.sofa.x + 134, y: s.sofa.y + 18 },
        { x: s.sofa.x + 216, y: s.sofa.y + 18 }
      ],
      tableA: [
        { x: s.tableA.x - 104, y: s.tableA.y + 24 },
        { x: s.tableA.x + 104, y: s.tableA.y + 24 },
        { x: s.tableA.x, y: s.tableA.y + 104 }
      ],
      tableB: [
        { x: s.tableB.x - 92, y: s.tableB.y + 22 },
        { x: s.tableB.x + 92, y: s.tableB.y + 22 }
      ],
      counter: [
        { x: 592, y: s.wallH + 86 },
        { x: 672, y: s.wallH + 86 }
      ],
      machine: { x: 900, y: s.wallH + 90 },
      window: { x: 168, y: s.wallH + 78 },
      lounge: { x: 380, y: s.wallH + 92 },
      pc: [
        { x: 742, y: wallH + floor * 0.86 + 58 },
        { x: 872, y: wallH + floor * 0.86 + 58 }
      ],
      wander: [
        { x: 470, y: wallH + floor * 0.80 },
        { x: 340, y: wallH + floor * 0.50 },
        { x: 740, y: wallH + floor * 0.56 },
        { x: 150, y: wallH + floor * 0.52 },
        { x: 830, y: wallH + floor * 0.34 },
        { x: 560, y: wallH + floor * 0.24 }
      ]
    };
    return s;
  }

  /* ─────────────────────────── characters ─────────────────────────── */
  function spawn() {
    chars.length = 0;
    const s = scene.seats;
    const spots = [
      s.sofa[0], s.tableA[0], s.tableB[0], s.counter[0], s.window,
      s.tableA[2], s.sofa[2], s.wander[1], s.tableB[1]
    ];
    window.MEMBERS.forEach(function (member, index) {
      const presence = presenceOf(member.id);
      const offline = presence && presence.presence_state === "pc_offline";
      const standby = presence && presence.presence_state === "api_standby";
      let spot = spots[index % spots.length];
      if (offline) spot = s.pc[index % s.pc.length];
      else if (standby) spot = { x: s.lounge.x + (index % 2) * 46, y: s.lounge.y + (index % 2) * 10 };
      chars.push({
        id: member.id, x: spot.x, y: spot.y, tx: null, ty: null,
        moving: false, wait: 2 + Math.random() * 6,
        phase: Math.random() * 6.28, facing: 1,
        dim: offline ? 0.45 : 1
      });
    });
  }

  function freeSpot(candidate, list) {
    const others = chars.filter((other) => other !== candidate);
    let best = list[0];
    let bestScore = -1;
    list.forEach(function (spot) {
      let nearest = 99999;
      others.forEach(function (other) {
        const dx = other.x - spot.x;
        const dy = other.y - spot.y;
        nearest = Math.min(nearest, Math.sqrt(dx * dx + dy * dy));
      });
      if (nearest > bestScore) { bestScore = nearest; best = spot; }
    });
    return best;
  }

  function pickTarget(c) {
    const presence = presenceOf(c.id);
    const status = presence ? presence.status : "idle";
    const s = scene.seats;
    let spot = null;
    if (status === "coffee") spot = freeSpot(c, [s.machine].concat(s.counter));
    else if (status === "resting") spot = freeSpot(c, s.sofa);
    else if (status === "working") spot = freeSpot(c, s.pc.concat([s.tableA[2]]));
    else if (status === "thinking") spot = freeSpot(c, [s.window, s.lounge]);
    else if (status === "chatting") {
      const others = chars.filter((other) => other !== c && presenceOf(other.id) && presenceOf(other.id).presence_state === "online");
      const friend = others[Math.floor(Math.random() * others.length)];
      spot = friend ? { x: friend.x + 58 * (Math.random() < 0.5 ? -1 : 1), y: friend.y + 12 } : null;
    }
    if (!spot) spot = freeSpot(c, s.wander.concat(s.counter, s.tableB));
    c.tx = clamp(spot.x, 70, W - 70);
    c.ty = clamp(spot.y, scene.wallH + 52, H - 34);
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
    for (let i = 0; i < chars.length; i++) {
      for (let j = i + 1; j < chars.length; j++) {
        const a = chars[i];
        const b = chars[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        if (distance > 0.1 && distance < 62) {
          const push = (62 - distance) * 0.5;
          const nx = dx / distance;
          const ny = dy / distance;
          a.x -= nx * push * 0.5; b.x += nx * push * 0.5;
          a.y -= ny * push * 0.2; b.y += ny * push * 0.2;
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

  function drawRug() {
    const rug = scene.rug;
    ctx.save();
    ellipse(rug.x, rug.y, rug.rx, rug.ry, "rgba(176,110,76,.30)");
    ctx.strokeStyle = "rgba(255,240,222,.5)";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(rug.x, rug.y, rug.rx - 18, rug.ry - 14, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "rgba(120,70,45,.14)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(rug.x, rug.y, rug.rx - 46, rug.ry - 36, 0, 0, Math.PI * 2); ctx.stroke();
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
    ctx.font = "700 26px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("CAFÉ AI", board.x + board.w / 2, board.y + 40);
    ctx.fillStyle = "rgba(243,230,206,.75)";
    ctx.font = "500 13px 'Segoe UI', sans-serif";
    ctx.fillText("espresso · latte · matcha", board.x + board.w / 2, board.y + 64);
    ctx.strokeStyle = "rgba(243,230,206,.3)";
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      const y = board.y + 82 + i * 10;
      ctx.beginPath(); ctx.moveTo(board.x + 24, y); ctx.lineTo(board.x + board.w - 24, y); ctx.stroke();
    }
    ctx.textAlign = "left";
  }

  function drawShelfUnit() {
    const u = scene.shelfUnit;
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
    ctx.font = "800 15px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("OPEN", s.x, s.y - 40);
    ctx.font = "600 9px 'Segoe UI', sans-serif";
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

  function drawLamp() {
    const lamp = scene.lamp;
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
    ctx.font = "700 13px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("PC ZONE", desk.x + desk.w - 50, desk.y - 128);
    ctx.textAlign = "left";
  }

  /* ─────────────────────────── characters ─────────────────────────── */
  function drawCharacter(c) {
    const member = window.MEMBER_MAP[c.id];
    if (!member) return;
    const presence = presenceOf(c.id);
    const status = presence ? presence.status : "idle";
    const offline = presence && presence.presence_state === "pc_offline";
    const standby = presence && presence.presence_state === "api_standby";

    const bob = c.moving ? Math.abs(Math.sin(elapsed * 9 + c.phase)) * 5 : Math.sin(elapsed * 1.8 + c.phase) * 1.4;
    const x = c.x;
    const y = c.y - bob;
    const base = member.color;
    const head = mix(base, "#FFFFFF", 0.32);

    ctx.save();
    ctx.globalAlpha = c.dim;

    ellipse(x, c.y + 4, BODY_W * 0.42, 9, "rgba(90,62,35,.18)");

    ctx.fillStyle = mix(base, "#000000", 0.25);
    if (c.moving) {
      const swing = Math.sin(elapsed * 9 + c.phase) * 7;
      roundRect(x - 22 + swing, y - 10, 17, 11, 5); ctx.fill();
      roundRect(x + 5 - swing, y - 10, 17, 11, 5); ctx.fill();
    } else {
      roundRect(x - 21, y - 10, 17, 11, 5); ctx.fill();
      roundRect(x + 4, y - 10, 17, 11, 5); ctx.fill();
    }

    // 몸통
    ctx.fillStyle = linear(x - BODY_W / 2, y - BODY_H, x + BODY_W / 2, y, [[0, head], [1, base]]);
    roundRect(x - BODY_W / 2, y - BODY_H, BODY_W, BODY_H - 6, 26); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.32)";
    ctx.lineWidth = 2;
    roundRect(x - BODY_W / 2, y - BODY_H, BODY_W, BODY_H - 6, 26); ctx.stroke();

    // 팔 (몸통 옆의 동그란 손)
    ctx.fillStyle = mix(base, "#FFFFFF", 0.18);
    const armSwing = c.moving ? Math.sin(elapsed * 9 + c.phase) * 7 : 0;
    ellipse(x - BODY_W / 2 + 3, y - BODY_H * 0.36 + armSwing, 10, 15, mix(base, "#FFFFFF", 0.18));
    ellipse(x + BODY_W / 2 - 3, y - BODY_H * 0.36 - armSwing, 10, 15, mix(base, "#FFFFFF", 0.18));

    // 머리
    ctx.fillStyle = linear(x - HEAD_R, y - BODY_H - HEAD_R * 1.4, x + HEAD_R, y - BODY_H + HEAD_R, [[0, mix(head, "#FFFFFF", 0.2)], [1, head]]);
    ctx.beginPath();
    ctx.arc(x, y - BODY_H - HEAD_R * 0.5, HEAD_R, 0, Math.PI * 2);
    ctx.fill();

    // 볼
    ctx.fillStyle = "rgba(255,140,150,.26)";
    ellipse(x - HEAD_R * 0.58, y - BODY_H - HEAD_R * 0.34, 9, 6);
    ellipse(x + HEAD_R * 0.58, y - BODY_H - HEAD_R * 0.34, 9, 6);

    // 눈
    const blink = Math.sin(elapsed * 1.4 + c.phase * 3) > 0.97 ? 0.22 : 1;
    ctx.fillStyle = "#22303C";
    ellipse(x - HEAD_R * 0.32, y - BODY_H - HEAD_R * 0.62, 5.4, 6.2 * blink);
    ellipse(x + HEAD_R * 0.32, y - BODY_H - HEAD_R * 0.62, 5.4, 6.2 * blink);
    ctx.fillStyle = "rgba(255,255,255,.9)";
    ellipse(x - HEAD_R * 0.38, y - BODY_H - HEAD_R * 0.7, 1.8, 1.8);
    ellipse(x + HEAD_R * 0.26, y - BODY_H - HEAD_R * 0.7, 1.8, 1.8);

    // 입
    ctx.strokeStyle = "#22303C";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(x, y - BODY_H - HEAD_R * 0.3, 9, 0.18 * Math.PI, 0.82 * Math.PI);
    ctx.stroke();

    // 이니셜 배지
    ctx.fillStyle = "rgba(255,255,255,.95)";
    ellipse(x + BODY_W * 0.34, y - BODY_H * 0.36, 15, 15);
    ctx.fillStyle = base;
    ctx.font = "800 15px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(member.initial, x + BODY_W * 0.34, y - BODY_H * 0.36 + 1);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";

    if (status === "coffee" && !offline) {
      ctx.fillStyle = "#FDF9F2";
      roundRect(x + BODY_W / 2 + 4, y - BODY_H * 0.62, 22, 20, 5); ctx.fill();
      ctx.strokeStyle = "#CBB79C"; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(x + BODY_W / 2 + 27, y - BODY_H * 0.62 + 9, 6, -Math.PI / 2, Math.PI / 2); ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,.55)";
      ctx.beginPath();
      ctx.moveTo(x + BODY_W / 2 + 12, y - BODY_H * 0.62 - 4);
      ctx.quadraticCurveTo(x + BODY_W / 2 + 18, y - BODY_H * 0.62 - 16, x + BODY_W / 2 + 9, y - BODY_H * 0.62 - 24);
      ctx.stroke();
    }
    if (status === "resting" && !offline) {
      const rise = (elapsed * 18) % 24;
      ctx.fillStyle = "rgba(255,255,255,.8)";
      ctx.font = "700 18px 'Segoe UI', sans-serif";
      ctx.fillText("z", x + 34, y - BODY_H - 52 - rise);
      ctx.font = "700 12px 'Segoe UI', sans-serif";
      ctx.fillText("z", x + 50, y - BODY_H - 66 - rise * 0.7);
    }
    if (standby || offline) {
      ctx.strokeStyle = standby ? "rgba(96,165,250,.85)" : "rgba(140,158,175,.75)";
      ctx.lineWidth = 2.4;
      ctx.setLineDash([5, 6]);
      roundRect(x - BODY_W / 2 - 8, y - BODY_H - HEAD_R * 1.6, BODY_W + 16, BODY_H + HEAD_R * 1.7, 30);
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

    ctx.font = "700 14px 'Segoe UI', 'Malgun Gothic', sans-serif";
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
    let bx = c.x - width / 2;
    let by = c.y - BODY_H - HEAD_R * 1.5 - height - 8 + Math.sin(elapsed * 1.6 + c.phase) * 2;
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
    ctx.font = "700 14px 'Segoe UI', 'Malgun Gothic', sans-serif";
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
    drawSideTable();
    drawTable(scene.tableA);
    drawTable(scene.tableB);
    drawSign();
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
    const width = Math.max(280, rect.width);
    const height = Math.max(240, rect.height);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    viewScale = (width * dpr) / W;
    H = Math.round((height / width) * W);
    scene = buildScene();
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
        '<span class="dot"></span>' + U.escapeHtml(member.name) +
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
    spawn();
    window.addEventListener("resize", function () {
      resize();
      renderLegend();
    });

    canvas.addEventListener("click", function (event) {
      const rect = canvas.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * W;
      const y = ((event.clientY - rect.top) / rect.height) * H;
      let best = null;
      let bestDistance = 70;
      chars.forEach(function (c) {
        const dx = c.x - x;
        const dy = (c.y - 70) - y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        if (distance < bestDistance) { bestDistance = distance; best = c; }
      });
      if (best && window.App) window.App.openMemberSheet(best.id);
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
    init, setVisible, setData, refresh: setStatuses, resize
  };
})();
