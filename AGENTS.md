# Repository Guidelines

## Project Overview
Persönliche Seite von Andreas Schneider (IT-Freelancer, DE): 11 statische HTML-Seiten, ein Stylesheet, vanilla JS, Inhalte deutsch. Die Seite hat keinen Build, kein Framework, keinen Paketmanager. Besonderheiten: KI-Chat "Reason" (Modell läuft im Browser), ein Maus-Hund als Easter Egg, ein Terminal mit `fastfetch` auf der Startseite. Inhalte pflegt ein Java-TUI (`tools/editor`), das `js/data.js` erzeugt; es gehört nicht zur ausgelieferten Seite.

## Architecture & Data Flow
**Seite (Browser)**
- Skripte am Ende von `<body>`, klassisch (kein `type="module"`), Reihenfolge fest: `js/data.js` → `js/app.js` → `js/chat.js` → `js/dog.js` (alle 11 Seiten).
- **Einziger Datenkanal ist `window.SITE`** (`js/data.js`). Jede JS-Datei ist eine eigene IIFE; `$`, `esc`, `ic` sind pro Datei dupliziert, nicht geteilt.
- `app.js` injiziert Header/Footer/`#cmdk`/`#toast`, liest `document.body.dataset.page` und ruft im Boot-Block `initHome/initProjects/initSkills/initVideo/initContact` bzw. `fileRows(S.downloads|S.profile, #files)` auf; füllt außerdem `[data-email]`/`[data-years]`. `initHome` startet `initTerminal`, `initTilt`, `initToTop` – Terminal und Totop gibt es nur auf `index.html`. `blog`, `code`, `inkubator`, `impressum` haben keine Init-Funktion (Labor-Karten fest im HTML).
- **Terminal** (`initTerminal`, `cmds`-Objekt: Name → Funktion(args)): `fastfetch` (läuft als Intro; `.nf`-Layout, Rolle/Fokus/Stack/„(NRW)“ sind hartkodiert, der Rest aus `SITE`), `help, whoami, skills, projects, clients, ls, open/cd, contact, theme, dog [off], matrix, clear, date, echo, pwd, exit, sudo hire-me, rm, vim, kubectl`. Neuer Befehl = Eintrag in `cmds` + Name in der `help`-Zeile.
- **Chat (`js/chat.js`)**, Pipeline in `ask()`: `direct()` (Smalltalk, Profil-Links, Name, Kontakt, Jahre; feste Antworten ohne Modell) → `retrieve()` (BM25 über Wortstämme + berechnete Zählfakten `techFacts`) → Personen-Faktenblock (`fact: true`) direkt aus den Daten → sonst Modell (`prompt()`), Ergebnis nur anzeigen, wenn `grounded()` besteht, sonst Profil-Auszüge. Ohne Treffer fragt es das Modell nicht.
- **Modell:** `onnx-community/Qwen2.5-0.5B-Instruct`, Transformers.js 4.3.2 von cdn.jsdelivr.net, Gewichte von huggingface.co. `detect()`: WebGPU → `q4` (786 MB), sonst WASM `q8` (512 MB). Läuft im Blob-Worker (`workerMain` via `blobWorker()`); schlägt das fehl, führt `mainEngine()` dieselbe Funktion im Hauptthread aus. Wächter-Timer (30/60 s) zeigen Fehler mit „Erneut versuchen“. `AVATAR` nutzt `document.currentScript` → das Skript muss klassisch geladen werden.
- **PDF-Export:** `buildPdf()` schreibt PDF 1.4 selbst (Helvetica, WinAnsi); Button `.chat-pdf`, Datei `chat-mit-reason-JJJJ-MM-TT.pdf`.
- **Hund (`js/dog.js`):** Zustandsautomat `d.act`/`d.queue` (`dash, bow, pounce, pat, sit, grab, drop`), Pose in `render()`, Ball per `stepBall/placeBall`. Kommt nach `IDLE_MS` = 30 s Maus-Stillstand; Taste B wirft den Ball (nicht beim Tippen in INPUT/TEXTAREA/SELECT, nicht mit Strg/Cmd/Alt). Gating am Dateianfang (Mobil-UA, kein `hover/pointer:fine`, `prefers-reduced-motion`) → dann **existiert `window.dogCtl` nicht**; Aufrufer prüfen auf `undefined`. `window.dogCtl` = `{on(), off(), active}`, Zustand „aus“ in `sessionStorage("dog")`. Der CSS-Block des Hundes liegt als Template-String in `dog.js`, nicht in `style.css`.

