#!/usr/bin/env bash
set -euo pipefail
PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"
PORT="${PORT:-3000}"
OPENCODE_WEB_DIR="${OPENCODE_WEB_DIR:-${RUNNER_TEMP:-/tmp}/omgithub-web}"
run_timed() {
  local label="$1"; shift
  printf '[timing] %s\n' "$label" >&2
  /usr/bin/time -p "$@"
}

run_timed "create metadata directory" mkdir -p "$OPENCODE_WEB_DIR"
run_timed "npm install" npm install --no-audit --no-fund
run_timed "vite production build" npm run build

run_timed "write deployment metadata" node - "$OPENCODE_WEB_DIR/deployment-output.json" "$PROJECT_DIR" <<'NODE'
const fs = require('node:fs');
const [file, project] = process.argv.slice(2);
fs.mkdirSync(require('node:path').dirname(file), { recursive: true });
fs.writeFileSync(file, JSON.stringify({ project, directory: `${project}/dist` }, null, 2) + '\n');
NODE

# Serve the built, self-contained static bundle in the foreground for the controller.
run_timed "static server startup" node --input-type=module - "$PORT" "$PROJECT_DIR/dist" <<'NODE'
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const port = Number(process.argv[2]);
const root = path.resolve(process.argv[3]);
const types = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.json':'application/json', '.png':'image/png', '.svg':'image/svg+xml', '.jpg':'image/jpeg', '.webp':'image/webp' };
http.createServer((req,res) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); } catch { res.writeHead(400).end('Bad request'); return; }
  let file = path.resolve(root, `.${pathname}`);
  if (!file.startsWith(root + path.sep) && file !== root) { res.writeHead(403).end('Forbidden'); return; }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) file = path.join(root, 'index.html');
  fs.readFile(file, (error, data) => {
    if (error) { res.writeHead(500).end('Unable to read built asset'); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control':'no-cache' }); res.end(data);
  });
}).listen(port, '0.0.0.0', () => console.log(`Serving ${root} on http://0.0.0.0:${port}`));
NODE
