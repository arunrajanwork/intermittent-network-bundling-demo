import { createServer } from "node:http";
import { WebSocketServer } from "ws";

export function createBundleServer(bytes) {
  const server = createServer((request, response) => {
    if (request.method !== "GET" || request.url !== "/bundle") {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, {
      "Content-Type": "application/zip",
      "Content-Length": bytes.length,
    }).end(bytes);
  });
  const sockets = new WebSocketServer({ server, path: "/bundle" });
  sockets.on("connection", (socket) => {
    socket.on("error", () => socket.terminate());
    socket.send(bytes, (error) => {
      if (error) socket.terminate();
      else socket.close();
    });
  });
  return server;
}
