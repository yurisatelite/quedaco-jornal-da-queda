import test from 'node:test';
import assert from 'node:assert/strict';
import {IMAGE_LIMIT,normalizeImages,rememberImage,renderImages,showImage} from '../src/images.mjs';

test('imagem nova sobe para o topo e a repetida não duplica',()=>{
  let list=rememberImage([], {src:'a.webp',title:'Taverna'},1);
  list=rememberImage(list,{src:'b.webp',title:'Ponte'},2);
  const firstId=list[1].id;
  list=rememberImage(list,{src:'a.webp'},3);
  assert.deepEqual(list.map(image=>image.src),['a.webp','b.webp']);
  assert.equal(list[0].title,'Taverna');assert.equal(list[0].shownAt,3);assert.equal(list[0].id,firstId);
  assert.throws(()=>rememberImage(list,{src:''}),/endereço/);
});

test('lista guardada tem limite e descarta entradas sem endereço',()=>{
  const many=Array.from({length:IMAGE_LIMIT+5},(_,index)=>({src:`${index}.png`}));
  assert.equal(normalizeImages([...many,{title:'sem src'}]).length,IMAGE_LIMIT);
  assert.deepEqual(normalizeImages('lixo'),[]);
});

test('seção do jornal escapa o título e oferece mostrar de novo',()=>{
  const html=renderImages([{id:'x',src:'a.png',title:'<b>Vilã</b>'}]);
  assert.match(html,/show-image/);assert.match(html,/forget-image/);assert.doesNotMatch(html,/<b>Vilã/);
  assert.match(renderImages([]),/Nenhuma ainda/);
});

test('só a Mestra mostra imagem',async()=>{
  await assert.rejects(showImage({src:'a.png'},{user:{isGM:false}}),/Mestre/);
});
