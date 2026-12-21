import test from 'node:test';
import assert from 'node:assert/strict';
import {COMMON,localizeJournalHTML,parseSegments,usedLanguages,stripLanguageMarkup,wrapSelection,knownLanguages,understands,languageLabel,languageRegistry,playerCharacters,makeReader,scrambleText,scrambleHTMLText,renderLanguageText,renderLanguageHTML,scramblePublication,readerView,languageNoticeHTML,languageTag,sanitizeLanguageId} from '../src/languages.mjs';
import {normalizeEdition,publicEdition,MODULE_ID} from '../src/model.mjs';
import {publicJournalHTML,deliverPublication} from '../src/journal.mjs';
import {changesReader} from '../src/languages-runtime.mjs';

const actor=(name,languages,skills,extra={})=>({id:name.toLowerCase(),name,type:'character',hasPlayerOwner:true,system:{languages},flags:skills?{quedaco:{languageSkills:skills}}:{},...extra});
const CONFIG={SKYFALL:{languages:{common:{id:'common',label:'Comum'},draconic:{id:'draconic',label:'Dracônico'},elvish:{id:'elvish',label:'Élfico'},vampy:{id:'vampy',label:'SKYFALL.Languages.vampy'}}}};
const game={i18n:{localize:key=>key}};
const text='A guarda disse [lang=draconic]Fuja da vila[/lang] e partiu.';

test('marcação vira segmentos, idiomas usados e texto limpo',()=>{
  assert.deepEqual(parseSegments(text).map(s=>s.type),['text','lang','text']);
  assert.deepEqual(usedLanguages(text),['draconic']);
  assert.equal(stripLanguageMarkup(text),'A guarda disse Fuja da vila e partiu.');
});

test('entende só o personagem ativo, não os outros atores do usuário',()=>{
  const ativo=actor('Agripino',['draconic']),outro=actor('Outro',['elvish']);
  const user={isGM:false,character:ativo,ownedActors:[ativo,outro]};
  assert.deepEqual([...knownLanguages(user)].sort(),['common','draconic']);
  assert.equal(understands(knownLanguages(user),'elvish'),false);
});

test('marca Interpretar false tira o idioma; ausente ou true mantém',()=>{
  const ficha=actor('Agripino',['draconic','elvish','vampy'],{draconic:{interpretar:false},elvish:{interpretar:true}});
  assert.deepEqual([...knownLanguages({isGM:false,character:ficha})].sort(),['common','elvish','vampy']);
});

test('Mestre entende tudo (null) e quem não tem personagem só entende Comum',()=>{
  assert.equal(knownLanguages({isGM:true}),null);
  assert.equal(understands(null,'draconic'),true);
  assert.deepEqual([...knownLanguages({isGM:false,character:null})],[COMMON]);
  assert.deepEqual([...knownLanguages(undefined)],[COMMON]);
  assert.equal(understands(new Set(),'common'),true);
});

test('rótulos: id de Comum, rótulo do sistema, chave sem tradução cai no id',()=>{
  assert.equal(languageLabel('common',game,CONFIG),'Comum');
  assert.equal(languageLabel('draconic',game,CONFIG),'Dracônico');
  assert.equal(languageLabel('vampy',game,CONFIG),'Vampy');
  assert.equal(languageLabel('abyssal',game,CONFIG),'Abyssal');
  const traduzido={i18n:{localize:key=>key==='SKYFALL.Languages.vampy'?'Vampírico':key}};
  assert.equal(languageLabel('vampy',traduzido,CONFIG),'Vampírico');
  assert.deepEqual(languageRegistry(game,CONFIG).map(item=>item.id),['draconic','elvish','vampy']);
});

test('Ler como: lista só personagens de jogadores',()=>{
  const gameRef={actors:[actor('Bruna',[]),actor('Ana',[]),{...actor('Mercador',[]),hasPlayerOwner:false}],users:[]};
  assert.deepEqual(playerCharacters(gameRef).map(item=>item.name),['Ana','Bruna']);
  const leitor=makeReader({isGM:false,character:actor('Ana',['draconic'])},{gameRef:game,configRef:CONFIG});
  assert.equal(leitor.name,'Ana');assert.equal(leitor.label('draconic'),'Dracônico');assert.ok(understands(leitor.known,'draconic'));
});

