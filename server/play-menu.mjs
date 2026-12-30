import {normalizeCallsign} from './redesign-entry.mjs';

export const playMenuSchemaVersion = 6;

const finished = (state, overview) => overview.finaleConfirmed===true && state.finalContactConfirmed===true;

const schema = `
  CREATE TABLE games_v6 (
    id TEXT PRIMARY KEY,
    invite TEXT NOT NULL REFERENCES invites(id),
    build TEXT NOT NULL,
    state TEXT NOT NULL,
    revision INTEGER NOT NULL DEFAULT 0,
    saved_at TEXT,
    slot INTEGER NOT NULL DEFAULT 1 CHECK (slot > 0),
    UNIQUE (invite, slot),
    UNIQUE (id, invite)
  );
  INSERT INTO games_v6(id,invite,build,state,revision,saved_at)
    SELECT id,invite,build,state,revision,saved_at FROM games;
  DROP TABLE games;
  ALTER TABLE games_v6 RENAME TO games;

  CREATE TABLE play_selections (
    invite TEXT PRIMARY KEY REFERENCES invites(id),
    game TEXT NOT NULL,
    revision INTEGER NOT NULL DEFAULT 0 CHECK (revision >= 0),
    FOREIGN KEY (game, invite) REFERENCES games(id, invite)
  );
  INSERT INTO play_selections(invite,game) SELECT invite,id FROM games;

  CREATE TABLE play_starts (
    invite TEXT NOT NULL REFERENCES invites(id),
    mutation TEXT NOT NULL,
    selection_revision INTEGER NOT NULL CHECK (selection_revision >= 0),
    game TEXT NOT NULL,
    PRIMARY KEY (invite, mutation),
    FOREIGN KEY (game, invite) REFERENCES games(id, invite)
  );

  CREATE TABLE play_entry_progress (
    game TEXT PRIMARY KEY REFERENCES games(id),
    code_verified_at INTEGER,
    callsign TEXT,
    started_at INTEGER,
    CHECK ((callsign IS NULL AND started_at IS NULL)
       OR (callsign IS NOT NULL AND started_at IS NOT NULL AND code_verified_at IS NOT NULL))
  );
  INSERT INTO play_entry_progress(game,code_verified_at,callsign,started_at)
    SELECT g.id,e.code_verified_at,e.callsign,e.started_at
    FROM games g JOIN redesign_entries e ON e.invite=g.invite;
  PRAGMA user_version=6;`;

