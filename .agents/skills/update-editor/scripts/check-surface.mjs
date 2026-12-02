#!/usr/bin/env node
// Vergleicht, was die Website aus window.SITE liest, mit data/site.json und dem Editor (tools/editor).
// Aufruf (Projektwurzel egal): node .agents/skills/update-editor/scripts/check-surface.mjs
// Exit 1, wenn etwas geprüft werden muss (PRÜFEN); HINWEIS ist nur Information.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const walk = (d, ext) => fs.readdirSync(path.join(root, d), { withFileTypes: true })
  .flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name), ext) : e.name.endsWith(ext) ? [path.join(d, e.name)] : []);

const site = JSON.parse(read("data/site.json"));
const siteJs = fs.readdirSync(root).filter((f) => f.endsWith(".html")).map(read).join("\n")
  + "\n" + fs.readdirSync(path.join(root, "js")).filter((f) => f.endsWith(".js") && f !== "data.js").map((f) => read("js/" + f)).join("\n");
const javaDir = "tools/editor/src/main/java";
const java = Object.fromEntries(walk(javaDir, ".java").map((f) => [path.basename(f, ".java"), read(f)]));

const findings = [];
const need = (msg) => findings.push(["PRÜFEN", msg]);
const info = (msg) => findings.push(["HINWEIS", msg]);

// 1. Top-Level-Schlüssel: was die Seite liest, was die JSON hat, was der Editor beschriftet.
const used = new Set([...siteJs.matchAll(/\b(?:SITE|S)\.([A-Za-z_]\w*)/g)].map((m) => m[1]));
used.delete("logoFor");
const keys = Object.keys(site);
for (const k of used) if (!keys.includes(k)) need(`Seite liest SITE.${k}, aber data/site.json hat keinen Schlüssel "${k}" (neues Datenfeld? Editor ergänzen: JSON, Labels.ROOT, ggf. DataJs/Rules)`);
for (const k of keys) if (!used.has(k) && k !== "logos") info(`data/site.json-Schlüssel "${k}" wird von der Seite nicht gelesen (tot oder nur über andere Wege genutzt)`);
const block = (src, name) => { const i = src.indexOf(name + " = Map.ofEntries("); return i < 0 ? "" : src.slice(i, src.indexOf(");", i)); };
const entries = (b) => new Set([...b.matchAll(/Map\.entry\("([^"]+)"/g)].map((m) => m[1]));
const rootLabels = entries(block(java.Labels, "ROOT")), fieldLabels = entries(block(java.Labels, "FIELDS"));
for (const k of keys) if (!rootLabels.has(k)) need(`Labels.ROOT hat keine Bezeichnung für "${k}"`);

// 2. Felder: Namen je Sammlung, Beschriftung im Editor, Lesezugriff der Seite.
const fieldsOf = (v) => {
  const set = new Set();
  const add = (o) => { if (o && typeof o === "object" && !Array.isArray(o)) Object.keys(o).forEach((x) => set.add(x)); };
  Array.isArray(v) ? v.forEach(add) : add(v);
  return set;
};
const nested = (k, v) => k === "skills" ? [["skills", v], ["skills[].items", v.flatMap((c) => c.items)]] : [[k, v]];
for (const k of keys) for (const [label, v] of nested(k, site[k])) {
  if (!v || typeof v !== "object" || ["links", "logos"].includes(k)) continue;   // freie Maps: Schlüssel = Daten
  for (const f of fieldsOf(v)) {
    if (!fieldLabels.has(f)) need(`Feld "${f}" in ${label} hat keine Bezeichnung in Labels.FIELDS`);
    if (label !== "skills[].items" && !new RegExp(`\\.${f}\\b|\\b${f}\\s*:|\\["${f}"\\]`).test(siteJs)) info(`Feld "${f}" in ${label} wird in js/*.js und *.html nicht gelesen`);
  }
}
const breaks = [...(java.DataJs.match(/"projects",\s*Set\.of\(([^)]*)\)/)?.[1] ?? "").matchAll(/"(\w+)"/g)].map((m) => m[1]);
for (const b of breaks) if (!fieldsOf(site.projects).has(b)) need(`DataJs.BREAK_BEFORE nennt "${b}", aber Projekte haben dieses Feld nicht`);
for (const c of java.DataJs.matchAll(/Map\.of\(\s*"person"|"(\w+)",\s*"(?:Angaben|von\/bis|Skill)/g)) if (c[1] && !keys.includes(c[1])) need(`DataJs.COMMENTS nennt "${c[1]}", das es in data/site.json nicht gibt`);

// 3. Skill-Zählung: Felder, die app.js in den Suchtext (blob) packt, müssen in Stats.blob stehen.
const blobLine = siteJs.split("\n").find((l) => /const blob\s*=/.test(l));
if (!blobLine) need("app.js: Zeile `const blob = …` nicht gefunden (Skill-Zählung geändert? Stats.blob prüfen)");
else for (const f of new Set([...blobLine.matchAll(/\bp\.(\w+)/g)].map((m) => m[1])))
  if (!new RegExp(`"${f}"`).test(java.Stats)) need(`app.js nimmt p.${f} in die Skill-Zählung (blob), Stats.blob kennt "${f}" nicht`);

// 4. Logo-Pfad.
const logoExt = siteJs.match(/assets\/img\/clients\/\$\{[^}]+\}\.(\w+)/)?.[1];
if (!logoExt) need("Logo-Pfad `assets/img/clients/${…}.<ext>` im JS nicht gefunden (Rules.clientsAndLogos prüfen)");
else if (!java.Rules.includes(`"assets/img/clients"`) || !java.Rules.includes(`.${logoExt}"`)) need(`Rules prüft die Logo-Dateien nicht als assets/img/clients/<name>.${logoExt}`);

// Ausgabe
for (const [kind, msg] of findings) console.log(`${kind.padEnd(8)} ${msg}`);
const n = findings.filter(([k]) => k === "PRÜFEN").length;
console.log(n ? `\n${n} Punkt(e) zu prüfen.` : "\nOK: Struktur der Seite und Editor passen zusammen.");
process.exit(n ? 1 : 0);
