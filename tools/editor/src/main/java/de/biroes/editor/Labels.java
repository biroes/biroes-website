package de.biroes.editor;

import com.fasterxml.jackson.databind.JsonNode;

import java.util.List;
import java.util.Map;
import java.util.Set;

/** Deutsche Bezeichnungen, Zeilentitel und Regeln, welche Knoten Einträge hinzufügen dürfen. */
final class Labels {
    private Labels() {}

    private static final Map<String, String> ROOT = Map.ofEntries(
            Map.entry("name", "Name"), Map.entry("email", "E-Mail"), Map.entry("phone", "Telefon"),
            Map.entry("phoneHref", "Telefon-Link (tel:)"), Map.entry("calendly", "Terminbuchung (Calendly)"),
            Map.entry("clients", "Kunden (Logo-Leiste)"), Map.entry("testimonials", "Referenzen / Stimmen"),
            Map.entry("links", "Links (Profile, Social)"), Map.entry("person", "Person (Quelle für den Chat)"),
            Map.entry("downloads", "Downloads"), Map.entry("profile", "Profil-Dateien"),
            Map.entry("projects", "Projekte"), Map.entry("skills", "Skills (Regex)"),
            Map.entry("logos", "Logo-Zuordnung (Kunde → Datei)"));

    private static final Map<String, String> FIELDS = Map.ofEntries(
            Map.entry("c", "Kunde"), Map.entry("b", "Branche"), Map.entry("von", "Von (JJJJ-MM)"),
            Map.entry("bis", "Bis (leer = laufend)"), Map.entry("r", "Rolle"), Map.entry("s", "Beschreibung"),
            Map.entry("a", "Aufgaben"), Map.entry("tools", "Tools"), Map.entry("server", "Server"),
            Map.entry("lang", "Sprachen / Technik"), Map.entry("q", "Zitat"), Map.entry("t", "Titel"),
            Map.entry("d", "Beschreibung"), Map.entry("f", "Dateiname"), Map.entry("id", "Drive-ID"),
            Map.entry("tag", "Typ"), Map.entry("name", "Name"), Map.entry("items", "Einträge"),
            Map.entry("label", "Anzeige"), Map.entry("pattern", "Regex"), Map.entry("flags", "Flags"),
            Map.entry("fullName", "Vollständiger Name"), Map.entry("jobTitle", "Berufsbezeichnung"),
            Map.entry("home", "Wohnort"), Map.entry("homeInfo", "Wohnort-Info"), Map.entry("hobbies", "Hobbys"),
            Map.entry("focus", "Schwerpunkt"), Map.entry("strengths", "Stärken"), Map.entry("roles", "Rollen"),
            Map.entry("availability", "Verfügbarkeit"), Map.entry("study", "Ausbildung / Studium"));

    /** Maps mit freien Schlüsseln: Einträge dürfen hinzukommen, wegfallen und umbenannt werden. */
    private static final Set<String> FREE_MAPS = Set.of("links", "logos");
    /** Schlüssel, bei denen ein leerer Text als {@code null} gespeichert wird. */
    private static final Set<String> NULLABLE = Set.of("bis");

    /** Name des Feldes {@code key} unterhalb von {@code parentPath}. */
    static String field(List<String> parentPath, String key) {
        if (parentPath.isEmpty()) return ROOT.getOrDefault(key, key);
        if (parentPath.size() == 1 && FREE_MAPS.contains(parentPath.get(0))) return key;
        if (key.equals("a") && inside(parentPath, "testimonials")) return "Autor";
        if (key.equals("name") && inside(parentPath, "skills")) return "Kategorie";
        return FIELDS.getOrDefault(key, key);
    }

    static boolean freeMap(List<String> path) { return path.size() == 1 && FREE_MAPS.contains(path.get(0)); }

    static boolean nullable(String key) { return NULLABLE.contains(key); }

    static boolean inside(List<String> path, String rootKey) { return !path.isEmpty() && path.get(0).equals(rootKey); }

    /** Titel eines Listeneintrags. */
    static String title(List<String> arrayPath, JsonNode item) {
        if (!item.isObject()) return Json.text(item);
        String last = lastKey(arrayPath);
        String t = switch (last) {
            case "projects" -> Json.text(item.get("c")).isBlank() ? "" : Json.text(item.get("c")) + "  " + Json.text(item.get("von")) + " – "
                    + (item.path("bis").isNull() || Json.text(item.get("bis")).isEmpty() ? "heute" : Json.text(item.get("bis")));
            case "testimonials" -> Json.text(item.get("c")) + "  " + Json.text(item.get("a"));
            case "downloads", "profile" -> Json.text(item.get("t"));
            case "skills" -> Json.text(item.get("name"));
            case "items" -> Json.text(item.get("label"));
            default -> firstText(item);
        };
        return t.isBlank() ? "(neu)" : t;
    }

    private static String firstText(JsonNode o) {
        for (String k : Json.keys(o)) if (o.get(k).isTextual() && !o.get(k).asText().isEmpty()) return o.get(k).asText();
        return "";
    }

    private static String lastKey(List<String> path) {
        for (int i = path.size() - 1; i >= 0; i--) if (Json.index(path.get(i)) < 0) return path.get(i);
        return "";
    }

    /** Leerer Eintrag für Listen, die noch kein Vorbild enthalten. */
    static JsonNode emptyItem(List<String> arrayPath) {
        return switch (lastKey(arrayPath)) {
            case "skills" -> Json.obj().put("name", "").set("items", Json.arr());
            case "items" -> Json.obj().put("label", "").put("pattern", "").put("flags", "i");
            default -> Json.F.textNode("");
        };
    }

    /** Kurzvorschau eines Knotens für die Listenspalte. */
    static String preview(List<String> path, JsonNode n) {
        if (n == null || n.isNull()) return "–";
        if (n.isArray()) {
            boolean strings = true;
            for (JsonNode e : n) strings &= e.isTextual();
            if (strings && !n.isEmpty()) {
                StringBuilder b = new StringBuilder();
                for (JsonNode e : n) b.append(b.isEmpty() ? "" : ", ").append(e.asText());
                return b.toString();
            }
            return n.size() + (n.size() == 1 ? " Eintrag" : " Einträge");
        }
        if (n.isObject()) return n.size() + " Felder";
        return n.asText().replace('\n', ' ');
    }
}
