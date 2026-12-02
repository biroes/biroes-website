package de.biroes.editor;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ModelTest {
    private static Model model() throws Exception {
        return new Model(Json.parse("{\"list\":[\"a\",\"b\",\"c\"],\"map\":{\"x\":\"1\",\"y\":\"2\"},\"items\":[{\"c\":\"k\",\"bis\":null,\"a\":[\"t\"]}]}"));
    }

    @Test
    void insertMoveRemoveAndUndo() throws Exception {
        Model m = model();
        assertFalse(m.dirty());
        m.insert(List.of("list"), 1, Json.F.textNode("new"));
        assertEquals("[\"a\",\"new\",\"b\",\"c\"]", m.root().get("list").toString());
        assertTrue(m.move(List.of("list", "1"), 2));
        assertEquals("[\"a\",\"b\",\"c\",\"new\"]", m.root().get("list").toString());
        assertFalse(m.move(List.of("list", "3"), 1));
        m.remove(List.of("list", "0"));
        assertEquals("[\"b\",\"c\",\"new\"]", m.root().get("list").toString());
        assertTrue(m.dirty());
        while (m.undo()) { }
        assertFalse(m.dirty());
    }

    @Test
    void renameKeepsOrderAndRefusesCollision() throws Exception {
        Model m = model();
        assertFalse(m.rename(List.of("map", "x"), "y"));
        assertTrue(m.rename(List.of("map", "x"), "z"));
        assertEquals("{\"z\":\"1\",\"y\":\"2\"}", m.root().get("map").toString());
        assertFalse(m.put(List.of("map"), "y", Json.F.textNode("dup")));
    }

    @Test
    void blankLikeKeepsShapeAndNull() throws Exception {
        JsonNode blank = Model.blankLike(model().root().get("items").get(0));
        assertEquals("{\"c\":\"\",\"bis\":null,\"a\":[]}", blank.toString());
    }
}
