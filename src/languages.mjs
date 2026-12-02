// Idiomas do Jornal da Queda: texto marcado, regras de quem pode escrever/ler e renderização em linha dupla.
// Marcação (texto puro, sobrevive a Journal, chat e diário): [lang=draconic]texto traduzido[/lang]
// O que fica entre as marcas é o texto legível (a tradução). Quem não entende o idioma vê só a escrita
// do idioma (glifos); quem entende vê a escrita e, logo abaixo, a tradução.
import {e} from './escape.mjs';

export const COMMON='common';
export const LANG_PATTERN='\\[lang=([a-z0-9_-]{1,32})\\]([\\s\\S]*?)\\[\\/lang\\]';
const tagRegex=()=>new RegExp(LANG_PATTERN,'gi');

// Faixas Unicode usadas como "escrita" de cada idioma. Sem depender de fontes instaladas pelo módulo.
const SCRIPTS={
  abyssal:[[0x1681,0x169A]],            // Ogham
  anuri:[[0x1401,0x1450]],              // Sílabas aborígenes canadenses
  bo:[[0x2D30,0x2D65]],                 // Tifinague
  celestial:[[0x0531,0x0556]],          // Armênio
  draconic:[[0x16A0,0x16EA]],           // Rúnico
  toranio:[[0x10A0,0x10C5]],            // Georgiano
  elvish:[[0x1200,0x1248]],             // Etíope
  kia:[[0x0780,0x07A5]],                // Thaana
  kishi:[[0x13A0,0x13F4]],              // Cherokee
  vampy:[[0x0D05,0x0D39]]               // Malaiala
};
const FALLBACK_SCRIPT=[[0x16A0,0x16EA]];
const LATIN_SYLLABLES=['ka','zu','ri','vo','na','el','dra','mo','shi','tha','ur','be','lo','xa','ith','qu'];

export const normalizeLanguageId=value=>String(value??'').trim().toLowerCase();
export const isTagged=text=>tagRegex().test(String(text??''));

export function parseSegments(text){
  const source=String(text??''),segments=[],regex=tagRegex();let last=0,match;
  while((match=regex.exec(source))){
    if(match.index>last)segments.push({type:'text',text:source.slice(last,match.index)});
    segments.push({type:'lang',lang:normalizeLanguageId(match[1]),text:match[2]});
    last=match.index+match[0].length;
  }
  if(last<source.length)segments.push({type:'text',text:source.slice(last)});
  return segments;
}

export const usedLanguages=text=>[...new Set(parseSegments(text).filter(segment=>segment.type==='lang').map(segment=>segment.lang))];

/** known: Set<string>|null (null = entende tudo, como a pessoa Mestre). Comum é sempre entendido. */
export function understands(known,lang){
  const id=normalizeLanguageId(lang);
  if(id===COMMON||known===null)return true;
  return known instanceof Set&&known.has(id);
}

export function forbiddenLanguages(text,known){
  if(known===null)return [];
  return usedLanguages(text).filter(lang=>!understands(known,lang));
}

function hash(value){let h=2166136261;for(const char of String(value)){h^=char.codePointAt(0);h=Math.imul(h,16777619)>>>0;}return h>>>0;}

/** Embaralha de forma determinística: a mesma palavra sempre produz a mesma "escrita". */
export function scrambleText(text,lang,{style='glyphs'}={}){
  const id=normalizeLanguageId(lang),ranges=SCRIPTS[id]??FALLBACK_SCRIPT,seed=hash(id);
  const pool=ranges.flatMap(([from,to])=>Array.from({length:to-from+1},(_,index)=>from+index));
  return Array.from(String(text??'')).map(char=>{
    if(!/[\p{L}\p{N}]/u.test(char))return char;
    const code=char.toLocaleLowerCase().codePointAt(0);
    if(style==='latin')return LATIN_SYLLABLES[(Math.imul(code,31)+seed)%LATIN_SYLLABLES.length].slice(0,1+(code%2));
    return String.fromCodePoint(pool[(Math.imul(code,2654435761)+seed>>>0)%pool.length]);
  }).join('');
}

const BREAKS=new RegExp('['+String.fromCharCode(10)+String.fromCharCode(0x2028)+']','g');
const lines=value=>e(value).replace(BREAKS,'<br>');

/**
 * Converte um texto marcado em HTML seguro.
 * options.known: Set de idiomas entendidos (null = todos); options.label(lang): nome do idioma; options.style: 'glyphs'|'latin'.
 */
