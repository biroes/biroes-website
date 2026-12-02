package de.biroes.editor;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.util.DefaultIndenter;
import com.fasterxml.jackson.core.util.DefaultPrettyPrinter;
import com.fasterxml.jackson.core.util.Separators;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import com.fasterxml.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

/** JSON-Zugriff: Lesen/Schreiben (stabiles Layout) und Navigation über Pfade aus Schlüsseln bzw. Indizes. */
final class Json {
    static final ObjectMapper MAPPER = new ObjectMapper();
    static final JsonNodeFactory F = JsonNodeFactory.instance;

    private Json() {}

    static JsonNode parse(String json) throws IOException { return MAPPER.readTree(json); }

    static JsonNode read(Path file) throws IOException {
        return MAPPER.readTree(Files.readString(file, StandardCharsets.UTF_8));
    }

    static String pretty(JsonNode node) {
        DefaultIndenter indent = new DefaultIndenter("  ", "\n");
        DefaultPrettyPrinter pp = new DefaultPrettyPrinter(
                Separators.createDefaultInstance().withObjectFieldValueSpacing(Separators.Spacing.AFTER));
        pp.indentObjectsWith(indent);
        pp.indentArraysWith(indent);
        try {
            return MAPPER.writer(pp).writeValueAsString(node) + "\n";
        } catch (JsonProcessingException e) {
            throw new IllegalStateException(e);
        }
    }

    static void write(Path file, String content) throws IOException {
        Files.writeString(file, content, StandardCharsets.UTF_8);
    }

    // ---- Navigation -------------------------------------------------------------------------

    /** Knoten unter {@code path} oder {@code null}. */
    static JsonNode at(JsonNode root, List<String> path) {
        JsonNode n = root;
        for (String k : path) {
            if (n == null) return null;
            n = n.isArray() ? n.get(index(k)) : n.get(k);
        }
        return n;
    }

    static int index(String key) {
        try { return Integer.parseInt(key); } catch (NumberFormatException e) { return -1; }
    }

    static List<String> child(List<String> path, String key) {
        List<String> p = new ArrayList<>(path);
        p.add(key);
        return p;
    }

    static List<String> path(String... keys) { return new ArrayList<>(List.of(keys)); }

    static List<String> parent(List<String> path) { return new ArrayList<>(path.subList(0, path.size() - 1)); }

    /** Schlüssel bzw. Indizes der Kinder, in Dokumentreihenfolge. */
    static List<String> keys(JsonNode n) {
        List<String> out = new ArrayList<>();
        if (n.isArray()) for (int i = 0; i < n.size(); i++) out.add(Integer.toString(i));
        else n.fieldNames().forEachRemaining(out::add);
        return out;
    }

    static JsonNode child(JsonNode n, String key) { return n.isArray() ? n.get(index(key)) : n.get(key); }

    static boolean isScalar(JsonNode n) { return n == null || !n.isContainerNode(); }

    static String text(JsonNode n) { return n == null || n.isNull() ? "" : n.asText(); }

    static ObjectNode obj() { return F.objectNode(); }
    static ArrayNode arr() { return F.arrayNode(); }
}
