package de.biroes.editor;

import com.fasterxml.jackson.databind.JsonNode;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.regex.PatternSyntaxException;

/** Inhaltliche Prüfungen vor dem Speichern. Fehler blockieren, Warnungen informieren. */
final class Rules {
    private static final Pattern MONTH = Pattern.compile("\\d{4}-(0[1-9]|1[0-2])");
    private static final Pattern BIRTH = Pattern.compile("\\b\\d{1,2}\\.\\s?\\d{1,2}\\.\\s?\\d{4}\\b|geboren|geb\\.");
    private static final Pattern STREET = Pattern.compile("\\b\\w+(straße|str\\.|weg|allee|platz)\\s+\\d+", Pattern.CASE_INSENSITIVE);

    private Rules() {}

    /** @param siteRoot Wurzel des Webprojekts für Dateiprüfungen (Logos); {@code null} = überspringen. */
    static List<Issue> validate(JsonNode root, Path siteRoot) {
        List<Issue> out = new ArrayList<>();
        scalars(root, new ArrayList<>(), out);
        general(root, out);
        projects(root, out);
        clientsAndLogos(root, siteRoot, out);
        skills(root, out);
        person(root, out);
        links(root, out);
        return out;
    }

    // ---- Allgemein --------------------------------------------------------------------------

    private static void scalars(JsonNode n, List<String> path, List<Issue> out) {
        if (n.isTextual()) {
            String t = n.asText();
            if (!t.equals(t.strip())) out.add(Issue.warn(path, "Leerzeichen am Anfang oder Ende"));
        } else if (n.isContainerNode()) {
            for (String k : Json.keys(n)) scalars(Json.child(n, k), Json.child(path, k), out);
        }
    }

    private static void general(JsonNode root, List<Issue> out) {
        String email = Json.text(root.get("email"));
        if (!email.matches("[^@\\s]+@[^@\\s]+\\.[^@\\s]+")) out.add(Issue.error(Json.path("email"), "Keine gültige E-Mail-Adresse"));
        String href = Json.text(root.get("phoneHref"));
        if (!href.startsWith("tel:+") ) out.add(Issue.error(Json.path("phoneHref"), "Muss mit tel:+ beginnen"));
        String cal = Json.text(root.get("calendly"));
        if (!cal.startsWith("https://")) out.add(Issue.error(Json.path("calendly"), "Muss mit https:// beginnen"));
        if (Json.text(root.get("name")).isBlank()) out.add(Issue.error(Json.path("name"), "Name fehlt"));
    }

    private static void links(JsonNode root, List<Issue> out) {
        JsonNode links = root.get("links");
        if (links != null) for (String k : Json.keys(links)) {
            String u = Json.text(links.get(k));
            if (!u.startsWith("https://")) out.add(Issue.error(Json.path("links", k), "Muss mit https:// beginnen"));
        }
        for (String list : List.of("downloads", "profile")) {
            JsonNode a = root.get(list);
            if (a == null) continue;
            for (int i = 0; i < a.size(); i++) {
                JsonNode d = a.get(i);
                if (Json.text(d.get("id")).isBlank()) out.add(Issue.error(Json.path(list, Integer.toString(i), "id"), "Drive-ID fehlt"));
                if (Json.text(d.get("f")).isBlank()) out.add(Issue.error(Json.path(list, Integer.toString(i), "f"), "Dateiname fehlt"));
            }
        }
    }

    // ---- Projekte ---------------------------------------------------------------------------

