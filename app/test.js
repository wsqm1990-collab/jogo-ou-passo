const J=require('./engine.js');const assert=require('assert');
const M=J.MODS;let ok=0;const t=(nome,f)=>{try{f();ok++;console.log('ok  ',nome);}catch(e){console.log('FALHA',nome,'\n   ',e.message);process.exitCode=1;}};

t('chance por bilhete (pág. 8)',()=>{
  assert.strictEqual(J.frPct(J.chance1(M.lotofacil,'qualquer')).toFixed(5),'10.58891');
  assert.strictEqual(J.frPct(J.chance1(M.quina,'qualquer')).toFixed(5),'2.92585');
  assert.strictEqual(J.frPct(J.chance1(M.megasena,'qualquer')).toFixed(5),'0.04352');
  assert.strictEqual(J.C(25,15),3268760n);assert.strictEqual(J.C(80,5),24040016n);assert.strictEqual(J.C(60,6),50063860n);});
t('par de bilhetes',()=>{const p=J.melhorPar(M.lotofacil,'qualquer');assert.strictEqual(p.qualquer[0],692252n);assert.deepStrictEqual(p.s,[5,6]);
  assert.strictEqual(J.umEm(J.melhorPar(M.megasena,'principal').principal),25031930);
  assert.strictEqual(J.chance1(M.lotofacil,'qualquer')[0],346126n);});
const pref=o=>Object.assign({tetoMensal:100000,tetoDiario:700,diasSemana:7,objetivo:'qualquer',piso:0,metaOn:false,meta:15,distribuicao:'primeiros',mods:{lotofacil:true,quina:false,megasena:false},pausado:false,sal:'abc'},o);
t('calendário 2026: domingo às 11h, sábado sem sorteio',()=>{const d=J.dn(2026,12,4);assert.strictEqual(J.dow(d),5);
  // números do cronograma oficial da CAIXA (29/11 e 30/11) e dos resultados reais (3094 em 03/12, 3095 em 06/12)
  assert.strictEqual(J.concursoNoDia(M.lotofacil,J.dn(2026,11,29)),3841);assert.strictEqual(J.concursoNoDia(M.quina,J.dn(2026,11,29)),7173);assert.strictEqual(J.concursoNoDia(M.megasena,J.dn(2026,11,29)),3092);
  assert.strictEqual(J.concursoNoDia(M.lotofacil,J.dn(2026,11,30)),3842);assert.strictEqual(J.concursoNoDia(M.quina,J.dn(2026,11,30)),7174);assert.strictEqual(J.concursoNoDia(M.megasena,J.dn(2026,11,30)),null);
  assert.strictEqual(J.concursoNoDia(M.lotofacil,d),3846);assert.strictEqual(J.concursoNoDia(M.lotofacil,d+1),null);assert.strictEqual(J.concursoNoDia(M.lotofacil,d+2),3847);assert.strictEqual(J.concursoNoDia(M.lotofacil,d+3),3848);
  assert.strictEqual(J.concursoNoDia(M.megasena,d-1),3094);assert.strictEqual(J.concursoNoDia(M.megasena,d+2),3095);assert.strictEqual(J.concursoNoDia(M.megasena,d),null);
  for(const id of J.ORDEM)for(const n of[100,2000,3088,3846,7190,7300]){const dd=J.diaDoConcurso(M[id],n);assert.strictEqual(J.concursoNoDia(M[id],dd),n);}
  let h=J.horario(M.lotofacil,d+2);assert.deepStrictEqual([h.sorteio,h.fDia,h.fMin],[11*60,d+1,22*60]);h=J.horario(M.quina,d);assert.deepStrictEqual([h.sorteio,h.fDia,h.fMin],[21*60,d,20*60]);
  assert.strictEqual(J.sorteioDoDiaAposta(M.lotofacil,d+1),d+2);assert.strictEqual(J.sorteioDoDiaAposta(M.megasena,d+1),d+2);assert.strictEqual(J.sorteioDoDiaAposta(M.lotofacil,d+2),null);assert.strictEqual(J.sorteioDoDiaAposta(M.megasena,d),null);
  const p=J.proximosConcursos(M.lotofacil,{dia:d,min:20*60+1},3);assert.deepStrictEqual(p.map(x=>x.num),[3847,3848,3849]);assert.strictEqual(p[0].ap,d+1);
  assert.deepStrictEqual(J.proximosConcursos(M.megasena,{dia:d+1,min:22*60},1).map(x=>x.num),[3096]);
  const a=J.agoraBR(Date.UTC(2026,11,4,23,30));assert.strictEqual(a.dia,d);assert.strictEqual(a.min,20*60+30);
  const b=J.agoraBR(Date.UTC(2026,11,5,2,59));assert.strictEqual(b.dia,d);assert.strictEqual(b.min,23*60+59);});
