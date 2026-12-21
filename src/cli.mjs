#!/usr/bin/env node
// Usage: node src/cli.mjs <extraction.json> --currency USD [--country US]
// The extraction file may be plain JSON or raw model stdout containing a
// JSON object. Currency comes from --currency (document context), never
// from the model output.
import { readFileSync } from "node:fs";
import { verifyBill } from "./verify.mjs";

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--"));
const opt = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : null;
};
if (!file || !opt("currency")) {
  console.error("Usage: node src/cli.mjs <extraction.json> --currency USD [--country US]");
  process.exit(2);
}
const text = readFileSync(file, "utf8");
const start = text.indexOf("{");
const end = text.lastIndexOf("}");
const extraction = JSON.parse(text.slice(start, end + 1));
const report = verifyBill(extraction, {
  currency: opt("currency"),
  country: opt("country"),
});
console.log(JSON.stringify(report, null, 2));
