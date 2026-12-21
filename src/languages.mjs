// Idiomas do Jornal da Queda: regras puras (sem Foundry), testáveis com `node --test`.
// Marcação de trecho: [lang=draconic]texto traduzido[/lang]. O que fica entre as marcas é a tradução.
// Quem não entende o idioma vê só a escrita (glifos); quem entende vê a escrita e a tradução embaixo.
// Publicação inteira: o campo `language` da edição. Quem não entende vê o texto embaralhado.
import {e} from './escape.mjs';

export const COMMON='common';
export const LANG_PATTERN='\\[lang=([a-z0-9_-]{1,32})\\]([\\s\\S]*?)\\[\\/lang\\]';
const LANG_ID=/^[a-z0-9_-]{1,32}$/;
const TRANSLATION_KEY=/^[\w-]+(\.[\w-]+)+$/;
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

export const normalizeLanguageId=value=>String(value??'').trim().toLowerCase();
export function sanitizeLanguageId(value){const id=normalizeLanguageId(value);return LANG_ID.test(id)?id:COMMON;}
export const isValidLanguageId=value=>LANG_ID.test(String(value??''));

// ── Marcação de trechos ────────────────────────────────────────────────────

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
/** Remove a marcação e deixa só o texto legível. */
/** Texto puro para um leitor: trechos que ele não entende saem na escrita do idioma. */
export const plainForReader=(text,known)=>parseSegments(text).map(segment=>segment.type==='text'||understands(known,segment.lang)?segment.text:scrambleText(segment.text,segment.lang)).join('');
export const stripLanguageMarkup=text=>parseSegments(text).map(segment=>segment.text).join('');

/** Envolve a seleção de um campo de texto com a marcação do idioma (ignora Comum e ids inválidos). */
export function wrapSelection(value,start,end,lang){
  const id=normalizeLanguageId(lang);if(!LANG_ID.test(id)||id===COMMON)return {value:String(value??''),start,end};
  const text=String(value??''),from=Math.max(0,Math.min(start,end)),to=Math.max(start,end);
  const selected=text.slice(from,to)||'texto';
  const open=`[lang=${id}]`,close='[/lang]';
  return {value:text.slice(0,from)+open+selected+close+text.slice(to),start:from+open.length,end:from+open.length+selected.length};
}

// ── Quem entende o quê ─────────────────────────────────────────────────────

/**
 * null para a pessoa Mestre (entende tudo). Para jogadores, só o personagem ativo (`user.character`):
 * Comum, mais os idiomas de `system.languages` cuja marca Interpretar não seja `false` (ausente = true).
 * Sem personagem ativo: só Comum.
 */
export function knownLanguages(user){
  if(user?.isGM)return null;
  const known=new Set([COMMON]),actor=user?.character;
  if(!actor)return known;
  const skills=actor.flags?.quedaco?.languageSkills??{};
  for(const raw of Array.from(actor.system?.languages??[])){
    const id=normalizeLanguageId(raw);
    if(id&&skills[id]?.interpretar!==false)known.add(id);
  }
  return known;
}
/** known: Set<string>|null (null = entende tudo). Comum é sempre entendido. */
export function understands(known,lang){
  const id=normalizeLanguageId(lang);
  if(id===COMMON||known===null)return true;
  return known instanceof Set&&known.has(id);
}

export function languageLabel(id,gameRef=globalThis.game,configRef=globalThis.CONFIG){
  const key=normalizeLanguageId(id);
  if(key===COMMON)return 'Comum';
  const raw=configRef?.SKYFALL?.languages?.[key]?.label;
  if(typeof raw==='string'&&raw){
    const localized=gameRef?.i18n?.localize?.(raw)??raw;
    // Chave de tradução sem tradução (devolve a própria chave): cai no id.
    if(!(TRANSLATION_KEY.test(raw)&&localized===raw))return localized;
  }
  return key.charAt(0).toUpperCase()+key.slice(1);
}
/** Idiomas do sistema, sem Comum, na ordem do Skyfall. */
export function languageRegistry(gameRef=globalThis.game,configRef=globalThis.CONFIG){
  return Object.keys(configRef?.SKYFALL?.languages??{}).map(normalizeLanguageId).filter(id=>id&&id!==COMMON&&LANG_ID.test(id)).map(id=>({id,label:languageLabel(id,gameRef,configRef)}));
}
/** Personagens de jogadores (para "Ler como"). */
export function playerCharacters(gameRef=globalThis.game){
  const found=new Map();
  for(const actor of Array.from(gameRef?.actors??[]))if(actor.type==='character'&&actor.hasPlayerOwner)found.set(actor.id,actor);
  for(const user of Array.from(gameRef?.users??[]))if(!user.isGM&&user.character?.type==='character')found.set(user.character.id,user.character);
  return [...found.values()].map(actor=>({id:actor.id,name:String(actor.name??''),actor})).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
}

