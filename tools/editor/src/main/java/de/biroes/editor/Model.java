package de.biroes.editor;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.List;

/** Dokument im Speicher: Änderungen mit Undo und Änderungsmarke. Kennt keine Oberfläche. */
final class Model {
    private static final int UNDO_LIMIT = 100;

    private JsonNode root;
    private String saved;
    private final Deque<JsonNode> undo = new ArrayDeque<>();

    Model(JsonNode root) {
        this.root = root;
        this.saved = Json.pretty(root);
    }

    JsonNode root() { return root; }
    boolean dirty() { return !Json.pretty(root).equals(saved); }
    void markSaved() { saved = Json.pretty(root); }

    // ---- Änderungen -------------------------------------------------------------------------

    /** Ersetzt den Knoten unter {@code path} (Wurzel nicht ersetzbar). */
    void set(List<String> path, JsonNode value) {
        JsonNode parent = Json.at(root, Json.parent(path));
        String key = path.get(path.size() - 1);
        snapshot();
        if (parent.isArray()) ((ArrayNode) parent).set(Json.index(key), value);
        else ((ObjectNode) parent).set(key, value);
    }

    void insert(List<String> arrayPath, int index, JsonNode value) {
        ArrayNode a = (ArrayNode) Json.at(root, arrayPath);
        snapshot();
        a.insert(Math.max(0, Math.min(index, a.size())), value);
    }

    /** Ergänzt einen Eintrag am Ende einer Map; bei vorhandenem Schlüssel keine Änderung. */
    boolean put(List<String> mapPath, String key, JsonNode value) {
        ObjectNode o = (ObjectNode) Json.at(root, mapPath);
        if (o.has(key)) return false;
        snapshot();
        o.set(key, value);
        return true;
    }

    void remove(List<String> path) {
        JsonNode parent = Json.at(root, Json.parent(path));
        String key = path.get(path.size() - 1);
        snapshot();
        if (parent.isArray()) ((ArrayNode) parent).remove(Json.index(key));
        else ((ObjectNode) parent).remove(key);
    }

    /** Verschiebt ein Listenelement um {@code delta}; false am Rand. */
    boolean move(List<String> path, int delta) {
        ArrayNode a = (ArrayNode) Json.at(root, Json.parent(path));
        int from = Json.index(path.get(path.size() - 1)), to = from + delta;
        if (to < 0 || to >= a.size()) return false;
        snapshot();
        JsonNode n = a.remove(from);
        a.insert(to, n);
        return true;
    }

    /** Benennt einen Map-Schlüssel um und behält die Reihenfolge; false bei Kollision. */
    boolean rename(List<String> path, String newKey) {
        ObjectNode o = (ObjectNode) Json.at(root, Json.parent(path));
        String old = path.get(path.size() - 1);
        if (!old.equals(newKey) && o.has(newKey)) return false;
        snapshot();
        ObjectNode copy = Json.obj();
        for (String k : Json.keys(o)) copy.set(k.equals(old) ? newKey : k, o.get(k));
        o.removeAll();
        o.setAll(copy);
        return true;
    }

    boolean undo() {
        if (undo.isEmpty()) return false;
        root = undo.pop();
        return true;
    }

    private void snapshot() {
        undo.push(root.deepCopy());
        if (undo.size() > UNDO_LIMIT) ((ArrayDeque<JsonNode>) undo).removeLast();
    }

    /** Leerer Eintrag mit der Form eines Geschwisters (Strings leer, Listen leer, null bleibt null). */
    static JsonNode blankLike(JsonNode sample) {
        if (sample == null || sample.isNull()) return Json.F.nullNode();
        if (sample.isObject()) {
            ObjectNode o = Json.obj();
            for (String k : Json.keys(sample)) o.set(k, blankLike(sample.get(k)));
            return o;
        }
        if (sample.isArray()) return Json.arr();
        if (sample.isNumber()) return Json.F.numberNode(0);
        if (sample.isBoolean()) return Json.F.booleanNode(false);
        return Json.F.textNode("");
    }
}
