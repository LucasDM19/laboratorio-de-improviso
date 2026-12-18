# Estrutura de `src/`

Regras de dependência (ver seção 4.1 do plano): `core` não importa nada do projeto; `exercises` e `progress` importam só `core`; `audio`, `storage` e `ui` ficam nas bordas; `app` liga tudo.

| Pasta           | Conteúdo                                                                     |
| --------------- | ---------------------------------------------------------------------------- |
| `core/`         | Modelo musical puro: notas, intervalos, acordes, escalas, braço, progressões |
| `exercises/`    | Geradores e corretores de exercícios (determinísticos, com seed)             |
| `audio/engine/` | Síntese, bases e metrônomo (Tone.js)                                         |
| `audio/input/`  | Microfone e detecção de altura                                               |
| `progress/`     | XP, níveis, sequência, revisão espaçada, mapa de domínio                     |
| `storage/`      | IndexedDB (Dexie), migrações, exportar/importar                              |
| `ui/`           | Componentes visuais                                                          |
| `app/`          | Telas, rotas e estado global                                                 |
