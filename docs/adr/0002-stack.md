# 0002 — Stack: TypeScript, React, Vite, Tone.js

**Status:** Aceita · **Data:** 17/12/2026

## Contexto

Precisamos de UI interativa (braço da guitarra, telas de sessão), áudio com tempo preciso (bases e metrônomo), detecção de altura em tempo real e um modelo musical confiável. O projeto é mantido por uma pessoa com ajuda de IA, então ferramentas populares e bem documentadas valem mais que novidade.

## Decisão

- **TypeScript** (modo estrito) em todo o código.
- **React 19 + Vite 8** para UI e build; **vite-plugin-pwa** para offline e instalação.
- **Tone.js** para síntese, agendamento e bases.
- **pitchy** (McLeod Pitch Method) dentro de um AudioWorklet para detecção de altura.
- **tonal** para nomes e estruturas de notas, intervalos, acordes e escalas.
- **Zustand** para estado, **Dexie** para IndexedDB.
- **Biome** para lint/formatação, **Vitest** para unidade, **Playwright** para ponta a ponta.

## Consequências

- Ecossistema grande; fácil achar exemplos e ajuda.
- Tone.js e pitchy prendem o áudio ao navegador; aceitável porque o produto é web.
- Svelte ou Solid gerariam bundles menores, mas o ganho não compensa a menor familiaridade.
