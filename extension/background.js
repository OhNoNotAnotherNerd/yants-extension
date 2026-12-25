chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: "shot", title: chrome.i18n.getMessage("menu"), contexts: ["all"] });
});

async function start(tab) {
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["picker.js"] });
  } catch {
    // Chrome-eigene Seiten und der Web Store sind für Erweiterungen gesperrt
    chrome.action.setBadgeText({ text: "X", tabId: tab.id }).catch(() => {});
  }
}
chrome.contextMenus.onClicked.addListener((info, tab) => start(tab));
chrome.action.onClicked.addListener(start);

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let last = 0;

// Chrome erlaubt höchstens zwei Aufnahmen pro Sekunde
async function capture(tab) {
  const active = async () => {
    if (!(await chrome.tabs.get(tab.id)).active) throw new Error("tab switched");
  };
  for (let i = 0; ; i++) {
    const pause = last + 520 - Date.now();
    if (pause > 0) await wait(pause);
    await active();
    last = Date.now();
    try {
      const url = await chrome.tabs.captureVisibleTab(tab.windowId, { format: "png" });
      await active();
      return url;
    } catch (e) {
      if (i >= 3 || !/quota|MAX_CAPTURE/i.test(String(e))) throw e;
      await wait(600);
    }
  }
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!sender.tab) return;
  const job =
    msg.type === "capture" ? capture(sender.tab)
    : msg.type === "download" ? chrome.downloads.download({ url: msg.url, filename: msg.filename, saveAs: false })
    : null;
  if (!job) return;
  job.then((value) => reply({ ok: true, value }), (e) => reply({ ok: false, error: String(e) }));
  return true;
});
