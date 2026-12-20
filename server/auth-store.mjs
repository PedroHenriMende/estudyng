import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

const defaultPath = fileURLToPath(new URL('../data/estudyng.sqlite', import.meta.url));

function statements(prepare) {
    const findUser = prepare('SELECT id, name, email, role, avatar_icon, avatar, teacher_enabled, email_verified_at, password_salt, password_hash FROM users WHERE email=?');
    const accountId = prepare('SELECT id, role, email_verified_at, teacher_enabled FROM users WHERE email=?');
    const updateProfile = prepare('UPDATE users SET name=?, avatar_icon=?, avatar=? WHERE id=? RETURNING id, name, email, role, avatar_icon, avatar, teacher_enabled');
    const reserveLoginLink=prepare(`INSERT INTO login_links (user_id,token_hash,expires_at,sent_at) VALUES (?,?,?,?)
        ON CONFLICT(user_id) DO UPDATE SET token_hash=excluded.token_hash,expires_at=excluded.expires_at,sent_at=excluded.sent_at
        WHERE login_links.sent_at<=? RETURNING user_id`);
    const consumeLoginLink=prepare('DELETE FROM login_links WHERE token_hash=? AND expires_at>? RETURNING user_id');
    const removeLoginLink=prepare('DELETE FROM login_links WHERE token_hash=?');
    const expireLoginLinks=prepare('DELETE FROM login_links WHERE expires_at<=?');
    const removeUserLoginLinks=prepare('DELETE FROM login_links WHERE user_id=?');
    const loginLinkUser=prepare("SELECT id,name,email,role,avatar_icon,avatar,teacher_enabled FROM users WHERE id=? AND role='student' AND teacher_enabled=0 AND email_verified_at IS NOT NULL");
    const passwordState = prepare('SELECT id FROM users WHERE id=? AND password_hash=?');
    const updatePassword = prepare('UPDATE users SET password_salt=?, password_hash=?, email_verified_at=COALESCE(email_verified_at,?) WHERE id=?');
    const removeUserSessions = prepare('DELETE FROM sessions WHERE user_id=?');
    const findStudent = prepare("SELECT id, name FROM users WHERE id=? AND role='student'");
    const editStudent = prepare("UPDATE users SET name=? WHERE id=? AND role='student' RETURNING id");
    const deleteStudent = prepare("DELETE FROM users WHERE id=? AND email=? AND role='student' RETURNING id");
    const expireDeletedEmail = prepare('DELETE FROM email_verifications WHERE email=?');
    const audit = prepare('INSERT INTO admin_events (id,actor_id,target_id,action,created_at) VALUES (?,?,?,?,?)');
    const auditTotal = prepare('SELECT count(*) AS total FROM admin_events');
    const auditPage = prepare(`SELECT ev.id, ev.actor_id AS "actorId", ev.target_id AS "targetId", ev.action,
        ev.created_at AS "createdAt", actor.name AS "actorName", target.name AS "targetName"
        FROM admin_events ev LEFT JOIN users actor ON actor.id=ev.actor_id LEFT JOIN users target ON target.id=ev.target_id
        ORDER BY ev.created_at DESC, ev.id DESC LIMIT ? OFFSET ?`);
    const dbSummary = prepare(`SELECT (SELECT count(*) FROM users) AS users, (SELECT count(*) FROM sessions) AS sessions,
        (SELECT count(*) FROM study_items WHERE kind='sessions') AS conversations,
        (SELECT count(*) FROM study_items WHERE kind='projects') AS projects,
        (SELECT count(*) FROM admin_events) AS events`);
    const reserveReset = prepare('INSERT INTO password_resets (user_id,token_hash,expires_at,sent_at) VALUES (?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET token_hash=excluded.token_hash, expires_at=excluded.expires_at, sent_at=excluded.sent_at WHERE password_resets.sent_at<=? RETURNING user_id');
    const findReset = prepare('SELECT user_id FROM password_resets WHERE token_hash=? AND expires_at>?');
    const consumeReset = prepare('DELETE FROM password_resets WHERE token_hash=? AND expires_at>? RETURNING user_id');
    const removeReset = prepare('DELETE FROM password_resets WHERE token_hash=?');
    const expireResets = prepare('DELETE FROM password_resets WHERE expires_at<=?');
    const addUser = prepare('INSERT INTO users (id, name, email, password_salt, password_hash, created_at, role, email_verified_at, teacher_enabled) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(email) DO NOTHING RETURNING id, name, email, role, teacher_enabled');
    const saveVerification = prepare('INSERT INTO email_verifications (email,token_hash,expires_at,sent_at,teacher_signup) VALUES (?,?,?,?,?) ON CONFLICT(email) DO UPDATE SET token_hash=excluded.token_hash, expires_at=excluded.expires_at, sent_at=excluded.sent_at, teacher_signup=excluded.teacher_signup WHERE email_verifications.sent_at<=? RETURNING email');
    const findVerification = prepare('SELECT email,teacher_signup FROM email_verifications WHERE token_hash=? AND expires_at>?');
    const consumeVerification = prepare('DELETE FROM email_verifications WHERE token_hash=? AND expires_at>? RETURNING email');
    const removeVerification = prepare('DELETE FROM email_verifications WHERE token_hash=?');
    const expireVerifications = prepare('DELETE FROM email_verifications WHERE expires_at<=?');
    const expireEmptyAccounts = prepare("DELETE FROM users WHERE role='student' AND email_verified_at IS NULL AND created_at<=? AND NOT EXISTS (SELECT 1 FROM study_items WHERE user_id=users.id)");
    const googleAccount = prepare(`INSERT INTO users (id,name,email,password_salt,password_hash,created_at,role,email_verified_at,google_subject,teacher_enabled)
        VALUES (?,?,?,?,?,?,'student',?,?,?) ON CONFLICT(email) DO UPDATE SET google_subject=excluded.google_subject
        WHERE users.role='student' AND users.teacher_enabled=excluded.teacher_enabled AND users.email_verified_at IS NOT NULL AND (users.google_subject IS NULL OR users.google_subject=excluded.google_subject)
        RETURNING id,name,email,role,avatar_icon,avatar,teacher_enabled`);
    const addSession = prepare('INSERT INTO sessions (token_hash, user_id, expires_at, last_seen_at, teacher_mode) VALUES (?, ?, ?, ?, ?)');
    const removeSession = prepare('DELETE FROM sessions WHERE token_hash=?');
    const removeExpired = prepare('DELETE FROM sessions WHERE expires_at<=?');
    const findSession = prepare('SELECT u.id, u.name, u.email, u.role, u.avatar_icon, u.avatar, u.teacher_enabled, u.email_verified_at, s.teacher_mode, s.last_seen_at FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?');
    const addSharedGame = prepare("INSERT INTO shared_games (code,user_id,item_id) SELECT ?,user_id,item_id FROM study_items WHERE user_id=? AND kind='materials' AND item_id=? AND payload=? ON CONFLICT(user_id,item_id) DO UPDATE SET item_id=excluded.item_id RETURNING code");
    const sharedGame = prepare("SELECT item.payload FROM shared_games game JOIN study_items item ON item.user_id=game.user_id AND item.item_id=game.item_id AND item.kind='materials' WHERE game.code=?");
    const touchSession = prepare('UPDATE sessions SET last_seen_at=? WHERE token_hash=? AND expires_at>? AND last_seen_at<=?');
    const expireAttempts = prepare('DELETE FROM auth_attempts WHERE expires_at<=?');
    const hit = prepare('INSERT INTO auth_attempts VALUES (?, 1, ?) ON CONFLICT(bucket) DO UPDATE SET hits=auth_attempts.hits+1 WHERE auth_attempts.hits<? RETURNING hits');
    const resetAttempts = prepare('DELETE FROM auth_attempts WHERE bucket=?');
    const studyItems = prepare('SELECT payload FROM study_items WHERE user_id=? AND kind=? ORDER BY updated_at DESC, item_id');
    const studyItem = prepare('SELECT payload FROM study_items WHERE user_id=? AND kind=? AND item_id=?');
    const liveClassroom = prepare('SELECT code,payload,slide_index,revision,expires_at FROM live_classrooms WHERE code=? AND expires_at>?');
    const hostedClassroom = prepare('SELECT code,payload,slide_index,revision,expires_at FROM live_classrooms WHERE user_id=? AND expires_at>?');
    const startClassroom = prepare(`INSERT INTO live_classrooms (user_id,code,payload,slide_count,slide_index,revision,expires_at)
        VALUES (?,?,?,?,?,0,?) ON CONFLICT(user_id) DO UPDATE SET code=excluded.code,payload=excluded.payload,slide_count=excluded.slide_count,
        slide_index=excluded.slide_index,revision=0,expires_at=excluded.expires_at WHERE live_classrooms.expires_at<=?
        RETURNING code,payload,slide_index,revision,expires_at`);
    const moveClassroom = prepare(`UPDATE live_classrooms SET slide_index=?,revision=revision+1
        WHERE user_id=? AND code=? AND revision=? AND expires_at>? AND ?<slide_count
        RETURNING code,payload,slide_index,revision,expires_at`);
    const closeClassroom = prepare('DELETE FROM live_classrooms WHERE user_id=? AND code=? RETURNING code');
    const expireClassrooms = prepare('DELETE FROM live_classrooms WHERE expires_at<=?');
    const saveStudyItem = prepare(`INSERT INTO study_items (user_id,kind,item_id,payload,updated_at) VALUES (?,?,?,?,?)
        ON CONFLICT(user_id,kind,item_id) DO UPDATE SET payload=excluded.payload,updated_at=excluded.updated_at
        WHERE study_items.payload=? OR study_items.payload=excluded.payload RETURNING item_id`);
    const accountStats = prepare(
        `SELECT count(*) AS "totalAccounts", count(*) FILTER (WHERE role='student' AND teacher_enabled=0) AS students,
        count(*) FILTER (WHERE role='student' AND teacher_enabled=1) AS teachers,` +
        ' (SELECT count(DISTINCT user_id) FROM sessions WHERE expires_at>? AND last_seen_at>=?) AS "onlineAccounts",' +
        ' (SELECT count(*) FROM sessions WHERE expires_at>?) AS "activeSessions" FROM users'
    );
    const accountPage = prepare(
        'SELECT u.id, u.name, u.email, u.role, u.teacher_enabled AS "teacherEnabled", u.created_at AS "createdAt", count(s.token_hash) AS sessions,' +
        ' max(s.last_seen_at) AS "lastSeenAt" FROM users u LEFT JOIN sessions s ON s.user_id=u.id AND s.expires_at>?' +
        " WHERE (lower(u.name) LIKE ? ESCAPE '!' OR u.email LIKE ? ESCAPE '!')" +
        ' GROUP BY u.id ORDER BY u.created_at DESC,u.id LIMIT ? OFFSET ?'
    );
    const matchingAccounts=prepare("SELECT count(*) AS total FROM users WHERE lower(name) LIKE ? ESCAPE '!' OR email LIKE ? ESCAPE '!'");
    return { findUser, addUser, addSession, removeSession, removeExpired, findSession, touchSession, expireAttempts, hit, resetAttempts, accountStats, accountPage,
        saveVerification, findVerification, consumeVerification, removeVerification, expireVerifications, studyItems, saveStudyItem,
        accountId, updateProfile, passwordState, updatePassword, removeUserSessions, reserveReset, findReset, consumeReset, removeReset, expireResets,
        findStudent, editStudent, deleteStudent, expireDeletedEmail, audit, auditTotal, auditPage, dbSummary, matchingAccounts,
        reserveLoginLink, consumeLoginLink, removeLoginLink, expireLoginLinks, removeUserLoginLinks, loginLinkUser,
        expireEmptyAccounts, googleAccount, addSharedGame, sharedGame, studyItem,
        liveClassroom, hostedClassroom, startClassroom, moveClassroom, closeClassroom, expireClassrooms };
}

