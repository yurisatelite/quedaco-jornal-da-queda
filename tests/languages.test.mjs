import test from 'node:test';
import assert from 'node:assert/strict';
import {parseSegments,usedLanguages,scrambleText,renderLanguageText,forbiddenLanguages,wrapSelection,storeLanguageHTML,stripLanguageMarkup,knownLanguages,languageViolation,understands} from '../src/languages.mjs';
import {publicJournalHTML} from '../src/journal.mjs';
import {normalizeEdition} from '../src/model.mjs';

const text='A guarda disse [lang=draconic]Fuja da vila[/lang] e partiu.';
const player=(languages,id='u1')=>({id,isGM:false,character:null,_languages:languages});
const gameWith=(...actors)=>({actors:actors.map(({languages,owners})=>({system:{languages},testUserPermission:user=>owners.includes(user.id)}))});

test('texto marcado vira segmentos e idiomas usados',()=>{
  assert.deepEqual(parseSegments(text).map(s=>s.type),['text','lang','text']);
  assert.deepEqual(usedLanguages(text),['draconic']);
  assert.equal(stripLanguageMarkup(text),'A guarda disse Fuja da vila e partiu.');
});
test('quem não entende vê só a escrita; quem entende vê a tradução embaixo',()=>{
  const unknown=renderLanguageText(text,{known:new Set(['common'])});
  assert.match(unknown,/qd-lang-script/);assert.doesNotMatch(unknown,/qd-lang-translation|Fuja da vila/);
  const known=renderLanguageText(text,{known:new Set(['common','draconic'])});
  assert.match(known,/qd-lang-script/);assert.match(known,/qd-lang-translation">Fuja da vila</);
  assert.match(renderLanguageText(text,{known:null}),/qd-lang-translation/);
});
test('Comum nunca precisa de marcação e é sempre entendido',()=>{assert.ok(understands(new Set(),'common'));assert.deepEqual(forbiddenLanguages('[lang=common]oi[/lang]',new Set()),[]);});
test('escrita embaralhada é estável, preserva espaços e pontuação',()=>{
  const a=scrambleText('Fuja, agora!','draconic'),b=scrambleText('Fuja, agora!','draconic');
  assert.equal(a,b);assert.match(a,/^\S{4}, \S{5}!$/u);assert.notEqual(a,scrambleText('Fuja, agora!','elvish'));
  assert.match(scrambleText('Fuja','draconic',{style:'latin'}),/^[a-z]+$/);
});
test('HTML é escapado e quebras de linha ficam dentro do trecho',()=>{
  const html=renderLanguageText('[lang=draconic]<b>x</b>\ny[/lang]',{known:null});
  assert.doesNotMatch(html,/<b>x/);assert.match(html,/&lt;b&gt;x&lt;\/b&gt;<br>y/);
  const stored=storeLanguageHTML('a\n[lang=draconic]<i>x</i>\ny[/lang]');
  assert.equal(stored,'a<br>[lang=draconic]&lt;i&gt;x&lt;/i&gt;'+String.fromCharCode(0x2028)+'y[/lang]');
});
test('jogadores só escrevem nos idiomas das fichas que controlam; Mestra escreve em todos',()=>{
  const game=gameWith({languages:['draconic'],owners:['u1']},{languages:['elvish'],owners:['u2']});
  const u1=player([], 'u1');
  assert.deepEqual([...knownLanguages(u1,game)].sort(),['common','draconic']);
  assert.equal(languageViolation(text,u1,game),'');
  assert.match(languageViolation('[lang=elvish]x[/lang]',u1,game),/elvish|Elvish/i);
  assert.equal(knownLanguages({id:'gm',isGM:true},game),null);
  assert.equal(languageViolation('[lang=elvish]x[/lang]',{id:'gm',isGM:true},game),'');
});
test('botão do editor envolve a seleção e ignora Comum e ids inválidos',()=>{
  assert.deepEqual(wrapSelection('um dois tres',3,7,'draconic'),{value:'um [lang=draconic]dois[/lang] tres',start:18,end:22});
  assert.equal(wrapSelection('abc',0,1,'common').value,'abc');
  assert.equal(wrapSelection('abc',0,1,'x]y').value,'abc');
});
test('Journal entregue preserva a marcação para ser lida por idioma, sem bastidores',()=>{
  const issue=normalizeEdition({id:'x',title:'T',blocks:[{id:'b',section:'local',title:'Aviso',body:'Olá [lang=draconic]Fuja[/lang]',secretTruth:'segredo'}]});
  const html=publicJournalHTML(issue);
  assert.match(html,/\[lang=draconic\]Fuja\[\/lang\]/);assert.doesNotMatch(html,/segredo/);
});
