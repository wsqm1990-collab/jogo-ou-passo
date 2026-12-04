#!/usr/bin/env node
// Sonda fontes abertas de resultados (espelhos dos dados da CAIXA) a partir do servidor do robô.
// Para cada fonte: responde? é recente? os números batem com os das outras fontes e com a Mega-Sena 2500?
// Uso: node coleta/sondar-fontes.mjs <pasta-de-saída>
import { writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const SAIDA = process.argv[2] || 'saida';
const UA = 'JogoOuPasso/0.1 (app pessoal; +https://github.com/wsqm1990-collab/jogo-ou-passo)';
const MODS = ['megasena', 'lotofacil', 'quina'];
const REF = { concurso: 2500, dezenas: [5, 16, 25, 32, 39, 55] };
const FONTES = [
  { id: 'valorfinal', nome: 'ValorFinal (dataset aberto, CC BY 4.0)', tipo: 'historico',
    url: m => `https://valorfinal.com.br/data/${m}-historico.json` },
  { id: 'guidi', nome: 'API guidi.dev.br', tipo: 'ultimo',
    url: m => `https://api.guidi.dev.br/loteria/${m}/ultimo` },
  { id: 'eitchtee', nome: 'loterias.json (eitchtee, GitHub)', tipo: 'historico',
    url: m => `https://raw.githubusercontent.com/eitchtee/loterias.json/main/data/${m === 'megasena' ? 'mega-sena' : m}.json` },
  { id: 'guilhermeasn', nome: 'loteria.json (guilhermeasn, GitHub)', tipo: 'historico',
    url: m => `https://raw.githubusercontent.com/guilhermeasn/loteria.json/master/data/${m}.json` },
  { id: 'maickon', nome: 'free-apiloterias (maickon, GitHub)', tipo: 'ultimo',
    url: m => `https://raw.githubusercontent.com/maickon/free-apiloterias/refs/heads/master/database/${m}/_ultimo.json` },
  { id: 'gutoalves', nome: 'loteriascaixa-api (Heroku)', tipo: 'ultimo',
    url: m => `https://loteriascaixa-api.herokuapp.com/api/${m}/latest` }
];

const n = v => (v === null || v === undefined || v === '' ? NaN : Number(v));
const dezenasDe = o => { const l = o && (o.listaDezenas || o.dezenas || o.numeros || o.dezenasSorteadasOrdemSorteio || o.resultado); return Array.isArray(l) ? l.map(Number).filter(Number.isFinite).sort((a, b) => a - b) : null; };
const dataDe = o => o && (o.dataApuracao || o.data || o.dataSorteio || o.date || null);
// acha o concurso mais recente em formatos diferentes de arquivo
function ultimo(j) {
  if (!j) return null;
  if (!Array.isArray(j) && typeof j === 'object') {
    const num = n(j.numero ?? j.concurso ?? j.numeroConcurso);
    if (Number.isFinite(num) && dezenasDe(j)) return { num, data: dataDe(j), dz: dezenasDe(j) };
    if (Array.isArray(j.concursos) && j.concursos.length) {
      const l = j.concursos.reduce((a, b) => (Array.isArray(b) ? n(b[0]) : n(b.concurso ?? b.numero)) > (Array.isArray(a) ? n(a[0]) : n(a.concurso ?? a.numero)) ? b : a);
      return Array.isArray(l) ? { num: n(l[0]), data: l[1], dz: (l[2] || []).map(Number).sort((a, b) => a - b) } : ultimo(l);
    }
    const ks = Object.keys(j).filter(k => /^\d+$/.test(k)).map(Number);
    if (ks.length) { const m = Math.max(...ks), v = j[m]; return Array.isArray(v) ? { num: m, data: null, dz: v.map(Number).sort((a, b) => a - b) } : { ...(ultimo(v) || {}), num: m }; }
    for (const v of Object.values(j)) if (Array.isArray(v) && v.length > 10) return ultimo(v);
  }
  if (Array.isArray(j) && j.length) return ultimo(j.reduce((a, b) => (n(b && (b.numero ?? b.concurso)) > n(a && (a.numero ?? a.concurso)) ? b : a)));
  return null;
}
// procura um concurso específico (para conferir a Mega-Sena 2500)
function buscar(j, num) {
  if (!j) return null;
  if (Array.isArray(j)) { for (const e of j) { const r = Array.isArray(e) ? (n(e[0]) === num ? { num, dz: (e[2] || []).map(Number).sort((a, b) => a - b) } : null) : (n(e && (e.numero ?? e.concurso)) === num ? { num, dz: dezenasDe(e) } : null); if (r) return r; } return null; }
  if (typeof j === 'object') {
    if (j[num] !== undefined) { const v = j[num]; return { num, dz: Array.isArray(v) ? v.map(Number).sort((a, b) => a - b) : dezenasDe(v) }; }
    if (Array.isArray(j.concursos)) return buscar(j.concursos, num);
    for (const v of Object.values(j)) if (Array.isArray(v) && v.length > 10) return buscar(v, num);
  }
  return null;
}

async function obter(url) {
  const t0 = Date.now(), ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 25000);
  try {
    const r = await fetch(url, { headers: { Accept: 'application/json, text/csv, */*;q=0.5', 'User-Agent': UA, Origin: 'https://wsqm1990-collab.github.io' }, signal: ctl.signal, redirect: 'follow' });
    const txt = await r.text();
    return { status: r.status, tipo: r.headers.get('content-type') || '', cors: r.headers.get('access-control-allow-origin'), servidor: r.headers.get('server'), bytes: txt.length, ms: Date.now() - t0, txt };
  } catch (e) { return { status: 0, erro: e && e.name === 'AbortError' ? 'tempo esgotado' : String((e && e.cause && e.cause.code) || (e && e.message) || e), ms: Date.now() - t0 }; }
  finally { clearTimeout(tm); }
}

