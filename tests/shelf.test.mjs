import test from 'node:test';
import assert from 'node:assert/strict';
import {renderOverview,renderShelf,shelfEditions,situation} from '../src/shelf.mjs';
import {broadcastShelf,registerPurchaseSocket,setOnSale} from '../src/socket.mjs';
import {normalizeEdition} from '../src/model.mjs';

const reader={known:[],label:id=>id};
const sale=extra=>normalizeEdition({id:'a',kind:'newspaper',delivery:'purchase',status:'available',visibility:{mode:'players'},availability:2,price:5,headline:'Ponte caiu',gmNotes:'SEGREDO-NOTA',blocks:[{title:'x',secretTruth:'SEGREDO-VERDADE',hook:'SEGREDO-GANCHO'}],...extra});

test('banca leva só o que está à venda e sem bastidores',()=>{
  const list=[sale(),sale({id:'b',headline:'Oculto',visibility:{mode:'gm'}}),sale({id:'c',headline:'Esgotado',availability:0})];
  assert.deepEqual(shelfEditions(list).map(issue=>issue.id),['a']);
  assert.doesNotMatch(JSON.stringify(shelfEditions(list)),/SEGREDO/);
  const html=renderShelf(list,{reader,actors:[{id:'h',name:'Heroína',system:{currency:{t:2}}}]});
  assert.doesNotMatch(html,/SEGREDO|Oculto|Esgotado/);assert.match(html,/Faltam T\$ 3/);assert.doesNotMatch(html,/shelf-buy/);
  assert.match(renderShelf(list,{reader,actors:[{id:'h',name:'H',system:{currency:{p:1}}}]}),/shelf-buy/);
  assert.match(renderShelf(list,{reader,ownedIds:['a']}),/Você já tem/);
});

test('disponível mas não mostrado aparece como só da Mestra',()=>{
  assert.equal(situation(sale({visibility:{mode:'gm'}})).group,'hidden');
  assert.equal(situation(sale()).group,'sale');
  assert.match(renderOverview([sale({visibility:{mode:'gm'}})]),/put-on-sale/);
});

test('só a Mestra mostra a banca, a mensagem não leva dados e jogador reage',async()=>{
  const sent=[];let listener;const opened=[];
  assert.throws(()=>broadcastShelf(true,{user:{isGM:false}}),/Mestre/);
  await assert.rejects(setOnSale('a',true,{user:{isGM:false}}),/Mestre/);
  broadcastShelf(false,{user:{isGM:true},socket:{emit:(_channel,payload)=>sent.push(payload)}});
  assert.deepEqual(sent,[{type:'shelf',open:false}]);
  registerPurchaseSocket({user:{id:'p',isGM:false},socket:{on:(_channel,callback)=>{listener=callback;}}},{onShelf:open=>opened.push(open)});
  await listener({type:'shelf',open:true});await listener(sent[0]);
  assert.deepEqual(opened,[true,false]);
});
