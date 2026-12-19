import { parse } from 'yaml';
import { z } from 'zod';
import texto from '../../content/missoes.yaml?raw';
import { TIPOS_ESCALA, TONS } from '../core';

/** Schema das missões da jam (content/missoes.yaml). O CI garante que o arquivo é válido. */

const grau = z.string().regex(/^(b|#)?\d{1,2}$/);

export const SchemaCriterio = z.discriminatedUnion('tipo', [
  z.object({
    tipo: z.literal('escala'),
    escala: z.enum(Object.keys(TIPOS_ESCALA) as [keyof typeof TIPOS_ESCALA]),
  }),
  z.object({ tipo: z.literal('final-de-frase'), graus: z.array(grau).min(1) }),
  z.object({ tipo: z.literal('terca-na-troca'), janelaBatidas: z.number().positive().max(4) }),
  z.object({
    tipo: z.literal('espaco'),
    maxBatidasTocando: z.number().positive(),
    minBatidasDescanso: z.number().positive(),
  }),
  z.object({ tipo: z.literal('nota-comum'), janelaBatidas: z.number().positive().max(4) }),
  z.object({ tipo: z.literal('acorde-a-acorde') }),
  z.object({
    tipo: z.literal('motivo'),
    tamanho: z.number().int().min(2).max(6),
    repeticoes: z.number().int().min(1),
  }),
]);
export type Criterio = z.infer<typeof SchemaCriterio>;

export const SchemaMissao = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  titulo: z.string().min(1),
  nivel: z.number().int().min(1).max(3),
  estilo: z.enum(['blues', 'rock', 'bossa']),
  tom: z.enum(TONS),
  bpm: z.number().int().min(60).max(180).optional(),
  /** Progressão em degraus (issue #47): um acorde, dois acordes ou a forma completa. */
  degrau: z.enum(['um-acorde', 'dois-acordes', 'completa']).default('completa'),
  /** Andamento que sobe: começa em `inicial` e sobe `passo` bpm a cada vez que a missão é cumprida. */
  andamento: z
    .object({
      inicial: z.number().int().min(40).max(180),
      alvo: z.number().int().min(40).max(180),
      passo: z.number().int().min(1).max(20).default(4),
    })
    .refine((a) => a.alvo >= a.inicial, 'o alvo do andamento deve ser maior que o inicial')
    .optional(),
  voltas: z.number().int().min(1).max(4),
  meta: z.number().gt(0).max(1),
  descricao: z.string().min(1),
  dica: z.string().min(1),
  criterio: SchemaCriterio,
});
export type Missao = z.infer<typeof SchemaMissao>;

export const SchemaMissoes = z
  .object({ missoes: z.array(SchemaMissao).min(1) })
  .refine(
    (m) => new Set(m.missoes.map((x) => x.id)).size === m.missoes.length,
    'ids de missão repetidos',
  );

export const MISSOES: readonly Missao[] = SchemaMissoes.parse(parse(texto)).missoes;

export function missao(id: string): Missao {
  const m = MISSOES.find((x) => x.id === id);
  if (!m) throw new Error(`Missão inexistente: ${id}`);
  return m;
}
