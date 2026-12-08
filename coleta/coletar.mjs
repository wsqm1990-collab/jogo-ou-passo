#!/usr/bin/env node
// Robô de dados do "Jogo ou Passo?" (versão 2)
// A CAIXA recusa o servidor do GitHub (403), então o robô lê fontes abertas que espelham os resultados
// e só dá um resultado como "conferido" quando duas fontes trazem exatamente as mesmas dezenas.
// Node 20+, sem dependências.  Uso: node coleta/coletar.mjs <pasta-de-saída>
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
// o mesmo motor do app (calendário com domingos, feriados e Mega da Virada)
const J = createRequire(import.meta.url)('../app/engine.js');

const SAIDA = process.argv[2] || 'saida';
const UA = 'JogoOuPasso/0.2 (app pessoal; +https://github.com/wsqm1990-collab/jogo-ou-passo)';
const MODS = {
  megasena: { nome: 'Mega-Sena', N: 60, k: 6, eit: 'mega-sena', ref: { concurso: 2500, dezenas: [5, 16, 25, 32, 39, 55] } },
  lotofacil: { nome: 'Lotofácil', N: 25, k: 15, eit: 'lotofacil' },
  quina: { nome: 'Quina', N: 80, k: 5, eit: 'quina' }
};
const FONTES = {
  caixa: { nome: 'CAIXA (oficial)', url: m => `https://servicebus2.caixa.gov.br/portaldeloterias/api/${m}` },
  api: { nome: 'API Loterias CAIXA (loteriascaixa-api)', url: m => `https://loteriascaixa-api.herokuapp.com/api/${m}/latest` },
  valorfinal: { nome: 'ValorFinal (CC BY 4.0)', url: m => `https://valorfinal.com.br/data/${m}-historico.json` },
  eitchtee: { nome: 'loterias.json (eitchtee)', url: m => `https://raw.githubusercontent.com/eitchtee/loterias.json/main/data/${MODS[m].eit}.json` }
};

const espera = ms => new Promise(r => setTimeout(r, ms));
const isoDe = s => { s = String(s || '').trim(); let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); if (m) return `${m[1]}-${m[2]}-${m[3]}`; m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null; };
const num = v => (v === null || v === undefined || v === '' ? null : typeof v === 'number' ? v : Number(String(v).replace(/\./g, '').replace(',', '.')));
const dzDe = o => { const l = o && (o.listaDezenas || o.dezenas || o.numeros || o.resultado); return Array.isArray(l) ? l.map(Number) : null; };
const centavos = v => (v === null || v === undefined || !Number.isFinite(v) ? null : Math.round(v * 100));
// premiação compacta: [acertos, ganhadores, valor em centavos]
const compacta = p => (p || []).filter(f => Number.isFinite(f.acertos)).map(f => [f.acertos, f.ganhadores, centavos(f.valor)]);
const valido = (m, dz) => Array.isArray(dz) && dz.length === MODS[m].k && dz.every(x => Number.isInteger(x) && x >= 1 && x <= MODS[m].N) && new Set(dz).size === MODS[m].k;

async function obter(url, tentativas = 2) {
  let u;
  for (let i = 1; i <= tentativas; i++) {
    const t0 = Date.now(), ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 30000);
    try {
      const r = await fetch(url, { headers: { Accept: 'application/json, */*;q=0.5', 'User-Agent': UA }, signal: ctl.signal, redirect: 'follow' });
      const txt = await r.text();
      u = { url, status: r.status, tipo: r.headers.get('content-type') || '', ms: Date.now() - t0, txt };
      if ((r.status === 429 || r.status >= 500) && i < tentativas) { await espera(3000 * i); continue; }
      return u;
    } catch (e) { u = { url, status: 0, erro: e && e.name === 'AbortError' ? 'tempo esgotado' : String((e && e.cause && e.cause.code) || (e && e.message) || e), ms: Date.now() - t0 }; if (i < tentativas) await espera(3000 * i); }
    finally { clearTimeout(tm); }
  }
  return u;
}
const json = r => { if (!r || r.status !== 200) return null; try { return JSON.parse(r.txt); } catch { return null; } };

