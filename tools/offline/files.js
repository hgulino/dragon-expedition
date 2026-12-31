// The first script of the saved page. All pictures, sounds and code are further down in the page as text; this hands them out.
(() => {
  const about = JSON.parse(document.getElementById('about').textContent),
    text = (path) => document.getElementById('f:' + path)?.textContent.trim(),
    urls = {};
  const address = (path) => {
    path = path.split('?')[0];
    const t = !urls[path] && text(path);
    if (t) urls[path] = `data:${about.files[path]};base64,${t}`;
    return urls[path] || path;
  };
  async function bytes(path) {
    const t = text(path);
    if (!t) throw Error('Not in the saved copy: ' + path);
    try {
      return await (await fetch('data:application/octet-stream;base64,' + t)).arrayBuffer();
    } catch {
      return Uint8Array.from(atob(t), (c) => c.charCodeAt(0)).buffer;
    }
  }
  const plain = (path) => new TextDecoder().decode(Uint8Array.from(atob(text(path)), (c) => c.charCodeAt(0)));
  const map = JSON.stringify({ imports: Object.fromEntries(about.modules.map((p) => ['oe' + p, address(p)])) });
  const mapTag = (doc) => Object.assign(doc.createElement('script'), { type: 'importmap', textContent: map });
  globalThis.process ||= { env: {} };
  globalThis.savedCopy = {
    about,
    asset: address,
    list: (dir) =>
      Object.keys(about.files)
        .filter((p) => p.startsWith(dir) && !p.slice(dir.length).includes('/'))
        .map((p) => p.slice(dir.length)),
    // Answers like fetch does.
    async load(path) {
      path = decodeURIComponent(path.split('?')[0]);
      const facts = savedCopy.info?.(path);
      if (facts) return { ok: true, json: async () => JSON.parse(JSON.stringify(facts)) };
      const b = await bytes(path);
      return { ok: true, arrayBuffer: async () => b, json: async () => JSON.parse(new TextDecoder().decode(b)) };
    },
    // A page of the game, with its own pictures and code filled in.
    openPage(frame, path) {
      if (!path) {
        frame.srcdoc = '';
        return;
      }
      const html = plain(path.split('?')[0]).replace(/(url\(|src=")(\/art\/[^)"]+)/g, (m, a, p) => a + address(p));
      frame.srcdoc = html.replace(
        /<head>/,
        () => `<head><script>globalThis.savedCopy = parent.savedCopy;</script><script type="importmap">${map}</script>`,
      );
    },
    start() {
      document.head.append(mapTag(document));
      const s = document.createElement('script');
      s.type = 'module';
      s.textContent = "import 'oe/host.js';";
      document.head.append(s);
    },
  };
})();
