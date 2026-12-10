# Touge Drift

Jogo de drift com Toyota AE86 em Akina e na cidade. O código recuperado do preview está em `game.js`, com estilos em `styles.css`; não é necessário compilar para publicar.

## Executar localmente

Sirva a pasta por HTTP, por exemplo com `python3 -m http.server 8000`, e acesse `http://localhost:8000/` em um navegador com WebGL. As preferências e o progresso ficam salvos no navegador.

## Controles

W/S aceleram e freiam, A/D dirigem, espaço aciona o freio de mão, R reposiciona o veículo, C alterna entre as câmeras panorâmica, próxima e interna (a visão interna acompanha suavemente a direção do deslizamento, sem seguir as rodas), L liga/desliga os faróis retráteis com animação (na garagem eles ficam desligados) e X aciona o pisca-alerta. Segure Z e pressione X para ligar ou desligar a seta conjugada. Arraste o mouse sobre a pista para girar qualquer câmera e pressione V para centralizá-la. No celular, arraste uma área livre da pista para olhar e use **Mais → Centrar** para voltar; os controles de direção continuam funcionando ao mesmo tempo.

Na garagem é possível mudar as cores da carroceria, dos faróis e das chamas, além de regular a intensidade do fogo de 0% a 200%. As chamas aparecem em situações como trocas de marcha e desaceleração; 0% as desliga. Em **Estética**, ajuste o offset (de -150 a +150 mm) e a cambagem (de -30° a +30°) das rodas e equipe os aerofólios Ducktail ou Rocket Bunny. Colisões com o tráfego e com as barreiras reduzem o ganho do combo atual em 50%.

## Publicação

A ação `.github/workflows/deploy-pages.yml` publica a pasta do jogo no GitHub Pages quando há push para `main`. Configure o Pages do repositório para usar **GitHub Actions** como fonte.

As fontes Barlow são distribuídas sob a licença em `fonts/OFL.txt`.

Na garagem, a aba **Pintura** reúne as cores do carro, dos faróis e do fogo, além de adesivos: Vazio, Panda com segunda cor, e Drift com patrocínios fictícios e nome do piloto. Em cada cor, toque em **Personalizar** para abrir a paleta e escolher qualquer tonalidade. As escolhas aparecem na prévia e no jogo e são salvas no navegador. Durante a sessão, pressione **Tab** para abrir as missões; a tela de missões mostra “EM BREVE”. Em Akina Pass há uma estrada de terra com relevo que atravessa a montanha.

Na primeira visita, escolha **Modo mobile** ou **Modo desktop**; a escolha é salva no navegador e pode ser alterada em Configurações. Em seguida, informe um nome de piloto de 2 a 10 caracteres, que também pode ser alterado em Configurações. No mobile, o HUD mantém velocidade, pausa e controles principais visíveis; toque em **MAIS** para acessar luzes, mapa, câmera e reposicionamento. O editor de controles continua disponível. O motor usa síntese de seis cilindros turbo inspirada no 2JZ, não uma gravação de um Supra. O núcleo de síntese em `audio/engine-worklet.js` é de RawCommit, sob a licença MIT em `audio/LICENSE-engine-synth.txt`; navegadores sem AudioWorklet usam o som anterior como alternativa.

Em **Configurações → Cenário → Clima**, escolha tempo limpo, chuva, neve ou névoa; a escolha fica salva e funciona em Akina e na cidade. A chuva traz gotas, água escorrendo e poças visuais; a neve reduz a aderência dos pneus e a névoa limita a visibilidade. A cabine tem painel completo, bancos de corrida, pedais animados, câmbio sequencial e freio de mão hidráulico; as mãos acompanham o volante e os controles. Na chuva, uma resistência pequena e dependente da velocidade simula o deslocamento de água na pista, sem alterar a aderência já existente nem os efeitos visuais da chuva. A estrada de terra em Akina tem cercas de madeira e casinhas próximas à floresta.

Na oficina de **Upgrades e cust.**, o AE86 tem uma representação 3D estilizada do motor 2JZ. Ao selecionar uma peça, o capô abre e a câmera se aproxima da peça no cofre, ou muda para a traseira ou lateral; pistões e comando usam uma vista técnica em corte. O turbo só aparece instalado após a compra, e a admissão muda em cada nível. A potência exibida continua usando o balanceamento do jogo, não dados reais do 2JZ.