    private static void projects(JsonNode root, List<Issue> out) {
        JsonNode ps = root.get("projects");
        if (ps == null) return;
        for (int i = 0; i < ps.size(); i++) {
            JsonNode p = ps.get(i);
            String idx = Integer.toString(i);
            String von = Json.text(p.get("von")), bis = Json.text(p.get("bis"));
            if (Json.text(p.get("c")).isBlank()) out.add(Issue.error(Json.path("projects", idx, "c"), "Kunde fehlt"));
            if (!MONTH.matcher(von).matches()) out.add(Issue.error(Json.path("projects", idx, "von"), "Format JJJJ-MM erwartet"));
            if (!p.path("bis").isNull() && !bis.isEmpty() && !MONTH.matcher(bis).matches())
                out.add(Issue.error(Json.path("projects", idx, "bis"), "Format JJJJ-MM erwartet (leer = laufend)"));
            if (MONTH.matcher(von).matches() && MONTH.matcher(bis).matches() && bis.compareTo(von) < 0)
                out.add(Issue.error(Json.path("projects", idx, "bis"), "Ende liegt vor dem Beginn"));
            if (Json.text(p.get("s")).isBlank()) out.add(Issue.warn(Json.path("projects", idx, "s"), "Beschreibung fehlt"));
        }
    }

    private static void clientsAndLogos(JsonNode root, Path siteRoot, List<Issue> out) {
        JsonNode clients = root.get("clients"), logos = root.get("logos"), ps = root.get("projects");
        Set<String> seen = new HashSet<>();
        if (clients != null) for (int i = 0; i < clients.size(); i++) {
            String c = clients.get(i).asText();
            List<String> path = Json.path("clients", Integer.toString(i));
            if (!seen.add(c)) out.add(Issue.warn(path, "Kunde doppelt: " + c));
            if (logos == null || !logos.has(c)) out.add(Issue.warn(path, "Kein Logo zugeordnet (Text statt Bild)"));
        }
        if (ps != null) for (int i = 0; i < ps.size(); i++) {
            String c = Json.text(ps.get(i).get("c"));
            if (!c.isBlank() && (clients == null || !contains(clients, c)))
                out.add(Issue.warn(Json.path("projects", Integer.toString(i), "c"), "Kunde fehlt in der Logo-Leiste (clients)"));
        }
        if (logos != null && siteRoot != null) for (String k : Json.keys(logos)) {
            String f = Json.text(logos.get(k));
            if (!Files.isRegularFile(siteRoot.resolve("assets/img/clients").resolve(f + ".png")))
                out.add(Issue.error(Json.path("logos", k), "Datei fehlt: assets/img/clients/" + f + ".png"));
        }
    }

    private static boolean contains(JsonNode arr, String s) {
        for (JsonNode e : arr) if (e.asText().equals(s)) return true;
        return false;
    }

    // ---- Skills und Person ------------------------------------------------------------------

    private static void skills(JsonNode root, List<Issue> out) {
        JsonNode cats = root.get("skills");
        if (cats == null) return;
        for (int i = 0; i < cats.size(); i++) {
            JsonNode items = cats.get(i).get("items");
            for (int j = 0; j < items.size(); j++) {
                JsonNode it = items.get(j);
                List<String> base = Json.path("skills", Integer.toString(i), "items", Integer.toString(j));
                if (Json.text(it.get("label")).isBlank()) out.add(Issue.error(Json.child(base, "label"), "Anzeige fehlt"));
                String err = Stats.regexError(Json.text(it.get("pattern")), Json.text(it.get("flags")));
                if (err != null) out.add(Issue.error(Json.child(base, err.startsWith("Flags") ? "flags" : "pattern"), err));
            }
        }
    }

    private static void person(JsonNode root, List<Issue> out) {
        JsonNode p = root.get("person");
        if (p == null) return;
        for (String k : Json.keys(p)) {
            String t = p.get(k).isTextual() ? p.get(k).asText() : p.get(k).toString();
            if (BIRTH.matcher(t).find()) out.add(Issue.warn(Json.path("person", k), "Enthält Geburtsangaben? (bewusst nicht veröffentlicht)"));
            if (STREET.matcher(t).find()) out.add(Issue.warn(Json.path("person", k), "Enthält eine Straßenadresse? (bewusst nicht veröffentlicht)"));
        }
    }
}
