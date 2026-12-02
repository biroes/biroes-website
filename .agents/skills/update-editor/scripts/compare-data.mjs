#!/usr/bin/env node
// Vergleicht zwei data.js-Fassungen inhaltlich (Regex als Quelle+Flags, Funktionen als Text).
// Aufruf: node compare-data.mjs <alt.js> <neu.js>      (Exit 1 bei Unterschied)
// Alte Fassung aus Git: git show HEAD:js/data.js > /tmp/data.old.js
import fs from "node:fs";
import vm from "node:vm";

const load = (f) => { const c = {}; c.window = c; vm.createContext(c); vm.runInContext(fs.readFileSync(f, "utf8"), c); return c.window.SITE; };
const norm = (v) => v instanceof RegExp ? { re: v.source, f: v.flags }
  : Array.isArray(v) ? v.map(norm)
  : typeof v === "function" ? "fn:" + v.toString()
  : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, norm(x)])) : v;

const [a, b] = process.argv.slice(2).map((f) => norm(load(f)));
const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])];
const diff = keys.filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
console.log(diff.length ? "UNTERSCHIEDLICH in: " + diff.join(", ") : "identisch");
process.exit(diff.length ? 1 : 0);
