import { getDocument, GlobalWorkerOptions, OPS, PasswordResponses } from 'pdfjs-dist';
import type { PDFPageProxy } from 'pdfjs-dist';
import type { Worker } from 'tesseract.js';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { unzipSync } from 'fflate';

const maxFileBytes = 20 * 1024 * 1024;
const maxPages = 200;
const maxTextLength = 1_500_000;
const chunkLength = 850;
const imageOperators = new Set([
  OPS.paintImageXObject, OPS.paintImageXObjectRepeat, OPS.paintInlineImageXObject, OPS.paintInlineImageXObjectGroup,
  OPS.paintImageMaskXObject, OPS.paintImageMaskXObjectGroup, OPS.paintImageMaskXObjectRepeat
]);
const excludedWords = new Set('uma umas uns para por com sem fazer gere criar crie prepare questao questoes lista exercicio exercicios gabarito ensino ano sobre deste desse este esse isso assunto tema pdf apostila edital material baseada baseado base conteudo treino prova quero gostaria nivel turma explique estude explicacao mais menos resposta respostas use anexado anexo atividade'.split(' '));

type Passage = { page: number; text: string; terms: Set<string> };
export type StudyAttachment = { kind:'pdf'|'image'|'docx'; name: string; pageCount: number; ocrPages: number; passages: Passage[] };
export type StudyPdf = StudyAttachment & {kind:'pdf'};

function passagesFrom(text:string,page:number) {
  const passages:Passage[]=[];
  let offset=0;
  while(offset<text.length) {
    let end=Math.min(offset+chunkLength,text.length);
    const lastSpace=text.lastIndexOf(' ',end);
    if(end<text.length&&lastSpace>offset+chunkLength/2)end=lastSpace;
    const part=text.slice(offset,end).trim();
    if(part)passages.push({page,text:part,terms:termsOf(part)});
    offset=end;
  }
  return passages;
}

function termsOf(text: string) {
  const words = text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').match(/[\p{L}\p{N}]{3,}/gu) ?? [];
  return new Set(words.filter(word => !excludedWords.has(word)));
}

async function waitForOcr<T>(job: Promise<T>, signal: AbortSignal): Promise<T> {
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(90_000)]);
  let abort: () => void = () => {};
  try {
    return await Promise.race([job, new Promise<never>((_, reject) => {
      abort = () => reject(deadline.reason);
      if (deadline.aborted) abort();
      else deadline.addEventListener('abort', abort, {once:true});
    })]);
  } finally {
    deadline.removeEventListener('abort', abort);
  }
}

async function startOcr(signal: AbortSignal) {
  const {createWorker, OEM} = await import('tesseract.js');
  signal.throwIfAborted();
  const assets = new URL('ocr/', new URL(import.meta.env.BASE_URL, globalThis.location.href));
  const startup = new Promise<Worker>((resolve, reject) => {
    createWorker(['por','eng'], OEM.LSTM_ONLY, {
      workerPath:new URL('worker.min.js', assets).href,
      corePath:assets.href,
      langPath:assets.href,
      workerBlobURL:false,
      errorHandler:reject
    }).then(resolve, reject);
  });
  try {
    return await waitForOcr(startup, signal);
  } catch (error) {
    void startup.then(worker => worker.terminate()).catch(() => {});
    throw error;
  }
}

