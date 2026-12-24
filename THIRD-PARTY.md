# Componentes e créditos

Este projeto de fãs é independente e não é associado à Riot Games. Conforme a política oficial Riot Games Legal Jibber-Jabber:

> *"Jungle Gap isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc."*

Os nomes e referências de League of Legends pertencem aos respectivos titulares. O minimapa de referência foi fornecido pelo autor do projeto; o terreno foi derivado dele para esta experiência de treino. As estruturas são SVGs do projeto.

| Componente | Origem | Licença |
| --- | --- | --- |
| PeerJS 1.5.4 | https://github.com/peers/peerjs | MIT; `licenses/PeerJS-MIT.txt` |
| Lucide 1.43.0 | https://github.com/lucide-icons/lucide | ISC/MIT notices; `licenses/Lucide-ISC.txt`. A página usa `assets/vendor/lucide-hub.js`, só com os ícones necessários, gerado por `npm run icones` |
| Press Start 2P | https://github.com/google/fonts/tree/main/ofl/pressstart2p | SIL OFL; arquivo em `licenses/` |
| Chakra Petch | https://github.com/google/fonts/tree/main/ofl/chakrapetch | SIL OFL; arquivo em `licenses/` |
| Share Tech Mono | https://github.com/google/fonts/tree/main/ofl/sharetechmono | SIL OFL; arquivo em `licenses/` |
| Space Grotesk | https://github.com/google/fonts/tree/main/ofl/spacegrotesk | SIL OFL; arquivo em `licenses/` |
| Vocabulário PT-BR | https://github.com/pythonprobr/palavras | MPL 2.0; `licenses/Portuguese-MPL-2.0.txt` |

O vocabulário distribuído em `data/wordbomb-lexicon.js` contém o código-fonte da lista normalizada: minúsculas, decomposição de acentos, remoção de não letras, deduplicação e filtro de 3–20 caracteres. Esse arquivo permanece sob MPL 2.0. Fontes e bibliotecas visuais são servidas localmente. As fontes factuais das perguntas de Fake Answer estão registradas em cada pergunta e aparecem após a revelação.

Ícone Smite: asset SummonerSmite do Riot Data Dragon, servido localmente sem edição: https://ddragon.leagueoflegends.com/cdn/15.1.1/img/spell/SummonerSmite.png . Usado como favicon e identificador do Jungle Gap neste projeto de fãs.
Retratos dos champions: 118 imagens de 120 × 120 px do Riot Data Dragon 15.1.1, servidas localmente em `assets/champions/`. O catálogo de nomes e aliases fica em `data/jungle-portraits.js`. Origem: https://ddragon.leagueoflegends.com/cdn/15.1.1/data/en_US/champion.json e https://ddragon.leagueoflegends.com/cdn/15.1.1/img/champion/{id}.png . Documentação: https://developer.riotgames.com/docs/lol#data-dragon . Os arquivos PNG originais são preservados; o recorte circular é feito apenas na apresentação. Os pequenos símbolos dos camps foram desenhados em SVG para este projeto.

## Modo de marca (uso comercial)

A página `marca/` não carrega Riftle, Jungle Gap, nomes, retratos nem ícones da Riot Games, e o arquivo da marca é recusado se pedir esses jogos. O que os cinco jogos liberados usam:

| Item | Situação para uso comercial |
| --- | --- |
| Chakra Petch, Space Grotesk, Share Tech Mono | SIL OFL 1.1: permitido. Não vender os arquivos de fonte sozinhos. |
| PeerJS | MIT: permitido, mantendo `licenses/PeerJS-MIT.txt`. |
| Dicionário (Cinco Letras e Bomba de Palavras) | MPL 2.0: permitido. O arquivo da lista continua sob MPL e aberto, com o aviso de origem no cabeçalho. |
| Sons | Sintetizados no navegador por `js/audio.js`. Não há gravação de terceiros. |
| Imagens | Só a logo da marca. Os emojis são desenhados pela fonte do aparelho. DiceBear não é usado. |
| Perguntas do Blefe | Texto do projeto, com link para a página da NASA de onde veio o fato. Isso não indica apoio da NASA. |
| QR code | Gerador próprio em `js/marca/qr.js`. QR Code é marca registrada da DENSO WAVE. |

Os jogos têm nomes descritivos nesse modo (Cinco Letras, Bomba de Palavras, Reflexo, Stop, Blefe) para não usar nome de produto de terceiros em ação comercial. A logo da Lanchonete Exemplo foi desenhada para este projeto e a marca é fictícia.
