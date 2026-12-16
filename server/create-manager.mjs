import { createAuth, createPostgresAuth } from './auth.mjs';

try {
    const chunks = [];
    let size = 0;
    for await (const chunk of process.stdin) {
        size += chunk.length;
        if (size > 8192) throw new Error('Os dados de cadastro são grandes demais.');
        chunks.push(chunk);
    }
    const profile = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    const auth = process.env.DATABASE_URL && !process.argv[2]
        ? await createPostgresAuth(process.env.DATABASE_URL)
        : createAuth(process.argv[2]);
    try {
        const result = await auth.provisionManager(profile);
        if (result.error) {
            console.log(JSON.stringify({ error:result.error }));
            process.exitCode=1;
        } else {
            console.log(JSON.stringify({ user:result.user }));
        }
    } finally { await auth.close(); }
} catch {
    console.log(JSON.stringify({ error:'Não foi possível criar a conta de gerente.' }));
    process.exitCode=1;
}
