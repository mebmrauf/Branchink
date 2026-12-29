/**
 * Local development host-router proxy for Branchink.
 *
 * Routes traffic on port 3000 strictly by `Host` header:
 *   - http://localhost:3000       -> apps/web   (127.0.0.1:3001)
 *   - http://admin.localhost:3000 -> apps/admin (127.0.0.1:3002)
 *   - Unknown hosts               -> 403 Forbidden
 *
 * In Cloudflare production, no proxy is needed: each subdomain points
 * directly to its own isolated Worker deployment.
 */
import { existsSync } from "node:fs";
import http from "node:http";
import net from "node:net";
import { resolve } from "node:path";
import { spawn } from "node:child_process";

const rootEnvPath = resolve(import.meta.dirname, "../.env");
if (existsSync(rootEnvPath)) {
  process.loadEnvFile(rootEnvPath);
}

const PROXY_PORT = 3000;
const WEB_PORT = 3001;
const ADMIN_PORT = 3002;

// Isolate admin-only secrets so apps/web never receives them even in local dev.
const webEnv = { ...process.env, PORT: String(WEB_PORT) };
delete webEnv.ADMIN_EMAIL;
delete webEnv.ADMIN_PASSWORD;
delete webEnv.ADMIN_SESSION_SECRET;
delete webEnv.ADMIN_DATABASE_URL;

const adminEnv = { ...process.env, PORT: String(ADMIN_PORT) };

const children = [
  spawn("npm", ["run", "dev", "--workspace=@branchink/web", "--", "-p", String(WEB_PORT)], {
    stdio: "inherit",
    env: webEnv,
  }),
  spawn("npm", ["run", "dev", "--workspace=@branchink/admin", "--", "-p", String(ADMIN_PORT)], {
    stdio: "inherit",
    env: adminEnv,
  }),
];

function resolveTargetPort(rawHost) {
  if (!rawHost) return null;
  const host = rawHost.toLowerCase().split(":")[0];
  if (host === "admin.localhost") return ADMIN_PORT;
  if (host === "localhost" || host === "127.0.0.1") return WEB_PORT;
  return null;
}

const server = http.createServer((req, res) => {
  const targetPort = resolveTargetPort(req.headers.host);
  if (!targetPort) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Forbidden: unrecognized host header.");
    return;
  }

  const upstream = http.request(
    {
      hostname: "127.0.0.1",
      port: targetPort,
      path: req.url,
      method: req.method,
      headers: req.headers,
    },
    (upstreamRes) => {
      res.writeHead(upstreamRes.statusCode ?? 502, upstreamRes.headers);
      upstreamRes.pipe(res, { end: true });
    }
  );

  upstream.on("error", () => {
    if (!res.headersSent) {
      res.writeHead(502, { "Content-Type": "text/plain; charset=utf-8" });
    }
    res.end("Upstream dev server is still starting up. Refresh in a moment.");
  });

  req.pipe(upstream, { end: true });
});

server.on("upgrade", (req, socket, head) => {
  const targetPort = resolveTargetPort(req.headers.host);
  if (!targetPort) {
    socket.destroy();
    return;
  }
  const upstream = net.connect(targetPort, "127.0.0.1", () => {
    const headerLines = [`${req.method} ${req.url} HTTP/${req.httpVersion}`];
    for (let i = 0; i < req.rawHeaders.length; i += 2) {
      headerLines.push(`${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}`);
    }
    upstream.write(`${headerLines.join("\r\n")}\r\n\r\n`);
    if (head && head.length > 0) upstream.write(head);
    socket.pipe(upstream);
    upstream.pipe(socket);
  });
  upstream.on("error", () => socket.destroy());
  socket.on("error", () => upstream.destroy());
});

server.listen(PROXY_PORT, "127.0.0.1", () => {
  console.log("\nBranchink local router ready:");
  console.log(`  Public : http://localhost:${PROXY_PORT}       -> :${WEB_PORT}`);
  console.log(`  Admin  : http://admin.localhost:${PROXY_PORT} -> :${ADMIN_PORT}\n`);
});

function shutdown() {
  server.close();
  for (const child of children) {
    child.kill("SIGTERM");
  }
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
