import { Note } from 'tonal';
import type { Criterio, Missao } from '../content/missoes';
import { type CompassoHarmonico, escala } from '../core';
import { alvosDoCompasso, BATIDAS_POR_COMPASSO, type NotaDaJam, notasComuns } from './jam';

/**
 * Motor de missões (issue #38): avalia as notas registradas na jam contra o critério da missão
 * e explica a pontuação. Puro: recebe as notas (com batidas) e a progressão.
 */

/** Silêncio, em batidas, que separa uma frase da seguinte. */
export const PAUSA_ENTRE_FRASES = 1.5;

/** Quanto antes do compasso (em tempos) uma nota ainda conta para ele nas missões por compasso. */
export const ANTECIPACAO_BATIDAS = 0.5;

export interface Frase {
  notas: NotaDaJam[];
  /** Batida da primeira e da última nota. */
  inicio: number;
  fim: number;
}

type NotaNoTempo = NotaDaJam & { batidas: number };

const noTempo = (notas: readonly NotaDaJam[]): NotaNoTempo[] =>
  notas.filter((n): n is NotaNoTempo => n.batidas !== null).sort((a, b) => a.batidas - b.batidas);

/** Agrupa as notas em frases, separadas por pausas de pelo menos `PAUSA_ENTRE_FRASES`. */
export function frases(notas: readonly NotaDaJam[], pausa = PAUSA_ENTRE_FRASES): Frase[] {
  const res: Frase[] = [];
  for (const n of noTempo(notas)) {
    const ultima = res.at(-1);
    if (ultima && n.batidas - ultima.fim < pausa) {
      ultima.notas.push(n);
      ultima.fim = n.batidas;
    } else {
      res.push({ notas: [n], inicio: n.batidas, fim: n.batidas });
    }
  }
  return res;
}

export interface ResultadoMissao {
  /** 0 a 1. */
  pontuacao: number;
  passou: boolean;
  /** O que foi medido, em uma frase. */
  explicacao: string;
  /** Um exemplo concreto do que dá para melhorar, quando há. */
  sugestao: string | null;
}

interface Avaliacao {
  pontuacao: number;
  explicacao: string;
  sugestao: string | null;
}

const croma = (n: string) => Note.chroma(n) ?? -1;
const compassoDe = (n: NotaDaJam) => `compasso ${n.indice + 1}`;
const nomeSemOitava = (n: NotaDaJam) => n.nome.replace(/-?\d+$/, '');

function plural(n: number, um: string, varios: string) {
  return `${n} ${n === 1 ? um : varios}`;
}

function avaliarEscala(
  c: Extract<Criterio, { tipo: 'escala' }>,
  m: Missao,
  notas: NotaNoTempo[],
): Avaliacao {
  const e = escala(m.tom, c.escala);
  const permitidas = new Set(e.notas.map(croma));
  const fora = notas.filter((n) => !permitidas.has(n.midi % 12));
  const dentro = notas.length - fora.length;
  const primeira = fora[0];
  return {
    pontuacao: dentro / notas.length,
    explicacao: `${dentro} de ${plural(notas.length, 'nota', 'notas')} estavam na ${e.nome} (${e.notas.join(' ')}).`,
    sugestao: primeira
      ? `O ${nomeSemOitava(primeira)} no ${compassoDe(primeira)} ficou de fora da escala.`
      : null,
  };
}

function avaliarFinalDeFrase(
  c: Extract<Criterio, { tipo: 'final-de-frase' }>,
  notas: NotaNoTempo[],
): Avaliacao {
  const fs = frases(notas);
  const finais = fs.map((f) => f.notas.at(-1) as NotaDaJam);
  const certas = finais.filter((n) => c.graus.includes(n.grau));
  const errada = finais.find((n) => !c.graus.includes(n.grau));
  return {
    pontuacao: certas.length / fs.length,
    explicacao: `${certas.length} de ${plural(fs.length, 'frase terminou', 'frases terminaram')} em ${c.graus.join(', ')} do acorde da vez.`,
    sugestao: errada
      ? `A frase do ${compassoDe(errada)} terminou no ${nomeSemOitava(errada)}, grau ${errada.grau} de ${errada.cifra}.`
      : null,
  };
}

