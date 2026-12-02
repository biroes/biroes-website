---
name: update-editor
description: Prüft den Site-Editor (tools/editor, Java/Maven/TamboUI) gegen die aktuelle Struktur der Website und passt ihn bei Abweichungen an. Verwenden, wenn sich Datenstruktur oder Datennutzung der Seite ändern, z. B. neue/umbenannte Felder oder Schlüssel in data/site.json bzw. window.SITE, neue Seite oder Sektion mit Daten, geänderte Skill-Zählung, Logo-Pfade oder Chat-Personendaten in js/app.js, js/chat.js oder HTML. Auch auf Wunsch "Editor prüfen/aktualisieren". Triggers - site editor, data.js, site.json, update editor, Editor anpassen.
---

# Site-Editor an die Website anpassen

Der Editor (`tools/editor`) kennt die Struktur von `data/site.json` fest: Feldnamen, Beschriftungen, Prüfregeln und das Ausgabeformat von `js/data.js`. Ändert sich, was die Seite aus `window.SITE` liest, muss der Editor mitziehen. Dieser Ablauf findet die Abweichungen und behebt sie.

Grundlagen: `tools/editor/README.md` (Aufbau, Bedienung, Prüfungen) und `AGENTS.md`. `js/data.js` wird **nie von Hand** geändert; sie wird aus `data/site.json` erzeugt.

## Ablauf

1. **Was hat sich an der Seite geändert?** Baseline ist der letzte Commit am Editor:
   ```sh
   base=$(git log -1 --format=%H -- tools/editor)
   git log --oneline $base..HEAD -- js css '*.html' data
   git diff $base -- js/app.js js/chat.js '*.html'   # nur Stellen lesen, die SITE / Felder betreffen
   ```
   Ohne Commit-Historie zum Editor oder bei uncommitteten Änderungen: `git diff` / `git status` statt der Baseline. Hinweis: `data/site.json` selbst ändert sich durch normale Inhaltspflege; relevant ist nur, ob **Schlüssel oder Felder** neu, umbenannt oder weggefallen sind.

2. **Automatischer Abgleich:**
   ```sh
   node .agents/skills/update-editor/scripts/check-surface.mjs
   ```
   Er vergleicht, was `js/*.js` und `*.html` aus `SITE` lesen, mit `data/site.json`, `Labels`, `Stats.blob`, `Rules` und `DataJs`. `PRÜFEN` (Exit 1) heißt: Editor anpassen. `HINWEIS` ist nur Information.
   Er sieht **nicht**: ein neues Projektfeld, das die Seite als `p.neu` liest, das aber noch in keinem Datensatz steht; neue Regeln für Inhalte; Layout-Wünsche. Diese Fälle prüfst du im Diff aus Schritt 1 von Hand.

3. **Zustand des Editors:**
   ```sh
   cd tools/editor
   ./edit.sh --check     # Inhalt prüfen und Sync js/data.js ⇄ data/site.json
   mvn test              # JDK 25 nötig (sdk use java 25.0.5.1+2-tem)
   ```
   Wenn `--check` meldet, dass `js/data.js` nicht aus `data/site.json` erzeugt ist: `./edit.sh --generate`. Wenn das einen inhaltlichen Unterschied zur alten Fassung erzeugt (Schritt 5), nicht blind übernehmen.

