import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HABILIDADES_ATIVAS, type Resumo, resumirProgresso } from '../progress/pontuacao';
import { DIAS_DA_VALIDACAO, relatorioDeValidacao, relatorioEmTexto } from '../progress/validacao';
import {
  abrirBanco,
  type Backup,
  bytesUsados,
  exportar,
  formatarBytes,
  importar,
  lerBackup,
  listarGravacoes,
  listarTentativas,
  type ResumoDoBackup,
} from '../storage';

const dataCurta = (ms: number) => new Date(ms).toLocaleDateString('pt-BR');

function descreverBackup(r: ResumoDoBackup): string {
  const tentativas = `${r.tentativas} ${r.tentativas === 1 ? 'tentativa' : 'tentativas'}`;
  const periodo =
    r.primeira !== null && r.ultima !== null
      ? ` (de ${dataCurta(r.primeira)} a ${dataCurta(r.ultima)})`
      : '';
  const gravacoes =
    r.gravacoes > 0 ? ` e ${r.gravacoes} ${r.gravacoes === 1 ? 'gravação' : 'gravações'}` : '';
  return `O arquivo tem ${tentativas}${periodo}${gravacoes}.`;
}

function porcentagem(x: number) {
  return `${Math.round(x * 100)}%`;
}

export function ProgressoPagina() {
  const banco = useMemo(() => abrirBanco(), []);
  const [resumo, setResumo] = useState<Resumo | null>(null);
  const [relatorio, setRelatorio] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const arquivo = useRef<HTMLInputElement>(null);
  const [espacoGravacoes, setEspacoGravacoes] = useState(0);
  const [comGravacoes, setComGravacoes] = useState(false);
  const [lido, setLido] = useState<{ backup: Backup; resumo: ResumoDoBackup } | null>(null);
  const [confirmarSubstituir, setConfirmarSubstituir] = useState(false);

  const carregar = useCallback(async () => {
    try {
      const tentativas = await listarTentativas(banco);
      const fuso = new Date().getTimezoneOffset();
      setResumo(resumirProgresso(tentativas, Date.now(), fuso));
      setRelatorio(relatorioEmTexto(relatorioDeValidacao(tentativas, Date.now(), fuso)));
    } catch {
      setAviso('Não deu para ler o histórico neste navegador (IndexedDB indisponível).');
    }
  }, [banco]);

  useEffect(() => {
    void carregar();
    listarGravacoes(banco)
      .then((gs) => setEspacoGravacoes(bytesUsados(gs)))
      .catch(() => {});
  }, [carregar, banco]);

  async function baixarBackup() {
    const dados = await exportar(banco, new Date(), { gravacoes: comGravacoes });
    const blob = new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laboratorio-de-improviso-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    const n = dados.gravacoes?.length ?? 0;
    setAviso(
      `Backup com ${dados.tentativas.length} tentativas${n ? ` e ${n} ${n === 1 ? 'gravação' : 'gravações'}` : ''} baixado.`,
    );
  }

  /** Lê e valida o arquivo, e mostra o que ele tem antes de gravar qualquer coisa. */
  async function abrirArquivo(f: File) {
    setLido(null);
    setConfirmarSubstituir(false);
    try {
      setLido(lerBackup(JSON.parse(await f.text())));
      setAviso(null);
    } catch (e) {
      setAviso(`Não deu para restaurar: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      if (arquivo.current) arquivo.current.value = '';
    }
  }

  async function restaurar(modo: 'mesclar' | 'substituir') {
    if (!lido) return;
    try {
      const n = await importar(banco, lido.backup, modo);
      const partes = [
        n.tentativas ? `${n.tentativas} tentativas` : '',
        n.gravacoes ? `${n.gravacoes} ${n.gravacoes === 1 ? 'gravação' : 'gravações'}` : '',
      ].filter(Boolean);
      setAviso(
        partes.length === 0
          ? 'Nada novo nesse backup: tudo já estava aqui.'
          : `${partes.join(' e ')} ${modo === 'substituir' ? 'no lugar do histórico anterior' : 'restauradas'}.`,
      );
      setLido(null);
      setConfirmarSubstituir(false);
      await carregar();
    } catch (e) {
      setAviso(`Não deu para restaurar: ${e instanceof Error ? e.message : String(e)}`);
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

      {relatorio && (
        <>
          <h2>Relatório para a validação</h2>
          <p>
            Os números dos últimos {DIAS_DA_VALIDACAO} dias, calculados só neste aparelho. Se você
            está testando o app, copie e cole no formulário de retorno.
          </p>
          <pre className="relatorio" data-testid="relatorio-validacao">
            {relatorio}
          </pre>
          <p>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard
                  ?.writeText(relatorio)
                  .then(() => setCopiado(true))
                  .catch(() => setCopiado(false));
              }}
            >
              Copiar relatório
            </button>{' '}
            <span aria-live="polite">{copiado ? 'Copiado.' : ''}</span>
          </p>
        </>
      )}

      <h2>Backup</h2>
      <p>
        Seu histórico fica só neste aparelho. Baixe um backup para não perder nada ou para levar
        para outro aparelho: ele guarda o progresso, a trilha e o diagnóstico. As gravações do
        diário só vão junto se você marcar, porque ocupam bem mais espaço.
      </p>
      <p className="controles">
        <button type="button" onClick={() => void baixarBackup()}>
          Baixar backup (JSON)
        </button>
        {espacoGravacoes > 0 && (
          <label>
            <input
              type="checkbox"
              checked={comGravacoes}
              onChange={(e) => setComGravacoes(e.target.checked)}
            />{' '}
            Incluir as gravações do diário ({formatarBytes(espacoGravacoes)})
          </label>
        )}
        <label>
          Restaurar backup{' '}
          <input
            ref={arquivo}
            type="file"
            accept="application/json,.json"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void abrirArquivo(f);
            }}
          />
        </label>
      </p>
      {lido && (
        <section aria-labelledby="titulo-restaurar" className="placar" data-testid="restaurar">
          <h3 id="titulo-restaurar">Restaurar este backup?</h3>
          <p>
            {descreverBackup(lido.resumo)} Juntar acrescenta só o que ainda não está aqui;
            substituir apaga o histórico deste aparelho
            {lido.resumo.gravacoes > 0 && ' (e as gravações)'} e põe o do arquivo no lugar.
          </p>
          {confirmarSubstituir ? (
            <p className="controles">
              <strong>Tem certeza? O histórico atual deste aparelho será apagado.</strong>
              <button type="button" onClick={() => void restaurar('substituir')}>
                Sim, substituir tudo
              </button>
              <button type="button" onClick={() => setConfirmarSubstituir(false)}>
                Voltar
              </button>
            </p>
          ) : (
            <p className="controles">
              <button type="button" onClick={() => void restaurar('mesclar')}>
                Juntar com o que já tem aqui
              </button>
              <button type="button" onClick={() => setConfirmarSubstituir(true)}>
                Substituir tudo
              </button>
              <button type="button" onClick={() => setLido(null)}>
                Cancelar
              </button>
            </p>
          )}
        </section>
      )}
      <p aria-live="polite" data-testid="aviso-progresso">
        {aviso ?? ''}
      </p>
    </>
  );
}