async function recognizePage(page: PDFPageProxy, worker: Worker, signal: AbortSignal) {
  const original = page.getViewport({scale:1});
  const scale = Math.min(2.6, Math.sqrt(4_000_000 / (original.width * original.height)),
    4096 / Math.max(original.width, original.height));
  const viewport = page.getViewport({scale});
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  try {
    const render = page.render({canvas, viewport, background:'#ffffff'});
    const cancel = () => render.cancel();
    signal.addEventListener('abort', cancel, {once:true});
    try {
      signal.throwIfAborted();
      await render.promise;
    } finally {
      signal.removeEventListener('abort', cancel);
    }
    signal.throwIfAborted();
    const {data} = await waitForOcr(worker.recognize(canvas), signal);
    return data.text.replace(/\s+/g, ' ').trim();
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

export async function readStudyPdf(file: File, signal: AbortSignal, onOcrPage: (page: number, total: number) => void): Promise<StudyPdf> {
  if (file.type!=='application/pdf'&&!file.name.toLowerCase().endsWith('.pdf')) throw new Error('Selecione um arquivo PDF.');
  if (file.size > maxFileBytes) throw new Error('O PDF pode ter até 20 MB.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  signal.throwIfAborted();
  if (!new TextDecoder().decode(bytes.subarray(0, 1024)).includes('%PDF-')) {
    throw new Error('O arquivo selecionado não é um PDF válido.');
  }
  GlobalWorkerOptions.workerSrc = workerUrl;
  const assets = new URL('pdf-data/',new URL(import.meta.env.BASE_URL,location.href));
  const task = getDocument({ data: bytes, enableXfa: false,
    cMapUrl:new URL('cmaps/',assets).href, standardFontDataUrl:new URL('standard_fonts/',assets).href,
    iccUrl:new URL('iccs/',assets).href, wasmUrl:new URL('wasm/',assets).href });
  let destruction:Promise<void>|undefined;
  const destroy=()=>{destruction??=task.destroy().catch(()=>{});return destruction;};
  const abort=()=>{void destroy();};
  signal.addEventListener('abort',abort,{once:true});
  let requiresPassword = false;
  let worker: Worker | undefined;
  task.onPassword = (resume: (value: Error) => void, reason: number) => {
    if (reason === PasswordResponses.NEED_PASSWORD || reason === PasswordResponses.INCORRECT_PASSWORD) {
      requiresPassword = true;
      resume(new Error('PDF protegido por senha.'));
    }
  };
  try {
    const document = await task.promise;
    if (document.numPages > maxPages) throw new Error('O PDF pode ter até 200 páginas.');
    let totalLength = 0;
    let ocrPages = 0;
    const passages: Passage[] = [];
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber++) {
      signal.throwIfAborted();
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      let text = content.items.flatMap(item => 'str' in item ? [item.str + (item.hasEOL ? '\n' : ' ')] : [])
        .join('').replace(/\s+/g, ' ').trim();
      if (text.replace(/[^\p{L}\p{N}]/gu, '').length < 60 &&
          (await page.getOperatorList()).fnArray.some(op => imageOperators.has(op) || (!text && op === OPS.constructPath))) {
        signal.throwIfAborted();
        onOcrPage(pageNumber, document.numPages);
        try {
          worker ??= await startOcr(signal);
          const recognized = await recognizePage(page, worker, signal);
          if (recognized.length > text.length && /\p{L}{2}/u.test(recognized)) {
            text = recognized;
            ocrPages++;
          }
        } catch {
          signal.throwIfAborted();
          throw new Error('O reconhecimento de texto falhou na página ' + pageNumber + '. Tente novamente ou envie um trecho menor do PDF.');
        }
      }
      page.cleanup();
      totalLength += text.length;
      if (totalLength > maxTextLength) throw new Error('O texto do PDF é muito longo. Envie apenas os capítulos que você quer estudar.');
      passages.push(...passagesFrom(text,pageNumber));
    }
    if (!passages.some(passage => /\p{L}{2}/u.test(passage.text))) {
      throw new Error('Não encontrei texto legível no PDF. Tente uma digitalização mais nítida ou cole suas anotações.');
    }
    return { kind:'pdf',name:file.name, pageCount:document.numPages, ocrPages, passages };
  } catch (error) {
    if (requiresPassword) throw new Error('O PDF está protegido por senha. Selecione uma cópia que possa ser aberta sem senha.');
    if (error instanceof Error && ['InvalidPDFException', 'MissingPDFException', 'UnknownErrorException'].includes(error.name)) {
      throw new Error('Não foi possível ler o PDF. Confira se ele abre normalmente e tente de novo.');
    }
    throw error;
  } finally {
    signal.removeEventListener('abort',abort);
    await Promise.all([destroy(),worker?.terminate().catch(()=>{})]);
  }
}

export async function readStudyAttachment(file:File,signal:AbortSignal,onOcrPage:(page:number,total:number)=>void):Promise<StudyAttachment> {
  if(file.size>maxFileBytes)throw new Error('O arquivo pode ter até 20 MB.');
  if(/\.pdf$/i.test(file.name)||file.type==='application/pdf')return readStudyPdf(file,signal,onOcrPage);
  let kind:'image'|'docx';
  let text:string;
  if(/\.docx$/i.test(file.name)) {
    kind='docx';
    try {
      const bytes=new Uint8Array(await file.arrayBuffer());
      signal.throwIfAborted();
      const path='word/document.xml';
      const extracted=unzipSync(bytes,{filter:entry=>entry.name===path&&entry.originalSize<=5_000_000})[path];
      if(!extracted)throw new Error();
      const xml=new TextDecoder().decode(extracted);
      if(/<!DOCTYPE/i.test(xml))throw new Error();
      const book=new DOMParser().parseFromString(xml,'application/xml');
      const namespace=book.documentElement.namespaceURI;
      if(book.documentElement.localName!=='document'||!namespace)throw new Error();
      text=Array.from(book.getElementsByTagNameNS(namespace,'p'),paragraph=>
        Array.from(paragraph.getElementsByTagNameNS(namespace,'t'),run=>run.textContent).join('')).join('\n');
    } catch {
      signal.throwIfAborted();
      throw new Error('Não foi possível ler o DOCX. Confira se é um documento do Word válido.');
    }
  } else if(/^image\/(?:png|jpeg|webp)$/i.test(file.type)||/\.(?:png|jpe?g|webp)$/i.test(file.name)) {
    kind='image';
    const bitmap=await createImageBitmap(file).catch(()=>{throw new Error('Não foi possível abrir a imagem. Use PNG, JPEG ou WebP.');});
    const canvas=document.createElement('canvas');
    let worker:Worker|undefined;
    try {
      signal.throwIfAborted();
      const scale=Math.min(1,Math.sqrt(4_000_000/(bitmap.width*bitmap.height)),4096/Math.max(bitmap.width,bitmap.height));
      canvas.width=Math.max(1,Math.floor(bitmap.width*scale));
      canvas.height=Math.max(1,Math.floor(bitmap.height*scale));
      const context=canvas.getContext('2d');
      if(!context)throw new Error('Não foi possível preparar a imagem.');
      context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);
      context.drawImage(bitmap,0,0,canvas.width,canvas.height);
      onOcrPage(1,1);
      worker=await startOcr(signal);
      const {data}=await waitForOcr(worker.recognize(canvas),signal);
      text=data.text;
    } catch {
      signal.throwIfAborted();
      throw new Error('Não foi possível reconhecer o texto da imagem. Tente uma captura mais nítida.');
    } finally {
      bitmap.close();canvas.width=0;canvas.height=0;
      await worker?.terminate().catch(()=>{});
    }
  } else throw new Error('Use PDF, DOCX ou uma imagem PNG, JPEG ou WebP.');
  signal.throwIfAborted();
  if(text.length>maxTextLength)throw new Error('O texto é muito longo. Envie apenas o trecho que quer estudar.');
  if(!/\p{L}{2}/u.test(text))throw new Error('Não encontrei texto legível no arquivo. Tente outro arquivo ou cole suas anotações.');
  return {kind,name:file.name,pageCount:1,ocrPages:kind==='image'?1:0,passages:passagesFrom(text.replace(/\s+/g,' ').trim(),1)};
}

export function pdfContext(pdf: StudyAttachment, prompt: string, recentTopic = '') {
  const query = termsOf(prompt);
  const weights = [...(query.size ? query : termsOf(recentTopic))].map(term => {
    const occurrence = pdf.passages.filter(passage => passage.terms.has(term)).length;
    return { term, weight:Math.log(1 + pdf.passages.length / (1 + occurrence)) };
  });
  const ranked = pdf.passages.map((passage, index) => ({
    passage, index,
    score:weights.reduce((total, item) => total + (passage.terms.has(item.term) ? item.weight : 0), 0)
  }));
  const limit = Math.min(6, ranked.length);
  const matches = ranked.filter(item => item.score > 0).sort((a, b) => b.score - a.score);
  const selected = matches.length ? matches.slice(0, limit) :
    Array.from({length:limit}, (_, index) => ranked[Math.floor(index * ranked.length / limit)]);
  return {
    kind:pdf.kind,
    name:pdf.name.slice(0, 160),
    passages:selected.sort((a, b) => a.index - b.index).map(({passage}) => ({page:passage.page, text:passage.text}))
  };
}
