#!/usr/bin/env node
// Robô de dados do "Jogo ou Passo?"
// Lê os resultados públicos das Loterias CAIXA, valida cada resposta e publica JSON normalizado.
// Node 20 ou mais novo, sem dependências.  Uso: node coleta/coletar.mjs <pasta-de-saída>
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';

const BASE = process.env.CAIXA_BASE || 'https://servicebus2.caixa.gov.br/portaldeloterias/api';
const UA = 'JogoOuPasso/0.1 (app pessoal; +https://github.com/wsqm1990-collab/jogo-ou-passo)';
const MODS = {
  megasena: { nome: 'Mega-Sena', N: 60, k: 6, tipo: /MEGA/i, download: 'Mega-Sena',
    ref: { concurso: 2500, data: '2022-07-13', dezenas: [5, 16, 25, 32, 39, 55] } },
  lotofacil: { nome: 'Lotofácil', N: 25, k: 15, tipo: /LOTOF/i, download: 'Lotofácil' },
  quina: { nome: 'Quina', N: 80, k: 5, tipo: /QUINA/i, download: 'Quina' }
};
const CONHECIDOS = new Set(['tipoJogo', 'numero', 'dataApuracao', 'listaDezenas', 'dezenasSorteadasOrdemSorteio',
  'numeroConcursoProximo', 'dataProximoConcurso', 'valorEstimadoProximoConcurso', 'acumulado', 'listaRateioPremio',
  'localSorteio', 'nomeMunicipioUFSorteio']);
const SAIDA = process.argv[2] || 'saida';

const agoraISO = () => new Date().toISOString();
const espera = ms => new Promise(r => setTimeout(r, ms));
const sha = b => createHash('sha256').update(b).digest('hex');
const amostra = b => (b ? b.toString('utf8').replace(/\s+/g, ' ').slice(0, 300) : '');
const textoVisivel = b => (b ? b.toString('utf8').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 700) : '');
const dataISO = s => { const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(s || '').trim()); return m ? `${m[3]}-${m[2]}-${m[1]}` : null; };
// ausente, zero e "não se aplica" são coisas diferentes: o que não veio fica null
const num = v => (v === null || v === undefined || v === '' ? null : typeof v === 'number' ? v : Number(String(v).replace(/\./g, '').replace(',', '.')));

// GET com tempo limite, poucas novas tentativas e respeito ao Retry-After
async function obter(url, { tentativas = 3, tempo = 15000 } = {}) {
  let ultimo;
  for (let i = 1; i <= tentativas; i++) {
    const t0 = Date.now(), ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), tempo);
    try {
      const r = await fetch(url, { headers: { Accept: 'application/json, */*;q=0.5', 'User-Agent': UA }, signal: ctl.signal, redirect: 'follow' });
      const corpo = Buffer.from(await r.arrayBuffer());
      const cab = {}; for (const [k, v] of r.headers) if (/^(server|via|x-cache|x-iinfo|cf-ray|x-akamai|akamai|x-cdn|x-amz|x-azure|x-served-by|set-cookie)/i.test(k)) cab[k] = String(v).slice(0, 160);
      ultimo = { url, status: r.status, tipo: r.headers.get('content-type') || '', bytes: corpo.length, ms: Date.now() - t0, tentativa: i, corpo, cab };
      if ((r.status === 429 || r.status >= 500) && i < tentativas) {
        const ra = parseInt(r.headers.get('retry-after') || '', 10);
        await espera(Math.min(30000, ra > 0 ? ra * 1000 : 2000 * i * i));
        continue;
      }
      return ultimo;
    } catch (e) {
      const motivo = e && e.name === 'AbortError' ? `tempo esgotado (${tempo / 1000} s)` : String((e && e.cause && (e.cause.code || e.cause.message)) || (e && e.message) || e);
      ultimo = { url, status: 0, erro: motivo, ms: Date.now() - t0, tentativa: i };
      if (i < tentativas) await espera(2000 * i * i);
    } finally { clearTimeout(tm); }
  }
  return ultimo;
}

