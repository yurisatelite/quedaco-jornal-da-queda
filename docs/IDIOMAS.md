# Idiomas no Jornal da Queda

Substitui o uso do Polyglot dentro da família QUEDAÇO. Funciona no jornal, no Journal entregue, no diário/calendário e no chat.

## Marcação

`[lang=draconic]texto em português[/lang]` — o que fica entre as marcas é o texto legível (a tradução).

- Quem **não entende** o idioma vê só a escrita (símbolos do idioma).
- Quem **entende** vê a escrita e, logo abaixo, a tradução (linha dupla).
- Mestra vê tudo. Comum nunca precisa de marcação.
- Quem entende = jogadores donos de uma ficha cujo `system.languages` (Skyfall) inclui o idioma.

## Onde usar

- **Editor do jornal (etapa Redação):** selecione um trecho em qualquer texto e use *Marcar a seleção neste idioma*. "Ver como jogador" mostra a versão sem tradução.
- **Chat:** `/idioma draconico Fuja daqui` (também `/lang`, `/falar`). Jogadores só podem falar idiomas das próprias fichas.
- **Journal/diário (calendário):** digite a marcação à mão. Salvar com idioma que a pessoa não conhece é bloqueado (Mestra isenta).

## Limites conhecidos

- A tradução fica no texto do documento; a ocultação é feita na tela (como no Polyglot). Não protege contra quem inspeciona os dados.
- Uma marcação precisa estar em um único parágrafo (no editor de Journal, não atravesse quebras de parágrafo).
- A API pública expõe `api.languages` (`list`, `knownBy`, `writableBy`, `validate`, `render`) para outros módulos QUEDAÇO.