/** Leitor: quem está lendo (usuário real, ou personagem escolhido em "Ler como"). */
export function makeReader(user,{gameRef=globalThis.game,configRef=globalThis.CONFIG}={}){
  const known=knownLanguages(user);
  return {known,isGM:known===null,name:known===null?'':String(user?.character?.name??''),label:id=>languageLabel(id,gameRef,configRef)};
}

// ── Escrita embaralhada ────────────────────────────────────────────────────

function hash(value){let h=2166136261;for(const char of String(value)){h^=char.codePointAt(0);h=Math.imul(h,16777619)>>>0;}return h>>>0;}

/** Embaralha de forma determinística: a mesma letra sempre vira o mesmo glifo. Pontuação e espaços ficam. */
export function scrambleText(text,lang){
  const id=normalizeLanguageId(lang),ranges=SCRIPTS[id]??FALLBACK_SCRIPT,seed=hash(id);
  const pool=ranges.flatMap(([from,to])=>Array.from({length:to-from+1},(_,index)=>from+index));
  return Array.from(String(text??'')).map(char=>{
    if(!/[\p{L}\p{N}]/u.test(char))return char;
    const code=char.toLocaleLowerCase().codePointAt(0);
    return String.fromCodePoint(pool[(Math.imul(code,2654435761)+seed>>>0)%pool.length]);
  }).join('');
}
const HTML_TOKEN=/(<[^>]*>|&(?:#\d+|#x[\da-f]+|\w+);)/i;
/** Embaralha só o texto de um trecho de HTML, preservando marcas e entidades. */
export const scrambleHTMLText=(html,lang)=>String(html??'').split(HTML_TOKEN).map((piece,index)=>index%2?piece:scrambleText(piece,lang)).join('');

const BREAKS=new RegExp('['+String.fromCharCode(10)+String.fromCharCode(0x2028)+']','g');
const lines=value=>e(value).replace(BREAKS,'<br>');

function renderSegments(source,{known=new Set([COMMON]),label=id=>id,html=false}={}){
  const text=html?value=>value:lines,scramble=html?scrambleHTMLText:(value,lang)=>lines(scrambleText(value,lang));
  return parseSegments(source).map(segment=>{
    if(segment.type==='text')return text(segment.text);
    const name=label(segment.lang),readable=understands(known,segment.lang);
    const script=`<span class="qd-lang-script" data-lang="${e(segment.lang)}">${scramble(segment.text,segment.lang)}</span>`;
    const translation=readable?`<span class="qd-lang-translation">${text(segment.text)}</span>`:'';
    const aria=readable?`Texto em ${name}, traduzido abaixo`:`Texto em ${name}, que você não entende`;
    return `<span class="qd-lang ${readable?'is-known':'is-unknown'}" data-lang="${e(segment.lang)}" role="group" aria-label="${e(aria)}"><span class="qd-lang-name">${e(name)}</span>${script}${translation}</span>`;
  }).join('');
}
/** Texto puro marcado -> HTML seguro. known: Set|null; label(id): nome do idioma. */
export const renderLanguageText=(text,options)=>renderSegments(text,{...options,html:false});
/** HTML já escapado (como o de um Journal) -> HTML com os trechos de idioma resolvidos. */
export const renderLanguageHTML=(html,options)=>renderSegments(html,{...options,html:true});

// ── Publicação inteira ─────────────────────────────────────────────────────

const SCRAMBLED_FIELDS=['title','headline','subtitle','summary','playerSummary','wantedName','wantedReason','wantedLastSeen','wantedReward'];
/** Cópia da publicação com todo o texto na escrita do idioma. Imagem, região, data e preço não mudam. */
export function scramblePublication(issue,lang,known=new Set([COMMON])){
  // Trechos marcados em outro idioma continuam marcados: quem entende aquele idioma ainda lê o trecho; os outros já saem embaralhados.
  const scramble=value=>parseSegments(value).map(segment=>segment.type==='text'?scrambleText(segment.text,lang):`[lang=${segment.lang}]${understands(known,segment.lang)?segment.text:scrambleText(segment.text,segment.lang)}[/lang]`).join(''),copy={...issue};
  for(const key of SCRAMBLED_FIELDS)if(typeof copy[key]==='string')copy[key]=scramble(copy[key]);
  for(const key of ['blocks','playerBlocks'])if(Array.isArray(issue[key]))copy[key]=issue[key].map(block=>({...block,title:scramble(block.title),body:scramble(block.body)}));
  return copy;
}

export function languageNotice({lang,understood,reader}){
  const name=reader?.label?.(lang)??lang;
  if(understood)return `Escrito em ${name}.`;
  return `Escrito em ${name} — ${reader?.name||'Você'} não entende.`;
}
/** O que mostrar para este leitor: a publicação (embaralhada ou não) e o aviso. */
export function readerView(issue,reader=makeReader(null)){
  const lang=sanitizeLanguageId(issue?.language);
  if(lang===COMMON)return {issue,lang,understood:true,scrambled:false,notice:''};
  const understood=understands(reader.known,lang);
  return {issue:understood?issue:scramblePublication(issue,lang,reader.known),lang,understood,scrambled:!understood,notice:languageNotice({lang,understood,reader})};
}
export const languageNoticeHTML=view=>view.notice?`<p class="qd-lang-notice ${view.scrambled?'is-unknown':'is-known'}" role="note"><span class="qd-lang-notice-icon" aria-hidden="true">✦</span> ${e(view.notice)}</p>`:'';
/** Rótulo curto para cartões: "Em Dracônico" (vazio em Comum). */
export const languageTag=(language,reader)=>{const lang=sanitizeLanguageId(language);return lang===COMMON?'':`Em ${reader?.label?.(lang)??lang}`;};

// ── Journal entregue / comprado ────────────────────────────────────────────

const MARKUP_SPLIT=/(\[lang=[a-z0-9_-]{1,32}\][\s\S]*?\[\/lang\])/i;
const KEEP_SPAN=/(<span class="qd-keep">[\s\S]*?<\/span>)/;
/**
 * Resolve o idioma de uma página de Journal para este leitor.
 * Trechos [lang=id] viram linha dupla; se a publicação inteira está em um idioma que o leitor não entende,
 * o texto é embaralhado, menos o que estiver em <span class="qd-keep"> (região, rótulos de seção).
 * Devolve {html, notice}: o aviso vai no início da página.
 */
export function localizeJournalHTML(html,{language=COMMON,reader=makeReader(null)}={}){
  const lang=sanitizeLanguageId(language),understood=understands(reader.known,lang);
  const source=String(html??'');
  if(!understood){
    const scrambled=source.split(KEEP_SPAN).map((piece,index)=>index%2?piece:piece.split(MARKUP_SPLIT).map((part,inner)=>inner%2?part:scrambleHTMLText(part,lang)).join('')).join('');
    const body=renderLanguageHTML(scrambled,{known:reader.known,label:reader.label});
    return {html:body,notice:languageNoticeHTML(readerNotice(lang,false,reader)),scrambled:true};
  }
  return {html:renderLanguageHTML(source,{known:reader.known,label:reader.label}),notice:languageNoticeHTML(readerNotice(lang,true,reader)),scrambled:false};
}
function readerNotice(lang,understood,reader){
  if(lang===COMMON)return {notice:'',scrambled:false};
  return {notice:languageNotice({lang,understood,reader}),scrambled:!understood};
}
