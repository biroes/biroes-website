package de.biroes.editor;

import com.fasterxml.jackson.databind.JsonNode;
import dev.tamboui.layout.Constraint;
import dev.tamboui.layout.Layout;
import dev.tamboui.layout.Rect;
import dev.tamboui.style.Color;
import dev.tamboui.style.Overflow;
import dev.tamboui.style.Style;
import dev.tamboui.terminal.Frame;
import dev.tamboui.text.Line;
import dev.tamboui.text.Span;
import dev.tamboui.text.Text;
import dev.tamboui.tui.TuiConfig;
import dev.tamboui.tui.TuiRunner;
import dev.tamboui.tui.event.Event;
import dev.tamboui.tui.event.KeyCode;
import dev.tamboui.tui.event.KeyEvent;
import dev.tamboui.tui.event.PasteEvent;
import dev.tamboui.tui.event.ResizeEvent;
import dev.tamboui.tui.event.TextEditing;
import dev.tamboui.widgets.Clear;
import dev.tamboui.widgets.block.Block;
import dev.tamboui.widgets.block.BorderType;
import dev.tamboui.widgets.block.Borders;
import dev.tamboui.widgets.input.TextArea;
import dev.tamboui.widgets.input.TextAreaState;
import dev.tamboui.widgets.input.TextInput;
import dev.tamboui.widgets.input.TextInputState;
import dev.tamboui.widgets.list.ListItem;
import dev.tamboui.widgets.list.ListState;
import dev.tamboui.widgets.list.ListWidget;
import dev.tamboui.widgets.paragraph.Paragraph;

