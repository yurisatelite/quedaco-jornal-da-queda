// Ligações com o Foundry: configuração, enriquecedor de texto, validação ao salvar e comando de chat.
import {MODULE_ID} from './model.mjs';
import {e} from './escape.mjs';
import {LANG_PATTERN,COMMON,knownLanguages,languageLabel,languageRegistry,languageViolation,normalizeLanguageId,renderLanguageText,writableLanguages} from './languages.mjs';

const SETTING='scriptStyle';
const scriptStyle=()=>{try{return game.settings.get(MODULE_ID,SETTING)==='latin'?'latin':'glyphs';}catch{return 'glyphs';}};

export function renderForViewer(text,{user=game.user,preview=false}={}){
  const known=preview?new Set([COMMON]):knownLanguages(user,game);
  return renderLanguageText(text,{known,label:id=>languageLabel(id,game,CONFIG),style:scriptStyle()});
}

function resolveLanguage(input){
  const wanted=normalizeLanguageId(input).normalize('NFD').replace(/\p{Diacritic}/gu,'');
  return languageRegistry(game,CONFIG).find(entry=>entry.id===wanted||entry.label.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'')===wanted)?.id??'';
}

export function registerLanguageSettings(){
  game.settings.register(MODULE_ID,SETTING,{name:'Escrita dos idiomas desconhecidos',hint:'Como o texto em idiomas que a personagem não entende aparece para você.',scope:'client',config:true,type:String,default:'glyphs',choices:{glyphs:'Símbolos (runas, ogham e outros)',latin:'Sílabas embaralhadas (se os símbolos não aparecem)'}});
}

export function registerLanguageHooks(){
  // Texto marcado vira escrita + tradução, em qualquer lugar onde o Foundry enriquece HTML (Journal, chat, diário).
  CONFIG.TextEditor.enrichers.push({pattern:new RegExp(LANG_PATTERN,'gi'),enricher:async match=>{
    const wrapper=document.createElement('span');wrapper.className='qd-lang-wrap';wrapper.innerHTML=renderForViewer(match[0]);return wrapper;
  }});

  // Quem não é Mestre só grava texto em idiomas que a personagem conhece (chat, Journal e diário).
  const guard=(text,userId)=>{
    if(userId!==game.user.id||typeof text!=='string')return true;
    const problem=languageViolation(text,game.user,game);
    if(problem){ui.notifications.warn(problem);return false;}
    return true;
  };
  Hooks.on('preCreateChatMessage',(message,data,options,userId)=>guard(data?.content??message?.content,userId)?undefined:false);
  Hooks.on('preCreateJournalEntryPage',(page,data,options,userId)=>guard(data?.text?.content,userId)?undefined:false);
  Hooks.on('preUpdateJournalEntryPage',(page,changes,options,userId)=>guard(changes?.text?.content??changes?.['text.content'],userId)?undefined:false);

  // /idioma draconico Texto a ser dito  (também /lang e /falar)
  Hooks.on('chatMessage',(chatLog,message,chatData)=>{
    const match=/^\/(?:idioma|lang|falar)\s+(\S+)\s+([\s\S]+)$/i.exec(message.trim());
    if(!match)return true;
    const lang=resolveLanguage(match[1]);
    if(!lang){ui.notifications.warn(`Idioma desconhecido: ${match[1]}. Use /idioma <idioma> <texto>.`);return false;}
    const text=match[2].trim();
    if(text.includes('[/lang]')||text.includes('[lang=')){ui.notifications.warn('Escreva só o texto: a marcação do idioma é colocada automaticamente.');return false;}
    const allowed=writableLanguages(game.user,game,CONFIG).some(entry=>entry.id===lang);
    if(!allowed){ui.notifications.warn(languageViolation(`[lang=${lang}]x[/lang]`,game.user,game));return false;}
    // O texto é guardado escapado: o enriquecedor decodifica antes de montar a linha dupla.
    ChatMessage.create({...chatData,content:`[lang=${lang}]${e(text)}[/lang]`});
    return false;
  });
}

export function languageAPI(){
  return Object.freeze({
    commonId:COMMON,
    list:()=>languageRegistry(game,CONFIG),
    knownBy:user=>{const known=knownLanguages(user,game);return known===null?'all':[...known];},
    writableBy:user=>writableLanguages(user,game,CONFIG),
    validate:(text,user=game.user)=>languageViolation(text,user,game),
    render:(text,options)=>renderForViewer(text,options)
  });
}
