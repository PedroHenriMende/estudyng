import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import { promisify } from 'node:util';
import { sqliteAuthStore, postgresAuthStore } from './auth-store.mjs';
import { verificationMailer } from './email.mjs';

const cookieName = 'estudyng_session';
const sessionSeconds = 60 * 60 * 24 * 14;
const attemptWindow = 15 * 60 * 1000;
const onlineWindow = 2 * 60 * 1000;
const heartbeatInterval = 30 * 1000;
const pageSize = 30;
const dummySalt = randomBytes(16);
const deriveKey = promisify(scrypt);
const invalidCredentials = { status: 401, error: 'E-mail ou senha inválidos.' };
const invalidVerification = { status:400, error:'Link de confirmação inválido, expirado ou já usado. Solicite um novo e-mail.' };
const verificationLifetime = 30 * 60 * 1000;
const verificationCooldown = 60 * 1000;

function normalizeEmail(value) {
    return typeof value === 'string' ? value.trim().normalize('NFC').toLowerCase() : '';
}

function validEmail(email) {
    return email.length<=254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function sessionToken(req) {
    const pattern = /(?:^|;\s*)estudyng_session=([A-Za-z0-9_-]{43})(?:;|$)/;
    return req.headers.cookie?.match(pattern)?.[1];
}

function hashToken(token) {
    return createHash('sha256').update(token).digest('hex');
}

function clientIP(req) {
    const forwarded = req.headers['x-estudyng-client-ip'];
    if (process.env.ESTUDYNG_TRUST_PROXY === '1' && typeof forwarded === 'string' && isIP(forwarded)) return forwarded;
    return req.socket.remoteAddress ?? 'local';
}

async function hashPassword(password, salt) {
    return deriveKey(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 });
}

export function createAuth(databasePath, mailer = verificationMailer()) {
    return buildAuth(sqliteAuthStore(databasePath),mailer);
}

export async function createPostgresAuth(connectionString, mailer = verificationMailer()) {
    return buildAuth(await postgresAuthStore(connectionString),mailer);
}

