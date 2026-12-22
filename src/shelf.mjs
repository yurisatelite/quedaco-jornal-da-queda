// Banca: visão geral da Mestra e comparação dos jornais à venda. Só monta HTML.
import {formatCurrency,globalPublicationIndex,publicationAccess} from './model.mjs';
import {walletTotal} from './purchase.mjs';
import {e} from './escape.mjs';
import {languageTag,plainForReader,readerView} from './languages.mjs';

/** Exatamente o que um jogador pode ver à venda: índice público, sem bastidores. */
export const shelfEditions=editions=>globalPublicationIndex(editions).filter(issue=>publicationAccess(issue,{isGM:false}).buy);

/** Situação em uma frase. "Disponível" sozinho não quer dizer que os jogadores veem. */
export function situation(issue){
  const global=issue.visibility?.mode==='players'&&['show','purchase'].includes(issue.delivery)&&issue.kind!=='encounter-card';
  if(global&&issue.delivery==='show')return {group:'seen',label:'Todos os jogadores podem ler'};
  if(global&&publicationAccess(issue,{isGM:false}).buy)return {group:'sale',label:'À venda para os jogadores'};
  if(global)return {group:'seen',label:issue.status==='soldout'||issue.availability<1?'Esgotado: aparece, mas ninguém compra':'Aparece para os jogadores, sem venda'};
  if(issue.delivery==='grant'&&issue.visibility?.mode!=='gm')return {group:'seen',label:'Entregue só a quem você escolheu'};
  return {group:'hidden',label:issue.status==='draft'?'Rascunho: só você vê':'Só você vê'};
}
export const canPutOnSale=issue=>issue.kind==='newspaper'&&issue.status==='available'&&issue.availability>0&&(issue.delivery==='private'||(issue.delivery==='purchase'&&issue.visibility?.mode!=='players'));

const copies=count=>count===1?'1 exemplar':`${count} exemplares`;
const where=issue=>[issue.region,issue.place].filter(Boolean).join(' · ');
const button=(action,icon,label,extra='')=>`<button type="button" data-action="${action}" ${extra}><i class="fa-solid ${icon}"></i> ${e(label)}</button>`;

export function renderOverview(editions){
  const onSale=shelfEditions(editions).length;
  const row=issue=>{
    const state=situation(issue),id=`data-id="${e(issue.id)}"`;
    const facts=[where(issue)||'Sem região',...(issue.kind==='newspaper'?[`Preço ${formatCurrency(issue.price)}`,`Restam ${copies(issue.availability)}`]:[])];
    return `<li class="qd-row is-${state.group}"><div class="qd-row-text"><strong>${e(issue.headline||issue.title)}</strong><span>${e(facts.join(' — '))}</span><em>${e(state.label)}</em></div><div class="qd-row-actions">${button('select','fa-book-open','Abrir',id)}${canPutOnSale(issue)?button('put-on-sale','fa-store','Colocar à venda',id):''}${state.group==='sale'?button('take-off-sale','fa-eye-slash','Tirar da venda',id):''}</div></li>`;
  };
  const group=(key,title,hint)=>{const list=editions.filter(issue=>situation(issue).group===key);return `<section class="qd-group"><h3>${e(title)} <b>${list.length}</b></h3><p>${e(hint)}</p>${list.length?`<ul>${list.map(row).join('')}</ul>`:''}</section>`;};
  return `<div class="qd-shelf"><header class="qd-shelf-head"><h2>O que os jogadores veem agora?</h2><p>${onSale?`${onSale===1?'1 jornal está':`${onSale} jornais estão`} à venda. Mostre a banca para eles compararem e comprarem.`:'Nenhum jornal está à venda. Use "Colocar à venda" em uma edição abaixo.'}</p><div class="qd-shelf-actions">${button('show-shelf','fa-display','Mostrar a banca na tela dos jogadores',`class="qd-cta" ${onSale?'':'disabled'}`)}${button('close-shelf','fa-xmark','Fechar a banca nas telas')}${button('shelf','fa-eye','Ver como os jogadores veem')}</div></header>${group('sale','À venda','Os jogadores comparam estes e podem comprar.')}${group('seen','Outras que os jogadores veem','Sem venda aberta.')}${group('hidden','Só você vê','Os jogadores não sabem que existem.')}</div>`;
}

export function renderShelf(editions,{isGM=false,reader,actors=[],buyerId='',ownedIds=[],regionColor=()=>'#4aa7d8'}){
  const issues=shelfEditions(editions),buyer=actors.find(actor=>actor.id===buyerId)??actors[0],money=buyer?walletTotal(buyer.system?.currency):0;
  const card=source=>{
    const view=readerView(source,reader),issue=view.issue,known=reader.known,owned=ownedIds.includes(source.id),missing=source.price-money;
    const fact=(label,value)=>`<div><dt>${e(label)}</dt><dd>${e(value)}</dd></div>`;
    let action;
    if(isGM)action='<p class="qd-card-note">Aqui o jogador vê o botão de comprar.</p>';
    else if(owned)action=button('select','fa-book-open','Você já tem: ler',`data-id="${e(source.id)}" class="qd-cta"`);
    else if(!buyer)action='<p class="qd-card-note">Você precisa de um personagem para comprar.</p>';
    else if(missing>0)action=`<p class="qd-card-note is-short">Faltam ${e(formatCurrency(missing))}</p>`;
    else action=`${button('shelf-buy','fa-coins',`Comprar por ${formatCurrency(source.price)}`,`data-id="${e(source.id)}" class="qd-cta"`)}<p class="qd-card-note">Depois sobram ${e(formatCurrency(money-source.price))}</p>`;
    return `<article class="qd-card" style="--qd-region:${e(regionColor(source.region))}">${issue.image?`<img src="${e(issue.image)}" alt="">`:''}<div class="qd-card-body"><p class="qd-card-where">${e(where(source)||'Sem região')}</p><h3>${e(plainForReader(issue.headline||issue.title,known))}</h3><p>${e(plainForReader(issue.summary,known))}</p><dl>${fact('Preço',formatCurrency(source.price))}${fact('Restam',copies(source.availability))}${fact('Páginas',source.pageCount)}${fact('Idioma',languageTag(source.language,reader).replace(/^Em /,'')||'Comum')}${fact('Vendedor',source.vendor||'Não informado')}${fact('Edição',[source.number,source.date].filter(Boolean).join(' · ')||'Sem número')}</dl>${action}</div></article>`;
  };
  const head=isGM
    ?`<p class="qd-message">Prévia: é isto que os jogadores veem. Notas e bastidores não aparecem.</p><div class="qd-shelf-actions">${button('home','fa-arrow-left','Voltar à visão geral')}</div>`
    :actors.length?`<label class="qd-buyer"><span>Quem vai pagar</span><select name="shelfBuyer">${actors.map(actor=>`<option value="${e(actor.id)}" ${actor.id===buyer.id?'selected':''}>${e(actor.name)}</option>`).join('')}</select></label><p>${e(buyer.name)} tem <strong>${e(formatCurrency(money))}</strong>.</p>`:'';
  return `<div class="qd-shelf"><header class="qd-shelf-head"><h2>Jornais à venda</h2><p>Compare a região, o assunto e o preço antes de comprar.</p>${head}</header>${issues.length?`<div class="qd-cards">${issues.map(card).join('')}</div>`:'<p class="qd-message">Não há jornais à venda agora.</p>'}</div>`;
}
