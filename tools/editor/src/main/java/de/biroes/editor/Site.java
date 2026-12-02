package de.biroes.editor;

import com.fasterxml.jackson.databind.JsonNode;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

/** Dateien des Webprojekts: Quelle data/site.json, Ergebnis js/data.js. */
record Site(Path root) {
    Path json() { return root.resolve("data/site.json"); }
    Path dataJs() { return root.resolve("js/data.js"); }

    /** Sucht ab {@code start} aufwärts das Verzeichnis, das data/site.json enthält. */
    static Site find(Path start) {
        for (Path p = start.toAbsolutePath().normalize(); p != null; p = p.getParent())
            if (Files.isRegularFile(p.resolve("data/site.json"))) return new Site(p);
        throw new IllegalStateException("data/site.json nicht gefunden (ab " + start + " aufwärts). Mit --root <Verzeichnis> angeben.");
    }

    JsonNode load() throws IOException { return Json.read(json()); }

    /** Schreibt JSON und data.js; {@code node --check} läuft, falls Node vorhanden ist. */
    String save(JsonNode doc) throws IOException {
        Json.write(json(), Json.pretty(doc));
        Json.write(dataJs(), DataJs.render(doc));
        return nodeCheck();
    }

    /** true, wenn js/data.js genau dem aus der JSON-Quelle erzeugten Text entspricht. */
    boolean inSync(JsonNode doc) throws IOException {
        return Files.exists(dataJs()) && Files.readString(dataJs()).equals(DataJs.render(doc));
    }

    private String nodeCheck() {
        try {
            Process pr = new ProcessBuilder("node", "--check", dataJs().toString()).redirectErrorStream(true).start();
            String out = new String(pr.getInputStream().readAllBytes());
            return pr.waitFor() == 0 ? "node --check ok" : "node --check FEHLER: " + out.strip();
        } catch (IOException | InterruptedException e) {
            return "node nicht gefunden – Syntaxprüfung übersprungen";
        }
    }

    static List<Issue> validate(JsonNode doc, Site site) { return Rules.validate(doc, site.root()); }
}
