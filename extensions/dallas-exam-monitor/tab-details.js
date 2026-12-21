export function supportedExamUrl(value) {
  try {
    const url = new URL(value);
    const production = url.protocol === "https:" && url.hostname === "games.dallascenter.cc";
    const local = url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);
    return (production || local) && url.pathname === "/test";
  } catch {
    return false;
  }
}

export function tabDetails(tab) {
  if (!tab) return { kind: "browser-unfocused", title: "", website: "" };
  let website = "browser";
  try {
    const url = new URL(tab.url || tab.pendingUrl);
    if (["http:", "https:"].includes(url.protocol)) website = url.hostname;
    if (url.protocol === "file:") website = "local-file";
    if (/^(chrome|edge):\/\/(newtab|new-tab-page)/.test(url.href) || url.href === "about:blank") website = "new-tab";
  } catch {
    // Browser-owned pages may omit their URL.
  }
  return {
    kind: "tab",
    title: String(tab.title || (website === "new-tab" ? "New tab" : website)).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 300),
    website,
  };
}
