package de.biroes.editor;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.Test;

import java.nio.file.Path;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class RulesTest {
    private static final Path ROOT = Path.of("../..").toAbsolutePath().normalize();

    private static JsonNode doc() throws Exception { return Json.read(ROOT.resolve("data/site.json")); }

    private static List<Issue> errors(JsonNode d) {
        return Rules.validate(d, ROOT).stream().filter(Issue::error).toList();
    }

    @Test
    void currentDataHasNoErrors() throws Exception {
        assertEquals(List.of(), errors(doc()));
    }

    @Test
    void badMonthAndEndBeforeStartAreErrors() throws Exception {
        JsonNode d = doc();
        ObjectNode p = (ObjectNode) d.get("projects").get(1);
        p.put("von", "2024-13");
        assertTrue(errors(d).stream().anyMatch(i -> i.path().equals(List.of("projects", "1", "von"))));
        p.put("von", "2024-10").put("bis", "2024-01");
        assertTrue(errors(d).stream().anyMatch(i -> i.message().contains("vor dem Beginn")));
    }

    @Test
    void emptyEndMeansOngoingAndIsValid() throws Exception {
        JsonNode d = doc();
        ((ObjectNode) d.get("projects").get(1)).put("bis", "");
        assertEquals(List.of(), errors(d));
    }

    @Test
    void invalidRegexAndMissingLogoFileAreErrors() throws Exception {
        JsonNode d = doc();
        ((ObjectNode) d.get("skills").get(0).get("items").get(0)).put("pattern", "(unclosed");
        ((ObjectNode) d.get("logos")).put("AXA", "gibt-es-nicht");
        List<Issue> e = errors(d);
        assertTrue(e.stream().anyMatch(i -> i.message().startsWith("Ungültige Regex")));
        assertTrue(e.stream().anyMatch(i -> i.message().contains("gibt-es-nicht.png")));
    }

    @Test
    void birthDateAndStreetInPersonAreWarnings() throws Exception {
        JsonNode d = doc();
        ((ObjectNode) d.get("person")).put("focus", "geboren am 01.02.1980, Hauptstraße 12");
        List<Issue> w = Rules.validate(d, ROOT).stream().filter(i -> !i.error() && i.path().get(0).equals("person")).toList();
        assertEquals(2, w.size());
    }

    @Test
    void skillHitsCountProjectsLikeTheSkillsPage() throws Exception {
        JsonNode d = doc();
        assertTrue(Stats.hits(d, "Kafka", "i") > 5);
        assertEquals(0, Stats.hits(d, "Cobol-gibt-es-nicht", "i"));
        assertEquals(-1, Stats.hits(d, "(", "i"));
        assertNull(Stats.regexError("\\bJava\\b|Quarkus", "i"));
    }
}
