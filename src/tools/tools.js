import { hashText } from '../crypto/verify.js';
import { BACKUP_PATH } from '../content/chapters.js';
import { backupEvidence, portalEvidence } from './evidence.js';
import { parseFormula, evaluateFormula, OLD_RULE } from '../math/logic.js';
import {WALL_MAP} from '../content/map.js';

export function caesar(text, key) {
  if (!Number.isInteger(Number(key)) || Number(key) < 0 || Number(key) > 25) throw new Error('Ключ должен быть целым числом от 0 до 25');
  return text.toUpperCase().replace(/[A-Z]/g, ch => String.fromCharCode(65 + ((ch.charCodeAt(0) - 65 - Number(key) + 26) % 26)));
}
export function compareText(a, b) {
  const left = a.split('\n'), right = b.split('\n');
  return { hashA: hashText(a), hashB: hashText(b), rows: Array.from({ length: Math.max(left.length, right.length) }, (_, i) => ({ line: i + 1, a: left[i] ?? '', b: right[i] ?? '', different: left[i] !== right[i] })) };
}
// PNG framing and iTXt parsing, not cryptography. CRC is checked for every chunk.
export function crc32(bytes) {
  let value = 0xffffffff;
  for (const byte of bytes) {
    value ^= byte;
    for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0);
  }
  return (value ^ 0xffffffff) >>> 0;
}
export function readPNG(bytes) {
  const sig = [137,80,78,71,13,10,26,10];
  if (!(bytes instanceof Uint8Array) || bytes.length > 12 * 1024 * 1024 || sig.some((n, i) => bytes[i] !== n)) throw new Error('Нужен PNG размером до 12 МБ');
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), decoder = new TextDecoder('utf-8', { fatal: true });
  const chunks = [], fields = [];
  let at = 8, width = 0, height = 0, ended = false;
  while (at + 12 <= bytes.length) {
    const length = dv.getUint32(at), end = at + length + 12;
    if (end > bytes.length) throw new Error('PNG обрезан');
    const type = String.fromCharCode(...bytes.slice(at + 4, at + 8));
    if (crc32(bytes.slice(at + 4, at + 8 + length)) !== dv.getUint32(at + 8 + length)) throw new Error('Контрольная сумма PNG повреждена');
    const data = bytes.slice(at + 8, at + 8 + length);
    chunks.push(type);
    if (type === 'IHDR') { if (length !== 13) throw new Error('Неверный IHDR'); width = dv.getUint32(at + 8); height = dv.getUint32(at + 12); }
    if (type === 'iTXt') {
      const keyEnd = data.indexOf(0);
      if (keyEnd < 1 || keyEnd + 3 >= length) throw new Error('Некорректный iTXt');
      const compressed = data[keyEnd + 1], method = data[keyEnd + 2];
      const langEnd = data.indexOf(0, keyEnd + 3), translatedEnd = data.indexOf(0, langEnd + 1);
      if (langEnd < 0 || translatedEnd < 0 || compressed > 1 || method !== 0) throw new Error('Некорректные поля iTXt');
      fields.push({ key: decoder.decode(data.slice(0, keyEnd)), text: compressed ? '[Сжатый iTXt: этот просмотрщик читает несжатые поля]' : decoder.decode(data.slice(translatedEnd + 1)), compressed: Boolean(compressed) });
    }
    at = end;
    if (type === 'IEND') { ended = true; break; }
  }
  if (!width || !height || !ended || !chunks.includes('IDAT')) throw new Error('Неполный PNG');
  return { width, height, bytes: bytes.length, chunks, fields };
}
export function mapCode(record) {
  const match = /^RECORD: M([1-3]) \/ R([1-3]) \/ S([1-3])$/.exec(record);
  if (!match) return null;
  return WALL_MAP.map((wall, i) => wall.values[Number(match[i + 1]) - 1]).join('');
}
export function virtualRequest(path, incident, data) {
  if (typeof path !== 'string' || path.length > 160 || !/^\/[a-zA-Z0-9/_\-.]*$/.test(path) || path.includes('..') || path.includes('//')) return { status: 400, body: 'Допустим только путь внутри игровой файловой системы.' };
  if (path === '/' || path === '/index.html') return { status: 200, body: portalEvidence(data) };
  if (path === BACKUP_PATH) return incident.backupClosed ? { status: 403, body: 'Публичная резервная копия закрыта.' } : { status: 200, body: data.documents.backup.payload };
  return { status: 404, body: 'В игровом портале такой записи нет.' };
}
export function legacyLogin(token, incident, data,conditions={P:false,S:false}) {
  const backup=backupEvidence(data);
  const values={P:conditions.P===true,S:conditions.S===true,R:token===backup.legacyToken&&!incident.reserveRevoked};
  const formula=incident.accessFormula||OLD_RULE;
  const accepted=evaluateFormula(parseFormula(formula),values),sessions=accepted&&values.R?['S-17','S-18']:[];
  const role=accepted?(incident.ruleClosed?'ARCHIVE-READ':'SUPPLY-WRITE'):null;
  return {accepted,sessions,values,formula,role,signingAllowed:role==='SUPPLY-WRITE',reason:accepted?(role==='SUPPLY-WRITE'?'Дефект воспроизведён: резервный путь обошёл основной пропуск и дал SUPPLY-WRITE.':'Принят законный маршрут, только ARCHIVE-READ.'):(incident.reserveRevoked?backup.credentialId+' отозван. Все производные сеансы завершены.':'Условия действующего правила не выполнены.')};
}
export function parseCommand(input) {
  if (typeof input !== 'string' || input.length > 2000 || /[;|&`$<>]/.test(input)) return { command: 'invalid', args: [] };
  const [command = '', ...args] = input.trim().split(/\s+/);
  return { command: ['help','list','inspect','compare','verify','decrypt','audit','revoke','restore'].includes(command) ? command : 'invalid', args };
}
