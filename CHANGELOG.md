# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/); versões seguem [SemVer](https://semver.org/lang/pt-BR/).

## [Não lançado]

### Alterado

- Base de blues com som de verdade: bateria (chimbal, caixa com nota fantasma, bumbo) e piano gravados da Versilian Community Sample Library (CC0) no lugar dos sons sintetizados, com pequenas variações de tempo e intensidade, ambiência de sala e aviso de "Carregando sons…" (cerca de 400 KB, baixados só ao tocar).

### Adicionado

- Gravação da jam com a base junto (#45): o diário agora guarda a guitarra misturada com a base (um pouco mais baixa), alinhada pelo atraso de saída e de entrada do áudio. Se a mistura não funcionar no aparelho, grava só a guitarra como antes.
- Diário de gravações (#39): com "Gravar no diário" ligado, a jam grava o som da guitarra (já no canal e com o filtro de zumbido) e guarda no aparelho junto com a missão e a pontuação. A página "Diário" lista as gravações, toca, apaga (com confirmação na própria linha) e compara a primeira com a mais recente. Mostra o espaço usado e pede ao navegador armazenamento persistente. O banco local ganhou a versão 2 (tabela de gravações) sem perder as tentativas.
- Missões de jam com pontuação explicada (#38): 9 missões nos níveis 1 a 3 (só a pentatônica, deixe espaço, termine na tônica ou na 5ª, a 3ª de cada acorde na troca, motivo com ritmo variado, 3ªs e 7ªs na bossa), descritas em `content/missoes.yaml` e validadas por schema. A jam dura as voltas da missão, para sozinha e mostra a pontuação com um exemplo concreto do que melhorar. Missão cumprida vale 40 XP (tentada, 15) e alimenta as habilidades escalas, notas-alvo, frase e ritmo, que agora aparecem no progresso. A "Sessão de hoje" ganhou uma 4ª etapa com a missão do dia; o próximo nível de missões abre com 2 cumpridas.
- Página "Jam guiada" (#37): a base toca e o braço mostra as notas do acorde da vez (pontos cheios, com grau ou nome) e as do próximo acorde (contorno tracejado), na região escolhida. O app ouve a guitarra, acende a nota que está soando e registra cada nota com o compasso e o acorde em que caiu (descontando a latência de entrada e de saída). No fim, mostra quantas notas eram do acorde e os graus mais tocados.
- Gerador de bases (#36): a página "Bases" agora tem três estilos, blues (12 compassos com shuffle), rock/pop (I–V–vi–IV com colcheias retas) e bossa nova (Imaj7, ii–V, VI7, com aro e chocalho gravados), nos 12 tons e com andamento próprio de cada estilo. Mostra o acorde de agora e o próximo, e sugere por qual escala começar. A medição técnica ficou recolhida.
- Botão "Instalar app" na página inicial (#35) quando o navegador oferece a instalação; nos outros casos, uma dica de como instalar pelo menu (ou pelo Compartilhar no iPhone). Some quando o app já está instalado.
- App instalável e offline (#28): dá para instalar no celular e no PC (ícone próprio), e depois da primeira visita tudo funciona sem internet, inclusive as amostras de áudio. Quando sai uma versão nova aparece "Nova versão disponível" com um botão "Atualizar", sem precisar de aba anônima ou Ctrl+F5.
- "Sessão de hoje" (#27): botão na página inicial que monta uma sessão de uns 10 minutos pelo seu histórico: aquecimento achando notas numa região que muda a cada dia, uma segunda etapa no braço (notas; a partir do nível 2, intervalos ou arpejos) e intervalos de ouvido no nível certo (sobe com 80% de acerto). No fim, acertos, XP ganho e sequência de dias.
- Página "Seu progresso" (#26): XP (10 por acerto, 3 por erro, nada por velocidade), nível por habilidade (braço, intervalos, acordes), sequência de dias com um dia perdido perdoado a cada 7, mapa de domínio a partir da revisão espaçada, e botões para baixar e restaurar o backup em JSON. O fim de cada rodada mostra o XP ganho.
- Revisão espaçada (#25): caixas de Leitner por item (nota, intervalo, cifra, tipo de acorde) calculadas a partir das tentativas guardadas. O que você erra volta mais vezes nos treinos do braço e do ouvido, e a rodada avisa o que está sendo revisado.
- Página "Treinar o ouvido" (#24): intervalos melódicos e harmônicos em 3 níveis (começa com 3ªs, 5ª e oitava) e qualidade de tríades e tétrades, tocados com o piano gravado. Resposta clicando ou, nos intervalos, tocando a nota de cima na guitarra (nota errada pelo microfone vira dica). Cada resposta explica como reconhecer o som ("3ª maior: aberto e alegre, como o começo de 'Oh! When the Saints'") e fica guardada no aparelho.
- Página "Treinar o braço" (#17): rodadas de 10 perguntas geradas com seed para achar uma nota (qualquer posição da região vale), tocar um intervalo a partir de uma casa e tocar um arpejo nota a nota. Resposta clicando no braço ou tocando no instrumento (pelo microfone, notas do caminho viram dica e não erro; 20 s de limite). Cada erro vem com explicação ("você tocou a 4ª justa; a 3ª maior está 1 casa abaixo"), a resposta aparece no braço e cada tentativa fica guardada no aparelho.
- Armazenamento local das tentativas de exercício no IndexedDB com Dexie (#18): migrações versionadas, consulta por exercício e data, e exportação/importação de backup em JSON (mesclar sem duplicar ou substituir, com validação antes de gravar).
- Página "Explorar o braço" (#16): braço interativo de 0 a 17 casas com as notas de qualquer escala ou acorde em 12 tônicas, rótulos de grau, nota ou nenhum, regiões prontas (aberta, posição V, VII...), som da nota ao clicar, navegação completa pelo teclado com nome acessível em cada casa e link para a seção do Open Music Theory que explica o conjunto.
- Núcleo musical (#15): 14 escalas (maior, menores, pentatônicas, blues, modos gregos) e 9 tipos de acorde com nomes em português e graus (1, b3, #11...); posições de uma nota e de uma escala/acorde numa região do braço, com o grau de cada casa e a grafia do conjunto.
- `content/fontes.yaml`: mapeamento dos 8 níveis da trilha de improviso para 21 seções do Open Music Theory (título, parte, link oficial e espelho LibreTexts, reuso só por link), validado por schema (zod) no CI (#5).
- Teste do microfone: filtro do zumbido da rede (60 Hz e harmônicos, ligado por padrão), escolha do canal (mistura, entrada 1 ou entrada 2) e volume de cada entrada, para diagnosticar interfaces de áudio.
- Página "Base de blues" (#4): blues de 12 compassos gerado com Tone.js (bateria, baixo boogie e acordes com 3ª, 7ª e 9ª), com tom, andamento de 60 a 180 bpm, shuffle, quick change, compasso atual destacado e medição de eventos atrasados.
- Núcleo musical: progressão de blues de 12 compassos em qualquer tom.
- ADR 0004: resultado do spike de detecção de altura e decisão de manter o microfone como entrada principal (#3).
- Teste guiado v2 (#3): acerto quando o alvo é tocado em até 15 s, notas do caminho registradas à parte (não contam como erro), mini braço com a posição destacada e desvio mediano de afinação no placar.
- Teste do microfone: escolha do dispositivo de entrada (microfone ou interface de áudio USB) e timbres separados para violão, amplificador e entrada direta (#3).
- Página "Teste do microfone" (#3): afinador com nota, desvio em cents, clareza e volume, e teste guiado de 20 a 50 notas entre as casas 0 e 12, com placar de acerto, erros de oitava e tempo de reconhecimento, e botão para copiar o resultado.
- Núcleo musical: conversão de frequência para nota (com cents) e mapa do braço em afinação padrão.
- CI no GitHub Actions: lint, tipos, testes com cobertura, build, auditoria de dependências e testes ponta a ponta em todo PR (#2).
- Deploy automático do `main` no GitHub Pages (#2).
- Esqueleto do projeto: Vite + React 19 + TypeScript estrito, Biome, Vitest com cobertura mínima de 90% no núcleo, Playwright (desktop e celular) e estrutura de pastas por camada (#1).
- Primeira função do núcleo musical: intervalo entre duas notas, com nome em português e respeito à grafia.

- Plano de desenvolvimento, ADRs 0001–0003, README e guia de contribuição.
