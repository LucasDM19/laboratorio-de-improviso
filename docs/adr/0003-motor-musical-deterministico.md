# 0003 — Motor musical determinístico e testado

**Status:** Aceita · **Data:** 17/12/2026

## Contexto

Um app de teoria que ensina errado perde a confiança do aluno na hora. O documento de análise (doc 3, §7) alerta que IA generativa não deve ser árbitro de correção musical. Ao mesmo tempo, improviso tem várias respostas legítimas.

## Decisão

- Toda regra musical e todo critério de pontuação vivem em código puro (`src/core`, `src/exercises`), sem dependência de UI ou áudio, com cobertura de testes ≥ 90%.
- Geradores de exercício recebem uma _seed_: o mesmo exercício pode ser reproduzido para depurar.
- Critérios de improviso são **explicáveis e limitados** (nota-alvo, espaço, repetição de motivo, ritmo), nunca uma nota global do solo.
- IA generativa, se usada no futuro, só explica ou sugere; não corrige.

## Consequências

- Mais código próprio do que usar só uma biblioteca, mas cada regra é verificável.
- O aluno sempre vê por que ganhou ou perdeu pontos.
