# 0001 — App web PWA, local-first

**Status:** Aceita · **Data:** 17/12/2026

## Contexto

O usuário pratica com a guitarra no colo, às vezes ao lado do PC, às vezes com o celular. O projeto começa com um único usuário (o autor) e talvez alguns testadores. Não há orçamento para servidor nem necessidade de contas.

## Decisão

Construir um aplicativo web instalável (PWA) que funciona offline. Todo dado (progresso, tentativas, gravações) fica no dispositivo, em IndexedDB. Backup por exportação/importação de arquivo. Nenhum servidor no MVP; hospedagem estática no GitHub Pages.

## Consequências

- Custo zero e privacidade total: o áudio nunca sai do dispositivo.
- Sem sincronização entre PC e celular no MVP (contornável com exportar/importar).
- A Web Audio API e o microfone exigem HTTPS e permissão do usuário; o GitHub Pages atende.
- Se surgirem muitos usuários, a sincronização na nuvem entra como camada opcional, sem mudar o modelo local.
