// Takes in a picture, uploaded or from a link, and makes sure it really is one.
const MAX = 12 * 1024 * 1024;
export const imageType = (b) =>
  b.length < 16
    ? null
    : b.readUInt32BE(0) === 0x89504e47
      ? 'image/png'
      : b.readUInt32BE(0) >>> 8 === 0xffd8ff
        ? 'image/jpeg'
        : b.toString('latin1', 0, 4) === 'GIF8'
          ? 'image/gif'
          : b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP'
            ? 'image/webp'
            : /^ftypavi[fs]$/.test(b.toString('latin1', 4, 12))
              ? 'image/avif'
              : null;
export const collect = async (stream) => {
  const parts = [];
  let n = 0;
  for await (const c of stream) {
    n += c.length;
    if (n > MAX) throw new Error('That picture is over 12 MB. Try a smaller one.');
    parts.push(c);
  }
  return Buffer.concat(parts);
};
export async function fetchPicture(link) {
  let u;
  try {
    u = new URL(link);
  } catch {
    throw new Error('That is not a web link.');
  }
  if (!/^https?:$/.test(u.protocol)) throw new Error('The link has to start with http:// or https://');
  let r;
  try {
    r = await fetch(u, {
      signal: AbortSignal.timeout(20000),
      headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'image/webp,image/png,image/jpeg,image/*;q=0.8' },
    });
  } catch {
    throw new Error('Could not reach that link. Is this PC online?');
  }
  if (!r.ok) throw new Error(`That site answered with error ${r.status}. Save the picture and upload it instead.`);
  const b = await collect(r.body || []);
  if (!imageType(b))
    throw new Error('That link opens a page, not a picture. Right-click the picture, choose "Copy image address", and paste that.');
  return b;
}
