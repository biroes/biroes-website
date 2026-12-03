/* biroes.de – gemeinsames Layout + Interaktionen. Reines JS, keine Abhängigkeiten. */
(() => {
  "use strict";
  const S = window.SITE;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const page = document.body.dataset.page || "index";

  const PAGES = [
    ["index", "index.html", "Start", "Übersicht, Kunden, Referenzen"],
    ["projekte", "projekte.html", "Projekte", "Kunden und Projekte der letzten Jahre"],
    ["skills", "skills.html", "Skills", "Technologien nach Projekteinsatz"],
    ["profil", "profil.html", "Profil", "Profil als PDF / Word"],
    ["code", "code.html", "Code", "Ein bisschen Code"],
    ["inkubator", "inkubator.html", "Inkubator", "BinaryHeroes Inkubator"],
    ["blog", "blog.html", "Blog", "BinaryHeroes Blog"],
    ["videos", "videos.html", "Videos", "Biroes Tutorials"],
    ["downloads", "downloads.html", "Downloads", "Schulungen und Präsentationen"],
    ["kontakt", "kontakt.html", "Kontakt", "Schreib mir oder buch ein Meeting"],
    ["impressum", "impressum.html", "Impressum", "Impressum und Datenschutz"]
  ];
  const LAB = ["code", "inkubator", "blog", "videos", "downloads"];

  /* ---------- Theme ---------- */
  const root = document.documentElement;
  // Start immer im Dark Mode (Systemeinstellung wird ignoriert). Ein Wechsel gilt nur für diese Tab-Sitzung, damit er beim Seitenwechsel bleibt.
  const saved = sessionStorage.getItem("theme");
  root.dataset.theme = saved === "light" ? "light" : "dark";
  const toggleTheme = () => {
    const t = root.dataset.theme === "light" ? "dark" : "light";
    root.dataset.theme = t; sessionStorage.setItem("theme", t);
    const b = $("#theme"); if (b) b.textContent = t === "light" ? "☾" : "☀";
    return t;
  };

  /* ---------- Header / Footer ---------- */
  const link = ([id, href, label]) => `<a href="${href}"${id === page ? ' aria-current="page"' : ""}>${label}</a>`;
  const byId = Object.fromEntries(PAGES.map((p) => [p[0], p]));
  /* Footer-Icons: Tabler Icons (MIT, https://tabler.io/icons), outline 24px, Stil per currentColor */
  const IC = {
    folder: '<path d="M5 4h4l3 3h7a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-11a2 2 0 0 1 2 -2" />',
    cpu: '<path d="M5 5m0 1a1 1 0 0 1 1 -1h12a1 1 0 0 1 1 1v12a1 1 0 0 1 -1 1h-12a1 1 0 0 1 -1 -1z" /><path d="M9 9h6v6h-6z" /><path d="M3 10h2" /><path d="M3 14h2" /><path d="M10 3v2" /><path d="M14 3v2" /><path d="M21 10h-2" /><path d="M21 14h-2" /><path d="M14 21v-2" /><path d="M10 21v-2" />',
    user: '<path d="M8 7a4 4 0 1 0 8 0a4 4 0 0 0 -8 0" /><path d="M6 21v-2a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4v2" />',
    mail: '<path d="M3 7a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v10a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-10z" /><path d="M3 7l9 6l9 -6" />',
    scale: '<path d="M7 20l10 0" /><path d="M6 6l6 -1l6 1" /><path d="M12 3l0 17" /><path d="M9 12l-3 -6l-3 6a3 3 0 0 0 6 0" /><path d="M21 12l-3 -6l-3 6a3 3 0 0 0 6 0" />',
    code: '<path d="M7 8l-4 4l4 4" /><path d="M17 8l4 4l-4 4" /><path d="M14 4l-4 16" />',
    arrowup: '<path d="M12 5l0 14" /><path d="M18 11l-6 -6" /><path d="M6 11l6 -6" />',
    flask: '<path d="M9 3l6 0" /><path d="M10 9l4 0" /><path d="M10 3v6l-4 11a.7 .7 0 0 0 .5 1h11a.7 .7 0 0 0 .5 -1l-4 -11v-6" />',
    pencil: '<path d="M4 20h4l10.5 -10.5a2.828 2.828 0 1 0 -4 -4l-10.5 10.5v4" /><path d="M13.5 6.5l4 4" />',
    play: '<path d="M7 4v16l13 -8z" />',
    download: '<path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2 -2v-2" /><path d="M7 11l5 5l5 -5" /><path d="M12 4l0 12" />',
    linkedin: '<path d="M8 11v5" /><path d="M8 8v.01" /><path d="M12 16v-5" /><path d="M16 16v-3a2 2 0 1 0 -4 0" /><path d="M3 7a4 4 0 0 1 4 -4h10a4 4 0 0 1 4 4v10a4 4 0 0 1 -4 4h-10a4 4 0 0 1 -4 -4z" />',
    xing: '<path d="M16 21l-4 -7l6.5 -11" /><path d="M7 7l2 3.5l-3 4.5" />',
    briefcase: '<path d="M3 7m0 2a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v9a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2z" /><path d="M8 7v-2a2 2 0 0 1 2 -2h4a2 2 0 0 1 2 2v2" /><path d="M12 12l0 .01" /><path d="M3 13a20 20 0 0 0 18 0" />',
    laptop: '<path d="M3 19l18 0" /><path d="M5 6m0 1a1 1 0 0 1 1 -1h12a1 1 0 0 1 1 1v8a1 1 0 0 1 -1 1h-12a1 1 0 0 1 -1 -1z" />',
    youtube: '<path d="M2 8a4 4 0 0 1 4 -4h12a4 4 0 0 1 4 4v8a4 4 0 0 1 -4 4h-12a4 4 0 0 1 -4 -4v-8z" /><path d="M10 9l5 3l-5 3z" />',
    instagram: '<path d="M4 8a4 4 0 0 1 4 -4h8a4 4 0 0 1 4 4v8a4 4 0 0 1 -4 4h-8a4 4 0 0 1 -4 -4z" /><path d="M9 12a3 3 0 1 0 6 0a3 3 0 0 0 -6 0" /><path d="M16.5 7.5v.01" />',
    facebook: '<path d="M7 10v4h3v7h4v-7h3l1 -4h-4v-2a1 1 0 0 1 1 -1h3v-4h-3a5 5 0 0 0 -5 5v2h-3" />',
    whatsapp: '<path d="M3 21l1.65 -3.8a9 9 0 1 1 3.4 2.9l-5.05 .9" /><path d="M9 10a.5 .5 0 0 0 1 0v-1a.5 .5 0 0 0 -1 0v1a5 5 0 0 0 5 5h1a.5 .5 0 0 0 0 -1h-1a.5 .5 0 0 0 0 1" />',
  };
  const ic = (n) => `<svg class="fi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;
  const FIC = { projekte: "folder", skills: "cpu", profil: "user", kontakt: "mail", impressum: "scale", code: "code", inkubator: "flask", blog: "pencil", videos: "play", downloads: "download" };
  const flink = (id) => `<li><a href="${byId[id][1]}"${id === page ? ' aria-current="page"' : ""}>${ic(FIC[id])}${byId[id][2]}</a></li>`;
  const plink = (href, icon, label) => `<li><a href="${href}" rel="noopener" target="_blank">${ic(icon)}${label}</a></li>`;
  const header = `
  <a class="skip" href="#main">Zum Inhalt</a>
  <header class="site-header"><div class="wrap bar">
    <a class="logo" href="index.html" aria-label="biroes.de Startseite"><img class="mark" src="assets/img/logo.png" alt="" width="30" height="30"><span class="p">&lt;</span>biroes<span class="p">/&gt;</span><span class="cur" aria-hidden="true"></span></a>
    <button class="icon-btn burger" id="burger" aria-expanded="false" aria-controls="nav" aria-label="Menü">☰</button>
    <nav class="nav" id="nav" aria-label="Hauptnavigation">
      ${["index", "projekte", "skills", "profil"].map((i) => link(byId[i])).join("")}
      <details class="drop${LAB.includes(page) ? " cur" : ""}"><summary>Labor ▾</summary>
        <div class="drop-menu">${LAB.map((i) => link(byId[i])).join("")}</div></details>
      ${link(byId.kontakt)}
      <div class="tools">
        <button class="icon-btn cmdk-btn" id="cmdk-open" aria-label="Befehlspalette öffnen">⌘ <span><span class="kbd">Ctrl</span> <span class="kbd">K</span></span></button>
        <button class="icon-btn" id="theme" aria-label="Hell/Dunkel umschalten">${root.dataset.theme === "light" ? "☾" : "☀"}</button>
      </div>
    </nav>
  </div></header>`;
  const footer = `
  <footer class="site-footer"><div class="wrap">
    <div class="foot">
      <div><a class="logo" href="index.html"><img class="mark" src="assets/img/logo.png" alt="" width="30" height="30"><span class="p">&lt;</span>biroes<span class="p">/&gt;</span></a>
        <p class="muted" style="margin-top:.6rem;max-width:36ch">${esc(S.name)} – IT-Freelancer. Java/Spring, OpenShift, Kubernetes, Kafka. <span id="hero-emoji" title="Binary Hero">🦸‍♂️</span></p></div>
      <div><h4>Seiten</h4><ul>${["projekte", "skills", "profil", "kontakt", "impressum"].map(flink).join("")}</ul></div>
      <div><h4>Labor</h4><ul>${LAB.map(flink).join("")}</ul></div>
      <div><h4>Profile</h4><ul>
        ${plink(S.links.linkedin, "linkedin", "LinkedIn")}
        ${plink(S.links.xing, "xing", "XING")}
        ${plink(S.links.freelance, "briefcase", "freelance.de")}
        ${plink(S.links.freelancermap, "laptop", "freelancermap")}
        ${plink(S.links.youtube, "youtube", "YouTube")}
        ${plink(S.links.instagram, "instagram", "Instagram")}
        ${plink(S.links.facebook, "facebook", "Facebook")}
        ${plink(S.links.whatsapp, "whatsapp", "WhatsApp")}</ul></div>
    </div>
    <div class="legal"><span>© ${new Date().getFullYear()} ${esc(S.name)} · BinaryHeroes</span><span>kein Tracking · keine Cookies · <a href="#" id="matrix-toggle">wake up, neo</a></span></div>
  </div></footer>
  <dialog class="cmdk" id="cmdk" aria-label="Befehlspalette">
    <input id="cmdk-q" type="text" placeholder="Seite oder Aktion suchen …" autocomplete="off" aria-label="Suche" role="combobox" aria-expanded="true" aria-controls="cmdk-list">
    <ul id="cmdk-list" role="listbox"></ul>
    <div class="foot-hint">↑↓ wählen · Enter öffnen · Esc schließen</div>
  </dialog>
  <div class="toast" id="toast" role="status" aria-live="polite"></div>`;
  document.body.insertAdjacentHTML("afterbegin", header);
  document.body.insertAdjacentHTML("beforeend", footer);
  const mainEl = $("main"); if (mainEl) mainEl.id = "main";

  const toast = (msg) => { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 2200); };

  /* nav behaviour */
  $("#burger").addEventListener("click", (e) => { const o = $("#nav").classList.toggle("open"); e.currentTarget.setAttribute("aria-expanded", o); });
  $("#theme").addEventListener("click", toggleTheme);
  document.addEventListener("click", (e) => { const d = $(".drop"); if (d && !d.contains(e.target)) d.open = false; });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { const d = $(".drop"); if (d) d.open = false; } });

  /* ---------- Matrix rain ---------- */
  let matrix = null;
  const toggleMatrix = (force) => {
    if (matrix && force !== true) { matrix.stop(); matrix = null; return false; }
    if (matrix) return true;
    const c = document.createElement("canvas"); c.id = "matrix"; c.setAttribute("aria-hidden", "true"); document.body.appendChild(c);
    const ctx = c.getContext("2d"); let w, h, cols, drops, run = true, last = 0;
    const size = 16, chars = "ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789:.=*+-<>";   // wie im Film: Halbbreiten-Katakana und Ziffern, grün (#00ff41)
    const fit = () => { w = c.width = innerWidth; h = c.height = innerHeight; cols = Math.ceil(w / size); drops = Array.from({ length: cols }, () => Math.random() * h / size); };
    fit(); addEventListener("resize", fit);
    const frame = (t) => {
      if (!run) return;
      if (t - last > 55) {
        last = t;
        ctx.fillStyle = "rgba(0,0,0,.12)"; ctx.fillRect(0, 0, w, h);
        ctx.font = size + "px monospace";
        drops.forEach((y, i) => {
          ctx.fillStyle = "#00ff41"; ctx.fillText(chars[(Math.random() * chars.length) | 0], i * size, (y - 1) * size);   // Spur: Matrix-Grün
          ctx.fillStyle = "#d8ffe2"; ctx.fillText(chars[(Math.random() * chars.length) | 0], i * size, y * size);         // Kopf: fast weiß
          drops[i] = y * size > h && Math.random() > .975 ? 0 : y + 1;
        });
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    matrix = { stop() { run = false; removeEventListener("resize", fit); c.remove(); } };
    return true;
  };
  $("#matrix-toggle").addEventListener("click", (e) => { e.preventDefault(); toast(toggleMatrix() ? "Folge dem weißen Kaninchen 🐇" : "Matrix aus"); });
  /* Konami */
  const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"]; let kpos = 0;
  document.addEventListener("keydown", (e) => {
    kpos = e.key === KONAMI[kpos] ? kpos + 1 : (e.key === KONAMI[0] ? 1 : 0);
    if (kpos === KONAMI.length) { kpos = 0; toggleMatrix(true); toast("+30 Leben. Konami-Code aktiviert 🎮"); }
  });
  $("#hero-emoji").addEventListener("click", () => toast("Binary Hero: 01001000 01101001 👋"));

  /* ---------- Command palette ---------- */
  const dlg = $("#cmdk"), q = $("#cmdk-q"), list = $("#cmdk-list");
  const actions = [
    ...PAGES.map(([id, href, label, desc]) => ({ label, desc, run: () => (location.href = href) })),
    { label: "Theme wechseln", desc: "hell / dunkel", run: () => toast("Theme: " + toggleTheme()) },
    { label: "Matrix an/aus", desc: "Easter Egg", run: () => toggleMatrix() },
    { label: "E-Mail kopieren", desc: S.email, run: () => copy(S.email) },
    { label: "Meeting buchen", desc: "30 Min Video-Call (Calendly)", run: () => window.open(S.calendly, "_blank", "noopener") },
    { label: "LinkedIn", desc: "extern", run: () => window.open(S.links.linkedin, "_blank", "noopener") },
    { label: "YouTube", desc: "extern", run: () => window.open(S.links.youtube, "_blank", "noopener") }
  ];
  let sel = 0, shown = actions;
  const draw = () => {
    list.innerHTML = shown.map((a, i) => `<li role="option" aria-selected="${i === sel}" data-i="${i}"><span>${esc(a.label)}</span><small>${esc(a.desc)}</small></li>`).join("") || '<li class="muted">Nichts gefunden – 404 im Kopf.</li>';
    const el = $('[aria-selected="true"]', list); if (el) el.scrollIntoView({ block: "nearest" });
  };
  const openCmd = () => { if (!dlg.open) { dlg.showModal(); q.value = ""; shown = actions; sel = 0; draw(); q.focus(); } };
  $("#cmdk-open").addEventListener("click", openCmd);
  q.addEventListener("input", () => { const v = q.value.toLowerCase(); shown = actions.filter((a) => (a.label + " " + a.desc).toLowerCase().includes(v)); sel = 0; draw(); });
  q.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); sel = Math.min(sel + 1, shown.length - 1); draw(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); sel = Math.max(sel - 1, 0); draw(); }
    else if (e.key === "Enter" && shown[sel]) { dlg.close(); shown[sel].run(); }
  });
  list.addEventListener("click", (e) => { const li = e.target.closest("li[data-i]"); if (li) { dlg.close(); shown[+li.dataset.i].run(); } });
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  document.addEventListener("keydown", (e) => {
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openCmd(); }
    else if (e.key === "/" && !typing) { e.preventDefault(); const s = $("#proj-q"); s ? s.focus() : openCmd(); }
  });

  /* ---------- Helpers ---------- */
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); toast("Kopiert: " + text); }
    catch { const t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove(); toast("Kopiert: " + text); }
  }
  document.addEventListener("click", (e) => { const b = e.target.closest("[data-copy]"); if (b) copy(b.dataset.copy); });

  /* Scroll reveal */
  const io = "IntersectionObserver" in window ? new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } }), { threshold: .12 }) : null;
  const reveal = () => $$(".reveal:not(.in)").forEach((el) => (io ? io.observe(el) : el.classList.add("in")));

  /* Text-Scramble (Binary Heroes) */
  $$(".scramble").forEach((el) => {
    const orig = el.textContent; let busy = false;
    el.addEventListener("mouseenter", () => {
      if (busy || reduced) return; busy = true; let i = 0;
      const t = setInterval(() => {
        el.textContent = [...orig].map((c, k) => (c === " " || k < i ? c : Math.random() > .5 ? "1" : "0")).join("");
        if ((i += 1) > orig.length) { clearInterval(t); el.textContent = orig; busy = false; }
      }, 35);
    });
  });

  /* ---------- Gemeinsame Auswertung der Projektdaten ---------- */
  const P = S.projects;
  const blob = (p) => [p.c, p.r, p.s, p.a.join(" "), p.tools, p.server, p.lang].join(" ");
  /* Gesamtzeit Berufserfahrung in vollen Jahren: frühester Projektbeginn (S.projects[].von) bis heute. */
  const totalYears = () => {
    const [y, m] = P.map((p) => p.von).sort()[0].split("-").map(Number);
    const now = new Date();
    return Math.floor(((now.getFullYear() - y) * 12 + (now.getMonth() + 1 - m)) / 12);
  };
  const uniqueClients = new Set(P.map((p) => p.c.replace(/ \/ .*/, "")));

  /* ---------- Seite: Start ---------- */
  function initHome() {
    // Stats
    const stats = { years: totalYears(), clients: S.clients.length, projects: P.length, techs: Object.values(S.skills).reduce((n, c) => n + c.length, 0) };
    $$("[data-count]").forEach((el) => {
      const end = stats[el.dataset.count]; let n = 0;
      const step = () => { n = Math.min(end, n + Math.max(1, Math.ceil(end / 30))); el.textContent = n + (el.dataset.count === "years" ? "+" : ""); if (n < end) requestAnimationFrame(step); };
      const go = () => (reduced ? (el.textContent = end + (el.dataset.count === "years" ? "+" : "")) : step());
      io ? new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { go(); o.disconnect(); } }).observe(el) : go();
    });
    // Marquee
    const stack = [["java", "Java"], ["spring boot", "Spring"], ["quarkus", "Quarkus"], ["openshift", "OpenShift"], ["kubernetes", "Kubernetes"], ["helm", "Helm"], ["argocd", "ArgoCD"], ["kafka", "Kafka"], ["debezium", "Debezium"], ["flink", "Flink"], ["keycloak", "Keycloak"], ["docker", "Docker"], ["grafana", "Grafana"], ["prometheus", "Prometheus"], ["ansible", "Ansible"], ["terraform", "Terraform"], ["vert.x", "Vert.x"], ["operators", "Operator"]];
    const m = $("#marquee");
    if (m) {
      // Zweite Hälfte nur für die Endlosschleife: für Screenreader/Tastatur ausgeblendet
      const half = (dup) => `<span class="m-half"${dup ? ' aria-hidden="true"' : ""}>` + stack.map(([s, f]) => `<span class="m-item">${s}<a class="m-add" href="projekte.html?f=${encodeURIComponent("Tech:" + f)}" title="Projekte mit ${esc(f)} anzeigen"${dup ? ' tabindex="-1"' : ""} aria-label="Projekte mit ${esc(f)} anzeigen"><span aria-hidden="true">+</span></a></span>`).join("") + "</span>";
      m.innerHTML = half(false) + half(true);
    }
    // Clients
    const cl = $("#clients"); if (cl) cl.innerHTML = S.clients.map((c) => { const f = S.logoFor(c); return `<a class="client-logo" href="projekte.html?q=${encodeURIComponent(c)}&open=1" title="${esc(c)} – Projekte ansehen">${f ? `<img src="assets/img/clients/${f}.png" alt="${esc(c)}" loading="lazy" width="175" height="100">` : esc(c)}</a>`; }).join("");
    initDonut($("#branches"));
    // Testimonials
    const box = $("#quote"); if (box) {
      let i = 0, timer;
      const pips = $("#pips");
      pips.innerHTML = S.testimonials.map((_, k) => `<button class="pip" data-k="${k}" aria-label="Referenz ${k + 1}"></button>`).join("");
      box.innerHTML = S.testimonials.map((t) => { const lf = S.logoFor(t.c);
        return `<div class="q-item" aria-hidden="true">${lf ? `<div class="q-logo"><img src="assets/img/clients/${lf}.png" alt="${esc(t.c)}" width="175" height="100"></div>` : ""}<div><blockquote>${esc(t.q)}</blockquote><cite>— ${esc(t.a)}, ${esc(t.r)}</cite></div></div>`; }).join("");
      const items = $$(".q-item", box);
      const show = (k) => {
        i = (k + S.testimonials.length) % S.testimonials.length;
        items.forEach((el, k2) => { el.classList.toggle("on", k2 === i); el.setAttribute("aria-hidden", k2 !== i); });
        $$(".pip", pips).forEach((p, k2) => p.setAttribute("aria-current", k2 === i));
      };
      const auto = () => { clearInterval(timer); if (!reduced) timer = setInterval(() => show(i + 1), 9000); };
      $("#q-prev").onclick = () => { show(i - 1); auto(); };
      $("#q-next").onclick = () => { show(i + 1); auto(); };
      pips.onclick = (e) => { const b = e.target.closest(".pip"); if (b) { show(+b.dataset.k); auto(); } };
      show(0); auto();
    }
    initTerminal();
    initTilt();
  }


  /* ---------- Branchen-Donut (SVG, Projekte je Branche aus S.projects[].b) ---------- */
  function initDonut(host) {
    if (!host) return;
    const COL = ["#ff8a3d", "#2dd4bf", "#ffd166", "#ff5a36", "#14a89a", "#ffb347", "#e8590c", "#7fe5d8", "#c2410c", "#5eead4", "#fbbf24", "#0f766e"];
    const counts = new Map();
    P.forEach((p) => counts.set(p.b, (counts.get(p.b) || 0) + 1));
    const B = [...counts].map(([n, y]) => ({ n, y })).sort((x, y) => y.y - x.y);
    const total = P.length, R = 70, C = 2 * Math.PI * R;
    const unit = (n) => (n === 1 ? "Projekt" : "Projekte");
    let acc = 0;
    const segs = B.map((b, i) => {
      const len = b.y / total * C, gap = 2;
      const d = `<circle class="seg" data-i="${i}" cx="100" cy="100" r="${R}" fill="none" stroke="${COL[i % COL.length]}" stroke-width="30" stroke-dasharray="0 ${C}" data-len="${Math.max(len - gap, 0.5)}" stroke-dashoffset="${-acc}" transform="rotate(-90 100 100)"><title>${esc(b.n)}: ${b.y} ${unit(b.y)}</title></circle>`;
      acc += len; return d;
    }).join("");
    host.innerHTML = `
      <svg viewBox="0 0 200 200" role="img" aria-label="Projekte nach Branche: ${B.map((b) => `${esc(b.n)} ${b.y}`).join(", ")}">
        ${segs}
        <text class="d-val" x="100" y="102" text-anchor="middle">${total}</text>
        <text class="d-lbl" x="100" y="120" text-anchor="middle">Projekte</text>
      </svg>
      <ul class="d-legend">${B.map((b, i) => `<li data-i="${i}"><i style="background:${COL[i % COL.length]}"></i><span>${esc(b.n)}</span><b>${b.y}</b><button type="button" class="d-add" aria-pressed="false" aria-label="Projekte der Branche ${esc(b.n)} anzeigen" title="Projekte anzeigen"><span>+</span></button></li>`).join("")}</ul>
      <div class="d-sel" hidden></div>`;
    const val = $(".d-val", host), lbl = $(".d-lbl", host), segEls = $$(".seg", host), lis = $$("li", host);
    const focus = (i) => {
      segEls.forEach((e, k) => e.classList.toggle("dim", i !== null && k !== i));
      lis.forEach((e, k) => e.classList.toggle("on", k === i));
      val.textContent = i === null ? total : B[i].y;
      lbl.textContent = i === null ? "Projekte" : B[i].n;
    };
    [...segEls, ...lis].forEach((e) => {
      const i = +e.dataset.i;
      e.addEventListener("mouseenter", () => focus(i)); e.addEventListener("mouseleave", () => focus(null));
    });
    lis.forEach((e) => { const i = +e.dataset.i; e.addEventListener("focusin", () => focus(i)); e.addEventListener("focusout", () => focus(null)); });
    /* Auswahl: + je Branche, Logos der zugehörigen Projekte unter dem Chart */
    const sel = new Set(), panel = $(".d-sel", host);
    const render = () => {
      const rows = B.map((b, i) => [b, i]).filter(([, i]) => sel.has(i)).map(([b, i]) => {
        const seen = new Set();
        const logos = P.filter((p) => p.b === b.n && !seen.has(p.c) && seen.add(p.c)).map((p) => {
          const f = S.logoFor(p.c);
          return `<a class="d-logo" href="projekte.html?q=${encodeURIComponent(p.c)}&open=1" title="${esc(p.c)} – Projekte ansehen">${f ? `<img src="assets/img/clients/${f}.png" alt="${esc(p.c)}" loading="lazy" width="88" height="50">` : esc(p.c)}</a>`;
        }).join("");
        return `<div class="d-row"><span class="d-row-t"><i style="background:${COL[i % COL.length]}"></i>${esc(b.n)}</span><div class="d-logos">${logos}</div></div>`;
      }).join("");
      panel.innerHTML = rows; panel.hidden = !rows;
    };
    const toggle = (i) => {
      sel.has(i) ? sel.delete(i) : sel.add(i);
      const on = sel.has(i);
      lis[i].classList.toggle("sel", on); $(".d-add", lis[i]).setAttribute("aria-pressed", on);
      segEls[i].classList.toggle("sel", on);
      render();
    };
    $$(".d-add", host).forEach((b) => b.addEventListener("click", () => toggle(+b.closest("li").dataset.i)));
    segEls.forEach((e) => e.addEventListener("click", () => toggle(+e.dataset.i)));
    const grow = () => segEls.forEach((e, k) => { e.style.transitionDelay = k * 70 + "ms"; e.setAttribute("stroke-dasharray", `${e.dataset.len} ${C}`); });
    reduced || !io ? grow() : new IntersectionObserver((en, o) => { if (en[0].isIntersecting) { grow(); o.disconnect(); } }, { threshold: .3 }).observe(host);
  }


  /* ---------- Portrait: 3D-Tilt Richtung Mauszeiger ---------- */
  function initTilt() {
    const box = $("#tilt"); if (!box || reduced || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const img = $("img", box), MAX = 20; // max. Kippwinkel in Grad
    let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0, active = false;
    const clamp = (v) => Math.max(-1, Math.min(1, v));
    const frame = () => {
      cx += (tx - cx) * 0.12; cy += (ty - cy) * 0.12; // weiches Nachlaufen
      img.style.transform = `perspective(600px) rotateX(${(-cy * MAX).toFixed(2)}deg) rotateY(${(cx * MAX).toFixed(2)}deg) translateZ(${active ? 18 : 0}px) scale(${active ? 1.04 : 1})`;
      box.style.setProperty("--sx", (-cx * 14).toFixed(1)); box.style.setProperty("--sy", (-cy * 14 + 6).toFixed(1));
      box.style.setProperty("--gx", (50 + cx * 38).toFixed(1) + "%"); box.style.setProperty("--gy", (50 + cy * 38).toFixed(1) + "%");
      box.style.setProperty("--go", active ? (0.25 + Math.hypot(cx, cy) * 0.35).toFixed(2) : 0);
      raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.002 ? requestAnimationFrame(frame) : 0;
    };
    const go = () => { if (!raf) raf = requestAnimationFrame(frame); };
    addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const r = img.getBoundingClientRect();
      tx = clamp((e.clientX - (r.left + r.width / 2)) / (innerWidth * 0.5));
      ty = clamp((e.clientY - (r.top + r.height / 2)) / (innerHeight * 0.5));
      active = true; go();
    }, { passive: true });
    document.documentElement.addEventListener("mouseleave", () => { tx = ty = 0; active = false; go(); });
  }

  /* ---------- "Nach oben"-Pfeil auf allen längeren Seiten: ab ca. 50 % Scrollstrecke (kurze Seiten: nie) ---------- */
  function initToTop() {
    const b = document.createElement("a");
    b.className = "totop"; b.href = "#"; b.setAttribute("aria-label", "Nach oben"); b.title = "Nach oben"; b.innerHTML = ic("arrowup");
    document.body.appendChild(b);
    b.addEventListener("click", (e) => { e.preventDefault(); scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" }); });
    let tick = false;
    const update = () => {
      tick = false;
      const max = document.documentElement.scrollHeight - innerHeight;   // Scrollstrecke; Seite kürzer als 2 Bildschirme zählt als kurz
      b.classList.toggle("show", max > innerHeight && scrollY >= max * .5);
    };
    addEventListener("scroll", () => { if (!tick) { tick = true; requestAnimationFrame(update); } }, { passive: true });
    addEventListener("resize", update);
    update();
  }

  /* ---------- Terminal ---------- */
  function initTerminal() {
    const body = $("#term-body"); if (!body) return;
    const input = $("#term-input"), hints = $("#term-hints");
    const hist = []; let hp = 0;
    const out = (html, cls = "") => { const d = document.createElement("div"); d.className = "line " + cls; d.innerHTML = html; body.insertBefore(d, $(".term-in", body)); body.scrollTop = body.scrollHeight; };
    const prompt = (cmd) => out(`<span class="ps">andreas</span><span class="dim">@</span><span class="pth">biroes</span> <span class="dim">~ $</span> ${esc(cmd)}`);
    const FEAT = ["Java / JavaEE", "Spring Boot / Data", "OpenShift", "Kubernetes", "Apache Kafka", "Helm", "Docker / Podman", "Jenkins"];
    const topSkills = () => Object.values(S.skills).flat().filter(([l]) => FEAT.includes(l)).map(([l, re]) => [l, P.filter((p) => re.test(blob(p))).length]).sort((a, b) => b[1] - a[1]);
    const nfRow = (k, v) => `<span class="pk">${k.padEnd(11)}</span>${v}`;
    const cmds = {
      fastfetch: () => {
        const logo = ["╭────────╮", "│ ‹ / ›  │", "│ biroes │", "╰────────╯"];
        const rows = [
          `<span class="ps">andreas</span><span class="dim">@</span><span class="pth">biroes</span>`,
          `<span class="dim">${"─".repeat(14)}</span>`,
          nfRow("Rolle", "IT-Freelancer"),
          nfRow("Fokus", "Java/Spring · DevOps"),
          nfRow("Stack", "OpenShift · Kubernetes · Kafka"),
          nfRow("Erfahrung", `${totalYears()}+ Jahre`),
          nfRow("Projekte", `${P.length} bei ${S.clients.length} Kunden`),
          S.person && S.person.home ? nfRow("Ort", esc(S.person.home) + " (NRW)") : "",
          nfRow("Kontakt", `<a href="mailto:${S.email}">${esc(S.email)}</a>`),
          `<span style="color:#ff8a3d">███</span><span style="color:#ffd166">███</span><span style="color:#2dd4bf">███</span><span style="color:#6cb6ff">███</span><span style="color:#6c7d8f">███</span>`
        ].filter(Boolean);
        out(`<div class="nf"><pre class="nf-logo ps">${logo.join("\n")}</pre><div class="nf-info">${rows.join("\n")}</div></div>`);
      },
      help: () => out(`Befehle: <span class="em">fastfetch</span>, <span class="em">whoami</span>, <span class="em">skills</span>, <span class="em">projects</span>, <span class="em">clients</span>, <span class="em">ls</span>, <span class="em">open &lt;seite&gt;</span>, <span class="em">contact</span>, <span class="em">theme</span>, <span class="em">dog [off]</span>, <span class="em">matrix</span>, <span class="em">clear</span>\n<span class="dim">Tipp: Pfeil hoch = Verlauf, Tab = vervollständigen. Es gibt auch Geheimnisse.</span>`),
      whoami: () => out(`<span class="pk">Andreas Schneider</span> – IT-Freelancer, ${totalYears()}+ Jahre Erfahrung.\nJava/Spring-Entwicklung &amp; DevOps rund um OpenShift und Kubernetes.\nBinary Heroes 🦸‍♂️`),
      skills: () => out(topSkills().map(([l, n]) => `${esc(l.slice(0, 18).padEnd(18))} <span class="ps">${"█".repeat(Math.round(n / P.length * 12)).padEnd(12, "░")}</span> <span class="dim">${n}/${P.length}</span>`).join("\n") + `\n<span class="dim">→ alle Skills: <a href="skills.html">skills.html</a></span>`),
      projects: () => out(P.slice(0, 6).map((p, i) => `<span class="pk">${String(i + 1).padStart(2, "0")}</span> ${esc(p.c)} <span class="dim">· ${esc(p.r)}</span>`).join("\n") + `\n<span class="dim">… ${P.length - 6} weitere → <a href="projekte.html">projekte.html</a></span>`),
      clients: () => out(esc(S.clients.join(" · "))),
      ls: () => out(PAGES.map(([, h]) => `<a href="${h}">${h}</a>`).join("  ")),
      open: (a) => { const p = PAGES.find(([id, h]) => id === (a[0] || "").replace(/\.html$/, "") || h === a[0]); if (!p) return out(`open: unbekannte Seite. Versuch <span class="em">ls</span>.`); out(`öffne ${p[1]} …`); setTimeout(() => (location.href = p[1]), 350); },
      cd: (a) => cmds.open(a),
      contact: () => out(`mail   <a href="mailto:${S.email}">${S.email}</a>\ntel    <a href="${S.phoneHref}">${S.phone}</a>\ncal    <a href="${S.calendly}" target="_blank" rel="noopener">30 Min Video-Call buchen</a>`),
      theme: () => out("Theme: " + toggleTheme()),
      dog: (a) => {
        const c = window.dogCtl, v = (a[0] || "").toLowerCase();
        if (!c) return out("dog: auf diesem Gerät nicht verfügbar (nur mit Maus und ohne reduzierte Bewegung).");
        if (v === "off") { c.off(); out(`Der Hund ist weg – bis zum nächsten <span class="em">dog</span>.`); }
        else { c.on(); input.blur(); out(`Wuff! Der Hund kommt. Maus bewegen scheucht ihn weg, <span class="em">B</span> wirft einen Ball.`); }
      },
      matrix: () => out(toggleMatrix() ? "Wake up, Neo …" : "Zurück in der Realität."),
      clear: () => $$(".line", body).forEach((l) => l.remove()),
      date: () => out(new Date().toString()),
      echo: (a) => out(esc(a.join(" "))),
      pwd: () => out("/home/andreas/biroes"),
      exit: () => out("Du kannst auschecken jederzeit, aber verlassen kannst du mich nie. 🎸"),
      sudo: (a) => a.join(" ") === "hire-me" || a[0] === "hire-me"
        ? out(`<span class="ps">[sudo] Passwort für andreas: ********</span>\nBerechtigung erteilt. Auftrag wird vorbereitet …\n→ <a href="kontakt.html">kontakt.html</a>`)
        : out("andreas ist nicht in der sudoers-Datei. Dieser Vorfall wird gemeldet. (Spaß.)"),
      "rm": () => out("Netter Versuch. Dateisystem ist read-only. Wie jede gute Prod-Umgebung."),
      vim: () => out("Du bist jetzt in vim. Viel Erfolg beim Beenden. (:q! hilft)"),
      kubectl: (a) => out(a[0] === "get" && a[1] === "pods" ? `NAME                READY   STATUS    RESTARTS\nbiroes-web-7d9f     1/1     Running   0\ncoffee-brewer-0     1/1     Running   42` : "error: You must be logged in to the server (Unauthorized)")
    };
    const run = (line) => {
      const t = line.trim(); if (!t) return;
      prompt(t); hist.push(t); hp = hist.length;
      const [c, ...a] = t.split(/\s+/);
      if (cmds[c]) cmds[c](a); else out(`${esc(c)}: command not found. <span class="dim">help zeigt alle Befehle.</span>`);
    };
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { run(input.value); input.value = ""; }
      else if (e.key === "ArrowUp") { e.preventDefault(); if (hp > 0) input.value = hist[--hp]; }
      else if (e.key === "ArrowDown") { e.preventDefault(); input.value = hp < hist.length - 1 ? hist[++hp] : ((hp = hist.length), ""); }
      else if (e.key === "Tab") { e.preventDefault(); const m = Object.keys(cmds).filter((k) => k.startsWith(input.value)); if (m.length === 1) input.value = m[0] + " "; }
      else if (e.key === "l" && e.ctrlKey) { e.preventDefault(); cmds.clear(); }
    });
    body.addEventListener("click", (e) => { if (!e.target.closest("a") && !getSelection().toString()) input.focus({ preventScroll: true }); });
    hints.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { run(b.dataset.c); input.focus({ preventScroll: true }); } });
    // Intro
    const intro = ["fastfetch"];
    if (reduced) intro.forEach(run);
    else {
      let k = 0;
      const typeCmd = (cmd, done) => { let j = 0; const t = setInterval(() => { input.value = cmd.slice(0, ++j); if (j >= cmd.length) { clearInterval(t); setTimeout(() => { run(cmd); input.value = ""; done(); }, 250); } }, 60); };
      const next = () => { if (k < intro.length) setTimeout(() => typeCmd(intro[k++], next), 500); };
      next();
    }
  }

  /* ---------- Seite: Projekte ---------- */
  function initProjects() {
    const host = $("#projects"), qi = $("#proj-q"), cnt = $("#proj-count"), chips = $("#proj-chips");
    const tags = ["Kafka", "OpenShift", "Kubernetes", "Spring", "Quarkus", "Helm", "Keycloak", "Jenkins", "Docker", "Vert.x", "SOAP", "Hibernate"];
    chips.innerHTML = tags.map((t) => `<button class="chip" aria-pressed="false" data-t="${t}">${t}</button>`).join("");
    /* Zeitraum als Jahre: "2025 – heute", "2022 – 2024", bei gleichem Jahr nur "2024". */
    const span = (p) => { const v = p.von.slice(0, 4), b = p.bis ? p.bis.slice(0, 4) : "heute"; return v === b ? v : `${v} – ${b}`; };
    const pills = (s) => s.split(/,\s*/).map((x) => `<button type="button" class="chip" data-t="${esc(x)}" aria-pressed="false" title="Zum Filter hinzufügen">${esc(x)}</button>`).join("");
    host.innerHTML = P.map((p, i) => `
      <details class="card proj reveal" data-i="${i}">
        <summary><span class="idx">${String(i + 1).padStart(2, "0")}</span>${S.logoFor(p.c) ? `<span class="plogo"><img src="assets/img/clients/${S.logoFor(p.c)}.png" alt="${esc(p.c)}" loading="lazy" width="88" height="50"></span>` : ""}
          <span><span class="t">${esc(p.c)}</span> <span class="role">· ${esc(p.r)} · ${span(p)}</span><div class="sum">${esc(p.s)}</div></span>
          <span class="tog" aria-hidden="true">+</span></summary>
        <div class="proj-body">
          <div><h4>Aufgaben</h4><ul>${p.a.map((a) => `<li>${esc(a)}</li>`).join("")}</ul></div>
          <div><h4>Tools</h4><p>${pills(p.tools)}</p>
            <h4>Server / Plattformen</h4><p>${pills(p.server)}</p>
            <h4>Sprachen &amp; Technologien</h4><p>${pills(p.lang)}</p></div>
        </div>
      </details>`).join("") + '<p class="empty" id="proj-empty" hidden>0 Treffer. <span class="muted">grep: no match.</span></p>';
    const cards = $$(".proj", host), blobs = P.map((p) => (blob(p) + " " + p.b).toLowerCase());
    /* Filter-Bubbles (mehrere Skills/Branchen/Projekte, UND-verknüpft) + freier Text */
    const bubs = [], bubHost = $("#proj-bubs"), box = qi.parentElement;
    const hasBub = (type, label) => bubs.some((b) => b.type === type && b.label.toLowerCase() === label.toLowerCase());
    const matches = (b, i) => (b.type === "Branche" ? P[i].b === b.label : b.type === "Projekt" ? P[i].c === b.label : blobs[i].includes(b.label.toLowerCase()));
    const renderBubs = () => {
      bubHost.innerHTML = bubs.map((b, i) => `<span class="bub t-${b.type}"><span>${esc(b.label)}</span><button type="button" data-i="${i}" aria-label="${esc(b.label)} aus dem Filter entfernen" title="Entfernen">×</button></span>`).join("");
      $$("button", chips).forEach((c) => c.setAttribute("aria-pressed", hasBub("Tech", c.dataset.t)));
      qi.placeholder = bubs.length ? "weiteren Filter hinzufügen …" : "grep -i …";
    };
    const apply = () => {
      const terms = qi.value.toLowerCase().split(/\s+/).filter(Boolean); let n = 0;
      cards.forEach((c, i) => {
        const ok = terms.every((t) => blobs[i].includes(t)) && bubs.every((b) => matches(b, i));
        c.hidden = !ok; if (ok) n++;
        $$(".chip", c).forEach((x) => { const t = x.dataset.t.toLowerCase(), hit = bubs.some((b) => b.type === "Tech" && t.includes(b.label.toLowerCase())); x.classList.toggle("hit", hit); x.setAttribute("aria-pressed", hit); x.title = hit ? "Aus dem Filter entfernen" : "Zum Filter hinzufügen"; });
      });
      cnt.textContent = `${n} / ${P.length} Projekte`;
      $("#proj-empty").hidden = n > 0;
      const u = new URL(location); qi.value ? u.searchParams.set("q", qi.value) : u.searchParams.delete("q");
      u.searchParams.delete("f"); bubs.forEach((b) => u.searchParams.append("f", b.type + ":" + b.label));
      history.replaceState(null, "", u);
    };
    const addBub = (type, label) => { if (!hasBub(type, label)) bubs.push({ type, label }); renderBubs(); apply(); };
    const rmBub = (i) => { bubs.splice(i, 1); renderBubs(); apply(); };
    qi.addEventListener("input", apply);
    bubHost.addEventListener("click", (e) => { const b = e.target.closest("button[data-i]"); if (b) { rmBub(+b.dataset.i); qi.focus(); } });
    box.addEventListener("click", (e) => { if (e.target === box) qi.focus(); });
    qi.addEventListener("keydown", (e) => { if (e.key === "Backspace" && !qi.value && bubs.length) rmBub(bubs.length - 1); });
    chips.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; const k = bubs.findIndex((x) => x.type === "Tech" && x.label.toLowerCase() === b.dataset.t.toLowerCase()); k >= 0 ? rmBub(k) : addBub("Tech", b.dataset.t); });
    host.addEventListener("click", (e) => {
      const chip = e.target.closest(".proj-body .chip"); if (!chip) return;
      const t = chip.dataset.t.toLowerCase(); chip.dataset.fresh = "1"; // Hover-Farbe erst nach Verlassen der Pill wieder zeigen
      if (chip.classList.contains("hit")) { for (let i = bubs.length - 1; i >= 0; i--) if (bubs[i].type === "Tech" && t.includes(bubs[i].label.toLowerCase())) bubs.splice(i, 1); renderBubs(); apply(); }
      else addBub("Tech", chip.dataset.t);
    });
    host.addEventListener("mouseout", (e) => { const chip = e.target.closest(".proj-body .chip"); if (chip && !chip.contains(e.relatedTarget)) delete chip.dataset.fresh; });

    /* Fuzzy-Vorschläge (ab 2 Zeichen): Projekte, Branchen und Technologien aus data.js */
    const cand = (() => {
      const m = new Map(), add = (type, label, sub) => { const k = type + "|" + label.toLowerCase(); if (!m.has(k)) m.set(k, { type, label, sub, q: label }); };
      const techs = new Map();
      const spell = new Map(); // häufigste Schreibweise je Tech (z. B. "OpenShift" vs "Openshift")
      P.forEach((p) => [p.tools, p.server, p.lang].join(",").split(/,\s*/).map((t) => t.trim()).filter(Boolean).forEach((t) => { const k = t.toLowerCase(), v = spell.get(k) || new Map(); v.set(t, (v.get(t) || 0) + 1); spell.set(k, v); }));
      spell.forEach((v, k) => techs.set(k, tags.find((t) => t.toLowerCase() === k) || [...v].sort((x, y) => y[1] - x[1])[0][0]));
      P.forEach((p) => add("Projekt", p.c, p.r));
      const br = new Map(); P.forEach((p) => br.set(p.b, (br.get(p.b) || 0) + 1));
      br.forEach((n, b) => add("Branche", b, `${n} ${n === 1 ? "Projekt" : "Projekte"}`));
      techs.forEach((t, k) => { const n = blobs.filter((b) => b.includes(k)).length; add("Tech", t, `${n} ${n === 1 ? "Projekt" : "Projekte"}`); });
      return [...m.values()];
    })();
    const lev = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
    /* Score: Teilstring > Wortanfang > Buchstabenfolge (ab 3 Zeichen) > Tippfehler (ab 4 Zeichen, Distanz 1) */
    const fuzzy = (q, s) => {
      s = s.toLowerCase();
      const at = s.indexOf(q);
      if (at >= 0) return { score: 1000 - at * 10 - (s.length - q.length) + (at === 0 || /\W/.test(s[at - 1]) ? 200 : 0), at };
      if (q.length >= 3) { let j = 0, gaps = 0, last = -1; for (let i = 0; i < s.length && j < q.length; i++) if (s[i] === q[j]) { if (last >= 0 && i - last > 1) gaps += i - last - 1; last = i; j++; } if (j === q.length) return { score: 500 - gaps * 5 - s.length, at: -1 }; }
      if (q.length >= 4) for (const w of s.split(/[^a-z0-9]+/)) if (w && Math.abs(w.length - q.length) <= 1 && lev(q, w) <= 1) return { score: 300 - w.length, at: -1 };
      return null;
    };
    const sug = document.createElement("ul"); sug.className = "suggest"; sug.id = "proj-suggest"; sug.setAttribute("role", "listbox"); sug.hidden = true;
    box.appendChild(sug);
    qi.setAttribute("role", "combobox"); qi.setAttribute("aria-controls", "proj-suggest"); qi.setAttribute("aria-expanded", "false"); qi.setAttribute("aria-autocomplete", "list");
    const ORDER = { Projekt: 0, Branche: 1, Tech: 2 };
    let shown = [], sel = 0;
    const closeSug = () => { sug.hidden = true; qi.setAttribute("aria-expanded", "false"); };
    const drawSug = () => {
      sug.innerHTML = shown.map((r, i) => {
        const l = r.at >= 0 ? `${esc(r.label.slice(0, r.at))}<mark>${esc(r.label.slice(r.at, r.at + r.len))}</mark>${esc(r.label.slice(r.at + r.len))}` : esc(r.label);
        return `<li role="option" data-i="${i}" aria-selected="${i === sel}"><span class="tag t-${r.type}">${r.type}</span><span class="lb">${l}</span><small>${esc(r.sub)}</small></li>`;
      }).join("");
      const el = $('[aria-selected="true"]', sug); if (el) el.scrollIntoView({ block: "nearest" });
    };
    const suggest = () => {
      const q = qi.value.trim().toLowerCase();
      if (q.length < 2 || /\s/.test(q)) return closeSug();
      shown = cand.filter((c) => !hasBub(c.type, c.label)).map((c) => { const f = fuzzy(q, c.label); return f && { ...c, ...f, len: q.length }; }).filter(Boolean)
        .sort((a, b) => b.score - a.score || ORDER[a.type] - ORDER[b.type]);
      if (shown.some((r) => r.at >= 0)) shown = shown.filter((r) => r.at >= 0); // Buchstabenfolge/Tippfehler nur, wenn es keinen Teilstring-Treffer gibt
      shown = shown.slice(0, 8);
      if (!shown.length) return closeSug();
      sel = 0; drawSug(); sug.hidden = false; qi.setAttribute("aria-expanded", "true");
    };
    const pick = (r) => {
      qi.value = ""; closeSug(); addBub(r.type, r.label); qi.focus();
      if (r.type === "Projekt") { const vis = cards.filter((c) => !c.hidden); vis.forEach((c) => (c.open = true)); if (vis[0]) vis[0].scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" }); }
    };
    qi.addEventListener("input", suggest);
    qi.addEventListener("focus", suggest);
    qi.addEventListener("keydown", (e) => {
      if (sug.hidden) return;
      if (e.key === "ArrowDown") { e.preventDefault(); sel = Math.min(sel + 1, shown.length - 1); drawSug(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); sel = Math.max(sel - 1, 0); drawSug(); }
      else if (e.key === "Enter") { e.preventDefault(); pick(shown[sel]); }
      else if (e.key === "Escape") { closeSug(); }
    });
    sug.addEventListener("mousedown", (e) => { const li = e.target.closest("li[data-i]"); if (li) { e.preventDefault(); pick(shown[+li.dataset.i]); } });
    document.addEventListener("click", (e) => { if (!box.contains(e.target)) closeSug(); });

    $("#proj-all").addEventListener("click", () => { const vis = cards.filter((c) => !c.hidden); const open = vis.some((c) => !c.open); vis.forEach((c) => (c.open = open)); $("#proj-all").textContent = open ? "alle zuklappen" : "alle aufklappen"; });
    const params = new URLSearchParams(location.search);
    if (params.get("q")) qi.value = params.get("q");
    params.getAll("f").forEach((f) => { const k = f.indexOf(":"), type = f.slice(0, k), label = f.slice(k + 1); if (["Tech", "Branche", "Projekt"].includes(type) && label && !hasBub(type, label)) bubs.push({ type, label }); });
    renderBubs();
    if (location.hash) { const el = $(location.hash); if (el) el.open = true; }
    apply();
    // Von Logos der Startseite (?open=1): Treffer aufgeklappt zeigen; sonst bleiben alle zu.
    if (params.get("open")) {
      cards.filter((c) => !c.hidden).forEach((c) => (c.open = true));
      $("#proj-all").textContent = "alle zuklappen";
      const u = new URL(location); u.searchParams.delete("open"); history.replaceState(null, "", u);
    }
    reveal();
  }

  /* ---------- Seite: Skills ---------- */
  function initSkills() {
    const host = $("#skills"); const total = P.length;
    const cc = $("#cat-count"); if (cc) cc.textContent = Object.keys(S.skills).length;
    const texts = P.map(blob);
    host.innerHTML = Object.entries(S.skills).map(([cat, arr]) => {
      const rows = arr.map(([label, re]) => [label, texts.filter((t) => re.test(t)).length]).filter((r) => r[1] > 0).sort((a, b) => b[1] - a[1]);
      return `<section class="card skill-cat reveal" aria-labelledby="c-${esc(cat)}"><h3 id="c-${esc(cat)}"><span><span class="accent">#</span> ${esc(cat)}</span><small>${rows.length} Einträge</small></h3>
        ${rows.map(([l, n]) => `<div class="skill"><a href="projekte.html?q=${encodeURIComponent(l.split(/[ /(]/)[0])}" title="Projekte mit ${esc(l)} anzeigen">${esc(l)}</a><span class="n">${n}/${total}</span><div class="bar-t"><i data-w="${Math.max(4, Math.round(n / total * 100))}"></i></div></div>`).join("")}</section>`;
    }).join("");
    host.querySelectorAll("section").forEach((s) => { s.style.padding = "1.25rem"; });
    const fill = () => $$(".bar-t i").forEach((i) => (i.style.width = i.dataset.w + "%"));
    reduced || !io ? fill() : $$(".skill-cat", host).forEach((s) => new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { $$("i", s).forEach((i) => (i.style.width = i.dataset.w + "%")); o.disconnect(); } }, { threshold: .2 }).observe(s));
    reveal();
  }

  /* ---------- Seite: Videos (Click-to-load, kein Tracking vorab) ---------- */
  function initVideo() {
    const v = $("#video"); if (!v) return;
    v.querySelector("button").addEventListener("click", () => {
      // YouTube liefert Fehler 153 ohne Referrer (z. B. bei file://): dann direkt auf YouTube öffnen.
      if (!/^https?:$/.test(location.protocol)) { window.open("https://www.youtube.com/watch?v=49ppDY7mhDo", "_blank", "noopener"); return; }
      v.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/49ppDY7mhDo?autoplay=1" title="Biroes Tutorial" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>';
    });
  }

  /* ---------- Seite: Downloads / Profil ---------- */
  function fileRows(items, host) {
    host.innerHTML = items.map((d) => `<div class="card row reveal"><span class="ico">${d.tag}</span>
      <div class="grow"><b>${esc(d.t)}</b>${d.d ? `<p>${esc(d.d)}</p>` : ""}<p class="mono" style="font-size:.78rem">${esc(d.f)}</p></div>
      <a class="btn" href="https://drive.google.com/uc?id=${d.id}&export=download" rel="noopener" target="_blank" download>↓ Download</a>
      <a class="btn ghost" href="https://drive.google.com/open?id=${d.id}" rel="noopener" target="_blank">Ansehen</a></div>`).join("");
    reveal();
  }

  /* ---------- Seite: Kontakt ---------- */
  function initContact() {
    const f = $("#contact-form"); if (!f) return;
    f.addEventListener("submit", (e) => {
      e.preventDefault();
      const d = new FormData(f);
      const subject = `Anfrage: ${d.get("topic")} – ${d.get("name")}`;
      const bodyTxt = `${d.get("msg")}\n\n--\n${d.get("name")}\n${d.get("email")}${d.get("company") ? "\n" + d.get("company") : ""}`;
      location.href = `mailto:${S.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyTxt)}`;
      toast("Dein Mailprogramm öffnet sich …");
    });
  }

  /* ---------- Boot ---------- */
  $$("[data-email]").forEach((el) => { el.href = "mailto:" + S.email; if (!el.textContent.trim()) el.textContent = S.email; });
  $$("[data-years]").forEach((el) => (el.textContent = totalYears()));
  if (page === "index") initHome();
  if (page === "projekte") initProjects();
  if (page === "skills") initSkills();
  if (page === "videos") initVideo();
  if (page === "downloads") fileRows(S.downloads, $("#files"));
  if (page === "profil") fileRows(S.profile, $("#files"));
  if (page === "kontakt") initContact();
  initToTop();
  reveal();
})();
