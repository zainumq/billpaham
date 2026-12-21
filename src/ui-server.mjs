#!/usr/bin/env node
// Tiny local static server for the BillPaham demo UI. No dependencies.
// Serves ui/ at / and samples/ at /samples/. Localhost only by default.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const port = Number(process.env.PORT ?? 4173);
const TYPES = { ".html": "text/html", ".css": "text/css",
  ".js": "text/javascript", ".json": "application/json",
  ".png": "image/png" };

createServer(async (req, res) => {
  try {
    let url = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (url === "/") url = "/index.html";
    const base = url.startsWith("/samples/")
      ? join(root, "samples") : join(root, "ui");
    const rel = url.startsWith("/samples/")
      ? url.slice("/samples/".length) : url.slice(1);
    const path = normalize(join(base, rel));
    if (!path.startsWith(base)) throw new Error("forbidden");
    const body = await readFile(path);
    res.writeHead(200, { "content-type": TYPES[extname(path)] ?? "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404, { "content-type": "text/plain" });
    res.end("not found");
  }
}).listen(port, "127.0.0.1", () =>
  console.log(`BillPaham UI: http://127.0.0.1:${port}/  (precomputed demo data, Ctrl+C to stop)`));
