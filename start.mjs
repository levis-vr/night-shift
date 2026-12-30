// Local demo. Only createApi serves HTTP. The workspace is never a static web root.
import {createHash, randomBytes} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {mkdir, mkdtemp, readFile, rename, stat, writeFile} from 'node:fs/promises';
import {basename, join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';
import {createApi} from './server/api.mjs';
import {demoVideo} from './scripts/demo-video.mjs';
import {verifiedScriptSources} from './scripts/online-csp.mjs';
import {solveCandles} from './scripts/candles-review.mjs';
import {renderPrint} from './scripts/organizer.mjs';
import {FIELD_PROOF_REVISION} from './scripts/field-kit.mjs';
import {PUZZLE_VERSION} from './scripts/redesign-paper-copy.mjs';

const root = fileURLToPath(new URL('.', import.meta.url));
const home = join(root, '.work', 'demo');
const current = join(home, 'current.txt');
const hash = data => createHash('sha256').update(data).digest('hex');
const read = file => readFile(file, 'utf8');
const json = async file => JSON.parse(await read(file));
const save = (file, data) => writeFile(file, data, {mode:0o600, flag:'wx'});
function requireDemo(ok, message = 'Проверка локальной партии не прошла. Для новой партии выполните npm start -- --new.') {
  if (!ok) throw Error(message);
}

async function build(runtime) {
  console.log('Готовлю учебную партию и печатный комплект…');
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^QUEST_/i.test(name)));
  try {
    execFileSync(process.execPath, ['scripts/build-online.mjs', runtime, '--paper-callsign', '--anonymous-review'], {
      cwd:root, env, stdio:['ignore','pipe','pipe']
    });
  } catch {
    throw Error('Сборка не завершена. Проверьте Node.js, npm ci и текстовые поля personalization.local.json.');
  }
}

// Check every artifact against the local manifest before loading the generated adapter.
async function load(runtime) {
  const manifest = await json(join(runtime, 'manifest.json'));
  const {buildId:id,files} = manifest;
  requireDemo(/^ONLINE-DEMO-\d{8}-[A-F0-9]{6}$/.test(id) && manifest.synthetic === true &&
    manifest.entryCapability === 'paper-callsign-v1' && manifest.authMode === 'password-only' &&
    manifest.privateContentApiVersion === 1 && manifest.privatePhotos?.length === 0 && manifest.scriptHashes);
  const prefix = 'games/' + id + '/';
  const tiers = {courtyard:0, study:0, portrait:1, archive:1, 'capture-preview':2, notebook:3, paths:8};
  const watchArt = new Map();
  for (const [file, digest] of Object.entries(files)) {
    const art = /^art\/(thumb|compact|4k)\/(courtyard|study|plate-0([1-9])|archive|notebook|paths|portrait|capture-preview)\.webp$/.exec(file);
    requireDemo((art || file.startsWith(prefix)) && file.split('/').every(part => /^[\w-][\w.-]*$/.test(part)));
    const bytes = await readFile(join(runtime, file));
    requireDemo(hash(bytes) === digest);
    if (art) {
      const [,tier,name,plate] = art;
      watchArt.set('/api/v1/art/' + tier + '/' + name + '.' + digest.slice(0,16) + '.webp', {
        chapter:plate ? Number(plate) : tiers[name], load:() => bytes
      });
    }
  }
  requireDemo(watchArt.size === 48);
  for (const name of ['player.html','ui/shell.html','adapter.mjs','validator.mjs','validation-data.json']) {
    requireDemo(Object.hasOwn(files, prefix + name));
  }
  const game = join(runtime, prefix);
  const {version} = await import(pathToFileURL(join(game, 'adapter.mjs')).href);
  const {epilogueB64} = await json(join(game, 'validation-data.json'));
  const shell = await read(join(game, 'ui/shell.html'));
  requireDemo(version.buildId === id && version.entryCapability === manifest.entryCapability &&
    typeof epilogueB64 === 'string' && epilogueB64.length && !version.html.includes(epilogueB64) && !shell.includes(epilogueB64));
  const pages = {shell, watchArt, scriptSources:{shell:verifiedScriptSources(manifest, prefix + 'ui/shell.html', shell)}};
  const versions = new Map([[id, {...version,
    scriptSources:verifiedScriptSources(manifest, prefix + 'player.html', version.html),
    privateContent:{epilogueB64,photos:new Map()}
  }]]);
  return {pages,versions,defaultBuild:id};
}

async function makePaper(id, origin) {
  const data = await json(join(root, 'private', id, 'game-data.json'));
  requireDemo(data.buildId === id && data.anonymousReview && data.personal.buildMode === 'demo' &&
    !data.media.photos.length && !data.media.voice && !data.keepsake);
  // A local, printable HTML document keeps the kit usable without browser automation or PDF utilities.
  const html = renderPrint(data, {mode:'online', purpose:'review', authMode:'password-only',
    printRevision:FIELD_PROOF_REVISION, siteUrl:origin+'/'});
  requireDemo(['invitation','map','journal'].every(page => html.includes('data-field-kit="'+page+'"')));
  return html;
}

