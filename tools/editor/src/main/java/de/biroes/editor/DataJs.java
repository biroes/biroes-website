package de.biroes.editor;

import com.fasterxml.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Erzeugt js/data.js aus data/site.json. Das Layout folgt der früher handgeschriebenen Datei:
 * ein Eintrag pro Zeile, Projekte mit Zeilenumbruch vor den langen Feldern, Regex als Literale.
 */
final class DataJs {
    static final String HEADER =
            "/* Inhalte der Seite. GENERIERT aus data/site.json (tools/editor) – nicht von Hand bearbeiten. */\n";

    private static final Pattern IDENT = Pattern.compile("[A-Za-z_$][A-Za-z0-9_$]*");
    private static final Map<String, String> COMMENTS = Map.of(
            "person", "Angaben zur Person (aus dem Profil-PDF, ohne Straße und Geburtsdaten). Quelle für den Profil-Chat.",
            "projects", "von/bis: \"JJJJ-MM\" (laut Profil-PDF); bis: null = laufend. hasenkamp: im PDF nur Jahre (2021/2022).",
            "skills", "Skill-Kategorien: [Label, Regex gegen Kunde, Rolle, Beschreibung, Aufgaben, Tools, Server, Sprachen aller Projekte]");
    /** Je Top-Level-Liste: Schlüssel, vor denen die Zeile umbricht (lange Projektfelder). */
    private static final Map<String, Set<String>> BREAK_BEFORE = Map.of("projects", Set.of("a", "tools", "server", "lang"));
    private static final int LOGO_WIDTH = 110;

    private DataJs() {}

    static String render(JsonNode root) {
        StringBuilder o = new StringBuilder(HEADER).append("window.SITE = {\n");
        List<String> keys = Json.keys(root);
        keys.remove("logos");
        for (int i = 0; i < keys.size(); i++) {
            String k = keys.get(i);
            JsonNode v = root.get(k);
            String comment = COMMENTS.get(k);
            if (comment != null) o.append("  /* ").append(comment).append(" */\n");
            o.append("  ").append(key(k, false)).append(": ");
            if (k.equals("skills")) skills(o, v);
            else value(o, v, 2, BREAK_BEFORE.getOrDefault(k, Set.of()));
            o.append(i < keys.size() - 1 ? ",\n" : "\n");
        }
        o.append("};\n\n");
        o.append("/* Logos (assets/img/clients) – Zuordnung Kunde -> Datei */\n");
        logos(o, root.get("logos"));
        o.append("SITE.logoFor = (name) => SITE.logos[name] || null;\n");
        return o.toString();
    }

    // ---- Werte ------------------------------------------------------------------------------

    private static void value(StringBuilder o, JsonNode v, int indent, Set<String> breakBefore) {
        if (v.isArray()) array(o, v, indent, breakBefore);
        else if (v.isObject()) object(o, v, indent);
        else o.append(scalar(v));
    }

    private static void array(StringBuilder o, JsonNode a, int indent, Set<String> breakBefore) {
        if (a.isEmpty()) { o.append("[]"); return; }
        boolean flat = true;
        for (JsonNode e : a) flat &= !e.isContainerNode();
        if (flat) {
            o.append('[');
            for (int i = 0; i < a.size(); i++) o.append(i > 0 ? ", " : "").append(scalar(a.get(i)));
            o.append(']');
            return;
        }
        o.append("[\n");
        for (int i = 0; i < a.size(); i++) {
            JsonNode e = a.get(i);
            o.append(" ".repeat(indent + 2));
            if (e.isObject()) inlineObject(o, e, indent + 2, breakBefore);
            else value(o, e, indent + 2, Set.of());
            o.append(i < a.size() - 1 ? ",\n" : "\n");
        }
        o.append(" ".repeat(indent)).append(']');
    }

    private static void inlineObject(StringBuilder o, JsonNode obj, int indent, Set<String> breakBefore) {
        o.append("{ ");
        boolean first = true;
        for (String k : Json.keys(obj)) {
            if (!first) o.append(breakBefore.contains(k) ? ",\n" + " ".repeat(indent + 2) : ", ");
            first = false;
            o.append(key(k, false)).append(": ");
            value(o, obj.get(k), indent, Set.of());
        }
        o.append(" }");
    }

    private static void object(StringBuilder o, JsonNode obj, int indent) {
        if (obj.isEmpty()) { o.append("{}"); return; }
        o.append("{\n");
        List<String> keys = Json.keys(obj);
        for (int i = 0; i < keys.size(); i++) {
            o.append(" ".repeat(indent + 2)).append(key(keys.get(i), false)).append(": ");
            value(o, obj.get(keys.get(i)), indent + 2, Set.of());
            o.append(i < keys.size() - 1 ? ",\n" : "\n");
        }
        o.append(" ".repeat(indent)).append('}');
    }

    private static void skills(StringBuilder o, JsonNode cats) {
        o.append("{\n");
        for (int i = 0; i < cats.size(); i++) {
            JsonNode c = cats.get(i);
            o.append("    ").append(scalar(c.get("name"))).append(": [");
            JsonNode items = c.get("items");
            for (int j = 0; j < items.size(); j++) {
                JsonNode it = items.get(j);
                o.append(j > 0 ? ", " : "").append('[').append(scalar(it.get("label"))).append(", ")
                        .append(regexLiteral(Json.text(it.get("pattern")), Json.text(it.get("flags")))).append(']');
            }
            o.append(i < cats.size() - 1 ? "],\n" : "]\n");
        }
        o.append("  }");
    }

    private static void logos(StringBuilder o, JsonNode logos) {
        o.append("SITE.logos = {");
        if (logos == null || logos.isEmpty()) { o.append("};\n"); return; }
        o.append('\n');
        StringBuilder line = new StringBuilder("  ");
        List<String> keys = Json.keys(logos);
        for (int i = 0; i < keys.size(); i++) {
            String pair = key(keys.get(i), true) + ": " + scalar(logos.get(keys.get(i))) + (i < keys.size() - 1 ? "," : "");
            if (line.length() > 2 && line.length() + 1 + pair.length() > LOGO_WIDTH) {
                o.append(line).append('\n');
                line = new StringBuilder("  ");
            }
            if (line.length() > 2) line.append(' ');
            line.append(pair);
        }
        o.append(line).append("\n};\n");
    }

    // ---- Bausteine --------------------------------------------------------------------------

    static String regexLiteral(String pattern, String flags) {
        StringBuilder b = new StringBuilder("/");
        boolean escaped = false;
        for (char c : pattern.toCharArray()) {
            if (c == '/' && !escaped) b.append("\\/");
            else b.append(c);
            escaped = c == '\\' && !escaped;
        }
        return b.append('/').append(flags).toString();
    }

    private static String key(String k, boolean forceQuote) {
        return !forceQuote && IDENT.matcher(k).matches() ? k : scalar(Json.F.textNode(k));
    }

    private static String scalar(JsonNode n) {
        if (n == null || n.isNull()) return "null";
        return n.toString();
    }
}