// valida uma resposta do serviço de resultados (contrato da pág. 5 da bíblia)
function ler(mod, r, pedido) {
  const m = MODS[mod];
  const base = { modalidade: mod, url: r.url, http: r.status, tipo: r.tipo || null, bytes: r.bytes || 0, ms: r.ms, tentativas: r.tentativa || 1 };
  if (r.status === 0) return { ...base, ok: false, motivo: 'Sem resposta: ' + r.erro };
  if (r.status !== 200) return { ...base, ok: false, motivo: 'HTTP ' + r.status, amostra: amostra(r.corpo), pagina: textoVisivel(r.corpo), cabecalhos: r.cab || {} };
  let j;
  try { j = JSON.parse(r.corpo.toString('utf8')); } catch { return { ...base, ok: false, motivo: 'A resposta não é JSON (página de erro ou vazia)', amostra: amostra(r.corpo) }; }
  if (!j || typeof j !== 'object' || Array.isArray(j)) return { ...base, ok: false, motivo: 'JSON sem o formato esperado', amostra: amostra(r.corpo) };
  if (!m.tipo.test(String(j.tipoJogo || ''))) return { ...base, ok: false, motivo: 'Veio outra modalidade: ' + String(j.tipoJogo || '(vazio)') };
  const numero = Number(j.numero);
  if (!(numero > 0)) return { ...base, ok: false, motivo: 'Sem número de concurso' };
  if (pedido && numero !== pedido) return { ...base, ok: false, motivo: `Pedi o concurso ${pedido} e veio o ${numero}` };
  const lista = (Array.isArray(j.listaDezenas) ? j.listaDezenas : []).map(Number);
  if (lista.length !== m.k || lista.some(x => !Number.isInteger(x) || x < 1 || x > m.N) || new Set(lista).size !== m.k)
    return { ...base, ok: false, motivo: 'Dezenas impossíveis: ' + JSON.stringify(j.listaDezenas) };
  const data = dataISO(j.dataApuracao);
  if (!data) return { ...base, ok: false, motivo: 'Data ilegível: ' + String(j.dataApuracao) };
  const ordem = Array.isArray(j.dezenasSorteadasOrdemSorteio) ? j.dezenasSorteadasOrdemSorteio.map(Number) : null;
  const rateio = Array.isArray(j.listaRateioPremio)
    ? j.listaRateioPremio.map(f => ({ faixa: num(f.faixa), descricao: f.descricaoFaixa ?? null, ganhadores: num(f.numeroDeGanhadores), valorPorAposta: num(f.valorPremio) }))
    : null;
  return {
    ...base, ok: true, sha256: sha(r.corpo), bruto: j,
    resultado: { concurso: numero, data, dezenas: [...lista].sort((a, b) => a - b), ordemSorteio: ordem && ordem.length === m.k ? ordem : null,
      acumulou: typeof j.acumulado === 'boolean' ? j.acumulado : null, rateio, local: j.localSorteio ?? null, municipio: j.nomeMunicipioUFSorteio ?? null },
    // o próximo concurso é um registro separado: a estimativa nunca fica ligada ao resultado anterior
    proximo: { concurso: num(j.numeroConcursoProximo), data: dataISO(j.dataProximoConcurso), estimativa: num(j.valorEstimadoProximoConcurso) },
    camposExtras: Object.keys(j).filter(k => !CONHECIDOS.has(k)).slice(0, 40)
  };
}
const resumo = v => v.ok
  ? { ok: true, url: v.url, http: v.http, tipo: v.tipo, bytes: v.bytes, ms: v.ms, concurso: v.resultado.concurso, data: v.resultado.data, dezenas: v.resultado.dezenas,
      acumulou: v.resultado.acumulou, faixas: v.resultado.rateio ? v.resultado.rateio.length : null, proximo: v.proximo, camposExtras: v.camposExtras, sha256: v.sha256 }
  : { ok: false, url: v.url, http: v.http, tipo: v.tipo, bytes: v.bytes, ms: v.ms, motivo: v.motivo, amostra: v.amostra, pagina: v.pagina, cabecalhos: v.cabecalhos };