const classroomSchema=`CREATE TABLE IF NOT EXISTS live_classrooms (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    code TEXT NOT NULL UNIQUE, payload TEXT NOT NULL, slide_count INTEGER NOT NULL,
    slide_index INTEGER NOT NULL, revision INTEGER NOT NULL, expires_at BIGINT NOT NULL
); CREATE INDEX IF NOT EXISTS live_classrooms_expiration ON live_classrooms(expires_at);`;

const sharedGameSchema=`CREATE TABLE IF NOT EXISTS shared_games (
    code TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    item_id TEXT NOT NULL, UNIQUE(user_id,item_id)
);`;

const loginLinkSchema=`CREATE TABLE IF NOT EXISTS login_links (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE, expires_at BIGINT NOT NULL, sent_at BIGINT NOT NULL
); CREATE INDEX IF NOT EXISTS login_links_expiry ON login_links(expires_at);`;

const auditSchema = `
    CREATE TABLE IF NOT EXISTS admin_events (
        id TEXT PRIMARY KEY, actor_id TEXT, target_id TEXT, action TEXT NOT NULL, created_at BIGINT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS admin_events_recent ON admin_events(created_at,id);
`;

function record(store, action, actor, target) {
    return store.audit.run(randomUUID(),actor,target,action,Date.now());
}

