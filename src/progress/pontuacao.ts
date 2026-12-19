import { estadoDosItens, type TentativaParaRevisao } from './revisao';

/**
 * XP, níveis por habilidade, sequência de dias e mapa de domínio (issue #26). Puro: recebe as
 * tentativas guardadas. Recompensa prática e acerto, nunca velocidade (para não incentivar
 * tocar rápido e errado).
 */

export const HABILIDADES = {
  braco: 'Braço',
  intervalos: 'Intervalos',
  acordes: 'Acordes',
  escalas: 'Escalas',
  'notas-alvo': 'Notas-alvo',
  ritmo: 'Ritmo',
  frase: 'Frase',
} as const;
export type Habilidade = keyof typeof HABILIDADES;

/** Habilidades que já têm exercício (as de jam vêm das missões, issue #38). */
export const HABILIDADES_ATIVAS: readonly Habilidade[] = [
  'braco',
  'intervalos',
  'acordes',
  'escalas',
  'notas-alvo',
  'ritmo',
  'frase',
];

export function habilidadeDoExercicio(exercicio: string): Habilidade | null {
  switch (exercicio) {
    case 'braco:nota':
      return 'braco';
    case 'braco:intervalo':
    case 'ouvido:intervalo-melodico':
    case 'ouvido:intervalo-harmonico':
      return 'intervalos';
    case 'braco:arpejo':
    case 'ouvido:triades':
    case 'ouvido:tetrades':
      return 'acordes';
    case 'jam:escala':
      return 'escalas';
    case 'jam:terca-na-troca':
    case 'jam:nota-comum':
    case 'jam:acorde-a-acorde':
      return 'notas-alvo';
    case 'jam:final-de-frase':
    case 'jam:espaco':
      return 'frase';
    case 'jam:motivo':
      return 'ritmo';
    default:
      return null;
  }
}

export const XP_ACERTO = 10;
/** Errar também é praticar: vale um pouco, para não punir quem tenta. */
export const XP_ERRO = 3;

/** Uma missão de jam vale mais que uma pergunta: são alguns minutos tocando com objetivo. */
export const XP_MISSAO_CUMPRIDA = 40;
export const XP_MISSAO_TENTADA = 15;

/** Concluir uma lição da trilha (issue #48): a prática já deu XP; este é o bônus da lição. */
export const XP_LICAO = 25;

export function xpDaTentativa(t: Pick<TentativaParaRevisao, 'acerto' | 'exercicio'>): number {
  if (t.exercicio === 'licao') return t.acerto ? XP_LICAO : 0;
  if (t.exercicio.startsWith('jam:')) return t.acerto ? XP_MISSAO_CUMPRIDA : XP_MISSAO_TENTADA;
  return t.acerto ? XP_ACERTO : XP_ERRO;
}

export interface Nivel {
  nivel: number;
  /** XP acumulado dentro do nível atual. */
  xpNoNivel: number;
  /** XP que o nível atual exige para subir. */
  xpDoNivel: number;
}

/** Nível n exige 100·n XP para passar ao n+1 (100, 200, 300...): sobe rápido no começo. */
export function nivelDoXp(xp: number): Nivel {
  let nivel = 1;
  let resto = Math.max(0, xp);
  while (resto >= 100 * nivel) {
    resto -= 100 * nivel;
    nivel++;
  }
  return { nivel, xpNoNivel: resto, xpDoNivel: 100 * nivel };
}

const DIA = 86_400_000;

/** Dia do calendário local (inteiro), dado o fuso em minutos como em `getTimezoneOffset()`. */
export function diaLocal(ms: number, fusoMin: number): number {
  return Math.floor((ms - fusoMin * 60_000) / DIA);
}

export interface Sequencia {
  /** Dias seguidos de prática (dias congelados não somam, mas não quebram). */
  dias: number;
  praticouHoje: boolean;
  /** Dias perdidos que foram perdoados dentro da sequência atual. */
  congelados: number;
}

/**
 * Sequência de dias com "congelamento": um dia perdido a cada 7 não zera a sequência.
 * Se hoje ainda não teve prática, a sequência continua viva (conta até ontem).
 */
export function sequenciaDeDias(
  datas: readonly number[],
  agora: number,
  fusoMin: number,
): Sequencia {
  const dias = new Set(datas.map((d) => diaLocal(d, fusoMin)));
  const hoje = diaLocal(agora, fusoMin);
  const praticouHoje = dias.has(hoje);
  let dia = praticouHoje ? hoje : hoje - 1;
  let total = 0;
  let congelados = 0;
  let ultimoCongelado = Number.POSITIVE_INFINITY;
  for (;;) {
    if (dias.has(dia)) {
      total++;
      dia--;
      continue;
    }
    // Um único dia perdido, com prática no dia anterior a ele, e sem outro perdão nos 7 dias.
    if (total > 0 && dias.has(dia - 1) && ultimoCongelado - dia >= 7) {
      congelados++;
      ultimoCongelado = dia;
      dia--;
      continue;
    }
    break;
  }
  return { dias: total, praticouHoje, congelados };
}

export interface ResumoHabilidade {
  habilidade: Habilidade;
  nome: string;
  xp: number;
  nivel: Nivel;
  tentativas: number;
  /** 0 a 1: quanto dos itens já vistos está bem fixado (média das caixas de revisão). */
  dominio: number;
  itensVistos: number;
}

export interface Resumo {
  xpTotal: number;
  sequencia: Sequencia;
  habilidades: ResumoHabilidade[];
  /** XP ganho hoje. */
  xpHoje: number;
}

export function resumirProgresso(
  tentativas: readonly TentativaParaRevisao[],
  agora: number,
  fusoMin: number,
): Resumo {
  const hoje = diaLocal(agora, fusoMin);
  const porHabilidade = new Map<Habilidade, TentativaParaRevisao[]>();
  for (const t of tentativas) {
    const h = habilidadeDoExercicio(t.exercicio);
    if (h) porHabilidade.set(h, [...(porHabilidade.get(h) ?? []), t]);
  }
  const habilidades = (Object.keys(HABILIDADES) as Habilidade[]).map((h): ResumoHabilidade => {
    const ts = porHabilidade.get(h) ?? [];
    const xp = ts.reduce((s, t) => s + xpDaTentativa(t), 0);
    const estados = [...estadoDosItens(ts).values()];
    const dominio =
      estados.length === 0
        ? 0
        : estados.reduce((s, e) => s + (e.caixa - 1) / 4, 0) / estados.length;
    return {
      habilidade: h,
      nome: HABILIDADES[h],
      xp,
      nivel: nivelDoXp(xp),
      tentativas: ts.length,
      dominio,
      itensVistos: estados.length,
    };
  });
  // As lições concluídas não são de uma habilidade só, mas contam no XP e na sequência de dias.
  const contadas = tentativas.filter(
    (t) => habilidadeDoExercicio(t.exercicio) !== null || t.exercicio === 'licao',
  );
  return {
    xpTotal: contadas.reduce((s, t) => s + xpDaTentativa(t), 0),
    xpHoje: contadas
      .filter((t) => diaLocal(t.data, fusoMin) === hoje)
      .reduce((s, t) => s + xpDaTentativa(t), 0),
    sequencia: sequenciaDeDias(
      contadas.map((t) => t.data),
      agora,
      fusoMin,
    ),
    habilidades,
  };
}
