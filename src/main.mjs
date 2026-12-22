import {NewspaperApp} from './app.mjs';
import {MODULE_ID} from './model.mjs';
import {initializeStore,refreshPublicEditions,registerSettings} from './store.mjs';
import {installSidebarButton} from './sidebar.mjs';
import {registerPurchaseSocket,releasePublication} from './socket.mjs';
import {showImage} from './images.mjs';
import {changesReader,localizeJournalPage,refreshOpenJournalPages} from './languages-runtime.mjs';

let newspaper;
export function openNewspaper(mode){if(newspaper?.rendered){newspaper.bringToFront();return newspaper;}const app=new NewspaperApp();if(typeof mode==='string')app.mode=mode;app.onClosed=()=>{if(newspaper===app)newspaper=null;};newspaper=app;app.render(true);return app;}
// Banca na tela do jogador, a pedido da Mestra. Fechar só desfaz o que este pedido abriu.
function onShelf(open){
  if(open){if(newspaper?.rendered){newspaper.mode='shelf';newspaper.draft=null;newspaper.render(true);newspaper.bringToFront();}else openNewspaper('shelf').openedForShelf=true;return;}
  if(!newspaper?.rendered||newspaper.mode!=='shelf')return;
  if(newspaper.openedForShelf)void newspaper.close();else{newspaper.mode='read';newspaper.render(true);}
}

Hooks.once('init',()=>registerSettings());
Hooks.once('ready',async()=>{try{await initializeStore();registerPurchaseSocket(game,{onShelf});}catch(error){console.error(MODULE_ID,error);ui.notifications.error(`Jornal da Queda: ${error.message}`);}const module=game.modules.get(MODULE_ID);if(module){const descriptor=Object.freeze({family:'quedaco',contractVersion:1,id:MODULE_ID,title:module.title,version:module.version,capabilities:Object.freeze({publicationLibrary:true,grantPublication:true,newspaper:true,createEdition:true,purchaseEdition:true,playerJournalDelivery:true,showImage:true}),open(){return openNewspaper();},releasePublication(id,options){return releasePublication(id,options);},showImage(options){return showImage(options);},getAccessibleJournals(){return Array.from(game.journal??[]).filter(j=>j.getFlag?.(MODULE_ID,'editionId')&&j.testUserPermission?.(game.user,'OBSERVER')).map(j=>({uuid:j.uuid,label:j.name}));},getStatus(){return {ready:true};}});module.api=descriptor;Hooks.callAll('quedaco:register',descriptor);}queueMicrotask(()=>installSidebarButton(openNewspaper,ui.sidebar,ui.sidebar?.element));});
Hooks.on('renderSidebar',(application,html)=>installSidebarButton(openNewspaper,application,html));
Hooks.on('renderApplicationV2',(application,html)=>{if(application===ui.sidebar||application?.constructor?.name==='Sidebar')installSidebarButton(openNewspaper,application,html);});
Hooks.on('updateSetting',setting=>{if(setting.key!==`${MODULE_ID}.publicEditions`)return;refreshPublicEditions(game.settings.get(MODULE_ID,'publicEditions'));if(newspaper?.rendered&&newspaper.mode!=='edit')newspaper.render(true);});

Hooks.on('quedaco:catalog-updated',()=>{if(newspaper?.rendered&&newspaper.mode!=='edit')newspaper.render(true);});

// Document ownership is the source of truth, including revocations and reloads.
for(const hook of ['createJournalEntry','updateJournalEntry','deleteJournalEntry'])Hooks.on(hook,()=>{if(newspaper?.rendered&&newspaper.mode!=='edit')newspaper.render(true);});

// Idiomas: o Journal entregue é lido pelo personagem ativo. Trocou de personagem, troca o que se entende.
Hooks.on('renderJournalEntryPageTextSheet',(application,element)=>localizeJournalPage(application,element));
const refreshLanguageViews=()=>{refreshOpenJournalPages();if(newspaper?.rendered&&newspaper.mode!=='edit')newspaper.render(true);};
for(const hook of ['updateUser','updateActor'])Hooks.on(hook,(document,changes)=>{if(changesReader(document,changes))refreshLanguageViews();});
