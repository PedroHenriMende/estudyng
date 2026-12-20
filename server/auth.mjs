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
const classroomLifetime = 4 * 60 * 60 * 1000;
const dummySalt = randomBytes(16);
const deriveKey = promisify(scrypt);

function classroomDetails(row) {
    return row?{code:row.code,deck:JSON.parse(row.payload),index:row.slide_index,
        revision:row.revision,expiresAt:Number(row.expires_at)}:null;
}
const invalidCredentials = { status: 401, error: 'E-mail ou senha inválidos.' };
const invalidVerification = { status:400, error:'Link de confirmação inválido, expirado ou já usado. Solicite um novo e-mail.' };
const verificationLifetime = 30 * 60 * 1000;
const verificationCooldown = 60 * 1000;
const invalidReset = {status:400,error:'Link inválido, expirado ou já usado. Solicite outro link.'};
const avatarIcons = new Set(['sparkles','book','rocket','planet','leaf','gamepad']);

function accountDetails({id,name,email,role,avatar_icon,avatar,teacher_enabled,teacher_mode}) {
    return {id,name,email,role,...(avatar_icon && {avatarIcon:avatar_icon}),...(avatar && {avatar}),
        ...(teacher_enabled && {teacherEnabled:true}),...(teacher_mode && {teacherMode:true})};
}

function validAvatar(avatar) {
    if (avatar === null) return true;
    const prefix='data:image/jpeg;base64,';
    if (typeof avatar!=='string'||!avatar.startsWith(prefix)||avatar.length>64000) return false;
    const base64=avatar.slice(prefix.length);
    const bytes=Buffer.from(base64,'base64');
    return bytes.length>4 && bytes.toString('base64')===base64 && bytes[0]===255 && bytes[1]===216 &&
        bytes[2]===255 && bytes.at(-2)===255 && bytes.at(-1)===217;
}

function normalizeName(value) {
    return typeof value==='string'?value.trim().replace(/\s+/g,' '):'';
}

function validName(name) {
    return name.length>=2 && name.length<=80 && !/[\u0000-\u001f\u007f]/.test(name);
}