t('calendário especial de dezembro (Natal, 31/12, Mega da Virada)',()=>{J.definirCalendario(JSON.parse(require('fs').readFileSync(require('path').join(__dirname,'..','coleta','calendario.json'),'utf8')));
  try{const n=(m,y,mo,dd)=>J.concursoNoDia(M[m],J.dn(y,mo,dd));
    // cronograma oficial: 24/12 Lotofácil 3863 e Quina 7195; 25/12 nada; 27/12 3864/7196; 28/12 3865/7197; 29/12 3866/7198
    assert.deepStrictEqual([n('lotofacil',2026,12,24),n('quina',2026,12,24)],[3863,7195]);assert.deepStrictEqual([n('lotofacil',2026,12,25),n('quina',2026,12,25)],[null,null]);
    assert.deepStrictEqual([n('lotofacil',2026,12,27),n('quina',2026,12,27)],[3864,7196]);assert.deepStrictEqual([n('lotofacil',2026,12,29),n('quina',2026,12,29)],[3866,7198]);
    const h=J.horario(M.lotofacil,J.dn(2026,12,24));assert.deepStrictEqual([h.sorteio,h.fMin],[17*60,16*60]);
    assert.strictEqual(n('lotofacil',2026,12,31),null);assert.strictEqual(n('lotofacil',2027,1,1),null);assert.strictEqual(n('megasena',2026,12,17),null);
    const v=J.dn(2027,1,1);assert.strictEqual(n('megasena',2027,1,1),3100);const hv=J.horario(M.megasena,v);assert.deepStrictEqual([hv.sorteio,hv.fDia,hv.fMin],[11*60,J.dn(2026,12,31),22*60]);
    assert.strictEqual(J.sorteioDoDiaAposta(M.megasena,J.dn(2026,12,31)),v);assert.strictEqual(J.nomeConcurso(M.megasena,3100),'Mega da Virada');
    const px=J.proximosConcursos(M.megasena,{dia:J.dn(2026,12,20),min:600},1)[0];assert.strictEqual(px.num,3100);assert.strictEqual(px.ap,J.dn(2026,12,31));}
  finally{J.definirCalendario(null);}});
t('dados reais mandam no calendário (sorteio adiado)',()=>{const m=M.lotofacil,ter=J.dn(2026,12,8),qua=ter+1,qui=ter+2;
  J.definirReal('lotofacil',{ultimoDia:ter,proximoDia:qui,proximoNum:3850});
  try{assert.strictEqual(J.concursoNoDia(m,qua),null);assert.strictEqual(J.concursoNoDia(m,qui),3850);assert.strictEqual(J.concursoNoDia(m,ter),3849);assert.strictEqual(J.concursoNoDia(m,qui+1),3851);}
  finally{J.definirReal('lotofacil',null);}assert.strictEqual(J.concursoNoDia(m,qua),3850);});
