import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { sessionCookie } from './auth.mjs';

export function googleLogin(env=process.env) {
    const id=env.GOOGLE_OAUTH_CLIENT_ID?.trim();
    const secret=env.GOOGLE_OAUTH_CLIENT_SECRET?.trim();
    const origin=env.ESTUDYNG_PUBLIC_ORIGIN?.trim();
    if (!id || !secret || !origin || URL.parse(origin)?.origin!==origin || !origin.startsWith('https://')) return null;
    const redirectUri=origin+'/api/auth/google/callback';
    const cookieName='__Host-estudyng_google';
    const cookie=(value,age)=>`${cookieName}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
    const nonce=()=>randomBytes(32).toString('base64url');
    const googleURL=(base,params)=>base+'?'+new URLSearchParams(params);
    return async function handle(req,res,url,auth) {
        if (req.method!=='GET') return false;
        res.setHeader('Cache-Control','no-store');
        res.setHeader('Referrer-Policy','no-referrer');
        if (url.pathname==='/api/auth/google') {
            const state=nonce(), verifier=nonce(), teacher=url.searchParams.get('access')==='teacher';
            const challenge=createHash('sha256').update(verifier).digest('base64url');
            const target=googleURL('https://accounts.google.com/o/oauth2/v2/auth',{
                client_id:id,redirect_uri:redirectUri,response_type:'code',scope:'openid email profile',state,
                code_challenge:challenge,code_challenge_method:'S256',prompt:'select_account'
            });
            res.writeHead(302,{Location:target,'Set-Cookie':cookie(`${state}.${verifier}.${Number(teacher)}`,600)}).end();
            return true;
        }
        const pending=req.headers.cookie?.match(/(?:^|;\s*)__Host-estudyng_google=([\w-]{43})\.([\w-]{43})\.([01])(?:;|$)/);
        const teacher=pending?.[3]==='1';
        const loginPath=teacher?'professor/entrar':'entrar';
        let target=`/#/${loginPath}?google=failed`, session=null;
        const code=url.searchParams.get('code'), state=url.searchParams.get('state');
        if (pending && code && state && /^[\w-]{43}$/.test(state) && timingSafeEqual(Buffer.from(state),Buffer.from(pending[1]))) {
            try {
                const token=await fetch('https://oauth2.googleapis.com/token',{
                    method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
                    body:new URLSearchParams({client_id:id,client_secret:secret,redirect_uri:redirectUri,
                        grant_type:'authorization_code',code,code_verifier:pending[2]})
                });
                if (!token.ok) throw new Error('Google token exchange failed');
                const {access_token:accessToken}=await token.json();
                if (typeof accessToken!=='string') throw new Error('Missing Google access token');
                const profile=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{
                    headers:{Authorization:'Bearer '+accessToken},redirect:'error',signal:AbortSignal.timeout(10000)
                });
                if (!profile.ok) throw new Error('Google userinfo failed');
                const identity=await profile.json();
                if (identity.email_verified===true && typeof identity.email==='string' && /@gmail\.com$/i.test(identity.email)) {
                    const result=await auth.googleLogin(req,identity,teacher);
                    if (result.token) {
                        session=sessionCookie(result.token,true);
                        target=teacher?'/#/professor':'/#/dashboard';
                    }
                }
            } catch { console.error('Não foi possível concluir o login com Google.'); }
        }
        const cookies=[cookie('',0)];
        if (session) cookies.push(session);
        res.writeHead(302,{Location:target,'Set-Cookie':cookies}).end();
        return true;
    };
}