function passwordError(password,confirmation) {
    if (typeof password!=='string'||password.length<8||password.length>128||!password.trim())
        return {status:400,error:'Use uma senha de 8 a 128 caracteres.'};
    if (password!==confirmation) return {status:400,error:'As senhas precisam ser iguais.'};
    return null;
}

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
    const requireVerifiedEmail=Boolean(mailer)||process.env.ESTUDYNG_CLOUD==='1';
    const gmailOnly=process.env.ESTUDYNG_CLOUD==='1';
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

    function newSession(req, teacher=false) {
        const now = Date.now();
        const token = randomBytes(32).toString('base64url');
        const previous = sessionToken(req);
        return { token, digest:hashToken(token), expiresAt:now + sessionSeconds * 1000, now, teacher,
            previousDigest:previous ? hashToken(previous) : undefined };
    }

    async function createAccount(body, role, req, verified, teacher=false) {
        const email = verified?.email ?? normalizeEmail(body.email);
        const name = normalizeName(body.name);
        const password = body.password;
        if (!validEmail(email) || (gmailOnly && role==='student' && !email.endsWith('@gmail.com'))) {
            return { status: 400, error: gmailOnly&&role==='student'?'Use um endereço @gmail.com válido.':'Informe um e-mail válido.' };
        }
        if (!validName(name)) {
            return { status: 400, error: 'Informe um nome de 2 a 80 caracteres.' };
        }
        const malformed=passwordError(password,body.confirmation);
        if (malformed) return malformed;
        const blocked = req && await limit(req, 'register', email);
        if (blocked) return blocked;
        const salt = randomBytes(16);
        const hash = await hashPassword(password, salt);
        const session = req ? newSession(req,teacher) : undefined;
        const now = Date.now();
        const user = await store.addAccount([randomUUID(),name,email,salt,hash,now,role,verified ? now : null,Number(teacher)],session,verified?.digest);
        if (!user && verified) return invalidVerification;
        return user ? {user:accountDetails({...user,teacher_mode:teacher}),token:session?.token} : {status:409,error:'Já existe uma conta com esse e-mail.'};
    }

    return {
        emailVerification: requireVerifiedEmail,
        passwordRecovery: Boolean(mailer?.available && mailer.sendReset),
        emailLogin: Boolean(mailer?.available && mailer.sendLogin),
        async purgeUnverified() {
            const now=Date.now();
            await store.expireVerifications.run(now);
            if (mailer?.available) await store.expireEmptyAccounts.run(now-30*86400000);
        },
        close() { return store.close(); },
        async user(req) {
            const token = sessionToken(req);
            if (!token) return null;
            const now = Date.now();
            const hash = hashToken(token);
            const session = await store.findSession.get(hash, now);
            if (!session || (requireVerifiedEmail && session.role==='student' && !session.email_verified_at) ||
                Boolean(session.teacher_enabled)!==Boolean(session.teacher_mode)) return null;
            if (now - session.last_seen_at >= heartbeatInterval) await store.touchSession.run(now, hash, now, now-heartbeatInterval);
            return accountDetails(session);
        },
        async updateProfile(userId, {name,avatarIcon,avatar}) {
            const displayName=normalizeName(name);
            if (!validName(displayName)) return {status:400,error:'Informe um nome de 2 a 80 caracteres.'};
            if (!(avatarIcon===null || avatarIcons.has(avatarIcon)) || !validAvatar(avatar))
                return {status:400,error:'Escolha um ícone ou uma imagem de perfil válida.'};
            const row=await store.updateProfile.get(displayName,avatarIcon,avatar,userId);
            return row ? {status:200,user:accountDetails(row)} : {status:401,error:'Entre para continuar.'};
        },
        async googleLogin(req,{email:address,name:displayName,sub},teacher) {
            const email=normalizeEmail(address), name=normalizeName(displayName).slice(0,80);
            if (!validEmail(email) || typeof sub!=='string' || !/^[A-Za-z0-9_-]{1,255}$/.test(sub)) return invalidCredentials;
            const session=newSession(req,teacher);
            let user;
            try {
                user=await store.signInFromGoogle([randomUUID(),validName(name)?name:'Estudante',email,randomBytes(16),randomBytes(64),session.now,session.now,sub,Number(teacher)],session);
            } catch (error) {
                if (error.code!=='23505' && error.errcode!==2067) throw error;
            }
            return user?{user:accountDetails({...user,teacher_mode:teacher}),token:session.token}:invalidCredentials;
        },
        async shareGame(userId,itemId) {
            const item=await store.studyItem.get(userId,'materials',itemId);
            if (!item || JSON.parse(item.payload).kind!=='game') return;
            const code=randomBytes(12).toString('base64url');
            const row=await store.addSharedGame.get(code,userId,itemId,item.payload);
            return row?.code;
        },
        async sharedGame(code) {
            const row=await store.sharedGame.get(code);
            return row?JSON.parse(row.payload):null;
        },
        async hostedClassroom(userId) {
            return classroomDetails(await store.hostedClassroom.get(userId,Date.now()));
        },
        async startClassroom(userId,itemId,slideIndex) {
            const row=await store.studyItem.get(userId,'materials',itemId);
            const deck=row&&JSON.parse(row.payload);
            if(deck?.kind!=='slides'||!deck.sections?.length||slideIndex>=deck.sections.length)return {status:404};
            const now=Date.now(),code=randomBytes(16).toString('base64url');
            const room=await store.startClassroom.get(userId,code,JSON.stringify(deck),deck.sections.length,slideIndex,now+classroomLifetime,now);
            return room?{status:201,room:classroomDetails(room)}:{status:409};
        },
        async moveClassroom(userId,code,index,revision) {
            return classroomDetails(await store.moveClassroom.get(index,userId,code,revision,Date.now(),index));
        },
        async liveClassroom(code) {
            return classroomDetails(await store.liveClassroom.get(code,Date.now()));
        },
        async closeClassroom(userId,code) {
            return Boolean(await store.closeClassroom.get(userId,code));
        },
        async purgeClassrooms() {
            await store.expireClassrooms.run(Date.now());
        },
        async managerDashboard(requestedPage, search='') {
            const now = Date.now();
            const onlineSince = now-onlineWindow;
            const stats = await store.accountStats.get(now, onlineSince, now);
            const totals = Object.fromEntries(Object.entries(stats).map(([key,value])=>[key,Number(value)]));
            const query='%'+search.trim().toLowerCase().slice(0,100).replace(/[!%_]/g,'!$&')+'%';
            const matches=search.trim() ? Number((await store.matchingAccounts.get(query,query)).total) : totals.totalAccounts;
            const pages = Math.max(1, Math.ceil(matches/pageSize));
            const page = Math.min(pages, Math.max(1, Number.isSafeInteger(requestedPage) ? requestedPage : 1));
            const accounts = (await store.accountPage.all(now, query, query, pageSize, (page-1)*pageSize)).map(account => ({
                ...account, teacherEnabled:Boolean(account.teacherEnabled),createdAt:Number(account.createdAt), sessions:Number(account.sessions),
                lastSeenAt:account.lastSeenAt === null ? null : Number(account.lastSeenAt),
                online: (account.lastSeenAt ?? 0)>=onlineSince
            }));
            return { totals, accounts, page, pages };
        },
        async managerAudit(requestedPage) {
            const total=Number((await store.auditTotal.get()).total);
            const pages=Math.max(1,Math.ceil(total/pageSize));
            const page=Math.min(pages,Math.max(1,Number.isSafeInteger(requestedPage)?requestedPage:1));
            const events=(await store.auditPage.all(pageSize,(page-1)*pageSize)).map(event=>({...event,createdAt:Number(event.createdAt)}));
            return {events,page,pages};
        },
        async databaseHealth() {
            const start=performance.now();
            const row=await store.dbSummary.get();
            const bytes=await Promise.resolve().then(()=>store.databaseBytes()).catch(()=>null);
            return {engine:store.engine,latencyMs:Math.round(performance.now()-start),bytes:Number.isFinite(bytes)?bytes:null,
                counts:Object.fromEntries(Object.entries(row).map(([key,value])=>[key,Number(value)]))};
        },
        async manageStudent(actor, action, {id,name,confirmation}) {
            if (typeof id!=='string'||! /^[a-f0-9-]{36}$/i.test(id)) return {status:400,error:'Identificação de conta inválida.'};
            const normalized=action==='edit'?normalizeName(name):normalizeEmail(confirmation);
            if (action==='edit'&&!validName(normalized)) return {status:400,error:'Informe um nome de 2 a 80 caracteres.'};
            if (action==='delete'&&!validEmail(normalized)) return {status:400,error:'Digite o e-mail da conta para confirmar.'};
            return await store.manageStudent(action,actor,id,normalized) ? {status:200}
                : {status:404,error:'Conta de aluno indisponível ou confirmação incorreta.'};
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
            const teacher=body.role==='teacher';
            if (!validEmail(email) || (gmailOnly&&!email.endsWith('@gmail.com'))) return {status:400,error:gmailOnly?'Use um endereço @gmail.com válido.':'Informe um e-mail válido.'};
            const blocked = await limit(req,'verification',email);
            if (blocked) return blocked;
            const now = Date.now();
            const addressLimit = await store.hit.get('verification:address:'+hashToken(email),now+2*verificationLifetime,4);
            if (!addressLimit || await store.findUser.get(email)) return {status:202};
            const token = randomBytes(32).toString('base64url');
            const digest = hashToken(token);
            await store.expireVerifications.run(now);
            const reserved = await store.saveVerification.get(email,digest,now+verificationLifetime,now,Number(teacher),now-verificationCooldown);
            if (reserved) {
                try { await mailer.send(email,token,teacher); }
                catch {
                    await store.removeVerification.run(digest);
                    console.error('Não foi possível enviar a confirmação de e-mail.');
                    return {status:503,error:'Não foi possível enviar a confirmação. Tente novamente mais tarde.'};
                }
            }
            return {status:202};
        },
        async register(req, body) {
            if (!requireVerifiedEmail && body.verificationToken===undefined) return createAccount(body,'student',req,undefined,body.role==='teacher');
            const token = body.verificationToken;
            if (typeof token!=='string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) return invalidVerification;
            const digest = hashToken(token);
            const verified = await store.findVerification.get(digest,Date.now());
            if (!verified) return invalidVerification;
            return createAccount(body,'student',req,{email:verified.email,digest},Boolean(verified.teacher_signup));
        },
        async requestReset(req, body) {
            if (!mailer?.available || !mailer.sendReset) return {status:503,error:'A recuperação por e-mail está indisponível.'};
            const email=normalizeEmail(body.email);
            if (!validEmail(email)) return {status:400,error:'Informe um e-mail válido.'};
            const blocked=await limit(req,'password-reset-request',email);
            if (blocked) return blocked;
            const now=Date.now();
            const allowed=await store.hit.get('password-reset:address:'+hashToken(email),now+2*verificationLifetime,4);
            const account=await store.accountId.get(email);
            if (allowed && account) {
                const token=randomBytes(32).toString('base64url');
                const digest=hashToken(token);
                await store.expireResets.run(now);
                const reserved=await store.reserveReset.get(account.id,digest,now+verificationLifetime,now,now-verificationCooldown);
                if (reserved) void Promise.resolve().then(()=>mailer.sendReset(email,token,account.teacher_enabled?'teacher':account.role)).catch(async()=>{
                    console.error('Não foi possível enviar o e-mail de recuperação.');
                    await store.removeReset.run(digest);
                }).catch(()=>console.error('Não foi possível limpar o link de recuperação.'));
            }
            return {status:202};
        },
        async requestLoginLink(req,{email:value}) {
            if(!mailer?.available||!mailer.sendLogin)return {status:503,error:'O acesso por e-mail está indisponível.'};
            const email=normalizeEmail(value);
            if(!validEmail(email))return {status:400,error:'Informe um e-mail válido.'};
            const blocked=await limit(req,'email-login-request',email);
            if(blocked)return blocked;
            const now=Date.now();
            const allowed=await store.hit.get('email-login:address:'+hashToken(email),now+2*verificationLifetime,4);
            const account=await store.accountId.get(email);
            if(allowed&&account?.role==='student'&&!account.teacher_enabled&&account.email_verified_at) {
                const token=randomBytes(32).toString('base64url'),digest=hashToken(token);
                await store.expireLoginLinks.run(now);
                const reserved=await store.reserveLoginLink.get(account.id,digest,now+verificationLifetime,now,now-verificationCooldown);
                if(reserved)void Promise.resolve().then(()=>mailer.sendLogin(email,token)).catch(async()=>{
                    console.error('Não foi possível enviar o link de acesso.');await store.removeLoginLink.run(digest);
                }).catch(()=>console.error('Não foi possível limpar o link de acesso.'));
            }
            return {status:202};
        },
        async loginLink(req,{token}) {
            const blocked=await limit(req,'email-login-use','');
            if(blocked)return blocked;
            if(typeof token!=='string'||! /^[A-Za-z0-9_-]{43}$/.test(token))return invalidReset;
            const session=newSession(req);
            const user=await store.signInFromLink(hashToken(token),session);
            return user?{user:accountDetails(user),token:session.token}:invalidReset;
        },
        async resetPassword(req, {token,password,confirmation}) {
            const blocked=await limit(req,'password-reset-use','');
            if (blocked) return blocked;
            const malformed=passwordError(password,confirmation);
            if (malformed) return malformed;
            if (typeof token!=='string'||! /^[A-Za-z0-9_-]{43}$/.test(token)) return invalidReset;
            const digest=hashToken(token);
            if (!await store.findReset.get(digest,Date.now())) return invalidReset;
            const salt=randomBytes(16);
            const hash=await hashPassword(password,salt);
            return await store.resetPassword(digest,salt,hash) ? {status:200} : invalidReset;
        },
        provisionManager(body) { return createAccount(body, 'manager'); },
        async ensureManager(value) {
            const email=normalizeEmail(value);
            if (!validEmail(email) || !mailer?.available || !mailer.sendReset) return false;
            const existing=await store.accountId.get(email);
            if (existing) return existing.role==='manager';
            const password=randomBytes(32).toString('base64url');
            await createAccount({email,name:'Gerência Estudyng',password,confirmation:password},'manager');
            return (await store.accountId.get(email))?.role==='manager';
        },
        async login(req, body) {
            const email = normalizeEmail(body.email);
            const password = body.password;
            const teacher=body.role==='teacher';
            const role = teacher?'student':body.role ?? 'student';
            if (role!=='student' && role!=='manager') return invalidCredentials;
            if (!email || email.length > 254 || typeof password !== 'string' || password.length > 128) return invalidCredentials;
            const blocked = await limit(req, 'login', email);
            if (blocked) return blocked;
            const user = await store.findUser.get(email);
            const hash = await hashPassword(password, user?.password_salt ?? dummySalt);
            if (!user || !timingSafeEqual(hash, Buffer.from(user.password_hash)) || user.role!==role || Boolean(user.teacher_enabled)!==teacher) {
                if(role==='manager') await store.record('manager-login-failed',null,user?.role==='manager'?user.id:null);
                return invalidCredentials;
            }
            if (requireVerifiedEmail && role==='student' && !user.email_verified_at) return {status:403,error:'Confirme seu e-mail por meio da opção Esqueci minha senha.'};
            await store.resetAttempts.run('login:account:' + clientIP(req) + ':' + email);
            const session = newSession(req,teacher);
            if (!await store.replaceSession(user.id,session,user.password_hash,role)) return invalidCredentials;
            return {user:accountDetails({...user,teacher_mode:teacher}),token:session.token};
        }
    };
}

export function sessionCookie(token, secure) {
    return cookieName + '=' + (token ?? '') + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + (token ? sessionSeconds : 0) +
        (secure ? '; Secure' : '');
}
