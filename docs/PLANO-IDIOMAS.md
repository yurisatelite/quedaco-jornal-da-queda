# Idiomas no Jornal da Queda — plano

Mesmas regras do QUEDAÇO 0.25.1 (ficha com Interpretar / Dialogar, anotações por personagem).

## Regras

1. **Quem lê é o personagem ativo** do jogador (`game.user.character`, o mesmo do "Escrevendo como" do QUEDAÇO). Trocou de personagem, troca o que entende. Sem personagem ativo: só Comum.
2. **Entender = Interpretar.** O personagem entende um idioma se ele está em `system.languages` e a marca `flags.quedaco.languageSkills.<id>.interpretar` não é `false` (marca ausente = true). Comum sempre. Mestre entende tudo.
3. **Idioma da publicação.** Cada publicação tem um campo `language` (padrão `common`), escolhido na etapa Redação. Se o leitor não entende, todo o texto (manchete, subtítulo, resumo, títulos e textos das matérias, campos do cartaz de procurado) aparece embaralhado na escrita do idioma, com o aviso "Escrito em Dracônico — Agripino não entende". Imagens, região, data e preço continuam visíveis.
4. **Trechos em outro idioma** dentro de uma publicação: marcação `[lang=draconic]texto[/lang]`. Quem não entende vê só a escrita (glifos); quem entende vê a escrita e a tradução logo abaixo (linha dupla). Botão "Marcar a seleção neste idioma" na Redação.
5. **Só o Mestre escreve publicações**, então não há regra de Dialogar aqui.
6. **Mestre:** vê tudo. Em "Ver como jogador", escolhe "Ler como" um personagem de jogador para conferir o que ele veria.
7. **Journal entregue / comprado:** a página guarda o texto verdadeiro e o idioma (`flags.quedaco-jornal-da-queda.language`). Ao abrir, o texto é embaralhado na tela para quem não entende, pelo personagem ativo. Trocar de personagem atualiza janelas abertas.
8. **Venda:** o cartão de venda mostra "Em Dracônico"; a compra continua liberada.
9. **Fora do escopo:** chat, diário do calendário e anotações (as anotações são do QUEDAÇO).

## Limite conhecido

O texto verdadeiro chega ao computador do jogador (configuração `publicEditions` e páginas do Journal). A ocultação é na tela, como no Polyglot. Quem inspeciona os dados consegue ler.

## Pronto quando

- `npm test` passa, com testes novos das regras puras.
- No Foundry de teste: Mestre cria publicação em Dracônico com um trecho em Élfico; jogador com personagem que interpreta Dracônico lê; troca para personagem sem Dracônico e vê embaralhado com o aviso; Journal entregue se comporta igual; nenhum erro no console.
