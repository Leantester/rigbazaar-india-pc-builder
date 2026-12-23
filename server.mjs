import http from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(root, "dist");
const dataDir = path.join(root, "data");
const buildsFile = path.join(dataDir, "builds.json");
const port = Number(process.env.PORT || 3000);

async function getBuilds() {
  try {
    return JSON.parse(await readFile(buildsFile, "utf8"));
  } catch {
    return [];
  }
}

async function saveBuilds(builds) {
  await mkdir(dataDir, { recursive: true });
  await writeFile(buildsFile, JSON.stringify(builds, null, 2));
}

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml"
};

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);

  if (url.pathname === "/api/builds" && req.method === "GET") {
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(await getBuilds()));
    return;
  }

  if (url.pathname === "/api/builds" && req.method === "POST") {
    let body = "";
    req.on("data", chunk => body += chunk);
    req.on("end", async () => {
      try {
        const build = JSON.parse(body);
        const builds = await getBuilds();
        const newBuild = {
          id: `build-${Date.now()}`,
          createdAt: new Date().toISOString(),
          ...build
        };
        builds.unshift(newBuild);
        await saveBuilds(builds);
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ success: true, build: newBuild }));
      } catch (error) {
        res.statusCode = 500;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ error: error.message }));
      }
    });
    return;
  }

  const requested = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
  let file = path.resolve(dist, requested);
  if (!file.startsWith(dist + path.sep)) file = path.join(dist, "index.html");

  try {
    const content = await readFile(file);
    res.setHeader("Content-Type", types[path.extname(file)] || "application/octet-stream");
    res.end(content);
  } catch {
    try {
      const content = await readFile(path.join(dist, "index.html"));
      res.setHeader("Content-Type", types[".html"]);
      res.end(content);
    } catch {
      res.statusCode = 404;
      res.end("Not found");
    }
  }
}).listen(port, "0.0.0.0", () => {
  console.log(`RigCraft India server running on http://localhost:${port}`);
});