export function renderLanguageText(text,{known=new Set(),label=id=>id,style='glyphs'}={}){
  return parseSegments(text).map(segment=>{
    if(segment.type==='text')return lines(segment.text);
    const name=label(segment.lang),readable=understands(known,segment.lang);
    const script=`<span class="qd-lang-script" data-lang="${e(segment.lang)}">${lines(scrambleText(segment.text,segment.lang,{style}))}</span>`;
    const translation=readable?`<span class="qd-lang-translation">${lines(segment.text)}</span>`:'';
    const aria=readable?`Texto em ${name}, traduzido abaixo`:`Texto em ${name}, que você não entende`;
    return `<span class="qd-lang ${readable?'is-known':'is-unknown'}" data-lang="${e(segment.lang)}" role="group" aria-label="${e(aria)}"><span class="qd-lang-name">${e(name)}</span>${script}${translation}</span>`;
  }).join('');
}

/** Guarda texto marcado em HTML: escapa tudo e mantém cada trecho de idioma em um único nó de texto (sem <br> dentro da marca). */
export function storeLanguageHTML(text){
  const NEWLINE=new RegExp(String.fromCharCode(10),'g'),SEPARATOR=String.fromCharCode(0x2028);
  return parseSegments(text).map(segment=>segment.type==='text'?e(segment.text).replace(NEWLINE,'<br>'):`[lang=${segment.lang}]${e(segment.text).replace(NEWLINE,SEPARATOR)}[/lang]`).join('');
}

/** Remove a marcação e deixa só o texto legível (para resumos, buscas e exportações da Mestra). */
export const stripLanguageMarkup=text=>parseSegments(text).map(segment=>segment.text).join('');

/** Envolve a seleção de um campo de texto com a marcação do idioma. */
export function wrapSelection(value,start,end,lang){
  const id=normalizeLanguageId(lang);if(!/^[a-z0-9_-]{1,32}$/.test(id)||id===COMMON)return {value,start,end};
  const text=String(value??''),from=Math.max(0,Math.min(start,end)),to=Math.max(start,end);
  const selected=text.slice(from,to)||'texto';
  const open=`[lang=${id}]`,close='[/lang]';
  return {value:text.slice(0,from)+open+selected+close+text.slice(to),start:from+open.length,end:from+open.length+selected.length};
}

// ── Integração com o Foundry / Skyfall ─────────────────────────────────────

export function languageRegistry(gameRef=globalThis.game,configRef=globalThis.CONFIG){
  const table=configRef?.SKYFALL?.languages??{};
  return Object.entries(table).filter(([id])=>id!==COMMON).map(([id,entry])=>({id,label:gameRef?.i18n?.localize?.(entry?.label??id)??id}));
}
export function languageLabel(id,gameRef=globalThis.game,configRef=globalThis.CONFIG){
  const key=normalizeLanguageId(id),entry=configRef?.SKYFALL?.languages?.[key];
  const localized=entry?.label&&gameRef?.i18n?.localize?.(entry.label);
  return localized&&localized!==entry.label?localized:key.charAt(0).toUpperCase()+key.slice(1);
}

/** null para a pessoa Mestre; senão, idiomas das fichas que a pessoa controla (mais Comum). */
export function knownLanguages(user=globalThis.game?.user,gameRef=globalThis.game){
  if(!user||user.isGM)return null;
  const known=new Set([COMMON]);
  const actors=new Set(Array.from(gameRef?.actors??[]).filter(actor=>actor.testUserPermission?.(user,'OWNER')));
  if(user.character)actors.add(user.character);
  for(const actor of actors)for(const id of Array.from(actor.system?.languages??[]))known.add(normalizeLanguageId(id));
  return known;
}
export const writableLanguages=(user,gameRef=globalThis.game,configRef=globalThis.CONFIG)=>{
  const known=knownLanguages(user,gameRef);
  return languageRegistry(gameRef,configRef).filter(entry=>known===null||known.has(entry.id));
};

export function languageViolation(text,user,gameRef=globalThis.game){
  const blocked=forbiddenLanguages(text,knownLanguages(user,gameRef));
  return blocked.length?`Você não escreve em ${blocked.map(id=>languageLabel(id,gameRef)).join(', ')}. Escolha um idioma que sua personagem conhece.`:'';
}
