/* ===== Jogo ou Passo? · motor (funções puras, testáveis em Node) ===== */
const J=(()=>{
'use strict';
const MODS={
  lotofacil:{id:'lotofacil',nome:'Lotofácil',N:25,b:15,d:15,faixas:[11,12,13,14,15],principal:15,preco:350,dias:[0,1,2,3,4,5],teim:[3,6,12,18,24],cols:5,
    fixos:{11:700,12:1400,13:3500},faixaNome:{15:'15 acertos',14:'14 acertos',13:'13 acertos',12:'12 acertos',11:'11 acertos'},
    pagina:'https://loterias.caixa.gov.br/Paginas/Lotofacil.aspx',ref:['2026-12-04',3846],est:180000000,apostas:3200000,quentesK:15},
  quina:{id:'quina',nome:'Quina',N:80,b:5,d:5,faixas:[2,3,4,5],principal:5,preco:300,dias:[0,1,2,3,4,5],teim:[3,6,12,18,24],cols:10,fixos:{},
    faixaNome:{5:'Quina (5)',4:'Quadra (4)',3:'Terno (3)',2:'Duque (2)'},pagina:'https://loterias.caixa.gov.br/Paginas/quina.aspx',ref:['2026-12-04',7178],est:650000000,apostas:2400000,quentesK:10},
  megasena:{id:'megasena',nome:'Mega-Sena',N:60,b:6,d:6,faixas:[4,5,6],principal:6,preco:600,dias:[0,2,4],teim:[2,4,8,12],cols:10,fixos:{},
    faixaNome:{6:'Sena (6)',5:'Quina (5)',4:'Quadra (4)'},pagina:'https://loterias.caixa.gov.br/Paginas/Mega-Sena.aspx',ref:['2026-12-06',3095],est:4500000000,apostas:3800000,quentesK:10}
};
const ORDEM=['lotofacil','quina','megasena'];
const FIM=20*60, SORTEIO=21*60, RESULTADO=21*60+20;
const REF0={};for(const id in MODS)REF0[id]=MODS[id].ref.slice();
const RATEIO={lotofacil:{14:[120000,260000]},quina:{2:[300,600],3:[8000,16000],4:[600000,1200000]},megasena:{4:[80000,160000],5:[3500000,8000000]}};
const VICIO={lotofacil:[3,11,19,22],quina:[8,17,29,44,61,73],megasena:[7,13,23,36,42,51]};
const FATOR={lotofacil:1.3,quina:1.45,megasena:1.45};

/* ---------- combinatória exata (BigInt) ---------- */
const memo=new Map();
function C(n,k){if(k<0||n<0||k>n)return 0n;k=Math.min(k,n-k);const key=n*1000+k;if(memo.has(key))return memo.get(key);let r=1n;for(let i=1;i<=k;i++)r=r*BigInt(n-k+i)/BigInt(i);memo.set(key,r);return r;}
const frCmp=(a,b)=>{const x=a[0]*b[1],y=b[0]*a[1];return x<y?-1:x>y?1:0;};
const frPct=a=>a[0]===0n?0:Number(a[0]*10000000000n/a[1])/1e8;
const umEm=a=>a[0]===0n?null:Number((a[1]+a[0]/2n)/a[0]);
const frComp=a=>[a[1]-a[0],a[1]];
const frJ=a=>({n:a[0].toString(),d:a[1].toString(),pct:frPct(a),umEm:umEm(a)});
function chance1(m,alvo){const set=alvo==='principal'?[m.principal]:m.faixas;let n=0n;for(const j of set)n+=C(m.b,j)*C(m.N-m.b,m.d-j);return[n,C(m.N,m.d)];}
function distAcertos(m){const den=C(m.N,m.d),o=[];for(let j=0;j<=m.b;j++)o.push([C(m.b,j)*C(m.N-m.b,m.d-j),den]);return o;}
function cobertura2(m,s,set){const{N,b,d}=m;let t=0n;
  for(let c=0;c<=Math.min(s,d);c++)for(let a=0;a<=Math.min(b-s,d-c);a++)for(let e=0;e<=Math.min(b-s,d-c-a);e++){
    const f=d-c-a-e;if(f<0||f>N-2*b+s)continue;if(set.has(c+a)||set.has(c+e))t+=C(s,c)*C(b-s,a)*C(b-s,e)*C(N-2*b+s,f);}
  return t;}
const memoPar={};
function melhorPar(m,alvo){const k=m.id+'|'+alvo;if(memoPar[k])return memoPar[k];
  const q=new Set(m.faixas),p=new Set([m.principal]),den=C(m.N,m.d);let best=null;
  for(let s=Math.max(0,2*m.b-m.N);s<m.b;s++){const cq=cobertura2(m,s,q),cp=cobertura2(m,s,p);const key=alvo==='principal'?[cp,cq]:[cq,cp];
    if(!best||key[0]>best.key[0]||(key[0]===best.key[0]&&key[1]>best.key[1]))best={s:[s],key,cq,cp};
    else if(key[0]===best.key[0]&&key[1]===best.key[1])best.s.push(s);}
  return memoPar[k]={s:best.s,qualquer:[best.cq,den],principal:[best.cp,den]};}
function chancePlano(m,n,alvo){if(n===1)return{pq:chance1(m,'qualquer'),pp:chance1(m,'principal'),s:null};const mp=melhorPar(m,alvo);return{pq:mp.qualquer,pp:mp.principal,s:mp.s};}

/* ---------- formatação ---------- */
const nf=(x,dec)=>x.toLocaleString('pt-BR',{minimumFractionDigits:dec||0,maximumFractionDigits:dec||0});
const brl=c=>(c<0?'−':'')+'R$ '+nf(Math.abs(c)/100,2);
function brlCurto(c){const r=c/100;if(r>=1e9)return'R$ '+(r/1e9).toLocaleString('pt-BR',{maximumFractionDigits:1})+' bi';if(r>=1e6)return'R$ '+(r/1e6).toLocaleString('pt-BR',{maximumFractionDigits:1})+' mi';if(r>=1e4)return'R$ '+nf(Math.round(r/1e3))+' mil';return brl(c);}
function pctTxt(p){if(p>=1)return nf(p,2)+'%';if(p>=0.01)return nf(p,3)+'%';return nf(p,4)+'%';}
function chanceTxt(f){const p=typeof f.pct==='number'?f.pct:frPct(f);const u=typeof f.pct==='number'?f.umEm:umEm(f);if(p>=1)return nf(p,2)+'%';return u?'1 em '+nf(u):'0%';}
const dz2=x=>String(x).padStart(2,'0');

/* ---------- números aleatórios ---------- */
function mulberry(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}
function hash(s){let h=2166136261>>>0;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function rngSemente(seed){const r=mulberry(seed);const f=()=>r();f.int=n=>Math.floor(r()*n);return f;}
function rngCripto(){const buf=new Uint32Array(64);let i=64;const n32=()=>{if(i>=64){crypto.getRandomValues(buf);i=0;}return buf[i++];};
  const f=()=>(n32()+0.5)/4294967296;f.int=n=>{const lim=Math.floor(4294967296/n)*n;let x;do{x=n32();}while(x>=lim);return x%n;};return f;}
function embaralhar(a,rng){for(let i=a.length-1;i>0;i--){const j=rng.int(i+1);const t=a[i];a[i]=a[j];a[j]=t;}return a;}
function ordem(N,rng,pesos){const v=[];for(let i=1;i<=N;i++)v.push(i);if(!pesos)return embaralhar(v,rng);
  return v.map(x=>[x,Math.pow(Math.max(rng(),1e-12),1/pesos[x])]).sort((a,b)=>b[1]-a[1]).map(p=>p[0]);}
const asc=(a,b)=>a-b;

/* ---------- datas (dias inteiros, sem fuso) ---------- */
const DIA=864e5;
const dn=(y,m,d)=>Math.round(Date.UTC(y,m-1,d)/DIA);
function ymd(n){const t=new Date(n*DIA);return[t.getUTCFullYear(),t.getUTCMonth()+1,t.getUTCDate()];}
const dow=n=>((n%7)+11)%7;
const segunda=n=>n-((dow(n)+6)%7);
const isoDia=n=>{const[y,m,d]=ymd(n);return y+'-'+dz2(m)+'-'+dz2(d);};
const deIso=s=>{const[y,m,d]=s.split('-').map(Number);return dn(y,m,d);};
const SEM=['domingo','segunda','terça','quarta','quinta','sexta','sábado'];
const SEMC=['dom','seg','ter','qua','qui','sex','sáb'];
const MES=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
function dataLonga(n){const[y,m,d]=ymd(n);return SEM[dow(n)]+', '+d+' de '+MES[m-1];}
function dataCurta(n){const[y,m,d]=ymd(n);return dz2(d)+'/'+dz2(m)+'/'+y;}
const hhmm=min=>dz2(Math.floor(min/60))+'h'+(min%60?dz2(min%60):'');
function agoraBR(ms){const f=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const p={};for(const x of f.formatToParts(new Date(ms)))p[x.type]=x.value;const h=(+p.hour)%24;return{dia:dn(+p.year,+p.month,+p.day),min:h*60+(+p.minute),ms};}

/* ---------- calendário ---------- */
// Regra (desde jul/2026): seg a sex, sorteio às 21h e apostas até 20h; domingo, sorteio às 11h e apostas até 22h de sábado.
// Datas especiais (feriados, Mega da Virada) chegam do robô; a janela entre o último resultado e o próximo concurso vem dos dados reais.
const hm=t=>{const x=/^(\d{1,2}):(\d{2})$/.exec(String(t||''));return x?(+x[1])*60+(+x[2]):null;};
let CAL={datas:new Map(),pausas:{},extras:{},nomes:{},nota:''};const REAL={};
function definirCalendario(c){const o={datas:new Map(),pausas:{},extras:{},nomes:{},nota:''};
  try{if(c&&c.nota)o.nota=String(c.nota);
    if(c&&c.datas)for(const k of Object.keys(c.datas)){const v=c.datas[k];if(!/^\d{4}-\d{2}-\d{2}$/.test(k)||!v)continue;const d=deIso(k);
      const e={sem:v.sem===true?true:Array.isArray(v.sem)?v.sem.map(String):null,sorteio:hm(v.sorteio),fDia:null,fMin:null,nome:String(v.nome||'')};
      if(typeof v.fecha==='string'){const x=/^(\d{4}-\d{2}-\d{2})T(\d{1,2}:\d{2})$/.exec(v.fecha);if(x){e.fDia=deIso(x[1]);e.fMin=hm(x[2]);}else if(hm(v.fecha)!=null){e.fDia=d;e.fMin=hm(v.fecha);}}
      o.datas.set(d,e);}
    if(c&&c.pausas)for(const id of Object.keys(c.pausas))o.pausas[id]=(c.pausas[id]||[]).filter(p=>Array.isArray(p)&&p.length===2).map(p=>[deIso(p[0]),deIso(p[1])]);
    if(c&&c.extras)for(const id of Object.keys(c.extras))o.extras[id]=new Set((c.extras[id]||[]).map(deIso));
    if(c&&c.concursos)for(const id of Object.keys(c.concursos))o.nomes[id]=Object.assign({},c.concursos[id]);}catch(e){}
  CAL=o;}
// dados reais de uma loteria: último resultado e próximo concurso (null volta ao calendário da demonstração)
function definirReal(id,r){const m=MODS[id];if(!m)return;
  if(r&&Number.isFinite(r.proximoDia)&&r.proximoNum>0){REAL[id]={de:Number.isFinite(r.ultimoDia)?r.ultimoDia:null,ate:r.proximoDia};m.ref=[isoDia(r.proximoDia),r.proximoNum];}
  else{delete REAL[id];m.ref=REF0[id].slice();}}
function ehSorteio(m,n){const rc=REAL[m.id];if(rc){if(n===rc.ate||n===rc.de)return true;if(rc.de!=null&&n>rc.de&&n<rc.ate)return false;}
  const e=CAL.datas.get(n),semAqui=e&&(e.sem===true||(Array.isArray(e.sem)&&e.sem.includes(m.id)));
  if(CAL.extras[m.id]&&CAL.extras[m.id].has(n))return!semAqui;
  if(!m.dias.includes(dow(n))||semAqui)return false;
  const ps=CAL.pausas[m.id];if(ps)for(const p of ps)if(n>=p[0]&&n<=p[1])return false;
  return true;}
// horário do sorteio e prazo das apostas (dia e minuto)
function horario(m,n){const e=CAL.datas.get(n),dom=dow(n)===0,h={sorteio:dom?11*60:SORTEIO,fDia:dom?n-1:n,fMin:dom?22*60:FIM};
  if(e){if(e.sorteio!=null)h.sorteio=e.sorteio;if(e.fDia!=null){h.fDia=e.fDia;h.fMin=e.fMin;}}return h;}
const nomeConcurso=(m,num)=>(CAL.nomes[m.id]&&CAL.nomes[m.id][num])||'';
const notaDia=n=>{const e=CAL.datas.get(n);return e?e.nome:'';};
function concursoNoDia(m,n){if(!ehSorteio(m,n))return null;const r=deIso(m.ref[0]);let c=m.ref[1];
  if(n>=r){for(let x=r+1;x<=n;x++)if(ehSorteio(m,x))c++;}else{let k=0;for(let x=n;x<r;x++)if(ehSorteio(m,x))k++;c-=k;}return c;}
function diaDoConcurso(m,num){let x=deIso(m.ref[0]),c=m.ref[1];if(num>=c){while(c<num){x++;if(ehSorteio(m,x))c++;}return x;}while(c>num){x--;if(ehSorteio(m,x))c--;}return x;}
function sorteiosDesde(m,n,q){const o=[];for(let x=n;o.length<q&&x<n+900;x++)if(ehSorteio(m,x))o.push(x);return o;}
function infoConcurso(m,d){const h=horario(m,d),num=concursoNoDia(m,d);return{id:m.id,num,dia:d,ap:h.fDia,fim:h.fMin,sorteio:h.sorteio,nome:nomeConcurso(m,num)};}
// concursos a partir de um dia de sorteio
const concursosAPartir=(m,d,q)=>sorteiosDesde(m,d,q).map(x=>infoConcurso(m,x));
// o concurso cujo prazo de aposta termina no dia n (o "dia de aposta"); sábado aposta para o domingo
function sorteioDoDiaAposta(m,n){for(const d of[n,n+1,n+2])if(ehSorteio(m,d)&&horario(m,d).fDia===n)return d;return null;}
// próximos q concursos que ainda aceitam aposta
function proximosConcursos(m,ag,q){const o=[];for(let d=ag.dia;o.length<q&&d<ag.dia+900;d++){if(!ehSorteio(m,d))continue;const h=horario(m,d);if(h.fDia>ag.dia||(h.fDia===ag.dia&&ag.min<h.fMin))o.push(infoConcurso(m,d));}return o;}
const resultadoSai=(m,d)=>horario(m,d).sorteio+20;
function ultimoConcurso(m,ag){let x=ag.dia;for(let i=0;i<900;i++,x--){if(!ehSorteio(m,x))continue;if(x<ag.dia||ag.min>=resultadoSai(m,x))return concursoNoDia(m,x);}return null;}
function resultadoDisponivel(m,num,ag){const d=diaDoConcurso(m,num);return d<ag.dia||(d===ag.dia&&ag.min>=resultadoSai(m,d));}

/* ---------- dados simulados (demonstração) ---------- */
function pesosVicio(m){const p=new Array(m.N+1).fill(1);for(const x of VICIO[m.id])p[x]=FATOR[m.id];return p;}
function sorteioSim(m,num,viciado){const r=rngSemente(hash(m.id+'|'+num+(viciado?'|v':'')));return ordem(m.N,r,viciado?pesosVicio(m):null).slice(0,m.d).sort(asc);}
function estimativaSim(m,num){const r=rngSemente(hash('e|'+m.id+'|'+num));return Math.round(m.est*(0.7+0.9*r())/10000000)*10000000;}
function poisson(l,r){if(l>50){const u=Math.max(r(),1e-12),v=r();const z=Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);return Math.max(0,Math.round(l+Math.sqrt(l)*z));}
  const L=Math.exp(-l);let k=0,p=1;do{k++;p*=r();}while(p>L);return k-1;}
function premiacaoSim(m,num){const r=rngSemente(hash('p|'+m.id+'|'+num));const ap=Math.round(m.apostas*(0.8+0.4*r()));const den=Number(C(m.N,m.d));const linhas=[];
  for(const j of m.faixas.slice().reverse()){const p=Number(C(m.b,j)*C(m.N-m.b,m.d-j))/den;const g=poisson(ap*p,r);let v=null;
    if(m.fixos[j])v=m.fixos[j];else if(j===m.principal)v=g>0?Math.round(estimativaSim(m,num)/g):null;else{const[a,b]=RATEIO[m.id][j];v=Math.round((a+(b-a)*r())/100)*100;}
    linhas.push({j,nome:m.faixaNome[j],g,v});}
  return{apostas:ap,linhas,acumulou:linhas[0].g===0};}
function historicoSim(m,ultimo,H,viciado){const out=[];let x=diaDoConcurso(m,ultimo);let num=ultimo;
  while(out.length<H){if(ehSorteio(m,x)){out.push({num,dia:x,dz:sorteioSim(m,num,viciado)});num--;}x--;}
  return out.reverse();}

/* ---------- estatística ---------- */
function lgamma(x){const c=[0.99999999999980993,676.5203681218851,-1259.1392167224028,771.32342877765313,-176.61502916214059,12.507343278686905,-0.13857109526572012,9.9843695780195716e-6,1.5056327351493116e-7];
  if(x<0.5)return Math.log(Math.PI/Math.sin(Math.PI*x))-lgamma(1-x);x-=1;let a=c[0];const t=x+7.5;for(let i=1;i<9;i++)a+=c[i]/(x+i);return 0.5*Math.log(2*Math.PI)+(x+0.5)*Math.log(t)-t+Math.log(a);}
function gammaQ(a,x){if(x<=0)return 1;const lg=-x+a*Math.log(x)-lgamma(a);
  if(x<a+1){let ap=a,s=1/a,d=s;for(let n=0;n<1000;n++){ap++;d*=x/ap;s+=d;if(Math.abs(d)<Math.abs(s)*1e-15)break;}return Math.max(0,1-s*Math.exp(lg));}
  let b=x+1-a,c=1e300,d=1/b,h=d;for(let i=1;i<1000;i++){const an=-i*(i-a);b+=2;d=an*d+b;if(Math.abs(d)<1e-300)d=1e-300;c=b+an/c;if(Math.abs(c)<1e-300)c=1e-300;d=1/d;const del=d*c;h*=del;if(Math.abs(del-1)<1e-15)break;}
  return Math.min(1,Math.exp(lg)*h);}
const pQui2=(x,df)=>gammaQ(df/2,x/2);
function corr(a,b){const n=a.length;let ma=0,mb=0;for(let i=0;i<n;i++){ma+=a[i];mb+=b[i];}ma/=n;mb/=n;let sab=0,sa=0,sb=0;for(let i=0;i<n;i++){const x=a[i]-ma,y=b[i]-mb;sab+=x*y;sa+=x*x;sb+=y*y;}return sa&&sb?sab/Math.sqrt(sa*sb):0;}
function contagens(m,h){const c=new Array(m.N+1).fill(0);for(const r of h)for(const x of r.dz)c[x]++;return c;}
function qui(m,h){const T=h.length,E=T*m.d/m.N,c=contagens(m,h);let S=0;for(let i=1;i<=m.N;i++)S+=(c[i]-E)**2/E;const X=S*(m.N-1)/(m.N-m.d);return{T,E,c,X,p:pQui2(X,m.N-1)};}
function testeJustica(m,h){const t=qui(m,h),k=Math.floor(h.length/2),a=qui(m,h.slice(0,k)),b=qui(m,h.slice(k));
  const p=m.d/m.N,sd=Math.sqrt(t.T*p*(1-p)),z=[0];let fora=0;for(let i=1;i<=m.N;i++){z[i]=(t.c[i]-t.E)/sd;if(Math.abs(z[i])>1.96)fora++;}
  const da=[],db=[];for(let i=1;i<=m.N;i++){da.push(a.c[i]-a.E);db.push(b.c[i]-b.E);}
  const r=corr(da,db),tt=r*Math.sqrt((m.N-2)/Math.max(1e-9,1-r*r));
  const confirmado=t.p<0.001&&a.p<0.05&&b.p<0.05&&tt>2.4;
  let pesos=null;if(confirmado){pesos=new Array(m.N+1).fill(1);for(let i=1;i<=m.N;i++)pesos[i]=Math.max(0.2,(t.c[i]+1)/(t.E+1));}
  return{T:t.T,E:t.E,sd,c:t.c,z,fora,foraEsp:0.05*m.N,X:t.X,df:m.N-1,p:t.p,pA:a.p,pB:b.p,r,confirmado,suspeito:!confirmado&&t.p<0.01,pesos};}
function testeMemoria(m,h){const k=m.d,obs=new Array(k+1).fill(0);let n=0,soma=0;
  for(let i=1;i<h.length;i++){const pv=new Set(h[i-1].dz);let r=0;for(const x of h[i].dz)if(pv.has(x))r++;obs[r]++;n++;soma+=r;}
  const den=Number(C(m.N,k)),esp=[];for(let r=0;r<=k;r++)esp[r]=n*Number(C(k,r)*C(m.N-k,k-r))/den;
  const bins=[];let o=0,e=0;for(let r=0;r<=k;r++){o+=obs[r];e+=esp[r];if(e>=5){bins.push([o,e]);o=0;e=0;}}
  if(e>0||o>0){if(bins.length)bins[bins.length-1]=[bins[bins.length-1][0]+o,bins[bins.length-1][1]+e];else bins.push([o,e]);}
  let X=0;for(const[a,b]of bins)X+=(a-b)**2/b;const df=Math.max(1,bins.length-1);
  return{n,media:soma/n,mediaEsp:k*k/m.N,obs,esp,X,df,p:pQui2(X,df)};}
function atrasos(m,h){const u=new Array(m.N+1).fill(-1);h.forEach((r,i)=>{for(const x of r.dz)u[x]=i;});const T=h.length,q=1-m.d/m.N,o=[];
  for(let x=1;x<=m.N;x++){const a=u[x]<0?T:T-1-u[x];o.push({x,a,p:Math.pow(q,a),esp:m.N*Math.pow(q,a)});}
  return o.sort((a,b)=>b.a-a.a||a.x-b.x);}
const ESTRAT={aleatorio:'Surpresinha (ao acaso)',quentes:'Os que mais saíram',frios:'Os que menos saíram',atrasados:'Os mais atrasados',repetir:'Repetir o último resultado',formula:'Fórmula popular (9 repetidas, 7 ou 8 ímpares)'};
function laboratorio(m,h,W,seed){const T=h.length,L=Math.min(100,Math.floor(T/3));W=Math.min(W,T-L);if(W<30)return null;const rng=rngSemente(seed||12345);
  const ids=['aleatorio','quentes','frios','atrasados','repetir'];if(m.id==='lotofacil')ids.push('formula');
  const R={};for(const id of ids)R[id]={id,nome:ESTRAT[id],soma:0,premios:0};
  const cnt=new Array(m.N+1).fill(0),ult=new Array(m.N+1).fill(-1);const t0=T-W;
  for(let i=t0-L;i<t0;i++)for(const x of h[i].dz)cnt[x]++;for(let i=0;i<t0;i++)for(const x of h[i].dz)ult[x]=i;
  const nums=[];for(let i=1;i<=m.N;i++)nums.push(i);const fx=new Set(m.faixas);
  for(let t=t0;t<T;t++){const alvo=new Set(h[t].dz);const tie={};for(const x of nums)tie[x]=rng();
    const pick={};
    pick.aleatorio=embaralhar(nums.slice(),rng).slice(0,m.b);
    pick.quentes=nums.slice().sort((a,b)=>cnt[b]-cnt[a]||tie[a]-tie[b]).slice(0,m.b);
    pick.frios=nums.slice().sort((a,b)=>cnt[a]-cnt[b]||tie[a]-tie[b]).slice(0,m.b);
    pick.atrasados=nums.slice().sort((a,b)=>ult[a]-ult[b]||tie[a]-tie[b]).slice(0,m.b);
    pick.repetir=h[t-1].dz.slice(0,m.b);
    if(R.formula){const ul=h[t-1].dz,out=nums.filter(x=>!ul.includes(x));let tk=null;
      for(let k=0;k<80&&!tk;k++){const c=embaralhar(ul.slice(),rng).slice(0,9).concat(embaralhar(out.slice(),rng).slice(0,6));const im=c.filter(x=>x%2).length;if(im===7||im===8)tk=c;}
      pick.formula=tk||embaralhar(ul.slice(),rng).slice(0,9).concat(embaralhar(out.slice(),rng).slice(0,6));}
    for(const id of ids){let a=0;for(const x of pick[id])if(alvo.has(x))a++;R[id].soma+=a;if(fx.has(a))R[id].premios++;}
    for(const x of h[t].dz){cnt[x]++;ult[x]=t;}for(const x of h[t-L].dz)cnt[x]--;}
  const mu=m.b*m.d/m.N,sig=Math.sqrt(m.b*m.d*(m.N-m.b)*(m.N-m.d)/(m.N*m.N*(m.N-1))),se=sig/Math.sqrt(W),pq=frPct(chance1(m,'qualquer'));
  const lista=ids.map(id=>{const o=R[id],media=o.soma/W,z=(media-mu)/se;return{...o,media,z,taxa:100*o.premios/W,veredito:Math.abs(z)<=2.576?'acaso':z>0?'acima':'abaixo'};});
  return{W,L,mu,se,pq,lista,de:h[t0].num,ate:h[T-1].num};}

/* ---------- popularidade (dividir menos o prêmio) ---------- */
function contextoPop(m,h){if(!h||!h.length)return{ultimo:new Set(),quentes:new Set()};const ult=new Set(h[h.length-1].dz);
  const c=contagens(m,h.slice(-100)),q=[];for(let i=1;i<=m.N;i++)q.push(i);q.sort((a,b)=>c[b]-c[a]||a-b);return{ultimo:ult,quentes:new Set(q.slice(0,m.quentesK))};}
function popularidade(m,tk,ctx){let sc=0;const f=[];const t=tk.slice().sort(asc),lf=m.id==='lotofacil';
  if(!lf){const a31=t.filter(x=>x<=31).length,e31=m.b*31/m.N;if(a31-e31>0.6){sc+=0.45*(a31-e31);f.push(a31===m.b?'todos os números até 31 (parecem datas)':'muitos números até 31 (parecem datas)');}
    const a12=t.filter(x=>x<=12).length,e12=m.b*12/m.N;if(a12-e12>1.2){sc+=0.3*(a12-e12);f.push('vários números até 12 (parecem meses)');}}
  let run=1,mr=1;for(let i=1;i<t.length;i++){if(t[i]===t[i-1]+1){run++;if(run>mr)mr=run;}else run=1;}
  const lr=lf?7:3;if(mr>=lr){sc+=0.7*(mr-lr+1);f.push(mr+' números seguidos');}
  if(!lf){const st=t[1]-t[0];if(t.every((x,i)=>i===0||x-t[i-1]===st)){sc+=2.5;f.push('todos com o mesmo intervalo');}
    const fin={};for(const x of t)fin[x%10]=(fin[x%10]||0)+1;const mf=Math.max(...Object.values(fin));if(mf>=3){sc+=0.45*(mf-2);f.push(mf+' números com o mesmo final');}
    const m5=t.filter(x=>x%5===0).length;if(m5>=3){sc+=0.4*(m5-2);f.push('vários múltiplos de 5');}}
  const cols=m.cols,lin={},col={},dg1={},dg2={};for(const x of t){const r=Math.floor((x-1)/cols),c=(x-1)%cols;lin[r]=(lin[r]||0)+1;col[c]=(col[c]||0)+1;dg1[r-c]=(dg1[r-c]||0)+1;dg2[r+c]=(dg2[r+c]||0)+1;}
  if(lf){const cl=Object.values(lin).filter(v=>v===5).length+Object.values(col).filter(v=>v===5).length;if(cl>=2){sc+=0.5*(cl-1);f.push(cl+' linhas ou colunas inteiras do volante');}}
  else{const ml=Math.max(...Object.values(lin)),mc=Math.max(...Object.values(col)),md=Math.max(...Object.values(dg1),...Object.values(dg2));
    if(ml>=4){sc+=0.7*(ml-3);f.push(ml+' números na mesma linha do volante');}if(mc>=3){sc+=0.6*(mc-2);f.push(mc+' números na mesma coluna do volante');}if(md>=3){sc+=0.6*(md-2);f.push('desenho em diagonal no volante');}}
  if(ctx){let ov=0;for(const x of t)if(ctx.ultimo.has(x))ov++;const li=lf?11:2;if(ov>=li){sc+=0.6*(ov-li+1);f.push(ov+' números do último resultado');}
    let oq=0;for(const x of t)if(ctx.quentes.has(x))oq++;const lq=lf?13:3;if(oq>=lq){sc+=0.4*(oq-lq+1);f.push('muitos dos "números quentes" dos rankings');}
    if(lf){const im=t.filter(x=>x%2).length;if((ov===8||ov===9||ov===10)&&(im===7||im===8)){sc+=0.15;f.push('segue a "fórmula" mais usada (repetidas e ímpares)');}}}
  return{score:sc,sinais:f,nivel:sc<0.5?'baixa':sc<1.5?'média':'alta'};}
function gerarJogos(m,n,sSet,o){o=o||{};const rng=o.rng||rngCripto();
  if(o.k&&o.k>m.d){const j=ordem(m.N,rng,o.pesos||null).slice(0,o.k).sort(asc);return{jogos:[j],pops:[{score:0,nivel:'baixo',sinais:[]}],sc:0,s:null,amostras:1};}
  const ctx=contextoPop(m,o.hist),A=o.amostras||400;let best=null;
  for(let t=0;t<A;t++){const ord=ordem(m.N,rng,o.pesos||null);let jogos,s=null;
    if(n===1)jogos=[ord.slice(0,m.b).sort(asc)];
    else{s=sSet[rng.int(sSet.length)];const k=ord.slice(0,s),a=ord.slice(s,m.b),b=ord.slice(m.b,2*m.b-s);jogos=[k.concat(a).sort(asc),k.concat(b).sort(asc)];}
    const pops=jogos.map(j=>popularidade(m,j,ctx)),sc=pops.reduce((x,p)=>x+p.score,0);
    if(!best||sc<best.sc)best={jogos,pops,sc,s};if(sc===0&&t>=40)break;}
  return{...best,amostras:A};}


/* ---------- apostas com mais números (aposta múltipla) ---------- */
// Lotofácil de 15 a 20 números, Quina de 5 a 15, Mega-Sena de 6 a 20. Uma aposta de k números vale C(k,d) apostas simples.
const KMAX={lotofacil:20,quina:15,megasena:20};
const precoK=(m,k)=>Number(C(k,m.d))*m.preco;
// acertos entre os k números da aposta quando saem b números de N: P(X=x) = C(k,x)·C(N−k,b−x) / C(N,b)
function distK(m,k){const den=C(m.N,m.b),o=[];for(let x=0;x<=Math.min(k,m.b);x++)o.push([C(k,x)*C(m.N-k,m.b-x),den]);return o;}
// algum prêmio: x ≥ menor faixa; principal: todos os b sorteados dentro da aposta
function chanceK(m,k,alvo){const den=C(m.N,m.b);if(alvo==='principal')return[C(k,m.b),den];
  const t=Math.min(...m.faixas);let n=0n;for(let x=t;x<=Math.min(k,m.b);x++)n+=C(k,x)*C(m.N-k,m.b-x);return[n,den];}
// com x acertos numa aposta de k números: quantas combinações de d números caem em cada faixa (C(x,j)·C(k−x,d−j))
function premiosK(m,k,x){const o=[];for(const j of m.faixas){const q=Number(C(x,j)*C(k-x,m.d-j));if(q>0)o.push({j,q});}return o.sort((a,b)=>b.j-a.j);}

/* ---------- Bolão CAIXA ---------- */
// Regras de 2026 (portal Loterias CAIXA): até 10 apostas por bolão, todas com a mesma quantidade de números; de 2 cotas até o
// máximo da tabela; valor mínimo por cota e por bolão. Cotas compradas pelo app ou site da CAIXA pagam tarifa de 35%.
const BOLAO={tarifa:0.35,apostasMax:10,
  lotofacil:{min:1400,cota:()=>450,qMax:k=>({15:7,16:35,17:40,18:50,19:85,20:100})[k]||0},
  quina:{min:1500,cota:()=>400,qMax:k=>k===5?7:k===6?25:k>=7&&k<=15?50:0},
  megasena:{min:1800,cota:k=>k===6?700:800,qMax:k=>k===6?8:k===7?50:k>=8&&k<=20?100:0}};
function regraBolao(m,k,b,q){const r=BOLAO[m.id],tot=b*precoK(m,k),qm=r.qMax(k),cm=r.cota(k),cota=q>0?tot/q:0,erros=[];
  if(k<m.d||k>KMAX[m.id])erros.push('A '+m.nome+' aceita de '+m.d+' a '+KMAX[m.id]+' números por aposta.');
  if(b<1||b>BOLAO.apostasMax)erros.push('O bolão pode ter de 1 a '+BOLAO.apostasMax+' apostas.');
  if(tot<r.min)erros.push('O bolão precisa somar pelo menos '+brl(r.min)+'.');
  if(q<2||q>qm)erros.push('Com '+k+' números por aposta, o bolão pode ter de 2 a '+qm+' cotas.');
  else if(cota<cm-1e-9)erros.push('Cada cota precisa valer pelo menos '+brl(cm)+'.');
  return{total:tot,cota,qMax:qm,cotaMin:cm,ok:!erros.length,erros};}
// chance do bolão inteiro. Com 1 aposta, exata. Com várias apostas de d números, o principal é exato (jogos diferentes não
// ganham juntos); o resto supõe apostas diferentes escolhidas ao acaso: 1 − (1 − p)^b
function chanceBolao(m,k,b){const pq=chanceK(m,k,'qualquer'),pp=chanceK(m,k,'principal');if(b===1)return{pq,pp,exatoQ:true,exatoP:true};
  const B=BigInt(b),aoAcaso=p=>frComp([(p[1]-p[0])**B,p[1]**B]);return{pq:aoAcaso(pq),pp:k===m.d?[pp[0]*B,pp[1]]:aoAcaso(pp),exatoQ:false,exatoP:k===m.d};}
// formatos de bolão dentro das regras cuja cota (com a tarifa) cabe na verba; para cada formato, o menor número de cotas
// que cabe (a maior parte do prêmio para você)
function boloesQueCabem(m,verba,tarifa){tarifa=tarifa==null?BOLAO.tarifa:tarifa;const r=BOLAO[m.id],o=[];
  for(let k=m.d;k<=KMAX[m.id];k++)for(let b=1;b<=BOLAO.apostasMax;b++){const tot=b*precoK(m,k);if(tot<r.min)continue;
    const qm=r.qMax(k),cm=r.cota(k),q=Math.max(2,Math.ceil(tot*(1+tarifa)/verba-1e-9));if(q>qm||tot/q<cm-1e-9)continue;
    const cota=Math.ceil(tot/q-1e-9),pago=Math.round(cota*(1+tarifa));if(pago>verba)continue;
    o.push(Object.assign({id:m.id,k,b,q,total:tot,cota,pago},chanceBolao(m,k,b)));}
  return o;}
// a cota mais barata possível em qualquer formato (para mostrar o que fica acima do limite)
function menorCotaBolao(m,tarifa){tarifa=tarifa==null?BOLAO.tarifa:tarifa;const r=BOLAO[m.id];let best=null;
  for(let k=m.d;k<=KMAX[m.id];k++)for(let b=1;b<=BOLAO.apostasMax;b++){const tot=b*precoK(m,k);if(tot<r.min)continue;const qm=r.qMax(k),cm=r.cota(k);
    const q=Math.min(qm,Math.floor(tot/cm+1e-9));if(q<2)continue;const cota=Math.ceil(tot/q-1e-9),pago=Math.round(cota*(1+tarifa));
    if(!best||pago<best.pago)best={id:m.id,k,b,q,total:tot,cota,pago};}
  return best;}
// mais opções para hoje: apostas suas (1 ou 2 jogos, ou mais números) e cotas de bolão, com as chances exatas
function opcoesDoDia(cons,P,saldo,tarifa){const obj=P.objetivo==='principal'?'principal':'qualquer',f=obj==='principal'?'pp':'pq',ind=[],bol=[],acima=[];
  for(const c of cons){if(!c.hoje||!c.ok||!P.mods[c.id])continue;const m=MODS[c.id];
    for(const n of[1,2]){const ch=chancePlano(m,n,obj),op={tipo:'simples',id:c.id,n,k:m.d,custo:n*m.preco,pq:ch.pq,pp:ch.pp,s:ch.s,c};(op.custo<=saldo?ind:acima).push(op);}
    for(let k=m.d+1;k<=KMAX[m.id];k++){const op={tipo:'multipla',id:c.id,n:1,k,custo:precoK(m,k),pq:chanceK(m,k,'qualquer'),pp:chanceK(m,k,'principal'),c};
      if(op.custo<=saldo)ind.push(op);else{acima.push(op);break;}}
    const bs=boloesQueCabem(m,saldo,tarifa);
    if(bs.length){const melhor=g=>bs.slice().sort((a,b)=>frCmp(b[g],a[g])||a.pago-b.pago||a.q-b.q)[0],bq=melhor('pq'),bp=melhor('pp');
      bol.push(Object.assign({tipo:'bolao',c,destaque:'qualquer'},bq));if(bp.k!==bq.k||bp.b!==bq.b)bol.push(Object.assign({tipo:'bolao',c,destaque:'principal'},bp));}
    else{const mc=menorCotaBolao(m,tarifa);if(mc)acima.push(Object.assign({tipo:'bolao',c,custo:mc.pago},mc,chanceBolao(m,mc.k,mc.b)));}}
  const ord=(a,b)=>frCmp(b[f],a[f])||(a.custo||a.pago)-(b.custo||b.pago);
  return{obj,individuais:ind.sort(ord),boloes:bol.sort(ord),acima:acima.sort((a,b)=>(a.custo||a.pago)-(b.custo||b.pago))};}
// plano a partir de uma opção escolhida (mesmos campos do plano da decisão)
function planoOpcao(c,n,k,obj){const m=MODS[c.id],multi=k>m.d,ch=multi?{pq:chanceK(m,k,'qualquer'),pp:chanceK(m,k,'principal'),s:null}:chancePlano(m,n,obj);
  return{id:c.id,num:c.num,n:multi?1:n,k,custo:multi?precoK(m,k):n*m.preco,s:ch.s,obj,pq:frJ(ch.pq),pp:frJ(ch.pp),nenhum:frJ(frComp(ch.pq)),
    dia:c.dia,ap:c.ap,fim:c.fim,sorteio:c.sorteio,nome:c.nome||'',est:c.est};}
function calculoDe(p){const m=MODS[p.id],den=C(m.N,m.b),k=p.k||m.d,o=['Total de resultados possíveis: C('+m.N+','+m.b+') = '+nf(Number(den))];
  if(k>m.d)o.push('Uma aposta de '+k+' números vale C('+k+','+m.d+') = '+nf(Number(C(k,m.d)))+' apostas simples, por '+brl(p.custo)+'.');
  o.push((k>m.d?'Resultados em que ela ganha algo: ':p.n===1?'Resultados em que este jogo ganha algo: ':'Resultados em que pelo menos um dos dois ganha algo: ')+nf(Number(p.pq.n)));
  o.push('Chance de algum prêmio: '+nf(Number(p.pq.n))+' ÷ '+nf(Number(den))+' = '+pctTxt(p.pq.pct));
  o.push('Chance do prêmio principal: 1 em '+nf(p.pp.umEm));return o;}

/* ---------- Teimosinha ---------- */
function teimosinha(m,nJ){const pl=chancePlano(m,nJ,'qualquer');
  return m.teim.map(N=>{const B=BigInt(N);const nq=[(pl.pq[1]-pl.pq[0])**B,pl.pq[1]**B],np=[(pl.pp[1]-pl.pp[0])**B,pl.pp[1]**B];
    return{N,custo:N*nJ*m.preco,pq:frPct(frComp(nq)),pp:umEm(frComp(np))};});}
function comparaMesmoDinheiro(m){const p1=chance1(m,'qualquer'),par=melhorPar(m,'qualquer').qualquer;const nao=[(p1[1]-p1[0])**2n,p1[1]**2n];return{doisJogos:frPct(par),teimosinha2:frPct(frComp(nao)),custo:2*m.preco};}

/* ---------- limites e agenda ---------- */
function custosPorDia(apostas){const mp=new Map();for(const a of apostas||[])for(const c of a.concursos||[]){const d=c.ap!=null?c.ap:c.dia;mp.set(d,(mp.get(d)||0)+a.custoConcurso);}return mp;}
function gastoDia(mp,dia){return mp.get(dia)||0;}
function gastoMes(mp,dia){const[y,m]=ymd(dia);let s=0;for(const[d,v]of mp){const[y2,m2]=ymd(d);if(y2===y&&m2===m)s+=v;}return s;}
function diasJogadosSemana(mp,dia){const s=segunda(dia),o=[];for(const[d,v]of mp)if(v>0&&d>=s&&d<s+7)o.push(d);return o.sort(asc);}
function diasSorteados(pref,dia){if(pref.distribuicao!=='sortear')return null;const s=segunda(dia),ids=ORDEM.filter(id=>pref.mods[id]),cand=[];
  for(let i=0;i<7;i++)if(ids.some(id=>sorteioDoDiaAposta(MODS[id],s+i)!=null))cand.push(s+i);const k=Math.min(pref.diasSemana,cand.length);
  return embaralhar(cand.slice(),rngSemente(hash((pref.sal||'x')+'|'+s))).slice(0,k).sort(asc);}

/* ---------- concursos de hoje (situação dos dados) ---------- */
// "hoje" = o dia em que a aposta precisa ser feita. dados (opcional): {id:{proximoNum, est, fora}} com os resultados reais;
// sem dados, é a demonstração (estimativas simuladas).
function concursosDoDia(ag,cen,dados){return ORDEM.map(id=>{const m=MODS[id],d=sorteioDoDiaAposta(m,ag.dia);
  if(d==null){const px=proximosConcursos(m,ag,1)[0]||null;return{id,hoje:false,prox:px};}
  const c=Object.assign(infoConcurso(m,d),{hoje:true,preco:m.preco,est:null,ok:true,motivo:''});
  if(dados){const r=dados[id]||{},dif=r.proximoNum?c.num-r.proximoNum:-1;
    if(dif===0){c.est=r.est!=null?r.est:null;if(r.calc)c.calendario=true;}
    else if(dif>0&&dif<=6)c.calendario=true;
    else{c.ok=false;c.fonte=false;c.motivo=r.fora||'Ainda não consegui confirmar o concurso '+c.num+' da '+m.nome+' nos resultados publicados.';}}
  else c.est=estimativaSim(m,c.num);
  if(cen==='fonte-fora'){c.ok=false;c.fonte=false;c.motivo='Não consegui atualizar os dados da CAIXA agora.';}
  else if(cen==='quina-sem-horario'&&id==='quina'){c.ok=false;c.fim=null;c.motivo='Ainda não consegui confirmar o horário de encerramento da Quina.';}
  if(c.fim!=null&&ag.min>=c.fim){c.ok=false;c.encerrado=true;c.fonte=undefined;c.motivo='As apostas para este concurso já encerraram às '+hhmm(c.fim)+'.';}
  return c;});}

/* ---------- a regra do botão "Decidir por mim" ---------- */
function decidir(I){const P=I.prefs,ag=I.agora,mp=custosPorDia(I.apostas),M=k=>MODS[k];
  const D={v:1,dia:ag.dia,criado:I.ms||Date.now(),tipo:'passo',titulo:'Hoje eu passaria',frase:'',motivo:'',calculo:[],alternativas:[],indisponiveis:[],plano:null,jogos:null};
  const gd=gastoDia(mp,ag.dia),gm=gastoMes(mp,ag.dia),saldo=Math.max(0,Math.min(P.tetoDiario-gd,P.tetoMensal-gm));
  D.saldo={dia:Math.max(0,P.tetoDiario-gd),mes:Math.max(0,P.tetoMensal-gm),usavel:saldo};
  const fim=(tipo,titulo,frase,motivo)=>{D.tipo=tipo;D.titulo=titulo;D.frase=frase;D.motivo=motivo||'';return D;};
  if(P.pausado)return fim('passo','Hoje eu passaria','Você pausou o app. Nenhuma sugestão até você retomar.','Pausa ativada em Ajustes.');
  if(I.flags&&(I.flags.contas||I.flags.recuperar))return fim('passo','Hoje eu passaria',I.flags.contas?'Dinheiro de contas não entra em aposta. Hoje é dia de passar.':'Tentar recuperar o que perdeu costuma aumentar a perda. Hoje é dia de passar.','Regra de proteção: só dinheiro de lazer e nunca para recuperar perdas.');
  if(gd>0)return fim('passo','Hoje eu passaria','Você já tem aposta registrada para hoje.','O app não sugere outra compra no mesmo dia. A conferência fica em Histórico.');
  const hoje=I.concursos,comSorteio=hoje.filter(c=>c.hoje&&P.mods[c.id]);
  if(!comSorteio.length){const pr=hoje.filter(c=>P.mods[c.id]&&c.prox).map(c=>c.prox).sort((a,b)=>a.ap-b.ap||a.fim-b.fim||a.dia-b.dia)[0];D.proximo=pr||null;
    const hojeSorteia=ORDEM.filter(id=>P.mods[id]&&ehSorteio(M(id),ag.dia));
    return fim('semsorteio','Hoje é dia de folga',hojeSorteia.length?'As apostas para os sorteios de hoje fecharam ontem, às 22h. Hoje não há aposta a fazer.':'Hoje não há aposta a fazer nas loterias que você acompanha.',
      pr?'Próximo: '+M(pr.id).nome+' '+pr.num+', '+dataLonga(pr.dia)+'. Apostas até '+hhmm(pr.fim)+(pr.ap!==pr.dia?' de '+SEM[dow(pr.ap)]:'')+'.':'');}
  const jog=diasJogadosSemana(mp,ag.dia);
  if(jog.length>=P.diasSemana&&!jog.includes(ag.dia))return fim('passo','Hoje eu passaria','Você já jogou '+jog.length+(jog.length>1?' dias':' dia')+' nesta semana, o máximo que você definiu.','Limite semanal: '+P.diasSemana+(P.diasSemana>1?' dias':' dia')+'. A semana vai de segunda a domingo.');
  const sel=diasSorteados(P,ag.dia);D.sorteados=sel;
  if(sel&&!sel.includes(ag.dia))return fim('passo','Hoje eu passaria','Hoje não é um dos seus dias de jogo desta semana.','Dias sorteados para esta semana: '+sel.map(d=>SEMC[dow(d)]).join(', ')+'. Sortear os dias evita gastar tudo no começo da semana.');
  const minPreco=Math.min(...comSorteio.map(c=>c.preco));
  if(saldo<minPreco)return fim('passo','Hoje eu passaria','O saldo que sobra hoje é '+brl(saldo)+' e o jogo mais barato custa '+brl(minPreco)+'.','Teto diário '+brl(P.tetoDiario)+' (gasto hoje '+brl(gd)+'); teto mensal '+brl(P.tetoMensal)+' (gasto no mês '+brl(gm)+').');
  const cands=[];for(const c of comSorteio){if(!c.ok){D.indisponiveis.push({id:c.id,motivo:c.motivo});continue;}
    if(P.objetivo==='principal'&&P.piso>0&&!(c.est>=P.piso)){D.alternativas.push({id:c.id,n:1,custo:c.preco,status:'fora',motivo:c.est==null?'O prêmio estimado ainda não foi divulgado; seu mínimo é '+brlCurto(P.piso)+'.':'Prêmio estimado '+brlCurto(c.est)+' abaixo do mínimo de '+brlCurto(P.piso)+'.'});continue;}
    cands.push(c);}
  if(!cands.length){if(D.indisponiveis.length===comSorteio.length){const enc=D.indisponiveis.every(x=>/encerraram/.test(x.motivo));
      if(enc){const pr=hoje.filter(c=>P.mods[c.id]).map(c=>proximosConcursos(M(c.id),ag,1)[0]).filter(Boolean).sort((a,b)=>a.ap-b.ap||a.fim-b.fim||a.dia-b.dia)[0]||null;D.proximo=pr;
        return fim('passo','Hoje eu passaria','As apostas de hoje já encerraram.',pr?'Próximo concurso: '+M(pr.id).nome+' '+pr.num+', '+dataLonga(pr.dia)+'.':'');}
      return fim('naosei','Ainda não sei',D.indisponiveis.map(x=>x.motivo).join(' '),'Dados insuficientes: sem informação confirmada, não sugiro gasto.');}
    return fim('passo','Hoje eu passaria','Nenhum concurso de hoje atende ao prêmio mínimo que você definiu.','');}
  const obj=P.objetivo==='principal'?'principal':'qualquer',planos=[];
  for(const c of cands){const m=M(c.id);for(const n of(P.metaOn?[1,2]:[1])){const ch=chancePlano(m,n,obj);planos.push({id:c.id,num:c.num,n,custo:n*c.preco,pq:ch.pq,pp:ch.pp,s:ch.s,po:obj==='principal'?ch.pp:ch.pq,ordem:ORDEM.indexOf(c.id),c});}}
  const cabe=planos.filter(p=>p.custo<=saldo);let esc=null;const meta=[BigInt(Math.round(P.meta*100)),10000n];
  if(!P.metaOn){esc=cabe.slice().sort((a,b)=>frCmp(b.po,a.po)||a.custo-b.custo||a.ordem-b.ordem)[0];}
  else{const alc=cabe.filter(p=>frCmp(p.po,meta)>=0);esc=alc.sort((a,b)=>a.custo-b.custo||frCmp(b.po,a.po)||a.n-b.n||a.ordem-b.ordem)[0];
    if(!esc){const melhor=cabe.slice().sort((a,b)=>frCmp(b.po,a.po))[0];const qtd=cabe.length?Math.max(...cabe.map(p=>p.n)):0;
      for(const p of planos)D.alternativas.push(altDe(p,saldo,null,obj));
      return fim('passo','Hoje eu passaria','Você definiu '+nf(P.meta,P.meta%1?1:0)+'% como chance mínima e '+(qtd===1?'só uma aposta cabe no limite':qtd?'só '+qtd+' apostas cabem no limite':'nenhum plano cabe no limite')+'.'+(melhor?' O melhor plano chega a '+pctTxt(frPct(melhor.po))+'.':''),'Para alcançar a meta seria preciso gastar mais do que o saldo de '+brl(saldo)+'.');}}
  if(!esc)return fim('passo','Hoje eu passaria','Nenhum plano cabe no saldo de '+brl(saldo)+'.','');
  for(const p of planos)if(p!==esc)D.alternativas.push(altDe(p,saldo,esc,obj));
  const m=M(esc.id);
  const ce=esc.c;D.plano={id:esc.id,num:esc.num,n:esc.n,k:m.d,custo:esc.custo,s:esc.s,obj,pq:frJ(esc.pq),pp:frJ(esc.pp),nenhum:frJ(frComp(esc.pq)),dia:ce.dia,ap:ce.ap,fim:ce.fim,sorteio:ce.sorteio,nome:ce.nome||'',est:ce.est};
  D.saldo.depoisDia=D.saldo.dia-esc.custo;D.saldo.depoisMes=D.saldo.mes-esc.custo;
  const qt=esc.n===1?'Um jogo simples':'Dois jogos simples';
  D.tipo='jogo';D.titulo='Hoje eu jogaria';
  D.frase='Hoje eu escolheria a '+m.nome+'. '+qt+' por '+brl(esc.custo)+'. Há '+pctTxt(frPct(esc.pq))+' de chance de algum prêmio e '+pctTxt(frPct(frComp(esc.pq)))+' de chance de nenhum.';
  D.motivo=(obj==='principal'?'Para o prêmio principal, '+m.nome+' tem a melhor chance entre os concursos de hoje: '+chanceTxt(esc.pp)+'.':m.nome+' tem a maior chance de algum prêmio entre os concursos de hoje.')+(P.metaOn?' É o plano mais barato que alcança sua meta de '+nf(P.meta,P.meta%1?1:0)+'%.':'')+(D.indisponiveis.length?' Fora da comparação: '+D.indisponiveis.map(x=>M(x.id).nome).join(', ')+'.':'');
  const den=C(m.N,m.d);D.calculo=['Total de resultados possíveis: C('+m.N+','+m.d+') = '+nf(Number(den)),
    esc.n===1?'Resultados em que este jogo ganha algo: '+nf(Number(esc.pq[0])):'Resultados em que pelo menos um dos dois ganha algo: '+nf(Number(esc.pq[0]))+' (os jogos dividem '+esc.s.join(' ou ')+' dezenas, a melhor combinação)',
    'Chance de algum prêmio: '+nf(Number(esc.pq[0]))+' ÷ '+nf(Number(den))+' = '+pctTxt(frPct(esc.pq)),
    'Chance do prêmio principal: '+chanceTxt(esc.pp)];
  return D;}
function altDe(p,saldo,esc,obj){const m=MODS[p.id];let motivo;
  if(p.custo>saldo)motivo='Não cabe no saldo de '+brl(saldo)+'.';
  else if(esc&&p.id===esc.id)motivo=p.n>esc.n?'Mesma loteria, mas custa mais.':'Mesma loteria, chance menor.';
  else if(esc&&frCmp(p.po,esc.po)<0)motivo=obj==='principal'?'Chance menor do prêmio principal.':'Chance menor de algum prêmio.';
  else motivo='Custa mais para chegar lá.';
  return{id:p.id,n:p.n,custo:p.custo,pct:frPct(p.po),umEm:umEm(p.po),status:p.custo>saldo?'saldo':'menor',motivo};}

/* ---------- Teimosinha: cabe nos limites? ---------- */
function teimCabe(m,nJ,N,ag,P,apostas){const mp=custosPorDia(apostas),cs=proximosConcursos(m,ag,N),cc=nJ*m.preco;
  const novo=new Map(mp);for(const c of cs)novo.set(c.ap,(novo.get(c.ap)||0)+cc);
  for(const c of cs){const d=c.ap;if(gastoDia(novo,d)>P.tetoDiario)return{cabe:false,motivo:'passa do teto diário em '+dataCurta(d)};
    if(gastoMes(novo,d)>P.tetoMensal)return{cabe:false,motivo:'passa do teto mensal de '+MES[ymd(d)[1]-1]};
    if(diasJogadosSemana(novo,d).length>P.diasSemana)return{cabe:false,motivo:'passa de '+P.diasSemana+(P.diasSemana>1?' dias':' dia')+' de jogo na semana'};
    const sel=diasSorteados(P,d);if(sel&&!sel.includes(d))return{cabe:false,motivo:'cai em dia fora dos seus dias sorteados ('+SEMC[dow(d)]+' '+dataCurta(d).slice(0,5)+')'};}
  return{cabe:true,dias:cs.map(c=>c.dia),concursos:cs,total:N*cc};}

/* ---------- conferência ---------- */
function conferir(m,jogo,res){const r=new Set(res),ac=jogo.filter(x=>r.has(x)),x=ac.length,k=jogo.length,t=Math.min(x,m.d);
  return{ac,n:x,k,faixa:m.faixas.includes(t)?t:null,premios:premiosK(m,k,x)};}

/* ---------- leitura de arquivo de histórico ---------- */
function lerHistorico(txt,m){txt=String(txt||'');let linhas;const tr=txt.trim();
  if(tr[0]==='{'||tr[0]==='['){try{const js=JSON.parse(tr);let best=[];const walk=v=>{if(Array.isArray(v)){if(v.length>best.length&&v.every(e=>e&&typeof e==='object'))best=v;v.forEach(walk);}else if(v&&typeof v==='object')Object.values(v).forEach(walk);};walk(js);linhas=best.map(e=>JSON.stringify(e));}catch(e){linhas=txt.split(/\r?\n/);}}
  else linhas=txt.split(/\r?\n/);
  const out=new Map();let ign=0,lidas=0;
  for(const ln of linhas){if(!/\d/.test(ln))continue;lidas++;let s=ln,dia=null,mt;
    if((mt=s.match(/(\d{4})-(\d{2})-(\d{2})/))){dia=dn(+mt[1],+mt[2],+mt[3]);s=s.replace(mt[0],' ');}
    else if((mt=s.match(/(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/))){dia=dn(+mt[3],+mt[2],+mt[1]);s=s.replace(mt[0],' ');}
    let ints=(s.match(/\d+/g)||[]).map(Number);
    if(dia==null&&ints.length>1&&ints[1]>20000&&ints[1]<80000){dia=ints[1]-25569;ints.splice(1,1);}
    if(ints.length<1+m.d){ign++;continue;}const num=ints[0],dz=ints.slice(1,1+m.d);
    if(!(num>0)||dz.some(x=>x<1||x>m.N)||new Set(dz).size!==m.d){ign++;continue;}
    out.set(num,{num,dia,dz:dz.sort(asc)});}
  const lista=[...out.values()].sort((a,b)=>a.num-b.num);let lac=0;for(let i=1;i<lista.length;i++)lac+=lista[i].num-lista[i-1].num-1;
  return{lista,ign,lidas,lac};}
const REF={megasena:{num:2500,dz:[5,16,25,32,39,55]}};

return{MODS,ORDEM,FIM,SORTEIO,RESULTADO,frCmp,KMAX,precoK,distK,chanceK,premiosK,BOLAO,regraBolao,chanceBolao,boloesQueCabem,menorCotaBolao,opcoesDoDia,planoOpcao,calculoDe,definirCalendario,definirReal,horario,infoConcurso,concursosAPartir,sorteioDoDiaAposta,proximosConcursos,nomeConcurso,notaDia,C,frPct,umEm,frJ,frComp,chance1,distAcertos,cobertura2,melhorPar,chancePlano,nf,brl,brlCurto,pctTxt,chanceTxt,dz2,
  rngSemente,rngCripto,hash,embaralhar,ordem,dn,ymd,dow,segunda,isoDia,deIso,SEM,SEMC,MES,dataLonga,dataCurta,hhmm,agoraBR,
  ehSorteio,concursoNoDia,diaDoConcurso,sorteiosDesde,ultimoConcurso,resultadoDisponivel,sorteioSim,estimativaSim,premiacaoSim,historicoSim,VICIO,
  pQui2,testeJustica,testeMemoria,atrasos,laboratorio,ESTRAT,contextoPop,popularidade,gerarJogos,teimosinha,comparaMesmoDinheiro,
  custosPorDia,gastoDia,gastoMes,diasJogadosSemana,diasSorteados,concursosDoDia,decidir,teimCabe,conferir,lerHistorico,REF};
})();
if(typeof module!=='undefined')module.exports=J;
