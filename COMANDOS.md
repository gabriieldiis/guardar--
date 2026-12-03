# Comandos do terminal

Gerado a partir do código (`assets/site.js`, função `run()` e o bloco "Terminal"; `assets/desmontar.js` para a física).
Os comandos ignoram maiúsculas e acentos (`TEMA Escuro` = `tema escuro`).

## Comandos

| Comando | O que faz | Observações |
|---|---|---|
| `help` | lista os comandos | apelidos: `ajuda`, `?` |
| `ls` | lista as 8 páginas, marcando a atual | `00 inicio`, `01 quem-sou-eu`, `02 e-commerce`, `03 sistemas-internos`, `04 xsports-tv`, `05 campanhas-redes`, `06 projetos-web`, `07 stack-contato` |
| `cd <pagina>` | abre a página | aceita o nome (`cd e-commerce`), o número (`cd 05`) ou prefixo de 3+ letras (`cd sis`, `cd cam`); `cd`, `cd ..` e `cd ~` vão para o início; página inexistente → "página não encontrada" |
| `whoami` | nome, cargo e tempo de Kalunga | |
| `contato` | e-mail, telefone, LinkedIn e Behance (com links) | |
| `cv` | baixa `assets/Curriculo_Gabriel_Dias.pdf` | |
| `tema claro\|escuro\|papel` | troca o tema e salva a escolha | sem argumento mostra o tema atual; sem animação se houver movimento reduzido ou pausa |
| `desmontar` | derruba a página inteira (física) | com movimento reduzido ou pausa, só esmaece as seções; se a física não carregar: "não deu para desmontar agora" |
| `montar` | põe tudo de volta no lugar e restaura a rolagem | o botão "Remontar" faz o mesmo |
| `atalho on\|off` | liga/desliga "digitar em qualquer tecla abre o terminal" | salvo em `localStorage` (`term-shortcut`); sem argumento mostra o estado |
| `clear` | limpa a tela do terminal | apelido: `limpar` |
| `exit` | fecha o terminal | apelido: `sair` |

Comando desconhecido responde `comando não encontrado: … digite help.`

## Segredos
| Entrada | Resposta |
|---|---|
| `sudo contratar gabriel` | "acesso concedido" e um link para `stack-contato` |
| `sudo rm -rf /` | "Boa tentativa... brincadeira. Lá vai." e chama o `desmontar` (também vale `sudo rm -rf`, `sudo rm -rf /*` e `sudo rm -rf ~`) |

## Teclado e gestos
| Ação | Efeito |
|---|---|
| `` ` `` (crase / tecla `Backquote`) | abre e fecha o terminal. Dentro do campo só o caractere `` ` `` fecha (a tecla do apóstrofo no ABNT2 não). `Dead` e composição são ignorados |
| qualquer tecla que produza caractere (largura > 700px, nenhum campo focado) | abre o terminal já com o caractere. Fora: espaço, Tab, Enter, setas, Esc e atalhos com Ctrl/Alt/Meta. Desligue com `atalho off` |
| `Esc` dentro do terminal | fecha só o terminal (não navega entre páginas) |
| `↑` / `↓` no campo | percorre o histórico |
| `Enter` | executa |
| celular | pílula `›_ terminal` abre a gaveta; arraste a barra para baixo (ou toque no ×) para fechar |
| desktop | a barra de título arrasta a janela; na home (≥ 1100px) ela já nasce aberta |

## Fora do ar / não implementado
O arquivo `COMANDOS.md` não existia na raiz do projeto antes desta versão, então não havia lista anterior para corrigir. Nenhum comando documentado aqui está ausente do código, e nenhum comando do código ficou sem documentação.

## Desmontar: regras de física (`assets/desmontar.js`)
- Seleção exclusiva: nenhum corpo é ancestral ou descendente de outro (checado com `Set`).
- Tamanho máximo de um corpo: 45% da largura e 40% da altura da tela, e um orçamento de área para a pilha caber à vista; blocos grandes encolhem ~250ms antes de cair.
- Camadas: os maiores ficam embaixo; o bloco arrastado sobe ao topo; o terminal e o "Remontar" ficam acima de tudo.
- Limite: 80 corpos no desktop, 30 no celular (agrupa esteira, stats, blocos `.split` e seções abaixo da dobra antes de juntar as palavras de um título). Cada galeria (`.gal`) e cada grade de stories (`.phones`) é um corpo só.
- Modo de desenvolvimento: abra a página com `?dev` (ou `localStorage.dev = "1"`) para registrar no console quantos corpos foram criados e de quais seletores.
