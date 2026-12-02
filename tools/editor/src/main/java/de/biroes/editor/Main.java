package de.biroes.editor;

import com.fasterxml.jackson.databind.JsonNode;

import java.nio.file.Path;
import java.util.List;

/** Einstieg: ohne Argumente das TUI; {@code --generate} schreibt js/data.js, {@code --check} prüft Inhalt und Sync. */
public final class Main {
    private Main() {}

    public static void main(String[] args) throws Exception {
        Path root = null;
        String mode = "tui";
        for (int i = 0; i < args.length; i++) {
            switch (args[i]) {
                case "--root" -> root = Path.of(args[++i]);
                case "--generate", "--check" -> mode = args[i].substring(2);
                case "-h", "--help" -> { usage(); return; }
                default -> { System.err.println("Unbekannt: " + args[i]); usage(); System.exit(2); }
            }
        }
        Site site = root != null ? new Site(root.toAbsolutePath().normalize()) : Site.find(Path.of("."));
        JsonNode doc = site.load();
        switch (mode) {
            case "generate" -> {
                List<Issue> errors = Site.validate(doc, site).stream().filter(Issue::error).toList();
                if (!errors.isEmpty()) { print(errors); System.exit(1); }
                System.out.println("Geschrieben: data/site.json, js/data.js (" + site.save(doc) + ")");
            }
            case "check" -> {
                List<Issue> issues = Site.validate(doc, site);
                print(issues);
                boolean sync = site.inSync(doc);
                System.out.println(sync ? "js/data.js ist aktuell." : "js/data.js ist NICHT aus data/site.json erzeugt: --generate ausführen.");
                if (!sync || issues.stream().anyMatch(Issue::error)) System.exit(1);
            }
            default -> new Editor(site, doc).run();
        }
    }

    private static void print(List<Issue> issues) {
        for (Issue i : issues) System.out.println((i.error() ? "FEHLER  " : "Warnung ") + String.join("/", i.path()) + ": " + i.message());
    }

    private static void usage() {
        System.err.println("""
                Aufruf: edit.sh […]   bzw.   java -jar target/site-editor-1.0.0.jar […]
                  (ohne Argument)   TUI zum Bearbeiten von data/site.json
                  --generate        js/data.js aus data/site.json schreiben
                  --check           Inhalt prüfen und Sync von js/data.js kontrollieren (Exit 1 bei Fehler)
                  --root <Ordner>   Webprojekt (Standard: ab hier aufwärts nach data/site.json suchen)""");
    }
}
