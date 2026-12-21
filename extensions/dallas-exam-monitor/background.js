import { supportedExamUrl, tabDetails } from "./tab-details.js";

const storageKey = chrome.extension.inIncognitoContext ? "incognitoExamLinks" : "examLinks";
const alarmName = "dallas-exam-heartbeat";
let queue = Promise.resolve();

function enqueue(task) {
  const result = queue.then(task, task);
  queue = result.catch(() => {});
  return result;
}

async function readLinks() {
  return (await chrome.storage.session.get(storageKey))[storageKey] ?? {};
}

async function saveLinks(links) {
  await chrome.storage.session.set({ [storageKey]: links });
  const active = Object.keys(links).length > 0;
  await chrome.action.setBadgeText({ text: active ? "ON" : "" });
  await chrome.action.setBadgeBackgroundColor({ color: "#285e49" });
  await chrome.action.setTitle({ title: active
    ? "Dallas Exam Monitor — sharing tab details during your exam"
    : "Dallas Exam Monitor — waiting for an exam" });
  if (active) await chrome.alarms.create(alarmName, { periodInMinutes: 0.5 });
  else await chrome.alarms.clear(alarmName);
}

async function sendEvents(link) {
  const events = link.pending.slice(0, 50);
  if (!events.some(event => event.id === link.current.id)) events.push(link.current);
  try {
    const response = await fetch(`${link.baseUrl}/api/test/extension/activity`, {
      method: "POST",
      credentials: "omit",
      signal: AbortSignal.timeout(10000),
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${link.token}` },
      body: JSON.stringify({ events }),
    });
    if ([401, 409].includes(response.status)) return "expired";
    if (!response.ok) return "reconnecting";
    const ids = new Set(events.map(event => event.id));
    link.pending = link.pending.filter(event => !ids.has(event.id));
    return "connected";
  } catch {
    return "reconnecting";
  }
}

async function sync(links) {
  let activeTab;
  try {
    const focusedWindow = await chrome.windows.getLastFocused({ populate: true });
    if (focusedWindow.focused) activeTab = focusedWindow.tabs?.find(tab => tab.active);
  } catch {
    // An unfocused browser has no active destination to report.
  }

  for (const [tabId, link] of Object.entries(links)) {
    let examTab;
    try { examTab = await chrome.tabs.get(Number(tabId)); } catch { /* A closed exam loses its link. */ }
    if (link.expiresAt <= Date.now() || !examTab || !supportedExamUrl(examTab.url)) {
      delete links[tabId];
      continue;
    }
    const details = tabDetails(activeTab?.incognito === link.incognito ? activeTab : undefined);
    if (!link.current || ["kind", "title", "website"].some(key => link.current[key] !== details[key])) {
      link.current = {
        ...details,
        id: crypto.randomUUID(),
        occurredAt: Math.max(Date.now() + link.clockOffset, (link.current?.occurredAt ?? 0) + 1),
      };
      link.pending.push(link.current);
    }
    await chrome.storage.session.set({ [storageKey]: links });
    do {
      link.connection = await sendEvents(link);
    } while (link.connection === "connected" && link.pending.length > 0);
    if (link.connection === "expired") delete links[tabId];
  }
  await saveLinks(links);
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  const tabId = sender.tab?.id;
  if (sender.id !== chrome.runtime.id || sender.frameId !== 0 || tabId === undefined || !supportedExamUrl(sender.url)) return;
  if (message?.type === "exam:start") {
    if (typeof message.attemptId !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(message.attemptId)
      || typeof message.token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(message.token)
      || !Number.isFinite(message.expiresAt) || message.expiresAt <= Date.now()
      || message.expiresAt > Date.now() + 241 * 60000 || !Number.isFinite(message.clockOffset)) return;
    enqueue(async () => {
      const links = await readLinks();
      const previous = links[tabId];
      links[tabId] = previous?.token === message.token ? previous : {
        attemptId: message.attemptId,
        token: message.token,
        baseUrl: new URL(sender.url).origin,
        expiresAt: message.expiresAt,
        clockOffset: message.clockOffset,
        incognito: Boolean(sender.tab.incognito),
        pending: [],
      };
      await sync(links);
      return { connection: links[tabId]?.connection ?? "expired" };
    }).then(reply, () => reply({ connection: "reconnecting" }));
    return true;
  }
  if (message?.type === "exam:stop") {
    enqueue(async () => {
      const links = await readLinks();
      if (links[tabId]?.attemptId === message.attemptId) delete links[tabId];
      await saveLinks(links);
      return { stopped: true };
    }).then(reply, () => reply({ stopped: false }));
    return true;
  }
});

function refresh() {
  return enqueue(async () => {
    const links = await readLinks();
    if (Object.keys(links).length) await sync(links);
  });
}

chrome.tabs.onActivated.addListener(() => { void refresh(); });
chrome.windows.onFocusChanged.addListener(() => { void refresh(); });
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  void enqueue(async () => {
    const links = await readLinks();
    if (!Object.keys(links).length) return;
    if (links[tabId] && (changeInfo.status === "loading" || !supportedExamUrl(tab.url))) delete links[tabId];
    if (Object.keys(links).length) await sync(links);
    else await saveLinks(links);
  });
});
chrome.tabs.onRemoved.addListener(tabId => {
  void enqueue(async () => {
    const links = await readLinks();
    delete links[tabId];
    await sync(links);
  });
});
chrome.alarms.onAlarm.addListener(alarm => { if (alarm.name === alarmName) void refresh(); });
