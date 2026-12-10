# Touge Drift

Jogo de drift com Toyota AE86 em Akina e na cidade. O código recuperado do preview está em `game.js`, com estilos em `styles.css`; não é necessário compilar para publicar.

## Executar localmente

Sirva a pasta por HTTP, por exemplo com `python3 -m http.server 8000`, e acesse `http://localhost:8000/` em um navegador com WebGL. As preferências e o progresso ficam salvos no navegador.

## Controles

W/S aceleram e freiam, A/D dirigem, espaço aciona o freio de mão, R reposiciona o veículo, C alterna entre as câmeras panorâmica, próxima e interna (a visão do motorista acompanha a direção), L liga/desliga os faróis e X aciona o pisca-alerta. Segure Z e pressione X para ligar ou desligar a seta conjugada. No celular, ative os controles mobile nas configurações.

Na garagem é possível mudar as cores da carroceria, dos faróis e das chamas, além de regular a intensidade do fogo de 0% a 200%. As chamas aparecem em situações como trocas de marcha e desaceleração; 0% as desliga. Em **Estética**, ajuste o offset (de -150 a +150 mm) e a cambagem (de -30° a +30°) das rodas e equipe os aerofólios Ducktail ou Rocket Bunny. Colisões com o tráfego e com as barreiras reduzem o ganho do combo atual em 50%.

## Publicação

A ação `.github/workflows/deploy-pages.yml` publica a pasta do jogo no GitHub Pages quando há push para `main`. Configure o Pages do repositório para usar **GitHub Actions** como fonte.

As fontes Barlow são distribuídas sob a licença em `fonts/OFL.txt`.

Na garagem, a aba **Pintura** reúne as cores do carro, dos faróis e do fogo. Durante a sessão, pressione **Tab** para abrir as missões; os desafios mostram o progresso da sessão atual. Em Akina Pass há uma estrada de terra com relevo que atravessa a montanha.
