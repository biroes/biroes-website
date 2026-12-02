package de.biroes.editor;

import com.fasterxml.jackson.databind.JsonNode;
import dev.tamboui.buffer.Buffer;
import dev.tamboui.layout.Rect;
import dev.tamboui.terminal.Frame;
import dev.tamboui.tui.event.KeyCode;
import dev.tamboui.tui.event.KeyEvent;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Treibt die Oberfläche ohne Terminal: Tasten rein, gezeichneten Puffer prüfen. Schreibt nichts (kein Speichern). */
class EditorTest {
    private static final Path ROOT = Path.of("../..").toAbsolutePath().normalize();
    private Editor ed;

    @BeforeEach
    void open() throws Exception {
        Site site = new Site(ROOT);
        JsonNode doc = site.load();
        ed = new Editor(site, doc);
    }

    private void keys(String chars) { for (char c : chars.toCharArray()) ed.handle(KeyEvent.ofChar(c)); }
    private void key(KeyCode c) { ed.handle(KeyEvent.ofKey(c)); }

    private String screen() {
        Rect r = new Rect(0, 0, 130, 36);
        Buffer b = Buffer.empty(r);
        ed.render(Frame.forTesting(b));
        StringBuilder s = new StringBuilder();
        for (int y = 0; y < r.height(); y++) {
            for (int x = 0; x < r.width(); x++) s.append(b.get(x, y).symbol());
            s.append('\n');
        }
        return s.toString();
    }

    @Test
    void invalidMonthShowsErrorAndUndoClearsIt() {
        keys("jjjjjjjjjjj");                 // Projekte
        key(KeyCode.ENTER);                  // Liste
        key(KeyCode.ENTER);                  // erstes Projekt
        keys("jjj");                         // Feld "Bis"
        key(KeyCode.ENTER);
        for (int i = 0; i < 7; i++) key(KeyCode.BACKSPACE);
        keys("2024-1x");
        key(KeyCode.ENTER);
        String s = screen();
        assertTrue(s.contains("✖ 1 Fehler"), s);
        assertTrue(s.contains("Format JJJJ-MM erwartet"), s);
        keys("u");
        s = screen();
        assertFalse(s.contains("Fehler"), s);
        assertTrue(s.contains("✔ ok"), s);
    }

    @Test
    void newProjectIsInsertedFirstWithMandatoryFieldsFlagged() {
        keys("jjjjjjjjjjj");
        key(KeyCode.ENTER);
        keys("n");                           // vor dem gewählten Projekt, öffnet dessen Felder
        String s = screen();
        assertTrue(s.contains("Projekte › (neu)"), s);
        assertTrue(s.contains("✖ 2 Fehler"), s);   // Kunde und Von fehlen; Bis ist null = laufend
        keys("u");
        s = screen();
        assertTrue(s.contains("Rückgängig"), s);
        assertTrue(s.contains("BAMF"), s);
        assertFalse(s.contains("(neu)"), s);
    }

    @Test
    void quitWithChangesAsksFirst() {
        keys("jjjjjjjjjjj");
        key(KeyCode.ENTER);
        keys("n");
        keys("q");
        assertTrue(screen().contains("Ungespeicherte Änderungen"));
        key(KeyCode.ESCAPE);
        assertFalse(screen().contains("Ungespeicherte Änderungen"));
    }
}