const rel = { inicio: new Date().toISOString(), fontes: {} };
for (const f of FONTES) {
  rel.fontes[f.id] = { nome: f.nome, tipo: f.tipo, modalidades: {} };
  for (const m of MODS) {
    const url = f.url(m), r = await obter(url), o = { url, http: r.status, tipo: r.tipo || null, cors: r.cors ?? null, servidor: r.servidor || null, bytes: r.bytes || 0, ms: r.ms, erro: r.erro || null };
    if (r.status === 200) {
      try {
        const j = JSON.parse(r.txt), u = ultimo(j);
        o.ultimo = u ? { concurso: u.num, data: u.data || null, dezenas: u.dz } : null;
        if (!u) o.erro = 'formato não reconhecido: ' + r.txt.slice(0, 160).replace(/\s+/g, ' ');
        if (m === 'megasena' && f.tipo === 'historico') { const b = buscar(j, REF.concurso); o.conferencia2500 = b ? (b.dz && b.dz.join(',') === REF.dezenas.join(',') ? 'confere' : 'NÃO confere: ' + JSON.stringify(b.dz)) : 'concurso 2500 não encontrado'; }
      } catch { o.erro = 'não é JSON: ' + r.txt.slice(0, 160).replace(/\s+/g, ' '); }
    } else if (r.txt) o.amostra = r.txt.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200);
    rel.fontes[f.id].modalidades[m] = o;
    await new Promise(s => setTimeout(s, 500));
  }
}
// concordância: para cada loteria, as fontes que trazem o mesmo concurso mais recente têm as mesmas dezenas?
rel.concordancia = {};
for (const m of MODS) {
  const porConcurso = {};
  for (const [id, f] of Object.entries(rel.fontes)) { const u = f.modalidades[m].ultimo; if (u && Number.isFinite(u.concurso)) (porConcurso[u.concurso] ||= []).push({ id, dz: (u.dezenas || []).join(',') }); }
  rel.concordancia[m] = Object.entries(porConcurso).map(([c, l]) => ({ concurso: +c, fontes: l.map(x => x.id), iguais: new Set(l.map(x => x.dz)).size === 1 }));
}
rel.fim = new Date().toISOString();
await mkdir(SAIDA, { recursive: true });
await writeFile(path.join(SAIDA, 'fontes-alternativas.json'), JSON.stringify(rel, null, 1));
console.log(JSON.stringify(rel, null, 1));
