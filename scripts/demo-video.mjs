// Optional local MP4. Only the authenticated final-letter API can stream the snapshot.
import {constants} from 'node:fs';
import {chmod, copyFile, lstat, open} from 'node:fs/promises';
import {join} from 'node:path';
import {pipeline} from 'node:stream/promises';

const missing = error => {
  if (error.code !== 'ENOENT') throw error;
  return null;
};

async function inspect(file) {
  const stat = await lstat(file).catch(missing);
  if (!stat) return null;
  if (stat.isFile() && stat.size >= 16) {
    const handle = await open(file, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
    try {
      const header = Buffer.alloc(12);
      const {bytesRead} = await handle.read(header, 0, header.length, 0);
      if (bytesRead === header.length && header.toString('latin1', 4, 8) === 'ftyp') return stat;
    } finally { await handle.close(); }
  }
  throw Error('Для видео нужен обычный файл MP4. Проверьте формат или создайте партию без видео.');
}

// Accept one HTTP byte range, including open ends and suffix requests from native players.
function interval(range, size) {
  if (range === undefined) return [0, size - 1];
  const parts = /^bytes=(\d*)-(\d*)$/i.exec(range);
  if (!parts || !(parts[1] || parts[2])) return null;
  const from = Number(parts[1]), to = Number(parts[2]);
  if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to)) return null;
  if (!parts[1]) return to ? [Math.max(0, size - to), size - 1] : null;
  if (from >= size || (parts[2] && to < from)) return null;
  return [from, parts[2] ? Math.min(size - 1, to) : size - 1];
}

export async function demoVideo(root, folder, create) {
  const file = join(folder, 'video.mp4');
  if (create) {
    const assets = join(root, 'personal-assets');
    const directory = await lstat(assets).catch(missing);
    if (!directory) return null;
    if (!directory.isDirectory()) throw Error('Для видео нужна обычная папка personal-assets.');
    const source = join(assets, 'video.mp4');
    if (!await inspect(source)) return null;
    await copyFile(source, file, constants.COPYFILE_EXCL | constants.COPYFILE_FICLONE);
    await chmod(file, 0o600);
  }
  const snapshot = await inspect(file);
  if (!snapshot) return null;
  const {size} = snapshot;
  return async function stream(req, res, authorize) {
    const headers = {
      'Accept-Ranges':'bytes', 'Content-Type':'video/mp4',
      'Cache-Control':'private, no-store, no-transform', 'Referrer-Policy':'no-referrer',
      'X-Content-Type-Options':'nosniff', 'Cross-Origin-Resource-Policy':'same-origin'
    };
    const range = req.headers.range;
    const bounds = interval(range, size);
    if (!bounds) {
      res.writeHead(416, {...headers,'Content-Range':'bytes */'+size});
      return res.end();
    }
    const [start, end] = bounds;
    headers['Content-Length'] = end - start + 1;
    if (range) headers['Content-Range'] = 'bytes '+start+'-'+end+'/'+size;
    const handle = await open(file, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
    try {
      const stat = await handle.stat();
      if (!stat.isFile() || ['size','ino','dev','mtimeMs'].some(key => snapshot[key] !== stat[key])) {
        throw Error('Изменилась копия видео.');
      }
      authorize();
      res.writeHead(range ? 206 : 200, headers);
      if (req.method === 'HEAD') return res.end();
      let checked = Date.now();
      await pipeline(handle.createReadStream({start,end,autoClose:false}), async function* (input) {
        for await (const chunk of input) {
          if (Date.now() - checked >= 500) {
            authorize();
            checked = Date.now();
          }
          yield chunk;
        }
      }, res);
    } finally { await handle.close(); }
  };
}
