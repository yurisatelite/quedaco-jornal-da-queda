import {PUBLICATION_KINDS} from './publication-policy.mjs';
import {e,multiline} from './escape.mjs';
import {renderForViewer} from './languages-runtime.mjs';
import {wantedPortraitHTML} from './wanted.mjs';
export function renderDocument(app,issue,page){
  const policy=PUBLICATION_KINDS[issue.kind];
  return `<article class="qd-paper qd-document qd-layout-${policy.layout}" data-kind="${e(issue.kind)}" data-page="${page}"><header class="qd-document-header"><small>QUEDAÇO · ${e(policy.label)}</small>${issue.kind==='encounter-card'?'<strong class="qd-gm-seal">SOMENTE MESTRA</strong>':''}<h1>${e(issue.headline||issue.title)}</h1><p>${e([issue.region,issue.place,issue.date].filter(Boolean).join(' · '))}</p></header>${page===1?wantedPortraitHTML(issue):''}${page===1?`<p class="qd-document-lead">${renderForViewer(issue.summary,{preview:app.previewPlayers})}</p>${issue.image&&issue.kind!=='wanted'?`<img class="qd-document-image" src="${e(issue.image)}" alt="">`:''}`:''}<div class="qd-document-sections">${issue.blocks.filter(block=>block.page===page).map(block=>app.renderBlock(block)).join('')}</div>${game.user.isGM&&issue.gmNotes?`<details class="qd-gm-notes"><summary>Notas exclusivas da pessoa Mestre</summary><p>${multiline(issue.gmNotes)}</p></details>`:''}<footer class="qd-byline-footer">${issue.writerPortrait?`<img src="${e(issue.writerPortrait)}" alt="">`:''}${issue.writer?`Publicado por ${e(issue.writer)}`:'Arquivo da campanha'} · ${page}/${issue.pageCount}</footer></article>`;
}
