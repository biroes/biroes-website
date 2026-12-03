/* Chat mit dem Profil: Qwen2.5-0.5B-Instruct läuft komplett im Browser (Transformers.js, Web Worker).
   Antwortgrundlage = window.SITE (data.js): Stichwort-Suche (BM25) wählt Profil-Ausschnitte, das Modell formuliert nur die Antwort.
   Button unten LINKS: rechts unten sitzt der "nach oben"-Pfeil. */
(() => {
  "use strict";
  const S = window.SITE;
  if (!S || document.querySelector(".chat-fab")) return;

  const MODEL = "onnx-community/Qwen2.5-0.5B-Instruct";
  const MODEL_NAME = "Qwen2.5 0.5B Instruct";
  const LIB = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2";
  /* Modell-Logik. Läuft bevorzugt im Web Worker (als Blob, funktioniert von jedem Ursprung); blockiert eine CSP/Umgebung den Worker,
     läuft dieselbe Funktion im Hauptthread weiter. Kommunikation in beiden Fällen über scope.postMessage / scope.onmessage. */
  function workerMain(scope, LIB) {
    let gen = null, stopper = null;
    const loaded = {};
    const fail = (e, id) => scope.postMessage({ type: "error", id, message: String((e && e.message) || e) });
    scope.onmessage = async ({ data }) => {
      if (data.type === "load") {
        try {
          scope.postMessage({ type: "status", text: "Lade Bibliothek von cdn.jsdelivr.net …" });
          let lib;
          try { lib = await import(LIB); }
          catch (e) { throw new Error("Bibliothek konnte nicht von cdn.jsdelivr.net geladen werden (" + ((e && e.message) || e) + "). Adblocker, Firewall oder fehlende Verbindung?"); }
          lib.env.allowLocalModels = false;
          stopper = new lib.InterruptableStoppingCriteria();
          scope.postMessage({ type: "status", text: "Verbinde mit huggingface.co …" });
          gen = await lib.pipeline("text-generation", data.model, {
            device: data.device,
            dtype: data.dtype,
            progress_callback: (p) => {
              if (p.status === "initiate") scope.postMessage({ type: "status", text: "Lade " + p.file });
              else if (p.status === "progress" && p.total) {
                loaded[p.file] = p.loaded;
                scope.postMessage({ type: "progress", loaded: Object.values(loaded).reduce((a, b) => a + b, 0) });
              } else if (p.status === "ready") scope.postMessage({ type: "status", text: "Starte Modell …" });
            },
          });
          // Kurztest: manche Treiber/Gewichte liefern leere Ausgaben oder Buchstabensalat, dann lieber klar abbrechen
          const t = await gen([{ role: "user", content: "Wie heißt die Hauptstadt von Deutschland? Antworte mit einem Wort." }], { max_new_tokens: 12, do_sample: false });
          const last = t[0].generated_text.at(-1);
          if (!/berlin/i.test(String(typeof last === "string" ? last : last.content))) throw new Error("Das Modell liefert auf diesem Gerät keine brauchbaren Ausgaben (WebGPU/Treiber).");
          scope.postMessage({ type: "ready" });
        } catch (e) { fail(e); }
      } else if (data.type === "stop") {
        stopper && stopper.interrupt();
      } else if (data.type === "generate") {
        try {
          stopper.reset();
          const out = await gen(data.messages, { max_new_tokens: 160, do_sample: false, repetition_penalty: 1.05, stopping_criteria: stopper });
          const last = out[0].generated_text.at(-1);
          scope.postMessage({ type: "done", id: data.id, text: typeof last === "string" ? last : last.content });
        } catch (e) { fail(e, data.id); }
      }
    };
  }

  function blobWorker() {
    const src = `(${workerMain})(self, ${JSON.stringify(LIB)});`;
    return new Worker(URL.createObjectURL(new Blob([src], { type: "text/javascript" })), { type: "module" });
  }

  function mainEngine() {
    const e = { onmessage: null, terminate() {}, postMessage: (d) => scope.onmessage && scope.onmessage({ data: d }) };
    const scope = { postMessage: (d) => e.onmessage && e.onmessage({ data: d }), onmessage: null };
    workerMain(scope, LIB);
    return e;
  }
  const AVATAR = new URL("../assets/img/reason.png", document.currentScript.src).href;
  const P = S.projects;
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const ICON = {
    chat: '<path d="M3 20l1.3 -3.9c-2.324 -3.437 -1.426 -7.872 2.1 -10.374c3.526 -2.501 8.59 -2.296 11.845 .48c3.255 2.777 3.695 7.266 1.029 10.501c-2.666 3.235 -7.615 4.215 -11.574 2.293l-4.7 1" />',
    x: '<path d="M18 6l-12 12" /><path d="M6 6l12 12" />',
    send: '<path d="M10 14l11 -11" /><path d="M21 3l-6.5 18a.55 .55 0 0 1 -1 0l-3.5 -7l-7 -3.5a.55 .55 0 0 1 0 -1l18 -6.5" />',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2" />',
    download: '<path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2 -2v-2" /><path d="M7 11l5 5l5 -5" /><path d="M12 4l0 12" />',
  };
  const ic = (n) => `<svg class="fi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;

  /* ---------- Wissensbasis ---------- */
  const blob = (p) => [p.c, p.r, p.s, p.a.join(" "), p.tools, p.server, p.lang].join(" ");
  const md = (s) => s.slice(5, 7) + "/" + s.slice(0, 4);
  const period = (p) => `${md(p.von)} bis ${p.bis ? md(p.bis) : "heute"}`;
  const years = () => {
    const [y, m] = P.map((p) => p.von).sort()[0].split("-").map(Number), n = new Date();
    return Math.floor(((n.getFullYear() - y) * 12 + (n.getMonth() + 1 - m)) / 12);
  };
  const KB = [];   // { title, full (für die Suche), short (für den Prompt), label, href }
  const add = (title, full, short, label, href, ex, fact) => KB.push({ title, full, short: (short || full).slice(0, 800), label, href, ex: (ex || full).slice(0, 220), fact: !!fact });

  function buildKB() {
    const roles = [...new Set(P.map((p) => p.r))].slice(0, 6).join("; ");
    const pe = S.person;
    if (pe) {
      add("Name Vorname Nachname heißt voller Name", `Der volle Name ist ${pe.fullName}. Vorname: Andreas (zweiter Vorname Dirk), Nachname: Schneider. Beruf: ${pe.jobTitle}.`, null, "Profil", "profil.html", null, true);
      add("Hobbies Hobbys Hobby Freizeit Interessen privat Sport Tauchen taucht taucher Klettern klettert Kochen kocht Squash", `Hobbys von Andreas: ${pe.hobbies.join(", ")}.`, null, "Profil", "profil.html", null, true);
      add("Studium studiert Ausbildung Hochschule Universität Abschluss Master Bachelor Schule Bildung", `Ausbildung und Studium: ${pe.study}`, null, "Profil", "profil.html", null, true);
      add("Verfügbarkeit verfügbar Einsatzort Remote", `Verfügbarkeit: ${pe.availability}`, null, "Kontakt", "kontakt.html", null, true);
      add("Was ihn ausmacht macht aus Stärken Eigenschaften Persönlichkeit Teamfähigkeit", `Was Andreas ausmacht: ${pe.strengths}`, null, "Profil", "profil.html", null, true);
      add("Fokus Schwerpunkt Spezialisierung Was er ist", `Fokus: ${pe.focus} Er ist: ${pe.roles}`, null, "Profil", "profil.html", null, true);
      add("Wohnort Wohnt wohnen Standort Sitz Wipperfürth wo liegt", `Andreas wohnt und arbeitet von ${pe.home} aus. ${pe.homeInfo}`, null, "Profil", "profil.html", null, true);
    }
    add("Über Andreas Profil Erfahrung", `Andreas Schneider ist IT-Freelancer mit über ${years()} Jahren Berufserfahrung. Schwerpunkte: Java/Spring-Softwareentwicklung und DevOps rund um OpenShift und Kubernetes. ${P.length} Projekte. Rollen: ${roles}.`, null, "Profil", "profil.html");
    add("Kontakt erreichen E-Mail Telefon WhatsApp Termin Meeting", `Kontakt: E-Mail ${S.email}, Telefon ${S.phone}. Ein 30-Minuten-Video-Meeting kann über Calendly gebucht werden.`, null, "Kontakt", "kontakt.html");
    add("Kunden Auftraggeber", `Kunden und Auftraggeber: ${S.clients.join(", ")}.`, null, "Kunden", "index.html#kunden");
    P.forEach((p) => add(`${p.c} ${p.b} Projekt`,
      `Projekt bei ${p.c}, Branche ${p.b}, ${period(p)}. Rolle: ${p.r}. ${p.s} Aufgaben: ${p.a.join("; ")}. Tools: ${p.tools}. Server: ${p.server}. Technologien: ${p.lang}.`,
      `Projekt bei ${p.c}, Branche ${p.b}, ${period(p)}. Rolle: ${p.r}. ${p.s} Aufgaben: ${p.a.slice(0, 4).join("; ")}. Technik: ${p.server}; ${p.lang}.`,
      p.c, `projekte.html?q=${encodeURIComponent(p.c)}&open=1`, `${p.b}, ${period(p)}. ${p.s}`));
    Object.entries(S.skills).forEach(([cat, arr]) => {
      const rows = arr.map(([l, re]) => [l, P.filter((p) => re.test(blob(p))).length]).filter((r) => r[1] > 0).sort((a, b) => b[1] - a[1]);
      if (rows.length) add(`Skills ${cat}`, `Kenntnisse in der Kategorie ${cat}: ${rows.map(([l, c]) => `${l} (${c} Projekte)`).join(", ")}.`, null, "Skills", "skills.html");
    });
    S.testimonials.forEach((t) => add(`Referenz ${t.c} Feedback Empfehlung sagen`, `Referenz von ${t.a}, ${t.r} (${t.c}): ${t.q}`, null, "Referenzen", "index.html"));
  }

  /* ---------- Suche (BM25 über Wortstämme) ---------- */
  const STOP = new Set("der die das den dem des ein eine einer einen und oder ist sind war waren hat haben hatte wie was wer wo wann warum welche welcher welches welchen mit von für auf in im an zu bei aus nach über andreas schneider er ihm sein seine hast du kannst kann gibt es mir ich dir mich sich auch noch schon mal bitte erzähl erzähle sag sage mehr gerne erfahrung erfahrungen kennt kenntnisse gemacht hatte arbeitet arbeitete heute ihn sie hatte alt alter".split(" "));
  const ALIAS = { k8s: "kubernetes", ocp: "openshift", js: "javascript", psql: "postgres" };
  const stem = (w) => (w.length > 5 ? w.slice(0, 5) : w);
  const tokens = (s) => (s.toLowerCase().match(/[a-zäöüß0-9+#.]+/g) || []).map((w) => w.replace(/^\.+|\.+$/g, "")).filter(Boolean).map((w) => ALIAS[w] || w);
  const stems = (s) => tokens(s).filter((w) => !STOP.has(w)).map(stem);
  let IDX = null;

  function buildIndex() {
    const docs = KB.map((k) => {
      const tf = new Map();
      stems(k.title).forEach((w) => tf.set(w, (tf.get(w) || 0) + 3));   // Titel zählt mehr (Kundenname, Kategorie)
      stems(k.full).forEach((w) => tf.set(w, (tf.get(w) || 0) + 1));
      k.ts = new Set(stems(k.title));
      return { tf, len: [...tf.values()].reduce((a, b) => a + b, 0) };
    });
    const df = new Map();
    docs.forEach((d) => d.tf.forEach((_, w) => df.set(w, (df.get(w) || 0) + 1)));
    IDX = { docs, df, avg: docs.reduce((a, d) => a + d.len, 0) / docs.length };
  }

  function search(q, k = 3) {
    const qs = [...new Set(stems(q))];
    if (!qs.length) return [];
    const N = IDX.docs.length;
    const scored = IDX.docs.map((d, i) => {
      let s = 0;
      for (const w of qs) {
        const f = d.tf.get(w); if (!f) continue;
        const idf = Math.log(1 + (N - IDX.df.get(w) + .5) / (IDX.df.get(w) + .5));
        s += idf * (f * 2.2) / (f + 1.2 * (.4 + .6 * d.len / IDX.avg));
      }
      return [i, KB[i].fact && !qs.some((w) => KB[i].ts.has(w)) ? 0 : s];   // Faktenblöcke nur bei Treffer im Titel
    }).filter((r) => r[1] > 0).sort((a, b) => b[1] - a[1]);
    if (!scored.length || scored[0][1] < 1.2) return [];
    return scored.filter((r) => r[1] >= scored[0][1] * .45).slice(0, k).map((r) => KB[r[0]]);
  }

  /* Zählfakten aus den Daten (kleine Modelle zählen schlecht): kommt ein Wort der Frage in Projekten vor, wird das als fertiger Fakt mitgegeben. */
  const BLOBS = () => P.map((p) => new Set(tokens([p.r, p.s, p.a.join(" "), p.tools, p.server, p.lang].join(" "))));
  function techFacts(q) {
    const bl = BLOBS(), out = [];
    for (const t of new Set(tokens(q).filter((w) => w.length >= 3 && !STOP.has(w)))) {
      const names = P.filter((_, i) => bl[i].has(t)).map((p) => p.c);
      if (!names.length || names.length > 30) continue;
      const txt = `Fakt: "${t}" kommt in ${names.length} von ${P.length} Projekten vor, zuletzt bei ${names.slice(0, 5).join(", ")}.`;
      out.push({ title: t, full: txt, short: txt, label: "Projekte", href: `projekte.html?q=${encodeURIComponent(t)}`, ex: txt.replace(/^Fakt: /, "") });
    }
    return out.slice(0, 2);
  }
  const retrieve = (q) => { const h = [...techFacts(q), ...search(q)]; return h.slice(0, 4); };

  const prompt = (q, hits) => [
    { role: "system", content: "Du bist Reason, der KI-Assistent auf der Webseite von Andreas Schneider, einem IT-Freelancer. Antworte auf Deutsch in höchstens drei kurzen Sätzen und ausschließlich mit Informationen aus dem Kontext. Nenne Kunden, Technologien und Zeiträume genau so, wie sie im Kontext stehen. Steht die Antwort nicht im Kontext, antworte: Das weiß ich nicht." },
    { role: "user", content: `Kontext:\n${hits.map((h) => "- " + h.short).join("\n")}\n\nFrage: ${q}` },
  ];

  /* Kleine Modelle erfinden gern etwas. Antwort nur zeigen, wenn sie im Kontext verankert und sauber ist. */
  function grounded(answer, q, hits) {
    const t = answer.trim();
    if (!t || t.length > 380 || /das weiß ich nicht/i.test(t)) return false;
    if (/```|^\s*(okay|ok,)/i.test(t) || /[^\u0000-\u024F\u2010-\u2027\s]/.test(t)) return false;   // Code, Floskeln, fremde Schriften
    const ctx = new Set(stems(hits.map((h) => h.full).join(" ") + " " + q));
    const words = stems(t).filter((w) => w.length >= 4);
    if (!words.length) return false;
    return words.filter((w) => ctx.has(w)).length / words.length >= .7;
  }

  /* ---------- Direkte Antworten (kein Modell nötig) ---------- */
  const a = (href, label, ext) => `<a href="${href}"${ext ? ' target="_blank" rel="noopener"' : ""}>${esc(label)}</a>`;
  /* Profile und Kanäle aus data.js (S.links): [Schlüssel, Name, Suchwörter] */
  const LINK_DEFS = [["linkedin", "LinkedIn", /linkedin/], ["xing", "XING", /xing/], ["freelance", "freelance.de", /freelance\.?de|freelance\b/], ["freelancermap", "freelancermap", /freelancermap/],
    ["gitlab", "GitLab (Beispielprojekt)", /gitlab|quellcode/], ["youtube", "YouTube-Kanal", /youtube|videos?\b/], ["instagram", "Instagram", /instagram/],
    ["facebook", "Facebook", /facebook/], ["medium", "Medium (Blog)", /medium|blog/], ["gydra", "Gydra", /gydra/]];
  function linkAnswer(t) {
    if (!S.links) return null;
    const hit = LINK_DEFS.filter(([k, , re]) => S.links[k] && re.test(t));
    const generic = /social|soziale netz|netzwerk|\bonline\b|im netz|im internet|welche profile|alle (links|profile)|\blinks\b|profile\b/.test(t);
    const list = hit.length ? hit : generic ? LINK_DEFS.filter(([k]) => S.links[k]) : null;
    if (!list) return null;
    const li = list.map(([k, name]) => `<li>${a(S.links[k], name, 1)}</li>`).join("");
    return list.length === 1 ? `<p>${esc(list[0][1])}: ${a(S.links[list[0][0]], S.links[list[0][0]], 1)}</p>` : `<p>Hier findest du Andreas online:</p><ul>${li}</ul>`;
  }

  /* Smalltalk (Hallo, wie gehts, danke, tschüss, was kannst du): feste Antworten, nur wenn sonst nichts Inhaltliches in der Nachricht steckt */
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const SMALL = [
    ["greet", /\b(hallo+|hall[oö]chen|hi|hey|heyho|moin|servus|huhu|grüß dich|grüß gott|guten (morgen|tag|abend))\b/g],
    ["how", /\bwie geht'?s( dir| ihnen| euch)?\b|\bwie geht es( dir| ihnen| euch)?\b|\bwie läuft'?s\b|\balles (gut|klar|fit)\b|\bwie fühlst du dich\b/g],
    ["thanks", /\b(danke( schön| dir)?|vielen dank|dankeschön|merci|thx|thanks|super|toll|cool|prima|klasse|perfekt|ok(ay)?)\b/g],
    ["bye", /\b(tschüss|tschuess|tschau|ciao|bye|auf wiedersehen|bis (bald|später|dann|gleich)|schönen (tag|abend)|gute nacht)\b/g],
    ["help", /\bwas kannst du( alles)?\b|\bwas machst du\b|\bwie funktionierst du\b|\bwas kann ich (dich )?fragen\b|\bhilfe\b|^help$|\bwie kann ich dich nutzen\b/g],
  ];
  const FILL = new Set("denn so ja mal eigentlich nun also dir euch ihnen heute gerade bitte noch na reason".split(" "));
  function smalltalk(raw) {
    let n = raw.toLowerCase().replace(/[’`´]/g, "'").replace(/[^\p{L}\s']/gu, " ").replace(/\s+/g, " ").trim();
    if (!n || n.split(" ").length > 8) return null;
    const kinds = new Set();
    for (const [k, re] of SMALL) { re.lastIndex = 0; if (re.test(n)) kinds.add(k); re.lastIndex = 0; n = n.replace(re, " "); }
    if (!kinds.size) return null;
    if (kinds.has("how") && /\b(ihm|ihr|andreas|er)\b/.test(raw.toLowerCase())) return null;   // "wie geht es ihm" meint Andreas, nicht mich
    if (tokens(n).some((w) => !STOP.has(w) && !FILL.has(w))) return null;                      // es steckt noch eine echte Frage drin
    const how = kinds.has("how") ? "Mir geht's gut, danke der Nachfrage! " : "";
    if (kinds.has("help")) return `<p>${how}Ich bin <b>Reason</b>, der KI-Assistent von Andreas. Frag mich zum Beispiel:</p><ul><li>nach seinen <b>Projekten</b> und <b>Kunden</b> ("Was hat er bei BAMF gemacht?")</li><li>nach <b>Technologien</b> ("Hat er Erfahrung mit Kafka?")</li><li>nach <b>Person und Ausbildung</b> (Studium, Hobbys, Verfügbarkeit, Wohnort)</li><li>nach <b>Kontakt</b> und seinen <b>Profilen</b> (LinkedIn, XING …)</li></ul>`;
    if (kinds.has("greet") && how) return `<p>Hallo! Mir geht's gut, danke der Nachfrage. Ich bin Reason, der KI-Assistent von Andreas. Was möchtest du über ihn wissen?</p>`;
    if (kinds.has("greet")) return `<p>${pick(["Hallo! Ich bin Reason, der KI-Assistent von Andreas. Was möchtest du über ihn wissen?", "Hi! Schön, dass du da bist. Frag mich gern etwas zu Andreas' Profil, seinen Projekten oder Technologien."])}</p>`;
    if (kinds.has("how")) return `<p>Mir geht's gut, danke der Nachfrage! Als Programm in deinem Browser habe ich keine schlechten Tage. Was möchtest du über Andreas wissen?</p>`;
    if (kinds.has("thanks")) return `<p>${pick(["Gern geschehen! Wenn du noch etwas über Andreas wissen möchtest, frag einfach.", "Sehr gern! Sag Bescheid, wenn du noch Fragen zu Andreas hast."])}</p>`;
    if (kinds.has("bye")) return `<p>Tschüss und danke für dein Interesse! Wenn du Andreas direkt erreichen willst: ${a("mailto:" + S.email, S.email)}</p>`;
    return null;
  }

  function direct(q) {
    const t = q.toLowerCase();
    const st = smalltalk(q); if (st) return st;
    const lk = linkAnswer(t); if (lk) return lk;
    if (/wer bist du|wie heißt du|dein name|wer oder was bist du|bist du (eine?n? )?(ki|ai|bot|roboter|mensch)/.test(t))
      return `<p>Ich bin <b>Reason</b>, der KI-Assistent von Andreas. Ich laufe komplett in deinem Browser und beantworte Fragen zu seinem Profil, seinen Projekten und Technologien.</p>`;
    if (/kontakt|erreich|e-?mail|telefon|handynummer|whatsapp|termin|meeting|anrufen/.test(t))
      return `<p>So erreichst du Andreas:</p><ul><li>E-Mail: ${a("mailto:" + S.email, S.email)}</li><li>Telefon: ${a(S.phoneHref, S.phone)}</li><li>WhatsApp: ${a(S.links.whatsapp, "Nachricht schreiben", 1)}</li><li>${a(S.calendly, "30 Min Video-Meeting buchen", 1)}</li></ul>`;
    if (/nachname|vorname|wie heißt (er|andreas)|voller name|vollständiger name|wie lautet (sein|der) name/.test(t) && S.person)
      return `<p>Er heißt <b>${esc(S.person.fullName)}</b> (Vorname Andreas, Nachname Schneider).</p>`;
    if (/wie (viele )?jahre|wie lange .*(erfahrung|dabei|aktiv)|berufserfahrung/.test(t))
      return `<p>Andreas hat über <b>${years()} Jahre</b> Berufserfahrung als IT-Freelancer, in ${P.length} Projekten.</p>`;
    return null;
  }

  /* ---------- PDF-Export (eigener Minimal-Writer, keine Bibliothek) ---------- */
  const WIN1252 = { "€": 0x80, "…": 0x85, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97 };
  const pdfStr = (str) => {                       // reiner ASCII-String für PDF (Helvetica, WinAnsi)
    let out = "";
    for (const ch of str) {
      if (ch === "→") { out += "->"; continue; }
      if (ch === "\u00a0" || ch === "\u202f") { out += " "; continue; }
      let c = ch.codePointAt(0);
      if (WIN1252[ch] !== undefined) c = WIN1252[ch]; else if (c > 255) { out += "?"; continue; }
      if (c < 32) continue;
      if (c === 40 || c === 41 || c === 92) out += "\\" + ch;
      else if (c > 126) out += "\\" + c.toString(8).padStart(3, "0");
      else out += ch;
    }
    return out;
  };
  let measureCtx = null;
  const textW = (t, size, bold) => { measureCtx = measureCtx || document.createElement("canvas").getContext("2d"); measureCtx.font = `${bold ? "bold " : ""}${size}px Helvetica, Arial, sans-serif`; return measureCtx.measureText(t).width; };
  function wrapText(text, size, maxW, bold) {
    const lines = [];
    for (const para of text.split("\n")) {
      if (!para.trim()) { lines.push(""); continue; }
      let line = "";
      for (let w of para.split(/\s+/).filter(Boolean)) {
        while (textW(w, size, bold) > maxW) {      // überlange Wörter (URLs) umbrechen
          let k = w.length; while (k > 1 && textW(w.slice(0, k), size, bold) > maxW) k--;
          if (line) { lines.push(line); line = ""; }
          lines.push(w.slice(0, k)); w = w.slice(k);
        }
        const t = line ? line + " " + w : w;
        if (textW(t, size, bold) <= maxW) line = t; else { if (line) lines.push(line); line = w; }
      }
      lines.push(line);
    }
    return lines;
  }
  function buildPdf(title, meta, msgs) {
    const W = 595, H = 842, M = 50, maxW = W - 2 * M;
    const pages = [[]]; let y = H - M;
    const line = (text, size, bold) => {
      if (y - size < M + 16) { pages.push([]); y = H - M; }
      pages[pages.length - 1].push({ y: y - size, size, bold, text }); y -= size * 1.4;
    };
    wrapText(title, 15, maxW, true).forEach((l) => line(l, 15, true));
    y -= 2;
    meta.forEach((m) => wrapText(m, 9, maxW, false).forEach((l) => line(l, 9, false)));
    y -= 14;
    msgs.forEach((m) => {
      line(m.who, 10, true);
      wrapText(m.text, 10, maxW, false).forEach((l) => line(l, 10, false));
      y -= 9;
    });
    const objs = [];   // 1 Katalog, 2 Seitenbaum, 3/4 Schriften, danach je Seite Inhalt + Seite
    const kids = pages.map((_, i) => `${6 + 2 * i} 0 R`).join(" ");
    objs[1] = "<</Type/Catalog/Pages 2 0 R>>";
    objs[2] = `<</Type/Pages/Kids[${kids}]/Count ${pages.length}>>`;
    objs[3] = "<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>";
    objs[4] = "<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>";
    pages.forEach((ops, i) => {
      const foot = { y: 28, size: 8, bold: false, text: `biroes.de  -  Seite ${i + 1} von ${pages.length}` };
      const stream = [...ops, foot].map((o) => `BT /${o.bold ? "F2" : "F1"} ${o.size} Tf ${M} ${o.y.toFixed(1)} Td (${pdfStr(o.text)}) Tj ET`).join("\n");
      objs[5 + 2 * i] = `<</Length ${stream.length}>>\nstream\n${stream}\nendstream`;
      objs[6 + 2 * i] = `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>>>/Contents ${5 + 2 * i} 0 R>>`;
    });
    let out = "%PDF-1.4\n"; const off = [];
    for (let i = 1; i < objs.length; i++) { off[i] = out.length; out += `${i} 0 obj\n${objs[i]}\nendobj\n`; }
    const xref = out.length;
    out += `xref\n0 ${objs.length}\n0000000000 65535 f \n` + off.slice(1).map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("");
    out += `trailer\n<</Size ${objs.length}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`;
    return new Blob([out], { type: "application/pdf" });
  }
  function plain(node) {                          // HTML einer Antwort -> Text (Links als "Text (URL)")
    let s = "";
    for (const n of node.childNodes) {
      if (n.nodeType === 3) s += n.nodeValue;
      else if (n.nodeType === 1) {
        const t = n.tagName;
        if (t === "BR") s += "\n";
        else if (t === "A") { const txt = n.textContent.trim(); s += txt === n.href ? txt : `${txt} (${n.href})`; }
        else if (t === "LI") s += "• " + plain(n).trim() + "\n";
        else if (t !== "IMG") { const inner = plain(n); s += /^(P|DIV|UL)$/.test(t) ? "\n" + inner.trim() + "\n" : inner; }
      }
    }
    return s;
  }

  /* ---------- UI ---------- */
  const ROOT = document.createElement("div");
  ROOT.innerHTML = `
<button class="chat-fab" type="button" aria-label="KI-Chat zu Andreas' Profil öffnen" title="KI-Chat zu Andreas' Profil"><span class="chat-fab-ic">${ic("chat")}</span><span class="chat-fab-label" aria-hidden="true"><b>AI</b> - Chatte mit meinem Profil</span></button>
<section class="chat" id="chat" role="dialog" aria-label="Chat mit Reason, dem KI-Assistenten zu Andreas' Profil" hidden>
  <header class="chat-head">
    <img class="chat-av" src="${AVATAR}" alt="" width="40" height="40">
    <div class="chat-title"><b>Reason</b><span class="chat-model">KI-Assistent von Andreas · läuft lokal in deinem Browser</span></div>
    <button class="icon-btn chat-pdf" type="button" aria-label="Chat als PDF speichern" title="Chat als PDF speichern" hidden>${ic("download")}<span>PDF</span></button>
    <button class="icon-btn chat-close" type="button" aria-label="Chat schließen">${ic("x")}</button>
  </header>
  <div class="chat-body" aria-live="polite"></div>
  <div class="chat-sugg"></div>
  <form class="chat-form" autocomplete="off">
    <input type="text" class="chat-in" placeholder="Modell noch nicht gestartet …" maxlength="300" disabled aria-label="Frage an das Profil">
    <button class="icon-btn chat-send" type="submit" aria-label="Senden" disabled>${ic("send")}</button>
  </form>
</section>`;
  document.body.appendChild(ROOT);
  const fab = $(".chat-fab", ROOT), panel = $("#chat", ROOT), body = $(".chat-body", ROOT), sugg = $(".chat-sugg", ROOT);
  const pdfBtn = $(".chat-pdf", ROOT);
  const form = $(".chat-form", ROOT), input = $(".chat-in", ROOT), send = $(".chat-send", ROOT);

  const markLog = (d) => { d.dataset.log = "1"; pdfBtn.hidden = false; };
  const bubble = (cls, html, log) => { const d = document.createElement("div"); d.className = "msg " + cls; d.innerHTML = html; if (log) markLog(d); body.appendChild(d); body.scrollTop = body.scrollHeight; return d; };
  const toBottom = () => { body.scrollTop = body.scrollHeight; };

  /* Fähigkeiten: q4 mit WebGPU (786 MB). Die kleinere q4f16-Datei (483 MB) liefert auf einer Apple-GPU (Metal) nur Buchstabensalat.
     Ohne WebGPU: int8 auf dem Prozessor (512 MB, deutlich langsamer).
     iPhone/iPad (und Touch-Geräte mit <= 4 GB RAM): Safari beendet Tabs bei etwa 1 GB Speicher, Modell plus Laufzeit stürzen dort ab.
     Dann lädt der Chat kein Modell und antwortet direkt mit Auszügen aus dem Profil (device: null). */
  const lowMem = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
    || (navigator.maxTouchPoints > 0 && navigator.deviceMemory > 0 && navigator.deviceMemory <= 4);
  let cap = null;
  async function detect() {
    if (cap) return cap;
    if (lowMem()) return (cap = { device: null, dtype: null, mb: 0, how: "" });
    let gpu = false;
    try { gpu = !!(await navigator.gpu?.requestAdapter()); } catch { /* kein WebGPU */ }
    cap = gpu ? { device: "webgpu", dtype: "q4", mb: 786, how: "auf deiner Grafikkarte (WebGPU)" }
      : { device: "wasm", dtype: "q8", mb: 512, how: "auf deinem Prozessor (WebAssembly, ohne WebGPU deutlich langsamer)" };
    return cap;
  }

  let worker = null, ready = false, busy = false, cur = null, nextId = 1, lastQ = "", genDog = 0;

  function intro() {
    panel.dataset.state = "intro";
    body.innerHTML = "";
    sugg.innerHTML = "";
    detect().then((c) => {
      bubble("bot", `<div class="chat-intro"><img class="chat-av chat-av-lg" src="${AVATAR}" alt="" width="64" height="64"><p>Ich bin <b>Reason</b>, der KI-Assistent von Andreas. Frag mich, was du über ihn wissen willst: Projekte, Technologien, Erfahrung, Studium, Hobbys …</p></div>
${c.device ? `<p class="chat-note">Dafür lädt dein Browser einmalig das KI-Modell <b>${MODEL_NAME}</b> von Alibaba (${c.dtype}, <b>ca. ${c.mb} MB</b>) und speichert es im Cache. Danach läuft alles lokal ${c.how}: deine Fragen verlassen den Browser nicht. Das kleine Modell kann Fehler machen.</p>
<p><button type="button" class="btn chat-start">Chat starten (${c.mb} MB laden)</button></p>` : `<p class="chat-note">Auf diesem Gerät (zu wenig Arbeitsspeicher für ein KI-Modell im Browser) läuft der Chat ohne Modell: Ich suche die passenden Stellen im Profil und zeige sie direkt an. Es wird nichts geladen.</p>
<p><button type="button" class="btn chat-start">Chat starten</button></p>`}`);
      $(".chat-start", body).addEventListener("click", start);
      $(".chat-start", body).focus();
    });
  }

  function goReady(note) {
    ready = true;
    bubble("bot", `<p>${note}</p>`);
    input.disabled = false; send.disabled = false; input.placeholder = "Frag etwas zum Profil …"; input.focus();
    ["Welche Kunden hatte Andreas?", "Hat er Erfahrung mit Kafka?", "Was hat er bei BAMF gemacht?", "Wie erreiche ich ihn?"].forEach((q) => {
      const b = document.createElement("button"); b.type = "button"; b.className = "chat-chip"; b.textContent = q;
      b.addEventListener("click", () => ask(q)); sugg.appendChild(b);
    });
  }

  async function start() {
    delete panel.dataset.state;
    const c = await detect();
    body.innerHTML = "";
    if (!c.device) return goReady("Bereit. Ich antworte ohne KI-Modell direkt mit Auszügen aus dem Profil. Frag mich zum Beispiel:");
    const m = bubble("bot", `<p>Lade ${MODEL_NAME} …</p><div class="chat-bar"><i></i></div><p class="chat-note chat-pct">0 von ${c.mb} MB</p><p class="chat-note chat-stat">Starte …</p>`);
    const showError = (msg) => {
      clearTimeout(dog_);
      if (worker) worker.terminate();
      m.innerHTML = `<p>Das Modell konnte nicht geladen werden: ${esc(msg)}</p><p><button type="button" class="btn chat-retry">Erneut versuchen</button></p>`;
      $(".chat-retry", m).addEventListener("click", start);
    };
    // Wächter: kommt vom Worker gar nichts (blockiert, defekt), nicht ewig bei 0 stehen bleiben
    let dog_ = setTimeout(() => showError("Keine Antwort vom Lade-Prozess nach 30 s. Prüfe die Verbindung zu cdn.jsdelivr.net und huggingface.co (Adblocker, Firewall, VPN)."), 30000);
    const alive = () => { clearTimeout(dog_); dog_ = setTimeout(() => showError("Das Laden hängt seit 60 s. Bitte Verbindung prüfen und erneut versuchen."), 60000); };
    let got = false, inMain = false;
    const wire = (w) => {
      worker = w;
      w.onerror = (e) => {
        if (!got && !inMain) { w.terminate(); inMain = true; $(".chat-stat", m).textContent = "Worker nicht möglich, lade im Hauptthread …"; wire(mainEngine()); worker.postMessage(loadMsg); return; }
        showError(e.message || "Worker konnte nicht gestartet werden.");
      };
      w.onmessageerror = () => showError("Worker-Nachricht unlesbar.");
      w.onmessage = onMsg;
    };
    const loadMsg = { type: "load", model: MODEL, device: c.device, dtype: c.dtype };
    const onMsg = ({ data }) => {
      got = true;
      if (data.type === "status") {
        alive(); $(".chat-stat", m).textContent = data.text;
      } else if (data.type === "progress") {
        alive();
        const mb = data.loaded / 1e6, pct = Math.min(99, mb / c.mb * 100);
        $(".chat-bar i", m).style.width = pct + "%";
        $(".chat-pct", m).textContent = `${Math.round(mb)} von ${c.mb} MB`;
      } else if (data.type === "ready") {
        clearTimeout(dog_); m.remove();
        goReady("Bereit. Frag mich etwas, zum Beispiel:");
      } else if (data.type === "done") {
        finish(false, data.text);
      } else if (data.type === "error") {
        if (!ready) showError(data.message); else finish(true);
      }
    };
    try { wire(blobWorker()); } catch { inMain = true; wire(mainEngine()); }
    worker.postMessage(loadMsg);
  }

  function setBusy(b) {
    busy = b; input.disabled = b; send.disabled = false;
    send.innerHTML = ic(b ? "stop" : "send"); send.setAttribute("aria-label", b ? "Stopp" : "Senden");
    if (!b && ready) input.focus();
  }

  function finish(failed, text) {
    clearTimeout(genDog);
    if (!cur) return setBusy(false);
    const { el, hits, q } = cur;
    const ok = !failed && grounded(text || "", q, hits);
    const lead = ok
      ? `<p>${esc(text.trim()).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n+/g, "<br>")}</p><p class="chat-note">Aus dem Profil:</p>`
      : `<p>Das habe ich dazu im Profil gefunden:</p>`;
    const seen = new Set();
    const items = hits.filter((h) => !seen.has(h.href + h.label) && seen.add(h.href + h.label)).slice(0, 3)
      .map((h) => `<li><b>${esc(h.label)}</b>: ${esc(h.ex)} ${a(h.href, "→")}</li>`).join("");
    el.innerHTML = lead + `<ul class="chat-ex">${items}</ul>`;
    markLog(el);
    cur = null; setBusy(false); toBottom();
  }

  function ask(q) {
    q = q.trim(); if (!q || !ready || busy) return;
    input.value = ""; sugg.innerHTML = "";
    bubble("user", esc(q), true);
    const d = direct(q);
    if (d) { bubble("bot", d, true); lastQ = q; return; }
    // kurze Folgefrage ("und bei AXA?") mit der vorigen Frage zusammen suchen
    const hits = retrieve(/^(und|auch|aber|dann|was ist mit|wie ist es mit)\b/i.test(q) && lastQ ? lastQ + " " + q : q);
    lastQ = q;
    if (!hits.length) { bubble("bot", `<p>Dazu finde ich nichts im Profil. Frag mich nach Technologien, Kunden oder Projekten, oder schreib Andreas direkt: ${a("mailto:" + S.email, S.email)}</p>`, true); return; }
    if (hits[0].fact) {                                   // feste Angaben zur Person: direkt aus den Daten, ohne Modell
      bubble("bot", `<p>${esc(hits[0].full)}</p><p class="chat-src">${a(hits[0].href, "→ " + hits[0].label)}</p>`, true);
      return;
    }
    const el = bubble("bot", '<span class="chat-dots" aria-label="Antwort wird erzeugt">· · ·</span>');
    const id = nextId++;
    cur = { id, el, q, hits };
    setBusy(true);
    if (!worker) return finish(true);                    // ohne Modell: gleich die Profil-Auszüge zeigen
    worker.postMessage({ type: "generate", id, messages: prompt(q, hits) });
    // Wächter: hängt das Modell (zu wenig Speicher, GPU-Fehler), Modell verwerfen und mit Profil-Auszügen weitermachen
    genDog = setTimeout(() => { if (worker) worker.terminate(); worker = null; finish(true); }, 120000);
  }

  pdfBtn.addEventListener("click", () => {
    const msgs = [...body.querySelectorAll(".msg[data-log]")].filter((m) => !m.querySelector(".chat-dots"))
      .map((m) => ({ who: m.classList.contains("user") ? "Du" : "Reason", text: plain(m).replace(/\n{3,}/g, "\n\n").trim() }));
    if (!msgs.length) return;
    const d = new Date();
    const blob = buildPdf("Chat mit Reason, dem KI-Assistenten zu Andreas Schneiders Profil",
      [`${d.toLocaleString("de-DE", { dateStyle: "medium", timeStyle: "short" })} Uhr, ${location.hostname || "biroes.de"}`,
       worker ? `Die Antworten stammen von einem kleinen KI-Modell (${MODEL_NAME}), das im Browser läuft, und können Fehler enthalten.` : "Die Antworten sind Auszüge aus dem Profil auf biroes.de."], msgs);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = `chat-mit-reason-${d.toISOString().slice(0, 10)}.pdf`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  });
  form.addEventListener("submit", (e) => { e.preventDefault(); if (busy) worker && worker.postMessage({ type: "stop" }); else ask(input.value); });

  let opened = false;
  const open = () => {
    panel.hidden = false; fab.hidden = true; document.documentElement.classList.add("chat-open");
    if (!opened) { opened = true; buildKB(); buildIndex(); intro(); } else (ready ? input : $(".chat-start", body) || panel).focus?.();
  };
  const close = () => { panel.hidden = true; fab.hidden = false; document.documentElement.classList.remove("chat-open"); fab.focus(); };
  fab.addEventListener("click", open);
  $(".chat-close", ROOT).addEventListener("click", close);
  panel.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); close(); } });
})();
