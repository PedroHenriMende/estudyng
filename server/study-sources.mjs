const headers = { 'User-Agent':'Estudyng/1.0 (https://estudyng.onrender.com/)', Accept:'application/json' };

async function getJson(endpoint, params, requestSignal) {
    const url = new URL(endpoint);
    url.search = new URLSearchParams(params);
    try {
        const timeout=AbortSignal.timeout(8500);
        const response = await fetch(url, {headers, redirect:'error', signal:requestSignal ? AbortSignal.any([requestSignal,timeout]) : timeout});
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return await response.json();
    } catch (error) {
        if (process.env.ESTUDYNG_CLOUD === '1' && !requestSignal?.aborted) {
            const reason = error.message.startsWith('HTTP ') ? error.message : error.cause?.code ?? error.name;
            console.warn('Busca de fontes:', url.hostname, reason);
        }
        throw error;
    }
}

function plainText(text, length) {
    return typeof text === 'string'
        ? text.replace(/<[^>]*>/g, ' ').replace(/&(?:amp|quot|lt|gt|nbsp|#39);/g, entity =>
            ({'&amp;':'&','&quot;':'"','&lt;':'<','&gt;':'>','&nbsp;':' ','&#39;':"'"})[entity]
        ).replace(/\s+/g, ' ').trim().slice(0,length)
        : '';
}

export async function findStudySources(query, signal) {
    const [wiki, crossref] = await Promise.allSettled([
        getJson('https://pt.wikipedia.org/w/api.php', {action:'query',list:'search',srsearch:query,srlimit:'3',srnamespace:'0',format:'json'},signal),
        getJson('https://api.crossref.org/works', {'query.bibliographic':query,rows:'3',select:'DOI,title,container-title,published'},signal)
    ]);
    const pages = wiki.status === 'fulfilled' ? wiki.value?.query?.search : null;
    const articles = crossref.status === 'fulfilled' ? crossref.value?.message?.items : null;
    const results = [];
    for (const page of Array.isArray(pages) ? pages.slice(0,3) : []) {
        const title = plainText(page?.title,160);
        if (title && Number.isSafeInteger(page.pageid) && page.pageid > 0) {
            results.push({title, url:'https://pt.wikipedia.org/?curid='+page.pageid, provider:'Wikipédia', excerpt:plainText(page.snippet,230)});
        }
    }
    for (const article of Array.isArray(articles) ? articles.slice(0,3) : []) {
        const title = plainText(article?.title?.[0],160);
        if (title && typeof article.DOI === 'string' && /^10\.\d{4,9}\/[\x21-\x7e]{1,200}$/i.test(article.DOI)) {
            const year = article.published?.['date-parts']?.[0]?.[0];
            const excerpt = [plainText(article['container-title']?.[0],145), Number.isInteger(year) ? year : ''].filter(Boolean).join(' · ');
            results.push({title, url:'https://doi.org/'+article.DOI.split('/').map(encodeURIComponent).join('/'), provider:'Crossref', excerpt});
        }
    }
    return { results, incomplete:!Array.isArray(pages) || !Array.isArray(articles) };
}
