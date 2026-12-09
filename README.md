# Modelo do Satslodeon: crie o seu cinema independente

Este é o site do [Satslodeon](https://leoarteiro.github.io/satslodeon/) pronto para você copiar: uma vitrine de filmes e
animações independentes em que o público assiste de graça e **apoia com sats** (Bitcoin pela rede Lightning).
Você dá o nome que quiser, monta o seu catálogo e recebe os apoios na sua carteira.

O que já vem pronto:

- página inicial com as obras, player em tela cheia e barra de meta de arrecadação;
- apoio em sats por **QR code**, link `lightning:` ou extensão de carteira (WebLN), direto para a sua Lightning Address;
- vídeos nos servidores **Blossom** (rede Nostr), com troca de vídeo entre espectadores (**P2P**) e filmes longos em **HLS**;
- catálogo que pode ser **assinado e publicado no Nostr**, para atualizar sem mexer no site;
- instalação como app no computador e no Raspberry Pi; funciona sem conta, sem cadastro e sem servidor próprio.

O catálogo de exemplo traz quatro filmes livres (Sita Sings the Blues, Big Buck Bunny, Sintel e Viagem à Lua) para você
ver tudo funcionando. Troque pelas suas obras quando quiser.

> **Beta.** O Satslodeon ainda está em testes. Este modelo é atualizado junto com ele.
> O aplicativo para Android ainda não faz parte do modelo.

---

## Sumário

1. [O que você precisa](#1-o-que-você-precisa)
2. [Pôr o seu cinema no ar (GitHub Pages)](#2-pôr-o-seu-cinema-no-ar-github-pages)
3. [Dar a sua cara: nome, textos e ícone](#3-dar-a-sua-cara-nome-textos-e-ícone)
4. [Montar o catálogo](#4-montar-o-catálogo)
5. [Enviar vídeos e capas para o Blossom](#5-enviar-vídeos-e-capas-para-o-blossom)
6. [Publicar o catálogo no Nostr (opcional)](#6-publicar-o-catálogo-no-nostr-opcional)
7. [Outras hospedagens: Raspberry Pi e nsite](#7-outras-hospedagens-raspberry-pi-e-nsite)
8. [Contar visualizações (opcional)](#8-contar-visualizações-opcional)
9. [Receber as atualizações do modelo](#9-receber-as-atualizações-do-modelo)
10. [Licença](#10-licença)

---

## 1. O que você precisa

- **Uma conta no GitHub** (grátis). É onde o site fica hospedado. Não precisa saber programar: tudo se faz pelo navegador.
- **Uma carteira Lightning com Lightning Address** (algo como `voce@carteira.com`). A doação pede a cobrança direto do
  navegador, então o serviço precisa permitir isso. Em 02/12/2026 estes permitiam: ZBD, Alby, Wallet of Satoshi, Blink,
  Coinos, Primal, Strike, Minibits e npub.cash. Seja qual for a sua, faça um teste de apoio depois de configurar.
- **Obras que você pode exibir:** suas, de quem autorizou por escrito, ou com licença livre (Creative Commons, domínio público).
- **Opcional, mas recomendado: uma chave Nostr só do projeto** (não use a sua pessoal). Com ela você envia vídeos ao Blossom
  e publica o catálogo no Nostr. Dá para criar uma em qualquer app Nostr (Primal, Amethyst, Damus…) e usá-la por:
  - uma **extensão de navegador** (NIP-07), como [Alby](https://getalby.com) ou [nos2x](https://github.com/fiatjaf/nos2x): serve para tudo;
  - o app **Amber** no celular Android: serve para publicar o catálogo (não para enviar vídeos).

  **Nunca** cole a chave secreta (`nsec`) em nenhuma página, nem neste site. As páginas só pedem assinaturas à extensão ou ao Amber.

## 2. Pôr o seu cinema no ar (GitHub Pages)

1. No topo desta página, clique em **Use this template → Create a new repository**.
2. Dê um nome ao repositório (por exemplo `meucinema`), deixe **Public** e clique em **Create repository**.
3. No seu repositório novo, vá em **Settings → Pages**. Em **Build and deployment**, escolha **Source: Deploy from a branch**,
   **Branch: main** e pasta **/ (root)**, e clique em **Save**.
4. Espere um ou dois minutos e recarregue a página de Settings → Pages: aparece o endereço do seu site,
   no formato `https://SEU-USUARIO.github.io/meucinema/`.

Pronto: o seu cinema já está no ar, com o nome "Meu Cinema" e os filmes de exemplo.

**Como editar um arquivo pelo navegador:** no repositório, clique no arquivo, depois no ícone de lápis (**Edit this file**),
faça a mudança e clique em **Commit changes**. O site se atualiza sozinho em um ou dois minutos
(se não mudar, recarregue a página com Ctrl+Shift+R).

## 3. Dar a sua cara: nome, textos e ícone

| Arquivo | O que trocar |
|---|---|
| `js/config.js` | **O principal.** Nome, título da página inicial, frase, aviso do topo, texto do apoio, chave Nostr e o endereço do site (`siteUrl`, usado nos links de compartilhar). Cada linha tem um comentário explicando. |
| `manifest.webmanifest` | `name`, `short_name` e `description`: é o nome que aparece quando alguém instala o site como app. |
| `icon.svg` | O ícone do site e do app instalado (formato SVG, quadrado). |
| `regras.html` | As regras e a política de privacidade. O modelo traz um rascunho com os trechos a preencher **marcados em amarelo**. Revise tudo e apague o aviso do topo. |
| `profile.json` | O perfil do projeto no Nostr (nome, descrição, imagem, Lightning Address). Só é usado se você publicar no Nostr (seção 6). |
| `index.html` | Opcional: o `<title>` e a `description`, que aparecem nos buscadores e nas prévias de link. |

Nas outras páginas (instalar, enviar, publicar), o nome "Satslodeon" é trocado sozinho pelo nome do `config.js`.

## 4. Montar o catálogo

Tudo o que o público vê (obras, meta, carteira) está em `catalog.json`. Os campos principais:

```json
{
  "lightningAddress": "voce@carteira.com",
  "goal": {
    "label": "🎬 Ajude a terminar o nosso próximo curta",
    "raisedSats": 0,
    "targetSats": 100000
  },
  "blossomServers": ["https://blossom.primal.net", "https://nostr.download", "https://blossom.band"],
  "works": [
    {
      "id": "meu-curta",
      "title": "Meu Curta",
      "description": "Direção de Fulana, 2026.",
      "video": { "sha256": "…", "ext": ".mp4", "fallback": ["https://exemplo.org/meu-curta.mp4"] },
      "poster": { "sha256": "…", "ext": ".webp", "fallback": ["posters/meu-curta.webp"] }
    }
  ]
}
```

- **`lightningAddress`:** para onde vão os apoios. Enquanto ficar vazio (`""`), a barra de apoio não aparece.
- **`goal`:** a frase e a meta da barra. Atualize `raisedSats` à mão quando quiser mostrar o quanto já entrou.
- **`works`:** a lista de obras, na ordem em que aparecem. O `id` é curto, sem espaços nem acentos, e não deve mudar depois.
- **`video` e `poster`:** cada arquivo pode vir do Blossom (`sha256`, gerado pela página de envio, seção 5) e/ou de links
  diretos em `fallback`. O player tenta os servidores Blossom e, se nenhum responder, os links da lista.
  - Só com link direto também funciona: `"video": { "sha256": null, "ext": ".mp4", "fallback": ["https://…/filme.mp4"] }`.
    O link precisa ser do arquivo de vídeo em si (termina em `.mp4`), não de uma página do YouTube ou Vimeo.
    O Internet Archive (archive.org) é uma boa opção para obras livres.
  - A capa pode ficar no próprio repositório: envie a imagem para a pasta `posters/` (botão **Add file → Upload files**)
    e use `"fallback": ["posters/nome.webp"]`. Formato em pé (2:3), como cartaz de cinema.

Dica: o arquivo precisa continuar sendo JSON válido (vírgulas entre os itens, aspas retas). Se o site parar de mostrar
as obras depois de uma edição, cole o conteúdo em um validador de JSON para achar o erro.

### Compartilhar e incorporar

Cada vídeo tem o botão **↗ Compartilhar**: WhatsApp, Telegram, X, Facebook, Bluesky, e-mail, o link direto e o código
para **incorporar o player em outro site** (um `<iframe>` que aponta para `embed.html?obra=<id>`, como no YouTube).

O link compartilhado é `obra/<id>/`: uma pagininha com o título e a capa da obra (o que aparece na prévia do WhatsApp e
das redes) que leva direto ao vídeo. Essas páginas são geradas a partir do `catalog.json`, com Python 3 e Pillow:

```
python3 tools/gerar-paginas-obras.py .
```

Rode de novo sempre que acrescentar ou mudar uma obra e suba a pasta `obra/`. Preencha antes o `siteUrl` em
`js/config.js`: sem ele, algumas redes não mostram a imagem da prévia. Obra sem página ainda pode ser incorporada, mas o
link de compartilhar dela dá erro até você gerar a página.

## 5. Enviar vídeos e capas para o Blossom

O Blossom guarda cada arquivo pelo seu "código de identidade" (o hash SHA-256): o mesmo vídeo tem o mesmo endereço em
todos os servidores, e o player confere se o arquivo não foi trocado.

1. Abra `https://SEU-USUARIO.github.io/meucinema/upload.html` no computador, com a **extensão Nostr** instalada.
2. Conecte a extensão, escolha os vídeos e as capas e marque os servidores.
3. A página envia ao primeiro servidor que aceitar e pede cópias aos outros. No fim, mostra o **trecho pronto para colar**
   no `video` ou no `poster` da obra, no `catalog.json`.

Limites: servidores gratuitos costumam aceitar arquivos de até cerca de **20 a 100 MB** (curtas). Para filmes longos,
o modelo traz `tools/hls-pack.py`, que divide o filme em pedaços pequenos (HLS, duas qualidades). Ele roda no computador
e precisa de Python 3 e ffmpeg: `python3 tools/hls-pack.py filme.mp4 saida/`. Depois, na página de envio, escolha a pasta
`saida/blobs` inteira.

## 6. Publicar o catálogo no Nostr (opcional)

Publicar no Nostr deixa o catálogo assinado pela chave do projeto e espalhado em vários relays. Quem abre o site recebe a
versão mais nova na hora, mesmo que o arquivo do site seja antigo.

1. Abra `publicar-catalogo.html` no seu site e conecte a **chave do projeto** (extensão ou Amber pelo QR code).
   Como `catalogNpub` ainda está vazio, a página mostra a sua `npub`.
2. Copie essa `npub` para `catalogNpub` no `js/config.js` e salve. Daqui para a frente, o site só aceita catálogos
   assinados por ela.
3. Volte a `publicar-catalogo.html` e clique em **Assinar e publicar**. A página mostra quais relays aceitaram.
4. Na mesma página você também pode publicar o **perfil** do projeto (`profile.json`) e ler as **opiniões** enviadas
   pelo formulário `opiniao.html`, que aparece no site assim que a chave está definida.

Toda vez que mudar o `catalog.json`, publique de novo. Importante: com a chave definida, **o catálogo do Nostr vale mais que
o arquivo**. Se você editar o `catalog.json` e não publicar, o site continua mostrando a versão publicada.

## 7. Outras hospedagens: Raspberry Pi e nsite

### Num Raspberry Pi (ou em qualquer computador)

Baixe o seu repositório (**Code → Download ZIP**, ou `git clone`), entre na pasta e sirva os arquivos:

```bash
cd meucinema
python3 -m http.server 8080
```

- No próprio Raspberry Pi, abra `http://localhost:8080`. Ele funciona por completo e dá para usar o **modo TV**
  (tela cheia ao ligar) explicado na página `instalar.html`.
- Em outros aparelhos da mesma rede, use `http://IP-DO-RASPBERRY:8080`. Sem `https`, porém, os navegadores não deixam
  **instalar como app** e desligam parte do **P2P** e da cópia para usar sem internet. Os vídeos tocam normalmente.
- Para ter `https` e abrir pela internet, o caminho mais simples é manter o GitHub Pages (ou o nsite, abaixo).
  Quem já tem experiência pode usar um túnel (Cloudflare Tunnel, Tailscale Funnel) ou um servidor como o Caddy.

### No nsite (o site guardado na rede Nostr)

A seção 5 de `publicar-catalogo.html` envia a pasta do site ao Blossom e publica uma lista assinada pela chave do projeto.
O site passa a abrir em `https://SUA-NPUB.nsite.lol/`, sem depender do GitHub. Requer a chave definida (seção 6).

## 8. Contar visualizações (opcional)

O site pode contar quantas pessoas assistiram cada obra (depois de 30 segundos assistidos), sem cookies, pelo
[GoatCounter](https://www.goatcounter.com):

1. Crie uma conta grátis no GoatCounter e escolha um código (por exemplo `meucinema`).
2. Em **Settings**, ligue **Allow adding visitor counts on your website** (para o número aparecer no site).
3. No `catalog.json`, acrescente: `"stats": { "goatcounter": "https://meucinema.goatcounter.com", "since": "2026-12-02" }`.
4. Conte isso no `regras.html` (seção 2), como faz o Satslodeon.

## 9. Receber as atualizações do modelo

Este modelo é atualizado junto com o Satslodeon. Para trazer as novidades sem perder as suas mudanças, os arquivos que
são "seus" ficam separados dos arquivos do sistema:

- **Seus:** `js/config.js`, `catalog.json`, `profile.json`, `manifest.webmanifest`, `icon.svg`, `regras.html`, `posters/`, `obra/`.
- **Do sistema:** todo o resto (`js/`, `css/`, `vendor/` e as outras páginas).

Para atualizar, copie do modelo os arquivos do sistema que mudaram, sem tocar nos seus. As mudanças de cada versão
aparecem no [histórico de commits](https://github.com/leoarteiro/satslodeon-modelo/commits/main) do modelo.

## 10. Licença

O código deste modelo é distribuído sob a licença **[GNU AGPL-3.0](LICENSE)**.

- Você pode usar, copiar, modificar e distribuir, inclusive para fins comerciais.
- Se você **modificar o código** e colocar o site no ar, precisa oferecer o código modificado a quem usa o site,
  sob a mesma licença. Basta manter o seu repositório público e apontar `sourceUrl` (em `js/config.js`) para ele:
  o site mostra o link na página "Crie o seu".
- Trocar textos, nome, ícone e catálogo é uso normal, não exige nada além de manter a licença.

As bibliotecas em `vendor/` são de terceiros e têm as próprias licenças (MIT, Apache-2.0 e Unlicense), listadas em
[`vendor/LEIAME.md`](vendor/LEIAME.md).

As obras do catálogo de exemplo pertencem aos seus autores e seguem as próprias licenças (Creative Commons ou domínio
público). As suas obras continuam suas.

Satslodeon © 2026 Leonardo ([leoarteiro](https://github.com/leoarteiro)).
