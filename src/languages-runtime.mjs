// Ligações finas com o Foundry: leitor atual, fichas de Journal entregues e atualização ao trocar de personagem.
// As regras ficam em languages.mjs (testáveis sem Foundry).
import {MODULE_ID} from './model.mjs';
import {localizeJournalHTML,makeReader,sanitizeLanguageId} from './languages.mjs';

export const currentReader=()=>makeReader(globalThis.game?.user,{gameRef:globalThis.game,configRef:globalThis.CONFIG});
/** Leitor de um personagem escolhido ("Ler como"). Sem personagem: só Comum. */
export const actorReader=actor=>makeReader({isGM:false,character:actor??null},{gameRef:globalThis.game,configRef:globalThis.CONFIG});

// elemento da página -> {original, output, language}. Permite reaplicar sem esperar o Foundry redesenhar.
const pages=new Map();

function journalLanguage(page){
  const entry=page?.documentName==='JournalEntryPage'?page.parent:page;
  if(!entry?.getFlag?.(MODULE_ID,'editionId'))return null;
  return sanitizeLanguageId(entry.getFlag(MODULE_ID,'language')??entry.getFlag(MODULE_ID,'publication')?.language);
}

function apply(element,record){
  const {html,notice}=localizeJournalHTML(record.original,{language:record.language,reader:currentReader()});
  record.output=notice+html;element.innerHTML=record.output;
}

/** Hook renderJournalEntryPageTextSheet: só leitura, só entradas deste módulo. */
export function localizeJournalPage(application,element){
  const language=journalLanguage(application?.document);if(language===null)return;
  const root=element?.[0]??element;if(!root?.querySelector)return;
  if(root.querySelector('prose-mirror, .ProseMirror, .editor-content'))return;
  const content=root.matches?.('.journal-page-content')?root:root.querySelector('.journal-page-content');if(!content)return;
  const known=pages.get(content);
  // Se o Foundry trocou o conteúdo, o que está na tela é o novo original.
  const record=known&&known.output===content.innerHTML?known:{original:content.innerHTML,output:'',language};
  record.language=language;pages.set(content,record);apply(content,record);
}

/** Reaplica o idioma nas páginas abertas, depois de trocar de personagem. */
export function refreshOpenJournalPages(){
  for(const [element,record] of [...pages]){
    if(!element.isConnected){pages.delete(element);continue;}
    if(element.innerHTML!==record.output){pages.delete(element);continue;}
    apply(element,record);
  }
}

/** True se a mudança em um usuário ou ator altera o que o usuário atual entende. */
export function changesReader(document,changes,gameRef=globalThis.game){
  if(document?.documentName==='User')return document.id===gameRef?.user?.id&&changes&&('character' in changes);
  if(document?.documentName==='Actor')return document.id===gameRef?.user?.character?.id&&Boolean(changes?.system&&'languages' in changes.system||changes?.flags?.quedaco||changes?.['system.languages']);
  return false;
}