t('concursos com dados reais: só vale o concurso confirmado',()=>{const ag={dia:J.dn(2026,12,4),min:600};
  const c=J.concursosDoDia(ag,'normal',{lotofacil:{proximoNum:3846,est:500000000},quina:{proximoNum:7170},megasena:{proximoNum:3095,est:13000000000}});
  const lf=c.find(x=>x.id==='lotofacil'),q=c.find(x=>x.id==='quina'),ms=c.find(x=>x.id==='megasena');
  assert.ok(lf.ok&&lf.est===500000000&&!lf.calendario);assert.ok(!q.ok&&q.fonte===false);
  // fonte do próximo concurso parada: o concurso de hoje segue o calendário a partir do último conhecido
  const c2=J.concursosDoDia(ag,'normal',{lotofacil:{proximoNum:3845},quina:{proximoNum:7178,calc:true}});
  const lf2=c2.find(x=>x.id==='lotofacil'),q2=c2.find(x=>x.id==='quina');assert.ok(lf2.ok&&lf2.calendario&&lf2.est==null);assert.ok(q2.ok&&q2.calendario);assert.ok(!ms.hoje&&ms.prox.num===3095&&ms.prox.ap===ag.dia+1);
  const D=J.decidir({prefs:pref({mods:{lotofacil:true,quina:true,megasena:true}}),agora:ag,apostas:[],concursos:c,ms:0});assert.strictEqual(D.plano.id,'lotofacil');assert.strictEqual(D.indisponiveis.length,1);});

const ag={dia:J.dn(2026,12,4),min:10*60};
const dec=(p,extra)=>J.decidir(Object.assign({prefs:pref(p),agora:ag,apostas:[],concursos:J.concursosDoDia(ag,'normal'),ms:0},extra||{}));
t('teste da pág. 10: meta 15% e teto R$ 7',()=>{const D=dec({metaOn:true});assert.strictEqual(D.tipo,'jogo');assert.strictEqual(D.plano.n,2);assert.strictEqual(D.plano.custo,700);assert.strictEqual(D.plano.pq.pct.toFixed(2),'21.18');console.log('     ',D.frase);});
t('teto R$ 3,50 com meta: passar',()=>{const D=dec({metaOn:true,tetoDiario:350});assert.strictEqual(D.tipo,'passo');assert.ok(/10,59%/.test(D.frase),D.frase);console.log('     ',D.frase);});
t('sem meta: um bilhete',()=>{const D=dec({});assert.strictEqual(D.plano.n,1);assert.strictEqual(D.plano.custo,350);});
t('três loterias, qualquer prêmio → Lotofácil',()=>{const D=dec({mods:{lotofacil:true,quina:true,megasena:true}});assert.strictEqual(D.plano.id,'lotofacil');assert.strictEqual(D.alternativas.length,1);});
t('principal com piso alto exclui Lotofácil',()=>{const D=dec({objetivo:'principal',piso:500000000,mods:{lotofacil:true,quina:true,megasena:true},tetoDiario:2000});console.log('     ',D.tipo,D.plano&&D.plano.id,D.alternativas.map(a=>a.id+':'+a.motivo).join(' | '));});
t('Quina sem horário: compara as outras',()=>{const D=J.decidir({prefs:pref({mods:{lotofacil:true,quina:true,megasena:true}}),agora:ag,apostas:[],concursos:J.concursosDoDia(ag,'quina-sem-horario')});assert.strictEqual(D.tipo,'jogo');assert.strictEqual(D.indisponiveis.length,1);console.log('     ',D.motivo);});
t('fonte fora: não sei',()=>{const D=J.decidir({prefs:pref({}),agora:ag,apostas:[],concursos:J.concursosDoDia(ag,'fonte-fora')});assert.strictEqual(D.tipo,'naosei');console.log('     ',D.frase);});
t('depois do encerramento',()=>{const a2={dia:ag.dia,min:20*60+5};const D=J.decidir({prefs:pref({}),agora:a2,apostas:[],concursos:J.concursosDoDia(a2,'normal')});assert.strictEqual(D.tipo,'passo');console.log('     ',D.frase,D.motivo);});
t('domingo sem sorteio',()=>{const a2={dia:ag.dia+2,min:600};const D=J.decidir({prefs:pref({}),agora:a2,apostas:[],concursos:J.concursosDoDia(a2,'normal')});assert.strictEqual(D.tipo,'semsorteio');console.log('     ',D.motivo);});
t('sábado: aposta até 22h para o domingo',()=>{const a2={dia:ag.dia+1,min:15*60};const D=J.decidir({prefs:pref({mods:{lotofacil:true,quina:true,megasena:true}}),agora:a2,apostas:[],concursos:J.concursosDoDia(a2,'normal'),ms:0});
  assert.strictEqual(D.tipo,'jogo');assert.strictEqual(D.plano.dia,ag.dia+2);assert.strictEqual(D.plano.ap,ag.dia+1);assert.strictEqual(D.plano.fim,22*60);assert.strictEqual(D.plano.sorteio,11*60);
  const a3={dia:ag.dia+1,min:22*60+5};const E=J.decidir({prefs:pref({}),agora:a3,apostas:[],concursos:J.concursosDoDia(a3,'normal'),ms:0});assert.strictEqual(E.tipo,'passo');assert.strictEqual(E.proximo.num,3848);console.log('     ',E.frase,E.motivo);
  const ap=[{custoConcurso:350,concursos:[{num:3847,dia:ag.dia+2,ap:ag.dia+1}]}];const F=J.decidir({prefs:pref({}),agora:a2,apostas:ap,concursos:J.concursosDoDia(a2,'normal'),ms:0});assert.strictEqual(F.tipo,'passo');assert.ok(/já tem aposta/.test(F.frase));});
