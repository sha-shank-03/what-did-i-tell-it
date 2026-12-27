// Reads chosen files out of a ZIP without loading the whole thing, because a chat
// export can hold gigabytes of pictures we never look at. Works on any Blob or File.

export async function listZip(blob) {
  const tailLen = Math.min(blob.size, 65557 + 20);
  const tail = await view(blob, blob.size - tailLen, blob.size);
  let e = -1;
  for (let i = tail.byteLength - 22; i >= 0; i--) if (tail.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('not-a-zip');
  let count = tail.getUint16(e + 10, true), size = tail.getUint32(e + 12, true), at = tail.getUint32(e + 16, true);
  if (at === 0xffffffff || size === 0xffffffff || count === 0xffff) {         // very large ZIP
    if (e < 20 || tail.getUint32(e - 20, true) !== 0x07064b50) throw new Error('damaged-zip');
    const z = await view(blob, big(tail, e - 12), big(tail, e - 12) + 56);
    if (z.getUint32(0, true) !== 0x06064b50) throw new Error('damaged-zip');
    count = big(z, 32); size = big(z, 40); at = big(z, 48);
  }
  if (at + size > blob.size) throw new Error('damaged-zip');
  const d = await view(blob, at, at + size), dec = new TextDecoder(), files = [];
  for (let p = 0, i = 0; i < count; i++) {
    if (p + 46 > d.byteLength || d.getUint32(p, true) !== 0x02014b50) throw new Error('damaged-zip');
    const flags = d.getUint16(p + 8, true), method = d.getUint16(p + 10, true);
    let packed = d.getUint32(p + 20, true), full = d.getUint32(p + 24, true), offset = d.getUint32(p + 42, true);
    const nl = d.getUint16(p + 28, true), xl = d.getUint16(p + 30, true), cl = d.getUint16(p + 32, true);
    const name = dec.decode(new Uint8Array(d.buffer, d.byteOffset + p + 46, nl));
    for (let x = p + 46 + nl; x + 4 <= p + 46 + nl + xl;) {
      const id = d.getUint16(x, true), len = d.getUint16(x + 2, true);
      if (id === 1) {
        let y = x + 4;
        if (full === 0xffffffff) { full = big(d, y); y += 8; }
        if (packed === 0xffffffff) { packed = big(d, y); y += 8; }
        if (offset === 0xffffffff) offset = big(d, y);
      }
      x += 4 + len;
    }
    files.push({ name, method, packed, full, offset, locked: !!(flags & 1) });
    p += 46 + nl + xl + cl;
  }
  return files;
}

export async function readZipText(blob, f) {
  if (f.locked) throw new Error('locked-zip');
  const h = await view(blob, f.offset, f.offset + 30);
  if (h.getUint32(0, true) !== 0x04034b50) throw new Error('damaged-zip');
  const a = f.offset + 30 + h.getUint16(26, true) + h.getUint16(28, true);
  let body = blob.slice(a, a + f.packed);
  if (f.method === 8) body = await new Response(body.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
  else if (f.method !== 0) throw new Error('unsupported-zip');
  if (body.size !== f.full) throw new Error('damaged-zip');
  return body.text();
}

async function view(blob, a, b) { return new DataView(await blob.slice(a, b).arrayBuffer()); }
function big(v, at) { return v.getUint32(at, true) + v.getUint32(at + 4, true) * 4294967296; }