interface Troca {
  /** Compasso absoluto (desde o começo da jam) em que o acorde novo entra. */
  k: number;
  anterior: CompassoHarmonico;
  atual: CompassoHarmonico;
  /** Batida em que o acorde novo entra. */
  inicio: number;
}

/** As trocas de acorde que aconteceram até `batidasTotais`. */
function trocasAte(compassos: readonly CompassoHarmonico[], batidasTotais: number): Troca[] {
  const total = compassos.length;
  const res: Troca[] = [];
  for (let k = 1; k * BATIDAS_POR_COMPASSO < batidasTotais; k++) {
    const atual = compassos[k % total] as CompassoHarmonico;
    const anterior = compassos[(k - 1) % total] as CompassoHarmonico;
    if (atual.cifra !== anterior.cifra) {
      res.push({ k, anterior, atual, inicio: k * BATIDAS_POR_COMPASSO });
    }
  }
  return res;
}

function avaliarTercaNaTroca(
  c: Extract<Criterio, { tipo: 'terca-na-troca' }>,
  notas: NotaNoTempo[],
  compassos: readonly CompassoHarmonico[],
  batidasTotais: number,
): Avaliacao {
  const total = compassos.length;
  const trocas = trocasAte(compassos, batidasTotais).map((t) => {
    const terca = croma(alvosDoCompasso(t.atual).notas[1] as string);
    const acertou = notas.some(
      (n) =>
        n.batidas >= t.inicio && n.batidas < t.inicio + c.janelaBatidas && n.midi % 12 === terca,
    );
    return { k: t.k, c: t.atual, acertou };
  });
  if (trocas.length === 0) {
    return {
      pontuacao: 0,
      explicacao: 'A jam acabou antes da primeira troca de acorde.',
      sugestao: null,
    };
  }
  const acertos = trocas.filter((t) => t.acertou).length;
  const perdida = trocas.find((t) => !t.acertou);
  const terca = (cp: CompassoHarmonico) => alvosDoCompasso(cp).notas[1] as string;
  return {
    pontuacao: acertos / trocas.length,
    explicacao: `Você tocou a 3ª do acorde novo em ${acertos} de ${plural(trocas.length, 'troca', 'trocas')} (até ${c.janelaBatidas} tempos depois da troca).`,
    sugestao: perdida
      ? `Na troca para ${perdida.c.cifra} (compasso ${(perdida.k % total) + 1}), a 3ª era ${terca(perdida.c)}.`
      : null,
  };
}

function avaliarNotaComum(
  c: Extract<Criterio, { tipo: 'nota-comum' }>,
  notas: NotaNoTempo[],
  compassos: readonly CompassoHarmonico[],
  batidasTotais: number,
): Avaliacao {
  const total = compassos.length;
  const trocas = trocasAte(compassos, batidasTotais)
    .map((t) => ({ ...t, comuns: notasComuns(t.anterior, t.atual) }))
    .filter((t) => t.comuns.size > 0);
  if (trocas.length === 0) {
    return {
      pontuacao: 0,
      explicacao: 'A jam acabou antes da primeira troca de acorde.',
      sugestao: null,
    };
  }
  const acertou = (t: (typeof trocas)[number]) =>
    notas.some(
      (n) => Math.abs(n.batidas - t.inicio) <= c.janelaBatidas && t.comuns.has(n.midi % 12),
    );
  const acertos = trocas.filter(acertou).length;
  const perdida = trocas.find((t) => !acertou(t));
  const nomes = (t: (typeof trocas)[number]) =>
    alvosDoCompasso(t.atual)
      .notas.filter((n) => t.comuns.has(croma(n)))
      .join(' ou ');
  return {
    pontuacao: acertos / trocas.length,
    explicacao: `Você tocou uma nota comum aos dois acordes em ${acertos} de ${plural(trocas.length, 'troca', 'trocas')} (até ${c.janelaBatidas} tempos antes ou depois da troca).`,
    sugestao: perdida
      ? `Na troca de ${perdida.anterior.cifra} para ${perdida.atual.cifra} (compasso ${(perdida.k % total) + 1}), a nota comum era ${nomes(perdida)}.`
      : null,
  };
}

