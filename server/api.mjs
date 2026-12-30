import http from 'node:http';
import {DatabaseSync, backup} from 'node:sqlite';
import {randomBytes, randomUUID, createHash} from 'node:crypto';
import {isIP} from 'node:net';
import {hashSecret,verifySecret,safeEqual,parseHash} from './security.mjs';
import {canonicalSecret,canonicalId} from './word-credentials.mjs';
import {generatePassword,parsePassword} from './password-credentials.mjs';
import {createPlayMenu,migratePlayMenu,playMenuSchemaVersion} from './play-menu.mjs';
import {countCodeAttempt, entryDDL, entryKeyFingerprint, entrySchemaVersion, entryStatus, hasRedesignAdapter,
  isPaperCode, matchesPaperCode, normalizeCallsign, preparePaperBinding, startRedesignGame, validateEntryKey} from './redesign-entry.mjs';
export {hashSecret} from './security.mjs';
import {mkdirSync, chmodSync,existsSync,openSync,closeSync} from 'node:fs';
import path from 'node:path';

const digest = value => createHash('sha256').update(value).digest('hex');
const token = () => randomBytes(32).toString('base64url');
const equal = safeEqual;
const fail = (status,code) => {throw Object.assign(new Error(code),{status,code});};
const exact = (obj,keys) => obj && typeof obj==='object' && !Array.isArray(obj) && Object.keys(obj).length===keys.length && keys.every(k=>Object.hasOwn(obj,k));
const text = (value,max=256) => typeof value==='string' && value.length>0 && value.length<=max;
const printDigest = value => typeof value==='string' && /^[a-f0-9]{64}$/u.test(value);
const paperLinkKey = invite => 'play-paper-link-v1:'+invite;
function readPaperLink(db,invite){
  const record=db.prepare('SELECT value FROM meta WHERE key=?').get(paperLinkKey(invite));
  if(!record)return null;
  const link=JSON.parse(record.value);
  if(!exact(link,['legacyBuildId','buildId','printSnapshotSha256','gameId','slotNumber'])
    ||!text(link.legacyBuildId,128)||!text(link.buildId,128)||!printDigest(link.printSnapshotSha256)
    ||!text(link.gameId,128)||!Number.isSafeInteger(link.slotNumber)||link.slotNumber<1){
    throw Error('Invalid approved paper-slot record');
  }
  return link;
}
const day = 24*60*60*1000;
const lifetime = 180*day;
async function body(req,maxBytes=640*1024) {
  if (!(req.headers['content-type']||'').toLowerCase().startsWith('application/json')) fail(400,'json_required');
  if (req.headers['content-encoding']) fail(400,'encoding_not_supported');
  let size=0, chunks=[];
  for await(const chunk of req.iterator({destroyOnReturn:false})){
    size+=chunk.length;
    if(size>maxBytes){req.resume();fail(413,'body_too_large');}
    chunks.push(chunk);
  }
  try{return JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{fail(400,'invalid_json');}
}
async function preserveSnapshot(db,file){
  // Reserve privately before writing; never expose a new backup under process umask.
  closeSync(openSync(file,'wx',0o600));
  await backup(db,file);
  const check=new DatabaseSync(file,{readOnly:true});
  try{if(check.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw Error('Backup integrity check failed');}finally{check.close();}
}
export async function createApi({database,origin,versions,gift=null,cinema=null,defaultBuild,secureCookies=true,testClientHtml,pages,unifiedEntry=false,playerAuthMode='legacy-compatible',playerRouteMode='versioned',dictionaries=new Map(),trustedProxyPeers=[],allowSchemaUpgrade=true,redesignEntryKey=null,playMenu=false,boundedPlayerData=false,testCandlePrintSha256,now=()=>Date.now()}) {
  if(unifiedEntry)throw Error('U1 unifiedEntry is superseded; U2 never authorizes story entry');
  if(!['password-only','legacy-compatible'].includes(playerAuthMode))throw Error('Invalid playerAuthMode');
  if(!['versioned','canonical'].includes(playerRouteMode))throw Error('Invalid playerRouteMode');
  const parsed=new URL(origin);
  if(parsed.origin!==origin || !versions.has(defaultBuild)) throw new Error('Invalid origin/default build');
  if(!secureCookies && !['127.0.0.1','localhost','[::1]'].includes(parsed.hostname)) throw new Error('Insecure cookies allowed only on loopback');
  if(secureCookies && parsed.protocol!=='https:') throw new Error('HTTPS required');
  if(testCandlePrintSha256!==undefined){
    if(secureCookies||!printDigest(testCandlePrintSha256)) throw new Error('QUEST_TEST_CANDLE_PRINT_SHA256 requires loopback testing and a lowercase SHA-256');
  }
  const entryKey=validateEntryKey(redesignEntryKey);
  if(playMenu&&(!entryKey||playerRouteMode!=='canonical'))throw Error('Play menu requires canonical delivery and the paper entry key');
  for(const [id,adapter] of versions){
    if(adapter.entryCapability!==undefined && (!hasRedesignAdapter(adapter)||!entryKey)){
      throw Error('Redesign entry key or compatible adapter is unavailable for '+id);
    }
  }
  function version(build){const v=versions.get(build);if(!v)fail(409,'build_unavailable');return v;}
  function checkPinnedReferences(db,entrySchema){
    for(const game of db.prepare('SELECT DISTINCT build FROM games').all())version(game.build);
    const bindings=entrySchema?db.prepare('SELECT invite,build,print_snapshot_sha256 FROM redesign_entries'):null;
    const references=db.prepare(`SELECT invites.id AS invite,invites.issued_build,games.build AS game_build
      FROM invites LEFT JOIN games ON games.invite=invites.id`).all();
    const entries=new Map(bindings?.all().map(row=>[row.invite,row]));
    const links=new Map();
    for(const ref of references){
      const build=ref.game_build??ref.issued_build;
      if(ref.issued_build)version(ref.issued_build);
      if(!links.has(ref.invite))links.set(ref.invite,readPaperLink(db,ref.invite));
      const link=links.get(ref.invite);
      const bound=entries.get(ref.invite);
      if(link){
        if(!playMenu||ref.issued_build!==link.legacyBuildId||hasRedesignAdapter(version(link.legacyBuildId))
          ||bound?.build!==link.buildId||!hasRedesignAdapter(version(link.buildId))
          ||bound.print_snapshot_sha256!==link.printSnapshotSha256||![link.legacyBuildId,link.buildId].includes(build)){
          throw Error('An approved paper slot has an invalid pinned adapter or print binding');
        }
      }else if(build&&(Boolean(bound)!==hasRedesignAdapter(version(build))
        ||bound&&(bound.build!==build||bound.build!==ref.issued_build))){
        throw Error('An existing paper invitation has no compatible pinned adapter');
      }
    }
  }
  mkdirSync(path.dirname(database),{recursive:true,mode:0o700});
  const existed=existsSync(database),db=new DatabaseSync(database);chmodSync(database,0o600);
  const schema=db.prepare('PRAGMA user_version').get().user_version;
  if(schema>playMenuSchemaVersion){db.close();throw Error('Database schema is newer than this API');}
  const upgradeEntry=!!entryKey&&schema<entrySchemaVersion;
  const upgradeMenu=playMenu&&schema<playMenuSchemaVersion;
  const hasEntrySchema=schema>=entrySchemaVersion||upgradeEntry;
  const hasMenuSchema=schema===playMenuSchemaVersion||upgradeMenu;
  if(schema>=entrySchemaVersion){
    try{
      const fingerprint=db.prepare("SELECT value FROM meta WHERE key='redesign-entry-key-v1'").get()?.value;
      if(!entryKey||!equal(fingerprint,entryKeyFingerprint(entryKey)))throw Error('Original redesign entry key is required for this database');
    }catch(error){db.close();throw error;}
  }
  if(schema>=4){
    try{checkPinnedReferences(db,schema>=entrySchemaVersion);}catch(error){db.close();throw error;}
  }
  let migrationBackup=null;
  if(existed&&(schema<4||upgradeEntry||upgradeMenu)&&db.prepare("SELECT name FROM sqlite_master WHERE name='invites'").get()){
    if(!allowSchemaUpgrade){db.close();throw Error('Schema upgrade requires allowSchemaUpgrade and a preserved backup');}
    migrationBackup=database+(upgradeMenu?'.pre-play-menu-':upgradeEntry?'.pre-entry-':'.pre-u2-')+now()+'-'+randomUUID()+'.sqlite';
    try{await preserveSnapshot(db,migrationBackup);}catch(e){db.close();throw e;}
  }
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY,value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS invites(id TEXT PRIMARY KEY,secret TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS games(id TEXT PRIMARY KEY,invite TEXT UNIQUE NOT NULL REFERENCES invites(id),build TEXT NOT NULL,state TEXT NOT NULL,revision INTEGER NOT NULL DEFAULT 0,saved_at TEXT);
    CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,role TEXT NOT NULL,subject TEXT NOT NULL,expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS mutations(game TEXT NOT NULL REFERENCES games(id),id TEXT NOT NULL,hash TEXT NOT NULL,response TEXT NOT NULL,etag TEXT NOT NULL,PRIMARY KEY(game,id));
    CREATE TABLE IF NOT EXISTS limits(key TEXT PRIMARY KEY,start INTEGER NOT NULL,count INTEGER NOT NULL);`);
  if(schema<4){
    db.exec('BEGIN IMMEDIATE');
    try{
      const add=(table,name,definition)=>{if(!db.prepare(`PRAGMA table_info(${table})`).all().some(c=>c.name===name))db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`);};
      add('invites','format',"TEXT NOT NULL DEFAULT 'legacy-exact-v0'");
      add('invites','version','INTEGER NOT NULL DEFAULT 0');
      add('invites','status',"TEXT NOT NULL DEFAULT 'active'");
      add('invites','dictionary','TEXT');add('invites','changed_at','INTEGER');
      add('invites','legacy_enabled','INTEGER NOT NULL DEFAULT 1');
      add('invites','issued_build','TEXT');add('invites','issuance_id','TEXT');add('invites','print_evidence','TEXT');
      add('invites','login_id','TEXT');db.exec('CREATE UNIQUE INDEX IF NOT EXISTS invite_login_id ON invites(login_id)');
      add('sessions','issued_at','INTEGER');add('sessions','absolute_expires','INTEGER');add('sessions','credential_version','INTEGER NOT NULL DEFAULT 0');
      db.prepare('UPDATE sessions SET absolute_expires=MIN(expires,?) WHERE absolute_expires IS NULL').run(now()+lifetime);
      db.exec(`CREATE TABLE IF NOT EXISTS entry_authorizations(game TEXT PRIMARY KEY REFERENCES games(id),from_revision INTEGER NOT NULL,before_state TEXT NOT NULL,after_hash TEXT NOT NULL,applied_at INTEGER NOT NULL,adapter_hash TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS password_credentials(selector TEXT PRIMARY KEY,invite TEXT NOT NULL REFERENCES invites(id),secret TEXT NOT NULL,status TEXT NOT NULL,issuance_id TEXT NOT NULL,created_at INTEGER NOT NULL);
      CREATE UNIQUE INDEX IF NOT EXISTS one_active_password ON password_credentials(invite) WHERE status='active';
      CREATE TABLE IF NOT EXISTS security_audit(id INTEGER PRIMARY KEY,action TEXT NOT NULL,subject TEXT NOT NULL,at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS auth_buckets(key TEXT PRIMARY KEY,tokens REAL NOT NULL,touched INTEGER NOT NULL);
      PRAGMA user_version=4;`);
      db.exec('COMMIT');
    }catch(e){db.exec('ROLLBACK');db.close();throw e;}
  }
  const q=(sql,...args)=>db.prepare(sql).get(...args);
  const run=(sql,...args)=>db.prepare(sql).run(...args);
  if(schema<4){
    try{checkPinnedReferences(db,false);}catch(error){db.close();throw error;}
  }
  run('INSERT OR IGNORE INTO meta VALUES (?,?)','epoch',randomUUID());
  const epoch=q('SELECT value FROM meta WHERE key=?','epoch').value;
  function transaction(fn){db.exec('BEGIN IMMEDIATE');try{const result=fn();db.exec('COMMIT');return result;}catch(error){db.exec('ROLLBACK');throw error;}}
  if(upgradeEntry){
    try{
      transaction(()=>{
        db.exec(entryDDL);
        run("INSERT INTO meta(key,value) VALUES ('redesign-entry-key-v1',?)",entryKeyFingerprint(entryKey));
      });
    }catch(error){db.close();throw error;}
  }
  if(upgradeMenu){
    try{migratePlayMenu(db);}catch(error){db.close();throw error;}
  }
  const entryByInvite=invite=>hasEntrySchema?q('SELECT * FROM redesign_entries WHERE invite=?',invite):null;
  const paperBuild=invite=>entryByInvite(invite)?.build??null;
  function boundEntry(game){
    const entry=entryByInvite(game.invite);
    if(!hasRedesignAdapter(version(game.build))){
      if(entry&&readPaperLink(db,game.invite)?.legacyBuildId!==game.build)fail(503,'entry_adapter_unavailable');
      return null;
    }
    if(entry?.build!==game.build)fail(503,'entry_adapter_unavailable');
    if(!hasMenuSchema||!game.id)return entry;
    const progress=q('SELECT code_verified_at,callsign,started_at FROM play_entry_progress WHERE game=?',game.id);
    if(!progress)fail(503,'entry_adapter_unavailable');
    return {...entry,...progress};
  }
  function selectedGame(invite){
    return hasMenuSchema
      ?q('SELECT g.* FROM play_selections s JOIN games g ON g.id=s.game WHERE s.invite=?',invite)
      :q('SELECT * FROM games WHERE invite=?',invite);
  }
  function createGame(invite,build,slot=1,requireUnstarted=false){
    const v=version(build),state=v.validate(v.initialState());
    const entry=boundEntry({invite,build});
    if(requireUnstarted&&state.started!==false)fail(409,'build_unavailable');
    const id=randomUUID();
    if(hasMenuSchema){
      run('INSERT INTO games(id,invite,build,state,slot) VALUES (?,?,?,?,?)',id,invite,build,JSON.stringify(state),slot);
      if(slot===1)run('INSERT INTO play_selections(invite,game) VALUES (?,?)',invite,id);
      if(entry)run('INSERT INTO play_entry_progress(game) VALUES (?)',id);
    }else{
      run('INSERT INTO games(id,invite,build,state) VALUES (?,?,?,?)',id,invite,build,JSON.stringify(state));
    }
    return q('SELECT * FROM games WHERE id=?',id);
  }
  const playerLifetime=boundedPlayerData?30*day:lifetime;
  const menu=playMenu?createPlayMenu(db,{
    createGame,paperBuild,project:(build,state)=>version(build).project(state),stage:game=>entryStatus(boundEntry(game)).stage,fail,slotLimit:boundedPlayerData?32:Infinity,
  }):null;
  let nextMutationCleanup=0;
  function pruneMutations(at){
    if(!boundedPlayerData||at<nextMutationCleanup)return;
    run(`DELETE FROM mutations WHERE CASE WHEN json_valid(response)
      THEN json_extract(response,'$.savedAt')<=? ELSE 0 END`,new Date(at-2*day).toISOString());
    nextMutationCleanup=at+15*60*1000;
  }
  pruneMutations(now());
  const retentionTimer=boundedPlayerData?setInterval(()=>{
    try{pruneMutations(now());}catch{console.error('Save retry history cleanup failed');}
  },15*60*1000).unref():null;
  function absoluteExpiry(record){
    if(!boundedPlayerData)return record.absolute_expires;
    const issued=record.issued_at??record.absolute_expires-lifetime;
    return Math.min(record.absolute_expires,issued+playerLifetime);
  }
  const entryProgressTable=hasMenuSchema?'play_entry_progress':'redesign_entries';
  const entryProgressColumn=hasMenuSchema?'game':'invite';
  const entryProgressId=game=>hasMenuSchema?game.id:game.invite;
  const paperNameBuild=hasRedesignAdapter(version(defaultBuild))?defaultBuild:null;
  const looksLikeCode=name=>/^\p{Nd}{5}$/u.test(name);
  // Only test the server's previously confirmed value. Never compare a proposed name to a secret.
  function reviewableState(game,entry){
    if(game.build!==paperNameBuild||!hasMenuSchema||!entry||entry.code_verified_at==null||
       entry.started_at==null||!isPaperCode(entry.callsign)||!matchesPaperCode(entryKey,entry,entry.callsign))return null;
    const v=version(game.build),state=JSON.parse(game.state);
    if(!state.started||state.callsign!==entry.callsign)return null;
    if(v.readRedesignCallsign(v.validate(structuredClone(state)))!==entry.callsign)return null;
    return state;
  }
  function publicRunIndex(index,invite){
    for(const run of index.games){
      if(!isPaperCode(run.callsign))continue;
      const game=q('SELECT * FROM games WHERE id=? AND invite=?',run.gameId,invite);
      if(game?.build===paperNameBuild&&reviewableState(game,boundEntry(game)))run.callsign=null;
    }
    return index;
  }
  function correctPaperName(req,game,entry,callsign){
    if(!req.headers['x-quest-game-id'])fail(428,'game_scope_required');
    if(selectedGame(game.invite)?.id!==game.id)fail(409,'game_changed');
    if(!req.headers['if-match'])fail(428,'precondition_required');
    if(req.headers['if-match']!==etag(game))fail(412,'stale_save');
    const state=reviewableState(game,entry);
    if(!state)fail(409,'entry_advanced');
    if(looksLikeCode(callsign))fail(400,'callsign_is_code');
    state.callsign=callsign;
    const v=version(game.build);
    try{
      if(v.readRedesignCallsign(v.validate(structuredClone(state)))!==callsign)fail(422,'invalid_state');
    }catch{fail(422,'invalid_state');}
    run('UPDATE play_entry_progress SET callsign=? WHERE game=?',callsign,game.id);
    run('UPDATE games SET state=?,revision=revision+1,saved_at=? WHERE id=?',JSON.stringify(state),new Date(now()).toISOString(),game.id);
    audit('entry-callsign-corrected',game.id);
    return {stage:'ready',callsign};
  }
  function saveEntry(game){
    const entry=boundEntry(game);
    if(entry&&entry.callsign===null)fail(409,'entry_required');
    return entry;
  }
  function envelope(game){return {gameId:game.id,buildId:game.build,stateSchemaVersion:version(game.build).schemaVersion,revision:game.revision,serverEpoch:epoch,state:JSON.parse(game.state),savedAt:game.saved_at};}
  const canonicalPlay=playerRouteMode==='canonical';
  const versionedPlay=game=>`/play/${game.build}`;
  const playerBootstrap=(game,csrfToken)=>({
    gameId:game.id,buildId:game.build,playUrl:canonicalPlay?'/play':versionedPlay(game),apiVersion:1,csrfToken,
  });
  const etag=game=>`"${epoch}:${game.id}:${game.revision}"`;
  const cookieName=secureCookies?'__Host-quest_player':'quest_dev_player';
  function cookie(res,raw,age=lifetime){res.setHeader('Set-Cookie',`${cookieName}=${raw}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${Math.floor(age/1000)}${secureCookies?'; Secure':''}`);}
  function activeSession(raw){
    const at=now();
    const record=raw&&q("SELECT * FROM sessions WHERE hash=? AND role='player' AND expires>? AND absolute_expires>?",digest(raw),at,at);
    if(!record||absoluteExpiry(record)<=at)fail(401,'unauthorized');
    const account=q('SELECT i.* FROM invites i JOIN games g ON g.invite=i.id WHERE g.id=?',record.subject);
    if(!account||account.status!=='active'||account.version!==record.credential_version)fail(401,'unauthorized');
    return record;
  }
  function requestCookie(req){
    const cookies=Object.fromEntries((req.headers.cookie||'').split(';').map(v=>v.trim().split('=')));
    return cookies[cookieName];
  }
  function session(req,res){
    const raw=requestCookie(req),record=activeSession(raw);
    const expires=Math.min(now()+lifetime,absoluteExpiry(record));
    run('UPDATE sessions SET expires=? WHERE hash=?',expires,digest(raw));cookie(res,raw,expires-now());
    return {...record,raw,csrf:digest('csrf:'+raw)};
  }
  function csrf(req,s){if(!equal(req.headers['x-csrf-token'],s.csrf))fail(403,'forbidden');}
  function scopedGame(req,s,{requireScope=true}={}){
    const scope=req.headers['x-quest-game-id'];
    if(menu&&requireScope&&!scope)fail(428,'game_scope_required');
    if(scope!==undefined&&scope!==s.subject)fail(409,'game_changed');
    return q('SELECT * FROM games WHERE id=?',s.subject);
  }
  function source(req){
    if(trustedProxyPeers.includes(req.socket.remoteAddress)){
      const ip=req.headers['x-quest-client-ip'];if(typeof ip!=='string'||!isIP(ip))fail(403,'forbidden');return ip;
    }
    return req.socket.remoteAddress;
  }
  function rate(req){
    const key='player:'+source(req),at=now();
    const old=q('SELECT * FROM auth_buckets WHERE key=?',key);
    const tokens=old?Math.min(10,old.tokens+Math.max(0,at-old.touched)/6000):10;
    if(tokens<1)throw Object.assign(new Error('try_later'),{status:429,code:'try_later',retryAfter:Math.max(1,Math.ceil((1-tokens)*6))});
    transaction(()=>{run('DELETE FROM auth_buckets WHERE touched<?',at-60*60*1000);if(!old&&q('SELECT COUNT(*) n FROM auth_buckets').n>=10000)throw Object.assign(new Error('try_later'),{status:429,code:'try_later',retryAfter:2});run('INSERT OR REPLACE INTO auth_buckets VALUES (?,?,?)',key,tokens-1,at);});
    return source(req);
  }
  const audit=(action,subject)=>run('INSERT INTO security_audit(action,subject,at) VALUES (?,?,?)',action,subject,now());
  function answer(res,status,value,headers={}){
    res.writeHead(status,{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers,...(value===undefined?{}:{'Content-Type':'application/json; charset=utf-8'})});
    res.end(value===undefined?undefined:JSON.stringify(value));
  }
  function redirect(res,location){res.writeHead(303,{Location:location,'Cache-Control':'no-store'});res.end();}
  function navigation(req){return req.headers['sec-fetch-mode']==='navigate'||(req.headers.accept||'').includes('text/html');}
  const cinemaPath='/api/v1/content/keepsake/cinema/';
  const videoPath='/api/v1/content/final-video/';
  function videoScope(s,game){
    if(!pages?.demoVideo||game.build!==defaultBuild||selectedGame(game.invite)?.id!==game.id)return null;
    const adapter=version(game.build),state=adapter.validate(JSON.parse(game.state));
    if(!state.started||state.completed.length!==8||adapter.project(state).finaleConfirmed!==true||
       !(state.drafts.delivery?.parcel==='3'||state.finalContactConfirmed===true))return null;
    return digest('local-video-v1:'+s.hash+':'+game.id);
  }
  function html(res,content,scriptSources,cinemaEnabled=false){
    const scripts=scriptSources?.join(' ')??"'unsafe-inline'";
    const frame=cinemaEnabled?origin+cinemaPath:"'none'";
    const policy=`default-src 'none'; script-src ${scripts}; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:${pages?.demoVideo&&content!==pages.shell?' '+origin+videoPath:''}; font-src data:; connect-src 'self'; worker-src 'none'; object-src 'none'; frame-src ${frame}; base-uri 'none'; frame-ancestors 'none'; form-action 'self'`;
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':policy});
    res.end(content);
  }
  const server=http.createServer(async(req,res)=>{
    try{
      // Exact host/origin checks also protect loopback development against DNS rebinding.
      if(req.headers.host!==parsed.host)fail(403,'forbidden');
      if(!['GET','HEAD'].includes(req.method)&&req.headers.origin!==origin)fail(403,'forbidden');
      const url=new URL(req.url,origin),route=url.pathname;
      if(url.search)fail(400,'query_not_supported');
      if(req.method==='GET'&&route.startsWith('/api/v1/art/')){
        const asset=pages?.watchArt?.get(route);
        if(!asset)fail(404,'not_found');
        if(asset.chapter){
          // Art reads do not refresh cookies or extend a session.
          const s=activeSession(requestCookie(req)),game=scopedGame(req,s);
          const state=JSON.parse(game.state);
          if(!state.started||!version(game.build).html||
             (asset.chapter===9?!state.finaleConfirmed:state.completed.length+1<asset.chapter))fail(403,'content_locked');
        }
        const image=await asset.load();
        res.writeHead(200,{'Content-Type':'image/webp','Content-Length':image.length,
          'X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin',
          'Cache-Control':asset.chapter?'private, no-store, no-transform':'private, max-age=604800, immutable, no-transform'});
        return res.end(image);
      }
      const playerLogin=route==='/api/v1/session';
      if(req.method==='POST'&&playerLogin){
        const ip=rate(req);
        const b=await body(req,16*1024);
        const passwordBody=exact(b,['password']);
        const legacyBody=playerAuthMode==='legacy-compatible'&&exact(b,['inviteId','accessSecret']);
        if(!passwordBody&&!legacyBody)fail(400,'invalid_fields');
        const rawSecret=passwordBody?b.password:b.accessSecret;
        if(!text(rawSecret,2048)||Buffer.byteLength(rawSecret)>8192||legacyBody&&!text(b.inviteId,128))fail(400,'invalid_fields');
        let account,credential,secret;
        if(passwordBody){
          const parsedPassword=parsePassword(rawSecret);
          credential=parsedPassword&&q('SELECT * FROM password_credentials WHERE selector=?',parsedPassword.selector);
          account=credential&&q('SELECT * FROM invites WHERE id=?',credential.invite);
          secret=parsedPassword?.password??null;
        }else{
          account=q('SELECT * FROM invites WHERE id=?',b.inviteId)||q('SELECT * FROM invites WHERE login_id=? AND format=?',canonicalId(b.inviteId),'ru-words16-v1');
          secret=canonicalSecret(rawSecret,account?.format||'legacy-exact-v0',dictionaries.get(account?.dictionary));
        }
        const encoded=passwordBody?credential?.secret:account?.secret;
        const valid=await verifySecret(secret??rawSecret,encoded,ip);
        if(!valid||secret===null||!account||account.status!=='active'||passwordBody&&credential.status!=='active'||legacyBody&&!account.legacy_enabled)fail(401,'unauthorized');
        const id=account.id;
        const stronger=parseHash(encoded)?.legacy?await hashSecret(secret,ip):null;
        const raw=token();
        const game=transaction(()=>{
          const current=q('SELECT * FROM invites WHERE id=?',id);
          if(!current||current.status!=='active'||current.version!==account.version)fail(401,'unauthorized');
          if(passwordBody){const check=q('SELECT * FROM password_credentials WHERE selector=?',credential.selector);if(!check||check.status!=='active'||check.secret!==credential.secret)fail(401,'unauthorized');}
          if(legacyBody&&!current.legacy_enabled)fail(401,'unauthorized');
          if(stronger&&!passwordBody&&current.secret===account.secret){run('UPDATE invites SET secret=? WHERE id=?',stronger,id);audit('credential-rehashed',id);}
          const g=selectedGame(id)||createGame(id,paperBuild(id)??(current.issued_build||defaultBuild),1,passwordBody);
          const at=now(),absolute=at+playerLifetime,expires=Math.min(absolute,at+playerLifetime);
          const sessionHash=digest(raw),subject=g.id;
          run('INSERT INTO sessions(hash,role,subject,expires,issued_at,absolute_expires,credential_version) VALUES (?,?,?,?,?,?,?)',sessionHash,'player',subject,expires,at,absolute,account.version);
          audit('session-issued',subject);
          return g;
        });
        cookie(res,raw,playerLifetime);
        const csrfToken=digest('csrf:'+raw);
        return answer(res,200,playerBootstrap(game,csrfToken));
      }
      if(req.method==='DELETE'&&playerLogin){
        const s=session(req,res);csrf(req,s);run('DELETE FROM sessions WHERE hash=?',digest(s.raw));cookie(res,'',0);return answer(res,204);
      }
      if(route==='/api/v1/bootstrap'&&req.method==='GET'){
        const s=session(req,res),g=q('SELECT * FROM games WHERE id=?',s.subject);
        return answer(res,200,playerBootstrap(g,s.csrf));
      }
      if(menu&&route==='/api/v1/games'&&['GET','POST'].includes(req.method)){
        const s=session(req,res);
        const detailsHeader=req.headers['x-quest-run-details'];
        const details=detailsHeader==='2'?2:detailsHeader==='1'?1:0;
        if(req.method==='GET'){
          const game=q('SELECT * FROM games WHERE id=?',s.subject);
          return answer(res,200,publicRunIndex(menu.list(game,details),game.invite));
        }
        csrf(req,s);
        const input=await body(req,1024);
        const targeting=exact(input,['action','gameId','selectionVersion'])
          &&['select','delete'].includes(input.action)&&text(input.gameId,128);
        const starting=exact(input,['action','mutationId','selectionVersion'])&&input.action==='start'
          &&typeof input.mutationId==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(input.mutationId);
        const naming=details&&exact(input,['action','gameId','selectionVersion','title'])&&input.action==='name'
          &&text(input.gameId,128)&&typeof input.title==='string';
        if((!targeting&&!starting&&!naming)||!Number.isSafeInteger(input.selectionVersion)||input.selectionVersion<0)fail(400,'invalid_fields');
        const result=transaction(()=>{
          const active=activeSession(s.raw);
          const game=q('SELECT * FROM games WHERE id=?',active.subject);
          const change=menu.change(game,active,input,details);
          if(change.index)publicRunIndex(change.index,game.invite);
          return change;
        });
        return answer(res,200,result);
      }
      if(route==='/api/v1/entry'&&req.method==='GET'){
        const s=session(req,res),game=scopedGame(req,s);
        const entry=boundEntry(game),status=entryStatus(entry);
        if(status.stage==='code'&&game.build===paperNameBuild&&
          entry.puzzle_version==='candles-v1'&&testCandlePrintSha256!==undefined&&entry.print_snapshot_sha256===testCandlePrintSha256){
          res.setHeader('X-Quest-Paper-Guide','candles-v1');
        }
        if(status.stage==='ready'&&reviewableState(game,entry)){
          res.setHeader('X-Quest-Callsign-Review','1');
          res.setHeader('ETag',etag(game));
        }
        return answer(res,200,status);
      }
      if(req.method==='POST'&&(route==='/api/v1/entry/code'||route==='/api/v1/entry/callsign')){
        const s=session(req,res);
        csrf(req,s);
        scopedGame(req,s);
        const input=await body(req,1024),checkingCode=route==='/api/v1/entry/code';
        const result=transaction(()=>{
          const game=scopedGame(req,activeSession(s.raw)),entry=boundEntry(game);
          if(!entry)fail(409,'entry_unavailable');
          if(checkingCode){
            if(!exact(input,['code'])||!isPaperCode(input.code))fail(400,'invalid_code_format');
            if(entry.code_verified_at!==null)return entryStatus(entry);
            const at=now();
            countCodeAttempt(db,game.invite,source(req),at);
            if(!matchesPaperCode(entryKey,entry,input.code))return null;
            run(`UPDATE ${entryProgressTable} SET code_verified_at=? WHERE ${entryProgressColumn}=?`,at,entryProgressId(game));
            audit('entry-code-verified',game.id);
            return {stage:'callsign',callsign:null};
          }
          const correcting=exact(input,['callsign','correct'])&&input.correct===true;
          const callsign=(correcting||exact(input,['callsign']))&&normalizeCallsign(input.callsign);
          if(!callsign)fail(400,'invalid_callsign');
          if(entry.code_verified_at===null)fail(409,'entry_required');
          if(correcting)return correctPaperName(req,game,entry,callsign);
          if(entry.callsign!==null){
            if(entry.callsign!==callsign)fail(409,'entry_advanced');
            return entryStatus(entry);
          }
          if(game.build===paperNameBuild&&looksLikeCode(callsign))fail(400,'callsign_is_code');
          let state;
          try{state=startRedesignGame(version(game.build),game,callsign);}catch{fail(503,'entry_adapter_unavailable');}
          const at=now();
          run('UPDATE games SET state=?,revision=revision+1,saved_at=? WHERE id=?',state,new Date(at).toISOString(),game.id);
          run(`UPDATE ${entryProgressTable} SET callsign=?,started_at=? WHERE ${entryProgressColumn}=?`,callsign,at,entryProgressId(game));
          audit('entry-started',game.id);
          return {stage:'ready',callsign};
        });
        if(!result)fail(422,'incorrect_code');
        return answer(res,200,result);
      }
      if(pages?.demoVideo&&['GET','HEAD'].includes(req.method)&&route.startsWith(videoPath)){
        // A native video request carries the session cookie but cannot set X-Quest-Game-Id.
        const token=/^([a-f0-9]{64})\/video\.mp4$/.exec(route.slice(videoPath.length))?.[1];
        const authorize=()=>{
          const s=activeSession(requestCookie(req)),game=scopedGame(req,s,{requireScope:false});
          saveEntry(game);
          const scope=videoScope(s,game);
          if(!token||!scope||!equal(token,scope)||
             (req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin')||
             (req.headers['sec-fetch-dest']&&req.headers['sec-fetch-dest']!=='video'))fail(403,'content_locked');
        };
        authorize();
        return await pages.demoVideo(req,res,authorize);
      }
      // The signed envelope remains independent of the private, invitation-bound album.
      if((req.method==='GET'||req.method==='HEAD')&&(route==='/api/v1/content/keepsake'||route.startsWith('/api/v1/content/keepsake/'))){
        const headers={'Cache-Control':'private, no-store, no-transform','X-Content-Type-Options':'nosniff',
          'Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin'};
        try {
          const native=route.startsWith(cinemaPath);
          const resource=native&&/^([a-f0-9]{64})\/([a-z0-9.-]{1,48})$/.exec(route.slice(cinemaPath.length));
          // A native media element cannot attach X-Quest-Game-Id. Its path binds the
          // request to this session and slot, never authorizing it without the cookie.
          const authorize=()=>{
            const s=activeSession(requestCookie(req));
            if(!native&&!req.headers['x-quest-game-id'])fail(428,'game_scope_required');
            const game=scopedGame(req,s,{requireScope:!native});
            saveEntry(game);
            if(!gift?.matches(game)||selectedGame(game.invite)?.id!==game.id)fail(403,'content_locked');
            const enabled=cinema?.matches(game)&&game.build===paperNameBuild;
            const scope=enabled?digest('cinema-v1:'+s.hash+':'+game.id):null;
            if(native&&(!resource||!enabled||!equal(resource[1],scope)||
              (req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin')||
              req.headers['sec-fetch-dest']==='document'))fail(403,'content_locked');
            const adapter=version(game.build),state=adapter.validate(JSON.parse(game.state));
            if(!state.started||state.completed.length!==8||adapter.project(state).finaleConfirmed!==true||
               !(state.drafts.delivery?.parcel==='3'||state.finalContactConfirmed===true))fail(403,'content_locked');
            return scope;
          };
          const scope=authorize();
          if(native){
            // Repeat checks during long or slow transfers without extending the session.
            let checked=0;
            return await cinema.send(req,res,resource[2],headers,origin,scope,()=>{
              const time=Date.now();
              if(time-checked>=500){authorize();checked=time;}
            });
          }
          if(req.method!=='GET')fail(404,'not_found');
          if(route==='/api/v1/content/keepsake/status')return answer(res,204,undefined,headers);
          if(route==='/api/v1/content/keepsake')return answer(res,200,scope?{cinema:1,scope}:gift.body,headers);
          if(scope)fail(404,'not_found');
          const image=gift.assets.get(route.slice('/api/v1/content/keepsake/'.length));
          if(!image)fail(404,'not_found');
          res.writeHead(200,{...headers,'Content-Type':'image/webp','Content-Length':image.length});
          return res.end(image);
        }catch(error){
          if(!res.headersSent)return answer(res,error.status||500,{error:error.status?error.code:'internal_error'},headers);
          return res.destroy();
        }
      }
      const photoRoute=/^\/api\/v1\/content\/photos\/([a-z0-9][a-z0-9-]{0,63})$/u.exec(route);
      if(req.method==='GET'&&(route==='/api/v1/content/final-letter'||photoRoute)){
        const s=session(req,res);
        if(!req.headers['x-quest-game-id'])fail(428,'game_scope_required');
        const game=scopedGame(req,s);
        saveEntry(game);
        const adapter=version(game.build),content=adapter.privateContent;
        if(!content)fail(404,'not_found');
        const progress=adapter.project(JSON.parse(game.state));
        const headers={'Cache-Control':'no-store, no-transform'};
        if(!photoRoute){
          if(progress.finaleConfirmed!==true)fail(403,'content_locked');
          if(gift?.matches(game))headers['X-Quest-Keepsake']='1';
          const scope=videoScope(s,game);
          if(scope)headers['X-Quest-Video']=scope;
          return answer(res,200,{epilogueB64:content.epilogueB64},headers);
        }
        const photo=content.photos.get(photoRoute[1]);
        if(!photo)fail(404,'not_found');
        if((progress.lastCompletedTask?.chapter??0)<photo.afterChapter)fail(403,'content_locked');
        res.writeHead(200,{...headers,'X-Content-Type-Options':'nosniff','Content-Type':photo.contentType,'Content-Length':photo.bytes.length});
        return res.end(photo.bytes);
      }
      if(route==='/api/v1/save'&&['GET','PUT'].includes(req.method)){
        const s=session(req,res);
        if(req.method==='GET'){
          const current=scopedGame(req,s,{requireScope:false});
          saveEntry(current);
          return answer(res,200,envelope(current),{ETag:etag(current)});
        }
        csrf(req,s);
        saveEntry(scopedGame(req,s));
        const match=req.headers['if-match'];if(!match)fail(428,'precondition_required');
        const b=await body(req);
        if(!exact(b,['buildId','stateSchemaVersion','mutationId','state'])||!text(b.mutationId,128))fail(400,'invalid_fields');
        if(Buffer.byteLength(JSON.stringify(b.state)??'')>512*1024)fail(413,'state_too_large');
        const bodyHash=digest(JSON.stringify(b));
        pruneMutations(now());
        const result=transaction(()=>{
          const g=scopedGame(req,activeSession(s.raw));
          const entry=saveEntry(g);
          if(b.buildId!==g.build||b.stateSchemaVersion!==version(g.build).schemaVersion)fail(409,'version_mismatch');
          if(!match.startsWith(`"${epoch}:${g.id}:`))fail(412,'stale_save');
          const previous=q('SELECT * FROM mutations WHERE game=? AND id=?',g.id,b.mutationId);
          if(previous){
            const value=JSON.parse(previous.response);
            if(boundedPlayerData&&Date.parse(value.savedAt)<=now()-2*day)fail(412,'stale_save');
            if(previous.hash!==bodyHash)fail(409,'mutation_reused');
            if(entry&&g.build===paperNameBuild&&value.state.callsign!==entry.callsign)fail(412,'stale_save');
            return {value,tag:previous.etag};
          }
          if(match!==etag(g))fail(412,'stale_save');
          let state;
          try{
            const v=version(g.build);
            state=v.validate(b.state);
            v.validateTransition(JSON.parse(g.state),state);
            if(entry&&(state.started!==true||v.readRedesignCallsign(state)!==entry.callsign))throw Error('The confirmed callsign is immutable');
          }catch{fail(422,'invalid_state');}
          run('UPDATE games SET state=?,revision=revision+1,saved_at=? WHERE id=?',JSON.stringify(state),new Date(now()).toISOString(),g.id);
          const updated=q('SELECT * FROM games WHERE id=?',g.id),value=envelope(updated),tag=etag(updated);
          run('INSERT INTO mutations VALUES (?,?,?,?,?)',g.id,b.mutationId,bodyHash,JSON.stringify(value),tag);
          return {value,tag};
        });
        return answer(res,200,result.value,{ETag:result.tag});
      }
      if(req.method==='GET'&&(route.startsWith('/play/')||canonicalPlay&&route==='/play')){
        let s;
        try{s=session(req,res);}catch(e){
          if(e.status===401&&navigation(req))return redirect(res,'/');
          throw e;
        }
        const g=q('SELECT * FROM games WHERE id=?',s.subject);
        if(route!=='/play'){
          if(route!==versionedPlay(g))fail(403,'forbidden');
          if(canonicalPlay)return redirect(res,'/play');
        }
        if(menu?.requiresFreshStart(g))return redirect(res,'/');
        const pinned=version(g.build);if(!pinned.html)fail(503,'frontend_pending');return html(res,pinned.html,pinned.scriptSources,!!cinema&&g.build===paperNameBuild);
      }
      if(route==='/'&&req.method==='GET'&&(pages?.shell||testClientHtml))return html(res,pages?.shell??testClientHtml,pages?.scriptSources?.shell);
      return answer(res,404,{error:'not_found'});
    }catch(error){if(!res.headersSent)answer(res,error.status||500,{error:error.status?error.code:'internal_error'},error.retryAfter?{'Retry-After':String(error.retryAfter)}:{});else res.end();}
  });
  server.requestTimeout=15000;server.headersTimeout=10000;
  return {server,migrationBackup,
    async addInvite(id,secret){
      if(!text(id,128)||!text(secret,512))throw Error('Invalid invitation');
      const existing=q('SELECT * FROM invites WHERE id=?',id);
      if(existing){if(!existing.legacy_enabled)return {managed:true};if(!await verifySecret(secret,existing.secret,'admin'))throw Error('Existing invite credentials differ');return;}
      const hash=await hashSecret(secret);transaction(()=>{run('INSERT INTO invites(id,secret) VALUES (?,?)',id,hash);audit('invite-provisioned',id);});
    },
    async provisionPassword(id,paper=null){
      const normalized=canonicalId(id);if(!/^[A-Z0-9][A-Z0-9_-]{0,63}$/.test(normalized))throw Error('Invalid internal identifier');
      const redesign=hasRedesignAdapter(version(defaultBuild));
      if(!redesign&&paper!==null)throw Error('Legacy builds use their existing paper entry');
      const binding=redesign?preparePaperBinding(entryKey,normalized,defaultBuild,paper):null;
      const issued=generatePassword(),hash=await hashSecret(issued.password),issuanceId=randomUUID();
      transaction(()=>{if(db.prepare('SELECT id FROM invites').all().some(x=>canonicalId(x.id)===normalized))throw Error('Identifier already exists; attach explicitly');
        run("INSERT INTO invites(id,secret,format,changed_at,login_id,issued_build,issuance_id,legacy_enabled,print_evidence) VALUES (?,?,'opaque-password-v1',?,?,?,?,0,?)",normalized,'',now(),normalized,defaultBuild,issuanceId,binding?.printSnapshotSha256??null);
        if(binding)run('INSERT INTO redesign_entries(invite,build,puzzle_version,print_snapshot_sha256,code_mac) VALUES (?,?,?,?,?)',normalized,defaultBuild,binding.puzzleVersion,binding.printSnapshotSha256,binding.mac);
        run("INSERT INTO password_credentials VALUES (?,?,?,'active',?,?)",issued.selector,normalized,hash,issuanceId,now());audit('password-provisioned',normalized);
      });return {password:issued.password,credentialFormat:'opaque-password-v1',inviteId:normalized,buildId:defaultBuild,credentialVersion:0,issuanceId};
    },
    async attachPassword(id){
      const issued=generatePassword(),hash=await hashSecret(issued.password),issuanceId=randomUUID();let build,credentialVersion;
      transaction(()=>{const old=q('SELECT * FROM invites WHERE id=?',id);if(!old||old.status!=='active')throw Error('Active invitation required');if(q('SELECT selector FROM password_credentials WHERE invite=?',id))throw Error('Password already issued; use explicit replacement');
        build=q('SELECT build FROM games WHERE invite=?',id)?.build||old.issued_build;if(!build)throw Error('Unopened legacy invitation requires verified print binding');version(build);credentialVersion=old.version;
        run("INSERT INTO password_credentials VALUES (?,?,?,'active',?,?)",issued.selector,id,hash,issuanceId,now());run('UPDATE invites SET issued_build=?,issuance_id=?,changed_at=? WHERE id=?',build,issuanceId,now(),id);audit('password-attached',id);
      });return {password:issued.password,credentialFormat:'opaque-password-v1',inviteId:id,buildId:build,credentialVersion,issuanceId};
    },
    async replacePassword(id){
      const issued=generatePassword(),hash=await hashSecret(issued.password),issuanceId=randomUUID();let build,credentialVersion;
      transaction(()=>{const old=q('SELECT * FROM invites WHERE id=?',id);if(!old)throw Error('Unknown invitation');build=readPaperLink(db,id)?.legacyBuildId??(q('SELECT build FROM games WHERE invite=?',id)?.build||old.issued_build);if(!build)throw Error('Unopened legacy invitation requires verified print binding');version(build);credentialVersion=old.version+1;
        run("UPDATE password_credentials SET status='retired',secret='' WHERE invite=?",id);run("INSERT INTO password_credentials VALUES (?,?,?,'active',?,?)",issued.selector,id,hash,issuanceId,now());
        run("UPDATE invites SET version=version+1,status='active',secret='',legacy_enabled=0,changed_at=?,issued_build=?,issuance_id=? WHERE id=?",now(),build,issuanceId,id);run("DELETE FROM sessions WHERE role='player' AND subject IN (SELECT id FROM games WHERE invite=?)",id);audit('password-replaced',id);
      });return {password:issued.password,credentialFormat:'opaque-password-v1',inviteId:id,buildId:build,credentialVersion,issuanceId};
    },
    async provisionInvite(){throw Error('U1 word issuance is superseded; use provisionPassword');},
    async rotateInvite(){throw Error('U1 word rotation is superseded; use replacePassword');},
    bindUnusedInvite({inviteId,buildId,printSnapshotSha256}){
      if(!text(inviteId,128)||!text(buildId,128)||!/^[a-f0-9]{64}$/.test(printSnapshotSha256||''))throw Error('Exact private print binding evidence required');
      if(hasRedesignAdapter(version(buildId)))throw Error('A redesign card is bound during password provisioning');
      transaction(()=>{const invite=q('SELECT * FROM invites WHERE id=?',inviteId);if(!invite)throw Error('Unknown invitation');if(q('SELECT id FROM games WHERE invite=?',inviteId))throw Error('Started invitation cannot be rebound');if(invite.issued_build&&invite.issued_build!==buildId)throw Error('Bound invitation cannot be rebound');run('UPDATE invites SET issued_build=?,print_evidence=? WHERE id=?',buildId,printSnapshotSha256,inviteId);audit('unused-invite-bound',inviteId);});return {inviteId,buildId};
    },
    linkPaperSlot(inviteId,expectedPrintSha256,input){
      if(!menu||!text(inviteId,128)||!printDigest(expectedPrintSha256)
        ||!exact(input,['inviteId','legacyBuildId','buildId','printSnapshotSha256','puzzleVersion','code'])
        ||input.inviteId!==inviteId||input.printSnapshotSha256!==expectedPrintSha256
        ||!text(input.legacyBuildId,128)||!text(input.buildId,128)){
        throw Error('Exact invitation and private print binding evidence required');
      }
      const {legacyBuildId,buildId,printSnapshotSha256,puzzleVersion,code}=input;
      if(hasRedesignAdapter(version(legacyBuildId))||!hasRedesignAdapter(version(buildId))){
        throw Error('An existing legacy invitation and a paper-entry target build are required');
      }
      const binding=preparePaperBinding(entryKey,inviteId,buildId,{printSnapshotSha256,puzzleVersion,code});
      return transaction(()=>{
        const invite=q('SELECT issued_build,status FROM invites WHERE id=?',inviteId);
        if(invite?.status!=='active'||invite.issued_build!==legacyBuildId
          ||!q("SELECT 1 FROM password_credentials WHERE invite=? AND status='active'",inviteId)){
          throw Error('Invitation does not have the expected active legacy password');
        }
        const link=readPaperLink(db,inviteId),entry=entryByInvite(inviteId);
        if(link||entry){
          if(link?.legacyBuildId!==legacyBuildId||link.buildId!==buildId||link.printSnapshotSha256!==printSnapshotSha256
            ||entry?.build!==buildId||entry.puzzle_version!==puzzleVersion||entry.print_snapshot_sha256!==printSnapshotSha256
            ||!equal(entry.code_mac,binding.mac)){
            throw Error('Invitation already has a different paper binding');
          }
          const exists=Boolean(q('SELECT 1 FROM games WHERE id=? AND invite=? AND build=?',link.gameId,inviteId,buildId));
          return {created:false,slotAvailable:exists,buildId,slotNumber:link.slotNumber,printSnapshotSha256};
        }
        const current=selectedGame(inviteId);
        if(current?.build!==legacyBuildId||q('SELECT 1 FROM games WHERE invite=? AND build<>?',inviteId,legacyBuildId)){
          throw Error('The invitation does not have the expected legacy slot history');
        }
        run('INSERT INTO redesign_entries(invite,build,puzzle_version,print_snapshot_sha256,code_mac) VALUES (?,?,?,?,?)',
          inviteId,buildId,puzzleVersion,printSnapshotSha256,binding.mac);
        const fresh=menu.linkPaperSlot(current,buildId);
        const approved={legacyBuildId,buildId,printSnapshotSha256,gameId:fresh.id,slotNumber:fresh.slot};
        run('INSERT INTO meta(key,value) VALUES (?,?)',paperLinkKey(inviteId),JSON.stringify(approved));
        audit('paper-slot-linked',fresh.id);
        return {created:true,slotAvailable:true,buildId,slotNumber:fresh.slot,printSnapshotSha256};
      });
    },
    revokeInvite(id){transaction(()=>{if(!q('SELECT id FROM invites WHERE id=?',id))throw Error('Unknown invitation');run("UPDATE invites SET status='revoked',version=version+1,legacy_enabled=0,secret='',changed_at=? WHERE id=?",now(),id);run("UPDATE password_credentials SET status='retired',secret='' WHERE invite=?",id);run("DELETE FROM sessions WHERE role='player' AND subject IN (SELECT id FROM games WHERE invite=?)",id);audit('invite-revoked',id);});},
    revokePlayerSessions(id){transaction(()=>{run("DELETE FROM sessions WHERE role='player' AND subject IN (SELECT id FROM games WHERE invite=?)",id);audit('player-sessions-revoked',id);});},
    async upgradeEntries(){throw Error('U1 story-entry migration is superseded; no state changes permitted');},
    async backupStore(file){if(!file||existsSync(file))throw Error('New private backup path required');await preserveSnapshot(db,file);return {backupFile:file};},
    async recoveryEpoch({backupFile}={}){
      if(server.listening)throw Error('Stop HTTP listener before recovery epoch change');if(!backupFile||existsSync(backupFile))throw Error('New pre-recovery backup path required');await preserveSnapshot(db,backupFile);
      const next=randomUUID();transaction(()=>{run("UPDATE meta SET value=? WHERE key='epoch'",next);audit('recovery-epoch-changed',next);});return {serverEpoch:next,backupFile};
    },
    async close(){clearInterval(retentionTimer);if(server.listening)await new Promise((resolve,reject)=>server.close(e=>e?reject(e):resolve()));db.close();}
  };
}
