export function verificationMailer(env = process.env) {
    const key = env.BREVO_API_KEY?.trim();
    const from = env.ESTUDYNG_EMAIL_FROM?.trim();
    const origin = env.ESTUDYNG_PUBLIC_ORIGIN?.trim();
    if (!key && !from && !origin) return undefined;

    let publicUrl;
    try { publicUrl = new URL(origin); } catch { /* A configuração pode estar incompleta. */ }
    const configured = key && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(from ?? '') &&
        publicUrl?.origin === origin && (publicUrl.protocol === 'https:' ||
            (publicUrl.protocol === 'http:' && ['127.0.0.1','localhost'].includes(publicUrl.hostname)));
    if (!configured) return { available:false };

    return {
        available:true,
        async send(email, token) {
            const url = origin + '/#/cadastro?confirmar=' + token;
            const response = await fetch('https://api.brevo.com/v3/smtp/email',{
                method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
                headers:{'api-key':key,'content-type':'application/json',accept:'application/json'},
                body:JSON.stringify({
                    sender:{name:'Estudyng',email:from},to:[{email}],subject:'Confirme seu e-mail no Estudyng',
                    textContent:'Abra este link para confirmar seu e-mail e escolher sua senha no Estudyng:\n\n' + url +
                        '\n\nO link expira em 30 minutos e só pode ser usado uma vez. Se você não fez este pedido, ignore a mensagem.'
                })
            });
            if (!response.ok) throw new Error('Brevo HTTP ' + response.status);
        }
    };
}
