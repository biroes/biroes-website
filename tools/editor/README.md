# Site-Editor

Terminal-Oberfläche (TUI) zum Bearbeiten aller Inhalte von biroes.de. Sie arbeitet auf `data/site.json` und erzeugt daraus `js/data.js`, das die Webseite lädt. Die Seite selbst braucht den Editor nicht und liest `data/site.json` nie.

Java 25, Maven, [TamboUI](https://tamboui.dev) 0.7.0 (TUI), Jackson (JSON).

## Starten und bauen

Voraussetzung: **JDK 25** und **Maven**. Mit sdkman: `sdk use java 25.0.5.1+2-tem`.

```sh
tools/editor/edit.sh              # TUI (baut bei Bedarf selbst)
tools/editor/edit.sh --check      # Inhalt prüfen, Sync von js/data.js kontrollieren (Exit 1 bei Fehler)
tools/editor/edit.sh --generate   # js/data.js aus data/site.json schreiben, ohne TUI
```

Ohne das Skript, aus `tools/editor`:

```sh
mvn test                          # Tests
mvn package -DskipTests           # baut target/site-editor-1.0.0.jar + target/lib/
java -jar target/site-editor-1.0.0.jar [--root <Webprojekt>] [--check|--generate]
```

`edit.sh` prüft, dass `java` mindestens Version 25 ist, und baut neu, wenn Quellen oder `pom.xml` neuer sind als das JAR.
`--root` ist der Ordner mit `data/site.json`; ohne Angabe sucht der Editor ab dem aktuellen Verzeichnis aufwärts.

Das TUI braucht ein echtes Terminal. In IDE-Konsolen (IntelliJ, Eclipse) läuft es meist nicht. Dort `edit.sh` im Terminal starten.

## Ablauf beim Bearbeiten

1. `edit.sh` starten, Inhalt ändern, mit `s` speichern.
2. Speichern schreibt `data/site.json` und `js/data.js` und ruft danach `node --check js/data.js` (übersprungen, falls Node fehlt).
3. Beide Dateien einchecken. `js/data.js` wird **nie von Hand** bearbeitet; der Test `DataJsTest` schlägt sonst fehl.

Warum zwei Dateien: Die Seiten lesen `window.SITE` synchron beim Start, dafür ist `data.js` nötig (Regex-Literale, `SITE.logoFor`). Das ist als JSON nicht verlustfrei bearbeitbar, daher `site.json` als Quelle.

## Bedienung

Navigation wie im Finder: Enter öffnet eine Liste oder einen Eintrag bzw. bearbeitet ein Textfeld, ← geht zurück. Links die Liste, rechts die Details (ab 100 Spalten Breite).

| Taste | Wirkung |
|---|---|
| `↑` `↓` (`k` `j`), `PgUp` `PgDn`, `Pos1` `Ende` | wählen |
| `Enter`, `→` (`l`, `e`) | öffnen / bearbeiten |
| `←`, `Esc`, `Backspace` (`h`) | eine Ebene zurück |
| `n` / `N` | neuer Eintrag vor dem gewählten / am Ende |
| `c` | Listeneintrag kopieren |
| `d`, `Entf` | löschen (mit Rückfrage) |
| `[` `]` | Eintrag nach oben / unten |
| `r` | Schlüssel umbenennen (nur Links und Logo-Zuordnung) |
| `u` | rückgängig (mehrfach) |
| `s`, `Strg+S` | speichern |
| `i` | Hinweisliste, Enter springt zur Stelle |
| `?` | Hilfe |
| `q`, `Strg+C` | beenden (fragt bei Änderungen) |

Im Textdialog übernimmt `Enter`, `Esc` bricht ab. Werte sind einzeilig; Zeilenumbrüche werden zu Leerzeichen. Bei `bis` bedeutet ein leeres Feld `null` (Projekt läuft noch).

In einer Skill-Regex zeigt der Dialog live, in wie vielen der Projekte sie trifft.

## Inhalt von `data/site.json`

| Schlüssel | Inhalt |
|---|---|
| `name`, `email`, `phone`, `phoneHref`, `calendly` | Stammdaten |
| `clients` | Namen der Kundenlogo-Leiste |
| `testimonials` | Referenzen (`c` Kunde, `q` Zitat, `a` Autor, `r` Rolle) |
| `links` | Profile und Social Links (freie Schlüssel) |
| `person` | Angaben für den Chat (ohne Straße und Geburtsdaten) |
| `downloads`, `profile` | Dateien auf Google Drive (`t`, `d`, `f`, `id`, `tag`) |
| `projects` | Projekte, neueste zuerst (`c, b, von, bis, r, s, a[], tools, server, lang`) |
| `skills` | Kategorien mit `{label, pattern, flags}`; Zähler berechnet die Seite aus den Projekten |
| `logos` | Kunde → Dateiname in `assets/img/clients/<name>.png` |

`von`/`bis` stehen als `JJJJ-MM`, `bis: null` heißt laufend. Die Skill-Muster sind JavaScript-Regex; die Seite wendet sie auf Kunde, Rolle, Beschreibung, Aufgaben, Tools, Server und Sprachen jedes Projekts an.

## Prüfungen

**Fehler** (✖) blockieren das Speichern:

- `email` ungültig, `phoneHref` ohne `tel:+`, `calendly` und `links` ohne `https://`, `name` leer
- Projekt: Kunde leer, `von`/`bis` nicht `JJJJ-MM`, Ende vor Beginn
- Download/Profil: `id` oder Dateiname leer
- Skill: Anzeige leer, Regex ungültig, Flags außerhalb von `i m s u`
- Logo-Datei `assets/img/clients/<name>.png` fehlt

**Hinweise** (▲) informieren nur:

- Text mit Leerzeichen am Rand
- Projekt ohne Beschreibung
- Kunde doppelt, ohne Logo-Zuordnung oder (bei Projekten) nicht in `clients`
- `person` enthält ein Geburtsdatum oder eine Straßenadresse (bewusst nicht veröffentlicht)

Die Trefferzahl der Regex rechnet der Editor mit Java-Regex. Für die heutigen einfachen Muster (`\b`, `|`, `?`) stimmt das mit JavaScript überein; verbindlich ist die Skills-Seite im Browser.

## Aufbau

`src/main/java/de/biroes/editor/`

| Klasse | Aufgabe |
|---|---|
| `Main` | Einstieg, Argumente |
| `Editor` | TUI: Zustand, Tasten, Zeichnen (ohne Terminal testbar über `handle`/`render`) |
| `Model` | Dokument mit Änderungen, Undo, Änderungsmarke |
| `DataJs` | Generator `site.json` → `js/data.js` |
| `Rules` | Prüfungen |
| `Stats` | Regex prüfen und Treffer zählen |
| `Labels` | deutsche Feldnamen, Zeilentitel, Vorlagen für neue Einträge |
| `Json`, `Site`, `Issue` | JSON-Zugriff, Dateipfade/Speichern, Prüfergebnis |

Tests (`mvn test`): `DataJsTest` (erzeugte Datei = eingecheckte `js/data.js`, stabiles JSON), `RulesTest`, `ModelTest`, `EditorTest` (Tastenabläufe gegen einen Zeichenpuffer; schreibt nichts).

## Hinweise

- TamboUI ist jung (Repository seit Dezember 2025, APIs können sich ändern). Die Version ist in `pom.xml` fest eingetragen (`tamboui.version`).
- Der Generator formatiert `js/data.js` immer gleich. Ein kleiner Diff nach dem Speichern zeigt also nur echte Änderungen.
- Neue Felder in `site.json` (nicht nur neue Einträge) brauchen eine Anpassung in `Labels` (Anzeigename) und gegebenenfalls `DataJs` und `Rules`.
