import { describe, expect, it } from 'vitest';
import { criarAleatorio, escolherPonderado, inteiroEntre } from '../exercises/aleatorio';
import { gerarPerguntas } from '../exercises/braco';
import { gerarPerguntasOuvido } from '../exercises/ouvido';
import {
  chaveDoItem,
  estaDevido,
  estadoDosItens,
  itensParaRevisar,
  pesoDoItem,
  ponderadorDeRevisao,
  type TentativaParaRevisao,
} from './revisao';

const DIA = 86_400_000;
const t = (alvo: string, acerto: boolean, dia: number, exercicio = 'ouvido:intervalo-melodico') =>
  ({ exercicio, alvo, acerto, data: dia * DIA }) satisfies TentativaParaRevisao;

describe('caixas de Leitner', () => {
  it('sobe uma caixa a cada acerto (até 5) e volta à 1 no erro', () => {
    const e = estadoDosItens([t('3M', true, 1), t('3M', true, 2), t('3M', true, 3)]).get(
      'ouvido:intervalo-melodico|3M',
    );
    expect(e).toEqual({ caixa: 4, ultima: 3 * DIA, acertos: 3, erros: 0 });
    const muitos = Array.from({ length: 9 }, (_, i) => t('5P', true, i));
    expect(estadoDosItens(muitos).get('ouvido:intervalo-melodico|5P')?.caixa).toBe(5);
    const errou = estadoDosItens([...muitos, t('5P', false, 10)]).get(
      'ouvido:intervalo-melodico|5P',
    );
    expect(errou).toMatchObject({ caixa: 1, erros: 1, acertos: 9 });
  });

  it('ordena as tentativas pela data antes de calcular', () => {
    const e = estadoDosItens([t('3m', false, 5), t('3m', true, 1)]).get(
      'ouvido:intervalo-melodico|3m',
    );
    expect(e?.caixa).toBe(1);
  });

  it('no intervalo do braço, o item é o intervalo, não a casa de partida', () => {
    expect(chaveDoItem('braco:intervalo', 'A2+3M')).toBe('braco:intervalo|3M');
    expect(chaveDoItem('braco:nota', 'G')).toBe('braco:nota|G');
    const e = estadoDosItens([
      t('A2+3M', false, 1, 'braco:intervalo'),
      t('C3+3M', true, 2, 'braco:intervalo'),
    ]);
    expect(e.get('braco:intervalo|3M')).toMatchObject({ caixa: 2, acertos: 1, erros: 1 });
  });
});

describe('quando rever', () => {
  it('caixa 1 já, caixa 2 em 1 dia, caixa 3 em 3 dias...', () => {
    const base = { ultima: 10 * DIA, acertos: 0, erros: 0 };
    expect(estaDevido({ ...base, caixa: 1 }, 10 * DIA)).toBe(true);
    expect(estaDevido({ ...base, caixa: 2 }, 10.5 * DIA)).toBe(false);
    expect(estaDevido({ ...base, caixa: 2 }, 11 * DIA)).toBe(true);
    expect(estaDevido({ ...base, caixa: 3 }, 12 * DIA)).toBe(false);
    expect(estaDevido({ ...base, caixa: 5 }, 24 * DIA)).toBe(true);
  });

  it('pesa mais o que você errou e menos o que domina', () => {
    const base = { ultima: 0, acertos: 0, erros: 0 };
    expect(pesoDoItem(undefined, 0)).toBe(1);
    expect(pesoDoItem({ ...base, caixa: 1 }, 0)).toBe(4);
    expect(pesoDoItem({ ...base, caixa: 2 }, DIA)).toBe(2);
    expect(pesoDoItem({ ...base, caixa: 4 }, 8 * DIA)).toBe(1);
    expect(pesoDoItem({ ...base, caixa: 4 }, DIA)).toBe(0.25);
  });

  it('lista os itens errados que estão vencidos', () => {
    const tentativas = [t('3m', false, 1), t('3M', true, 1), t('6M', false, 1), t('6M', true, 2)];
    expect(itensParaRevisar('ouvido:intervalo-melodico', tentativas, 2 * DIA)).toEqual(['3m']);
    expect(itensParaRevisar('ouvido:intervalo-melodico', tentativas, 3 * DIA)).toEqual([
      '3m',
      '6M',
    ]);
    expect(itensParaRevisar('ouvido:triades', tentativas, 3 * DIA)).toEqual([]);
  });
});

describe('escolherPonderado', () => {
  it('com pesos iguais, sorteia igual a inteiroEntre', () => {
    const a = criarAleatorio(5);
    const b = criarAleatorio(5);
    const lista = ['a', 'b', 'c', 'd', 'e'];
    for (let i = 0; i < 50; i++) {
      expect(escolherPonderado(a, lista)).toBe(lista[inteiroEntre(b, 0, 4)]);
    }
  });

  it('respeita os pesos e trata casos-limite', () => {
    const r = criarAleatorio(1);
    const contagem = { a: 0, b: 0 };
    for (let i = 0; i < 2000; i++)
      contagem[escolherPonderado(r, ['a', 'b'] as const, (x) => (x === 'a' ? 9 : 1))]++;
    expect(contagem.a / 2000).toBeGreaterThan(0.85);
    expect(
      escolherPonderado(
        () => 0.5,
        ['x', 'y'],
        () => 0,
      ),
    ).toBe('y');
    expect(
      escolherPonderado(
        () => 0.999999999,
        ['x', 'y'],
        () => 1,
      ),
    ).toBe('y');
    expect(() => escolherPonderado(r, [])).toThrow();
  });
});

describe('integração com os geradores', () => {
  it('o intervalo errado aparece muito mais no ouvido', () => {
    const agora = 2 * DIA;
    const pondera = ponderadorDeRevisao(
      'ouvido:intervalo-melodico',
      [t('3m', false, 1), t('5P', true, 1)],
      agora,
    );
    const perguntas = gerarPerguntasOuvido('intervalo-melodico', 400, 3, 1, pondera);
    const n = (r: string) => perguntas.filter((p) => p.resposta === r).length;
    // pesos: 3m=4, 3M=1, 8P=1, 5P=2 (caixa 2, vencido em 1 dia)
    expect(n('3m')).toBeGreaterThan(n('3M') * 2.5);
  });

  it('a nota errada aparece muito mais no braço', () => {
    const pondera = ponderadorDeRevisao('braco:nota', [t('G', false, 1, 'braco:nota')], DIA);
    const perguntas = gerarPerguntas('nota', 300, 4, { casaMin: 5, casaMax: 8 }, pondera);
    const sol = perguntas.filter((p) => p.tipo === 'nota' && p.classe === 'G').length;
    expect(sol / 300).toBeGreaterThan(0.15); // 4/15 ≈ 27%, contra 1/12 ≈ 8% sem revisão
  });

  it('pondera arpejos pela cifra', () => {
    const pondera = (cifra: string) => (cifra === 'Am7' ? 1000 : 0.001);
    const [p] = gerarPerguntas('arpejo', 1, 1, { casaMin: 5, casaMax: 8 }, pondera);
    expect(p?.tipo === 'arpejo' && p.cifra).toBe('Am7');
  });
});
