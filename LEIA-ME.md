# Portfólio · Gabriel Dias

Site estático em várias páginas. Não precisa de build: abra o `index.html` no navegador.

## Estrutura

    index.html                início + menu das 7 páginas
    quem-sou-eu.html          01
    e-commerce.html           02
    sistemas-internos.html    03
    xsports-tv.html           04
    campanhas-redes.html      05
    projetos-web.html         06
    stack-contato.html        07
    assets/style.css          todo o visual (cores, fontes, grades, galerias, visualizador, cards bloqueados)
    assets/site.js            espaços de imagem, menu, terminal, navegação pelo teclado
    assets/galeria.js         visualizador em tela cheia (← →, Esc) e modal "Conteúdo protegido" (páginas 02 a 05)
    assets/desmontar.js       física do comando `desmontar`
    assets/img/               fotos; subpastas ecommerce/, xsports/, campanhas/ (WebP + JPG de reserva, 1x e 2x)
    assets/video/             vídeos H.264 (até 8 MB cada)
    assets/logos/  assets/icons/  assets/Curriculo_Gabriel_Dias.pdf

## Galerias, vídeos e cards bloqueados

- **Galeria:** `<div class="gal">` com `<figure class="shot"><button class="vw" data-viewer="grupo" data-full="…" data-full-jpg="…" data-alt="…" data-cap="…">`. O mesmo `data-viewer` forma o grupo do visualizador (← → entre as peças). `data-tall` abre a página inteira com rolagem; sem ele a imagem cabe na tela.
- **Imagens:** `<picture>` com WebP (`-480`/`-960` etc.) e o `.jpg` de reserva. Banners têm versão celular (`-cel`).
- **Vídeo:** `<video controls muted playsinline preload="none" poster="…">`. Nada toca sozinho; o áudio é ligado no controle.
- **Card bloqueado (03):** `.card.locked` com esqueleto de CSS (`.skel`), botão `.lock-btn` (`data-lock` = nome do sistema) e o `<dialog id="lockdlg">` da página. Não há imagem por trás.
- **Desmontar:** cada `.gal` e cada `.phones` é um corpo só.

## Espaços de imagem ainda vazios

Cada espaço tracejado mostra o nome do arquivo que ele espera. Salve a imagem em `assets/img/` com esse nome e recarregue: ela aparece sozinha (use JPG; o espaço recorta para caber). Veja `IMAGENS.md` para tamanhos e alts.

**e-commerce.html:** `marca-propria-01.jpg`, `marca-propria-02.jpg`, `marca-propria-03.jpg`, `carrinho.jpg`, `loja-kalunga.jpg`, `loja-faber-castell.jpg`, `loja-epson.jpg`, `loja-brother.jpg`

**xsports-tv.html:** `xsports-home.jpg`, `xsports-classificacao.jpg`, `xsports-time.jpg`

**projetos-web.html:** `janikian-home.jpg`, `janikian-email.jpg`, `janikian-mobile.jpg`, `doce-afeto-loja.jpg`, `doce-afeto-painel.jpg`

## Movimento contínuo da home

Seis efeitos em `index.html`, todos pausáveis pelo botão "Pausar movimento" (a escolha fica no `localStorage`). Respeitam `prefers-reduced-motion` e pausam fora da tela e com a aba oculta.

| Efeito | HTML | CSS (`assets/style.css`, bloco "Movimento contínuo") | JS (`assets/site.js`) |
|---|---|---|---|
| Grão de filme | `.grain` (fim do `.hero-band`) + `assets/img/grain.png` | `.grain`, `.grain-layer`, `@keyframes grain-shift` | controlador (`.loop`) |
| Faixa de TV | `.tv-strip` | `.tv-strip`, `.tv-track`, `@keyframes tv-run` | controlador |
| Selo "no ar" | `.seal` | `.seal`, `.seal-dot`, `@keyframes seal-pulse` | relógio (`.seal-time`) |
| Digitação `.gabriel {…}` | dentro do terminal (`.term-intro`) | `.term-intro`, `.term-caret` | `typeIntro()` |
| Logos em esteira | `.logos` (2 `.logos-row`) | `.logos-*`, `@keyframes belt-left/right` | controlador |
| Foto com profundidade | `.hero-photo img` | `.hero-photo img` (scale 1.04, só ≥1100px) | parallax horizontal (rAF) |

**Desligar um efeito:** no `<html>` do `index.html`, `data-off="grain marquee belt seal code parallax terminal"` (qualquer subconjunto, separado por espaço). Ex.: `<html lang="pt-BR" data-off="grain">`.

## Terminal e temas

Todas as páginas têm a pílula `›_ terminal` (canto inferior direito). Celular: gaveta que sobe de baixo (arraste a barra para fechar). Desktop: janela flutuante arrastável; na home, a partir de 1100px, ela já nasce aberta na parede vazia da foto. A tecla ` (crase) abre e fecha. Nada nele é necessário para usar o site.

Comandos: `help`, `ls`, `cd <pagina>`, `whoami`, `contato`, `cv`, `tema claro|escuro|papel`, `desmontar`, `montar`, `atalho on|off`, `clear`, `exit`, mais dois segredos (`sudo contratar gabriel`; `sudo rm -rf /` chama o desmontar). Em telas largas, digitar qualquer tecla com nenhum campo focado abre o terminal já com o caractere (desligue com `atalho off`; fica salvo). ↑/↓ percorrem o histórico.

| Parte | Onde |
|---|---|
| Terminal (DOM, gaveta, janela, teclado virtual, comandos, tema) | `assets/site.js`, bloco "Terminal" (`initTerminal`) |
| Estilo do terminal, temas, tema com transição | `assets/style.css`, "Terminal", "tema", `html[data-theme]` |
| Física do `desmontar` (página inteira, limite de 80 corpos no desktop e 30 no celular) | `assets/desmontar.js` + `assets/vendor/matter.min.js` (só baixam quando o comando é usado) |
| Letreiro (uma faixa, na borda inferior do hero) | `.tv-strip` no fim de `.hero-band`; CSS "faixa de TV" |
| Logos (uma fileira full-bleed, `--h` por logo no `style` de cada `<img>`) | `.logos-sec` em `index.html`; CSS "marcas"; duração medida em `measureBelt()` (site.js) |
| Fundos escuros (degradê + grão estático) | variável `--floor-bg` em `:root` e em cada tema; `assets/img/grain-dark.png` |
| Tema aplicado antes da pintura | script no `<head>` de cada página |

Com movimento reduzido ou com o botão de pausa ativo: a introdução aparece já escrita, o tema troca sem transição e `desmontar` só esmaece os blocos (sem física).

## Navegação

- Setas ← → do teclado passam para a página anterior e a próxima; Esc volta ao menu.
- A transição entre páginas funciona no Chrome, no Edge e no Safari recentes; nos outros navegadores a página só abre normalmente.

## Publicar no GitHub Pages

1. Copie tudo desta pasta para o repositório `port`, substituindo os arquivos antigos.
2. Faça commit e push. O site atualiza em gabriieldiis.github.io/port em alguns minutos.
