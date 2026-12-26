# Modo de marca: uma marca nova em 5 minutos

O cliente lê o QR code da mesa, escreve o apelido e joga com quem está na mesma mesa. Quem soma mais pontos na rodada ganha o prêmio da casa. Exemplo pronto: `/?marca=exemplo`.

## Criar

1. Copie `marcas/exemplo.json` para `marcas/nome-da-loja.json`. O nome do arquivo vira o endereço: `/?marca=nome-da-loja` (letras minúsculas, números e hífen).
2. Coloque a logo em `marcas/logos/` (SVG, PNG, WebP ou JPG, até 200 KB). Use só logo que a loja autorizou.
3. Preencha o arquivo e **apague a linha `exemplo`**, que mostra o aviso de marca fictícia.
4. Rode `npm run marcas`. Ele aponta cada erro pelo nome do campo.
5. Rode `npm start` e abra `http://127.0.0.1:8080/?marca=nome-da-loja`. Depois publique como em `DEPLOY.md`.

| Campo | O que colocar |
| --- | --- |
| `nome`, `chamada` | Até 40 e 80 letras. Só texto. |
| `cores` | `principal` (botões), `destaque` (faixa e vencedor) e `fundo`, em `#RRGGBB`. A cor do texto é escolhida sozinha. |
| `estampa` | `lisa`, `xadrez` ou `listras` |
| `premio` | `nome`, `regra`, `validadeMinutos` (5 a 1440) e `minJogadores` (2 a 8) |
| `rodada` | `partidas` (1 a 7) e `ritmo` (`curto` ou `normal`) |
| `jogos` | `termo` (Cinco Letras), `wordbomb` (Bomba de Palavras), `reflex` (Reflexo), `stop` (Stop), `fake` (Blefe, 3 pessoas ou mais) e `virada` (Folhinha da Virada, 3 a 10 pessoas) |
| `instagram` | Opcional: `@usuario` ou o link do perfil |

Riftle e Jungle Gap são recusados: usam material da Riot Games, que não pode entrar em ação comercial.

## Imprimir

Abra `/?marca=nome-da-loja&folha=1` **no site publicado**, escolha A5 ou A6 e a faixa de mesas. Cada mesa tem seu próprio código. Leia uma folha com o celular antes de imprimir todas.

## No balcão: conferir o prêmio

1. O relógio está andando e marca a hora certa?
2. Peça para tocar no relógio: a cor muda na hora. Em print ou foto, não muda.
3. O código é igual no celular de outra pessoa da mesa?
4. Está no prazo? Anote o código na comanda e toque duas vezes em **Marcar como entregue**.

**O limite disso:** tudo roda no navegador, sem servidor. A conferência é visual e feita por quem atende. Alguém com conhecimento técnico consegue falsificar a tela, e o sistema não impede a mesma mesa de ganhar de novo. Use prêmio de valor baixo e deixe o limite escrito na regra.

## Bom saber

- O celular de quem abriu a mesa comanda a rodada. Se ele fechar a página, a rodada acaba. O prêmio já ganho continua salvo no celular do vencedor.
- Os celulares se conectam direto entre si. Algumas redes bloqueiam isso: teste no Wi-Fi do local e no 4G. O serviço que apresenta os celulares é o PeerJS Cloud, gratuito e sem garantia. Para cliente pagante, configure um servidor próprio (veja `DEPLOY.md`).
- **Promoção e lei:** aqui o prêmio é por pontuação, e empate se resolve com outra partida. Sorteio, vale-brinde e outras ações com sorte podem exigir autorização prévia do governo federal (Lei 5.768/1971). Concurso por habilidade também pode, por exemplo quando depende de compra. Confirme com o contador ou advogado da loja antes de divulgar.
