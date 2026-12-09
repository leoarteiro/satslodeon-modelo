// Configuração do seu cinema. Edite os valores entre aspas (o guia completo está no README.md).
// Depois, edite também catalog.json, profile.json, manifest.webmanifest, regras.html e icon.svg.
export const CONFIG = {
  // Nome que aparece no app, nas páginas e nos eventos Nostr que ele assina.
  appName: "Meu Cinema",
  // Título da página inicial: [primeira parte, parte na cor de destaque]. Use ["Nome"] para uma cor só.
  logo: ["Meu ", "Cinema"],
  tagline: "Filmes independentes, mantidos por quem assiste",
  // Aviso no topo da página inicial (troque por null para esconder).
  notice: {
    title: "🛠️ Em construção",
    detail: "Este cinema foi feito com o modelo do Satslodeon.",
  },
  // Texto no topo da janela de apoio.
  donateIntro: "Sua doação vai direto para a carteira Lightning do projeto e ajuda a manter este cinema no ar.",

  // Chave Nostr (npub) do projeto, que assina o catálogo publicado no Nostr. Só catálogos dela são aceitos.
  // Vazio (""): o site usa só o próprio catalog.json e esconde o formulário de opinião.
  catalogNpub: "",
  // Cópia do catálogo na web, usada só por um app Android quando o Nostr falha. Deixe "".
  remoteCatalogUrl: "",

  // Endereço público do seu site (ex.: "https://seunome.github.io/meu-cinema/"), usado nos links de
  // compartilhar e no código para incorporar vídeos. Vazio (""): usa o endereço em que o site está aberto.
  siteUrl: "",

  // Página que explica como enviar uma obra para o seu cinema ("" esconde o link).
  publishWorkPage: "",
  // Endereço do código-fonte deste site. Se você MUDAR o código (qualquer arquivo de js/, css/ ou das
  // páginas, além deste config e do catálogo), troque pelo endereço do seu repositório: a licença
  // AGPL-3.0 pede que o código modificado fique disponível para quem usa o site.
  sourceUrl: "https://github.com/leoarteiro/satslodeon-modelo",
};
