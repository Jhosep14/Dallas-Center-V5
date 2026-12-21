(() => {
  if (location.pathname !== "/test" || window.top !== window) return;
  const channel = "dallas-exam-monitor-v1";
  let attemptId;
  let nonce;

  function post(type, fields = {}) {
    window.postMessage({ channel, type, nonce, ...fields }, location.origin);
  }

  window.addEventListener("message", event => {
    if (event.source !== window || event.origin !== location.origin || event.data?.channel !== channel) return;
    const data = event.data;
    if (data.type === "probe") {
      nonce = data.nonce;
      post("available");
    }
    if (data.type === "start" && data.nonce === nonce) {
      attemptId = data.attemptId;
      try {
        chrome.runtime.sendMessage({
          type: "exam:start", attemptId, token: data.token,
          expiresAt: data.expiresAt, clockOffset: data.clockOffset,
        }, result => {
          if (chrome.runtime.lastError) post("unavailable");
          else post("connection", { connection: result?.connection ?? "unavailable", attemptId });
        });
      } catch {
        post("unavailable");
      }
    }
    if (data.type === "stop" && data.nonce === nonce && data.attemptId === attemptId) {
      try {
        chrome.runtime.sendMessage({ type: "exam:stop", attemptId }, () => { void chrome.runtime.lastError; });
      } catch { /* The browser may already have unloaded the extension. */ }
      attemptId = undefined;
    }
  });

  window.addEventListener("pagehide", () => {
    if (attemptId) {
      try {
        chrome.runtime.sendMessage({ type: "exam:stop", attemptId }, () => { void chrome.runtime.lastError; });
      } catch { /* Tab closure also removes the background link. */ }
    }
  });
})();