function avaliarAcordeAAcorde(
  notas: NotaNoTempo[],
  compassos: readonly CompassoHarmonico[],
  batidasTotais: number,
): Avaliacao {
  const total = compassos.length;
  const ultimo = Math.ceil(batidasTotais / BATIDAS_POR_COMPASSO);
  // Uma nota tocada até meio tempo antes do compasso também vale para ele: antecipar o acorde é
  // comum, e a latência do aparelho pode jogar uma nota no tempo 1 para o fim do compasso anterior.
  const comNota = new Set<number>();
  for (const n of notas) {
    const ks = new Set([
      Math.floor(n.batidas / BATIDAS_POR_COMPASSO),
      Math.floor((n.batidas + ANTECIPACAO_BATIDAS) / BATIDAS_POR_COMPASSO),
    ]);
    for (const k of ks) {
      const cp = compassos[k % total] as CompassoHarmonico;
      if (alvosDoCompasso(cp).notas.some((x) => croma(x) === n.midi % 12)) comNota.add(k);
    }
  }
  // Só conta compassos inteiros; o último, se a jam parou no meio, só conta se teve nota.
  const contados = Array.from({ length: ultimo }, (_, k) => k).filter(
    (k) => (k + 1) * BATIDAS_POR_COMPASSO <= batidasTotais || comNota.has(k),
  );
  if (contados.length === 0) {
    return { pontuacao: 0, explicacao: 'A jam acabou antes do primeiro compasso.', sugestao: null };
  }
  const acertos = contados.filter((k) => comNota.has(k)).length;
  const perdido = contados.find((k) => !comNota.has(k));
  const cp = perdido === undefined ? null : (compassos[perdido % total] as CompassoHarmonico);
  return {
    pontuacao: acertos / contados.length,
    explicacao: `${acertos} de ${plural(contados.length, 'compasso teve', 'compassos tiveram')} pelo menos uma nota do acorde da vez.`,
    sugestao:
      cp && perdido !== undefined
        ? `No compasso ${(perdido % total) + 1} (${cp.cifra}), faltou uma nota de ${alvosDoCompasso(cp).notas.join(' ')}.`
        : null,
  };
}

function avaliarEspaco(c: Extract<Criterio, { tipo: 'espaco' }>, notas: NotaNoTempo[]): Avaliacao {
  const fs = frases(notas);
  let boas = 0;
  let longa: Frase | null = null;
  let semDescanso: Frase | null = null;
  fs.forEach((f, i) => {
    const curta = f.fim - f.inicio <= c.maxBatidasTocando;
    const seguinte = fs[i + 1];
    const descansou = !seguinte || seguinte.inicio - f.fim >= c.minBatidasDescanso;
    if (curta && descansou) boas++;
    else if (!curta) longa ??= f;
    else semDescanso ??= f;
  });
  const compassosMax = c.maxBatidasTocando / BATIDAS_POR_COMPASSO;
  const primeiraLonga = longa as Frase | null;
  const primeiraSemDescanso = semDescanso as Frase | null;
  return {
    pontuacao: boas / fs.length,
    explicacao: `${boas} de ${plural(fs.length, 'frase cabia', 'frases cabiam')} em ${compassosMax} compassos e ${boas === 1 ? 'teve' : 'tiveram'} descanso depois.`,
    sugestao: primeiraLonga
      ? `A frase que começou no ${compassoDe(primeiraLonga.notas[0] as NotaDaJam)} durou ${Math.round(((primeiraLonga.fim - primeiraLonga.inicio) / BATIDAS_POR_COMPASSO) * 10) / 10} compassos.`
      : primeiraSemDescanso
        ? `Depois da frase do ${compassoDe(primeiraSemDescanso.notas[0] as NotaDaJam)}, você voltou a tocar cedo demais.`
        : null,
  };
}