function buildAuth(store, mailer) {
    async function limit(req, purpose, email) {
        const now = Date.now();
        const ip = clientIP(req);
        const byIp = purpose + ':ip:' + ip;
        const byEmail = purpose + ':account:' + ip + ':' + email;
        await store.expireAttempts.run(now);
        const withinIpLimit = await store.hit.get(byIp, now + attemptWindow, purpose === 'login' ? 30 : 6);
        if (!withinIpLimit || (purpose === 'login' && !await store.hit.get(byEmail, now + attemptWindow, 5))) {
            return { status: 429, error: 'Muitas tentativas. Aguarde até 15 minutos e tente novamente.' };
        }
        return null;
    }

    async function revoke(req) {
        const token = sessionToken(req);
        if (token) await store.removeSession.run(hashToken(token));
    }

    function newSession(req) {
        const now = Date.now();
        const token = randomBytes(32).toString('base64url');
        const previous = sessionToken(req);
        return { token, digest:hashToken(token), expiresAt:now + sessionSeconds * 1000, now,
            previousDigest:previous ? hashToken(previous) : undefined };
    }

    async function createAccount(body, role, req, verified) {
        const email = verified?.email ?? normalizeEmail(body.email);
        const name = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : '';
        const password = body.password;
        if (!validEmail(email)) {
            return { status: 400, error: 'Informe um e-mail válido.' };
        }
        if (name.length < 2 || name.length > 80 || /[\u0000-\u001f\u007f]/.test(name)) {
            return { status: 400, error: 'Informe um nome de 2 a 80 caracteres.' };
        }
        if (typeof password !== 'string' || password.length < 8 || password.length > 128 || !password.trim()) {
            return { status: 400, error: 'Use uma senha de 8 a 128 caracteres.' };
        }
        if (password !== body.confirmation) return { status: 400, error: 'As senhas precisam ser iguais.' };
        const blocked = req && await limit(req, 'register', email);
        if (blocked) return blocked;
        const salt = randomBytes(16);
        const hash = await hashPassword(password, salt);
        const session = req ? newSession(req) : undefined;
        const now = Date.now();
        const user = await store.addAccount([randomUUID(),name,email,salt,hash,now,role,verified ? now : null],session,verified?.digest);
        if (!user && verified) return invalidVerification;
        return user ? {user,token:session?.token} : {status:409,error:'Já existe uma conta com esse e-mail.'};
    }

    return {
        emailVerification: Boolean(mailer),
        close() { return store.close(); },
        async user(req) {
            const token = sessionToken(req);
            if (!token) return null;
            const now = Date.now();
            const hash = hashToken(token);
            const session = await store.findSession.get(hash, now);
            if (!session) return null;
            const { last_seen_at, ...user } = session;
            if (now - last_seen_at >= heartbeatInterval) await store.touchSession.run(now, hash, now, now-heartbeatInterval);
            return user;
        },
        async managerDashboard(requestedPage) {
            const now = Date.now();
            const onlineSince = now-onlineWindow;
            const stats = await store.accountStats.get(now, onlineSince, now);
            const totals = Object.fromEntries(Object.entries(stats).map(([key,value])=>[key,Number(value)]));
            const pages = Math.max(1, Math.ceil(totals.totalAccounts/pageSize));
            const page = Math.min(pages, Math.max(1, Number.isSafeInteger(requestedPage) ? requestedPage : 1));
            const accounts = (await store.accountPage.all(now, pageSize, (page-1)*pageSize)).map(account => ({
                ...account, createdAt:Number(account.createdAt), sessions:Number(account.sessions),
                lastSeenAt:account.lastSeenAt === null ? null : Number(account.lastSeenAt),
                online: (account.lastSeenAt ?? 0)>=onlineSince
            }));
            return { totals, accounts, page, pages };
        },
        revoke,
        async studyItems(userId, kind) {
            return (await store.studyItems.all(userId,kind)).map(row=>JSON.parse(row.payload));
        },
        async saveStudyItem(userId, kind, item, previous) {
            return Boolean(await store.saveStudyItem.get(userId,kind,item.id,JSON.stringify(item),Date.now(),previous));
        },
        async requestEmail(req, body) {
            if (!mailer?.available) return {status:503,error:'O envio de e-mail está indisponível. Tente novamente mais tarde.'};
            const email = normalizeEmail(body.email);
            if (!validEmail(email)) return {status:400,error:'Informe um e-mail válido.'};
            const blocked = await limit(req,'verification',email);
            if (blocked) return blocked;
            const now = Date.now();
            const addressLimit = await store.hit.get('verification:address:'+hashToken(email),now+2*verificationLifetime,4);
            if (!addressLimit || await store.findUser.get(email)) return {status:202};
            const token = randomBytes(32).toString('base64url');
            const digest = hashToken(token);
            await store.expireVerifications.run(now);
            const reserved = await store.saveVerification.get(email,digest,now+verificationLifetime,now,now-verificationCooldown);
            if (reserved) {
                try { await mailer.send(email,token); }
                catch {
                    await store.removeVerification.run(digest);
                    console.error('Não foi possível enviar a confirmação de e-mail.');
                    return {status:503,error:'Não foi possível enviar a confirmação. Tente novamente mais tarde.'};
                }
            }
            return {status:202};
        },
        async register(req, body) {
            if (!mailer && body.verificationToken===undefined) return createAccount(body,'student',req);
            const token = body.verificationToken;
            if (typeof token!=='string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) return invalidVerification;
            const digest = hashToken(token);
            const verified = await store.findVerification.get(digest,Date.now());
            if (!verified) return invalidVerification;
            return createAccount(body,'student',req,{email:verified.email,digest});
        },
        provisionManager(body) { return createAccount(body, 'manager'); },
        async login(req, body) {
            const email = normalizeEmail(body.email);
            const password = body.password;
            const role = body.role ?? 'student';
            if (role!=='student' && role!=='manager') return invalidCredentials;
            if (!email || email.length > 254 || typeof password !== 'string' || password.length > 128) return invalidCredentials;
            const blocked = await limit(req, 'login', email);
            if (blocked) return blocked;
            const user = await store.findUser.get(email);
            const hash = await hashPassword(password, user?.password_salt ?? dummySalt);
            if (!user || !timingSafeEqual(hash, Buffer.from(user.password_hash)) || user.role!==role) return invalidCredentials;
            await store.resetAttempts.run('login:account:' + clientIP(req) + ':' + email);
            const session = newSession(req);
            await store.replaceSession(user.id, session);
            return {user:{id:user.id,name:user.name,email:user.email,role:user.role},token:session.token};
        }
    };
}

export function sessionCookie(token, secure) {
    return cookieName + '=' + (token ?? '') + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + (token ? sessionSeconds : 0) +
        (secure ? '; Secure' : '');
}