test('embaralhamento é determinístico, preserva pontuação e não vaza palavras',()=>{
  const original='Fuja da vila, agora! 12 caravanas';
  const a=scrambleText(original,'draconic'),b=scrambleText(original,'draconic');
  assert.equal(a,b);assert.notEqual(a,scrambleText(original,'elvish'));
  assert.match(a,/^\S{4} \S{2} \S{4}, \S{5}! \S{2} \S{9}$/u);
  assert.doesNotMatch(a,/[A-Za-z0-9]/);
  for(const word of original.split(/\W+/))assert.ok(!a.includes(word));
});

test('texto em HTML é embaralhado sem tocar em marcas e entidades',()=>{
  const out=scrambleHTMLText('Fuja<br>da &amp; vila','draconic');
  assert.match(out,/<br>/);assert.match(out,/&amp;/);assert.doesNotMatch(out.replace(/<br>|&amp;/g,''),/[A-Za-z]/);
});

test('trecho inline: quem não entende vê só a escrita; quem entende vê a tradução',()=>{
  const sem=renderLanguageText(text,{known:new Set([COMMON])});
  assert.match(sem,/qd-lang-script/);assert.match(sem,/is-unknown/);assert.doesNotMatch(sem,/qd-lang-translation|Fuja da vila/);
  const com=renderLanguageText(text,{known:new Set([COMMON,'draconic']),label:id=>id==='draconic'?'Dracônico':id});
  assert.match(com,/qd-lang-script/);assert.match(com,/qd-lang-translation">Fuja da vila</);assert.match(com,/Dracônico/);
  assert.match(renderLanguageText(text,{known:null}),/qd-lang-translation/);
  assert.match(renderLanguageText(text,{known:new Set([COMMON])}),/A guarda disse /);
});

test('HTML gerado escapa texto e quebras de linha ficam dentro do trecho',()=>{
  const html=renderLanguageText('[lang=draconic]<b>x</b>\ny[/lang] <i>z</i>',{known:null});
  assert.doesNotMatch(html,/<b>x|<i>z/);assert.match(html,/&lt;b&gt;x&lt;\/b&gt;<br>y/);
  const nome=renderLanguageText('x',{known:null,label:id=>id});assert.equal(nome,'x');
  const rotulo=renderLanguageText('[lang=draconic]a[/lang]',{known:null,label:()=>'<script>'});assert.doesNotMatch(rotulo,/<script>/);
});

test('trecho inline em HTML de Journal preserva marcas e esconde a tradução de quem não entende',()=>{
  const html='Olá [lang=draconic]Fuja<br>agora &amp; já[/lang] fim';
  const sem=renderLanguageHTML(html,{known:new Set([COMMON])});
  assert.doesNotMatch(sem,/Fuja|agora/);assert.match(sem,/qd-lang-script/);assert.match(sem,/&amp;/);
  const com=renderLanguageHTML(html,{known:new Set([COMMON,'draconic'])});
  assert.match(com,/qd-lang-translation">Fuja<br>agora &amp; já</);
});

test('botão do editor envolve a seleção e ignora Comum e ids inválidos',()=>{
  assert.deepEqual(wrapSelection('um dois tres',3,7,'draconic'),{value:'um [lang=draconic]dois[/lang] tres',start:18,end:22});
  assert.equal(wrapSelection('abc',0,1,'common').value,'abc');
  assert.equal(wrapSelection('abc',0,1,'x]y').value,'abc');
});

const edicao=(extra={})=>normalizeEdition({id:'x',title:'Edição secreta',language:'draconic',headline:'A ponte caiu',subtitle:'Ninguém sobreviveu',summary:'Resumo da queda',image:'modules/x/capa.png',region:'Thur Thur',place:'Alberich',date:'Ciclo seco',price:10,blocks:[{id:'b',page:1,section:'local',title:'Aviso aos viajantes',body:'Evitem a estrada. [lang=elvish]Corram[/lang]',secretTruth:'segredo'}],...extra});

test('publicação inteira embaralhada preserva imagem, região, data e preço',()=>{
  const view=readerView(edicao(),makeReader({isGM:false,character:actor('Agripino',[])},{gameRef:game,configRef:CONFIG}));
  assert.equal(view.scrambled,true);
  const json=JSON.stringify(view.issue);
  for(const word of ['ponte','sobreviveu','Resumo','Evitem','Corram','Aviso','secreta'])assert.ok(!json.includes(word),word);
  assert.equal(view.issue.image,'modules/x/capa.png');assert.equal(view.issue.region,'Thur Thur');assert.equal(view.issue.place,'Alberich');assert.equal(view.issue.date,'Ciclo seco');assert.equal(view.issue.price,10);
  assert.equal(view.issue.blocks[0].section,'local');
  assert.match(view.notice,/Escrito em Dracônico — Agripino não entende/);
  assert.match(languageNoticeHTML(view),/qd-lang-notice/);
});

test('quem entende, Mestre e publicação em Comum veem o texto verdadeiro',()=>{
  const issue=edicao(),leitor=makeReader({isGM:false,character:actor('Ana',['draconic'])},{gameRef:game,configRef:CONFIG});
  assert.equal(readerView(issue,leitor).issue,issue);assert.equal(readerView(issue,leitor).scrambled,false);
  assert.equal(readerView(issue,makeReader({isGM:true},{gameRef:game,configRef:CONFIG})).issue.headline,'A ponte caiu');
  assert.equal(readerView(edicao({language:'common'}),makeReader(null)).notice,'');
  assert.equal(readerView(issue,makeReader({isGM:false,character:null},{gameRef:game,configRef:CONFIG})).notice,'Escrito em Dracônico — Você não entende.');
});

test('cartaz de procurado embaralha nome, motivo, local e recompensa',()=>{
  const cartaz=normalizeEdition({id:'p',kind:'wanted',language:'elvish',wantedName:'Zé do Rio',wantedReason:'Roubo',wantedLastSeen:'Porto',wantedReward:'50 moedas',wantedPortrait:'img/z.png',playerBlocks:[{id:'a',title:'Fuga',body:'Fugiu'}]});
  const out=scramblePublication(publicEdition(cartaz),'elvish');
  assert.doesNotMatch(JSON.stringify(out),/Zé|Roubo|Porto|moedas|Fuga|Fugiu/);assert.equal(out.wantedPortrait,'img/z.png');
});

test('normalizeEdition e publicEdition guardam o idioma, com padrão e validação',()=>{
  assert.equal(normalizeEdition({}).language,'common');
  assert.equal(normalizeEdition({language:'Draconic'}).language,'draconic');
  assert.equal(normalizeEdition({language:'dr aco<script>'}).language,'common');
  assert.equal(normalizeEdition({language:'x'.repeat(40)}).language,'common');
  assert.equal(sanitizeLanguageId(undefined),'common');
  assert.equal(publicEdition(edicao()).language,'draconic');
  assert.equal(publicEdition(edicao({kind:'bulletin'})).language,'draconic');
});

test('rótulo curto para cartões de venda',()=>{
  const leitor=makeReader({isGM:true},{gameRef:game,configRef:CONFIG});
  assert.equal(languageTag('draconic',leitor),'Em Dracônico');assert.equal(languageTag('common',leitor),'');assert.equal(languageTag(undefined,leitor),'');
});

test('Journal entregue guarda o texto verdadeiro com a marcação e o idioma no flag',async()=>{
  const gm={id:'gm',isGM:true},jogador={id:'p1',isGM:false};
  let criado;globalThis.JournalEntry={create:async source=>{criado=source;return source;}};
  const issue=edicao({kind:'newspaper',delivery:'grant',visibility:{mode:'users',userIds:['p1']}});
  await deliverPublication({user:gm,users:[gm,jogador],folders:[{id:'f',type:'JournalEntry',name:'QUEDAÇO — Jornais dos Jogadores'}]},issue,{userIds:['p1']});
  assert.equal(criado.flags[MODULE_ID].language,'draconic');
  const html=criado.pages[0].text.content;
  assert.match(html,/A ponte caiu/);assert.match(html,/\[lang=elvish\]Corram\[\/lang\]/);assert.doesNotMatch(html,/segredo/);
});

test('página de Journal: embaralha para quem não entende, preserva região e resolve trechos',()=>{
  const html=publicJournalHTML(edicao()),sem=makeReader({isGM:false,character:null},{gameRef:game,configRef:CONFIG});
  const out=localizeJournalHTML(html,{language:'draconic',reader:sem});
  assert.equal(out.scrambled,true);
  for(const word of ['ponte','sobreviveu','Resumo','Evitem','Corram','[lang='])assert.ok(!out.html.includes(word),word);
  assert.match(out.html,/Thur Thur/);assert.match(out.html,/<img src="modules\/x\/capa.png"/);assert.match(out.html,/O QUE SE SABE|NOTÍCIAS LOCAIS/);
  assert.match(out.notice,/Escrito em Dracônico — Você não entende/);
  const entende=makeReader({isGM:false,character:actor('Ana',['draconic','elvish'])},{gameRef:game,configRef:CONFIG});
  const lido=localizeJournalHTML(html,{language:'draconic',reader:entende});
  assert.match(lido.html,/A ponte caiu/);assert.match(lido.html,/qd-lang-translation">Corram</);assert.match(lido.notice,/Escrito em Dracônico\./);
  const comum=localizeJournalHTML(publicJournalHTML(edicao({language:'common'})),{language:'common',reader:sem});
  assert.equal(comum.notice,'');assert.match(comum.html,/A ponte caiu/);assert.match(comum.html,/qd-lang-script/);assert.doesNotMatch(comum.html,/Corram/);
});

test('trocar de personagem ou de idiomas do personagem atualiza as janelas',()=>{
  const gameRef={user:{id:'p1',character:{id:'a1'}}};
  assert.equal(changesReader({documentName:'User',id:'p1'},{character:'a2'},gameRef),true);
  assert.equal(changesReader({documentName:'User',id:'p2'},{character:'a2'},gameRef),false);
  assert.equal(changesReader({documentName:'User',id:'p1'},{name:'x'},gameRef),false);
  assert.equal(changesReader({documentName:'Actor',id:'a1'},{system:{languages:['draconic']}},gameRef),true);
  assert.equal(changesReader({documentName:'Actor',id:'a1'},{flags:{quedaco:{languageSkills:{}}}},gameRef),true);
  assert.equal(changesReader({documentName:'Actor',id:'a9'},{system:{languages:[]}},gameRef),false);
});

async function novoApp(usuario,atores=[]){
  globalThis.foundry={applications:{api:{ApplicationV2:class{}}}};
  globalThis.CONFIG=CONFIG;globalThis.game={...game,user:usuario,actors:atores,users:[]};
  const {NewspaperApp}=await import('../src/app.mjs');return new NewspaperApp();
}

test('janela do jornal: jogador que não entende vê aviso e escrita; quem entende vê o texto e a tradução do trecho',async()=>{
  const sem=await novoApp({isGM:false,character:actor('Agripino',[])});
  const page=sem.renderPage(edicao({pageCount:1,features:[]}),1);
  assert.match(page,/Escrito em Dracônico — Agripino não entende/);assert.match(page,/qd-lang-notice/);
  for(const word of ['ponte','sobreviveu','Resumo','Evitem','Corram','Aviso aos'])assert.ok(!page.includes(word),word);
  assert.match(page,/Thur Thur/);assert.match(page,/capa\.png/);
  const entende=await novoApp({isGM:false,character:actor('Ana',['draconic','elvish'])});
  const lida=entende.renderPage(edicao({pageCount:1}),1);
  assert.match(lida,/A ponte caiu/);assert.match(lida,/qd-lang-translation">Corram</);assert.match(lida,/Escrito em Dracônico\./);
});

test('janela do jornal: Mestre vê tudo e "Ler como" mostra o que o personagem escolhido veria',async()=>{
  const ana=actor('Ana',['draconic']),bia=actor('Bia',[]);
  const mestre=await novoApp({isGM:true,character:null},[ana,bia]);
  assert.match(mestre.renderPage(edicao(),1),/A ponte caiu/);
  mestre.mode='edit';mestre.previewPlayers=true;
  mestre.readAsId='ana';assert.match(mestre.renderPage(edicao(),1),/A ponte caiu/);
  mestre.readAsId='bia';const sem=mestre.renderPage(edicao(),1);assert.match(sem,/Bia não entende/);assert.doesNotMatch(sem,/A ponte caiu/);
  mestre.readAsId='';assert.match(mestre.renderPage(edicao(),1),/Você não entende/);
});

test('janela do jornal: HTML dos trechos e dos nomes é escapado',async()=>{
  const mestre=await novoApp({isGM:true});
  const page=mestre.renderPage(normalizeEdition({id:'h',language:'common',headline:'<img src=x onerror=alert(1)>',summary:'[lang=elvish]<script>alert(1)</script>[/lang]',blocks:[{id:'b',title:'<b>t</b>',body:'a [lang=draconic]<i>x</i>[/lang]'}]}),1);
  assert.doesNotMatch(page,/<img src=x|<script>|<i>x<|<b>t/);assert.match(page,/&lt;script&gt;/);
});

test('cartão de venda mostra "Em Dracônico" e esconde o texto de quem não entende',async()=>{
  const {registerPurchaseSocket}=await import('../src/socket.mjs'),{refreshPublicEditions}=await import('../src/store.mjs');
  let listener,prompt;
  globalThis.ui={notifications:{error:message=>assert.fail(message),warn:()=>{}}};
  globalThis.foundry={applications:{api:{DialogV2:{prompt:async options=>{prompt=options;return null;}}}}};
  const gameRef={...game,user:{id:'p1',isGM:false,character:actor('Agripino',[])},actors:[{id:'hero',name:'Heroína',type:'character',isOwner:true}],socket:{on:(_c,callback)=>{listener=callback;}}};
  registerPurchaseSocket(gameRef);
  const venda=extra=>({id:'v',kind:'newspaper',delivery:'purchase',visibility:{mode:'players'},status:'available',availability:5,price:1,vendor:'Nália',headline:'Manchete secreta',summary:'Resumo secreto',...extra});
  refreshPublicEditions({editions:[venda({language:'draconic'})]},gameRef);await listener({type:'offer',editionId:'v'});
  assert.match(prompt.content,/Em (Draconic|Dracônico)/);assert.doesNotMatch(prompt.content,/secret/);assert.match(prompt.ok.label,/Comprar exemplar/);
  refreshPublicEditions({editions:[venda({id:'w'})]},gameRef);await listener({type:'offer',editionId:'w'});
  assert.doesNotMatch(prompt.content,/qd-sale-language/);assert.match(prompt.content,/Manchete secreta/);
});

test('editor: Redação tem o idioma da publicação e o botão de marcar; a prévia do jogador tem "Ler como"',async()=>{
  const ana=actor('Ana',['draconic']),mestre=await novoApp({isGM:true},[ana,{...actor('Mercador',[]),hasPlayerOwner:false}]);
  const issue=edicao({language:'elvish'});mestre.draft=issue;mestre.selected=()=>null;
  mestre.mode='edit';mestre.wizardStep=3;const redacao=mestre.renderEditor();
  assert.match(redacao,/Idioma da publicação/);assert.match(redacao,/<option value="elvish" selected>Élfico/);assert.match(redacao,/data-action="lang-wrap"/);assert.match(redacao,/name="langChoice"/);
  mestre.wizardStep=4;mestre.previewPlayers=false;assert.doesNotMatch(mestre.renderEditor(),/Ler como/);
  mestre.previewPlayers=true;const previa=mestre.renderEditor();
  assert.match(previa,/Ler como/);assert.match(previa,/value="ana"/);assert.doesNotMatch(previa,/Mercador/);assert.match(previa,/não entende/);
});
test('trecho em idioma conhecido continua legível dentro de publicação que o leitor não entende',()=>{
  const leitor=makeReader({isGM:false,character:actor('Bia',['elvish'])},{gameRef:game,configRef:CONFIG});
  const view=readerView(edicao(),leitor);
  assert.equal(view.scrambled,true);assert.ok(JSON.stringify(view.issue).includes('Corram'));assert.ok(!JSON.stringify(view.issue).includes('ponte'));
  const out=localizeJournalHTML(publicJournalHTML(edicao()),{language:'draconic',reader:leitor});
  assert.match(out.html,/qd-lang-translation">Corram</);assert.ok(!out.html.includes('ponte'));assert.ok(!out.html.includes('[lang='));
});
