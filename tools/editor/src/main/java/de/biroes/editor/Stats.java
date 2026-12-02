package de.biroes.editor;

import com.fasterxml.jackson.databind.JsonNode;

import java.util.regex.Pattern;
import java.util.regex.PatternSyntaxException;

/** Trefferzählung der Skill-Regex gegen die Projekte, so wie die Skills-Seite sie berechnet (app.js: blob). */
final class Stats {
    private Stats() {}

    /** Fehlermeldung oder {@code null}, wenn das Muster als Regex taugt. Java-Regex ≈ JS-Regex (siehe README). */
    static String regexError(String pattern, String flags) {
        if (pattern.isEmpty()) return "Regex fehlt";
        if (pattern.contains("\n")) return "Zeilenumbruch nicht erlaubt";
        if (!flags.matches("[imsu]*")) return "Flags: nur i m s u erlaubt";
        try {
            compile(pattern, flags);
            return null;
        } catch (PatternSyntaxException e) {
            return "Ungültige Regex: " + e.getDescription();
        }
    }

    static Pattern compile(String pattern, String flags) {
        int f = 0;
        if (flags.contains("i")) f |= Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE;
        if (flags.contains("m")) f |= Pattern.MULTILINE;
        if (flags.contains("s")) f |= Pattern.DOTALL;
        return Pattern.compile(pattern, f);
    }

    /** Text je Projekt wie in app.js: Kunde, Rolle, Beschreibung, Aufgaben, Tools, Server, Sprachen. */
    static String blob(JsonNode p) {
        StringBuilder b = new StringBuilder();
        for (String k : new String[] {"c", "r", "s"}) b.append(Json.text(p.get(k))).append(' ');
        for (JsonNode a : p.path("a")) b.append(a.asText()).append(' ');
        for (String k : new String[] {"tools", "server", "lang"}) b.append(Json.text(p.get(k))).append(' ');
        return b.toString();
    }

    /** Anzahl Projekte mit Treffer, oder -1 bei ungültiger Regex. */
    static int hits(JsonNode root, String pattern, String flags) {
        if (regexError(pattern, flags) != null) return -1;
        Pattern re = compile(pattern, flags);
        int n = 0;
        for (JsonNode p : root.path("projects")) if (re.matcher(blob(p)).find()) n++;
        return n;
    }
}