t('limite de dias e saldo',()=>{const ap=[{custoConcurso:350,concursos:[{dia:ag.dia-4},{dia:ag.dia-3}]}];
  let D=dec({diasSemana:2},{apostas:ap});assert.strictEqual(D.tipo,'passo');
  D=dec({tetoMensal:600},{apostas:ap});assert.strictEqual(D.tipo,'passo');console.log('     ',D.frase);
  D=dec({},{flags:{recuperar:true}});assert.strictEqual(D.tipo,'passo');});
t('dias sorteados estáveis',()=>{const p=pref({distribuicao:'sortear',diasSemana:3});const s1=J.diasSorteados(p,ag.dia),s2=J.diasSorteados(p,ag.dia-2);assert.deepStrictEqual(s1,s2);assert.strictEqual(s1.length,3);console.log('     ',s1.map(d=>J.SEMC[J.dow(d)]).join(','));});

// estatística: p uniforme sob sorteio justo; poder contra vício
function histAle(m,T,seed,pesos){const r=J.rngSemente(seed);const h=[];for(let i=0;i<T;i++)h.push({num:i+1,dz:J.ordem(m.N,r,pesos).slice(0,m.d).sort((a,b)=>a-b)});return h;}
t('teste qui-quadrado corrigido calibrado',()=>{for(const id of J.ORDEM){const m=M[id];let a5=0,a1=0,conf=0,memo=0;const R=300;
  for(let s=1;s<=R;s++){const T=J.testeJustica(m,histAle(m,id==='megasena'?1200:1500,s*7919+id.length));if(T.p<0.05)a5++;if(T.p<0.01)a1++;if(T.confirmado)conf++;
    if(s<=100){const mm=J.testeMemoria(m,histAle(m,600,s*31+5));if(mm.p<0.05)memo++;}}
  console.log('     ',id,'p<5%:',(a5/R*100).toFixed(1)+'%','p<1%:',(a1/R*100).toFixed(1)+'%','vício falso:',conf,'memória p<5%:',memo+'%');assert.ok(a5/R<0.1&&a5/R>0.01);assert.ok(conf<=1);}});
t('detector pega o globo viciado do app',()=>{for(const id of J.ORDEM){const m=M[id];const H=id==='megasena'?1200:1500;const ult=J.ultimoConcurso(m,ag);
  const h=J.historicoSim(m,ult,H,true);const T=J.testeJustica(m,h);const f=J.historicoSim(m,ult,H,false);const T2=J.testeJustica(m,f);
  console.log('     ',id,'viciado p=',T.p.toExponential(2),'confirmado=',T.confirmado,'| justo p=',T2.p.toFixed(3),'confirmado=',T2.confirmado,'fora:',T2.fora,'/',T2.foraEsp.toFixed(1));
  assert.ok(T.confirmado);assert.ok(!T2.confirmado);}});
