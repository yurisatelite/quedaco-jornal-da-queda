// Prévia isolada da visão geral e da banca; não conecta ao Foundry.
import {mkdir,writeFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
globalThis.foundry={applications:{api:{ApplicationV2:class{}}}};
const root=join(dirname(fileURLToPath(import.meta.url)),'..');
const {NewspaperApp}=await import('../src/app.mjs');
const {SAMPLE_EDITIONS,normalizeEdition}=await import('../src/model.mjs');
const editions=SAMPLE_EDITIONS.map((issue,index)=>normalizeEdition({...issue,vendor:'Nália Pedibarro',delivery:'purchase',visibility:{mode:index<4?'players':'gm'},status:index===6?'draft':issue.status,gmNotes:'NOTA-SECRETA'}));
const hero={id:'h',name:'Heroína de exemplo',type:'character',isOwner:true,system:{currency:{t:5}}};
const directory=join(root,'.local');await mkdir(directory,{recursive:true});
for(const [name,isGM,mode] of [['mestra',true,'home'],['jogador',false,'shelf']]){
  globalThis.game={user:{id:name,isGM},actors:[hero],journal:[]};
  const app=new NewspaperApp();app.editions=()=>editions;app.shelfSource=()=>editions;app.mode=mode;
  const content=(await app._renderHTML()).replaceAll('modules/quedaco-jornal-da-queda/assets/','../assets/');
  const styles=['newspaper','quedaco-family','quedaco-palette'].map(file=>`<link rel="stylesheet" href="../styles/${file}.css">`).join('');
  const output=join(directory,`preview-banca-${name}.html`);
  await writeFile(output,`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Prévia da banca: ${name}</title>${styles}<style>body{margin:0;background:#071018}.application{display:flex;flex-direction:column;width:100vw;height:100dvh;max-width:100vw!important;max-height:100dvh!important}.window-header{padding:8px 12px}.window-title{margin:0}.window-content{display:flex;flex-direction:column}.window-content>.qd-shell{flex:1}</style></head><body><section class="application qd-app qd-ui qd-family" data-qd-module="quedaco-jornal-da-queda"><header class="window-header"><h1 class="window-title">QUEDAÇO - Jornal da Queda (${name})</h1></header><div class="window-content">${content}</div></section></body></html>`);
  console.log(output);
}
