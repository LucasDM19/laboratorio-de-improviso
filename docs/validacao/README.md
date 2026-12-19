# Validação do MVP

Material da última etapa da Fase 4 (issue #51): o Lucas usa o app por 3 semanas, e de 2 a 5 pessoas com o mesmo perfil testam. O perfil é quem estudou guitarra ou violão por alguns anos e parou na improvisação.

| Documento                                      | Para quem          | O que é                                          |
| ---------------------------------------------- | ------------------ | ------------------------------------------------ |
| [Roteiro de 3 semanas](roteiro-3-semanas.md)   | Lucas              | O que fazer em cada semana e o que anotar        |
| [Guia para testadores](guia-testadores.md)     | Testadores         | Como instalar, o que fazer em 5 sessões, e o fim |
| [Formulário de retorno](formulario-retorno.md) | Lucas e testadores | As perguntas do fim de cada semana e do fim      |

## Métricas e metas (plano, §8)

| Pergunta                   | Como medir                                                           | Meta                        |
| -------------------------- | -------------------------------------------------------------------- | --------------------------- |
| O Lucas está praticando?   | "Dias com prática" no relatório                                      | ≥ 12 de 21 dias             |
| A sessão cabe na rotina?   | "Sessões, média de N min" no relatório                               | 15–25 min                   |
| Está aprendendo?           | "Acerto em braço e ouvido", 1ª semana vs última                      | +20 pontos percentuais      |
| Está improvisando melhor?  | "Frases terminadas em nota do acorde", 1ª semana vs última           | de linha de base para ≥ 70% |
| É divertido?               | Nota de 1 a 5 no formulário de cada semana, depois de ouvir o diário | média ≥ 4                   |
| Serve para outras pessoas? | Testadores que chegam a 5 dias com prática                           | ≥ 60% completam             |

O relatório fica em **Progresso > Relatório para a validação**. Ele é calculado só no aparelho, a partir do histórico, e tem um botão "Copiar relatório" para colar no formulário. Nada é enviado para fora: a pessoa decide o que colar.

Como o relatório conta:

- **Dias com prática:** dias com pelo menos um exercício, lição ou missão nos últimos 21 dias. O diagnóstico e o teste do microfone não contam.
- **Sessões:** uma sessão termina depois de 30 minutos sem atividade. A duração vai do primeiro ao último exercício da sessão, então ela é aproximada e tende a ficar um pouco abaixo do tempo real.
- **Acerto:** média de acertos nos treinos de braço e de ouvido nos 7 primeiros e nos 7 últimos dias da janela.
- **Frases em nota do acorde:** pontuação média nas missões "termine a frase" (fração das frases que terminaram no grau pedido), nas mesmas duas semanas.

## Ao terminar

1. Juntar os formulários em `docs/validacao/resultados.md`, sem nomes nem dados pessoais dos testadores.
2. Comparar com as metas acima e abrir issues para o que não chegou lá.
3. Se as metas principais forem atingidas, criar a tag `v1.0.0`.
