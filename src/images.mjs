// Imagens mostradas: a Mestra solta uma foto no mapa (QUEDAÇO principal) e ela vem para cá.
// Fica guardada no Arquivo da Mestra e abre na tela de todo mundo pelo compartilhamento nativo do Foundry.
import {uid} from './model.mjs';
import {loadImages,saveImages} from './store.mjs';
import {e} from './escape.mjs';

export const IMAGE_LIMIT=60;
const text=value=>String(value??'').trim();

export function normalizeImage(entry={}){
  return {id:text(entry.id)||uid(),src:text(entry.src),title:text(entry.title)||'Imagem',shownAt:Number.isFinite(entry.shownAt)?entry.shownAt:0};
}
export function normalizeImages(list){
  return (Array.isArray(list)?list:[]).map(normalizeImage).filter(image=>image.src).slice(0,IMAGE_LIMIT);
}
/** A mais recente vai para o topo; a mesma imagem não se repete, só sobe. */
export function rememberImage(list,entry,now=Date.now()){
  const images=normalizeImages(list),incoming=normalizeImage({...entry,shownAt:now});
  if(!incoming.src)throw Error('Imagem sem endereço.');
  const old=images.find(image=>image.src===incoming.src);
  const merged={...incoming,id:old?.id??incoming.id,title:text(entry.title)||old?.title||incoming.title};
  return [merged,...images.filter(image=>image.src!==incoming.src)].slice(0,IMAGE_LIMIT);
}

function popout(image,gameRef){
  const ImagePopout=globalThis.foundry?.applications?.apps?.ImagePopout;
  if(!ImagePopout)throw Error('Este Foundry não tem a janela de imagem.');
  const app=new ImagePopout({src:image.src,window:{title:image.title},shareable:true});
  app.render(true);
  if(gameRef.user?.isGM)app.shareImage({title:image.title});
  return app;
}

/** Guarda no jornal e mostra a todos. Só a Mestra. */
export async function showImage({src,title}={},gameRef=game){
  if(!gameRef.user?.isGM)throw Error('Somente a pessoa Mestre pode mostrar imagens.');
  const images=rememberImage(loadImages(gameRef),{src,title});
  await saveImages(images,gameRef);
  popout(images[0],gameRef);
  return images[0];
}
export async function reshowImage(id,gameRef=game){
  const image=normalizeImages(loadImages(gameRef)).find(item=>item.id===id);if(!image)throw Error('Imagem não encontrada.');
  return showImage(image,gameRef);
}
export async function forgetImage(id,gameRef=game){
  if(!gameRef.user?.isGM)throw Error('Somente a pessoa Mestre pode apagar imagens.');
  return saveImages(normalizeImages(loadImages(gameRef)).filter(image=>image.id!==id),gameRef);
}

export function renderImages(images){
  const list=normalizeImages(images);
  const item=image=>`<li class="qd-image-row"><img src="${e(image.src)}" alt=""><strong>${e(image.title)}</strong><div class="qd-row-actions"><button type="button" data-action="show-image" data-id="${e(image.id)}"><i class="fa-solid fa-eye"></i> Mostrar de novo</button><button type="button" data-action="forget-image" data-id="${e(image.id)}"><i class="fa-solid fa-trash"></i> Tirar</button></div></li>`;
  return `<section class="qd-group qd-images"><h3>Imagens mostradas <b>${list.length}</b></h3><p>${list.length?'Solte uma foto no mapa e escolha "Mostrar como imagem" para ela entrar aqui.':'Nenhuma ainda. Solte uma foto no mapa e escolha "Mostrar como imagem".'}</p>${list.length?`<ul>${list.map(item).join('')}</ul>`:''}</section>`;
}