async function main() {
  await mkdir(path.join(SAIDA, 'bruto'), { recursive: true });
  let anterior = null;
  try { anterior = JSON.parse(await readFile(path.join(SAIDA, 'estado.json'), 'utf8')); } catch { /* primeira execução */ }
  const inicio = agoraISO();
  const relatorio = { versao: 1, inicio, executor: process.env.GITHUB_ACTIONS ? 'GitHub Actions' : 'local', node: process.version, modalidades: {}, download: {} };
  const estado = { versao: 1, atualizadoEm: inicio, modalidades: {} };

  for (const mod of Object.keys(MODS)) {
    const m = MODS[mod];
    const v = ler(mod, await obter(`${BASE}/${mod}`), null);
    const item = { ultimo: resumo(v) };
    if (v.ok) await writeFile(path.join(SAIDA, 'bruto', mod + '-ultimo.json'),
      JSON.stringify({ url: v.url, coletadoEm: agoraISO(), http: v.http, tipo: v.tipo, sha256: v.sha256, payload: v.bruto }));
    // um concurso antigo, para provar a consulta histórica
    const antigo = m.ref ? m.ref.concurso : v.ok ? v.resultado.concurso - 1 : null;
    if (antigo) {
      await espera(800);
      const v2 = ler(mod, await obter(`${BASE}/${mod}/${antigo}`), antigo);
      item.historico = resumo(v2);
      if (m.ref && v2.ok) item.historico.conferencia = v2.resultado.dezenas.join(',') === m.ref.dezenas.join(',') && v2.resultado.data === m.ref.data
        ? 'confere com o registro conhecido' : 'NÃO confere com o registro conhecido';
    }
    relatorio.modalidades[mod] = item;
    // para o app: se a coleta falhar, mantém a última versão válida com a data dela
    const prev = anterior && anterior.modalidades && anterior.modalidades[mod];
    estado.modalidades[mod] = v.ok
      ? { ok: true, atualizadoEm: inicio, fonte: v.url, resultado: v.resultado, proximo: v.proximo }
      : { ...(prev || {}), ok: false, falhaEm: inicio, motivo: v.motivo };
    await espera(800);
  }

  // arquivo em lote ("Download de Resultados"): só sondagem nesta etapa
  for (const mod of Object.keys(MODS)) {
    const url = `${BASE}/resultados/download?modalidade=${encodeURIComponent(MODS[mod].download)}`;
    const r = await obter(url, { tentativas: 1, tempo: 30000 });
    const planilha = !!(r.corpo && r.corpo.length > 4 && r.corpo[0] === 0x50 && r.corpo[1] === 0x4b);
    relatorio.download[mod] = { url, http: r.status, tipo: r.tipo || null, bytes: r.bytes || 0, ms: r.ms, planilha, erro: r.erro || null, amostra: planilha ? undefined : amostra(r.corpo) };
    await espera(800);
  }

  relatorio.fim = agoraISO();
  relatorio.aprovado = Object.values(relatorio.modalidades).every(x => x.ultimo.ok && (!x.historico || x.historico.ok));
  await writeFile(path.join(SAIDA, 'teste-conexao.json'), JSON.stringify(relatorio, null, 1));
  await writeFile(path.join(SAIDA, 'estado.json'), JSON.stringify(estado, null, 1));

  // histórico acumulado: cada resultado novo entra uma vez só
  for (const mod of Object.keys(MODS)) {
    const e = estado.modalidades[mod];
    if (!e.ok) continue;
    const f = path.join(SAIDA, 'historico-' + mod + '.json');
    let h = { modalidade: mod, concursos: [] };
    try { h = JSON.parse(await readFile(f, 'utf8')); } catch { /* novo */ }
    if (!h.concursos.some(c => c[0] === e.resultado.concurso)) h.concursos.push([e.resultado.concurso, e.resultado.data, e.resultado.dezenas]);
    h.concursos.sort((a, b) => a[0] - b[0]);
    h.atualizadoEm = inicio;
    await writeFile(f, JSON.stringify(h));
  }

  console.log(JSON.stringify(relatorio, null, 1));
  if (!relatorio.aprovado) console.log('::warning::Teste de conexão não aprovado. Veja dados/teste-conexao.json.');
}

main().catch(e => { console.error(e); process.exit(1); });
