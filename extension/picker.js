(() => {
  if (document.getElementById("__yants")) return;

  const t = (k) => chrome.i18n.getMessage(k);
  const NS = "http://www.w3.org/2000/svg";
  const MIN_W = 80, MIN_H = 40;
  const MAX_SIDE = 32767, MAX_AREA = 260e6; // Grenzen von Chromes Canvas
  const view = document.scrollingElement || document.documentElement;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const frames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

  // Oberfläche
  const host = document.createElement("div");
  host.id = "__yants";
  host.style.cssText = "all:initial;position:fixed;inset:0;z-index:2147483647;cursor:crosshair;overflow:hidden;touch-action:none;user-select:none";
  const root = host.attachShadow({ mode: "open" });
  const css = new CSSStyleSheet();
  css.replaceSync(`
    [hidden] { display:none !important }
    * { box-sizing:border-box }
    .dim { position:absolute; inset:0; background:rgba(0,0,0,.55); pointer-events:none }
    .box { position:absolute; background:rgba(255,255,255,.1); box-shadow:0 0 0 99999px rgba(0,0,0,.55); pointer-events:none }
    .lines { position:absolute; inset:0; width:100%; height:100%; pointer-events:none }
    .lines rect { fill:none; stroke-width:1.5 }
    .hint { position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:18px; color:#fff; font:22px/1.4 system-ui,sans-serif; text-align:center; pointer-events:none }
    .hint p { margin:0; max-width:460px; text-wrap:balance }
    .hint > svg { width:84px; height:84px }
    .hint button { pointer-events:auto; background:transparent; border-color:#fff; color:#fff }
    .hint button:hover { background:#fff; color:#15141a }
    .bar { position:absolute; display:flex; gap:6px; padding:6px; cursor:default; background:#fff; border:1px solid #cfcfd8; border-radius:10px; box-shadow:0 4px 16px rgba(0,0,0,.4) }
    .top { top:12px; right:12px }
    button { display:inline-flex; align-items:center; gap:7px; margin:0; padding:8px 14px; background:#ececf1; border:1px solid #c4c4cf; border-radius:6px; color:#15141a; font:600 14px/1.2 system-ui,sans-serif; white-space:nowrap; cursor:pointer; transition:background .1s }
    button svg { width:16px; height:16px; flex:none; fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round }
    button:hover { background:#dcdce4 } button:active { background:#cbcbd6; transform:translateY(1px) }
    .save { background:#0060df; border-color:#0250bb; color:#fff }
    .save:hover { background:#0250bb } .save:active { background:#053e94 }
    .size { position:absolute; transform:translate(-50%,-50%); padding:4px 8px; background:#fff; border:1px solid #cfcfd8; border-radius:4px; color:#15141a; font:13px/1.2 system-ui,sans-serif; white-space:nowrap; box-shadow:0 2px 8px rgba(0,0,0,.3); pointer-events:none }
    .move { position:absolute; cursor:move }
    .grip { position:absolute; width:26px; height:26px; margin:-13px 0 0 -13px; display:flex; align-items:center; justify-content:center }
    .grip::after { content:""; width:12px; height:12px; border-radius:50%; background:#fff; box-shadow:0 0 4px rgba(0,0,0,.6); transition:transform .12s }
    .grip:hover::after { transform:scale(1.2) }
    .preview { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; background:rgba(0,0,0,.55); cursor:default }
    .panel { display:flex; flex-direction:column; max-width:80vw; max-height:88vh; background:#fff; border-radius:12px; box-shadow:0 8px 40px rgba(0,0,0,.5); overflow:hidden }
    .panel .row { display:flex; justify-content:flex-end; gap:6px; padding:12px; border-bottom:1px solid #dcdce4 }
    .panel .scroll { overflow:auto; padding:16px; background:#f0f0f4; user-select:auto; touch-action:auto }
    .panel canvas { display:block; max-width:100%; height:auto; margin:auto; box-shadow:0 1px 6px rgba(0,0,0,.3) }
  `);
  root.adoptedStyleSheets = [css];

  const el = (cls, parent = root) => {
    const d = document.createElement("div");
    d.className = cls;
    parent.append(d);
    return d;
  };
  const svg = (box, items) => {
    const s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", box);
    for (const [tag, attrs] of items) {
      const n = document.createElementNS(NS, tag);
      for (const k in attrs) n.setAttribute(k, attrs[k]);
      s.append(n);
    }
    return s;
  };
  const ICON = {
    cancel: "M3.5 3.5l9 9M12.5 3.5l-9 9",
    copy: "M5.5 5.5h8v8h-8zM10.5 5.5v-3h-8v8h3",
    download: "M8 2v8M4.5 7L8 10.5 11.5 7M2.5 13.5h11",
    retry: "M13 8a5 5 0 1 1-1.5-3.6M13 2v3h-3",
    full: "M3.5 1.5h9v13h-9zM8 4v8M6 10l2 2 2-2M6 6l2-2 2 2",
    visible: "M1.5 3h13v10h-13zM1.5 6h13",
  };
  const button = (key, parent, fn) => {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.key = key;
    if (key === "download") b.className = "save";
    b.append(svg("0 0 16 16", [["path", { d: ICON[key] }]]), t(key));
    b.addEventListener("click", (e) => { e.stopPropagation(); fn(); });
    parent.append(b);
    return b;
  };

  const dim = el("dim");
  const box = el("box");
  const lines = svg("0 0 1 1", [["rect", { stroke: "rgba(0,0,0,.55)" }], ["rect", { stroke: "#fff", "stroke-dasharray": "8 6" }]]);
  lines.removeAttribute("viewBox");
  lines.setAttribute("class", "lines");
  root.append(lines);

  const hint = el("hint");
  const white = { fill: "none", stroke: "#fff", "stroke-width": 3, "stroke-linecap": "round", "stroke-linejoin": "round" };
  hint.append(svg("0 0 96 96", [
    ["rect", { ...white, x: 4, y: 4, width: 88, height: 88, rx: 10, "stroke-dasharray": "10 8" }],
    ["path", { ...white, d: "M44 46L32 32L24 34M50 46L52 30L46 23M56 48L68 36L74 40M44 54L34 67L26 66M50 54L52 69L46 76M56 53L69 63L75 60M74 45L82 36M74 51L84 55" }],
    ["ellipse", { cx: 28, cy: 50, rx: 13, ry: 9, fill: "#fff" }],
    ["ellipse", { cx: 50, cy: 50, rx: 9, ry: 6, fill: "#fff" }],
    ["circle", { cx: 69, cy: 48, r: 8, fill: "#fff" }],
  ]));
  hint.append(Object.assign(document.createElement("p"), { textContent: t("hint") }));

  const mover = el("move");
  const size = el("size");
  const GRIPS = { nw: [0, 0, "nwse"], n: [.5, 0, "ns"], ne: [1, 0, "nesw"], e: [1, .5, "ew"], se: [1, 1, "nwse"], s: [.5, 1, "ns"], sw: [0, 1, "nesw"], w: [0, .5, "ew"] };
  const grips = Object.entries(GRIPS).map(([dir, [fx, fy, cur]]) => {
    const g = el("grip");
    g.dataset.dir = dir;
    g.style.cursor = cur + "-resize";
    return { g, fx, fy };
  });
  const top = el("bar top");
  const bar = el("bar");
  for (const b of [top, bar]) b.addEventListener("pointerdown", (e) => e.stopPropagation());

  // Zustand; rect liegt in Seitenkoordinaten
  let mode = "hover"; // hover, draw, selected, move, resize, busy, preview
  let rect = null, grab = null, pointer = null, preview = null;

  const bounds = () => ({ w: Math.max(view.scrollWidth, view.clientWidth), h: Math.max(view.scrollHeight, view.clientHeight) });
  const clip = (l, tp, r, b) => {
    const m = bounds();
    l = Math.max(0, l); tp = Math.max(0, tp); r = Math.min(m.w, r); b = Math.min(m.h, b);
    return r - l >= 1 && b - tp >= 1 ? { x: l, y: tp, w: r - l, h: b - tp } : null;
  };
  const screen = () => ({ x: scrollX, y: scrollY, w: view.clientWidth, h: view.clientHeight });

  const draw = () => {
    const sel = mode === "selected" || mode === "move" || mode === "resize";
    const live = rect && mode !== "preview" && mode !== "busy";
    dim.hidden = !!live || mode === "preview";
    lines.style.display = live ? "" : "none";
    box.hidden = !live;
    hint.hidden = !(mode === "hover" && !rect);
    top.hidden = mode !== "hover";
    bar.hidden = mode !== "selected";
    mover.hidden = !sel;
    size.hidden = !live || mode === "hover";
    for (const { g } of grips) g.hidden = !sel;
    if (!live) return;
    const x = rect.x - scrollX, y = rect.y - scrollY, { w, h } = rect;
    for (const n of [box, mover]) Object.assign(n.style, { left: x + "px", top: y + "px", width: w + "px", height: h + "px" });
    for (const r of lines.children) {
      r.setAttribute("x", x + .75); r.setAttribute("y", y + .75);
      r.setAttribute("width", Math.max(0, w - 1.5)); r.setAttribute("height", Math.max(0, h - 1.5));
    }
    for (const { g, fx, fy } of grips) Object.assign(g.style, { left: x + w * fx + "px", top: y + h * fy + "px" });
    size.textContent = `${Math.round(w * devicePixelRatio)} × ${Math.round(h * devicePixelRatio)}`;
    if (w < 110 || h < 50) size.hidden = true;
    // Größe in der Mitte des sichtbaren Teils
    const mid = (a, len, max) => (Math.max(0, a) + Math.min(max, a + len)) / 2;
    Object.assign(size.style, { left: mid(x, w, innerWidth) + "px", top: mid(y, h, innerHeight) + "px" });
    if (mode === "selected") {
      const bw = bar.offsetWidth, bh = bar.offsetHeight;
      const by = Math.max(8, Math.min(y + h + 14, innerHeight - bh - 10));
      const bx = Math.max(8, Math.min(x + w - bw, view.clientWidth - bw - 8));
      Object.assign(bar.style, { left: bx + "px", top: by + "px" });
    }
  };

  const detect = (x, y) => {
    host.style.pointerEvents = "none";
    let n = document.elementFromPoint(x, y);
    host.style.pointerEvents = "";
    const maxW = Math.max(innerWidth + 100, 1000), maxH = Math.max(innerHeight + 100, 700);
    let best = null;
    for (; n; n = n.parentElement) {
      const r = n.getBoundingClientRect();
      if (r.width > maxW || r.height > maxH) {
        // zu groß zum Vormarkieren: kleineres Element nehmen, sonst den sichtbaren Teil
        best = best || { left: Math.max(0, r.left), top: Math.max(0, r.top), right: Math.min(view.clientWidth, r.right), bottom: Math.min(view.clientHeight, r.bottom) };
        break;
      }
      best = r;
      if (r.width >= MIN_W && r.height >= MIN_H) break;
    }
    return best && clip(best.left + scrollX, best.top + scrollY, best.right + scrollX, best.bottom + scrollY);
  };

  // Maus
  const update = () => {
    const px = pointer.x + scrollX, py = pointer.y + scrollY;
    if (mode === "draw") {
      rect = clip(Math.min(grab.x, px), Math.min(grab.y, py), Math.max(grab.x, px), Math.max(grab.y, py));
    } else if (mode === "move") {
      const m = bounds(), r = grab.rect;
      rect = { ...r, x: Math.min(Math.max(0, r.x + px - grab.x), m.w - r.w), y: Math.min(Math.max(0, r.y + py - grab.y), m.h - r.h) };
    } else if (mode === "resize") {
      const r = grab.rect, d = grab.dir;
      let l = r.x, tp = r.y, rt = r.x + r.w, b = r.y + r.h;
      if (d.includes("w")) l += px - grab.x;
      if (d.includes("e")) rt += px - grab.x;
      if (d.includes("n")) tp += py - grab.y;
      if (d.includes("s")) b += py - grab.y;
      rect = clip(Math.min(l, rt), Math.min(tp, b), Math.max(l, rt), Math.max(tp, b)) || rect;
    }
    draw();
  };
  // beim Ziehen am Bildschirmrand mitscrollen
  const autoscroll = () => {
    if (!["draw", "move", "resize"].includes(mode)) return;
    const edge = (p, max) => (p < 24 ? -14 : p > max - 24 ? 14 : 0);
    const dx = edge(pointer.x, view.clientWidth), dy = edge(pointer.y, view.clientHeight);
    if (dx || dy) { scrollBy({ left: dx, top: dy, behavior: "instant" }); update(); }
    requestAnimationFrame(autoscroll);
  };

  host.addEventListener("pointerdown", (e) => {
    if (mode === "preview") return;
    e.preventDefault();
    if (e.button !== 0 || mode === "busy") return;
    const target = e.composedPath()[0];
    pointer = { x: e.clientX, y: e.clientY };
    grab = { x: e.clientX + scrollX, y: e.clientY + scrollY, rect, dir: target.dataset?.dir };
    if (grab.dir) mode = "resize";
    else if (target === mover) mode = "move";
    else { grab.fresh = mode === "hover"; if (!grab.fresh) rect = null; mode = "press"; }
    host.setPointerCapture(e.pointerId);
    if (mode !== "press") requestAnimationFrame(autoscroll);
    draw();
  });
  host.addEventListener("pointermove", (e) => {
    if (mode === "preview" || mode === "busy") return;
    pointer = { x: e.clientX, y: e.clientY };
    if (mode === "press") {
      if (Math.hypot(e.clientX + scrollX - grab.x, e.clientY + scrollY - grab.y) <= 6) return;
      mode = "draw";
      requestAnimationFrame(autoscroll);
    }
    if (mode === "hover") {
      const overBar = e.composedPath().some((n) => n === top || n.localName === "button");
      if (!overBar) rect = detect(e.clientX, e.clientY);
      return draw();
    }
    if (mode !== "selected") update();
  });
  host.addEventListener("pointerup", (e) => {
    if (e.button !== 0 || !grab) return;
    if (mode === "press") {
      // Klick auf den Vorschlag wählt ihn aus, Klick neben die Auswahl hebt sie auf
      rect = detect(e.clientX, e.clientY);
      mode = grab.fresh && rect ? "selected" : "hover";
    } else if (["draw", "move", "resize"].includes(mode)) {
      mode = rect ? "selected" : "hover";
    }
    grab = null;
    draw();
  });
  for (const n of ["click", "mousedown", "mouseup", "dblclick"]) host.addEventListener(n, (e) => { if (mode !== "preview") e.preventDefault(); e.stopPropagation(); });
  host.addEventListener("contextmenu", (e) => { e.preventDefault(); close(); });

  const key = (e) => {
    const cmd = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    const step = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
    const ready = mode === "selected" || mode === "preview";
    if (k === "escape") close();
    else if (ready && cmd && k === "c") finish("copy");
    else if (ready && (k === "enter" || (cmd && k === "s"))) finish("download");
    else if (mode === "selected" && step) {
      const m = bounds(), f = e.shiftKey ? 10 : 1;
      rect = { ...rect, x: Math.min(Math.max(0, rect.x + step[0] * f), m.w - rect.w), y: Math.min(Math.max(0, rect.y + step[1] * f), m.h - rect.h) };
      draw();
    } else return;
    e.preventDefault(); e.stopImmediatePropagation();
  };
  let closed = false;
  const close = () => {
    closed = true;
    host.remove();
    removeEventListener("keydown", key, true);
    removeEventListener("scroll", draw, true);
    removeEventListener("resize", draw);
  };
  const toast = (text) => {
    const n = document.createElement("div");
    n.textContent = text;
    n.style.cssText = "all:initial;position:fixed;right:20px;bottom:20px;z-index:2147483647;background:#222;color:#fff;font:14px system-ui,sans-serif;padding:10px 14px;border-radius:8px";
    document.documentElement.append(n);
    setTimeout(() => n.remove(), 2600);
  };

  // Aufnahme
  const ask = async (msg) => {
    const a = await chrome.runtime.sendMessage(msg);
    if (!a || !a.ok) throw new Error(a ? a.error : "no answer");
    return a.value;
  };
  const shot = async () => {
    const url = await ask({ type: "capture" });
    const bytes = Uint8Array.from(atob(url.slice(url.indexOf(",") + 1)), (c) => c.charCodeAt(0));
    return createImageBitmap(new Blob([bytes], { type: "image/png" }));
  };

  // r in Seitenkoordinaten; größer als der Bildschirm: scrollen und zusammensetzen
  const render = async (r) => {
    const vw = view.clientWidth, vh = view.clientHeight, sx = scrollX, sy = scrollY;
    const fits = r.x >= sx - .5 && r.y >= sy - .5 && r.x + r.w <= sx + vw + .5 && r.y + r.h <= sy + vh + .5;
    const undo = [], fixed = [];
    const set = (n, prop, val) => {
      undo.push([n, prop, n.style.getPropertyValue(prop), n.style.getPropertyPriority(prop)]);
      n.style.setProperty(prop, val, "important");
    };
    let canvas, ctx, scale, truncated = false;
    host.style.display = "none";
    try {
      if (!fits) {
        set(document.documentElement, "scroll-snap-type", "none");
        for (const n of document.querySelectorAll("body *")) {
          const p = getComputedStyle(n).position;
          if (p === "fixed") fixed.push(n);
          else if (p === "sticky") { set(n, "position", "relative"); set(n, "inset", "auto"); }
        }
      }
      let first = true;
      for (let y = r.y; y < r.y + r.h - .5; y += vh) {
        for (let x = r.x; x < r.x + r.w - .5; x += vw) {
          if (!fits) {
            // feste Kopfzeilen sonst auf jedem Teilstück
            if (!first) for (const n of fixed.splice(0)) set(n, "visibility", "hidden");
            scrollTo({ left: x, top: y, behavior: "instant" });
            await wait(first ? 250 : 120);
          }
          await frames();
          if (closed) return null;
          const ox = scrollX, oy = scrollY;
          const bmp = await shot();
          if (closed) return null;
          if (first) {
            scale = bmp.width / innerWidth;
            const w = Math.min(MAX_SIDE, Math.max(1, Math.round(r.w * scale)));
            const h = Math.max(1, Math.round(r.h * scale));
            const maxH = Math.floor(Math.min(MAX_SIDE, MAX_AREA / w));
            truncated = h > maxH;
            canvas = document.createElement("canvas");
            canvas.width = w; canvas.height = Math.min(h, maxH);
            ctx = canvas.getContext("2d");
          }
          const w = Math.min(vw, r.x + r.w - x), h = Math.min(vh, r.y + r.h - y);
          const a = Math.round((x - ox) * scale), b = Math.round((y - oy) * scale);
          const dx = Math.round((x - r.x) * scale), dy = Math.round((y - r.y) * scale);
          const pw = Math.min(bmp.width - a, Math.round((x - r.x + w) * scale) - dx), ph = Math.min(bmp.height - b, Math.round((y - r.y + h) * scale) - dy);
          if (pw > 0 && ph > 0) ctx.drawImage(bmp, a, b, pw, ph, dx, dy, pw, ph);
          bmp.close();
          first = false;
        }
        if (truncated && (y + vh - r.y) * scale >= canvas.height) break;
      }
    } finally {
      for (const [n, prop, val, prio] of undo.reverse()) n.style.setProperty(prop, val, prio);
      if (!fits) scrollTo({ left: sx, top: sy, behavior: "instant" });
      host.style.display = "";
    }
    if (truncated) toast(t("truncated"));
    return canvas;
  };

  const dataUrl = (blob) => new Promise((ok, no) => {
    const f = new FileReader();
    f.onload = () => ok(f.result);
    f.onerror = () => no(f.error);
    f.readAsDataURL(blob);
  });
  // Seiten ohne HTTPS: über einen Rahmen der Erweiterung kopieren
  const copyInFrame = (url) => new Promise((ok, no) => {
    const frame = document.createElement("iframe");
    const end = (fn, v) => { clearTimeout(timer); chrome.runtime.onMessage.removeListener(hear); frame.remove(); fn(v); };
    const hear = (msg, sender, reply) => {
      if (sender.id !== chrome.runtime.id) return;
      if (msg.type === "copy-ready") reply(url);
      else if (msg.type === "copy-done") msg.ok ? end(ok) : end(no, new Error(msg.error));
    };
    const timer = setTimeout(() => end(no, new Error("copy timeout")), 5000);
    chrome.runtime.onMessage.addListener(hear);
    frame.allow = "clipboard-write *";
    frame.style.cssText = "position:absolute;width:1px;height:1px;border:0;opacity:0";
    frame.src = chrome.runtime.getURL("copy.html");
    root.append(frame);
    frame.focus();
  });

  const store = async (kind, canvas) => {
    const blob = await new Promise((r) => canvas.toBlob(r, "image/png"));
    if (!blob) throw new Error("empty image");
    if (kind === "copy") {
      if (navigator.clipboard) await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      else await copyInFrame(await dataUrl(blob));
      return t("copied");
    }
    const d = new Date(), p = (n) => String(n).padStart(2, "0");
    const stamp = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`;
    const title = document.title.replace(/[^\p{L}\p{N} _-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60).trim();
    const filename = `${t("file")} ${stamp} ${title}`.trim() + ".png";
    if (blob.size < 40e6) {
      await ask({ type: "download", url: await dataUrl(blob), filename });
    } else { // zu groß für Chromes Nachrichtenkanal
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = filename; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    }
    return t("saved");
  };

  const finish = async (kind) => {
    if (mode === "busy") return;
    const r = rect, ready = preview;
    mode = "busy";
    try {
      const canvas = ready || (await render(r));
      if (!canvas) return;
      const text = await store(kind, canvas);
      close();
      toast(text);
    } catch (e) {
      console.warn("YANTS:", e);
      close();
      toast(t(kind === "copy" && !navigator.clipboard ? "copyInsecure" : "failed"));
    }
  };

  const showPreview = async (r) => {
    mode = "busy"; rect = null;
    draw();
    try {
      const canvas = await render(r);
      if (!canvas) return;
      preview = canvas;
      mode = "preview";
      const wrap = el("preview"), panel = el("panel", wrap), row = el("row", panel), sc = el("scroll", panel);
      button("retry", row, () => { wrap.remove(); preview = null; mode = "hover"; host.style.cursor = ""; draw(); });
      button("cancel", row, close);
      button("copy", row, () => finish("copy"));
      button("download", row, () => finish("download"));
      canvas.style.width = canvas.width / devicePixelRatio + "px";
      sc.append(canvas);
      draw();
    } catch (e) {
      console.warn("YANTS:", e);
      close();
      toast(t("failed"));
    }
  };

  button("cancel", hint, close);
  button("full", top, () => { const m = bounds(); showPreview({ x: 0, y: 0, w: m.w, h: m.h }); });
  button("visible", top, () => showPreview(screen()));
  button("cancel", bar, close);
  button("copy", bar, () => finish("copy"));
  button("download", bar, () => finish("download"));

  addEventListener("keydown", key, true);
  addEventListener("scroll", draw, true);
  addEventListener("resize", draw);
  document.documentElement.append(host);
  // die Ameisen marschieren, aber gemütlich
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    lines.lastChild.animate([{ strokeDashoffset: "0" }, { strokeDashoffset: "-14" }], { duration: 2800, iterations: Infinity });
  }
  draw();
})();