4. **Anpassen.** Je Art der Änderung:

   | Änderung an der Seite | Anpassung im Editor (`tools/editor/src/main/java/de/biroes/editor/`) und Daten |
   |---|---|
   | Neuer Top-Level-Schlüssel (`SITE.x`) | `data/site.json` ergänzen; `Labels.ROOT` (Bezeichnung); bei neuer Reihenfolge/Format `DataJs`; ggf. Regeln in `Rules` |
   | Neues Feld in Projekt, Referenz, Download, Person … | Daten in `data/site.json` ergänzen (alle Einträge); `Labels.FIELDS`; `Rules` falls Pflicht/Format; Projektfeld, das die Seite durchsucht: `Stats.blob` (spiegelt `blob` in `app.js`); langes Feld mit eigener Zeile: `DataJs.BREAK_BEFORE` |
   | Feld umbenannt / entfernt | `data/site.json` migrieren (z. B. kleines Node-Skript, danach `--generate`), `Labels`, `Rules`, `Stats`, `DataJs`, Tests |
   | Neue Sammlung (Liste von Objekten) | Titel für Listenzeilen in `Labels.title`, Vorlage für leere Listen in `Labels.emptyItem`, Prüfregeln in `Rules`; Bezeichnungen `Labels.ROOT`/`FIELDS` |
   | Neue Map mit freien Schlüsseln (wie `links`, `logos`) | `Labels.FREE_MAPS`, ggf. Regeln |
   | Feld darf leer = `null` sein | `Labels.NULLABLE` |
   | Skill-Zählung ändert sich (`blob` in `app.js`) | `Stats.blob` angleichen; Texte im Editor, die die Felder nennen (Kommentar in `DataJs.COMMENTS`, README) |
   | Logo-Pfad/Format (`assets/img/clients/<name>.png`) | `Rules.clientsAndLogos` |
   | Chat nutzt neue `person`-Felder (`js/chat.js`) | `Labels.FIELDS`, `Rules.person` falls Datenschutz relevant |
   | Datenschutz-Regeln ändern (Straße, Geburtsdaten) | `Rules.BIRTH`/`STREET` und Kommentar in `DataJs.COMMENTS` |
   | Neue HTML-Seite ohne neue Daten | nichts am Editor |

   Neue Tests nur, wenn die Änderung ein neues Verhalten einführt (z. B. neue Regel in `RulesTest`). Bestehende Tests, die den alten Zustand festschreiben, anpassen statt umgehen.

5. **Generator-Änderung absichern.** Hat sich `DataJs` oder `data/site.json` strukturell geändert, vorher und nachher inhaltlich vergleichen:
   ```sh
   git show HEAD:js/data.js > /tmp/data.old.js
   (cd tools/editor && ./edit.sh --generate)
   node .agents/skills/update-editor/scripts/compare-data.mjs /tmp/data.old.js js/data.js
   ```
   Bei reinen Inhaltsänderungen ist ein Unterschied erwartet; bei einer reinen Struktur-/Formatänderung muss das Ergebnis `identisch` sein. Danach `node --check js/data.js`.

6. **Prüfen:**
   ```sh
   cd tools/editor && mvn test
   node ../../.agents/skills/update-editor/scripts/check-surface.mjs   # muss mit OK enden
   ```
   Bei Änderungen an Oberfläche oder Navigation (`Editor.java`) zusätzlich im echten Terminal ansehen, z. B. in tmux:
   ```sh
   tmux new-session -d -s ed -x 130 -y 36 "cd $PWD/tools/editor && ./edit.sh; sleep 30"
   tmux send-keys -t ed j j Enter; tmux capture-pane -t ed -p
   ```

7. **Doku nachziehen**, falls sich Felder, Regeln oder Bedienung geändert haben: `tools/editor/README.md` (Abschnitte "Inhalt von data/site.json", "Prüfungen") und `AGENTS.md`.

8. **Bericht:** Was war abweichend (aus dem Abgleich), was wurde geändert, welche Prüfungen mit welchem Ergebnis liefen. Nicht committen, außer es wird verlangt.

## Fallen

- `mvn -q -o exec:java` **kompiliert nicht**. Nach Code-Änderungen erst `mvn -o compile` (oder `test`/`package`), sonst läuft die alte Klasse.
- Der Editor braucht **JDK 25**. `edit.sh` bricht sonst mit Hinweis ab; `mvn` meldet "release 25 not supported".
- Die Regex-Trefferzahl im Editor rechnet mit Java-Regex. Neue Skill-Muster mit JS-Besonderheiten (Lookbehind, Unicode-Flags, benannte Gruppen) können abweichen; die Skills-Seite im Browser entscheidet.
- `data/site.json` wird nur vom Editor und dem Generator gelesen, nie von der Seite. Eine strukturelle Änderung der Daten muss deshalb immer in `js/data.js` ankommen (erzeugen + einchecken).
- Wenn die Seite eine **andere Ladeart** für Daten bekommt (z. B. kein `window.SITE` mehr), ist das ein Umbau von Generator und Editor-Ablauf, kein Feldabgleich; vorher mit dem Nutzer klären.
