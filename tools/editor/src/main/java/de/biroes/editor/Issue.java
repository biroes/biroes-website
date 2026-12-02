package de.biroes.editor;

import java.util.List;

/** Ergebnis einer Prüfung: Fehler blockieren das Speichern, Warnungen nicht. */
record Issue(boolean error, List<String> path, String message) {
    static Issue error(List<String> path, String message) { return new Issue(true, path, message); }
    static Issue warn(List<String> path, String message) { return new Issue(false, path, message); }

    boolean under(List<String> prefix) {
        return path.size() >= prefix.size() && path.subList(0, prefix.size()).equals(prefix);
    }
}
