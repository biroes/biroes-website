package de.biroes.editor;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;

import java.nio.file.Files;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class DataJsTest {
    private static final Path ROOT = Path.of("../..").toAbsolutePath().normalize();

    @Test
    void committedDataJsMatchesJsonSource() throws Exception {
        JsonNode doc = Json.read(ROOT.resolve("data/site.json"));
        assertEquals(Files.readString(ROOT.resolve("js/data.js")), DataJs.render(doc),
                "js/data.js ist nicht aus data/site.json erzeugt: tools/editor/edit.sh --generate");
    }

    @Test
    void jsonWriterIsStable() throws Exception {
        JsonNode doc = Json.read(ROOT.resolve("data/site.json"));
        assertEquals(Files.readString(ROOT.resolve("data/site.json")), Json.pretty(doc));
    }

    @Test
    void regexLiteralEscapesSlashButKeepsEscapes() {
        assertEquals("/a\\/b/i", DataJs.regexLiteral("a/b", "i"));
        assertEquals("/a\\/b\\\\\\//", DataJs.regexLiteral("a\\/b\\\\/", ""));
        assertEquals("/\\bJava\\b|Vert\\.?x/i", DataJs.regexLiteral("\\bJava\\b|Vert\\.?x", "i"));
    }

    @Test
    void stringsAreEscapedAndKeysQuotedOnlyWhenNeeded() throws Exception {
        JsonNode doc = Json.read(ROOT.resolve("data/site.json")).deepCopy();
        ((com.fasterxml.jackson.databind.node.ObjectNode) doc).put("name", "Anna \"A.\" \\ Müller");
        ((com.fasterxml.jackson.databind.node.ObjectNode) doc.get("links")).put("x-y", "https://a.b");
        String js = DataJs.render(doc);
        assertTrue(js.contains("name: \"Anna \\\"A.\\\" \\\\ Müller\","), js.substring(0, 300));
        assertTrue(js.contains("\"x-y\": \"https://a.b\""));
        assertTrue(js.contains("\n    xing: "));
    }
}