function avaliarMotivo(c: Extract<Criterio, { tipo: 'motivo' }>, notas: NotaNoTempo[]): Avaliacao {
  const candidatas = frases(notas).filter((f) => f.notas.length >= c.tamanho);
  const original = candidatas[0];
  if (!original) {
    return {
      pontuacao: 0,
      explicacao: `Nenhuma frase teve ${c.tamanho} notas ou mais.`,
      sugestao: 'Comece com 3 notas bem claras e uma pausa depois.',
    };
  }
  const motivo = original.notas.slice(0, c.tamanho);
  const classes = motivo.map((n) => n.midi % 12);
  const ritmo = (ns: NotaNoTempo[]) =>
    ns.slice(1).map((n, i) => n.batidas - (ns[i] as NotaNoTempo).batidas);
  const ritmos: number[][] = [ritmo(motivo as NotaNoTempo[])];
  let variacoes = 0;
  let iguais = 0;
  for (const f of candidatas.slice(1)) {
    const inicio = f.notas.slice(0, c.tamanho) as NotaNoTempo[];
    if (!inicio.every((n, i) => n.midi % 12 === classes[i])) continue;
    const r = ritmo(inicio);
    const novo = ritmos.every((anterior) =>
      anterior.some((d, i) => Math.abs(d - (r[i] ?? 0)) > 0.25),
    );
    if (novo) {
      variacoes++;
      ritmos.push(r);
    } else {
      iguais++;
    }
  }
  const nomes = motivo.map(nomeSemOitava).join(', ');
  return {
    pontuacao: Math.min(1, variacoes / c.repeticoes),
    explicacao: `Motivo ${nomes}: ${plural(variacoes, 'repetição', 'repetições')} com ritmo novo (meta: ${c.repeticoes}).`,
    sugestao:
      iguais > 0
        ? `Você repetiu o motivo ${plural(iguais, 'vez', 'vezes')} com o mesmo ritmo; mude onde cada nota cai.`
        : variacoes < c.repeticoes
          ? 'Repita exatamente as mesmas notas do motivo no começo de cada frase.'
          : null,
  };
}

/** Avalia a jam contra a missão. `batidasTotais` é onde a jam terminou. */
export function avaliarMissao(
  m: Missao,
  notas: readonly NotaDaJam[],
  compassos: readonly CompassoHarmonico[],
  batidasTotais: number,
): ResultadoMissao {
  const tocadas = noTempo(notas);
  const c = m.criterio;
  let a: Avaliacao;
  // Os critérios por troca ou por compasso explicam sozinhos o que faltou, mesmo sem notas.
  const porTempo = ['terca-na-troca', 'nota-comum', 'acorde-a-acorde'].includes(c.tipo);
  if (tocadas.length === 0 && !porTempo) {
    a = { pontuacao: 0, explicacao: 'Nenhuma nota registrada.', sugestao: null };
  } else if (c.tipo === 'escala') a = avaliarEscala(c, m, tocadas);
  else if (c.tipo === 'final-de-frase') a = avaliarFinalDeFrase(c, tocadas);
  else if (c.tipo === 'terca-na-troca')
    a = avaliarTercaNaTroca(c, tocadas, compassos, batidasTotais);
  else if (c.tipo === 'nota-comum') a = avaliarNotaComum(c, tocadas, compassos, batidasTotais);
  else if (c.tipo === 'acorde-a-acorde')
    a = avaliarAcordeAAcorde(tocadas, compassos, batidasTotais);
  else if (c.tipo === 'espaco') a = avaliarEspaco(c, tocadas);
  else a = avaliarMotivo(c, tocadas);
  return { ...a, passou: a.pontuacao >= m.meta - 1e-9 };
}

/**
 * Andamento da próxima tentativa (issue #47). Missões com `andamento` começam lentas e sobem
 * `passo` bpm a cada vez que são cumpridas, até o alvo. As outras usam o bpm da missão ou do estilo.
 */
export function bpmDaTentativa(
  m: Missao,
  bpmDoEstilo: number,
  tentativas: readonly { alvo: string; acerto: boolean; detalhes?: Record<string, unknown> }[],
): number {
  const a = m.andamento;
  if (!a) return m.bpm ?? bpmDoEstilo;
  const cumpridas = tentativas
    .filter((t) => t.alvo === m.id && t.acerto)
    .map((t) => t.detalhes?.bpm)
    .filter((b): b is number => typeof b === 'number');
  if (cumpridas.length === 0) return a.inicial;
  return Math.min(a.alvo, Math.max(a.inicial, Math.max(...cumpridas) + a.passo));
}
