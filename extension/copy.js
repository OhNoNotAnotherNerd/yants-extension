// Auf Seiten ohne HTTPS sperrt Chrome die Zwischenablage. Dieser kleine Rahmen
// gehört zur Erweiterung und darf trotzdem. Das Bild kommt nur vom eigenen
// picker.js, die Webseite selbst kann hier nichts hineinschicken.
(async () => {
  const tab = await chrome.tabs.getCurrent();
  const send = (msg) => chrome.tabs.sendMessage(tab.id, msg, { frameId: 0 });
  try {
    const url = await send({ type: "copy-ready" });
    if (!url) return;
    const bytes = Uint8Array.from(atob(url.slice(url.indexOf(",") + 1)), (c) => c.charCodeAt(0));
    window.focus();
    await navigator.clipboard.write([new ClipboardItem({ "image/png": new Blob([bytes], { type: "image/png" }) })]);
    await send({ type: "copy-done", ok: true });
  } catch (e) {
    await send({ type: "copy-done", ok: false, error: String(e) });
  }
})();