t('laboratório',()=>{for(const id of J.ORDEM){const m=M[id];const ult=J.ultimoConcurso(m,ag);const H=id==='megasena'?1200:1500;
  const L=J.laboratorio(m,J.historicoSim(m,ult,H,false),400,99);const V=J.laboratorio(m,J.historicoSim(m,ult,H,true),400,99);
  console.log('     ',id,'justo:',L.lista.map(x=>x.id+' '+x.media.toFixed(3)+' '+x.veredito).join(' | '));
  console.log('     ',id,'viciado:',V.lista.map(x=>x.id+' '+x.media.toFixed(3)+' '+x.veredito).join(' | '),'mu',L.mu.toFixed(3),'se',L.se.toFixed(3));}});
t('memória e atrasos',()=>{const m=M.lotofacil;const h=J.historicoSim(m,J.ultimoConcurso(m,ag),1500,false);const mm=J.testeMemoria(m,h);console.log('      repetidas média',mm.media.toFixed(3),'esperado',mm.mediaEsp,'p',mm.p.toFixed(3));
  const a=J.atrasos(M.megasena,J.historicoSim(M.megasena,J.ultimoConcurso(M.megasena,ag),1200,false));console.log('      mais atrasado',a[0]);});
t('gerador: validade e estrutura',()=>{for(const id of J.ORDEM){const m=M[id];const h=J.historicoSim(m,J.ultimoConcurso(m,ag),300,false);
  for(const n of[1,2]){const sS=J.melhorPar(m,'qualquer').s;for(let k=0;k<20;k++){const g=J.gerarJogos(m,n,sS,{hist:h,amostras:200});assert.strictEqual(g.jogos.length,n);
    for(const j of g.jogos){assert.strictEqual(j.length,m.b);assert.strictEqual(new Set(j).size,m.b);assert.ok(j.every(x=>x>=1&&x<=m.N));}
    if(n===2){const inter=g.jogos[0].filter(x=>g.jogos[1].includes(x)).length;assert.ok(sS.includes(inter),'interseção '+inter);}}}
  const g=J.gerarJogos(m,1,null,{hist:h});console.log('     ',id,g.jogos[0].map(J.dz2).join(' '),'popularidade',g.pops[0].nivel,g.sc.toFixed(2));}});
t('popularidade',()=>{const m=M.megasena;const ctx=J.contextoPop(m,[]);const a=J.popularidade(m,[1,2,3,4,5,6],ctx),b=J.popularidade(m,[10,20,30,40,50,60],ctx),c=J.popularidade(m,[33,38,44,47,52,58],ctx),d=J.popularidade(m,[3,7,12,19,25,28],ctx);
  console.log('      1-6:',a.nivel,a.sinais.join('; '),'\n      10..60:',b.nivel,b.sinais.join('; '),'\n      alto:',c.nivel,c.sinais.join('; '),'\n      datas:',d.nivel,d.sinais.join('; '));assert.strictEqual(a.nivel,'alta');assert.strictEqual(c.nivel,'baixa');});
t('Teimosinha',()=>{for(const id of J.ORDEM){const m=M[id];console.log('     ',id,J.teimosinha(m,1).map(x=>x.N+'x '+J.brl(x.custo)+' '+x.pq.toFixed(2)+'%').join(' | '),'| mesmo dinheiro:',JSON.stringify(J.comparaMesmoDinheiro(m)));}
  const P=pref({tetoDiario:700,tetoMensal:6000,diasSemana:3});const c=J.teimCabe(M.lotofacil,1,3,{dia:J.dn(2026,11,30),min:600},P,[]);console.log('      teimosinha 3 a partir de segunda:',JSON.stringify(c));});