function paperCode(html) {
  // Use only the puzzle. A profile prepared with the earlier print layout still works.
  const puzzle = html.match(/<section class="(?:inventory|paper-puzzle)">([\s\S]*?)<\/section>/)?.[1];
  requireDemo(puzzle, 'Локальная ведомость не найдена.');
  try {
    return solveCandles(puzzle.replace(/<[^>]*>/g,' '));
  } catch {
    throw Error('Проверьте условия и порядок колонок в локальной ведомости.');
  }
}

async function main() {
  process.umask(0o077);
  const {values:args} = parseArgs({options:{
    new:{type:'boolean'}, check:{type:'boolean'}, resume:{type:'string'}, port:{type:'string',default:'8895'}
  }});
  requireDemo(Number(process.versions.node.split('.')[0]) >= 24, 'Нужен Node.js 24 или новее.');
  requireDemo(!args.new || !args.resume, 'Выберите --new или --resume.');
  const port = Number(args.port), host = '127.0.0.1';
  requireDemo(Number.isInteger(port) && port >= 1024 && port <= 65535, 'Укажите порт от 1024 до 65535.');
  const origin = 'http://' + host + ':' + port;
  await mkdir(home, {recursive:true, mode:0o700});
  const last = await read(current).catch(err => { if(err.code !== 'ENOENT')throw err; return ''; });
  const selected = args.new ? '' : args.resume ?? last.trim();
  if (selected || args.resume !== undefined) requireDemo(/^game-[A-Za-z0-9]{6}$/.test(selected), 'Неизвестный номер партии.');
  const dir = selected ? join(home,selected) : await mkdtemp(join(home,'game-'));
  const video = await demoVideo(root,dir,!selected);
  const runtime = join(dir,'runtime'), database = join(dir,'save.sqlite');
  const keyFile = join(dir,'entry.key'), access = join(dir,'password.txt'), paper = join(dir,'paper.html');
  if (!selected) await build(runtime);
  else {
    for (const file of [database,keyFile,access,paper]) requireDemo((await stat(file)).isFile());
    requireDemo(hash(await readFile(join(runtime,'manifest.json'))) === (await read(join(dir,'runtime.sha256'))).trim());
  }
  const options = await load(runtime);
  if (video) options.pages.demoVideo = video;
  if (!selected) {
    await save(keyFile, randomBytes(32));
    await save(paper, await makePaper(options.defaultBuild,origin));
    await save(join(dir,'runtime.sha256'),hash(await readFile(join(runtime,'manifest.json'))));
  }
  const html = await read(paper);
  const printSnapshotSha256 = hash(html);
  const code = paperCode(html);
  const api = await createApi({...options,database,origin,secureCookies:false,playerAuthMode:'password-only',
    playerRouteMode:'canonical',playMenu:true,redesignEntryKey:await readFile(keyFile),testCandlePrintSha256:printSnapshotSha256});
  try {
    if (!selected) {
      const card = await api.provisionPassword('LOCAL-'+options.defaultBuild.slice(-6),{puzzleVersion:PUZZLE_VERSION,printSnapshotSha256,code});
      await save(access,card.password+'\n');
      await save(join(dir,'paper.sha256'),printSnapshotSha256);
    }
    requireDemo((await read(join(dir,'paper.sha256'))).trim() === printSnapshotSha256);
    if (!args.check) {
      api.server.listen(port,host);
      await once(api.server,'listening');
    }
    if (selected !== last.trim() || !selected) {
      const next = join(home,basename(dir)+'.next');
      await save(next,basename(dir)+'\n');
      await rename(next,current);
    }
    console.log('Партия:',basename(dir));
    console.log('Бумага:',pathToFileURL(paper).href);
    console.log('Пароль в файле:',access);
    if (video) console.log('Видео добавлено к письму в финале.');
    if (args.check) {
      console.log('Комплект и сервер проверены без открытия порта.');
      await api.close();
      return;
    }
    console.log('Игра:',origin+'/');
    console.log('Для остановки нажмите Ctrl+C. Повторный запуск откроет ту же партию.');
    let closing = false;
    const stop = async () => {
      if (closing) return;
      closing = true;
      await api.close();
    };
    process.once('SIGINT',stop);
    process.once('SIGTERM',stop);
  } catch (error) {
    await api.close();
    throw error;
  }
}
main().catch(error => {
  if (error.code === 'EADDRINUSE') console.error('Порт занят. Например, выполните npm start -- --port 8896.');
  else if (error.code === 'ENOENT') console.error('Не найден файл партии. Проверьте --resume или создайте новую партию через npm start -- --new.');
  else console.error(error.message);
  process.exitCode = 1;
});
