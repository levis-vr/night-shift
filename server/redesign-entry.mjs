import {createHash, createHmac, timingSafeEqual} from 'node:crypto';
import {closeSync, constants, fstatSync, openSync, readSync} from 'node:fs';

export const entryCapability = 'paper-callsign-v1';
export const entrySchemaVersion = 5;
const windowMs = 10 * 60 * 1000;
const fiveDigits = /^[0-9]{5}$/u;
const versionName = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/u;
const sha256 = /^[a-f0-9]{64}$/u;

export function validateEntryKey(key) {
  if (key === undefined || key === null) return null;
  if (!Buffer.isBuffer(key) || key.length !== 32) throw Error('Redesign entry key must be 32 bytes');
  return Buffer.from(key);
}

export function loadEntryKey(file) {
  if (!file) return null;
  const fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const info = fstatSync(fd);
    if (!info.isFile() || (info.mode & 0o077) !== 0 || info.uid !== process.geteuid() || info.size < 43 || info.size > 44) {
      throw Error('Redesign key file must be private, owned by the service user and bounded');
    }
    const data = Buffer.alloc(45);
    const count = readSync(fd, data, 0, data.length, 0);
    const encoded = data.subarray(0,count).toString('ascii').replace(/\n$/u, '');
    if (!/^[A-Za-z0-9_-]{43}$/u.test(encoded)) throw Error('Invalid redesign key encoding');
    const key = validateEntryKey(Buffer.from(encoded, 'base64url'));
    if (key.toString('base64url') !== encoded) throw Error('Invalid redesign key encoding');
    return key;
  } finally {
    closeSync(fd);
  }
}

export function hasRedesignAdapter(version) {
  return version?.entryCapability === entryCapability
    && typeof version.startRedesignEntry === 'function'
    && typeof version.readRedesignCallsign === 'function';
}

export function entryKeyFingerprint(key) {
  return createHmac('sha256', key).update('night-shift:paper-entry-key:v1').digest('hex');
}

export const entryDDL = `
  CREATE TABLE redesign_entries (
    invite TEXT PRIMARY KEY REFERENCES invites(id),
    build TEXT NOT NULL,
    puzzle_version TEXT NOT NULL,
    print_snapshot_sha256 TEXT NOT NULL,
    code_mac TEXT NOT NULL,
    code_verified_at INTEGER,
    callsign TEXT,
    started_at INTEGER,
    CHECK ((callsign IS NULL AND started_at IS NULL)
       OR (callsign IS NOT NULL AND started_at IS NOT NULL AND code_verified_at IS NOT NULL))
  );
  CREATE TABLE redesign_code_attempts (
    subject TEXT PRIMARY KEY,
    window_started_at INTEGER NOT NULL,
    attempts INTEGER NOT NULL CHECK (attempts >= 1)
  );
  CREATE INDEX redesign_attempt_window ON redesign_code_attempts(window_started_at);
  PRAGMA user_version = 5;`;

export function isPaperCode(code) {
  return typeof code === 'string' && code.length === 5 && fiveDigits.test(code);
}

export function normalizeCallsign(raw) {
  if (typeof raw !== 'string') return null;
  const name = raw.normalize('NFC').replace(/^ +| +$/gu, '');
  const size = [...name].length;
  if (size < 2 || size > 24 || /\p{Default_Ignorable_Code_Point}/u.test(name)) return null;
  return /^[\p{L}\p{Nd}][\p{L}\p{M}\p{Nd} _-]*[\p{L}\p{Nd}]$/u.test(name) ? name : null;
}

function codeMac(key, invite, build, puzzleVersion, printHash, code) {
  const scope = JSON.stringify(['night-shift:paper-entry:v1', invite, build, puzzleVersion, printHash, code]);
  return createHmac('sha256', key).update(scope).digest('hex');
}

export function preparePaperBinding(key, invite, build, paper) {
  if (!key || !paper || Object.keys(paper).sort().join(',') !== 'code,printSnapshotSha256,puzzleVersion'
      || typeof paper.puzzleVersion !== 'string' || !versionName.test(paper.puzzleVersion)
      || typeof paper.printSnapshotSha256 !== 'string' || !sha256.test(paper.printSnapshotSha256)
      || !isPaperCode(paper.code)) {
    throw Error('A valid private paper binding is required for this build');
  }
  const {puzzleVersion, printSnapshotSha256} = paper;
  return {puzzleVersion, printSnapshotSha256, mac:codeMac(key, invite, build, puzzleVersion, printSnapshotSha256, paper.code)};
}

export function matchesPaperCode(key, entry, code) {
  if (!sha256.test(entry.code_mac)) throw Error('Invalid paper verification record');
  const check = codeMac(key, entry.invite, entry.build, entry.puzzle_version, entry.print_snapshot_sha256, code);
  return timingSafeEqual(Buffer.from(check,'hex'), Buffer.from(entry.code_mac,'hex'));
}

export function entryStatus(entry) {
  if (!entry) return {stage:'legacy',callsign:null};
  if (entry.callsign !== null) return {stage:'ready',callsign:entry.callsign};
  return {stage:entry.code_verified_at === null ? 'code' : 'callsign',callsign:null};
}

// Call inside the transaction that checks the code. A rejected guess still uses an attempt.
export function countCodeAttempt(db, invite, ip, now) {
  db.prepare('DELETE FROM redesign_code_attempts WHERE window_started_at<=?').run(now-windowMs);
  const read=db.prepare('SELECT window_started_at,attempts FROM redesign_code_attempts WHERE subject=?');
  const subjects=[['invite',invite,5], ['ip',ip,25]].map(([kind,value,limit])=>{
    const subject=createHash('sha256').update(JSON.stringify([kind,value])).digest('hex');
    return {subject,limit,current:read.get(subject)};
  });
  const windows=subjects.filter(x=>x.current?.attempts>=x.limit);
  if (windows.length) {
    const retryAfter=Math.max(...windows.map(x=>Math.ceil((x.current.window_started_at+windowMs-now)/1000)));
    throw Object.assign(new Error('try_later'),{status:429,code:'try_later',retryAfter});
  }
  const write=db.prepare(`INSERT INTO redesign_code_attempts VALUES (?, ?, 1)
    ON CONFLICT(subject) DO UPDATE SET attempts=attempts+1`);
  for (const {subject} of subjects) write.run(subject,now);
}

export function startRedesignGame(version, game, callsign) {
  const prior = version.validate(JSON.parse(game.state));
  if (game.revision !== 0 || game.saved_at !== null || prior.started !== false
      || !Array.isArray(prior.completed) || prior.completed.length || version.readRedesignCallsign(prior) !== null) {
    throw Error('Redesign entry requires untouched initial state');
  }
  const result = version.validate(version.startRedesignEntry(structuredClone(prior), {callsign}));
  if (result.started !== true || !Array.isArray(result.completed) || result.completed.length
      || version.readRedesignCallsign(result) !== callsign) {
    throw Error('Adapter returned an invalid entry transition');
  }
  version.validateTransition(prior,result);
  const serialized = JSON.stringify(result);
  if (Buffer.byteLength(serialized) > 512 * 1024) throw Error('Adapter state exceeds save limit');
  return serialized;
}