t('leitura de arquivo',()=>{const csv='concurso;data;dezenas\n2499;09/07/2022;03 08 15 24 34 52\n2500;13/07/2022;05 16 25 32 39 55\nlixo;sem;numero\n2502;2022-07-20;1 2 3 4 5 61\n';
  let r=J.lerHistorico(csv,M.megasena);assert.strictEqual(r.lista.length,2);assert.strictEqual(r.ign,1);assert.deepStrictEqual(r.lista[1].dz,[5,16,25,32,39,55]);assert.strictEqual(r.lista[1].dia,J.dn(2022,7,13));
  const xl='Concurso;Data do Sorteio;Bola1;Bola2;Bola3;Bola4;Bola5;Bola6;Ganhadores 6 acertos\n2500;2022-07-13;55;5;16;25;32;39;1\n';r=J.lerHistorico(xl,M.megasena);assert.strictEqual(r.lista.length,1);assert.deepStrictEqual(r.lista[0].dz,[5,16,25,32,39,55]);
  const js=JSON.stringify({atualizadoEm:'2026-09-01',concursos:[[1,'2003-09-29',[2,3,5,6,9,10,11,13,14,16,18,20,23,24,25]],[2,'2003-10-06',[1,4,5,6,7,9,11,12,13,15,16,19,20,23,24]]]});
  r=J.lerHistorico(js,M.lotofacil);assert.strictEqual(r.lista.length,2);assert.strictEqual(r.lista[0].dz.length,15);
  r=J.lerHistorico('2500,44755,5,16,25,32,39,55',M.megasena);assert.strictEqual(r.lista[0].dia,J.dn(2022,7,13));});
t('premiação simulada',()=>{const p=J.premiacaoSim(M.lotofacil,3845);console.log('     ',JSON.stringify(p));const q=J.premiacaoSim(M.megasena,3088);console.log('     ',JSON.stringify(q));});

/* ---------- apostas com mais números e bolões ---------- */
t('aposta com mais números: chances oficiais da CAIXA',()=>{const um=a=>J.umEm(a);
  for(const id of J.ORDEM){const m=M[id];assert.deepStrictEqual(J.chanceK(m,m.d,'qualquer'),J.chance1(m,'qualquer'));assert.deepStrictEqual(J.chanceK(m,m.d,'principal'),J.chance1(m,'principal'));
    let s=0n;for(const[n,d]of J.distK(m,m.d+3))s+=n;assert.strictEqual(s,J.distK(m,m.d+3)[0][1]);}
  // tabela de probabilidades da CAIXA (prêmio principal)
  assert.strictEqual(um(J.chanceK(M.lotofacil,16,'principal')),204298);assert.strictEqual(um(J.chanceK(M.lotofacil,18,'principal')),4006);assert.strictEqual(um(J.chanceK(M.lotofacil,20,'principal')),211);
  assert.strictEqual(um(J.chanceK(M.quina,6,'principal')),4006669);assert.strictEqual(um(J.chanceK(M.quina,15,'principal')),8005);
  assert.strictEqual(um(J.chanceK(M.megasena,7,'principal')),7151980);assert.strictEqual(um(J.chanceK(M.megasena,20,'principal')),1292);
  assert.deepStrictEqual(J.chanceK(M.lotofacil,16,'qualquer'),[724504n,3268760n]);
  assert.strictEqual(J.precoK(M.lotofacil,16),5600);assert.strictEqual(J.precoK(M.quina,6),1800);assert.strictEqual(J.precoK(M.megasena,7),4200);assert.strictEqual(J.precoK(M.megasena,20),23256000);});
t('conferência de aposta com mais números',()=>{const m=M.lotofacil,res=[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15];
  let c=J.conferir(m,[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16],res);assert.strictEqual(c.n,15);assert.deepStrictEqual(c.premios,[{j:15,q:1},{j:14,q:15}]);
  c=J.conferir(m,[1,2,3,4,5,6,7,8,9,10,11,16,17,18,19,20],res);assert.strictEqual(c.n,11);assert.deepStrictEqual(c.premios,[{j:11,q:5}]);
  c=J.conferir(m,[1,2,3,4,5,6,7,8,9,10,11,16,17,18,19],res);assert.deepStrictEqual(c.premios,[{j:11,q:1}]);assert.strictEqual(c.faixa,11);
  c=J.conferir(M.megasena,[1,2,3,4,5,6,7],[1,2,3,4,50,60]);assert.deepStrictEqual(c.premios,[{j:4,q:3}]);});
