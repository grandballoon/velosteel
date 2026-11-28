/**
 * Velosteel server: static files + WebSocket MIDI relay.
 *
 * iPad Safari sends MIDI effects over WebSocket.
 * This server forwards them to a hardware MIDI output (IAC Driver → GarageBand).
 */

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { WebSocketServer } from "ws";
import midi from "midi";

const PORT = 8137;
const STATIC_ROOT = new URL(".", import.meta.url).pathname;

const MIME = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".json": "application/json",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

// --- MIDI output ---

const midiOutput = new midi.Output();
let selectedPort = -1;

function listMidiOutputs() {
  const count = midiOutput.getPortCount();
  const list = [];
  for (let i = 0; i < count; i++) {
    list.push({ id: i, name: midiOutput.getPortName(i) });
  }
  return list;
}

function selectMidiOutput(portIndex) {
  if (selectedPort >= 0) {
    try { midiOutput.closePort(); } catch {}
  }
  if (portIndex >= 0 && portIndex < midiOutput.getPortCount()) {
    midiOutput.openPort(portIndex);
    selectedPort = portIndex;
    console.log(`MIDI output: ${midiOutput.getPortName(portIndex)}`);
    return true;
  }
  selectedPort = -1;
  return false;
}

function sendMidi(effect) {
  if (selectedPort < 0) return;
  const ch = effect.channel & 0x0f;

  switch (effect.type) {
    case "noteOn":
      midiOutput.sendMessage([0x90 | ch, effect.note, effect.velocity]);
      break;
    case "noteOff":
      midiOutput.sendMessage([0xe0 | ch, 0x00, 0x40]); // reset bend
      midiOutput.sendMessage([0x80 | ch, effect.note, 0]);
      break;
    case "pitchBend": {
      const lsb = effect.bend & 0x7f;
      const msb = (effect.bend >> 7) & 0x7f;
      midiOutput.sendMessage([0xe0 | ch, lsb, msb]);
      break;
    }
  }
}

// Auto-select first available output at startup
function autoSelectOutput() {
  const outputs = listMidiOutputs();
  console.log("Available MIDI outputs:", outputs.map((o) => o.name).join(", ") || "(none)");
  if (outputs.length > 0) {
    selectMidiOutput(0);
  }
}

// --- HTTP server ---

const server = createServer(async (req, res) => {
  let urlPath = new URL(req.url, `http://localhost:${PORT}`).pathname;
  if (urlPath === "/") urlPath = "/index.html";

  const filePath = join(STATIC_ROOT, urlPath);
  const ext = extname(filePath);
  const contentType = MIME[ext] || "application/octet-stream";

  try {
    const data = await readFile(filePath);
    res.writeHead(200, { "Content-Type": contentType });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end("Not found");
  }
});

// --- WebSocket ---

const wss = new WebSocketServer({ server });

wss.on("connection", (ws) => {
  console.log("WebSocket client connected");

  // Send current outputs list on connect
  ws.send(JSON.stringify({
    type: "outputs",
    outputs: listMidiOutputs(),
    selected: selectedPort,
  }));

  ws.on("message", (data) => {
    let msg;
    try { msg = JSON.parse(data); } catch { return; }

    switch (msg.type) {
      case "listOutputs":
        ws.send(JSON.stringify({
          type: "outputs",
          outputs: listMidiOutputs(),
          selected: selectedPort,
        }));
        break;

      case "selectOutput":
        selectMidiOutput(msg.id);
        ws.send(JSON.stringify({
          type: "outputSelected",
          id: selectedPort,
          name: selectedPort >= 0 ? midiOutput.getPortName(selectedPort) : null,
        }));
        break;

      case "midi":
        sendMidi(msg.effect);
        break;
    }
  });

  ws.on("close", () => {
    console.log("WebSocket client disconnected");
  });
});

// --- Start ---

autoSelectOutput();
server.listen(PORT, "0.0.0.0", () => {
  console.log(`Velosteel server: http://localhost:${PORT}`);
  console.log(`iPad access: http://${getLocalIP()}:${PORT}`);
});

import { networkInterfaces } from "node:os";

function getLocalIP() {
  for (const iface of Object.values(networkInterfaces())) {
    for (const info of iface) {
      if (info.family === "IPv4" && !info.internal) return info.address;
    }
  }
  return "localhost";
}
