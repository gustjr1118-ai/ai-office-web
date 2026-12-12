/* 🏢 AI 비서실 2층 건물 — 2F 사무실(출근) · 1F 카페테리아(대기)
   · 출근(online)한 멤버는 2층 사무실 자기 책상에서 모니터 앞에 앉아 일한다.
   · 미출근(offline / PC 꺼짐) 멤버는 1층 카페테리아에서 소파·테이블·바 카운터에 앉아 기다린다.
   · 출퇴근이 바뀌면 오른쪽 계단으로 층을 옮겨 다닌다.
   canvas 좌표계: 폭 W=1000 고정, 높이 H는 화면 비율에 따라 달라진다. */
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

  const SPEED = 118;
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

  function linear(x0, y0, x1, y1, stops) {
    const gradient = ctx.createLinearGradient(x0, y0, x1, y1);
    stops.forEach((stop) => gradient.addColorStop(stop[0], stop[1]));
    return gradient;
  }

  function presenceOf(id) {
    return (State.cafeteria || []).find((m) => m.id === id) || null;
  }

  function isOnline(id) {
    const presence = presenceOf(id);
    return !!(presence && presence.online);
  }

  /* ─────────────────────────── layout ─────────────────────────── */
  function buildOffice(officeH) {
    const wallH = clamp(Math.round(officeH * 0.30), 96, 208);
    const floorTop = wallH;
    const floorBottom = officeH - 12;
    const space = floorBottom - floorTop;
    const rows = space > 430 ? 2 : 1;
    const stations = [];
    if (rows === 1) {
      for (let i = 0; i < 6; i += 1) {
        stations.push({ x: 88 + i * 165, y: floorTop + Math.min(space - 96, 206), w: 148, row: 0 });
      }
    } else {
      const ys = [floorTop + space * 0.30, floorTop + space * 0.78];
      ys.forEach(function (y, r) {
        [186, 500, 814].forEach(function (x) { stations.push({ x, y, w: 212, row: r }); });
      });
    }
    const meeting = rows > 1 ? { x: 500, y: floorTop + space * 0.54, r: 76 } : null;
    return {
      top: 0, bottom: officeH, wallH, floorTop, floorBottom, space, rows, stations, meeting,
      window: { x: 74, y: Math.round(wallH * 0.14), w: 296, h: clamp(Math.round(wallH * 0.58), 62, 150) },
      board: { x: 430, y: Math.round(wallH * 0.16), w: 214, h: clamp(Math.round(wallH * 0.56), 60, 132) },
      clock: { x: 792, y: Math.round(wallH * 0.36) },
      cooler: { x: 46, y: floorBottom - 46 },
      plantA: { x: 548, y: floorBottom - 14 },
      plantB: { x: 24, y: floorTop + 30 }
    };
  }

  function buildCafe(cafeTop, cafeH) {
    const wallH = clamp(Math.round(cafeH * 0.30), 100, 220);
    const floorTop = cafeTop + wallH;
    const floorBottom = H - 12;
    const f = (a) => floorTop + (floorBottom - floorTop) * a;
    const c = {
      top: cafeTop, wallH, floorTop, floorBottom, space: floorBottom - floorTop,
      window: { x: 42, y: cafeTop + Math.round(wallH * 0.16), w: 236, h: clamp(Math.round(wallH * 0.50), 54, 128) },
      board: { x: 296, y: cafeTop + Math.round(wallH * 0.10), w: 172, h: clamp(Math.round(wallH * 0.50), 56, 118) },
      shelf: { x: 494, y: cafeTop + Math.round(wallH * 0.22), w: 156 },
      clock: { x: 690, y: cafeTop + Math.round(wallH * 0.28) },
      counter: { x: 416, y: cafeTop + wallH - 42, w: 318, h: 26 },
      machine: { x: 702, y: cafeTop + wallH - 42 },
      sofa: { x: 58, y: f(0.20), w: 330 },
      tableA: { x: 336, y: f(0.56), r: 104 },
      tableB: { x: 706, y: f(0.82), r: 94 },
      rug: { x: 520, y: f(0.60), rx: 320, ry: 168 },
      plantA: { x: 76, y: floorBottom - 26 },
      plantB: { x: 964, y: floorBottom - 54 },
      plantC: { x: 486, y: cafeTop + wallH + 12 },
      lamp: { x: 226, y: f(0.32) },
      shelfUnit: { x: 20, y: cafeTop + wallH + 14, w: 122, h: clamp(Math.round((floorBottom - floorTop) * 0.26), 80, 158) },
      sideTable: { x: 176, y: f(0.46) },
      sign: { x: 940, y: f(0.62) }
    };
    const seat = (x, y) => ({ x, y });
    const tableSeats = (t) => [
      seat(t.x - t.r * 0.95, t.y + t.r * 0.52),
      seat(t.x + t.r * 0.95, t.y + t.r * 0.52),
      seat(t.x, t.y + t.r * 1.04)
    ];
    c.seats = {
      sofa: [seat(c.sofa.x + 54, c.sofa.y + 48), seat(c.sofa.x + 140, c.sofa.y + 48), seat(c.sofa.x + 224, c.sofa.y + 48)],
      tableA: tableSeats(c.tableA),
      tableB: tableSeats(c.tableB).slice(0, 2),
      counter: [seat(452, c.floorTop + 84), seat(528, c.floorTop + 84)],
      machine: [seat(734, c.floorTop + 92)],
      window: [seat(c.window.x + 120, c.floorTop + 76)],
      lounge: [seat(452, c.floorTop + 62)],
      wander: [
        seat(470, f(0.34)), seat(260, f(0.72)), seat(760, f(0.30)),
        seat(140, f(0.42)), seat(860, f(0.52)), seat(560, f(0.26)),
        seat(620, f(0.66)), seat(200, f(0.88))
      ]
    };
    return c;
  }

  function buildScene() {
    const officeH = Math.round(H * 0.47);
    const divH = clamp(Math.round(H * 0.075), 54, 104);
    const cafeTop = officeH + divH;
    const office = buildOffice(officeH);
    const cafe = buildCafe(cafeTop, H - cafeTop);
    return {
      office, cafe, divY: officeH, divH, cafeTop,
      stairs: { x: W - 156, topY: officeH - 78, bottomY: cafe.top + Math.round(cafe.wallH * 0.66), width: 132 }
    };
  }

  /* 모든 카페 좌석 후보 */
  function cafeSpots() {
    const s = scene.cafe.seats;
    return [].concat(
      s.sofa, s.counter, s.machine, s.window, s.lounge, s.tableA, s.tableB, s.wander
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

  /* 카페 바닥을 위·중간·아래로 나눠 고르게 앉힌다 */
  function spawnCafeSpots(n) {
    const all = cafeSpots();
    const rows = n <= 3 ? 2 : 3;
    const top = scene.cafe.floorTop + 34;
    const bottom = scene.cafe.floorBottom - 26;
    const rowH = (bottom - top) / rows;
    const picked = [];
    for (let r = 0; r < rows && picked.length < n; r += 1) {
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

  function officeDeskOf(id) {
    const index = window.MEMBERS.findIndex((m) => m.id === id);
    const stations = scene.office.stations;
    return stations[Math.max(0, index) % stations.length];
  }

  /* ─────────────────────────── characters ─────────────────────────── */
  function spawn() {
    chars.length = 0;
    spawned = true;
    const cafeSeatList = spawnCafeSpots(window.MEMBERS.length);
    let cafeIndex = 0;
    window.MEMBERS.forEach(function (member) {
      const online = isOnline(member.id);
      const desk = officeDeskOf(member.id);
      const spot = online
        ? { x: desk.x, y: desk.y }
        : (cafeSeatList[cafeIndex++] || { x: 500, y: scene.cafe.floorTop + 90 });
      chars.push({
        id: member.id,
        x: spot.x, y: spot.y, tx: null, ty: null,
        floor: online ? "office" : "cafe",
        home: { x: spot.x, y: spot.y },
        moving: false, wait: 2 + Math.random() * 6,
        phase: Math.random() * 6.28, facing: 1,
        dim: 1, crossing: null
      });
    });
  }

  function cafeTargetFor(c) {
    const presence = presenceOf(c.id);
    const status = presence ? presence.status : "idle";
    const s = scene.cafe.seats;
    const spotOf = (o) => ({ x: o.tx !== null && o.tx !== undefined ? o.tx : o.x, y: o.ty !== null && o.ty !== undefined ? o.ty : o.y });
    const others = chars.filter((other) => other !== c && other.floor === "cafe").map(spotOf);

    const pools = {
      coffee: s.counter.concat([s.machine[0]]),
      resting: s.sofa,
      thinking: s.window.concat(s.lounge),
      chatting: s.tableA.concat(s.tableB),
      working: s.tableB.concat(s.lounge),
      idle: s.wander
    };
    const pool = (pools[status] || pools.idle).filter(Boolean);
    let candidates = pool.concat(s.wander, s.tableA, s.tableB, s.sofa, s.counter, s.machine, [s.window[0], s.lounge[0]])
      .filter(Boolean);
    if (c.home && c.floor === "cafe") {
      const near = candidates.filter(function (spot) {
        return Math.hypot(spot.x - c.home.x, spot.y - c.home.y) < 470;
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
        if (d < 118) crowd += 1;
        if (d < nearest) nearest = d;
      });
      const inPool = pool.indexOf(spot) >= 0;
      const score = (inPool ? 240 : 0) - dist * 0.45 - homeDist * 0.5 - crowd * 420 + Math.min(nearest, 200) * 0.35;
      if (score > bestScore) { bestScore = score; best = spot; }
    });

    c.tx = clamp(best.x + (Math.random() - 0.5) * 14, 70, W - 70);
    c.ty = clamp(best.y + (Math.random() - 0.5) * 8, scene.cafe.floorTop + 40, scene.cafe.floorBottom - 8);
  }

  function startCrossing(c, to) {
    c.crossing = { t: 0, from: c.floor, to: to };
    c.tx = null;
    c.ty = null;
    c.home = null;
  }

  function update(dt) {
    elapsed += dt;
    chars.forEach(function (c) {
      const online = isOnline(c.id);
      const want = online ? "office" : "cafe";
      c.dim += (1 - c.dim) * Math.min(1, dt * 3);

      if (!c.crossing && c.floor !== want) startCrossing(c, want);

      if (c.crossing) {
        const trip = c.crossing;
        trip.t += dt / 1.5;
        const p = Math.min(1, trip.t);
        const stair = { x: scene.stairs.x + scene.stairs.width * 0.55 };
        const fromY = trip.from === "office" ? scene.office.floorBottom - 34 : scene.cafe.floorTop + 46;
        const toY = trip.to === "office" ? scene.office.floorBottom - 34 : scene.cafe.floorTop + 46;
        c.x += (stair.x - c.x) * Math.min(1, dt * 6);
        c.y = fromY + (toY - fromY) * p;
        c.moving = true;
        c.facing = -1;
        if (p >= 1) {
          c.floor = trip.to;
          c.crossing = null;
          c.x = stair.x;
          c.y = toY;
          c.wait = 0.2;
          if (c.floor === "office") {
            const desk = officeDeskOf(c.id);
            c.home = { x: desk.x, y: desk.y };
            c.tx = desk.x;
            c.ty = desk.y;
          } else {
            c.home = null;
          }
        }
        return;
      }

      if (c.floor === "office") {
        const desk = officeDeskOf(c.id);
        if (Math.abs(c.x - desk.x) > 3 || Math.abs(c.y - desk.y) > 3) {
          c.tx = desk.x;
          c.ty = desk.y;
        }
        if (!c.home) c.home = { x: desk.x, y: desk.y };
      } else {
        c.wait -= dt;
        if (!c.moving && c.wait <= 0 && (c.tx === null || c.ty === null)) cafeTargetFor(c);
      }

      if (c.tx !== null && c.ty !== null) {
        const dx = c.tx - c.x;
        const dy = c.ty - c.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        if (distance < 3) {
          c.x = c.tx; c.y = c.ty;
          c.tx = null; c.ty = null;
          c.moving = false;
          c.wait = c.floor === "office" ? 4 : 7 + Math.random() * 10;
        } else {
          const step = Math.min(distance, SPEED * dt);
          c.x += (dx / distance) * step;
          c.y += (dy / distance) * step;
          c.moving = true;
          if (Math.abs(dx) > 2) c.facing = dx > 0 ? 1 : -1;
        }
      } else {
        c.moving = false;
      }
    });

    // 같은 층 안에서만 살짝 밀어낸다
    const gap = 104;
    for (let i = 0; i < chars.length; i += 1) {
      for (let j = i + 1; j < chars.length; j += 1) {
        const a = chars[i];
        const b = chars[j];
        if (a.floor !== b.floor || a.crossing || b.crossing) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        if (distance > 0.1 && distance < gap) {
          const push = (gap - distance) * 0.5;
          const nx = dx / distance;
          const ny = dy / distance;
          a.x -= nx * push * 0.5; b.x += nx * push * 0.5;
          a.y -= ny * push * 0.22; b.y += ny * push * 0.22;
        }
      }
    }
  }

  /* ─────────────────────────── 2F : office ─────────────────────────── */
  function drawOfficeWall(o) {
    ctx.fillStyle = linear(0, 0, 0, o.wallH, [[0, "#F7FAFD"], [1, "#E6EDF5"]]);
    ctx.fillRect(0, 0, W, o.wallH);
    ctx.strokeStyle = "rgba(148,168,190,.13)";
    ctx.lineWidth = 1.5;
    for (let x = 18; x < W; x += 62) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, o.wallH - 18); ctx.stroke();
    }
    // 걸레받이 + 바닥 몰딩
    ctx.fillStyle = "#CBD8E5";
    ctx.fillRect(0, o.wallH - 18, W, 18);
    ctx.fillStyle = "rgba(120,140,165,.18)";
    ctx.fillRect(0, o.wallH - 20, W, 3);

    // 창문 — 바깥은 푸른 하늘과 도시
    const win = o.window;
    ctx.save();
    ctx.shadowColor = "rgba(90,120,160,.22)";
    ctx.shadowBlur = 16;
    ctx.fillStyle = "#FFFFFF";
    roundRect(win.x - 10, win.y - 10, win.w + 20, win.h + 20, 12); ctx.fill();
    ctx.restore();
    ctx.fillStyle = linear(win.x, win.y, win.x, win.y + win.h, [[0, "#BEE3FF"], [0.7, "#E4F3FF"], [1, "#F7FCFF"]]);
    roundRect(win.x, win.y, win.w, win.h, 8); ctx.fill();
    // 도시 실루엣
    ctx.fillStyle = "rgba(150,180,210,.45)";
    const baseY = win.y + win.h * 0.98;
    [[0.04, 0.34], [0.16, 0.52], [0.27, 0.26], [0.38, 0.44], [0.5, 0.22], [0.62, 0.38], [0.74, 0.30], [0.86, 0.5]].forEach(function (b) {
      const bw = win.w * 0.09;
      const bh = win.h * b[1];
      ctx.fillRect(win.x + win.w * b[0], baseY - bh, bw, bh);
    });
    ctx.fillStyle = "rgba(255,255,255,.55)";
    [[0.22, 0.3, 34], [0.34, 0.26, 24], [0.66, 0.34, 30]].forEach(function (cl) {
      ellipse(win.x + win.w * cl[0], win.y + win.h * cl[1], cl[2], cl[2] * 0.5);
    });
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(win.x + win.w / 2, win.y); ctx.lineTo(win.x + win.w / 2, win.y + win.h); ctx.stroke();
    ctx.strokeStyle = "#C9D8E6";
    ctx.lineWidth = 4;
    roundRect(win.x, win.y, win.w, win.h, 8); ctx.stroke();

    // 화이트보드
    const board = o.board;
    ctx.fillStyle = "#FFFFFF";
    roundRect(board.x, board.y, board.w, board.h, 8); ctx.fill();
    ctx.strokeStyle = "#B9C7D6";
    ctx.lineWidth = 4;
    roundRect(board.x, board.y, board.w, board.h, 8); ctx.stroke();
    ctx.fillStyle = "#2F4A63";
    ctx.font = "800 15px " + FONT;
    ctx.textAlign = "center";
    ctx.fillText("2F · OFFICE", board.x + board.w / 2, board.y + 24);
    ctx.strokeStyle = "rgba(120,150,180,.45)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      const y = board.y + 42 + i * 14;
      ctx.beginPath();
      ctx.moveTo(board.x + 16, y);
      ctx.lineTo(board.x + board.w - 24 - (i === 2 ? 42 : 0), y);
      ctx.stroke();
    }
    // 포스트잇
    ["#FDE68A", "#BFDBFE", "#FBCFE8"].forEach(function (color, i) {
      ctx.fillStyle = color;
      roundRect(board.x + board.w - 54 + (i % 2) * 26, board.y + 34 + i * 24, 22, 20, 3); ctx.fill();
    });
    ctx.textAlign = "left";

    // 벽시계
    ctx.fillStyle = "#FFFFFF";
    ellipse(o.clock.x, o.clock.y, 22, 22, "#FFFFFF");
    ctx.strokeStyle = "#9FB2C4";
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(o.clock.x, o.clock.y, 22, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "#4B6274";
    ctx.lineWidth = 2.4;
    const t = elapsed * 0.04;
    ctx.beginPath(); ctx.moveTo(o.clock.x, o.clock.y); ctx.lineTo(o.clock.x + Math.sin(t) * 11, o.clock.y - Math.cos(t) * 11); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(o.clock.x, o.clock.y); ctx.lineTo(o.clock.x + Math.sin(t * 6) * 15, o.clock.y - Math.cos(t * 6) * 15); ctx.stroke();
  }

  function drawOfficeFloor(o) {
    ctx.fillStyle = linear(0, o.floorTop, 0, o.floorBottom, [[0, "#E9EFF6"], [0.6, "#DCE5EF"], [1, "#CFDAE6"]]);
    ctx.fillRect(0, o.floorTop, W, o.floorBottom - o.floorTop);
    ctx.strokeStyle = "rgba(140,162,186,.16)";
    ctx.lineWidth = 1.4;
    const step = Math.max(44, (o.floorBottom - o.floorTop) / 7);
    for (let y = o.floorTop + step; y < o.floorBottom; y += step) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    for (let row = 0, y = o.floorTop; y < o.floorBottom; y += step, row += 1) {
      for (let x = (row % 2) * 70; x < W; x += 140) {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, Math.min(y + step, o.floorBottom)); ctx.stroke();
      }
    }
    const glow = ctx.createRadialGradient(240, o.floorTop + 30, 30, 240, o.floorTop + 60, 460);
    glow.addColorStop(0, "rgba(255,255,255,.55)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, o.floorTop, W, o.floorBottom - o.floorTop);
  }

  function drawMonitor(x, deskY, index) {
    const screenW = 46;
    const screenH = 32;
    const top = deskY - screenH - 8;
    // 스탠드
    ctx.fillStyle = "#8D9AAA";
    roundRect(x - 3, deskY - 8, 6, 8, 2); ctx.fill();
    ctx.fillStyle = "#AEB9C6";
    roundRect(x - 12, deskY - 2, 24, 4, 2); ctx.fill();
    // 화면
    ctx.fillStyle = "#1E2A38";
    roundRect(x - screenW / 2 - 2, top - 2, screenW + 4, screenH + 4, 5); ctx.fill();
    ctx.fillStyle = linear(x, top, x, top + screenH, [[0, "#22344A"], [1, "#16232F"]]);
    roundRect(x - screenW / 2, top, screenW, screenH, 3); ctx.fill();
    // 코드 줄 — 살아 있는 느낌으로 폭이 조금씩 변한다
    const colors = ["#38BDF8", "#A78BFA", "#34D399", "#FBBF24", "#FB7185"];
    for (let line = 0; line < 5; line += 1) {
      const pulse = 0.62 + 0.38 * Math.sin(elapsed * 1.6 + index * 1.3 + line);
      ctx.globalAlpha = 0.55 + pulse * 0.35;
      ctx.fillStyle = colors[(line + index) % colors.length];
      const width = 8 + ((line * 7 + index * 5 + Math.sin(elapsed + line) * 3) % 16) + 8;
      ctx.fillRect(x - screenW / 2 + 5, top + 5 + line * 5.4, Math.min(width, screenW - 10), 2.4);
    }
    ctx.globalAlpha = 1;
    // 화면 빛
    const halo = ctx.createRadialGradient(x, top + screenH / 2, 4, x, top + screenH / 2, 42);
    halo.addColorStop(0, "rgba(120,190,255,.20)");
    halo.addColorStop(1, "rgba(120,190,255,0)");
    ctx.fillStyle = halo;
    ctx.fillRect(x - 46, top - 20, 92, screenH + 44);
  }

  function drawStation(station, index) {
    const { x, y } = station;
    const dw = station.w || 150;
    const deskY = y - 58;
    // 바닥 그림자 + 자리 매트
    ellipse(x, y + 3, dw * 0.36, 9, "rgba(70,92,118,.16)");
    // 의자 등받이 (캐릭터 뒤)
    ctx.fillStyle = "#5B6B80";
    roundRect(x - 26, deskY + 24, 52, 30, 12); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.14)";
    roundRect(x - 21, deskY + 28, 42, 8, 4); ctx.fill();
    // 책상 다리
    ctx.fillStyle = "#9AA6B4";
    ctx.fillRect(x - dw / 2 + 14, deskY + 34, 7, y - deskY - 34);
    ctx.fillRect(x + dw / 2 - 21, deskY + 34, 7, y - deskY - 34);
    // 상판
    ctx.fillStyle = linear(x - dw / 2, deskY, x + dw / 2, deskY + 14, [[0, "#F3F6FA"], [1, "#DFE7F0"]]);
    roundRect(x - dw / 2, deskY, dw, 13, 5); ctx.fill();
    ctx.strokeStyle = "rgba(140,160,182,.5)";
    ctx.lineWidth = 1.6;
    roundRect(x - dw / 2, deskY, dw, 13, 5); ctx.stroke();
    // 앞면
    ctx.fillStyle = "#CBD5E1";
    roundRect(x - dw / 2 + 4, deskY + 13, dw - 8, 16, 4); ctx.fill();

    drawMonitor(x - dw * 0.33, deskY, index);
    // 서류 · 머그
    ctx.fillStyle = "#FFFFFF";
    roundRect(x + dw * 0.16, deskY + 2, 30, 8, 2); ctx.fill();
    ctx.fillStyle = "rgba(120,140,165,.35)";
    ctx.fillRect(x + dw * 0.18, deskY + 4, 22, 1.6);
    ctx.fillStyle = "#FDF9F2";
    roundRect(x + dw * 0.40, deskY - 8, 15, 12, 3); ctx.fill();
    ctx.fillStyle = "#C98A5E";
    ellipse(x + dw * 0.40 + 7.5, deskY - 8, 5.4, 2.4);
  }

  /* 사무실 가운데 회의 테이블 (층이 높을 때만) */
  function drawMeetingSpot(spot) {
    if (!spot) return;
    const r = spot.r;
    ctx.fillStyle = "rgba(70,92,118,.12)";
    ellipse(spot.x, spot.y + r * 0.62, r + 6, r * 0.26);
    // 의자 2개
    [[-1, 0.34], [1, 0.34]].forEach(function (side) {
      const cx = spot.x + side[0] * (r + 26);
      const cy = spot.y + r * side[1];
      ctx.fillStyle = "#5B6B80";
      roundRect(cx - 20, cy - 26, 40, 12, 6); ctx.fill();
      ctx.fillStyle = "#6D7D92";
      roundRect(cx - 4, cy - 14, 8, 16, 3); ctx.fill();
    });
    // 상판
    ellipse(spot.x, spot.y, r, r * 0.52,
      linear(spot.x - r, spot.y - r * 0.4, spot.x + r, spot.y + r * 0.4,
        [[0, "#FBFDFF"], [1, "#DCE6F1"]]));
    ctx.strokeStyle = "rgba(130,152,176,.55)";
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(spot.x, spot.y, r, r * 0.52, 0, 0, Math.PI * 2); ctx.stroke();
    // 기둥
    ctx.fillStyle = "#AEBBCA";
    roundRect(spot.x - 5, spot.y + r * 0.5, 10, r * 0.2, 3); ctx.fill();
    // 위에 놓인 노트북 · 서류 · 컵
    ctx.fillStyle = "#1E2A38";
    roundRect(spot.x - 26, spot.y - 20, 30, 7, 2); ctx.fill();
    ctx.fillStyle = "#38BDF8";
    ctx.fillRect(spot.x - 22, spot.y - 18, 20, 2);
    ctx.fillStyle = "#FFFFFF";
    roundRect(spot.x + 12, spot.y - 6, 26, 8, 2); ctx.fill();
    ctx.fillStyle = "#FDF9F2";
    roundRect(spot.x - 4, spot.y + 8, 13, 10, 3); ctx.fill();
    ctx.fillStyle = "#C98A5E";
    ellipse(spot.x + 2.5, spot.y + 8, 4.6, 2);
  }

  function drawCooler(p) {
    ctx.fillStyle = "rgba(70,92,118,.16)";
    ellipse(p.x, p.y + 8, 24, 6);
    ctx.fillStyle = "#E7EEF6";
    roundRect(p.x - 17, p.y - 58, 34, 58, 6); ctx.fill();
    ctx.strokeStyle = "rgba(140,160,182,.55)";
    ctx.lineWidth = 1.6;
    roundRect(p.x - 17, p.y - 58, 34, 58, 6); ctx.stroke();
    ctx.fillStyle = "#BFE3F7";
    roundRect(p.x - 11, p.y - 84, 22, 28, 6); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.5)";
    roundRect(p.x - 7, p.y - 80, 5, 18, 2); ctx.fill();
    ctx.fillStyle = "#6FA8DC";
    roundRect(p.x - 8, p.y - 34, 6, 8, 2); ctx.fill();
    roundRect(p.x + 3, p.y - 34, 6, 8, 2); ctx.fill();
  }

  function drawDivider() {
    const y = scene.divY;
    const h = scene.divH;
    // 2층 바닥 슬래브
    ctx.fillStyle = linear(0, y, 0, y + h, [[0, "#C7D5E4"], [0.5, "#AFC0D2"], [1, "#93A6BA"]]);
    ctx.fillRect(0, y, W, h);
    ctx.fillStyle = "rgba(255,255,255,.55)";
    ctx.fillRect(0, y, W, 2.5);
    ctx.fillStyle = "rgba(60,80,105,.22)";
    ctx.fillRect(0, y + h - 4, W, 4);
    // 1층 천장 등
    const lampCount = 4;
    for (let i = 0; i < lampCount; i += 1) {
      const lx = 170 + i * 220;
      ctx.fillStyle = "rgba(255,247,214,.9)";
      roundRect(lx - 26, y + h - 3, 52, 5, 2.5); ctx.fill();
      const glow = ctx.createRadialGradient(lx, y + h, 2, lx, y + h, 90);
      glow.addColorStop(0, "rgba(255,247,214,.30)");
      glow.addColorStop(1, "rgba(255,247,214,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(lx - 90, y + h - 2, 180, 92);
    }

    // 계단 — 2층 사무실에서 1층 카페로 내려가는 계단
    const s = scene.stairs;
    const steps = 6;
    const stepH = (s.bottomY - s.topY) / steps;
    const stepW = s.width;
    const shift = 18;
    // 계단 벽(사이드 월)
    ctx.fillStyle = "rgba(120,138,158,.25)";
    ctx.beginPath();
    ctx.moveTo(s.x, s.topY - 8);
    ctx.lineTo(s.x + stepW + 8, s.topY - 8);
    ctx.lineTo(s.x + stepW + 8, s.bottomY + 8);
    ctx.lineTo(s.x - steps * shift, s.bottomY + 8);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.shadowColor = "rgba(70,60,50,.22)";
    ctx.shadowBlur = 10;
    for (let i = 0; i < steps; i += 1) {
      const sy = s.topY + i * stepH;
      const sx = s.x - i * shift;
      ctx.fillStyle = i % 2 ? "#E7D9C3" : "#DAC7AC";
      roundRect(sx, sy, stepW + i * shift, stepH + 1, 3); ctx.fill();
    }
    ctx.restore();
    for (let i = 0; i < steps; i += 1) {
      const sy = s.topY + i * stepH;
      const sx = s.x - i * shift;
      ctx.fillStyle = "rgba(255,255,255,.6)";
      ctx.fillRect(sx, sy, stepW + i * shift, 2.2);
      ctx.fillStyle = "rgba(120,92,62,.14)";
      ctx.fillRect(sx, sy + stepH - 2, stepW + i * shift, 2);
    }
    // 난간
    ctx.strokeStyle = "#8C99A8";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(s.x + stepW - 6, s.topY - 46);
    ctx.lineTo(s.x + stepW - 6 - steps * shift, s.bottomY - 46);
    ctx.stroke();
    ctx.lineWidth = 3.4;
    for (let i = 0; i <= steps; i += 2) {
      const sy = s.topY + Math.min(i, steps - 1) * stepH;
      const sx = s.x - Math.min(i, steps - 1) * shift + stepW * 0.55;
      ctx.beginPath(); ctx.moveTo(sx, sy - 44); ctx.lineTo(sx, sy - 2); ctx.stroke();
    }
    // 계단 표시
    ctx.fillStyle = "rgba(52,72,96,.55)";
    ctx.font = "800 10px " + FONT;
    ctx.textAlign = "right";
    ctx.fillText("STAIRS ↓", s.x - steps * shift - 6, s.bottomY - 16);
    ctx.textAlign = "left";
  }

  /* ─────────────────────────── 1F : cafeteria ─────────────────────────── */
  function drawCafeWall(c) {
    ctx.fillStyle = linear(0, c.top, 0, c.floorTop, [[0, "#FCF4E8"], [1, "#EFDFC9"]]);
    ctx.fillRect(0, c.top, W, c.wallH);
    ctx.strokeStyle = "rgba(190,160,120,.09)";
    ctx.lineWidth = 2;
    for (let x = 26; x < W; x += 50) {
      ctx.beginPath(); ctx.moveTo(x, c.top); ctx.lineTo(x, c.floorTop - 30); ctx.stroke();
    }
    // 걸레받이
    ctx.fillStyle = "#EAD6B9";
    ctx.fillRect(0, c.floorTop - 26, W, 26);
    ctx.fillStyle = "rgba(160,120,80,.16)";
    ctx.fillRect(0, c.floorTop - 28, W, 3);

    // 창문
    const win = c.window;
    ctx.save();
    ctx.shadowColor = "rgba(120,90,50,.22)";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#FFF9F0";
    roundRect(win.x - 10, win.y - 10, win.w + 20, win.h + 20, 14); ctx.fill();
    ctx.restore();
    ctx.fillStyle = linear(win.x, win.y, win.x, win.y + win.h, [[0, "#BFE4FF"], [0.62, "#E5F5FF"], [1, "#FAFDFF"]]);
    roundRect(win.x, win.y, win.w, win.h, 9); ctx.fill();
    const sun = ctx.createRadialGradient(win.x + win.w * 0.74, win.y + win.h * 0.30, 4, win.x + win.w * 0.74, win.y + win.h * 0.30, 48);
    sun.addColorStop(0, "rgba(255,238,176,.95)");
    sun.addColorStop(1, "rgba(255,238,176,0)");
    ctx.fillStyle = sun;
    ctx.fillRect(win.x, win.y, win.w, win.h);
    ctx.fillStyle = "rgba(255,255,255,.9)";
    [[0.26, 0.36, 30], [0.33, 0.31, 21], [0.58, 0.62, 26]].forEach(function (cl) {
      ellipse(win.x + win.w * cl[0], win.y + win.h * cl[1], cl[2], cl[2] * 0.58);
    });
    ctx.strokeStyle = "#FFFDF8";
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(win.x + win.w / 2, win.y); ctx.lineTo(win.x + win.w / 2, win.y + win.h); ctx.stroke();
    ctx.strokeStyle = "#E0CBAC";
    ctx.lineWidth = 3.4;
    roundRect(win.x, win.y, win.w, win.h, 9); ctx.stroke();
    ctx.fillStyle = "#E4D0B2";
    roundRect(win.x - 14, win.y + win.h + 5, win.w + 28, 10, 4); ctx.fill();
    // 창가 화분
    ctx.fillStyle = "#C98A5E";
    roundRect(win.x + 18, win.y + win.h - 6, 40, 20, 5); ctx.fill();
    ctx.fillStyle = "#4E8F63";
    for (let i = 0; i < 5; i += 1) {
      ellipse(win.x + 26 + i * 6, win.y + win.h - 11 - (i % 2) * 7, 7, 12);
    }

    // 메뉴 보드
    const board = c.board;
    ctx.fillStyle = "#2E3A33";
    roundRect(board.x, board.y, board.w, board.h, 9); ctx.fill();
    ctx.strokeStyle = "#8C6A45";
    ctx.lineWidth = 4;
    roundRect(board.x - 4, board.y - 4, board.w + 8, board.h + 8, 11); ctx.stroke();
    ctx.fillStyle = "#F3E6CE";
    ctx.font = "800 22px " + FONT;
    ctx.textAlign = "center";
    ctx.fillText("CAFÉ AI", board.x + board.w / 2, board.y + 32);
    ctx.fillStyle = "rgba(243,230,206,.75)";
    ctx.font = "500 11px " + FONT;
    ctx.fillText("espresso · latte · matcha", board.x + board.w / 2, board.y + 51);
    ctx.strokeStyle = "rgba(243,230,206,.3)";
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 3; i += 1) {
      const y = board.y + 66 + i * 9;
      ctx.beginPath(); ctx.moveTo(board.x + 18, y); ctx.lineTo(board.x + board.w - 18, y); ctx.stroke();
    }
    ctx.textAlign = "left";

    // 벽 선반 + 컵
    const shelf = c.shelf;
    ctx.fillStyle = "#B4885A";
    roundRect(shelf.x, shelf.y + 26, shelf.w, 9, 4); ctx.fill();
    for (let i = 0; i < 3; i += 1) {
      const x = shelf.x + 22 + i * 40;
      ctx.fillStyle = ["#F6F1E7", "#EAD9C4", "#F6F1E7"][i];
      roundRect(x, shelf.y + 6, 20, 20, 4); ctx.fill();
      ctx.strokeStyle = "rgba(140,105,70,.28)";
      ctx.lineWidth = 1.4;
      roundRect(x, shelf.y + 6, 20, 20, 4); ctx.stroke();
    }
    // 벽시계
    const wx = c.clock.x;
    const wy = c.clock.y;
    ellipse(wx, wy, 20, 20, "#FFFDF8");
    ctx.strokeStyle = "#B4885A";
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(wx, wy, 20, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "#5C4A38";
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + Math.sin(elapsed * 0.05) * 11, wy - Math.cos(elapsed * 0.05) * 11); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + Math.sin(elapsed * 0.3) * 14, wy - Math.cos(elapsed * 0.3) * 14); ctx.stroke();
  }

  function drawCafeFloor(c) {
    ctx.fillStyle = linear(0, c.floorTop, 0, c.floorBottom, [[0, "#E8D3B2"], [0.6, "#D8B994"], [1, "#C7A379"]]);
    ctx.fillRect(0, c.floorTop, W, c.floorBottom - c.floorTop);
    ctx.strokeStyle = "rgba(150,112,74,.14)";
    ctx.lineWidth = 1.4;
    for (let y = c.floorTop + 26; y < c.floorBottom; y += 42) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    ctx.strokeStyle = "rgba(150,112,74,.09)";
    for (let row = 0, y = c.floorTop + 26; y < c.floorBottom; y += 42, row += 1) {
      for (let x = (row % 2) * 110; x < W; x += 220) {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 42); ctx.stroke();
      }
    }
    const glow = ctx.createRadialGradient(210, c.floorTop + 30, 30, 210, c.floorTop + 60, 440);
    glow.addColorStop(0, "rgba(255,247,222,.45)");
    glow.addColorStop(1, "rgba(255,247,222,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, c.floorTop, W, c.floorBottom - c.floorTop);
  }

  function drawRug(rug) {
    const rx = rug.r ? rug.r : rug.rx;
    const ry = rug.r ? rug.r * 0.52 : rug.ry;
    ctx.save();
    ellipse(rug.x, rug.y, rx, ry, "rgba(176,110,76,.26)");
    ctx.strokeStyle = "rgba(255,240,222,.45)";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(rug.x, rug.y, Math.max(10, rx - 18), Math.max(8, ry - 14), 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "rgba(120,70,45,.12)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(rug.x, rug.y, Math.max(8, rx - 46), Math.max(6, ry - 36), 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  function drawSofa(sofa) {
    const { x, y } = sofa;
    ellipse(x + sofa.w / 2, y + 42, sofa.w / 2 + 8, 18, "rgba(110,80,50,.18)");
    ctx.fillStyle = linear(0, y - 70, 0, y, [[0, "#74A493"], [1, "#4E7A6B"]]);
    roundRect(x, y - 72, sofa.w, 78, 20); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.14)";
    roundRect(x + 16, y - 62, sofa.w - 32, 24, 11); ctx.fill();
    [0, 1, 2].forEach(function (i) {
      ctx.fillStyle = i === 1 ? "#7FB0A0" : "#76A796";
      roundRect(x + 22 + (i * (sofa.w - 44)) / 3, y - 44, (sofa.w - 58) / 3, 32, 13); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.16)";
      ctx.lineWidth = 2;
      roundRect(x + 22 + (i * (sofa.w - 44)) / 3, y - 44, (sofa.w - 58) / 3, 32, 13); ctx.stroke();
    });
    ctx.fillStyle = "#577F70";
    roundRect(x + 8, y - 6, sofa.w - 16, 32, 13); ctx.fill();
    ctx.fillStyle = "#4B7263";
    roundRect(x - 12, y - 50, 26, 78, 13); ctx.fill();
    roundRect(x + sofa.w - 14, y - 50, 26, 78, 13); ctx.fill();
    ctx.fillStyle = "#6B4A32";
    roundRect(x + 18, y + 28, 10, 15, 4); ctx.fill();
    roundRect(x + sofa.w - 28, y + 28, 10, 15, 4); ctx.fill();
    // 담요
    ctx.fillStyle = "rgba(248,234,210,.92)";
    ctx.beginPath();
    ctx.moveTo(x + sofa.w - 92, y - 32);
    ctx.quadraticCurveTo(x + sofa.w - 40, y - 6, x + sofa.w - 64, y + 24);
    ctx.lineTo(x + sofa.w - 114, y + 16);
    ctx.quadraticCurveTo(x + sofa.w - 118, y - 12, x + sofa.w - 92, y - 32);
    ctx.fill();
  }

  function drawTable(table) {
    const r = table.r;
    ellipse(table.x, table.y + r * 0.74, r + 8, r * 0.28, "rgba(105,72,44,.20)");
    ctx.fillStyle = "#6F4E33";
    roundRect(table.x - 7, table.y, 14, r * 0.78, 4); ctx.fill();
    ctx.fillStyle = "#7C583A";
    ellipse(table.x, table.y + r * 0.76, r * 0.36, r * 0.12);
    ellipse(table.x, table.y, r, r * 0.52,
      linear(table.x - r, table.y - r * 0.4, table.x + r, table.y + r * 0.4,
        [[0, "#C9915C"], [0.55, "#B27A47"], [1, "#97633A"]]));
    ctx.strokeStyle = "rgba(90,58,32,.35)";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(table.x, table.y, r - 2, r * 0.52 - 2, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "rgba(255,240,215,.35)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(table.x, table.y, r - 14, r * 0.52 - 10, 0, 0, Math.PI * 2); ctx.stroke();
    [[-0.44, -0.06], [0.40, 0.12]].forEach(function (pos) {
      const cx = table.x + r * pos[0];
      const cy = table.y + r * pos[1];
      ctx.fillStyle = "rgba(255,255,255,.55)";
      ellipse(cx, cy + 4, 15, 5.4);
      ctx.fillStyle = "#FDF9F2";
      roundRect(cx - 10, cy - 11, 20, 15, 4); ctx.fill();
      ctx.fillStyle = "#C98A5E";
      ellipse(cx, cy - 9, 8, 3.6);
      ctx.strokeStyle = "#CBB79C";
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(cx + 11, cy - 4, 5.4, -Math.PI / 2, Math.PI / 2); ctx.stroke();
    });
  }

  function drawPlant(plant, scale) {
    ctx.save();
    ctx.translate(plant.x, plant.y);
    ctx.scale(scale, scale);
    ellipse(0, 9, 26, 8, "rgba(110,80,50,.18)");
    ctx.fillStyle = linear(-20, -18, 20, 10, [[0, "#D4905E"], [1, "#A9663C"]]);
    ctx.beginPath();
    ctx.moveTo(-20, -18); ctx.lineTo(20, -18); ctx.lineTo(14, 9); ctx.lineTo(-14, 9); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#B0703F";
    roundRect(-22, -23, 44, 8, 4); ctx.fill();
    [[-15, -48, -0.5], [0, -60, 0], [15, -48, 0.5], [-8, -72, -0.25], [10, -76, 0.3]].forEach(function (leaf, index) {
      ctx.save();
      ctx.translate(leaf[0], leaf[1]);
      ctx.rotate(leaf[2]);
      ctx.fillStyle = index % 2 ? "#4C8E62" : "#3C7A50";
      ctx.beginPath(); ctx.ellipse(0, 0, 11, 22, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
    ctx.restore();
  }

  function drawLamp(lamp) {
    ctx.fillStyle = "#6B5A48";
    roundRect(lamp.x - 3, lamp.y - 104, 6, 106, 3); ctx.fill();
    ellipse(lamp.x, lamp.y + 2, 18, 6, "#5C4A38");
    ctx.fillStyle = "rgba(255,240,200,.95)";
    ctx.beginPath();
    ctx.moveTo(lamp.x - 24, lamp.y - 102);
    ctx.lineTo(lamp.x + 24, lamp.y - 102);
    ctx.lineTo(lamp.x + 15, lamp.y - 128);
    ctx.lineTo(lamp.x - 15, lamp.y - 128);
    ctx.closePath();
    ctx.fill();
    const glow = ctx.createRadialGradient(lamp.x, lamp.y - 112, 4, lamp.x, lamp.y - 112, 80);
    glow.addColorStop(0, "rgba(255,238,190,.32)");
    glow.addColorStop(1, "rgba(255,238,190,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(lamp.x, lamp.y - 112, 80, 0, Math.PI * 2); ctx.fill();
  }

  function drawCounter(c) {
    const counter = c.counter;
    ctx.fillStyle = "rgba(120,84,52,.16)";
    roundRect(counter.x + 6, counter.y + 22, counter.w, c.floorTop + 6 - counter.y, 6); ctx.fill();
    ctx.fillStyle = linear(counter.x, counter.y, counter.x, counter.y + counter.h, [[0, "#D8AC7B"], [1, "#BC8C59"]]);
    roundRect(counter.x, counter.y, counter.w, counter.h, 6); ctx.fill();
    ctx.fillStyle = linear(0, counter.y + counter.h, 0, c.floorTop + 4, [[0, "#A9764A"], [1, "#8F5F3A"]]);
    ctx.fillRect(counter.x + 8, counter.y + counter.h, counter.w - 16, Math.max(0, c.floorTop + 4 - counter.y - counter.h));
    ctx.strokeStyle = "rgba(80,52,30,.22)";
    ctx.lineWidth = 2;
    for (let x = counter.x + 52; x < counter.x + counter.w; x += 66) {
      ctx.beginPath(); ctx.moveTo(x, counter.y + counter.h); ctx.lineTo(x, c.floorTop + 2); ctx.stroke();
    }
    for (let i = 0; i < 4; i += 1) {
      const x = counter.x + 34 + i * 26;
      ctx.fillStyle = "#FBF7F0";
      roundRect(x, counter.y - 14, 16, 14, 4); ctx.fill();
      ctx.strokeStyle = "rgba(140,105,70,.3)";
      ctx.lineWidth = 1.2;
      roundRect(x, counter.y - 14, 16, 14, 4); ctx.stroke();
    }
    c.seats.counter.forEach(function (seat) { drawStool(seat.x, seat.y - 8); });
  }

  function drawStool(x, y) {
    ctx.fillStyle = "rgba(90,60,35,.16)";
    ellipse(x, y + 6, 24, 7);
    ctx.fillStyle = "#6B4B33";
    roundRect(x - 4, y - 36, 8, 40, 4); ctx.fill();
    ellipse(x, y - 40, 26, 10, linear(x - 24, y - 44, x + 24, y - 28, [[0, "#C08B5B"], [1, "#9C6B41"]]));
    ctx.fillStyle = "rgba(255,255,255,.2)";
    ellipse(x - 7, y - 43, 10, 3.4);
  }

  function drawEspresso(machine) {
    const x = machine.x;
    const y = machine.y;
    ctx.save();
    ctx.shadowColor = "rgba(80,60,40,.3)";
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = linear(x - 40, y - 84, x + 40, y, [[0, "#EDF1F4"], [0.5, "#C6CED5"], [1, "#9CA6AF"]]);
    roundRect(x - 40, y - 84, 80, 84, 9); ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#8E99A2";
    roundRect(x - 40, y - 88, 80, 7, 3); ctx.fill();
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = "#FDF8F0";
      roundRect(x - 27 + i * 20, y - 102, 14, 13, 3); ctx.fill();
    }
    ctx.fillStyle = "#2C343B";
    ellipse(x - 20, y - 54, 11, 11, "#2C343B");
    ctx.strokeStyle = "#E3EAEF"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - 20, y - 54); ctx.lineTo(x - 14, y - 60); ctx.stroke();
    ctx.fillStyle = "#5C666E";
    roundRect(x + 6, y - 46, 26, 26, 5); ctx.fill();
    ctx.fillStyle = "#7A4B2A";
    roundRect(x, y - 14, 20, 6, 3); ctx.fill();
    ctx.fillStyle = "#D9534F";
    ellipse(x - 20, y - 74, 3.2, 3.2);
    for (let i = 0; i < 3; i += 1) {
      const t = elapsed * 0.8 + i * 1.4;
      const offset = Math.sin(t) * 6;
      const height = 22 + ((elapsed * 20 + i * 16) % 30);
      ctx.strokeStyle = "rgba(255,255,255,.32)";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(x + 20 + offset * 0.4, y - 22);
      ctx.quadraticCurveTo(x + 12 + offset, y - 22 - height * 0.5, x + 20 + offset * 1.4, y - 22 - height);
      ctx.stroke();
    }
  }

  function drawShelfUnit(unit) {
    const u = unit;
    ellipse(u.x + u.w / 2, u.y + u.h + 6, u.w / 2, 10, "rgba(110,80,50,.16)");
    ctx.fillStyle = linear(u.x, u.y, u.x, u.y + u.h, [[0, "#A8764C"], [1, "#8A5C38"]]);
    roundRect(u.x, u.y, u.w, u.h, 7); ctx.fill();
    ctx.strokeStyle = "rgba(70,45,28,.3)";
    ctx.lineWidth = 2;
    roundRect(u.x, u.y, u.w, u.h, 7); ctx.stroke();
    const rows = u.h > 130 ? 3 : 2;
    for (let row = 0; row < rows; row += 1) {
      const y = u.y + u.h - 26 - row * (u.h / rows);
      ctx.fillStyle = "rgba(60,40,25,.35)";
      ctx.fillRect(u.x + 7, y, u.w - 14, 3.4);
      for (let i = 0; i < 4; i += 1) {
        ctx.fillStyle = ["#C1663F", "#3F7A6B", "#D9B36C", "#7A5B8E"][(i + row) % 4];
        const bh = 18 + ((i * 7 + row * 5) % 9);
        ctx.fillRect(u.x + 13 + i * 25, y - bh, 17, bh);
        ctx.fillStyle = "rgba(255,255,255,.18)";
        ctx.fillRect(u.x + 13 + i * 25, y - bh, 3.4, bh);
      }
    }
  }

  function drawSideTable(t) {
    ellipse(t.x, t.y + 22, 30, 9, "rgba(105,72,44,.18)");
    ctx.fillStyle = "#6F4E33";
    roundRect(t.x - 4, t.y, 8, 24, 3); ctx.fill();
    ellipse(t.x, t.y + 24, 18, 6, "#7C583A");
    ellipse(t.x, t.y, 34, 17, linear(t.x - 34, t.y - 8, t.x + 34, t.y + 8, [[0, "#D8AC7B"], [1, "#A9764A"]]));
    ctx.fillStyle = "#E9DFD2";
    roundRect(t.x - 7, t.y - 26, 14, 20, 4); ctx.fill();
    ctx.strokeStyle = "#5F8F63";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(t.x, t.y - 26); ctx.lineTo(t.x - 5, t.y - 38); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(t.x, t.y - 26); ctx.lineTo(t.x + 6, t.y - 36); ctx.stroke();
    ctx.fillStyle = "#E58A9B";
    ellipse(t.x - 6, t.y - 40, 5, 4.4);
    ellipse(t.x + 7, t.y - 38, 4.4, 3.6);
  }

  function drawOpenSign(s) {
    ellipse(s.x, s.y + 26, 30, 7, "rgba(105,72,44,.18)");
    ctx.strokeStyle = "#7A563C";
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(s.x - 20, s.y - 28); ctx.lineTo(s.x - 25, s.y + 26); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s.x + 20, s.y - 28); ctx.lineTo(s.x + 25, s.y + 26); ctx.stroke();
    ctx.fillStyle = "#2E3A33";
    roundRect(s.x - 28, s.y - 52, 56, 38, 5); ctx.fill();
    ctx.strokeStyle = "#8C6A45";
    ctx.lineWidth = 3.4;
    roundRect(s.x - 30, s.y - 54, 60, 42, 7); ctx.stroke();
    ctx.fillStyle = "#F3E6CE";
    ctx.font = "800 12px " + FONT;
    ctx.textAlign = "center";
    ctx.fillText("OPEN", s.x, s.y - 34);
    ctx.font = "600 8px " + FONT;
    ctx.fillText("9:00 – 22:00", s.x, s.y - 20);
    ctx.textAlign = "left";
  }

  /* ─────────────────────────── characters ─────────────────────────── */
  function drawCharacter(c) {
    const member = window.MEMBER_MAP[c.id];
    if (!member || !window.Characters) return;
    const presence = presenceOf(c.id);
    const status = presence ? presence.status : "idle";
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
    const seated = c.floor === "office" && !c.crossing && stationAt(x, c.y);

    ctx.save();
    ctx.globalAlpha = c.dim;

    /* 바닥 그림자 */
    ctx.save();
    ctx.globalAlpha = c.dim * (floating ? 0.10 : 0.16);
    ellipse(x, c.y + 3, floating ? 24 : 30, 8, "rgb(90,62,35)");
    ctx.restore();

    window.Characters.draw(ctx, c.id, x, y, {
      blink, lean, float: floating, t: elapsed, sitting: seated
    });

    /* 상태 소품 — 커피 */
    if (status === "coffee") {
      const cupX = x + box.w / 2 - 12;
      const cupY = y - box.h * 0.50;
      ctx.fillStyle = "#FDF9F2";
      roundRect(cupX, cupY, 20, 18, 5); ctx.fill();
      ctx.fillStyle = "#C98A5E";
      ellipse(cupX + 10, cupY + 2, 8, 3.6);
      ctx.strokeStyle = "rgba(255,255,255,.75)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cupX + 10, cupY - 4);
      ctx.quadraticCurveTo(cupX + 16, cupY - 13, cupX + 7, cupY - 20);
      ctx.stroke();
    }
    /* 상태 소품 — 잠 */
    if (status === "resting") {
      const rise = (elapsed * 18) % 22;
      ctx.fillStyle = "rgba(20,40,60,.5)";
      ctx.font = "700 17px " + FONT;
      ctx.fillText("z", x + box.w * 0.34, y - box.h - 6 - rise);
      ctx.font = "700 11px " + FONT;
      ctx.fillText("z", x + box.w * 0.34 + 14, y - box.h - 20 - rise * 0.7);
    }
    /* 상태 소품 — 생각 */
    if (status === "thinking") {
      const t = (elapsed * 0.9) % 1;
      [0, 1, 2].forEach(function (i) {
        ctx.globalAlpha = c.dim * (0.25 + 0.55 * Math.sin(Math.PI * Math.min(1, Math.max(0, t + i * 0.2))));
        ctx.fillStyle = "#64809B";
        ellipse(x + box.w * 0.30 + i * 10, y - box.h - 14 - i * 4, 3.6 - i * 0.6, 3.6 - i * 0.6);
      });
      ctx.globalAlpha = c.dim;
    }
    ctx.restore();
  }

  function stationAt(x, y) {
    if (!scene) return false;
    return scene.office.stations.some(function (st) {
      return Math.abs(x - st.x) < 40 && Math.abs(y - st.y) < 20;
    });
  }

  function bubbleText(presence) {
    if (!presence) return null;
    if (presence.online) {
      if (presence.mood_text) return presence.mood_text;
      if (presence.status === "coffee") return "커피 한 잔";
      if (presence.status === "resting") return "잠깐 쉬는 중";
      if (presence.status === "thinking") return "생각 중…";
      if (presence.status === "working") return "작업 중";
      if (presence.status === "chatting") return "이야기 중";
      return "출근";
    }
    if (presence.presence_state === "pc_offline") return "PC 꺼짐";
    if (presence.mood_text) return presence.mood_text;
    return "카페에서 대기";
  }

  function drawBubble(c, allowed) {
    if (allowed && !allowed.has(c.id)) return;
    const presence = presenceOf(c.id);
    const member = window.MEMBER_MAP[c.id];
    const text = bubbleText(presence);
    if (!text) return;

    ctx.font = "700 13px " + FONT;
    const maxWidth = 176;
    const words = String(text).split(" ");
    const lines = [];
    let line = "";
    words.forEach(function (word) {
      const test = line ? line + " " + word : word;
      if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = word; }
      else line = test;
    });
    if (line) lines.push(line);

    const lineHeight = 17;
    const padding = 10;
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

    const color = presence.online ? member.color
      : presence.presence_state === "pc_offline" ? "#94A3B8" : "#B08A5E";

    ctx.save();
    ctx.shadowColor = "rgba(30,45,65,.18)";
    ctx.shadowBlur = 9;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = "rgba(255,255,255,.97)";
    roundRect(bx, by, width, height, 12); ctx.fill();
    ctx.restore();

    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = 0.65;
    roundRect(bx, by, width, height, 12); ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.fillStyle = "rgba(255,255,255,.97)";
    ctx.beginPath();
    ctx.moveTo(clamp(c.x - 6, bx + 9, bx + width - 20), by + height - 1);
    ctx.lineTo(clamp(c.x + 6, bx + 24, bx + width - 6), by + height - 1);
    ctx.lineTo(c.x + 1, by + height + 9);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#2B3A47";
    ctx.font = "700 13px " + FONT;
    ctx.textAlign = "center";
    lines.forEach((l, index) => ctx.fillText(l, bx + width / 2, by + padding + 11 + index * lineHeight));
    ctx.textAlign = "left";
  }

  /* ─────────────────────────── 배지 ─────────────────────────── */
  function drawFloorBadge(x, y, key, title, hint, count, palette) {
    const label = key + " " + title + " · " + hint + " " + count + "명";
    ctx.font = "800 12.5px " + FONT;
    const textWidth = ctx.measureText(label).width;
    const width = textWidth + 28;
    const height = 27;

    ctx.save();
    ctx.shadowColor = "rgba(20,32,45,.28)";
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = palette.bg;
    roundRect(x, y, width, height, 13.5); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1.4;
    roundRect(x, y, width, height, 13.5); ctx.stroke();

    // 층 숫자 배지
    ctx.fillStyle = palette.tag;
    roundRect(x + 5, y + 5, 26, height - 10, 8); ctx.fill();
    ctx.fillStyle = palette.tagInk;
    ctx.font = "900 11px " + FONT;
    ctx.textAlign = "center";
    ctx.fillText(key, x + 18, y + height - 9.5);
    ctx.textAlign = "left";

    ctx.fillStyle = palette.ink;
    ctx.font = "800 12.5px " + FONT;
    ctx.fillText(title + " · " + hint + " ", x + 38, y + height - 9.5);
    const headWidth = ctx.measureText(title + " · " + hint + " ").width;
    ctx.fillStyle = palette.count;
    ctx.fillText(count + "명", x + 38 + headWidth, y + height - 9.5);
    return width;
  }

  function drawBadges() {
    const office = scene.office;
    const cafe = scene.cafe;
    const onlineCount = (State.cafeteria || []).filter((m) => m.online).length;
    const awayCount = window.MEMBERS.length - onlineCount;

    drawOfficeBadge(16, office.wallH - 44, onlineCount);
    drawFloorBadge(16, cafe.wallH > 0 ? cafe.floorTop - 72 : cafe.top + 12, "1F", "카페테리아", "대기", awayCount, {
      bg: "rgba(70,44,26,.90)", border: "rgba(255,244,228,.55)", tag: "#F6E7CE", tagInk: "#5A3A22",
      ink: "#FFF7EC", count: "#FCD34D"
    });

    // 벽에 큰 층 표시
    ctx.save();
    ctx.globalAlpha = 0.08;
    ctx.fillStyle = "#12202E";
    ctx.font = "900 96px " + FONT;
    ctx.textAlign = "right";
    ctx.fillText("2F", W - 24, office.wallH - 26);
    ctx.fillStyle = "#3B2415";
    ctx.fillText("1F", W - 24, cafe.floorTop - 30);
    ctx.restore();
    ctx.textAlign = "left";
  }

  function drawOfficeBadge(x, y, count) {
    drawFloorBadge(x, Math.max(46, y), "2F", "사무실", "출근", count, {
      bg: "rgba(18,32,46,.90)", border: "rgba(255,255,255,.45)", tag: "#38BDF8", tagInk: "#062033",
      ink: "#F4FAFF", count: "#7DD3FC"
    });
  }

  /* ─────────────────────────── frame ─────────────────────────── */
  function draw() {
    ctx.setTransform(viewScale, 0, 0, viewScale, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const office = scene.office;
    const cafe = scene.cafe;

    /* 2층 사무실 */
    drawOfficeWall(office);
    drawOfficeFloor(office);
    office.stations.forEach(drawStation);
    drawMeetingSpot(office.meeting);
    drawCooler(office.cooler);
    drawPlant(office.plantA, 0.8);
    drawPlant(office.plantB, 0.55);

    /* 층 경계 · 계단 */
    drawDivider();

    /* 1층 카페테리아 */
    drawCafeWall(cafe);
    drawCafeFloor(cafe);
    drawRug(cafe.rug);
    drawShelfUnit(cafe.shelfUnit);
    drawSideTable(cafe.sideTable);
    drawSofa(cafe.sofa);
    drawLamp(cafe.lamp);
    drawTable(cafe.tableA);
    drawTable(cafe.tableB);
    drawCounter(cafe);
    drawEspresso(cafe.machine);
    drawOpenSign(cafe.sign);
    drawPlant(cafe.plantC, 0.7);
    drawPlant(cafe.plantA, 0.85);
    drawPlant(cafe.plantB, 1.0);

    /* 캐릭터 */
    const sorted = chars.slice().sort((a, b) => a.y - b.y);
    sorted.forEach(drawCharacter);

    /* 말풍선 — 출근자는 최근 한마디를 돌아가며, 대기자는 한 명씩 */
    const allowed = new Set();
    const officeTalking = [];
    const cafeTalking = [];
    chars.forEach(function (c) {
      const presence = presenceOf(c.id);
      if (!presence) return;
      if (presence.online) { if (presence.mood_text) officeTalking.push(c.id); }
      else if (presence.mood_text || presence.presence_state === "pc_offline") cafeTalking.push(c.id);
    });
    const offset = officeTalking.length ? Math.floor(elapsed / 9) % officeTalking.length : 0;
    for (let i = 0; i < Math.min(2, officeTalking.length); i += 1) {
      allowed.add(officeTalking[(offset + i) % officeTalking.length]);
    }
    const cafeOffset = cafeTalking.length ? Math.floor(elapsed / 7) % cafeTalking.length : 0;
    for (let i = 0; i < Math.min(2, cafeTalking.length); i += 1) {
      allowed.add(cafeTalking[(cafeOffset + i) % cafeTalking.length]);
    }
    sorted.forEach((c) => drawBubble(c, allowed));

    drawBadges();

    // 가장자리 비네팅
    const vignette = ctx.createRadialGradient(W / 2, H * 0.42, H * 0.26, W / 2, H * 0.55, H * 0.96);
    vignette.addColorStop(0, "rgba(40,55,72,0)");
    vignette.addColorStop(1, "rgba(40,55,72,.16)");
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
      const band = c.floor === "office"
        ? { top: scene.office.floorTop + 40, bottom: scene.office.floorBottom - 6 }
        : { top: scene.cafe.floorTop + 40, bottom: scene.cafe.floorBottom - 6 };
      c.x = clamp(c.x, 50, W - 50);
      c.y = clamp(c.y, band.top, band.bottom);
      c.tx = null; c.ty = null;
      c.home = null;
    });
  }

  /* ─────────────────────────── public ─────────────────────────── */
  function renderLegend() {
    const holder = document.getElementById("cafe-legend");
    if (!holder) return;
    holder.innerHTML = window.MEMBERS.map(function (member) {
      const presence = presenceOf(member.id);
      const online = !!(presence && presence.online);
      const pcOff = !!(presence && presence.presence_state === "pc_offline");
      const stateText = online
        ? (presence.mood_text || window.STATUS_LABEL[presence.status] || "출근")
        : pcOff ? "PC 꺼짐" : "미출근";
      return '<button type="button" class="legend-chip' + (online ? "" : " is-off") +
        '" data-member="' + member.id + '" style="--c:' + member.color + '">' +
        window.Faces.img(member.id, 34, "legend-face") + U.escapeHtml(member.name) +
        '<span class="st">' + U.escapeHtml(stateText) + "</span></button>";
    }).join("");
  }

  function updateHud() {
    const list = State.cafeteria || [];
    const online = list.filter((m) => m.online).length;
    const away = list.length - online;
    const badge = document.getElementById("cafe-online");
    if (badge) {
      badge.textContent = "2F 출근 " + online + "명 · 1F 대기 " + away + "명";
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