// lista de concursos em formatos diferentes de arquivo -> [{num, data, dz}]
function entradas(j) {
  const out = [];
  const visita = (e, chave) => {
    if (Array.isArray(e)) { if (e.length >= 3 && Number.isFinite(+e[0]) && Array.isArray(e[2])) out.push({ num: +e[0], data: isoDe(e[1]), dz: e[2].map(Number) }); return; }
    if (e && typeof e === 'object') { const n = +(e.numero ?? e.concurso ?? chave); const dz = dzDe(e); if (Number.isFinite(n) && dz) out.push({ num: n, data: isoDe(e.dataApuracao ?? e.data), dz }); }
  };
  if (Array.isArray(j)) j.forEach(e => visita(e));
  else if (j && typeof j === 'object') {
    if (Array.isArray(j.concursos)) j.concursos.forEach(e => visita(e));
    else {
      const ks = Object.keys(j).filter(k => /^\d+$/.test(k));
      if (ks.length) ks.forEach(k => { const v = j[k]; if (Array.isArray(v)) out.push({ num: +k, data: null, dz: v.map(Number) }); else visita(v, k); });
      else for (const v of Object.values(j)) if (Array.isArray(v) && v.length > 10) { v.forEach(e => visita(e)); break; }
    }
  }
  return out;
}
// último resultado no formato da CAIXA ou da API aberta
function ultimoDe(j) {
  if (!j || typeof j !== 'object' || Array.isArray(j)) return null;
  const n = num(j.numero ?? j.concurso), dz = dzDe(j);
  if (!(n > 0) || !dz) return null;
  const prem = (j.listaRateioPremio || j.premiacoes || []).map(f => {
    const desc = String(f.descricaoFaixa ?? f.descricao ?? '');
    const ac = parseInt((desc.match(/\d+/) || [])[0], 10);
    return { acertos: Number.isFinite(ac) ? ac : null, descricao: desc || null, ganhadores: num(f.numeroDeGanhadores ?? f.ganhadores), valor: num(f.valorPremio) };
  });
  return {
    num: n, data: isoDe(j.dataApuracao ?? j.data), dz, ordem: (j.dezenasSorteadasOrdemSorteio || j.dezenasOrdemSorteio || null),
    acumulou: typeof (j.acumulado ?? j.acumulou) === 'boolean' ? (j.acumulado ?? j.acumulou) : null, premiacao: prem.length ? prem : null,
    proximo: { concurso: num(j.numeroConcursoProximo ?? j.proximoConcurso), data: isoDe(j.dataProximoConcurso), estimativa: num(j.valorEstimadoProximoConcurso) }
  };
}

