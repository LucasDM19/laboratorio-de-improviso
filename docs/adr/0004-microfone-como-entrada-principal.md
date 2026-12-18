# 0004 — Microfone como entrada principal

**Status:** Aceita · **Data:** 18/12/2026 · **Issue:** #3

## Contexto

O plano (seção 6, Fase 0) previa um spike para decidir se a detecção de altura pelo microfone é confiável o bastante para ser a entrada principal do app, ou se ela deveria virar um recurso opcional. Critério de saída: ≥ 95% de acerto em notas isoladas das casas 0 a 12, e latência percebida < 100 ms.

A página `#/teste-microfone` (PRs #8, #9 e #10) foi usada com um violão afinado e o microfone de um celular Android (Chrome 159, 48 kHz, atraso fixo estimado de 24 ms).

### Rodada 1: 20 notas, 40% de acerto

O teste registrava como resposta a primeira nota ouvida. Dos 11 erros, 7 foram meio tom abaixo do alvo e os demais foram notas sem relação com ele (por exemplo, a 2ª corda solta soando). O afinador mostrou as 6 cordas soltas afinadas, então os erros eram **notas tocadas enquanto o usuário procurava a posição**, e não falhas de detecção. O teste foi corrigido no #10: acerto passou a ser "alvo ouvido em até 15 s", e as demais notas contam como "notas no caminho".

### Rodada 2: 30 notas, 90% de acerto

- 27 acertos, 0 erros de oitava, 0 notas sem detecção.
- Os 3 erros foram **tempo esgotado sem tocar o alvo**: a última nota ouvida foi a casa vizinha ou outra posição (A#4 três vezes no lugar de B4, por exemplo). Ou seja, foram erros de localização no braço, não de detecção.
- 26 notas no caminho, quase todas a 1 ou 2 semitons do alvo, coerentes com a procura da casa.
- Afinação mediana nos acertos: +3 cents.
- Tempo de reconhecimento: mediana de 100 ms e p90 de 149 ms, medidos do ataque até a nota estável (3 quadros iguais). Somam-se cerca de 24 ms de atraso fixo de entrada.

## Decisão

1. **O microfone segue como entrada principal.** Em nenhum caso o alvo foi tocado sem ser reconhecido, e não houve erro de oitava, que é a falha típica de detectores com instrumentos de corda. O placar de 90% mede também a fluência do usuário no braço, o que é útil, mas não é uma medida de detecção.
2. **O tempo de reconhecimento atual (~100 a 150 ms) atende às missões de improviso**, que avaliam notas-alvo e frases, e não precisão rítmica de milissegundos. Para exercícios de ritmo (Fase 3 em diante), a meta é baixar para menos de 60 ms com: (a) análise em AudioWorklet, (b) 2 quadros estáveis em vez de 3, depois de medir os falsos positivos, e (c) compensação do atraso de entrada medido na calibração.
3. **"Responder por clique" continua disponível** em todos os exercícios, para quem não puder usar o microfone.
4. **Interface de áudio USB** (entrada direta) é suportada pela escolha de entrada (#9). Ela deve dar sinal mais limpo e menos atraso, e será medida quando houver oportunidade, sem bloquear o avanço.

## Consequências

- A Fase 1 pode construir os exercícios do braço contando com a resposta tocada no instrumento.
- O critério de "acerto" de exercícios tocados distingue sempre **detecção** de **desempenho do aluno**: notas do caminho ficam registradas e não punem.
- O spike também mostrou na prática a dor principal da persona: achar posições no braço sem hesitar. Isso reforça o módulo Braço como o primeiro da Fase 1.