export function migratePlayMenu(db) {
  db.exec('PRAGMA foreign_keys=OFF');
  try {
    db.exec('BEGIN IMMEDIATE');
    try {
      const {user_version: version} = db.prepare('PRAGMA user_version').get();
      if (version === 5) db.exec(schema);
      else if (version !== playMenuSchemaVersion) throw Error('Schema 5 is required for the play menu migration');
      if (db.prepare('PRAGMA foreign_key_check').get()) throw Error('Play menu migration found an invalid reference');
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  } finally {
    db.exec('PRAGMA foreign_keys=ON');
  }
}

export function createPlayMenu(db, {createGame, paperBuild, project, stage, fail, slotLimit}) {
  db.exec(`CREATE TABLE IF NOT EXISTS play_run_titles (
    game TEXT PRIMARY KEY NOT NULL REFERENCES games(id) ON DELETE CASCADE,
    title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 80)
  );`);
  const selection = db.prepare('SELECT * FROM play_selections WHERE invite=?');
  const select = db.prepare('UPDATE play_selections SET game=?,revision=revision+1 WHERE invite=?');
  const selectSession = db.prepare('UPDATE sessions SET subject=? WHERE hash=?');
  const games = db.prepare('SELECT * FROM games WHERE invite=? ORDER BY slot');
  const previousStart = db.prepare('SELECT * FROM play_starts WHERE invite=? AND mutation=?');
  const recordStart = db.prepare('INSERT INTO play_starts(invite,mutation,selection_revision,game) VALUES (?,?,?,?)');
  const ownedGame = db.prepare('SELECT * FROM games WHERE id=? AND invite=?');
  const unusedPaperGame = db.prepare(`SELECT g.id FROM games g JOIN play_entry_progress e ON e.game=g.id
    WHERE g.invite=? AND g.build=? AND g.revision=0 AND g.saved_at IS NULL
      AND e.code_verified_at IS NULL AND json_type(g.state,'$.started')='false'
    ORDER BY g.slot LIMIT 1`);
  const readTitle = db.prepare('SELECT title FROM play_run_titles WHERE game=?');
  const writeTitle = db.prepare('INSERT INTO play_run_titles(game,title) VALUES (?,?) ON CONFLICT(game) DO UPDATE SET title=excluded.title');
  const clearTitle = db.prepare('DELETE FROM play_run_titles WHERE game=?');
  const nextSlot = db.prepare('SELECT MAX(slot)+1 AS slot FROM games WHERE invite=?');
  const slotCount = db.prepare('SELECT COUNT(*) AS count FROM games WHERE invite=?');
  const firstSurvivor = db.prepare('SELECT id FROM games WHERE invite=? AND id<>? ORDER BY slot LIMIT 1');
  const movePlayerSessions = db.prepare("UPDATE sessions SET subject=? WHERE role='player' AND subject=?");
  const deleteSlotRows = [
    'DELETE FROM play_entry_progress WHERE game=?',
    'DELETE FROM play_starts WHERE game=?',
    'DELETE FROM mutations WHERE game=?',
    'DELETE FROM entry_authorizations WHERE game=?',
    'DELETE FROM games WHERE id=?',
  ].map(sql => db.prepare(sql));

  function requiresFreshStart(game, build=paperBuild(game.invite), state) {
    return Boolean(build && game.build!==build && game.saved_at===null && (state??JSON.parse(game.state)).started===false);
  }

  function list({id, invite}, details=0) {
    const build=details===2?paperBuild(invite):null;
    return {
      activeGameId: id,
      selectionVersion: selection.get(invite).revision,
      games: games.all(invite).map(row => {
        const state = JSON.parse(row.state);
        const overview=project(row.build,state);
        const summary={gameId:row.id,number:row.slot,chapter:overview.currentChapter,
          started:state.started === true,savedAt:row.saved_at,entryStage:stage(row)};
        if(!details)return summary;
        const completed=finished(state,overview);
        const callsign=state.started?normalizeCallsign(state.callsign??state.drafts?.login?.callsign):null;
        const run={...summary,completed,callsign,title:completed?(readTitle.get(row.id)?.title??null):null};
        if(details===2)run.startFresh=requiresFreshStart(row,build,state);
        return run;
      }),
    };
  }

  function deleteRun(game, current, target, details) {
    const {invite,build} = game;
    let fallback = current.game;
    if (fallback === target) {
      fallback = firstSurvivor.get(invite, target)?.id
        ?? createGame(invite, paperBuild(invite)??build, nextSlot.get(invite).slot, true).id;
    }

    // Keep sessions signed in. Their old tabs still send the deleted ID as their write scope.
    select.run(fallback, invite);
    movePlayerSessions.run(fallback, target);
    for (const statement of deleteSlotRows) statement.run(target);
    return {deletedGameId:target,index:list({id:game.id===target?fallback:game.id,invite},details)};
  }

  function nameRun(game, current, action, target, details) {
    const state=JSON.parse(target.state);
    if(!finished(state,project(target.build,state)))fail(409,'game_not_completed');
    const title=action.title.normalize('NFC').trim();
    if(title.length>80||/[\p{Cc}\p{Cf}]/u.test(title))fail(422,'invalid_run_title');
    if(title)writeTitle.run(action.gameId,title);
    else clearTitle.run(action.gameId);
    select.run(current.game,game.invite);
    return {gameId:action.gameId,index:list(game,details)};
  }

  function createRun(game, build) {
    if (slotCount.get(game.invite).count>=slotLimit) fail(409,'slot_limit_reached');
    return createGame(game.invite, build, nextSlot.get(game.invite).slot, true);
  }

  return {
    list,
    requiresFreshStart,
    linkPaperSlot(game, build) {
      const fresh=createRun(game, build);
      select.run(fresh.id,game.invite);
      return fresh;
    },
    change(game, session, action, details=0) {
      const current = selection.get(game.invite);
      let owned;
      if (action.action === 'start') {
        const previous = previousStart.get(game.invite, action.mutationId);
        if (previous) {
          if (previous.selection_revision !== action.selectionVersion) fail(409,'mutation_reused');
          return {gameId:previous.game,activeGameId:game.id,selectionVersion:current.revision};
        }
      } else {
        owned=ownedGame.get(action.gameId, game.invite);
        if (!owned) fail(404,'game_not_found');
      }
      if (current.revision !== action.selectionVersion) fail(409,'selection_changed');
      if (action.action === 'delete') return deleteRun(game,current,action.gameId,details);
      if (action.action === 'name') return nameRun(game,current,action,owned,details);

      let target = action.gameId;
      if (action.action === 'start') {
        const build=paperBuild(game.invite);
        const unused=build?unusedPaperGame.get(game.invite,build):null;
        target=unused?.id??createRun(game,build??game.build).id;
        recordStart.run(game.invite, action.mutationId, action.selectionVersion, target);
      } else {
        if (requiresFreshStart(owned)) fail(409,'fresh_start_required');
        if (target === game.id && target === current.game) {
          return {gameId:target,activeGameId:target,selectionVersion:current.revision};
        }
      }
      selectSession.run(target, session.hash);
      select.run(target, game.invite);
      return {gameId:target,activeGameId:target,selectionVersion:current.revision+1};
    },
  };
}
