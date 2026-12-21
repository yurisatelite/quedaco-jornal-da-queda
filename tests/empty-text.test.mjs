import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.foundry={applications:{api:{ApplicationV2:class{}}}};
globalThis.game={user:{isGM:false,character:null},actors:[],journal:[]};
const {NewspaperApp}=await import('../src/app.mjs');
const {filledPages,hasBlockContent,normalizeEdition}=await import('../src/model.mjs');
const {publicJournalHTML}=await import('../src/journal.mjs');

const semTagVazia=html=>assert.doesNotMatch(html,/<(p|h[1-6]|figcaption|small|section|strong)\b[^>]*>\s*<\/\1>/);
const vazia=()=>normalizeEdition({id:'v',kind:'newspaper',title:'Só o título',pageCount:3});

test('páginas em branco não entram; a capa sempre entra',()=>{
  const issue=normalizeEdition({title:'x',pageCount:3,blocks:[{page:2,title:'',body:'  '},{page:3,title:'Tem',body:''}]});
  assert.deepEqual(filledPages(vazia()),[1]);
  assert.deepEqual(filledPages(issue),[1,3]);
  assert.equal(hasBlockContent({title:'',body:'',hook:'g'}),false);
  assert.equal(hasBlockContent({title:'',body:'',hook:'g'},true),true);
});

test('jornal sem conteúdo não mostra avisos nem espaços vazios',()=>{
  const html=new NewspaperApp().renderPage(vazia(),1,1);
  semTagVazia(html);
  for(const texto of ['aguarda novas notícias','LOCAL','figcaption','qd-seal','qd-blocks'])assert.ok(!html.includes(texto),texto);
  assert.match(html,/Só o título/);
});

test('com conteúdo, tudo continua aparecendo',()=>{
  const issue=normalizeEdition({id:'c',kind:'newspaper',title:'T',number:'07',region:'Norvak',place:'At',image:'a.png',summary:'Resumo',blocks:[{page:1,title:'M',body:'Corpo'},{page:1,title:'',body:''}]});
  const html=new NewspaperApp().renderPage(issue,1,1);
  semTagVazia(html);
  for(const texto of ['Norvak','07','Resumo','a.png','Corpo'])assert.ok(html.includes(texto),texto);
  assert.equal(html.match(/class="qd-block /g).length,1);
});

test('outros formatos e o Journal entregue também não deixam parágrafos vazios',()=>{
  for(const kind of ['bulletin','rumor-sheet','wanted'])semTagVazia(new NewspaperApp().renderPage(normalizeEdition({id:'d',kind,title:'D'}),1,1));
  const html=publicJournalHTML(vazia());semTagVazia(html);assert.equal(html.match(/<hr>/g).length,1);
});