const resetSchema = `
    CREATE TABLE IF NOT EXISTS password_resets (
        user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        token_hash TEXT NOT NULL UNIQUE, expires_at BIGINT NOT NULL, sent_at BIGINT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS password_resets_expiration ON password_resets(expires_at);
`;

const studySchema = `
    CREATE TABLE IF NOT EXISTS study_items (
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        kind TEXT NOT NULL, item_id TEXT NOT NULL, payload TEXT NOT NULL, updated_at BIGINT NOT NULL,
        PRIMARY KEY (user_id,kind,item_id)
    );
    CREATE INDEX IF NOT EXISTS study_items_updated ON study_items(user_id,kind,updated_at);
`;

const verificationSchema = `
    CREATE TABLE IF NOT EXISTS email_verifications (
        email TEXT PRIMARY KEY, token_hash TEXT NOT NULL UNIQUE, expires_at BIGINT NOT NULL, sent_at BIGINT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS email_verifications_expiration ON email_verifications(expires_at);
`;

export function sqliteAuthStore(databasePath = defaultPath) {
    if (databasePath !== ':memory:') mkdirSync(dirname(databasePath), { recursive: true });
    const db = new DatabaseSync(databasePath);
    db.exec('PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; BEGIN IMMEDIATE');
    try {
        const { user_version: version } = db.prepare('PRAGMA user_version').get();
        if (version === 0) db.exec(
            'CREATE TABLE users (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, password_salt BLOB NOT NULL, password_hash BLOB NOT NULL, created_at INTEGER NOT NULL);' +
            'CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL);' +
            'CREATE INDEX sessions_expiration ON sessions(expires_at);' +
            'CREATE TABLE auth_attempts (bucket TEXT PRIMARY KEY, hits INTEGER NOT NULL, expires_at INTEGER NOT NULL);' +
            'CREATE INDEX auth_attempts_expiration ON auth_attempts(expires_at); PRAGMA user_version=1'
        );
        if (version <= 1) db.exec(
            "ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'student' CHECK(role IN ('student','manager'));" +
            'ALTER TABLE sessions ADD COLUMN last_seen_at INTEGER NOT NULL DEFAULT 0;' +
            'CREATE INDEX sessions_user ON sessions(user_id); PRAGMA user_version=2'
        );
        if (version <= 2) db.exec('ALTER TABLE users ADD COLUMN email_verified_at INTEGER;' + verificationSchema + 'PRAGMA user_version=3');
        if (version <= 3) db.exec(studySchema + 'PRAGMA user_version=4');
        if (version <= 4) db.exec('ALTER TABLE users ADD COLUMN avatar_icon TEXT; ALTER TABLE users ADD COLUMN avatar TEXT;' + resetSchema + 'PRAGMA user_version=5');
        if (version <= 5) db.exec(auditSchema + 'PRAGMA user_version=6');
        if (version <= 6) db.exec('ALTER TABLE users ADD COLUMN teacher_enabled INTEGER NOT NULL DEFAULT 0;' + loginLinkSchema + 'PRAGMA user_version=7');
        if (version <= 7) db.exec('ALTER TABLE users ADD COLUMN google_subject TEXT; CREATE UNIQUE INDEX users_google_subject ON users(google_subject); ALTER TABLE sessions ADD COLUMN teacher_mode INTEGER NOT NULL DEFAULT 0;' + sharedGameSchema + 'PRAGMA user_version=8');
        if (version <= 8) db.exec('ALTER TABLE email_verifications ADD COLUMN teacher_signup INTEGER NOT NULL DEFAULT 0; PRAGMA user_version=9');
        if (version <= 9) db.exec(classroomSchema + 'PRAGMA user_version=10');
        else if (version !== 10) throw new Error('Versão do banco do Estudyng incompatível.');
        db.exec('COMMIT');
    } catch (error) {
        db.exec('ROLLBACK');
        db.close();
        throw error;
    }

    const store = statements(sql => db.prepare(sql));
    function transaction(action) {
        db.exec('BEGIN IMMEDIATE');
        try {
            const result = action();
            db.exec('COMMIT');
            return result;
        } catch (error) {
            db.exec('ROLLBACK');
            throw error;
        }
    }
    function saveSession(userId, session) {
        store.removeExpired.run(session.now);
        store.addSession.run(session.digest, userId, session.expiresAt, session.now, Number(Boolean(session.teacher)));
        if (session.previousDigest) store.removeSession.run(session.previousDigest);
    }
    return {
        ...store,
        engine:'sqlite',
        databaseBytes:()=>db.prepare('SELECT page_count*page_size AS bytes FROM pragma_page_count(), pragma_page_size()').get().bytes,
        signInFromGoogle(fields, session) {
            return transaction(() => {
                const user=store.googleAccount.get(...fields);
                if (user) saveSession(user.id,session);
                return user;
            });
        },
        addAccount(fields, session, verification) {
            return transaction(() => {
                if (verification && store.consumeVerification.get(verification,Date.now())?.email!==fields[2]) return null;
                const user = store.addUser.get(...fields);
                if (user && session) saveSession(user.id, session);
                if (user) record(store,user.role==='manager'?'manager-created':'student-created',null,user.id);
                return user;
            });
        },
        replaceSession(userId, session, passwordHash, role) {
            return transaction(() => {
                if (!store.passwordState.get(userId,passwordHash)) return false;
                saveSession(userId, session);
                if (role==='manager') record(store,'manager-login',userId,userId);
                return true;
            });
        },
        resetPassword(digest, salt, hash) {
            return transaction(() => {
                const reset = store.consumeReset.get(digest,Date.now());
                if (!reset) return false;
                store.updatePassword.run(salt,hash,Date.now(),reset.user_id);
                store.removeUserSessions.run(reset.user_id);
                store.removeUserLoginLinks.run(reset.user_id);
                record(store,'password-reset',reset.user_id,reset.user_id);
                return true;
            });
        },
        signInFromLink(digest,session) {
            return transaction(()=>{
                const link=store.consumeLoginLink.get(digest,Date.now());
                const user=link&&store.loginLinkUser.get(link.user_id);
                if (user) saveSession(user.id,session);
                return user;
            });
        },
        manageStudent(action,actor,id,value) {
            return transaction(()=>{
                const student = action==='edit' ? store.editStudent.get(value,id) : action==='delete'
                    ? store.deleteStudent.get(id,value) : store.findStudent.get(id);
                if (!student) return false;
                if (action==='revoke') store.removeUserSessions.run(id);
                if (action==='delete') store.expireDeletedEmail.run(value);
                record(store,'student-'+action,actor,id);
                return true;
            });
        },
        record: (action,actor,target)=>record(store,action,actor,target),
        close: () => db.close()
    };
}