**Inhalte (Editor)**
- `data/site.json` (Quelle) → `Model` (Undo) → `Editor` (TUI) → `Site.save` → `DataJs.render` → `js/data.js`. Die Seite liest `data/site.json` nie.
- **`js/data.js` wird nie von Hand geändert**; `DataJsTest` schlägt sonst fehl. Skill-Regex stehen in der JSON als `{label, pattern, flags}` und werden als Regex-Literale erzeugt.

## Key Directories
- `js/` – `data.js` (erzeugt), `app.js` (Seiten, Navigation, Ctrl+K-Palette, Terminal, Matrix), `chat.js`, `dog.js`.
- `css/style.css` – einziges Stylesheet (Variablen in `:root`, Hell/Dunkel über `html[data-theme]`); Hund-CSS steckt in `dog.js`.
- `data/site.json` – Quelle aller Inhalte. `assets/img/` – `logo.png`, `portrait.png`, `reason.png` (Chat-Avatar, 192×192), `clients/<kebab-name>.png` (Kundenlogos), `labor/`.
- `tools/editor/` – Java 25 / Maven / TamboUI 0.7.0: `edit.sh`, `pom.xml`, `README.md`, `src/main/java/de/biroes/editor/`, `src/test/java/de/biroes/editor/`.
- `.agents/skills/update-editor/` – Skill + `scripts/check-surface.mjs`, `compare-data.mjs`.

## Development Commands
- **Seite lokal:** `python3 -m http.server 8123` → `http://localhost:8123/` (`file://` geht auch). Syntax: `node --check js/app.js` (analog `chat.js`, `dog.js`, `data.js`).
- **Inhalte bearbeiten:** `tools/editor/edit.sh` (TUI, echtes Terminal nötig; JDK 25 + Maven, z. B. `sdk use java 25.0.5.1+2-tem`). Speichern schreibt `data/site.json` + `js/data.js` und ruft `node --check` (entfällt ohne Node).
- **Ohne TUI:** `tools/editor/edit.sh --check` (Inhalt + Sync prüfen, Exit 1 bei Fehler), `--generate` (`js/data.js` schreiben), `--root <Ordner>`.
- **Editor-Tests:** `cd tools/editor && mvn test` (relative Pfade → nur von dort); einzeln `mvn test -Dtest=DataJsTest`. Jar: `mvn package -DskipTests` → `target/site-editor-1.0.0.jar` + `target/lib/` (muss daneben liegen).
- **Falle:** `mvn exec:java` kompiliert nicht; nach Code-Änderungen erst `mvn -o compile`/`test`/`package`. `edit.sh` baut neu, wenn `src` oder `pom.xml` neuer als das JAR sind (nicht bei geänderten Daten).
- **Editor an die Seite angleichen:** `node .agents/skills/update-editor/scripts/check-surface.mjs` (Details im Skill).
- Kein Lint, kein Formatter. Git: Branch `main`; es gibt keine Root-`.gitignore`, nur `tools/editor/.gitignore` (`target/`).

