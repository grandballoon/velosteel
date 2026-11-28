/**
 * WebSocket MIDI output: sends MIDI effects to the Node.js server
 * which relays them to a hardware MIDI output (IAC Driver → GarageBand).
 *
 * Used when Web MIDI API is unavailable (e.g. Safari on iPad).
 */

export function create({ onOutputs, onStatus, onUnavailable }) {
  let ws = null;
  let connected = false;
  let everConnected = false;

  function connect() {
    const proto = location.protocol === "https:" ? "wss:" : "ws:";
    const url = `${proto}//${location.host}`;
    ws = new WebSocket(url);

    ws.onopen = () => {
      connected = true;
      everConnected = true;
      onStatus?.("Connected to MIDI server");
    };

    ws.onmessage = (e) => {
      let msg;
      try { msg = JSON.parse(e.data); } catch { return; }

      switch (msg.type) {
        case "outputs":
          onOutputs?.(msg.outputs, msg.selected);
          break;
        case "outputSelected":
          onStatus?.(msg.name ? `MIDI: ${msg.name}` : "No MIDI output");
          break;
      }
    };

    ws.onclose = () => {
      const wasConnected = connected;
      connected = false;
      if (everConnected) {
        // Was connected before — server went away, try to reconnect
        onStatus?.("MIDI server disconnected, reconnecting...");
        setTimeout(connect, 2000);
      } else if (!wasConnected) {
        // Never connected — no server available (e.g. GitHub Pages)
        onUnavailable?.();
      }
    };

    ws.onerror = () => {
      ws.close();
    };
  }

  function send(effect) {
    if (!connected || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify({ type: "midi", effect }));
  }

  function selectOutput(id) {
    if (!connected || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify({ type: "selectOutput", id }));
  }

  function listOutputs() {
    if (!connected || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify({ type: "listOutputs" }));
  }

  function isAvailable() {
    return connected;
  }

  connect();

  return { send, isAvailable, selectOutput, listOutputs };
}
