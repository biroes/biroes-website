#!/usr/bin/env bash
# Startet den Site-Editor (TUI). Baut bei Bedarf. Braucht JDK 25 und Maven.
#   ./edit.sh            TUI
#   ./edit.sh --check    Inhalt prüfen und Sync von js/data.js kontrollieren
#   ./edit.sh --generate js/data.js aus data/site.json schreiben
set -euo pipefail
cd "$(dirname "$0")"

major=$(java -version 2>&1 | sed -n '1s/.*version "\([0-9]*\).*/\1/p')
if [ "${major:-0}" -lt 25 ]; then
  echo "JDK 25 nötig (gefunden: ${major:-keins}). Z. B.: sdk use java 25.0.5.1+2-tem" >&2
  exit 1
fi

jar=target/site-editor-1.0.0.jar
if [ ! -f "$jar" ] || [ -n "$(find src pom.xml -newer "$jar" -type f -print -quit)" ]; then
  mvn -q package -DskipTests >&2
fi
exec java -jar "$jar" "$@"