## Code Conventions & Common Patterns
**JavaScript**
- IIFE + `"use strict"` (in allen drei Dateien); Zustand = Modul-`let`s (kein Store); `function initXxx()` mit frühem `return`, wenn das Host-Element fehlt.
- UI per Template-Literal + `innerHTML`; **jede dynamische Zeichenkette durch `esc()`**; Icons inline über `ic("name")` (Tabler, MIT); delegierte Listener mit `closest()`; Scroll-Handler mit `requestAnimationFrame` und `{passive: true}`.
- Fehler: `try { … } catch { /* Grund */ }` ohne Binding, sichtbare Fallbacks statt Exceptions (auch bei `sessionStorage`).
- Benennung: Datenfelder einbuchstabig (`c, b, r, s, a, q`), CSS kebab-case mit Präfix (`chat-*`, `dog-*`, `proj-*`, `nf-*`, `term-*`). Kommentare und UI-Texte deutsch.
- Bewegung/Geräte: `prefers-reduced-motion` respektieren; Hover-Effekte nur mit `(hover: hover)`; Hund nur mit Maus; Chat-Button-Label und `.nf-logo` verschwinden unter 560 px.
- **Layering fester Elemente:** `#matrix` 40, Header 50, `.totop` rechts unten 45, `.chat-fab` links unten 46, `.chat` 60, `.toast` mittig 120, `.dog-ball` 9997, `.dog-hint` 9998, `.dog` 9999. Neue feste Elemente dürfen `.totop`, `.chat-fab`, `.toast` nicht überdecken.
- Fallen: `<section>` erbt globales Padding (`section { padding … }`) – bei Overlays `padding: 0`. Chat-Modell `q4f16` liefert auf Apple-GPUs (Metal) Buchstabensalat, daher `q4`; q4/q4f16 laufen nicht auf dem WASM-Pfad.
- **Neue Seite:** `skills.html` kopieren, `<body data-page="id">`, Eintrag in `PAGES` (`app.js`), Icon in `IC`/`FIC`, `initX()` im Boot-Block. **Neues Skript:** in alle 11 Seiten nach `js/app.js`; IIFE + `"use strict"`; nur `window.SITE` lesen.

**Inhalte** (nur in `data/site.json`, danach `edit.sh` speichern/`--generate`)
- Projekt: Eintrag in `projects`, neueste zuerst; `von`/`bis` als `"JJJJ-MM"`, `bis: null` = laufend; Felder `c, b, von, bis, r, s, a[], tools, server, lang`. Skill: `{label, pattern, flags}` in `skills[].items` (Zähler berechnet die Seite aus den Projekten). Kunde: Name in `clients` + `logos` + `assets/img/clients/<name>.png`. Person für den Chat: `person` (keine Straße, keine Geburtsdaten). Links: `links`.

**Java (`tools/editor`)**
- Paket `de.biroes.editor`; alles package-private außer `Main`; `final`-Klassen mit privatem Konstruktor und statischen Methoden (`Labels`, `Rules`, `Stats`, `Json`, `DataJs`), `Site`/`Issue` sind Records. Jackson-Baum (`JsonNode`) statt POJOs; Pfade als `List<String>` (Schlüssel oder Index). Kommentare, UI-Texte, Meldungen deutsch; Abschnitte `// ---- Name ----`.
- `Editor` kennt das Terminal nur über `handle(Event)`/`render(Frame)` (testbar ohne TTY). Fehler (✖) blockieren das Speichern, Hinweise (▲) nicht.
- **Zentrales Wissen über die Datenform:** `Labels` (deutsche Namen, Zeilentitel, `emptyItem`, `FREE_MAPS`, `NULLABLE`), `Rules` (Prüfungen), `Stats.blob` (spiegelt `const blob` in `app.js`), `DataJs` (Layout, `COMMENTS`, `BREAK_BEFORE`, Sonderfall `skills`/`logos`). Änderung der Datenform → diese Stellen gemeinsam anpassen (Tabelle im Skill).

