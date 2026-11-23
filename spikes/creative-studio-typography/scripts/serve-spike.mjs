import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";

const root = process.cwd(); const port = Number(process.env.SPIKE_PORT || 4173);
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".ttf": "font/ttf" };
createServer((request, response) => {
  const url = new URL(request.url || "/", `http://${request.headers.host}`); const candidate = normalize(join(root, decodeURIComponent(url.pathname === "/" ? "/spikes/creative-studio-typography/browser/index.html" : url.pathname)));
  if (!candidate.startsWith(root)) { response.writeHead(403).end(); return; }
  try { const stat = statSync(candidate); if (!stat.isFile()) throw new Error("not file"); response.writeHead(200, { "content-type": types[extname(candidate)] || "application/octet-stream", "cache-control": "no-store" }); createReadStream(candidate).pipe(response); } catch { response.writeHead(404).end("Not found"); }
}).listen(port, "127.0.0.1", () => console.log(`Spike server http://127.0.0.1:${port}`));
