import { parse } from 'yaml';
import { z } from 'zod';
import texto from '../../content/licoes.yaml?raw';
import { TIPOS_ACORDE, type TipoAcorde } from '../core';
import { FONTES } from './carregar';
import { MISSOES } from './missoes';

/** Schema das lições da trilha (content/licoes.yaml, issue #48). */

const meta = z.number().gt(0).max(1);
const quantidade = z.number().int().min(4).max(20);

export const SchemaPratica = z.discriminatedUnion('tipo', [
  z.object({
    tipo: z.literal('braco'),
    exercicio: z.enum(['nota', 'intervalo', 'arpejo']),
    regiao: z.enum(['inteiro', 'aberta', 'v', 'vii', 'agudo']),
    quantidade,
    meta,
  }),
  z.object({
    tipo: z.literal('ouvido'),
    exercicio: z.enum(['intervalo-melodico', 'intervalo-harmonico', 'triades', 'tetrades']),
    nivel: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    quantidade,
    meta,
  }),
  z.object({ tipo: z.literal('jam'), missao: z.string() }),
]);
export type Pratica = z.infer<typeof SchemaPratica>;

export const SchemaLicao = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  nivel: z.number().int().min(1).max(3),
  titulo: z.string().min(1),
  /** Chave de uma seção em content/fontes.yaml. */
  fonte: z.string(),
  texto: z.array(z.string().min(1)).min(1),
  /**
   * Tipos de acorde que a lição apresenta. A prática de arpejo dela só pede esses, e a "Sessão de
   * hoje" só passa a pedi-los depois que a lição é concluída.
   */
  acordes: z.array(z.enum(Object.keys(TIPOS_ACORDE) as [TipoAcorde, ...TipoAcorde[]])).default([]),
  passos: z.array(z.string().min(1)).default([]),
  pratica: SchemaPratica,
});
export type Licao = z.infer<typeof SchemaLicao>;

export const SchemaLicoes = z
  .object({ licoes: z.array(SchemaLicao).min(1) })
  .superRefine((dados, ctx) => {
    const ids = new Set<string>();
    let nivelAnterior = 1;
    for (const l of dados.licoes) {
      if (ids.has(l.id)) ctx.addIssue({ code: 'custom', message: `lição repetida: ${l.id}` });
      ids.add(l.id);
      if (!(l.fonte in FONTES.secoes)) {
        ctx.addIssue({ code: 'custom', message: `${l.id}: seção do OMT2 inexistente: ${l.fonte}` });
      }
      const p = l.pratica;
      if (p.tipo === 'jam' && !MISSOES.some((m) => m.id === p.missao)) {
        ctx.addIssue({ code: 'custom', message: `${l.id}: missão inexistente` });
      }
      if (p.tipo === 'braco' && p.exercicio === 'arpejo' && l.acordes.length === 0) {
        ctx.addIssue({ code: 'custom', message: `${l.id}: prática de arpejo sem acordes` });
      }
      if (l.nivel < nivelAnterior) {
        ctx.addIssue({ code: 'custom', message: `${l.id}: lições fora da ordem dos níveis` });
      }
      nivelAnterior = l.nivel;
    }
  });

export const LICOES: readonly Licao[] = SchemaLicoes.parse(parse(texto)).licoes;

export function licao(id: string): Licao {
  const l = LICOES.find((x) => x.id === id);
  if (!l) throw new Error(`Lição inexistente: ${id}`);
  return l;
}