async function main() {
  await mkdir(SAIDA, { recursive: true });
  const ler = async f => { try { return JSON.parse(await readFile(path.join(SAIDA, f), 'utf8')); } catch { return null; } };
  const anterior = await ler('estado.json');
  let calendario = null;
  try { calendario = JSON.parse(await readFile(new URL('./calendario.json', import.meta.url), 'utf8')); J.definirCalendario(calendario); } catch (e) { console.error('calendário especial:', e.message); }
  const agora = new Date().toISOString();
  const estado = { versao: 2, atualizadoEm: agora, fontes: {}, modalidades: {} };
  const teste = { inicio: agora, fontes: {} };
  let apiParada = false;

  for (const mod of Object.keys(MODS)) {
    const m = MODS[mod], mapa = new Map(), conflitos = [], alertas = [];
    const resp = {};
    for (const [fid, f] of Object.entries(FONTES)) {
      const r = await obter(f.url(mod)); resp[fid] = r;
      ((teste.fontes[fid] ||= { nome: f.nome, modalidades: {} }).modalidades[mod] = { url: r.url, http: r.status, ms: r.ms, erro: r.erro || null });
      await espera(400);
    }
    const junta = (fid, e) => {
      if (!valido(mod, e.dz)) { alertas.push(`${FONTES[fid].nome}: concurso ${e.num} com dezenas impossíveis, ignorado`); return; }
      const dz = [...e.dz].sort((a, b) => a - b), k = dz.join(','), at = mapa.get(e.num);
      if (!at) { mapa.set(e.num, { num: e.num, data: e.data, dz, chave: k, fontes: [fid] }); return; }
      if (at.chave === k) { if (!at.fontes.includes(fid)) at.fontes.push(fid); if (!at.data && e.data) at.data = e.data; return; }
      conflitos.push({ concurso: e.num, [at.fontes.join('+')]: at.dz, [fid]: dz });
      at.conflito = true;
    };
    // histórico completo (ValorFinal) e cópia independente (eitchtee) conferem uma à outra
    const vf = json(resp.valorfinal), eit = json(resp.eitchtee);
    if (vf) entradas(vf).forEach(e => junta('valorfinal', e)); else alertas.push('ValorFinal indisponível (HTTP ' + resp.valorfinal.status + ')');
    if (eit) entradas(eit).forEach(e => junta('eitchtee', e));
    // último resultado: API aberta e, se um dia liberar, a própria CAIXA
    const uApi = ultimoDe(json(resp.api)), uCx = ultimoDe(json(resp.caixa));
    if (uApi) junta('api', uApi); else alertas.push('API aberta indisponível (HTTP ' + resp.api.status + ')');
    if (uCx) junta('caixa', uCx);
    // premiação guardada concurso a concurso (para conferir apostas)
    const rateio = (await ler(`rateio-${mod}.json`)) || {};
    for (const u of [uApi, uCx]) if (u && u.premiacao && u.premiacao.length) rateio[u.num] = compacta(u.premiacao);
    // concursos recentes com uma fonte só ou sem premiação: busca um a um na API aberta (no máximo 8 por vez)
    const nums = [...mapa.values()].filter(e => !e.conflito).map(e => e.num).sort((a, b) => a - b);
    const faltam = nums.slice(-15).filter(n => mapa.get(n).fontes.length < 2 || !rateio[n]).slice(-8);
    for (const n of faltam) {
      const r = await obter(`https://loteriascaixa-api.herokuapp.com/api/${mod}/${n}`, 1);
      const u = ultimoDe(json(r));
      if (u && u.num === n) { junta('api', u); if (u.premiacao && u.premiacao.length) rateio[n] = compacta(u.premiacao); }
      else alertas.push(`API aberta sem o concurso ${n} (HTTP ${r.status})`);
      await espera(300);
    }
    const lista = [...mapa.values()].filter(e => !e.conflito).sort((a, b) => a.num - b.num);
    if (!lista.length) { estado.modalidades[mod] = { ...(anterior && anterior.modalidades && anterior.modalidades[mod] || {}), ok: false, falhaEm: agora, alertas }; continue; }

    // conferência com um resultado conhecido
    if (m.ref) { const r = mapa.get(m.ref.concurso); if (!r || r.dz.join(',') !== m.ref.dezenas.join(',')) alertas.push(`Concurso ${m.ref.concurso} não bate com o registro conhecido`); }

    const ult = lista[lista.length - 1];
    const det = [uCx, uApi].find(u => u && u.num === ult.num) || null;   // premiação e próximo concurso
    // próximo concurso: da CAIXA ou da API só quando é exatamente o seguinte ao último resultado;
    // se a fonte estiver parada, vem do calendário (regra de 2026 + datas especiais)
    let prox = [[uCx, 'caixa'], [uApi, 'api']].map(([u, f]) => (u && u.proximo && u.proximo.concurso === ult.num + 1 ? { ...u.proximo, fonte: f } : null)).find(Boolean) || null;
    if (!prox && ult.data) {
      let d = J.deIso(ult.data);
      for (let i = 0; i < 90; i++) { d++; if (J.ehSorteio(J.MODS[mod], d)) break; }
      prox = { concurso: ult.num + 1, data: J.isoDia(d), estimativa: null, fonte: 'calendario' };
    }
    if (uApi && uApi.num < ult.num) { alertas.push(`API aberta parada no concurso ${uApi.num}`); apiParada = true; }
    const confer = lista.filter(e => e.fontes.length >= 2).length;
    estado.modalidades[mod] = {
      ok: true,
      ultimo: { concurso: ult.num, data: ult.data, dezenas: ult.dz, fontes: ult.fontes, conferido: ult.fontes.length >= 2,
        ordem: det && det.ordem ? det.ordem.map(Number) : null, acumulou: det ? det.acumulou : null, premiacao: rateio[ult.num] || null },
      proximo: prox,
      historico: { de: lista[0].num, ate: ult.num, total: lista.length, conferidos: confer, umaFonte: lista.length - confer, divergentes: conflitos.length },
      conflitos: conflitos.slice(-20), alertas
    };
    // arquivos públicos
    // sem carimbo de hora: o arquivo só muda quando sai concurso novo
    await writeFile(path.join(SAIDA, `historico-${mod}.json`), JSON.stringify({ modalidade: mod, ate: ult.num,
      legenda: 'cada item: [concurso, data, dezenas, fontes que concordam]',
      concursos: lista.map(e => [e.num, e.data, e.dz, e.fontes.length]) }));
    const chaves = Object.keys(rateio).map(Number).sort((a, b) => b - a).slice(0, 400);
    await writeFile(path.join(SAIDA, `rateio-${mod}.json`), JSON.stringify(Object.fromEntries(chaves.map(k => [k, rateio[k]]))));
  }
  if (calendario) estado.calendario = calendario;
  for (const [fid, f] of Object.entries(FONTES)) estado.fontes[fid] = { nome: f.nome, ok: Object.values(teste.fontes[fid].modalidades).some(x => x.http === 200) };
  if (apiParada) estado.fontes.api.parada = true;
  teste.fim = new Date().toISOString();
  await writeFile(path.join(SAIDA, 'estado.json'), JSON.stringify(estado, null, 1));
  await writeFile(path.join(SAIDA, 'teste-fontes.json'), JSON.stringify(teste, null, 1));
  console.log(JSON.stringify(estado, (k, v) => (k === 'premiacao' && Array.isArray(v) ? JSON.stringify(v) : k === 'calendario' ? '(calendário especial)' : v), 1));
}
main().catch(e => { console.error(e); process.exit(1); });
