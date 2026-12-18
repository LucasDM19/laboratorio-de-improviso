import { z } from 'zod';

/** Schema do mapeamento da trilha para o Open Music Theory (content/fontes.yaml). */

const urlHttps = z.url({ protocol: /^https$/ });
const urlLivro = urlHttps.refine(
  (u) =>
    /^https:\/\/(viva\.pressbooks\.pub\/openmusictheory\/|human\.libretexts\.org\/Bookshelves\/Music\/Music_Theory\/Open_Music_Theory_2e_)/.test(
      u,
    ),
  'precisa apontar para o OMT2 (VIVA/Pressbooks ou espelho LibreTexts)',
);

export const SchemaSecao = z.object({
  titulo: z.string().min(1),
  parte: z.enum(['Fundamentals', 'Jazz', 'Popular Music', 'Rhythm and Meter']),
  url: urlLivro,
  espelho: urlLivro,
  reuso: z.enum(['link', 'adaptado']).default('link'),
});

export const SchemaFontes = z
  .object({
    obra: z.object({
      titulo: z.string(),
      url: urlHttps,
      licenca: z.literal('CC BY-SA 4.0'),
      licenca_url: urlHttps,
      autores: z.array(z.string()).length(7),
    }),
    secoes: z.record(z.string().regex(/^[a-z0-9-]+$/), SchemaSecao),
    niveis: z
      .array(
        z.object({
          nivel: z.number().int().min(1),
          tema: z.string().min(1),
          mvp: z.boolean(),
          secoes: z.array(z.string()).min(1),
        }),
      )
      .min(1),
  })
  .superRefine((dados, ctx) => {
    dados.niveis.forEach((n, i) => {
      if (n.nivel !== i + 1) {
        ctx.addIssue({ code: 'custom', message: `nível na posição ${i} deveria ser ${i + 1}` });
      }
      for (const s of n.secoes) {
        if (!(s in dados.secoes)) {
          ctx.addIssue({
            code: 'custom',
            message: `nível ${n.nivel} cita seção inexistente: ${s}`,
          });
        }
      }
    });
  });

export type Fontes = z.infer<typeof SchemaFontes>;
