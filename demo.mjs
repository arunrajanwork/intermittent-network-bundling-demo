import assert from "node:assert/strict";
import { once } from "node:events";
import { readFile, writeFile } from "node:fs/promises";
import { get } from "node:http";
import { performance } from "node:perf_hooks";
import WebSocket from "ws";
import { createBundleServer } from "./server.mjs";

const TIMEOUT_MS = 5_000;
const TRIALS = 5;

function downloadHttp(port) {
  return new Promise((resolve, reject) => {
    const request = get({ host: "127.0.0.1", port, path: "/bundle", agent: false }, (response) => {
      if (response.statusCode !== 200) {
        response.resume();
        reject(new Error(`HTTP status ${response.statusCode}`));
        return;
      }
      const chunks = [];
      response.on("data", (chunk) => chunks.push(chunk));
      response.once("end", () => resolve(Buffer.concat(chunks)));
      response.once("error", reject);
    });
    request.setTimeout(TIMEOUT_MS, () => request.destroy(new Error("HTTP timeout")));
    request.once("error", reject);
  });
}

function downloadWebSocket(port) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(`ws://127.0.0.1:${port}/bundle`, { handshakeTimeout: TIMEOUT_MS });
    const timer = setTimeout(() => socket.terminate(), TIMEOUT_MS);
    socket.once("error", reject);
    socket.once("close", () => {
      clearTimeout(timer);
      reject(new Error("WebSocket closed before receiving the bundle"));
    });
    socket.once("message", (bytes, binary) => {
      clearTimeout(timer);
      if (!binary) reject(new Error("Expected a binary bundle"));
      else resolve(bytes);
      socket.close();
    });
  });
}

async function timedDownload(download, port, expected) {
  const start = performance.now();
  const bytes = await download(port);
  const duration = performance.now() - start;
  assert.deepEqual(bytes, expected);
  return { bytes, duration };
}

function median(samples) {
  return samples.toSorted((left, right) => left - right)[Math.floor(samples.length / 2)];
}

const [, , source, destination] = process.argv;
if (!source || !destination) {
  throw new Error("Usage: node demo.mjs <bundle.zip> <cached.zip>");
}
const bundle = await readFile(source);
const server = createBundleServer(bundle);
server.listen(0, "127.0.0.1");
await once(server, "listening");
const { port } = server.address();
const times = { HTTP: [], WebSocket: [] };
const methods = [["HTTP", downloadHttp], ["WebSocket", downloadWebSocket]];
try {
  let cached;
  for (let trial = 0; trial < TRIALS; trial++) {
    const order = trial % 2 === 0 ? methods : [...methods].reverse();
    for (const [name, download] of order) {
      const result = await timedDownload(download, port, bundle);
      times[name].push(result.duration);
      cached = result.bytes;
    }
  }
  await writeFile(destination, cached);
  console.log(`Both transports delivered the same ${bundle.length}-byte bundle.`);
  for (const [name] of methods) {
    console.log(`${name} median over ${TRIALS} new connections: ${median(times[name]).toFixed(2)} ms`);
  }
} finally {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}
