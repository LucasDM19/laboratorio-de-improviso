import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HABILIDADES_ATIVAS, type Resumo, resumirProgresso } from '../progress/pontuacao';
import { abrirBanco, exportar, importar, listarTentativas } from '../storage';

function porcentagem(x: number) {
  return `${Math.round(x * 100)}%`;
}

export function ProgressoPagina() {
  const banco = useMemo(() => abrirBanco(), []);
  const [resumo, setResumo] = useState<Resumo | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const arquivo = useRef<HTMLInputElement>(null);

  const carregar = useCallback(async () => {
    try {
      const tentativas = await listarTentativas(banco);
      setResumo(resumirProgresso(tentativas, Date.now(), new Date().getTimezoneOffset()));
    } catch {
      setAviso('Não deu para ler o histórico neste navegador (IndexedDB indisponível).');
    }
  }, [banco]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  async function baixarBackup() {
    const dados = await exportar(banco);
    const blob = new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laboratorio-de-improviso-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setAviso(`Backup com ${dados.tentativas.length} tentativas baixado.`);
  }

  async function restaurar(f: File) {
    try {
      const n = await importar(banco, JSON.parse(await f.text()));
      setAviso(
        n === 0 ? 'Nada novo nesse backup: tudo já estava aqui.' : `${n} tentativas restauradas.`,
      );
      await carregar();
    } catch (e) {
      setAviso(`Não deu para restaurar: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      if (arquivo.current) arquivo.current.value = '';
    }
  }

  return (
    <>
      <h1>Seu progresso</h1>
      {resumo && (
        <>
          <div className="cartoes-progresso">
            <p className="cartao">
              <span className="cartao-numero" data-testid="sequencia">
                {resumo.sequencia.dias}
              </span>{' '}
              {resumo.sequencia.dias === 1 ? 'dia seguido' : 'dias seguidos'}
              <span className="cartao-detalhe">
                {resumo.sequencia.praticouHoje
                  ? 'Você já praticou hoje.'
                  : resumo.sequencia.dias > 0
                    ? 'Pratique hoje para manter a sequência.'
                    : 'Comece hoje: alguns minutos já contam.'}
                {resumo.sequencia.congelados > 0 &&
                  ` ${resumo.sequencia.congelados} dia${resumo.sequencia.congelados === 1 ? '' : 's'} perdido${resumo.sequencia.congelados === 1 ? '' : 's'} perdoado${resumo.sequencia.congelados === 1 ? '' : 's'} (um a cada 7 dias).`}
              </span>
            </p>
            <p className="cartao">
              <span className="cartao-numero" data-testid="xp-total">
                {resumo.xpTotal}
              </span>{' '}
              XP no total
              <span className="cartao-detalhe">{resumo.xpHoje} XP hoje</span>
            </p>
          </div>

          <h2>Habilidades</h2>
          <ul className="habilidades">
            {resumo.habilidades
              .filter((h) => HABILIDADES_ATIVAS.includes(h.habilidade))
              .map((h) => (
                <li key={h.habilidade} data-testid={`habilidade-${h.habilidade}`}>
                  <h3>
                    {h.nome} <span className="nivel">nível {h.nivel.nivel}</span>
                  </h3>
                  <label>
                    {h.nivel.xpNoNivel} de {h.nivel.xpDoNivel} XP para o nível {h.nivel.nivel + 1}
                    <progress max={h.nivel.xpDoNivel} value={h.nivel.xpNoNivel} />
                  </label>
                  <label>
                    Domínio: {porcentagem(h.dominio)}
                    {h.itensVistos > 0 &&
                      ` de ${h.itensVistos} ${h.itensVistos === 1 ? 'item visto' : 'itens vistos'}`}
                    <meter min={0} max={1} low={0.34} high={0.67} optimum={1} value={h.dominio} />
                  </label>
                </li>
              ))}
          </ul>
          <p className="legenda">
            Domínio sobe quando você acerta o mesmo item em dias diferentes, e cai quando erra.
            Escalas, notas-alvo, ritmo e frase entram com a jam guiada.
          </p>
        </>
      )}

      <h2>Backup</h2>
      <p>
        Seu histórico fica só neste aparelho. Baixe um backup para não perder nada ou para levar
        para outro aparelho.
      </p>
      <p className="controles">
        <button type="button" onClick={() => void baixarBackup()}>
          Baixar backup (JSON)
        </button>
        <label>
          Restaurar backup{' '}
          <input
            ref={arquivo}
            type="file"
            accept="application/json,.json"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void restaurar(f);
            }}
          />
        </label>
      </p>
      <p aria-live="polite" data-testid="aviso-progresso">
        {aviso ?? ''}
      </p>
    </>
  );
}
