/**
 * سيرفر تطوير محلي لخادم ذكاء بود الاصطناعي (بدون أي مكتبات خارجية)
 * مثال التشغيل مع Gemini:
 *   $env:GEMINI_API_KEY="YOUR_KEY"; node backend/local-server.mjs
 * مثال التشغيل مع Ollama:
 *   $env:OLLAMA_MODEL="llama3.1"; node backend/local-server.mjs
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { handleChatRequest, detectProviderInfo } from "./bod-brain.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envLocalPath = path.join(__dirname, ".env.local");
if (fs.existsSync(envLocalPath)) {
  const lines = fs.readFileSync(envLocalPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx <= 0) continue;
    const k = trimmed.slice(0, eqIdx).trim();
    let v = trimmed.slice(eqIdx + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    if (k && !(k in process.env)) {
      process.env[k] = v;
    }
  }
}

const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || "127.0.0.1";
const localRateStore = new Map();

const server = http.createServer((req, res) => {
  const cleanPath = (req.url || "/").split("?")[0];
  const chunks = [];
  let size = 0;

  req.on("data", (chunk) => {
    size += chunk.length;
    if (size <= 32768) {
      chunks.push(chunk);
    } else {
      req.destroy();
    }
  });

  req.on("end", async () => {
    const bodyText = Buffer.concat(chunks).toString("utf8");
    const result = await handleChatRequest({
      method: (req.method || "GET").toUpperCase(),
      path: cleanPath,
      headers: req.headers,
      bodyText,
      clientIp: req.socket.remoteAddress || "local",
      env: process.env,
      localRateStore,
    });
    res.writeHead(result.status, result.headers);
    res.end(result.body);
  });
});

server.listen(PORT, HOST, () => {
  const info = detectProviderInfo(process.env);
  console.log(`[Bod AI Backend] Listening at http://${HOST}:${PORT}`);
  console.log(`[Bod AI Backend] Provider: ${info.provider} | Configured: ${info.configured}${info.model ? " | Model: " + info.model : ""}`);
});