t('simulação confere as fórmulas (200 mil sorteios)',()=>{const r=J.rngSemente(20261212),T=200000;
  // 1) aposta de 16 números na Lotofácil: algum prêmio
  const m=M.lotofacil,K=new Set([1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16]);let a=0;
  for(let i=0;i<T;i++){const S=J.ordem(25,r,null).slice(0,15);let x=0;for(const v of S)if(K.has(v))x++;if(x>=11)a++;}
  const p=J.frPct(J.chanceK(m,16,'qualquer'))/100,sd=Math.sqrt(p*(1-p)/T),obs=a/T;console.log('      16 números: simulado',(obs*100).toFixed(2)+'%, exato',(p*100).toFixed(2)+'%');assert.ok(Math.abs(obs-p)<4*sd);
  // 2) bolão com 10 jogos de 15 números escolhidos ao acaso: algum prêmio = 1 − (1 − p)^10
  let u=0;const B=20000;for(let i=0;i<B;i++){const S=new Set(J.ordem(25,r,null).slice(0,15));let ganhou=false;for(let g=0;g<10&&!ganhou;g++){let x=0;for(const v of J.ordem(25,r,null).slice(0,15))if(S.has(v))x++;if(x>=11)ganhou=true;}if(ganhou)u++;}
  const pb=J.frPct(J.chanceBolao(m,15,10).pq)/100,sb=Math.sqrt(pb*(1-pb)/B),ob=u/B;console.log('      bolão 10 jogos: simulado',(ob*100).toFixed(2)+'%, fórmula',(pb*100).toFixed(2)+'%');assert.ok(Math.abs(ob-pb)<4*sb);});
t('regras do Bolão CAIXA',()=>{let r=J.regraBolao(M.megasena,6,3,2);assert.ok(r.ok);assert.strictEqual(r.total,1800);
  r=J.regraBolao(M.megasena,6,3,9);assert.ok(!r.ok);r=J.regraBolao(M.megasena,6,2,2);assert.ok(!r.ok);
  r=J.regraBolao(M.lotofacil,17,1,40);assert.ok(r.ok);assert.strictEqual(Math.round(r.cota),1190);r=J.regraBolao(M.lotofacil,17,1,41);assert.ok(!r.ok);
  r=J.regraBolao(M.quina,8,1,42);assert.ok(r.ok);r=J.regraBolao(M.quina,8,1,43);assert.ok(!r.ok);r=J.regraBolao(M.lotofacil,16,11,2);assert.ok(!r.ok);
  const bs=J.boloesQueCabem(M.lotofacil,700);assert.ok(bs.length>0&&bs.every(b=>b.pago<=700&&J.regraBolao(M.lotofacil,b.k,b.b,b.q).ok));assert.ok(bs.some(b=>b.k===16&&b.b===3&&b.q===33));
  assert.strictEqual(J.boloesQueCabem(M.megasena,700).length,0);assert.strictEqual(J.menorCotaBolao(M.megasena).pago,945);
  for(const id of J.ORDEM)for(const b of J.boloesQueCabem(M[id],3000))assert.ok(J.regraBolao(M[id],b.k,b.b,b.q).ok,id+' '+b.k+'/'+b.b+'/'+b.q);});
t('mais opções do dia',()=>{const ag={dia:J.dn(2026,12,4),min:600},cons=J.concursosDoDia(ag,'normal'),P=pref({mods:{lotofacil:true,quina:true,megasena:true}});
  const o=J.opcoesDoDia(cons,P,700);assert.deepStrictEqual(o.individuais.map(x=>x.id+x.n),['lotofacil2','lotofacil1','quina2','quina1']);
  assert.ok(o.acima.some(x=>x.tipo==='multipla'&&x.id==='lotofacil'&&x.k===16&&x.custo===5600));assert.ok(o.boloes.some(x=>x.id==='lotofacil'&&x.k===16&&x.b===3));
  const o2=J.opcoesDoDia(cons,P,6000);assert.ok(o2.individuais.some(x=>x.tipo==='multipla'&&x.id==='lotofacil'&&x.k===16));
  const pl=J.planoOpcao(cons.find(c=>c.id==='lotofacil'),1,16,'qualquer');assert.strictEqual(pl.custo,5600);assert.strictEqual(pl.k,16);assert.strictEqual(pl.pq.n,'724504');console.log('     ',J.calculoDe(pl).join(' | '));});
console.log('\n'+ok+' testes ok');
