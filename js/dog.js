/* Labradoodle: kommt angelaufen, wenn sich der Mauszeiger >30 s nicht bewegt, und spielt mit ihm.
   Seitenansicht, Blick nach rechts; Spiegelung per scaleX. Beine laufen strecken-synchron (Phase = Strecke). */
(() => {
  "use strict";
  // Nur Geräte mit echter Maus: kein Handy, kein Tablet (inkl. iPadOS), nichts ohne Hover/feinen Zeiger.
  const ua = navigator.userAgent;
  const mobileUA = /Android|iPhone|iPad|iPod|Mobile|Tablet|Silk|Kindle/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (mobileUA) return;
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const IDLE_MS = 30000, DW = 124, DH = 86, BALL = 24, R = BALL / 2;   // Anzeige-Größe in px (viewBox 130x90, Boden bei y=84)
  const GROUND = 84 * DH / 90;                // Pfoten-Abstand von oben in px
  const css = `
.dog{position:fixed;left:0;top:0;width:${DW}px;height:${DH}px;margin:${-GROUND}px 0 0 ${-DW / 2}px;pointer-events:none;z-index:9999;will-change:transform}
.dog .flip{position:absolute;inset:0;transform-origin:50% ${GROUND}px}
.dog svg{width:100%;height:100%;overflow:visible;display:block}
.dog .shadow{position:absolute;left:50%;top:${GROUND - 4}px;width:84px;height:10px;margin-left:-42px;border-radius:50%;background:rgba(0,0,0,.35);filter:blur(2px)}
.dog .bark{position:absolute;left:50%;top:-22px;transform:translateX(-50%) scale(.6);font:700 12px var(--mono,monospace);color:var(--fg,#fff);background:var(--card,#222);border:1px solid var(--line,#444);border-radius:9px;padding:2px 8px;white-space:nowrap;opacity:0;transition:opacity .15s,transform .15s}
.dog .bark.on{opacity:1;transform:translateX(-50%) scale(1)}
.dog-hint{position:fixed;left:0;top:0;z-index:9998;pointer-events:none;font:600 12px var(--mono,monospace);color:var(--fg,#fff);background:var(--card,#222);border:1px solid var(--line,#444);border-radius:9px;padding:4px 9px;white-space:nowrap;opacity:0;transition:opacity .2s;box-shadow:0 4px 14px rgba(0,0,0,.3)}
.dog-hint.on{opacity:1}
.dog-hint kbd{font:700 12px var(--mono,monospace);color:var(--accent,#ff8a3d);border:1px solid var(--accent,#ff8a3d);border-radius:5px;padding:0 5px;margin-right:2px}
.dog-ball{position:fixed;left:0;top:0;width:${BALL}px;height:${BALL}px;margin:${-BALL / 2}px 0 0 ${-BALL / 2}px;z-index:9997;pointer-events:none;will-change:transform;transition:opacity .22s}
.dog-ball .bb{position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle at 32% 28%,rgba(255,255,255,.75) 0 12%,rgba(255,255,255,0) 38%),conic-gradient(#ff4d6d 0 25%,#ffd23f 0 50%,#3ddc84 0 75%,#3aa0ff 0);box-shadow:inset -2px -3px 5px rgba(0,0,0,.28),0 0 0 1px rgba(0,0,0,.25)}
.dog-ball .bs{position:absolute;left:50%;top:50%;width:${BALL}px;height:${Math.round(BALL / 3.5)}px;margin:${-Math.round(BALL / 7)}px 0 0 ${-BALL / 2}px;border-radius:50%;background:rgba(0,0,0,.35);filter:blur(1.5px)}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  /* ---------- Optik ---------- */
  const FUR = "#d28a45", FUR_L = "#e5a463", FUR_D = "#a9622c", EAR = "#8f4f22", INK = "#2a1b14";
  const curls = (cx, cy, rx, ry, n, r, fill, off = 0) => {
    let s = "";
    for (let i = 0; i < n; i++) { const a = off + i / n * Math.PI * 2; s += `<circle cx="${(cx + Math.cos(a) * rx).toFixed(1)}" cy="${(cy + Math.sin(a) * ry).toFixed(1)}" r="${r}" fill="${fill}" stroke="${FUR_D}" stroke-opacity=".35" stroke-width=".8"/>`; }
    return s;
  };
  const leg = (id, hx, col) =>
    `<g data-p="${id}" transform="translate(${hx},52)"><g data-r="u"><rect x="-6.5" y="-5" width="13" height="23" rx="6.5" fill="${col}"/>` +
    `<g data-r="k" transform="translate(0,15)"><rect x="-5.5" y="-2" width="11" height="17" rx="5.5" fill="${col}"/>` +
    `<ellipse cx="2" cy="12.6" rx="8.5" ry="4.3" fill="${col}" stroke="${FUR_D}" stroke-opacity=".4" stroke-width=".8"/></g></g></g>`;
  const SVG = `<svg viewBox="0 0 130 90" aria-hidden="true"><g data-p="rig">
  <g data-p="tail" transform="translate(27,44)">${curls(0, 0, 0, 0, 1, 0, FUR)}<g>
    <circle cx="-7" cy="-5" r="6.5" fill="${FUR}"/><circle cx="-11" cy="-14" r="7" fill="${FUR_L}"/><circle cx="-12" cy="-24" r="7.5" fill="${FUR}"/><circle cx="-10" cy="-32" r="6" fill="${FUR_L}"/>
  </g></g>
  ${leg("bf", 32, FUR_D)}${leg("ff", 77, FUR_D)}
  <ellipse cx="55" cy="46" rx="32" ry="18" fill="${FUR}"/>
  ${curls(55, 46, 31, 17, 20, 7.5, FUR)}
  <ellipse cx="55" cy="45" rx="26" ry="13" fill="${FUR}"/>
  ${curls(52, 42, 18, 6, 9, 6, FUR_L, .3)}
  <circle cx="78" cy="48" r="11" fill="${FUR_L}"/>
  ${leg("bn", 38, FUR)}${leg("fn", 72, FUR)}
  <g data-p="head" transform="translate(84,40)">
    <g transform="translate(-84,-40)">
      <circle cx="86" cy="42" r="12" fill="${FUR}"/>
      <circle cx="95" cy="34" r="15.5" fill="${FUR_L}" stroke="${FUR_D}" stroke-opacity=".3" stroke-width=".8"/>
      <circle cx="87" cy="23" r="7.5" fill="${FUR_L}"/><circle cx="96" cy="19.5" r="8" fill="${FUR_L}"/><circle cx="105" cy="22" r="7" fill="${FUR_L}"/><circle cx="84" cy="31" r="6.5" fill="${FUR_L}"/>
      <circle cx="96" cy="46" r="8.5" fill="${FUR_L}"/>
      <ellipse cx="108" cy="41" rx="11.5" ry="8.5" fill="${FUR_L}"/>
      <circle cx="107" cy="49" r="6.5" fill="${FUR_L}"/><circle cx="101" cy="49" r="6" fill="${FUR_L}"/>
      <path d="M104 45.5 Q110 49 116 45" stroke="${INK}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      <g data-p="tongue" transform="translate(110,47) scale(1,0)"><path d="M-3 0 Q-3.5 9 0 9 Q3.5 9 3 0Z" fill="#e8798a"/><path d="M0 1v6" stroke="#c4566a" stroke-width=".8"/></g>
      <ellipse cx="116.5" cy="37" rx="4.6" ry="3.6" fill="${INK}"/><ellipse cx="115.3" cy="35.8" rx="1.5" ry=".9" fill="#fff" fill-opacity=".55"/>
      <g data-p="eye" transform="translate(101,30)"><ellipse rx="3.2" ry="3.6" fill="${INK}"/><circle cx="1" cy="-1.2" r="1.1" fill="#fff"/></g>
      <path d="M97 24.5 q4 -3 8 -.5" stroke="${FUR_D}" stroke-width="1.4" fill="none" stroke-linecap="round"/>
    </g>
    <g data-p="ear" transform="translate(8,-14)"><g transform="translate(-92,-26)">
      <ellipse cx="91" cy="38" rx="8" ry="15" fill="${EAR}" stroke="${FUR_D}" stroke-width=".8"/>
      ${curls(91, 38, 5, 10, 7, 4.5, EAR)}
    </g></g>
  </g>
  </g></svg>`;

  /* ---------- Zustand ---------- */
  let lastX = innerWidth / 2, lastY = innerHeight / 2;
  let timer = 0, dog = null, raf = 0;
  let off = false;   // aus: Touch erkannt oder Terminal-Befehl "dog off" (gilt für die Sitzung)
  try { off = sessionStorage.getItem("dog") === "off"; } catch { /* Speicher gesperrt: Standard an */ }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const sgn = (v) => (v >= 0 ? 1 : -1);
  const schedule = () => { if (off) return; clearTimeout(timer); timer = setTimeout(spawn, IDLE_MS); };

  function spawn() {
    if (dog || document.hidden) return schedule();
    const el = document.createElement("div");
    el.className = "dog";
    el.innerHTML = `<div class="shadow"></div><div class="flip">${SVG}</div><span class="bark">wuff!</span>`;
    document.body.appendChild(el);
    const hint = document.createElement("div");
    hint.className = "dog-hint"; hint.innerHTML = "<kbd>B</kbd> drücken für Ball";
    document.body.appendChild(hint);
    const q = (p) => el.querySelector(`[data-p="${p}"]`);
    const legRef = (p) => { const g = q(p); return { g, u: g.querySelector('[data-r="u"]'), k: g.querySelector('[data-r="k"]') }; };
    const fromLeft = Math.random() < .5;
    const d = {
      el, flip: el.querySelector(".flip"), shadow: el.querySelector(".shadow"), bark: el.querySelector(".bark"),
      rig: q("rig"), tail: q("tail"), head: q("head"), ear: q("ear"), tongue: q("tongue"), eye: q("eye"),
      L: { fn: legRef("fn"), ff: legRef("ff"), bn: legRef("bn"), bf: legRef("bf") },
      x: fromLeft ? -DW : innerWidth + DW, y: groundY(), dir: fromLeft ? 1 : -1, sx: fromLeft ? 1 : -1,
      v: 0, phase: 0, t: 0, last: performance.now(), side: fromLeft ? -1 : 1,
      w: { run: 0, sit: 0, bow: 0, air: 0, pat: 0, grab: 0 },
      hint, hintOn: false, arrived: false, ball: null, fetch: false, dy: 0,
      act: null, queue: [], leaving: false, barkOff: 0,
    };
    d.act = mk({ type: "dash", tx: clamp(lastX + d.side * 120, 70, innerWidth - 70), vmax: 520 });
    dog = d;
    raf = requestAnimationFrame(tick);
  }

  const groundY = () => clamp(lastY + 26, 90, innerHeight - 4);
  const mk = (a) => ({ t: 0, dur: 1, ...a });

  /* nächste Aktion: Seite wechseln → hinlaufen → Spielaufforderung → draufspringen → patschen (→ manchmal Sitz) */
  function plan(d) {
    const side = -d.side;                       // andere Seite des Zeigers
    d.side = side;
    const tx = clamp(lastX + side * 120, 70, innerWidth - 70);
    d.queue.push({ type: "dash", tx, vmax: 380 + Math.random() * 120 });
    d.queue.push({ type: "bow", dur: .9 + Math.random() * .6 });
    d.queue.push({ type: "pounce", dur: .56 });
    d.queue.push({ type: "pat", dur: .8 });
    if (Math.random() < .45) d.queue.push({ type: "sit", dur: 1.6 + Math.random() * 1.2 });
  }

  function next(d) {
    if (!d.queue.length) plan(d);
    d.act = mk(d.queue.shift());
    if (d.act.type === "pounce") { d.act.x0 = d.x; d.act.x1 = lastX + d.side * 48; }
  }

  // Abgang: ohne Wendung geradeaus in aktueller Blickrichtung aus dem Bild, Zeiger wird ignoriert
  function exitAct(d) {
    d.queue.length = 0; d.queue = [];
    return mk({ type: "dash", tx: d.dir > 0 ? innerWidth + DW * 1.5 : -DW * 1.5, vmax: 600, exit: true });
  }

  function startChase(d) {
    d.fetch = false;
    d.act = mk({ type: "dash", vmax: 580, chase: true });
  }

  function leave() { if (dog) { dog.leaving = true; dog.fetch = false; dropBallNow(dog); } }
  function remove() { cancelAnimationFrame(raf); if (dog) { dog.el.remove(); dog.hint.remove(); dropBallNow(dog); } dog = null; if (!off) schedule(); }

  /* ---------- Ball ---------- */
  function dropBallNow(d) { if (d.ball) { d.ball.wrap.remove(); d.ball = null; } }

  function popBall(d) {
    const b = d.ball; if (!b) return;
    d.ball = null; b.wrap.style.opacity = "0";
    setTimeout(() => b.wrap.remove(), 250);
  }

  function throwBall() {
    const d = dog;
    if (!d || !d.arrived || d.leaving || d.ball) return;
    const wrap = document.createElement("div");
    wrap.className = "dog-ball"; wrap.innerHTML = '<div class="bs"></div><div class="bb"></div>';
    document.body.appendChild(wrap);
    const th = Math.random() * Math.PI * 2, sp = 380 + Math.random() * 180;
    d.ball = {
      wrap, bb: wrap.querySelector(".bb"), bs: wrap.querySelector(".bs"),
      x: lastX, gy: lastY + R, h: 0, vx: Math.cos(th) * sp, vy: Math.sin(th) * sp * .55, vh: 520,
      rot: 0, vr: 0, state: "fly",
    };
    d.fetch = true;
    d.queue = [{ type: "grab", dur: .35 }, { type: "dash", home: true, vmax: 460 }, { type: "drop", dur: .8 }];
  }

  function stepBall(d, dt) {
    const b = d.ball;
    if (b.state !== "fly") return;
    b.vh -= 1700 * dt; b.h += b.vh * dt;
    if (b.h <= 0) {
      b.h = 0;
      if (Math.abs(b.vh) > 90) { b.vh *= -.5; b.vx *= .8; b.vy *= .8; } else b.vh = 0;
    }
    b.x += b.vx * dt; b.gy += b.vy * dt;
    if (b.x < 24) { b.x = 24; b.vx = Math.abs(b.vx) * .6; } else if (b.x > innerWidth - 24) { b.x = innerWidth - 24; b.vx = -Math.abs(b.vx) * .6; }
    if (b.gy < 110) { b.gy = 110; b.vy = Math.abs(b.vy) * .6; } else if (b.gy > innerHeight - 30) { b.gy = innerHeight - 30; b.vy = -Math.abs(b.vy) * .6; }
    if (b.h === 0 && b.vh === 0) {
      const f = Math.exp(-dt * 2.6); b.vx *= f; b.vy *= f;
      if (Math.hypot(b.vx, b.vy) < 12) { b.vx = b.vy = 0; b.state = "rest"; }
    }
    b.vr = b.vx * .09; b.rot += b.vr * dt;
  }

  function placeBall(d) {
    const b = d.ball, a = d.act;
    let cx = b.x, cy = b.gy - b.h - R, shadow = true;
    const mx = d.x + d.sx * 50, my = d.y - 36 + 14 * d.w.grab + d.dy;
    if (b.state === "carried") { cx = mx; cy = my; shadow = false; }
    else if (a.type === "grab") { const p = Math.min(1, a.t / a.dur), e = p * p * (3 - 2 * p); cx = lerp(cx, mx, e); cy = lerp(cy, my, e); shadow = p < .5; }
    b.wrap.style.zIndex = shadow ? "9997" : "10000";
    b.wrap.style.transform = `translate(${cx.toFixed(1)}px,${cy.toFixed(1)}px)`;
    b.bb.style.transform = `rotate(${b.rot.toFixed(2)}rad)`;
    b.bs.style.display = shadow ? "" : "none";
    if (shadow) b.bs.style.transform = `translateY(${(b.gy - cy - R + 1).toFixed(1)}px) scale(${(1 - Math.min(.6, b.h / 160)).toFixed(2)},1)`;
  }

  function setHint(d, on) {
    if (on === d.hintOn) return;
    d.hintOn = on;
    if (on) d.hint.style.transform = `translate(${lastX}px,${lastY - 16}px) translate(-50%,-100%)`;
    d.hint.classList.toggle("on", on);
  }

  /* ---------- Animationsschleife ---------- */
  function tick(now) {
    const d = dog; if (!d) return;
    const dt = Math.min((now - d.last) / 1000, .05); d.last = now;
    d.t += dt;

    if (d.leaving && d.act.type !== "pounce" && !d.act.exit) d.act = exitAct(d);
    if (d.fetch && d.act.type !== "pounce") startChase(d);              // Ball geworfen → sofort hinterher
    const a = d.act; a.t += dt;
    const target = { run: 0, sit: 0, bow: 0, air: 0, pat: 0, grab: 0 };
    let lift = 0, airT = 0, done = false;
    const faceCursor = () => { if (Math.abs(lastX - d.x) > 10) d.dir = sgn(lastX - d.x); };

    if (a.type === "dash") {
      let nd = 0;
      if (a.chase) {                                          // Nase (nicht Körpermitte) zum Ball
        const b = d.ball;
        nd = b.x - (d.x + d.dir * 48);
        if (sgn(nd) !== d.dir && Math.abs(nd) > 20) { d.dir = sgn(b.x - d.x); nd = b.x - (d.x + d.dir * 48); }
        a.tx = d.x + nd;
      }
      else if (a.home && a.tx === undefined) {                // Nase an den Zeiger bringen, nie rückwärts laufen
        const sd = sgn(lastX - d.x), t0 = lastX - sd * 50;
        a.tx = sgn(t0 - d.x) === sd ? t0 : d.x;
      }
      const dx = a.tx - d.x, ax = Math.abs(dx);
      if (!a.chase && ax > 1) d.dir = sgn(dx);              // blickt IMMER in Laufrichtung
      const tv = a.exit ? a.vmax : Math.min(a.vmax, ax * 5 + 30);
      d.v = lerp(d.v, tv, Math.min(1, dt * 7));
      const step = Math.min(d.v * dt, ax);
      d.x += sgn(dx) * step; d.phase += step / 9;
      target.run = Math.min(1, d.v / 260);
      if (a.chase ? (ax < 6 && d.ball.state === "rest" && Math.abs(d.y - d.ball.gy) < 8) : ax < 2) done = true;
      if (a.exit && (d.x < -DW || d.x > innerWidth + DW)) return remove();
    } else {
      d.v *= Math.exp(-dt * 14);
      if (a.type !== "grab") faceCursor();
      if (a.type === "bow") { target.bow = 1; done = a.t > a.dur; }
      else if (a.type === "sit") { target.sit = 1; done = a.t > a.dur; }
      else if (a.type === "pat") { target.pat = 1; faceCursor(); done = a.t > a.dur; }
      else if (a.type === "grab") { target.grab = 1; if (a.t > a.dur) { d.ball.state = "carried"; done = true; } }
      else if (a.type === "drop") {
        if (!a.did && a.t > .15) {                                         // Ball fallen lassen
          a.did = true; const b = d.ball;
          b.x = d.x + d.sx * 50; b.gy = d.y; b.h = Math.max(0, 36 - R - 0); b.vx = b.vy = 0; b.vh = 0; b.state = "fly";
        }
        if (a.t > a.dur) { popBall(d); done = true; }
      }
      else if (a.type === "pounce") {
        const p = Math.min(1, a.t / a.dur);
        d.x = lerp(a.x0, a.x1, p);
        lift = 44 * 4 * p * (1 - p); airT = p; target.air = 1;
        if (p >= 1) { d.bark.classList.add("on"); d.barkOff = d.t + .7; done = true; }
      }
    }
    if (d.barkOff && d.t > d.barkOff) { d.bark.classList.remove("on"); d.barkOff = 0; }
    if (done) { if (d.leaving) d.act = exitAct(d); else { if (!d.arrived && a.type === "dash") d.arrived = true; if (d.fetch) startChase(d); else next(d); } }

    // Gewichte weich überblenden
    const k = Math.min(1, dt * 14);
    for (const n in target) d.w[n] = lerp(d.w[n], target[n], k);
    const yT = d.ball && d.ball.state !== "carried" && d.act.type !== "drop" ? clamp(d.ball.gy, 90, innerHeight - 4) : groundY();
    if (!d.leaving) d.y = lerp(d.y, yT, Math.min(1, dt * (d.act.chase ? 14 : 6)));   // beim Abgang nicht mehr am Zeiger kleben
    d.sx = lerp(d.sx, d.dir, Math.min(1, dt * 16));         // kurze Drehung statt hartem Spiegeln

    render(d, lift, airT);
    if (d.ball) { stepBall(d, dt); placeBall(d); }
    setHint(d, d.arrived && !d.ball && !d.leaving);
    raf = requestAnimationFrame(tick);
  }

  /* ---------- Pose ---------- */
  function render(d, lift, airT) {
    const { run, sit, bow, air, pat } = d.w, t = d.t, f = d.phase;
    const s = Math.sin(f), c = Math.cos(f), s2 = Math.sin(f * 2);
    const A = 40 * run, B = 46 * run;
    const fw = (ph) => Math.max(0, -Math.cos(f + ph));       // Schwungphase → Knie anwinkeln
    const patS = Math.sin(t * 20);

    // [Oberschenkel, Unterschenkel]; positiv = Fuß nach hinten
    const fn = [A * s - 8 * run + bow * -40 + air * -58 + pat * (-55 + 20 * patS), B * .8 * fw(0) + bow * 36 + air * 45 + pat * (65 - 20 * patS)];
    const ff = [A * -s - 8 * run + bow * -40 + air * -50, B * .8 * fw(Math.PI) + bow * 36 + air * 40];
    const bn = [A * -s * .9 + sit * -80 + air * 42, B * fw(Math.PI) + sit * 120 + air * 28];
    const bf = [A * s * .9 + sit * -78 + air * 38, B * fw(0) + sit * 118 + air * 30];
    const setLeg = (r, [u, l]) => { r.u.setAttribute("transform", `rotate(${u.toFixed(1)})`); r.k.setAttribute("transform", `translate(0,15) rotate(${l.toFixed(1)})`); };
    setLeg(d.L.fn, fn); setLeg(d.L.ff, ff); setLeg(d.L.bn, bn); setLeg(d.L.bf, bf);

    const bob = run * (Math.abs(s) * 4 + 1);
    const airPitch = air * lerp(-24, 28, clamp(airT * 1.15, 0, 1));
    const pitch = sit * -30 + bow * 15 + d.w.grab * 8 + airPitch + run * 3.5 * s2;
    const pvx = 40 - sit * 20 + bow * 44;
    const dy = -(lift + bob) + sit * 7 + bow * 3 + (1 - run) * .8 * Math.sin(t * 2.4);
    d.dy = dy;
    d.rig.setAttribute("transform", `translate(0,${dy.toFixed(1)}) rotate(${pitch.toFixed(1)} ${pvx.toFixed(0)} 84)`);

    const head = run * (-5 * s2 + 3) + sit * 16 + bow * -20 + air * -12 + pat * (12 + 6 * patS) + d.w.grab * 34 + 3 * Math.sin(t * 1.7) * (1 - run);
    d.head.setAttribute("transform", `translate(84,40) rotate(${head.toFixed(1)})`);

    const ear = 8 + run * (22 * Math.sin(f * 2 - .9) + 12) + air * -34 + bow * -12 + 3 * Math.sin(t * 3);
    d.ear.setAttribute("transform", `translate(8,-14) rotate(${ear.toFixed(1)})`);

    const wag = Math.sin(t * (11 + bow * 9 + pat * 5)) * (20 + bow * 14 + pat * 8);
    const tailBase = run * -22 + sit * 38 + bow * -28 + air * -10;
    d.tail.setAttribute("transform", `translate(27,44) rotate(${(tailBase + wag * (1 - run * .6)).toFixed(1)})`);

    const tongue = clamp(.12 + run * .85 + sit * .6 + bow * .75 + air * .8 + pat * .5 + .12 * Math.sin(t * 14), 0, 1.1);
    d.tongue.setAttribute("transform", `translate(110,47) scale(1,${tongue.toFixed(2)})`);
    d.eye.setAttribute("transform", `translate(101,30) scale(1,${(t % 3.4 < .12) ? .1 : 1})`);

    d.el.style.transform = `translate(${d.x.toFixed(1)}px,${d.y.toFixed(1)}px)`;
    d.flip.style.transform = `scaleX(${d.sx.toFixed(3)})`;
    d.shadow.style.transform = `scale(${(1 - lift / 110).toFixed(2)},1)`;
    d.shadow.style.opacity = String(clamp(1 - lift / 80, .3, 1));
  }

  /* ---------- Eingaben ---------- */
  addEventListener("touchstart", () => { off = true; clearTimeout(timer); if (dog) remove(); }, { passive: true, once: true });
  addEventListener("pointermove", (e) => {
    if (off || e.pointerType !== "mouse") return;
    if (Math.abs(e.clientX - lastX) + Math.abs(e.clientY - lastY) < 3) return;
    lastX = e.clientX; lastY = e.clientY;
    if (dog) leave(); else schedule();
  }, { passive: true });
  addEventListener("mousedown", () => { if (!off) { if (dog) leave(); else schedule(); } });
  addEventListener("keydown", (e) => {
    if (off) return;
    const t = e.target, typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    if (dog && !typing && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat && e.key.toLowerCase() === "b") throwBall();
    else if (!dog) schedule();
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden && dog) remove(); });
  /* Steuerung für den Terminal-Befehl "dog on|off" (app.js). */
  const remember = (isOff) => { try { isOff ? sessionStorage.setItem("dog", "off") : sessionStorage.removeItem("dog"); } catch { /* ohne Speicher gilt es nur bis zum Neuladen */ } };
  window.dogCtl = {
    on() { off = false; remember(false); if (!dog) spawn(); },
    off() { off = true; remember(true); clearTimeout(timer); if (dog) remove(); },
    get active() { return !off; }
  };
  schedule();
  if (window.__DOG_TEST) window.__dogTest = { spawn, get: () => dog, tick };
})();