const postgresSchema = `
    CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
        password_salt BYTEA NOT NULL, password_hash BYTEA NOT NULL, created_at BIGINT NOT NULL,
        role TEXT NOT NULL DEFAULT 'student' CHECK(role IN ('student','manager'))
    );
    CREATE TABLE IF NOT EXISTS sessions (
        token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at BIGINT NOT NULL, last_seen_at BIGINT NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS sessions_expiration ON sessions(expires_at);
    CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
    CREATE TABLE IF NOT EXISTS auth_attempts (
        bucket TEXT PRIMARY KEY, hits INTEGER NOT NULL, expires_at BIGINT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS auth_attempts_expiration ON auth_attempts(expires_at);
    ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified_at BIGINT;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_icon TEXT;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar TEXT;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS teacher_enabled INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS google_subject TEXT;
    CREATE UNIQUE INDEX IF NOT EXISTS users_google_subject ON users(google_subject);
    ALTER TABLE sessions ADD COLUMN IF NOT EXISTS teacher_mode INTEGER NOT NULL DEFAULT 0;
    ${sharedGameSchema}
    ${classroomSchema}
    ${verificationSchema}
    ALTER TABLE email_verifications ADD COLUMN IF NOT EXISTS teacher_signup INTEGER NOT NULL DEFAULT 0;
    ${studySchema}
    ${resetSchema}
    ${auditSchema}
    ${loginLinkSchema}
`;