## Important Files
- `js/data.js` (erzeugt, mit `SITE.logoFor`); `js/app.js` – `PAGES`, `LAB`, `initTerminal`, Boot-Block; `js/chat.js` – `LIB`/`MODEL`, `workerMain`, `buildKB`, `retrieve`, `direct/smalltalk/linkAnswer`, `grounded`, `buildPdf`; `js/dog.js` – `IDLE_MS`, Gating, `plan/next/tick/render`, `dogCtl`; `css/style.css` – `:root`-Variablen, Chat-/Terminal-Blöcke.
- Jede Seite: Head mit Inline-Skript (Theme aus `sessionStorage` vor dem ersten Paint) und Favicon `assets/img/logo.png`; Start immer dunkel, Wechsel gilt nur pro Tab.
- Editor: `tools/editor/src/main/java/de/biroes/editor/{Main,Editor,Model,DataJs,Rules,Stats,Labels,Json,Site,Issue}.java`, `tools/editor/README.md` (Bedienung, Prüfungen), `.agents/skills/update-editor/SKILL.md`.
- Externe Dienste: cdn.jsdelivr.net, huggingface.co, drive.google.com (`downloads`/`profile[].id`), calendly.com, youtube-nocookie.com. **`impressum.html` nennt jsDelivr und Hugging Face nicht** (Chat lädt Bibliothek und 512–786 MB Modell von Dritten) – bei Datenschutz-Änderungen bedenken.

## Runtime/Tooling Preferences
- **Seite:** reines Browser-JS (ES2020+, dynamisches `import()` im Chat), keine Abhängigkeiten, kein Bundler, kein Node/Bun-Zwang. Chat braucht WebGPU für sinnvolle Geschwindigkeit; ohne läuft WASM `q8` langsam.
- **Editor:** JDK 25 (`maven.compiler.release` 25), Maven; TamboUI 0.7.0 (BOM), Jackson 2.18.2, JUnit 5.11.4; JAR mit `Enable-Native-Access: ALL-UNNAMED`. Node nur für `node --check` und die Skill-Skripte. Keine neuen Abhängigkeiten ohne Anlass; die Seite bekommt keine.

## Testing & QA
- **Editor:** JUnit Jupiter (`mvn test`): `DataJsTest` (`js/data.js` = erzeugt aus `data/site.json`; `data/site.json` muss im `Json.pretty`-Format stehen), `RulesTest` (echte Daten, Mutationen), `ModelTest` (Inline-JSON), `EditorTest` (Tasten → `render` in einen `Buffer`; schreibt nichts). Tests nutzen feste Indizes/Positionen (`projects[1]`, Menü „Projekte“ = 11× `j`, Kunde `BAMF`/`AXA`) und brechen bei Umordnung. Neue Tests nur für neues Verhalten (z. B. neue Regel); nicht abgedeckt: `Main`, `Site.save`, `Labels`.
- **Abgleich Seite ⇄ Editor:** `check-surface.mjs` (nicht Teil von `mvn test`); `compare-data.mjs <alt> <neu>` vergleicht zwei `data.js` inhaltlich.
- **Seite:** kein Framework, Prüfung im Browser. Chrome mit WebGPU (`--enable-unsafe-webgpu`); der Headless-WebKit des Agent-Browsers liefert bei WebGPU leere Ausgaben.
- Chat-Änderungen: feste Fragenliste mit Sollwerten aus den Daten über die echte Oberfläche laufen lassen (Technologie-Ja-Fragen, Person/Hobbys/Studium, Links, Smalltalk, Off-Topic „nichts im Profil“). Stichworte reichen nicht: auch den Modell-Satz lesen, kleine Modelle erfinden Details.
- Hund: `window.__DOG_TEST = true` vor `dog.js` → `window.__dogTest.{spawn,get,tick}` (umgeht die 30 s); im Terminal reicht `dog`.
- Layout: Panel/Button bei 1440×900, 1024×560 und 390×780 ansehen (kein Scrollbalken in der Chat-Startansicht, keine Überlappung mit `.totop`).
- `projekte.html`: `?q=Kafka&open=1`, `?f=Tech:Kafka` (Typ `Tech|Branche|Projekt`, mehrfach möglich), `#<id>` öffnet eine Karte.