import java.io.IOException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Terminal-Oberfläche zum Bearbeiten von data/site.json. Navigation wie im Finder: Enter öffnet einen
 * Knoten (Liste, Eintrag) oder bearbeitet ein Textfeld, ← geht zurück. Die Klasse kennt das Terminal
 * nur über {@link #handle(Event)} und {@link #render(Frame)}, damit sie ohne TTY testbar bleibt.
 */
final class Editor {
    private enum Mode { BROWSE, EDIT, KEY, CONFIRM, ISSUES, HELP }
    private enum KeyPurpose { NEW_ENTRY, RENAME }

    private static final Color ACCENT = Color.rgb(255, 138, 61);
    private static final Style S_ACCENT = Style.EMPTY.fg(ACCENT);
    private static final Style S_DIM = Style.EMPTY.fg(Color.GRAY);
    private static final Style S_ERR = Style.EMPTY.fg(Color.LIGHT_RED);
    private static final Style S_WARN = Style.EMPTY.fg(Color.LIGHT_YELLOW);
    private static final Style S_OK = Style.EMPTY.fg(Color.LIGHT_GREEN);
    private static final Style S_BOLD = Style.EMPTY.bold();
    private static final Style S_SELECT = Style.EMPTY.fg(Color.BLACK).bg(ACCENT);

    private final Site site;
    private final Model model;
    private TuiRunner runner;

    private Mode mode = Mode.BROWSE;
    private List<String> path = new ArrayList<>();
    private final Map<List<String>, Integer> selection = new HashMap<>();
    private final ListState listState = new ListState();
    private List<Issue> issues = List.of();
    private String status = "";
    private boolean statusIsError;
    private int listHeight = 10;

    // Zustand der Dialoge
    private TextAreaState area;
    private List<String> editPath;
    private TextInputState keyField;
    private KeyPurpose keyPurpose;
    private List<String> keyTarget;
    private String confirmText;
    private Runnable onYes;
    private boolean confirmQuit;
    private final ListState issueState = new ListState();

    Editor(Site site, JsonNode doc) {
        this.site = site;
        this.model = new Model(doc);
        revalidate();
        try {
            if (!site.inSync(doc)) say("js/data.js weicht von data/site.json ab und wird beim Speichern überschrieben.", true);
        } catch (IOException e) {
            say("js/data.js nicht lesbar: " + e.getMessage(), true);
        }
    }

    void run() throws Exception {
        try (TuiRunner tui = TuiRunner.create(TuiConfig.builder().noTick().build())) {
            this.runner = tui;
            tui.run((event, r) -> handle(event), this::render);
        }
    }

    // ==== Zustand ===========================================================================

    private JsonNode container() {
        JsonNode n = Json.at(model.root(), path);
        while (n == null || !n.isContainerNode()) {   // nach Undo kann der Pfad verschwunden sein
            path.remove(path.size() - 1);
            n = Json.at(model.root(), path);
        }
        return n;
    }

    private int selectedIndex() {
        List<String> keys = Json.keys(container());
        int i = selection.getOrDefault(path, 0);
        return keys.isEmpty() ? -1 : Math.max(0, Math.min(i, keys.size() - 1));
    }

    private List<String> selectedPath() {
        int i = selectedIndex();
        return i < 0 ? null : Json.child(path, Json.keys(container()).get(i));
    }

    private void select(int index) { selection.put(new ArrayList<>(path), Math.max(0, index)); }

    private void goTo(List<String> target) {
        path = Json.parent(target);
        container();
        List<String> keys = Json.keys(container());
        select(Math.max(0, keys.indexOf(target.get(target.size() - 1))));
    }

    private void revalidate() { issues = Rules.validate(model.root(), site.root()); }

    private void say(String msg, boolean error) { status = msg; statusIsError = error; }

    private long count(boolean error) { return issues.stream().filter(i -> i.error() == error).count(); }

    // ==== Eingabe ===========================================================================

    boolean handle(Event ev) {
        if (ev instanceof ResizeEvent) return true;
        if (ev instanceof PasteEvent p && mode == Mode.EDIT) {
            area.insert(p.text().replaceAll("\\s*\\R\\s*", " "));
            return true;
        }
        if (!(ev instanceof KeyEvent key) || !key.isPressOrRepeat()) return false;
        switch (mode) {
            case EDIT -> editKey(key, ev);
            case KEY -> keyPromptKey(key, ev);
            case CONFIRM -> confirmKey(key);
            case ISSUES -> issuesKey(key);
            case HELP -> mode = Mode.BROWSE;
            default -> browseKey(key);
        }
        return true;
    }

    private static boolean ch(KeyEvent k, char c) { return k.isChar(c) && !k.hasCtrl() && !k.hasAlt(); }

    private void browseKey(KeyEvent k) {
        if (k.isCtrlC() || ch(k, 'q')) { quit(); return; }
        if (k.hasCtrl() && k.isCharIgnoreCase('s') || ch(k, 's')) { save(); return; }
        int size = Json.keys(container()).size(), sel = selectedIndex();
        KeyCode c = k.code();
        if (c == KeyCode.UP || ch(k, 'k')) select(Math.max(0, sel - 1));
        else if (c == KeyCode.DOWN || ch(k, 'j')) select(Math.min(size - 1, sel + 1));
        else if (c == KeyCode.PAGE_UP) select(Math.max(0, sel - listHeight));
        else if (c == KeyCode.PAGE_DOWN) select(Math.min(size - 1, sel + listHeight));
        else if (c == KeyCode.HOME) select(0);
        else if (c == KeyCode.END) select(size - 1);
        else if (c == KeyCode.ENTER || c == KeyCode.RIGHT || ch(k, 'l') || ch(k, 'e')) open(ch(k, 'e'));
        else if (c == KeyCode.LEFT || c == KeyCode.BACKSPACE || c == KeyCode.ESCAPE || ch(k, 'h')) up();
        else if (ch(k, 'n')) add(false);
        else if (ch(k, 'N')) add(true);
        else if (ch(k, 'c')) duplicate();
        else if (c == KeyCode.DELETE || ch(k, 'd')) askDelete();
        else if (ch(k, '[')) move(-1);
        else if (ch(k, ']')) move(1);
        else if (ch(k, 'r')) askRename();
        else if (ch(k, 'u')) undo();
        else if (ch(k, 'i')) openIssues();
        else if (ch(k, '?')) mode = Mode.HELP;
    }

    private void up() {
        if (path.isEmpty()) return;
        path.remove(path.size() - 1);
    }

    private void open(boolean editOnly) {
        List<String> p = selectedPath();
        if (p == null) return;
        JsonNode n = Json.at(model.root(), p);
        if (n.isContainerNode()) {
            if (editOnly) { say("Das ist eine Liste/Gruppe – Enter öffnet sie.", false); return; }
            path = p;
        } else {
            beginEdit(p);
        }
    }

    // ---- Bearbeiten ---------------------------------------------------------------------

    private void beginEdit(List<String> p) {
        editPath = p;
        area = new TextAreaState(Json.text(Json.at(model.root(), p)));
        area.moveCursorToEnd();
        mode = Mode.EDIT;
    }

    private void editKey(KeyEvent k, Event ev) {
        if (k.code() == KeyCode.ESCAPE) { mode = Mode.BROWSE; return; }
        if (k.code() == KeyCode.ENTER) { applyEdit(); return; }
        TextEditing.handle(area, ev, Overflow.WRAP_WORD);
    }

    private void applyEdit() {
        String text = area.text().replaceAll("\\s*\\R\\s*", " ");
        JsonNode old = Json.at(model.root(), editPath);
        String key = editPath.get(editPath.size() - 1);
        JsonNode val;
        if (old != null && old.isIntegralNumber() && text.strip().matches("-?\\d+")) val = Json.F.numberNode(Long.parseLong(text.strip()));
        else if (text.isEmpty() && (old == null || old.isNull() || Labels.nullable(key))) val = Json.F.nullNode();
        else val = Json.F.textNode(text);
        if (!val.equals(old)) { model.set(editPath, val); revalidate(); say("Geändert (noch nicht gespeichert).", false); }
        mode = Mode.BROWSE;
    }

    // ---- Hinzufügen / Löschen / Verschieben --------------------------------------------

    private void add(boolean append) {
        JsonNode c = container();
        if (c.isArray()) {
            JsonNode blank = c.isEmpty() ? Labels.emptyItem(path) : Model.blankLike(c.get(0));
            if (blank.isObject() && blank.has("pattern")) ((com.fasterxml.jackson.databind.node.ObjectNode) blank).put("flags", "i");
            int idx = append || c.isEmpty() ? c.size() : selectedIndex();
            model.insert(path, idx, blank);
            select(idx);
            revalidate();
            List<String> created = Json.child(path, Integer.toString(idx));
            if (blank.isContainerNode()) { path = created; select(0); say("Neuer Eintrag – Felder ausfüllen, ← zurück.", false); }
            else beginEdit(created);
        } else if (Labels.freeMap(path)) {
            promptKey(KeyPurpose.NEW_ENTRY, path, "");
        } else {
            say("Hier gibt es feste Felder – nichts hinzuzufügen.", false);
        }
    }

    private void duplicate() {
        JsonNode c = container();
        List<String> p = selectedPath();
        if (!c.isArray() || p == null) { say("Kopieren geht nur für Listeneinträge.", false); return; }
        int idx = selectedIndex() + 1;
        model.insert(path, idx, Json.at(model.root(), p).deepCopy());
        select(idx);
        revalidate();
        say("Kopiert (noch nicht gespeichert).", false);
    }

    private void askDelete() {
        JsonNode c = container();
        List<String> p = selectedPath();
        if (p == null) return;
        if (!c.isArray() && !Labels.freeMap(path)) { say("Feste Felder lassen sich nicht löschen – Wert leeren statt löschen.", false); return; }
        confirmText = "Löschen: " + describe(p) + " ?";
        confirmQuit = false;
        onYes = () -> {
            model.remove(p);
            revalidate();
            say("Gelöscht (Strg+Z / u macht es rückgängig).", false);
        };
        mode = Mode.CONFIRM;
    }

    private void move(int delta) {
        JsonNode c = container();
        List<String> p = selectedPath();
        if (!c.isArray() || p == null) { say("Verschieben geht nur in Listen.", false); return; }
        if (model.move(p, delta)) { select(selectedIndex() + delta); revalidate(); }
    }

    private void askRename() {
        List<String> p = selectedPath();
        if (p == null || !Labels.freeMap(path)) { say("Umbenennen geht nur bei Links und Logo-Zuordnung.", false); return; }
        promptKey(KeyPurpose.RENAME, p, p.get(p.size() - 1));
    }

    private void undo() {
        if (model.undo()) { revalidate(); container(); say("Rückgängig.", false); }
        else say("Nichts rückgängig zu machen.", false);
    }

    private String describe(List<String> p) {
        JsonNode parent = Json.at(model.root(), Json.parent(p));
        JsonNode n = Json.at(model.root(), p);
        return parent.isArray() ? Labels.title(Json.parent(p), n) : p.get(p.size() - 1);
    }

    // ---- Schlüssel-Dialog ---------------------------------------------------------------

    private void promptKey(KeyPurpose purpose, List<String> target, String initial) {
        keyPurpose = purpose;
        keyTarget = target;
        keyField = new TextInputState(initial);
        keyField.moveCursorToEnd();
        mode = Mode.KEY;
    }

    private void keyPromptKey(KeyEvent k, Event ev) {
        if (k.code() == KeyCode.ESCAPE) { mode = Mode.BROWSE; return; }
        if (k.code() != KeyCode.ENTER) { TextEditing.handle(keyField, ev); return; }
        String name = keyField.text().strip();
        if (name.isEmpty()) { mode = Mode.BROWSE; return; }
        if (keyPurpose == KeyPurpose.NEW_ENTRY) {
            if (!model.put(keyTarget, name, Json.F.textNode(""))) { say("Schlüssel gibt es schon: " + name, true); mode = Mode.BROWSE; return; }
            revalidate();
            List<String> created = Json.child(keyTarget, name);
            select(Json.keys(container()).indexOf(name));
            beginEdit(created);
        } else {
            if (!model.rename(keyTarget, name)) say("Schlüssel gibt es schon: " + name, true);
            else { revalidate(); select(Json.keys(container()).indexOf(name)); say("Umbenannt (noch nicht gespeichert).", false); }
            mode = Mode.BROWSE;
        }
    }

    // ---- Bestätigen, Hinweise, Speichern, Beenden ------------------------------------

    private void confirmKey(KeyEvent k) {
        if (confirmQuit) {
            if (ch(k, 's')) { if (save()) runner.quit(); else mode = Mode.BROWSE; }
            else if (ch(k, 'v')) runner.quit();
            else if (k.code() == KeyCode.ESCAPE || ch(k, 'n')) mode = Mode.BROWSE;
            return;
        }
        if (ch(k, 'j') || ch(k, 'y') || k.code() == KeyCode.ENTER) onYes.run();
        mode = Mode.BROWSE;
    }

    private void quit() {
        if (!model.dirty()) { if (runner != null) runner.quit(); return; }
        confirmText = "Ungespeicherte Änderungen.";
        confirmQuit = true;
        mode = Mode.CONFIRM;
    }

    private boolean save() {
        revalidate();
        if (count(true) > 0) {
            say("Speichern blockiert: " + count(true) + " Fehler.", true);
            openIssues();
            return false;
        }
        try {
            String check = site.save(model.root());
            model.markSaved();
            say("Gespeichert: data/site.json + js/data.js · " + check, check.contains("FEHLER"));
            return true;
        } catch (IOException e) {
            say("Speichern fehlgeschlagen: " + e.getMessage(), true);
            return false;
        }
    }

    private void openIssues() {
        if (issues.isEmpty()) { say("Keine Hinweise – alles in Ordnung.", false); return; }
        issueState.select(0);
        mode = Mode.ISSUES;
    }

    private void issuesKey(KeyEvent k) {
        int sel = issueState.selected() == null ? 0 : issueState.selected();
        if (k.code() == KeyCode.ESCAPE || ch(k, 'q') || ch(k, 'i')) mode = Mode.BROWSE;
        else if (k.code() == KeyCode.UP || ch(k, 'k')) issueState.select(Math.max(0, sel - 1));
        else if (k.code() == KeyCode.DOWN || ch(k, 'j')) issueState.select(Math.min(issues.size() - 1, sel + 1));
        else if (k.code() == KeyCode.ENTER) { goTo(issues.get(sel).path()); mode = Mode.BROWSE; }
    }

    // ==== Darstellung =======================================================================

    void render(Frame f) {
        Rect screen = f.area();
        List<Rect> rows = Layout.vertical().constraints(Constraint.length(1), Constraint.fill(), Constraint.length(1), Constraint.length(1)).split(screen);
        header(f, rows.get(0));
        body(f, rows.get(1));
        statusLine(f, rows.get(2));
        footer(f, rows.get(3));
        switch (mode) {
            case EDIT -> editDialog(f, screen);
            case KEY -> keyDialog(f, screen);
            case CONFIRM -> confirmDialog(f, screen);
            case ISSUES -> issuesDialog(f, screen);
            case HELP -> helpDialog(f, screen);
            default -> { }
        }
    }

    private void header(Frame f, Rect r) {
        List<Span> s = new ArrayList<>();
        s.add(Span.styled(" biroes.de · Site-Editor ", S_SELECT));
        s.add(Span.styled("  " + crumbs(), S_BOLD));
        if (model.dirty()) s.add(Span.styled("  ● geändert", S_WARN));
        long e = count(true), w = count(false);
        s.add(Span.styled("   " + (e > 0 ? "✖ " + e + " Fehler  " : "") + (w > 0 ? "▲ " + w + " Hinweise" : e == 0 ? "✔ ok" : ""), e > 0 ? S_ERR : w > 0 ? S_WARN : S_OK));
        f.renderWidget(Paragraph.builder().text(Text.from(Line.from(s))).build(), r);
    }

    private String crumbs() {
        StringBuilder b = new StringBuilder("Start");
        List<String> p = new ArrayList<>();
        for (String k : path) {
            JsonNode parent = Json.at(model.root(), p);
            b.append(" › ");
            if (parent.isArray()) b.append(Labels.title(p, Json.child(parent, k)));
            else b.append(Labels.field(p, k));
            p.add(k);
        }
        return b.toString();
    }

    private void body(Frame f, Rect r) {
        if (r.width() >= 100) {
            List<Rect> cols = Layout.horizontal().constraints(Constraint.percentage(52), Constraint.fill()).split(r);
            list(f, cols.get(0));
            detail(f, cols.get(1));
        } else {
            list(f, r);
        }
    }

    private void list(Frame f, Rect r) {
        JsonNode c = container();
        List<String> keys = Json.keys(c);
        int width = Math.max(10, r.width() - 6);
        List<ListItem> items = new ArrayList<>();
        int labelW = 0;
        if (c.isObject()) for (String k : keys) labelW = Math.max(labelW, Math.min(28, Labels.field(path, k).length()));
        for (int i = 0; i < keys.size(); i++) {
            String k = keys.get(i);
            JsonNode n = Json.child(c, k);
            List<String> cp = Json.child(path, k);
            List<Span> spans = new ArrayList<>();
            spans.add(marker(cp));
            if (c.isArray()) {
                spans.add(Span.styled(String.format("%2d ", i + 1), S_DIM));
                String t = n.isContainerNode() || !n.isTextual() ? Labels.title(path, n) : n.asText();
                spans.add(Span.raw(fit(t, width - 5)));
            } else {
                String label = fit(Labels.field(path, k), labelW);
                spans.add(Span.styled(pad(label, labelW) + "  ", S_ACCENT));
                spans.add(Span.styled(fit(Labels.preview(cp, n), Math.max(5, width - labelW - 4)), n.isContainerNode() ? S_DIM : Style.EMPTY));
            }
            if (n.isContainerNode()) spans.add(Span.styled(" ›", S_DIM));
            items.add(ListItem.from(Line.from(spans)));
        }
        if (items.isEmpty()) items.add(ListItem.from(Line.from(Span.styled("(leer) – n legt einen Eintrag an", S_DIM))));
        listHeight = Math.max(3, r.height() - 2);
        int sel = selectedIndex();
        listState.select(sel < 0 ? null : sel);
        String title = " " + (path.isEmpty() ? "Inhalt" : crumbs().substring(crumbs().lastIndexOf('›') + 2)) + " (" + keys.size() + ") ";
        f.renderStatefulWidget(ListWidget.builder().items(items.toArray(new ListItem[0]))
                .highlightStyle(Style.EMPTY.bg(Color.DARK_GRAY).bold()).highlightSymbol("▸ ")
                .block(frame(title, true)).build(), r, listState);
    }

    private Span marker(List<String> p) {
        boolean err = false, warn = false;
        for (Issue i : issues) if (i.under(p)) { if (i.error()) err = true; else warn = true; }
        return err ? Span.styled("✖ ", S_ERR) : warn ? Span.styled("▲ ", S_WARN) : Span.raw("  ");
    }

    private void detail(Frame f, Rect r) {
        List<String> p = selectedPath();
        List<Line> lines = new ArrayList<>();
        String title = " Details ";
        if (p == null) {
            lines.add(Line.styled("Keine Einträge.", S_DIM));
        } else {
            JsonNode parent = container(), n = Json.at(model.root(), p);
            String key = p.get(p.size() - 1);
            title = " " + (parent.isArray() ? Labels.title(path, n) : Labels.field(path, key)) + " ";
            if (n.isContainerNode()) {
                for (String k : Json.keys(n)) {
                    JsonNode v = Json.child(n, k);
                    String label = n.isArray() ? String.format("%2d", Integer.parseInt(k) + 1) : Labels.field(p, k);
                    String val = n.isArray() ? Labels.title(p, v) : Labels.preview(Json.child(p, k), v);
                    lines.add(Line.from(Span.styled(label + ": ", S_ACCENT), Span.raw(val)));
                }
                if (n.isEmpty()) lines.add(Line.styled("(leer)", S_DIM));
                hits(lines, n);
            } else {
                lines.add(Line.styled(n.isNull() ? "(leer / null)" : Json.text(n), Style.EMPTY));
                if (key.equals("pattern")) hits(lines, parent);
            }
            for (Issue i : issues) if (i.under(p)) {
                if (lines.stream().noneMatch(l -> l.toString().equals("Hinweise:"))) { lines.add(Line.from("")); lines.add(Line.styled("Hinweise:", S_BOLD)); }
                lines.add(Line.styled((i.error() ? "✖ " : "▲ ") + (i.path().size() > p.size() ? String.join("/", i.path().subList(p.size(), i.path().size())) + ": " : "") + i.message(), i.error() ? S_ERR : S_WARN));
            }
        }
        f.renderWidget(Paragraph.builder().text(Text.from(lines)).overflow(Overflow.WRAP_WORD).block(frame(title, false)).build(), r);
    }

    private void hits(List<Line> lines, JsonNode obj) {
        if (!obj.isObject() || !obj.has("pattern")) return;
        int n = Stats.hits(model.root(), Json.text(obj.get("pattern")), Json.text(obj.get("flags")));
        lines.add(Line.from(""));
        lines.add(n < 0 ? Line.styled("Regex ungültig", S_ERR)
                : Line.styled("Treffer: " + n + " von " + model.root().path("projects").size() + " Projekten", n == 0 ? S_WARN : S_OK));
    }

    private void statusLine(Frame f, Rect r) {
        f.renderWidget(Paragraph.builder().text(Text.from(Line.styled(" " + fit(status, r.width() - 2), statusIsError ? S_ERR : S_DIM))).build(), r);
    }

    private void footer(Frame f, Rect r) {
        String keys = switch (mode) {
            case EDIT -> "Enter übernehmen · Esc abbrechen";
            case KEY -> "Enter ok · Esc abbrechen";
            case CONFIRM -> confirmQuit ? "s speichern · v verwerfen · Esc zurück" : "j ja · n nein";
            case ISSUES -> "↑↓ wählen · Enter springen · Esc schließen";
            case HELP -> "beliebige Taste schließt";
            default -> {
                JsonNode c = container();
                String base = "↑↓ wählen · Enter öffnen/bearbeiten · ← zurück";
                if (c.isArray()) base += " · n neu · c kopieren · d löschen · [ ] verschieben";
                else if (Labels.freeMap(path)) base += " · n neu · r umbenennen · d löschen";
                yield base + " · u rückgängig · s speichern · i Hinweise · ? Hilfe · q beenden";
            }
        };
        f.renderWidget(Paragraph.builder().text(Text.from(Line.styled(" " + fit(keys, r.width() - 2), S_DIM))).build(), r);
    }

    // ---- Dialoge -------------------------------------------------------------------------

    private void editDialog(Frame f, Rect screen) {
        int w = Math.min(screen.width() - 4, 100);
        TextArea ta = TextArea.builder().overflow(Overflow.WRAP_WORD).cursorColor(ACCENT).build();
        int h = Math.max(7, Math.min(screen.height() - 4, ta.preferredHeight(w - 2, area) + 4));
        Rect box = center(screen, w, h);
        f.renderWidget(Clear.INSTANCE, box);
        String key = editPath.get(editPath.size() - 1);
        JsonNode parent = Json.at(model.root(), Json.parent(editPath));
        String label = parent.isArray() ? Labels.title(Json.parent(editPath), Json.at(model.root(), editPath)) : Labels.field(Json.parent(editPath), key);
        f.renderWidget(frame(" Bearbeiten: " + fit(label, w - 18) + " ", true), box);
        Rect inner = new Rect(box.x() + 1, box.y() + 1, box.width() - 2, box.height() - 2);
        List<Rect> parts = Layout.vertical().constraints(Constraint.fill(), Constraint.length(1)).split(inner);
        ta.renderWithCursor(parts.get(0), f.buffer(), area, f);
        String hint = "Enter übernehmen · Esc abbrechen";
        Style hintStyle = S_DIM;
        if (key.equals("pattern") || key.equals("flags")) {
            JsonNode obj = Json.at(model.root(), Json.parent(editPath));
            String pat = key.equals("pattern") ? area.text() : Json.text(obj.get("pattern"));
            String flags = key.equals("flags") ? area.text() : Json.text(obj.get("flags"));
            String err = Stats.regexError(pat, flags);
            int n = Stats.hits(model.root(), pat, flags);
            hint = err != null ? err : "Treffer: " + n + " von " + model.root().path("projects").size() + " Projekten";
            hintStyle = err != null ? S_ERR : n == 0 ? S_WARN : S_OK;
        } else if (Labels.nullable(key)) {
            hint = "JJJJ-MM · leer = laufend (null) · Enter übernehmen · Esc abbrechen";
        }
        f.renderWidget(Paragraph.builder().text(Text.from(Line.styled(hint, hintStyle))).build(), parts.get(1));
    }

    private void keyDialog(Frame f, Rect screen) {
        Rect box = center(screen, Math.min(60, screen.width() - 4), 3);
        f.renderWidget(Clear.INSTANCE, box);
        TextInput ti = TextInput.builder().block(frame(keyPurpose == KeyPurpose.RENAME ? " Neuer Name " : " Neuer Schlüssel (z. B. github) ", true)).cursorColor(ACCENT).build();
        ti.renderWithCursor(box, f.buffer(), keyField, f);
    }

    private void confirmDialog(Frame f, Rect screen) {
        String opts = confirmQuit ? "[s] Speichern & beenden   [v] Verwerfen   [Esc] Zurück" : "[j] Ja   [n] Nein";
        int w = Math.min(screen.width() - 4, Math.max(confirmText.length(), opts.length()) + 6);
        Rect box = center(screen, w, 5);
        f.renderWidget(Clear.INSTANCE, box);
        f.renderWidget(Paragraph.builder().text(Text.from(Line.styled(confirmText, S_BOLD), Line.from(""), Line.styled(opts, S_ACCENT)))
                .overflow(Overflow.WRAP_WORD).block(frame(" Bestätigen ", true)).build(), box);
    }

    private void issuesDialog(Frame f, Rect screen) {
        int w = Math.min(screen.width() - 4, 110), h = Math.min(screen.height() - 4, issues.size() + 2);
        Rect box = center(screen, w, Math.max(5, h));
        f.renderWidget(Clear.INSTANCE, box);
        List<ListItem> items = new ArrayList<>();
        for (Issue i : issues) {
            items.add(ListItem.from(Line.from(Span.styled(i.error() ? "✖ " : "▲ ", i.error() ? S_ERR : S_WARN),
                    Span.styled(fit(pathText(i.path()), 40) + ": ", S_ACCENT), Span.raw(i.message()))));
        }
        f.renderStatefulWidget(ListWidget.builder().items(items.toArray(new ListItem[0]))
                .highlightStyle(Style.EMPTY.bg(Color.DARK_GRAY).bold()).highlightSymbol("▸ ")
                .block(frame(" Hinweise (" + count(true) + " Fehler, " + count(false) + " Warnungen) ", true)).build(), box, issueState);
    }

    private String pathText(List<String> p) {
        StringBuilder b = new StringBuilder();
        List<String> acc = new ArrayList<>();
        for (String k : p) {
            JsonNode parent = Json.at(model.root(), acc);
            if (b.length() > 0) b.append(" › ");
            b.append(parent == null ? k : parent.isArray() ? Labels.title(acc, Json.child(parent, k)) : Labels.field(acc, k));
            acc.add(k);
        }
        return b.toString();
    }

    private void helpDialog(Frame f, Rect screen) {
        List<Line> l = List.of(
                Line.styled("Navigation", S_ACCENT),
                Line.from("  ↑ ↓ (j k)     Eintrag wählen        PgUp/PgDn  Seite     Pos1/Ende  Anfang/Ende"),
                Line.from("  Enter / →      Liste öffnen oder Feld bearbeiten"),
                Line.from("  ← / Esc        eine Ebene zurück"),
                Line.styled("Bearbeiten", S_ACCENT),
                Line.from("  n  neu (vor dem gewählten) · N  neu am Ende · c  kopieren · d  löschen"),
                Line.from("  [ ]  Eintrag nach oben/unten · r  Schlüssel umbenennen (Links, Logos)"),
                Line.from("  u  Rückgängig (mehrfach)"),
                Line.styled("Sonstiges", S_ACCENT),
                Line.from("  s / Strg+S  speichern (schreibt data/site.json und js/data.js)"),
                Line.from("  i  Hinweise (✖ Fehler blockieren das Speichern, ▲ nur Hinweis)"),
                Line.from("  q  beenden (fragt bei Änderungen nach)"));
        int w = Math.min(screen.width() - 4, 96);
        Rect box = center(screen, w, l.size() + 2);
        f.renderWidget(Clear.INSTANCE, box);
        f.renderWidget(Paragraph.builder().text(Text.from(l)).block(frame(" Hilfe ", true)).build(), box);
    }

    // ---- Helfer --------------------------------------------------------------------------

    private static Block frame(String title, boolean focus) {
        return Block.builder().borders(Borders.ALL).borderType(BorderType.ROUNDED).title(title)
                .borderColor(focus ? ACCENT : Color.DARK_GRAY).build();
    }

    private static Rect center(Rect outer, int w, int h) {
        int ww = Math.min(w, outer.width()), hh = Math.min(h, outer.height());
        return new Rect(outer.x() + (outer.width() - ww) / 2, outer.y() + (outer.height() - hh) / 2, ww, hh);
    }

    static String fit(String s, int w) {
        if (w <= 0) return "";
        String t = s.replace('\n', ' ');
        return t.length() <= w ? t : t.substring(0, Math.max(0, w - 1)) + "…";
    }

    private static String pad(String s, int w) { return s.length() >= w ? s : s + " ".repeat(w - s.length()); }
}
