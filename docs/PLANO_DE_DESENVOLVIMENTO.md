# Plano de desenvolvimento — Laboratório de Improviso

**Versão do plano:** 0.1 (17/12/2026)
**Autor do pedido:** Lucas
**Base de conteúdo:** [Open Music Theory, Version 2](https://viva.pressbooks.pub/openmusictheory/) (CC BY-SA 4.0, exceto onde indicado)
**Documentos de origem:** `1-conversa_inicial`, `2-ideias_de_projetos` e `3-analise_e_novas_ideias` (pasta `CursoMusical`)

---

## 1. Resumo em uma página

**O que vamos construir:** um aplicativo web (instalável, funciona offline) que transforma o Open Music Theory (OMT2) em **sessões curtas de prática com o instrumento na mão**. O foco é o guitarrista/violonista que já estudou alguns anos, parou e quer **voltar a evoluir, principalmente em improvisação**.

**Por que esta ideia, entre as dos três documentos:** o documento 3 recomenda começar por **um módulo piloto pequeno e completo** e alerta contra criar uma plataforma inteira de saída. O perfil do Lucas (7 anos de guitarra e violão, parou na etapa de improvisação, base intermediária) aponta para o piloto certo: a ponte entre **teoria que ele já viu** (intervalos, escalas, acordes) e **o que ele quer fazer** (improvisar). Isso combina quatro ideias dos documentos num único fluxo, sem dispersar:

| Ideia de origem                                                                   | Como entra no produto                                                     |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Treino auditivo gamificado (doc 2, §2.3)                                          | Módulo **Ouvido**: intervalos, qualidades de acorde, funções harmônicas   |
| Leitor interativo com teclado virtual (doc 2, §2.1)                               | Adaptado para **braço da guitarra** em vez de teclado                     |
| Oficina de ritmo e groove (doc 3, §3.3)                                           | **Bases geradas** (bateria + baixo + acordes) com swing, andamento e loop |
| Trilha "Jazz e Improvisação" (doc 2, §5.1) + diagnóstico de domínio (doc 3, §3.7) | **Trilha de improviso** com mapa de domínio por habilidade                |
| Desafios de composição e portfólio (doc 3, §3.5)                                  | **Missões de jam** gravadas e guardadas como diário de evolução           |

**O diferencial:** o app **escuta você tocar** pelo microfone (detecção de altura monofônica) e dá retorno sobre o que importa no improviso, por exemplo "você terminou 7 de 10 frases numa nota do acorde". Não é mais um quiz de teoria: é teoria aplicada no instrumento, com feedback imediato.

**Primeira entrega útil (MVP, ~6 semanas de trabalho parcial):** sessão diária de 15 a 20 minutos com aquecimento no braço, treino de ouvido e uma jam guiada sobre base gerada, com XP, sequência de dias e mapa de domínio. Tudo salvo localmente, sem conta e sem servidor.

---

## 2. Público e problema

### 2.1. Persona principal: "o guitarrista que parou"

- Estudou guitarra/violão alguns anos com professor; sabe acordes abertos e com pestana, conhece a pentatônica e talvez a escala maior em algumas posições.
- Parou na improvisação: sabe "a escala", mas o solo soa como escala subindo e descendo. Não sabe **quais notas escolher sobre cada acorde**.
- Tem pouco tempo e pouca disciplina de prática hoje; precisa de **sessões curtas, guiadas e com sensação de progresso**.
- Lê cifra e tablatura melhor que partitura.

### 2.2. Problemas que o app resolve

1. **Não saber o que praticar** → a sessão do dia é montada pelo app, com base no mapa de domínio.
2. **Teoria desconectada do braço** → todo conceito aparece no braço da guitarra e soa na hora.
3. **Improviso sem direção** → missões com objetivo claro (notas-alvo, motivos, ritmo) e retorno mensurável.
4. **Falta de motivação** → XP, sequência de dias, níveis por habilidade e um diário de gravações para ouvir a própria evolução.
5. **Leitura acadêmica densa** → o livro vira referência ("saiba mais" com link para a seção do OMT2), não o caminho principal.

### 2.3. Fora do público inicial

Iniciantes absolutos, professores e turmas (painel docente do doc 3, §3.6) e estudantes de contraponto/SATB ficam para depois.

---

## 3. Visão do produto

### 3.1. O ciclo de uma sessão (o "loop" central)

```
  1. Aquecimento (3–5 min)  →  2. Ouvido (3–5 min)  →  3. Jam guiada (5–10 min)  →  4. Revisão (1 min)
     braço da guitarra          intervalos/acordes        missão sobre base gerada      XP, domínio,
     (o app ouve você)          (você ouve e responde)    (o app ouve e pontua)         gravação no diário
```

Cada etapa liga a um conceito do OMT2 e mostra um link "Saiba mais no livro".

### 3.2. Módulos

**A. Braço (fretboard)**

- Mostrar notas, intervalos, tríades, tétrades e escalas no braço, em qualquer tom, com afinação padrão (outras afinações depois).
- Exercícios em que **o app pede e você toca**: "toque a 3ª maior de Lá na 5ª corda", "toque o arpejo de Dm7 na posição V", "encontre todas as notas Sol entre as casas 0 e 12".
- Visualização por sistema de posições (CAGED e 3 notas por corda como opções).

**B. Ouvido**

- Reconhecimento de intervalos (melódicos e harmônicos), qualidade de tríades e tétrades, graus de uma progressão (I–IV–V, ii–V–I) e "qual nota da escala é esta" em relação a um centro tonal.
- Resposta por clique **ou tocando a resposta na guitarra** (cantar/tocar é o que transfere para o improviso).
- Revisão espaçada: o que você erra volta mais vezes.

**C. Jam guiada (o coração do app)**

- Base gerada em tempo real: bateria, baixo e acordes, com estilo (blues, rock, pop, bossa, jazz swing), andamento e tom configuráveis.
- **Missões** com critério mensurável, por exemplo:
  - "Use só a pentatônica menor de Lá sobre o blues em Lá" (aquecimento).
  - "Termine cada frase na tônica ou na 5ª do acorde da vez."
  - "Toque a **3ª de cada acorde** quando ele mudar" (o clássico salto do improviso por escala para o improviso por acorde).
  - "Repita um motivo de 3 notas e varie só o ritmo."
  - "Deixe espaço: toque no máximo 2 compassos e descanse 2."
- Durante a jam, o braço mostra as notas-alvo do acorde atual e do próximo.
- Depois: pontuação por critério, gráfico simples da sessão e gravação salva no diário.

**D. Progresso e gamificação**

- XP por atividade concluída, níveis por **habilidade** (não um nível único), sequência de dias com "congelamento" para não punir um dia perdido.
- Mapa de domínio: braço, intervalos, acordes, escalas, notas-alvo, ritmo e frase.
- Desafios semanais ("chefões"): uma jam mais longa que combina as habilidades da semana.
- **Diário de gravações**: ouvir a jam da semana 1 ao lado da semana 6 é a recompensa mais honesta.

Princípio de gamificação: recompensar **prática deliberada e consistência**, não tempo de tela. Nada de punições pesadas, nem de pontuação que incentive tocar rápido e errado.

### 3.3. Trilha de improviso (conteúdo do MVP e logo depois)

| Nível | Tema                                                          | Seções do OMT2 (detalhes e links em [`content/fontes.yaml`](../content/fontes.yaml))                          |
| ----- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| 1     | Pentatônica e blues de 12 compassos                           | Pentatonic Harmony · Blues-Based Schemas · Blues Harmony · Blues Melodies and the Blues Scale · Swing Rhythms |
| 2     | Notas do acorde (arpejos de tríades) sobre I–IV–V             | Intervals · Triads · Blues Harmony                                                                            |
| 3     | Escala maior e campo harmônico; tocar "dentro" de cada acorde | Major Scales, Scale Degrees, and Key Signatures · Triads · Chord Symbols                                      |
| 4     | Tétrades e ii–V–I                                             | Seventh Chords · Chord Symbols · ii–V–I · Jazz Voicings                                                       |
| 5     | Notas-guia (3ªs e 7ªs) e resolução                            | Jazz Voicings · ii–V–I · Embellishing Chords                                                                  |
| 6     | Modos e escolha de escala por acorde                          | Introduction to Diatonic Modes · Chord-Scale Theory · Modal Schemas                                           |
| 7     | Ritmo e fraseado: síncope, deslocamento, motivo               | Rhythm and Meter in Pop Music · Drumbeats · Melody and Phrasing · Metrical Dissonance · Swing Rhythms         |
| 8     | Menor harmônica/melódica sobre V7 em tom menor                | Minor Scales, Scale Degrees, and Key Signatures · Chord-Scale Theory                                          |

O MVP entrega os níveis 1 a 3. Os demais entram nas fases seguintes.

---

## 4. Decisões técnicas

As decisões principais estão registradas como ADRs em [`docs/adr/`](adr/). Resumo:

| Tema                    | Decisão                                                                             | Por quê                                                                                                                                                   |
| ----------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Plataforma              | **App web PWA, local-first** (sem servidor no MVP)                                  | Roda no PC e no celular ao lado do instrumento, instala sem loja, funciona offline, custo zero de hospedagem. [ADR 0001](adr/0001-app-web-local-first.md) |
| Linguagem               | **TypeScript** em modo estrito                                                      | Tipagem forte para o modelo musical (nota, intervalo, acorde), menos bugs sutis.                                                                          |
| UI                      | **React 19 + Vite**                                                                 | Ecossistema grande, fácil de achar ajuda; Vite dá build rápido e PWA por plugin. [ADR 0002](adr/0002-stack.md)                                            |
| Teoria musical          | **tonal** (biblioteca) + **núcleo próprio** fino e 100% testado                     | Não reinventar nomes de acordes e escalas, mas manter as regras pedagógicas no nosso código. [ADR 0003](adr/0003-motor-musical-deterministico.md)         |
| Áudio (síntese e bases) | **Tone.js** (Web Audio)                                                             | Agendamento preciso de tempo, sintetizadores e samplers prontos.                                                                                          |
| Detecção de altura      | **pitchy** (McLeod Pitch Method) num AudioWorklet                                   | Monofônico, leve, bom para notas de guitarra. Polifonia fica fora do MVP.                                                                                 |
| Estado                  | **Zustand**                                                                         | Simples, sem cerimônia.                                                                                                                                   |
| Persistência            | **IndexedDB via Dexie**                                                             | Progresso, histórico e gravações no próprio dispositivo; exportar/importar JSON para backup.                                                              |
| Partitura/tab (fase 2)  | **VexFlow**                                                                         | Notação e tablatura quando necessário.                                                                                                                    |
| Qualidade               | **Biome** (lint + formatação), **Vitest** (unidade), **Playwright** (ponta a ponta) | Ferramentas rápidas e com pouca configuração.                                                                                                             |
| CI/CD                   | **GitHub Actions** + deploy no **GitHub Pages**                                     | Gratuito e integrado ao repositório.                                                                                                                      |

Versões estáveis consultadas no npm em 17/12/2026: vite 8.4, react 19.3, typescript 7.1, tone 15.1, tonal 6.19, pitchy 4.1, zustand 5.1, dexie 4.4, vexflow 5.12, vitest 5.1, @playwright/test 1.66, @biomejs/biome 2.6, vite-plugin-pwa 2.0. Fixar versões no `package.json` e atualizar com Dependabot.

### 4.1. Arquitetura

Segue a arquitetura em camadas do documento 3 (§5), reduzida ao que o MVP precisa:

```
src/
  core/          Modelo musical puro (sem UI, sem áudio): notas, intervalos, acordes,
                 escalas, braço/afinação, progressões. 100% testado.
  content/       Trilha, lições, missões e mapeamento para o OMT2 em arquivos de dados
                 (YAML/JSON validados por schema). Conteúdo separado do código.
  exercises/     Geradores e corretores de exercícios (determinísticos, com seed).
  audio/
    engine/      Síntese, bases (bateria/baixo/acordes), metrônomo — Tone.js.
    input/       Microfone, AudioWorklet, detecção de altura e de ataque (onset).
  progress/      XP, níveis, sequência, revisão espaçada, mapa de domínio.
  storage/       Dexie (IndexedDB), migrações, exportação/importação.
  ui/            Componentes React: braço, pianinho, telas de sessão, jam, diário.
  app/           Rotas, estado global, PWA.
```

Regras de dependência: `core` não depende de nada; `exercises` e `progress` dependem só de `core`; `audio` e `ui` ficam nas bordas. Isso deixa o que é difícil de testar (áudio, microfone) isolado do que precisa estar certo (teoria e pontuação).

### 4.2. Riscos técnicos e como reduzir

| Risco                                                      | Mitigação                                                                                                                                                                         |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Detecção de altura erra com distorção, harmônicos ou ruído | Spike técnico na Fase 0 com a guitarra real do Lucas (limpa e com drive); tolerância de afinação configurável; calibração inicial; modo "responder por clique" sempre disponível. |
| Latência de áudio no navegador (especialmente Windows)     | Medir latência ida-e-volta na calibração e compensar na pontuação; recomendar interface de áudio/fone; janela de tempo tolerante nas missões.                                     |
| Pontuação de improviso injusta ou "robótica"               | Critérios simples e explicáveis (nota-alvo, espaço, motivo), nunca um "nota de 0 a 10 do solo"; mostrar o porquê de cada ponto.                                                   |
| Escopo crescer demais                                      | MVP fechado na trilha 1–3; tudo o resto vai para o backlog com o rótulo `depois-do-mvp`.                                                                                          |
| Licença do OMT2                                            | Ver §7.                                                                                                                                                                           |

---

## 5. Boas práticas de desenvolvimento adotadas

1. **Versionamento:** Git com _trunk-based development_: `main` sempre funcionando, ramos curtos (`feat/…`, `fix/…`, `docs/…`), integrados por pull request mesmo trabalhando sozinho (o PR é o registro do porquê).
2. **Commits convencionais** (`feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`) para gerar o CHANGELOG automaticamente.
3. **Versionamento semântico** (SemVer) com tags `v0.x.y` até o MVP e `v1.0.0` quando a trilha 1–3 estiver completa e validada.
4. **Proteção do `main`:** CI verde obrigatório antes do merge.
5. **CI em todo PR:** lint (Biome), checagem de tipos (`tsc --noEmit`), testes de unidade (Vitest) com cobertura mínima de **90% em `core/` e `exercises/`**, build e testes ponta a ponta (Playwright) no fluxo principal.
6. **Testes primeiro onde há regra musical:** cada regra do `core` nasce com teste (ex.: "a 3ª de Dm7 é Fá", "Si bemol e Lá sustenido são enarmônicos mas não são o mesmo nome"). Testes baseados em propriedades (fast-check) para invariantes, como "inverter um intervalo duas vezes devolve o original".
7. **Conteúdo como dado, validado por schema:** lições e missões em arquivos versionados, validados no CI. Adicionar conteúdo não exige mexer em código.
8. **ADRs** para toda decisão difícil de desfazer.
9. **Acessibilidade desde o início** (doc 3, §3.9): navegação por teclado, contraste AA, rótulos para leitores de tela, nada que dependa só de cor (importante no braço da guitarra).
10. **Privacidade:** nenhum áudio sai do dispositivo. Sem telemetria no MVP.
11. **Definição de pronto** de cada tarefa: código revisado, testes passando, acessível por teclado, documentado no CHANGELOG, funcionando no celular e no desktop.
12. **Dependências:** Dependabot semanal, auditoria (`npm audit`) no CI.
13. **Rastreamento:** GitHub Issues + Projects (quadro Kanban), marcos (_milestones_) por fase, rótulos por módulo (`modulo:braco`, `modulo:ouvido`, `modulo:jam`, `modulo:progresso`).

---

## 6. Roteiro por fases

Estimativas pensando em **~6 a 8 horas por semana** de dedicação. Cada fase termina com algo que o Lucas usa de verdade.

### Fase 0 — Fundação e spikes (semana 1–2) → `v0.1.0`

- [ ] Projeto Vite + React + TS estrito, Biome, Vitest, Playwright, estrutura de pastas da §4.1.
- [ ] CI no GitHub Actions; deploy automático no GitHub Pages; Dependabot.
- [ ] **Spike 1 — detecção de altura:** página de teste que mostra a nota tocada na guitarra e o desvio em cents. Critério de saída: acerta ≥ 95% das notas isoladas da casa 0 à 12 em guitarra limpa, latência percebida < 100 ms.
- [ ] **Spike 2 — base gerada:** blues de 12 compassos em Lá com bateria, baixo e acordes no Tone.js, em loop, andamento ajustável, sem falhas de tempo por 5 minutos.
- [x] Mapear os capítulos exatos do OMT2 usados nos níveis 1–8 (título, URL, licença do item) → `content/fontes.yaml`.
- [ ] Decidir com base nos spikes: seguir com o microfone como entrada principal ou como opcional.

### Fase 1 — Núcleo musical e braço (semana 3–4) → `v0.2.0`

- [ ] `core/`: nota, intervalo, acorde, escala, afinação, posição no braço, progressão. Testado.
- [ ] Componente **Braço** interativo (mostra notas/intervalos/escalas; clicar toca a nota).
- [ ] Exercícios de braço com resposta por clique e por microfone.
- [ ] Armazenamento local de tentativas (Dexie).

### Fase 2 — Ouvido e progresso (semana 5–6) → `v0.3.0`

- [ ] Exercícios de intervalos e qualidade de acordes, com revisão espaçada.
- [ ] XP, níveis por habilidade, sequência de dias, mapa de domínio.
- [ ] Tela "Sessão de hoje" montando aquecimento + ouvido automaticamente.

### Fase 3 — Jam guiada (semana 7–9) → `v0.4.0`

- [ ] Gerador de bases (blues, rock/pop, bossa) com tom, andamento e estilo.
- [ ] Motor de missões: critérios de nota-alvo, espaço e motivo, com pontuação explicada.
- [ ] Gravação da jam e diário de gravações.

### Fase 4 — MVP completo e validação (semana 10–11) → `v1.0.0`

- [ ] Trilha níveis 1–3 completa (≥ 15 lições, ≥ 12 missões).
- [ ] Diagnóstico inicial curto (10 minutos) que posiciona o usuário na trilha.
- [ ] Exportar/importar progresso; PWA instalável e offline.
- [ ] **Validação:** o Lucas usa por 3 semanas e mais 2 a 5 pessoas com o mesmo perfil testam (ver §8).

### Depois do MVP (backlog priorizado)

1. Níveis 4–8 da trilha (tétrades, ii–V–I, notas-guia, modos, ritmo, menor).
2. Oficina de ritmo completa (grade rítmica, síncope, deslocamento) — doc 3, §3.3.
3. Tablatura/partitura das frases tocadas (VexFlow) e exportação MIDI para DAW — doc 3, §3.8.
4. Transcrição assistida: tocar uma frase de um solo e o app verificar.
5. Sincronização opcional na nuvem e contas, se houver usuários além do Lucas.
6. Detecção polifônica (acordes) — só se houver tecnologia madura no navegador.

---

## 7. Conteúdo e licenças

- **Código:** licença MIT.
- **Conteúdo adaptado do OMT2** (textos, explicações, exemplos) fica em `content/` sob **CC BY-SA 4.0**, com atribuição aos autores (Mark Gotham, Kyle Gullings, Chelsey Hamm, Bryn Hughes, Brian Jarvis, Megan Lavengood e John Peterson), link para a obra e para a licença, e indicação de que houve modificações.
- **Itens de terceiros** dentro do OMT2 (gravações, partituras, imagens) não são reaproveitados sem checar a licença de cada um. Por padrão, o app gera seus próprios exemplos sonoros e **aponta para o livro** em vez de copiá-lo.
- Cada lição registra a seção do OMT2 de origem num campo `fonte` (título + URL), para atualizar links se o livro mudar (risco apontado no doc 3, §7).

---

## 8. Como medir se está funcionando

| Pergunta                   | Métrica                                                       | Meta para o MVP             |
| -------------------------- | ------------------------------------------------------------- | --------------------------- |
| O Lucas está praticando?   | Dias com sessão nas 3 semanas de teste                        | ≥ 12 de 21 dias             |
| A sessão cabe na rotina?   | Duração média da sessão                                       | 15–25 min                   |
| Está aprendendo?           | Acerto em exercícios de braço e ouvido, semana 1 vs semana 3  | +20 pontos percentuais      |
| Está improvisando melhor?  | % de frases terminadas em nota do acorde nas missões          | de linha de base para ≥ 70% |
| É divertido?               | Autoavaliação de 1 a 5 ao fim de cada semana + ouvir o diário | média ≥ 4                   |
| Serve para outras pessoas? | 2 a 5 testadores com o mesmo perfil completam 5 sessões       | ≥ 60% completam             |

Todas as métricas são calculadas localmente a partir do histórico; nada é enviado para fora.

---

## 9. Próximos passos imediatos

1. Criar os _milestones_ (Fase 0 a 4) e as issues da Fase 0 no GitHub a partir deste plano.
2. Executar os dois spikes da Fase 0 com a guitarra real (limpa e com drive) e registrar o resultado num ADR.
3. Revisar este plano depois dos spikes: se a detecção de altura não for confiável, a jam passa a usar autoavaliação e gravação, e o microfone vira recurso opcional.