function postgresStatements(client) {
    return statements(sql => {
        let parameter = 0;
        const query = sql.replace(/\?/g, () => '$' + ++parameter);
        return {
            run: (...values) => client.query(query, values),
            get: async (...values) => (await client.query(query, values)).rows[0],
            all: async (...values) => (await client.query(query, values)).rows
        };
    });
}

export async function postgresAuthStore(connectionString) {
    const { Pool } = await import('pg');
    const url = new URL(connectionString);
    if (url.hostname.endsWith('.neon.tech')) url.searchParams.set('sslmode','verify-full');
    const pool = new Pool({ connectionString:url.href, max:3, connectionTimeoutMillis:10000, statement_timeout:10000 });
    pool.on('error', error => console.error('Conexão Postgres interrompida:',error.code ?? 'erro de conexão'));
    async function transaction(action) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            const value = await action(client);
            await client.query('COMMIT');
            return value;
        } catch (error) {
            await client.query('ROLLBACK').catch(() => {});
            throw error;
        } finally {
            client.release();
        }
    }

    try {
        await transaction(async client => {
            await client.query('SELECT pg_advisory_xact_lock(719230166)');
            await client.query(postgresSchema);
        });
    } catch (error) {
        await pool.end();
        throw error;
    }

    async function saveSession(store, userId, session) {
        await store.removeExpired.run(session.now);
        await store.addSession.run(session.digest, userId, session.expiresAt, session.now, Number(Boolean(session.teacher)));
        if (session.previousDigest) await store.removeSession.run(session.previousDigest);
    }

    const store = postgresStatements(pool);
    return {
        ...store,
        engine:'postgresql',
        databaseBytes:async()=>Number((await pool.query('SELECT pg_database_size(current_database()) AS bytes')).rows[0].bytes),
        signInFromGoogle: (fields,session)=>transaction(async client=>{
            const store=postgresStatements(client);
            const user=await store.googleAccount.get(...fields);
            if (user) await saveSession(store,user.id,session);
            return user;
        }),
        addAccount: (fields, session, verification) => transaction(async client => {
            const store = postgresStatements(client);
            if (verification && (await store.consumeVerification.get(verification,Date.now()))?.email!==fields[2]) return null;
            const user = await store.addUser.get(...fields);
            if (user && session) await saveSession(store,user.id,session);
            if (user) await record(store,user.role==='manager'?'manager-created':'student-created',null,user.id);
            return user;
        }),
        replaceSession: (userId, session, passwordHash, role) => transaction(async client => {
            const locked = await client.query('SELECT id FROM users WHERE id=$1 AND password_hash=$2 FOR UPDATE',[userId,passwordHash]);
            if (!locked.rowCount) return false;
            const store=postgresStatements(client);
            await saveSession(store,userId,session);
            if (role==='manager') await record(store,'manager-login',userId,userId);
            return true;
        }),
        resetPassword: (digest,salt,hash) => transaction(async client => {
            const store=postgresStatements(client);
            const reset=await store.findReset.get(digest,Date.now());
            if (!reset) return false;
            await client.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[reset.user_id]);
            if (!await store.consumeReset.get(digest,Date.now())) return false;
            await store.updatePassword.run(salt,hash,Date.now(),reset.user_id);
            await store.removeUserSessions.run(reset.user_id);
            await store.removeUserLoginLinks.run(reset.user_id);
            await record(store,'password-reset',reset.user_id,reset.user_id);
            return true;
        }),
        signInFromLink: (digest,session)=>transaction(async client=>{
            const lock=await client.query(`SELECT users.id FROM users JOIN login_links ON users.id=login_links.user_id
                WHERE login_links.token_hash=$1 AND login_links.expires_at>$2 AND users.role='student' FOR UPDATE OF users`,[digest,Date.now()]);
            if (!lock.rowCount) return;
            const store=postgresStatements(client);
            const link=await store.consumeLoginLink.get(digest,Date.now());
            const user=link&&await store.loginLinkUser.get(link.user_id);
            if (user) await saveSession(store,user.id,session);
            return user;
        }),
        manageStudent: (action,actor,id,value)=>transaction(async client=>{
            const store=postgresStatements(client);
            if (action==='revoke') {
                const locked=await client.query("SELECT id FROM users WHERE id=$1 AND role='student' FOR UPDATE",[id]);
                if (!locked.rowCount) return false;
                await store.removeUserSessions.run(id);
            } else if (action==='delete') {
                if (!await store.deleteStudent.get(id,value)) return false;
                await store.expireDeletedEmail.run(value);
            } else if (!await store.editStudent.get(value,id)) return false;
            await record(store,'student-'+action,actor,id);
            return true;
        }),
        record: (action,actor,target)=>record(store,action,actor,target),
        close: () => pool.end()
    };
}
