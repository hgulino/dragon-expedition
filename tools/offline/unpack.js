// The first thing that runs in public/offline.html. Every file of the game stands further up in that page as text, and this hands them out: to
// web/host.js, which plays the server, and through it to the pages of the game (see public/js/core.js).
(() => {
  const { files, code } = JSON.parse(document.getElementById('about').textContent), // address -> [type, deflated or not], and which ones are code
    text = (path) => document.getElementById('f:' + path).textContent,
    real = (path) => decodeURIComponent(new URL(path, 'http://x').pathname), // without ".." and "?v=2"
    urls = {};
  function bytes(path) {
    if (Uint8Array.fromBase64) return Uint8Array.fromBase64(text(path));
    const s = atob(text(path)),
      b = new Uint8Array(s.length);
    for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i);
    return b;
  }
  const asset = (path) => {
    path = real(path);
    return files[path] ? (urls[path] ||= `data:${files[path][0]};base64,${text(path)}`) : 'data:,';
  };
  const map = JSON.stringify({ imports: Object.fromEntries(code.map((path) => ['oe' + path, asset(path)])) });
  globalThis.packed = {
    asset,
    // Answers like fetch does.
    async load(path) {
      path = real(path);
      if (!files[path]) return new Response(null, { status: 404 });
      const b = new Blob([bytes(path)]);
      return new Response(files[path][1] ? b.stream().pipeThrough(new DecompressionStream('deflate-raw')) : b);
    },
    // Shows a page of the game in a frame, with its code, pictures and lettering filled in. Without a page the frame is emptied.
    open(frame, path) {
      frame.srcdoc = path
        ? new TextDecoder()
            .decode(bytes(real(path)))
            .replace(/(url\(|src=")(art\/[^)"]+)/g, (m, before, f) => before + asset('/public/' + f))
            .replace('<head>', () => `<head><script type="importmap">${map}</script>`)
        : '';
    },
  };
  const run = (type, textContent) => document.head.append(Object.assign(document.createElement('script'), { type, textContent }));
  run('importmap', map);
  run('module', "import 'oe/web/host.js';");
})();
