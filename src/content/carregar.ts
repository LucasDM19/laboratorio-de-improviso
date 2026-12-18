import { parse } from 'yaml';
import texto from '../../content/fontes.yaml?raw';
import { type Fontes, SchemaFontes } from './fontes';

/** O mapeamento para o Open Music Theory, validado (o CI garante que o arquivo é válido). */
export const FONTES: Fontes = SchemaFontes.parse(parse(texto));

export function secao(chave: string) {
  const s = FONTES.secoes[chave];
  if (!s) throw new Error(`Seção do OMT2 inexistente: ${chave}`);
  return s;
}
