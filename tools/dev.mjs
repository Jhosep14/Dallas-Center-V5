import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

const processes = [];
let stopping = false;

function start(workspace) {
  const child = spawn("npm", ["run", "dev", "--workspace", workspace], {
    stdio: "inherit",
    env: { ...process.env, DALLAS_LOCAL: "1" },
  });
  processes.push(child);
  child.on("exit", (code) => {
    if (!stopping) {
      process.exitCode = code ?? 1;
      stop();
    }
  });
}

function stop() {
  if (stopping) return;
  stopping = true;
  for (const child of processes) child.kill("SIGTERM");
}
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, stop);

// Express starts listening only after the configured database is ready.
// Don't let Next serve a page whose first session request can't succeed.
start("backend");
const deadline = Date.now() + 60_000;
while (!stopping) {
  try {
    const response = await fetch("http://127.0.0.1:4100/health", {
      signal: AbortSignal.timeout(1_000),
    });
    const health = await response.json();
    if (response.ok && health.ok && health.dataMode) {
      if (!stopping) start("frontend");
      break;
    }
  } catch {
    // The backend is still starting.
  }
  if (Date.now() >= deadline) {
    console.error(
      "Backend unavailable on port 4100. Check the startup errors above.",
    );
    process.exitCode = 1;
    stop();
  } else if (!stopping) {
    await delay(200);
  }
}
