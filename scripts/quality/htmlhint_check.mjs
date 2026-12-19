#!/usr/bin/env node
// NILEIN HTMLHint check — vendored HTMLHint browser bundle, no npm install needed.
// Usage: node scripts/quality/htmlhint_check.mjs [--root .]
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { HTMLHint } = require("./vendor/htmlhint.min.js");

const argv = process.argv.slice(2);
const rootArg = argv.indexOf("--root");
const root = path.resolve(rootArg !== -1 && argv[rootArg + 1] ? argv[rootArg + 1] : ".");

// Google Search Console verification token files are plain text, not HTML documents.
const IGNORED = new Set(["google30e4c77b94a70484.html"]);

const files = fs.readdirSync(root)
  .filter((name) => name.endsWith(".html") && !IGNORED.has(name))
  .sort();

let total = 0;
for (const file of files) {
  const html = fs.readFileSync(path.join(root, file), "utf8");
  const messages = HTMLHint.verify(html, HTMLHint.defaultRuleset);
  for (const m of messages) {
    total += 1;
    console.log(`${file}:${m.line}:${m.col} ${m.rule.id} ${m.message}`);
  }
}

console.log(`HTMLHint: ${files.length} file(s), ${total} finding(s)`);
process.exit(total ? 1 : 0);
