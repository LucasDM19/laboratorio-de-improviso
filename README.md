# Laboratório de Improviso

Ferramenta interativa e gamificada para guitarristas e violonistas que estudaram, pararam e querem voltar a evoluir, principalmente em **improvisação**. Usa o [Open Music Theory, Version 2](https://viva.pressbooks.pub/openmusictheory/) como base teórica e transforma o conteúdo em sessões curtas de prática com o instrumento na mão.

> **Status:** Fase 0 (fundação). Veja o [plano de desenvolvimento](docs/PLANO_DE_DESENVOLVIMENTO.md).

## A ideia em uma frase

Toda sessão tem aquecimento no braço, treino de ouvido e uma **jam guiada sobre uma base gerada**, enquanto o app **escuta você tocar** pelo microfone e diz, por exemplo, quantas frases você terminou numa nota do acorde.

## Acesse

O app publicado fica em <https://lucasdm19.github.io/laboratorio-de-improviso/> (atualizado a cada merge no `main`).

## Rodando localmente

Requer Node.js 22 ou mais recente.

```bash
npm install
npm run dev          # servidor de desenvolvimento
npm run lint         # Biome (lint + formatação)
npm run typecheck    # TypeScript estrito
npm test             # testes de unidade (Vitest)
npm run coverage     # cobertura (mínimo 90% em core/ e exercises/)
npx playwright install chromium && npm run e2e   # ponta a ponta
npm run build        # build de produção em dist/
```

## Documentação

- [Plano de desenvolvimento](docs/PLANO_DE_DESENVOLVIMENTO.md)
- [Decisões de arquitetura (ADRs)](docs/adr/)
- [Como contribuir](CONTRIBUTING.md)

## Licenças

- Código: [MIT](LICENSE).
- Conteúdo adaptado do Open Music Theory (pasta `content/`, quando existir): [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), com atribuição a Mark Gotham, Kyle Gullings, Chelsey Hamm, Bryn Hughes, Brian Jarvis, Megan Lavengood e John Peterson. Itens de terceiros do livro não são reaproveitados sem verificar a licença própria. Este projeto não é afiliado ao Open Music Theory nem a seus autores.
