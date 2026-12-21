export async function assertFixtureMode() {
  const response = await fetch("http://127.0.0.1:4100/health");
  const health = await response.json();
  if (health.productionConnected || health.dataMode !== "fixtures")
    throw new Error("This browser test requires an isolated fixture server. It cannot run against live connections.");
}
