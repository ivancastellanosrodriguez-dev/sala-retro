{
'use strict';
const W=540,H=960,COLS=18,ROWS=20,WORLDS=window.LEVELS,LV_PER=5;
const cv=document.getElementById('cv');let ctx=cv.getContext('2d'),BC=null;const $=id=>document.getElementById(id);
const COL={amarilla:'#ffc928',roja:'#f2545b',azul:'#3d7ff0',celeste:'#5bc0f0',verde:'#5cc94a',naranja:'#ff9a2e',morada:'#9b6bff',rosa:'#ff7bc0',cafe:'#8b5a2b',blanca:'#fff9ee'};
const DIFF=['Fácil','Fácil','Fácil','Fácil','Normal','Normal','Normal','Normal','Difícil','Difícil','Difícil','Difícil','Experto','Experto','Experto','Experto','Maestro','Maestro','Maestro','Maestro'];

// ---------- images ----------
const IMG={};
let imgVer=0;function img(n){if(!IMG[n]){const i=new Image();i.onload=()=>imgVer++;i.src='a/'+n;IMG[n]=i}return IMG[n]}
for(const c in COL){img('abeja_'+c+'.webp');img('celda_'+c+'.webp')}
img('celda_vacia.webp');img('zumbot.webp');img('zumbot_feliz.webp');img('zumbot_triste.webp');

let FB=null,net=null,mm=null,pushT=0;
// ---------- save ----------
const SAVE_KEY='colmena_v1';
let SV={stars:{},best:{},honey:0,pw:{pista:0,nectar:0,humo:0},pwv:0,muted:false,seenTut:false,vsWins:0};
try{const s=JSON.parse(localStorage.getItem(SAVE_KEY));if(s)SV=Object.assign(SV,s)}catch(e){}
if(SV.pwv!==2){SV.pw={pista:0,nectar:0,humo:0};SV.pwv=2}
const PW_UNLOCK={pista:[0,3],nectar:[1,0],humo:[2,0]};// level where each power is earned
const PW_COST={pista:20,nectar:35,humo:40};
const PW_NAME={pista:'Pista',nectar:'Néctar',humo:'Humo'};
const PW_DESC={pista:'te marca qué abeja conviene mandar',nectar:'la siguiente abeja agarra celdas aunque estén tapadas por abajo',humo:'regresa a la fila una abeja que está esperando'};
function pwOpen(p){const[w,l]=PW_UNLOCK[p];return unlocked(w,l)}
function save(){try{localStorage.setItem(SAVE_KEY,JSON.stringify(SV))}catch(e){}if(typeof cloudPush==='function')cloudPush()}
const key=(w,l)=>w+'-'+l;
function unlocked(w,l){if(w===0&&l===0)return true;if(l>0)return (SV.stars[key(w,l-1)]||0)>0;return (SV.stars[key(w-1,LV_PER-1)]||0)>0}
function totalStars(){return Object.values(SV.stars).reduce((a,b)=>a+b,0)}

// ---------- audio ----------
let AC=null,curMusic=null;
const MUS={};for(const m of ['musica_menu','musica_juego_1','musica_juego_2','musica_versus']){const a=new Audio('a/'+m+'.mp3');a.loop=true;a.preload='none';MUS[m]=a}
const VOX={};
let curVoice=null;const introOn=()=>{if(window.__introPend===undefined)window.__introPend=!SV.introSeen;const e=document.getElementById('intro');return window.__introPend||!!(e&&e.classList.contains('on'))};const inGame=()=>state!=='home'&&state!=='map';function hush(){if(curVoice){try{curVoice.pause();curVoice.currentTime=0}catch(e){}curVoice=null}}
function say(n,v=1){if(SV.muted||introOn())return;if(/^(mielita|zumbot)_/.test(n)?SV.offVox:SV.offSfx)return;let a=VOX[n];if(!a){a=VOX[n]=new Audio('a/'+n+'.mp3')}const isVoice=/^(mielita|zumbot)_/.test(n);if(isVoice){hush();curVoice=a;a.onended=()=>{if(curVoice===a)curVoice=null}}try{a.currentTime=0;a.volume=v;a.play().catch(()=>{})}catch(e){}}
function music(n,vol=.3){if(curMusic&&curMusic!==MUS[n]){curMusic.pause()}curMusic=n?MUS[n]:null;if(curMusic){curMusic.volume=vol;if(!SV.muted&&!SV.offMus&&!introOn())curMusic.play().catch(()=>{})}}
function duck(v){if(curMusic)curMusic.volume=v}
function tone(f,d,type='sine',v=.16,slide=0,delay=0){if(SV.muted||SV.offSfx||!AC||introOn())return;const t=AC.currentTime+delay,o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(f*slide,t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(AC.destination);o.start(t);o.stop(t+d+.02)}
function brass(f,t,d,v){const o1=AC.createOscillator(),o2=AC.createOscillator(),lp=AC.createBiquadFilter(),g=AC.createGain(),lfo=AC.createOscillator(),lg=AC.createGain();
  o1.type=o2.type='sawtooth';o1.frequency.value=f;o2.frequency.value=f*1.006;lfo.frequency.value=5.5;lg.gain.value=d>.3?f*.012:0;lfo.connect(lg);lg.connect(o1.frequency);lg.connect(o2.frequency);
  lp.type='lowpass';lp.Q.value=2;lp.frequency.setValueAtTime(f*1.2,t);lp.frequency.linearRampToValueAtTime(f*6,t+.06);lp.frequency.linearRampToValueAtTime(f*3.5,t+d);
  g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+.03);g.gain.setValueAtTime(v*.85,t+d*.7);g.gain.exponentialRampToValueAtTime(.001,t+d+.12);
  o1.connect(lp);o2.connect(lp);lp.connect(g).connect(AC.destination);for(const o of[o1,o2,lfo]){o.start(t);o.stop(t+d+.15)}}
function noiseHit(t,d,v,hp){const n=AC.createBufferSource(),b=AC.createBuffer(1,AC.sampleRate*d,AC.sampleRate),a=b.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;n.buffer=b;const f=AC.createBiquadFilter();f.type='highpass';f.frequency.value=hp;const g=AC.createGain();g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);n.connect(f).connect(g).connect(AC.destination);n.start(t)}
function fanfare(s){say('jingle_victoria',1);if(SV.muted||SV.offSfx||!AC)return;try{const t0=AC.currentTime+.05,v=.16,G4=392,C5=523.3,E5=659.3,G5=784,C6=1046.5;
  noiseHit(t0,.35,.5,1800);// party popper
  const M=s>=3?[[G4,0,.12],[C5,.15,.12],[E5,.3,.12],[G5,.45,.3],[E5,.8,.14],[G5,.98,.7],[C6,.98,.7]]:s===2?[[G4,0,.12],[G4,.15,.12],[C5,.3,.14],[E5,.48,.14],[G5,.66,.6]]:[[G4,0,.14],[G4,.18,.14],[C5,.38,.6]];
  if(window.SYN_BRASS)for(const[f,dt,d]of M)brass(f,t0+dt,d,v);
  if(s>=2)for(const dt of[0,.3,.45])noiseHit(t0+dt,.08,.25,4000);
  if(s>=3){noiseHit(t0+.98,1.1,.28,5000);tone(1600,.5,'sine',.05,2.2,1.7);tone(2000,.5,'sine',.05,2.2,1.95)}}catch(e){}}
const vib=p=>{try{if(!SV.muted&&!SV.noVib&&navigator.vibrate)navigator.vibrate(p)}catch(e){}};
const sfx={pop:i=>tone(520+Math.min(i,24)*38,.12,'triangle',.15,1.6),buzz:()=>tone(150,.25,'sawtooth',.045,1.3),slot:()=>tone(240,.18,'square',.07,.6),
  done:()=>{tone(784,.1,'triangle',.12);tone(1046,.16,'triangle',.12,0,.09)},bad:()=>tone(180,.35,'sawtooth',.08,.5),
  power:()=>{tone(660,.12,'sine',.14,1.5);tone(990,.18,'sine',.12,1.3,.08)},tap:()=>tone(880,.05,'triangle',.08)};
function unlockAudio(){try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume()}catch(e){}}
function setMuted(m){SV.muted=m;save();for(const b of [$('mMute')])b.textContent=m?'×':'♪';if(m||SV.offMus||introOn()){curMusic&&curMusic.pause()}else{curMusic&&curMusic.play().catch(()=>{})}}

// ---------- board logic (pure) ----------
const nbrs=(r,c)=>{const o=r%2;return[[r-1,c-1+o],[r-1,c+o],[r,c-1],[r,c+1],[r+1,c-1+o],[r+1,c+o]]};
const inb=(r,c)=>r>=0&&c>=0&&r<ROWS&&c<COLS;
function exposedB(g,r,c){const n=nbrs(r,c);for(let i=4;i<6;i++){const[y,x]=n[i];if(!(y>=ROWS||x<0||x>=COLS||!g[y][x]))return false}return true}
function exposedAny(g,r,c){for(const[y,x]of nbrs(r,c))if(!inb(y,x)||!g[y][x])return true;return false}
function reach(g,r,c,any){return any?exposedAny(g,r,c):exposedB(g,r,c)}
const ICE='~',LOCK='#',KEY='^',bk=v=>v&&v.replace(/[~#^]/,'');
const RB='arcoiris',mk=(v,k)=>!!v&&(k===RB?!v.endsWith(LOCK):(v===k||v===k+ICE||v===k+KEY)),gone=(g,k)=>!g.some(r=>r.some(v=>v&&(k===RB||bk(v)===k))),crack=v=>v.endsWith(ICE)?v.slice(0,-1):'';
function unlockAll(g){for(const row of g)for(let c=0;c<row.length;c++)if(row[c]&&row[c].endsWith(LOCK))row[c]=row[c].slice(0,-1)}
function hasReach(g,k,any){for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){const v=g[r][c];if(mk(v,k)&&reach(g,r,c,any))return true}return false}
function cellXY(r,c){return[BX+cw*(c+.5+(r%2?.5:0)),BY+ch/2+r*rs]}
// instant collection used by solver / AI / hints
function collectInstant(g,k,n,any){let got=0,go=true;while(go&&n>0){go=false;for(let r=0;r<ROWS&&n>0;r++)for(let c=0;c<COLS&&n>0;c++){const v=g[r][c];if(mk(v,k)&&reach(g,r,c,any)){g[r][c]=crack(v);if(v.endsWith(KEY))unlockAll(g);n--;got++;go=true}}}return got}
function cloneG(g){return g.map(r=>r.slice())}
// simulate a whole state for greedy decisions: st={g,lanes,slots,N}
function settle(st){let moved=true;while(moved){moved=false;for(let i=0;i<st.slots.length;i++){const s=st.slots[i];if(s&&gone(st.g,s.k)){st.slots[i]=null}else if(s&&hasReach(st.g,s.k)){const got=collectInstant(st.g,s.k,s.n);s.n-=got;if(s.n<=0||gone(st.g,s.k))st.slots[i]=null;moved=true}}}}
function applyMove(st,l){const b=st.lanes[l].shift();const n=b.n-collectInstant(st.g,b.k,b.n);if(n>0&&!gone(st.g,b.k)){const i=st.slots.indexOf(null);if(i<0)return false;st.slots[i]={k:b.k,n}}settle(st);return true}
function pickGreedy(st){let best=-1,bs=-1e9;
  for(let l=0;l<st.lanes.length;l++){const L=st.lanes[l];if(!L.length)continue;const b=L[0];const g=cloneG(st.g);const got=collectInstant(g,b.k,b.n);
    let s=got===b.n?1000+got:got>0?got*2:-50;const free=st.slots.filter(x=>!x).length;if(got<b.n&&free<=1)s-=500;
    // look one step: does it open other front bees?
    if(got>0)for(let m=0;m<st.lanes.length;m++){if(m!==l&&st.lanes[m].length&&hasReach(g,st.lanes[m][0].k)&&!hasReach(st.g,st.lanes[m][0].k))s+=15}
    if(s>bs){bs=s;best=l}}
  return best}
function solveGreedy(grid,lanes,N){const st={g:cloneG(grid),lanes:lanes.map(L=>L.map(b=>({...b}))),slots:Array(N).fill(null)};let used=0;
  for(let it=0;it<400;it++){if(st.g.every(r=>r.every(k=>!k)))return{ok:true,used};const l=pickGreedy(st);if(l<0)return{ok:false};if(!applyMove(st,l))return{ok:false};used=Math.max(used,st.slots.filter(Boolean).length)}return{ok:false}}

// ---------- level generation ----------
function solveDFS(grid,lanes,N,budget=2500,path,slots0){let nodes=0;const P=[];
  const rec=st=>{if(++nodes>budget)return null;if(st.g.every(r=>r.every(k=>!k)))return true;
    const opts=[];for(let l=0;l<3;l++)if(st.lanes[l].length){const b=st.lanes[l][0];opts.push([l,hasReach(st.g,b.k)?1:0])}
    if(!opts.length)return false;opts.sort((a,b)=>b[1]-a[1]);
    for(const[l]of opts){const c={g:cloneG(st.g),lanes:st.lanes.map(L=>L.slice()),slots:st.slots.map(x=>x&&{...x})};
      if(!applyMove(c,l))continue;P.push(l);const r=rec(c);if(r)return true;P.pop();if(r===null)return null}
    return false};
  return rec({g:cloneG(grid),lanes:lanes.map(L=>L.map(b=>({...b}))),slots:slots0?slots0.map(x=>x&&{...x}):Array(N).fill(null)})===true&&(path&&path.push(...P),true)}
const OPT={soft:600,hard:1500,dfs:600,tries:14,eps:.3};
function skillRate(grid,lanes,N,tries,R){let won=0;for(let t=0;t<tries;t++){const st={g:cloneG(grid),lanes:lanes.map(L=>L.map(b=>({...b}))),slots:Array(N).fill(null)};let ok=0;
  for(let i=0;i<400;i++){if(st.g.every(r=>r.every(k=>!k))){ok=1;break}const c=[0,1,2].filter(l=>st.lanes[l].length);if(!c.length)break;const l=R()<OPT.eps?c[Math.floor(R()*c.length)]:pickGreedy(st);if(!applyMove(st,l))break}won+=ok}return won/tries}
function randomRate(grid,lanes,N,tries,R){let won=0;for(let t=0;t<tries;t++){const st={g:cloneG(grid),lanes:lanes.map(L=>L.map(b=>({...b}))),slots:Array(N).fill(null)};let ok=0;
  for(let i=0;i<300;i++){if(st.g.every(r=>r.every(k=>!k))){ok=1;break}const c=[0,1,2].filter(l=>st.lanes[l].length);if(!c.length)break;if(!applyMove(st,c[Math.floor(R()*c.length)]))break}won+=ok}return won/tries}
function rng(seed){let s=seed%2147483647;if(s<=0)s+=2147483646;return()=>(s=s*16807%2147483647)/2147483647}
function layers(g){const L=g.map(r=>r.map(()=>0)),h=cloneG(g);let round=0,left=g.flat().filter(Boolean).length;
  while(left>0&&round<60){const rm=[];for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++)if(h[r][c]&&exposedB(h,r,c))rm.push([r,c]);if(!rm.length)break;for(const[r,c]of rm){h[r][c]='';L[r][c]=round;left--}round++}return L}
function makeLevel(w,l,vs,mixScale=1){
  if(window.GEN&&window.GEN[w]&&window.GEN[w][l]){const g=window.GEN[w][l];return{grid:g.grid.map(r=>r.slice()),lanes:g.lanes.map(L=>L.map(b=>({...b}))),N:g.N,colors:[...new Set(g.grid.flat().filter(Boolean).map(bk))],total:g.grid.flat().filter(Boolean).length,d:g.d}}
  const world=WORLDS[w],src=world.boards[l%3];let grid=src.map(r=>r.slice());
  if(l>=3){grid=grid.map((row,r)=>{const m=row.slice().reverse();return r%2?m.slice(1).concat(['']):m})}
  const idx=w*LV_PER+l,d=Math.min(1,Math.max(0,idx-1)/40);
  // mix colors: speckle the big single-color areas with small patches of other colors
  if(idx>=2&&mixScale>.1){const RM=rng(77+w*31+l*7+(vs?9:0)+(OPT.seed||0)*104729);const used=[...new Set(grid.flat().filter(Boolean))];
    const extra=idx<10?1:2;const pal=used.slice();for(const c of world.colors.concat(Object.keys(COL)))if(pal.length<Math.min(8,used.length+extra)&&!pal.includes(c))pal.push(c);
    const cells=[];for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++)if(grid[r][c])cells.push([r,c]);
    const f=Math.min(.15,.06+d*.1)*mixScale;let todo=Math.round(cells.length*f);const cnt0={};for(const k of pal)cnt0[k]=0;for(const[r,c]of cells)cnt0[grid[r][c]]++;
    let guard=0;while(todo>0&&guard++<500){const[r0,c0]=cells[Math.floor(RM()*cells.length)];const orig=grid[r0][c0];
      const opts=pal.filter(k=>k!==orig).sort((a,b)=>cnt0[a]-cnt0[b]);const k=opts[Math.floor(RM()*Math.min(2,opts.length))];
      let blob=[[r0,c0]],size=2+Math.floor(RM()*3);for(let i=0;i<blob.length&&blob.length<size;i++){for(const[y,x]of nbrs(...blob[i]))if(inb(y,x)&&grid[y][x]===orig&&!blob.some(b=>b[0]===y&&b[1]===x)&&blob.length<size)blob.push([y,x])}
      for(const[y,x]of blob){cnt0[grid[y][x]]--;grid[y][x]=k;cnt0[k]++;todo--}}}// ramps up fast: from world 2 it gets real, full difficulty around world 10
  if(w>=4&&w<=7){const RK=rng(911+w*53+l*17+(OPT.seed||0)*13);const L0=layers(grid);let mx=0;for(const row of L0)for(const v of row)mx=Math.max(mx,v);
    const cand=[];for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++)if(grid[r][c]&&L0[r][c]>=Math.floor(mx*.25)&&L0[r][c]<=Math.ceil(mx*.4))cand.push([r,c]);
    if(cand.length&&mx>=4){const[kr,kc]=cand[Math.floor(RK()*cand.length)];const kl=L0[kr][kc];grid[kr][kc]+=KEY;const fr=.1+.02*(w-4);
      for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++)if(grid[r][c]&&!grid[r][c].endsWith(KEY)&&L0[r][c]>kl&&L0[r][c]<=kl+4&&RK()<fr*2.2)grid[r][c]+=LOCK}}
  if(w>=8&&w<=11){const RF=rng(313+w*41+l*11+(OPT.seed||0)*7);const fr=.07+.02*(w-8);for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++)if(grid[r][c]&&RF()<fr)grid[r][c]+=ICE}
  const N=OPT.N||(idx<2?5:idx<75?4:3);
  const cellsN=grid.flat().filter(Boolean).length,sc=Math.max(1,cellsN/110);const big=Math.round(Math.max(5,10-5*d)*sc),sizes=[big,Math.max(3,big-Math.round(2*sc)),big+Math.round(sc),Math.max(3,Math.round(3*sc))];
  const Lr=layers(grid),cnt={},lay={};
  for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){const v=grid[r][c];if(v){const k=bk(v),e=v.endsWith(ICE)?2:1;cnt[k]=(cnt[k]||0)+e;lay[k]=(lay[k]||0)+Lr[r][c]*e}}
  // target: chance that random tapping wins
  const WT=[.95,.88,.82,.78,.75,.72,.70,.68,.65,.63,.60,.58,.57,.55,.54,.52,.50,.48,.45,.40];const LT=[1,1,.8,1.08,.72];
  const target=OPT.target!=null?OPT.target:idx<2?.97:Math.min(.95,WT[w]*LT[l]*.75);
  const R0=rng(1000+w*97+l*13+(vs?555:0)+(OPT.seed||0)*7919);let best=null,bErr=1e9;
  const tStart=Date.now();
  for(let attempt=0;attempt<(OPT.att||40);attempt++){if(best&&Date.now()-tStart>OPT.soft||Date.now()-tStart>OPT.hard)break;
    const R=rng(Math.floor(R0()*1e9)+attempt);const E=1-(OPT.ease||0);const noise=(attempt%20)*.5*(1+d)*E;const list=[];
    for(const k in cnt){let left=cnt[k],i=Math.floor(R()*4),j=0;const base=lay[k]/cnt[k];while(left>0){let s=Math.min(left,sizes[(i++)%sizes.length]);if(left-s<2)s=left;list.push({k,n:s,o:base+j*.5+R()*noise});j++;left-=s}}
    list.sort((a,b)=>a.o-b.o);
    const lanes=[[],[],[]];list.forEach((b,i)=>lanes[(i+(R()<(.3+d*.5)*E?Math.floor(R()*3):0))%3].push({k:b.k,n:b.n}));
    if(w>=12&&w<=15){const nr=1+(l>=3?1:0);for(let q=0;q<nr;q++){const L=lanes[Math.floor(R()*3)];L.splice(Math.floor(L.length*(.35+R()*.35)),0,{k:RB,n:3})}}
    const rate=skillRate(grid,lanes,N,OPT.tries,R);
    if(rate>target+.05&&best)continue;
    if(!solveGreedy(grid,lanes,N).ok&&!solveDFS(grid,lanes,N,OPT.dfs))continue;
    const err=Math.abs(rate-target);
    if(err<bErr){bErr=err;best=lanes}
    if(err<.07)break;
  }
  if(best)return{grid,lanes:best,N,colors:Object.keys(cnt),total:grid.flat().filter(Boolean).length,d};
  if(mixScale>.1)return makeLevel(w,l,vs,mixScale*.5);
  // fallback: pure layer order
  const list=[];for(const k in cnt){let left=cnt[k];while(left>0){const s=Math.min(left,8);list.push({k,n:s,o:lay[k]/cnt[k]});left-=s}}
  list.sort((a,b)=>a.o-b.o);const lanes=[[],[],[]];list.forEach((b,i)=>lanes[i%3].push({k:b.k,n:b.n}));
  return{grid,lanes,N,colors:Object.keys(cnt),total:list.reduce((a,b)=>a+b.n,0),d};
}

// ---------- layout ----------
const BX=30,BY=96,BW=480,cw=BW/(COLS+.5),ch=cw*2/Math.sqrt(3),rs=ch*.75,BH=(ROWS-1)*rs+ch;
const SY=640,LY=752;
const SSTEP=N=>N>5?74:88,slotXY=(i,N)=>[W/2-30+(i-(N-1)/2)*SSTEP(N),SY];
const laneXY=(l,j)=>[95+l*140,LY+j*60];

// ---------- game state ----------
let G=null,state='home',parts=[],floats=[],ai=null;
function mkMyst(g,w,l,vs){const S=new Set();if(w<16)return S;const R=rng(4242+w*61+l*19+(vs?7:0)),fr=.3+.06*(w-16);for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++)if(g[r][c]&&!exposedB(g,r,c)&&R()<fr)S.add(r*COLS+c);return S}
function mystCell(x,y){const R=cw*.56;ctx.save();ctx.beginPath();for(let i=0;i<6;i++){const an=Math.PI/6+i*Math.PI/3;ctx.lineTo(x+R*Math.cos(an),y+R*Math.sin(an))}ctx.closePath();ctx.fillStyle='#8f7fa8';ctx.fill();ctx.strokeStyle='rgba(255,255,255,.55)';ctx.lineWidth=1.2;ctx.stroke();ctx.fillStyle='#fff';ctx.font='bold '+Math.round(cw*.7)+'px Fredoka,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('?',x,y+1);ctx.restore()}
function startLevel(w,l,vs=false,ex={}){
  const lv=makeLevel(w,l,vs);if(typeof track==='function')track(vs?'duel_start':'level_start',{world:w+1,level:l+1,lv:(w+1)+'-'+(l+1),online:ex.online?1:0,daily:ex.daily?1:0});
  G={w,l,vs,grid0:cloneG(lv.grid),grid:lv.grid,lanes:lv.lanes,N:lv.N,slots:Array(lv.N).fill(null),total:lv.total,collected:0,score:0,moves:0,t0:performance.now(),tEnd:0,
     myst:mkMyst(lv.grid,w,l,vs),active:null,busy:false,maxSlots:0,powersUsed:0,cells:[],nectar:false,hint:-1,hintT:0,warned:false,bestCombo:0,done:false,preview:-1,prevSet:null,daily:!!ex.daily,ch:ex.ch||0};
  const world=WORLDS[w];img('fondo_'+world.id+'.jpg');img('mundo_'+world.id+'.webp');
  parts=[];floats=[];
  showScreen('game');music(vs?'musica_versus':(w%2?'musica_juego_2':'musica_juego_1'),.28);
  updPowers();
  if(vs&&!ex.online){const st={g:cloneG(lv.grid),lanes:lv.lanes.map(L=>L.map(b=>({...b}))),slots:Array(lv.N).fill(null)};
    const plan=[];if(!solveGreedy(lv.grid,lv.lanes,lv.N).ok)solveDFS(lv.grid,lv.lanes,lv.N,20000,plan);
    ai={st,plan,flash:0,collected:0,next:performance.now()+2600,period:Math.max(1500,3300-lv.d*1400),stuck:false,done:false};say('zumbot_reto')}
  else ai=null;
  if(ex.daily){const mx=w>=16?' Ojo: las celdas con ? esconden su color hasta quedar libres.':w>=12?' Ojo: la abeja arcoíris recoge 3 celdas libres de cualquier color.':w>=8?' Ojo: las celdas congeladas gastan 1 del número de la primera abeja que llega.':w>=4?' Ojo: los candados se abren al recoger la celda de la llave dorada.':'';showTip('Reto del día: el mismo panal para todos hoy. ¡Gánalo para llevarte 25 de miel!'+mx,'reina_mielita')}
  else if(ex.ch)showTip('Reto de tu amigo: haz más de '+ex.ch+' puntos en este panal.','reina_mielita');
  else if(w===0&&l===0&&!vs){showTip('Toca una abeja: vuela a recoger las celdas de su color que no tengan nada abajo (las que brillan con un círculo).','reina_mielita');if(!SV.seenTut)say('mielita_tutorial_1');setTimeout(()=>{if(G&&G.w===0&&G.l===0&&!G.moves){const st={g:cloneG(G.grid),lanes:G.lanes.map(L=>L.map(b=>({...b}))),slots:G.slots.map(s=>s&&{...s})};G.hint=pickGreedy(st);G.hintT=performance.now()+60000}},1200)}
  else if(w===0&&l===1&&!vs)showTip('El número de cada abeja es cuántas celdas puede llevar. Si le sobran, espera abajo.','reina_mielita');
  else if(w===0&&l===2&&!vs)showTip('Piensa antes de tocar: si mandas una abeja cuyo color está tapado, se queda esperando y ocupa un lugar. Mantén pulsada una abeja para ver qué celdas recogería.','reina_mielita');
  else if(w===4&&l===0&&!vs)showTip('¡Candados! Las celdas con candado no se pueden recoger hasta que una abeja agarre la celda de la llave dorada.','reina_mielita');
  else if(w===12&&l===0&&!vs)showTip('¡Abeja arcoíris! Recoge 3 celdas de cualquier color que estén libres. Úsala para destapar el color que te estorba.','reina_mielita');
  else if(w===16&&l===0&&!vs)showTip('¡Celdas misteriosas! Las celdas con signo de pregunta no muestran su color hasta que quedan libres. Planea con cuidado.','reina_mielita');
  else if(w===8&&l===0&&!vs)showTip('¡Celdas congeladas! La primera abeja de ese color que llega rompe el hielo y gasta 1 de su número. Después ya se puede recoger.','reina_mielita');
  else if(l===4&&!vs&&!ex.daily&&!ex.ch)showTip('🔥 ¡Nivel difícil! Es el jefe del mundo: piensa cada jugada y usa una pista si te atoras.','reina_mielita');
  else if(SV.pwNew&&!vs){const p=SV.pwNew;SV.pwNew=null;save();showTip('¡Poder nuevo! '+PW_NAME[p]+': '+PW_DESC[p]+'. Lo encuentras a la derecha.','reina_mielita_feliz')}
  else showTip(null);
}
function showTip(t,who){const e=$('tip');if(t){$('tipT').textContent=t;$('tipI').src='a/'+(who||'reina_mielita')+'.webp';e.classList.add('on')}else e.classList.remove('on')}
let toastT=0;function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>e.classList.remove('on'),1600)}

function launch(b,from){sfx.buzz();G.busy=true;G.active={...b,x:from[0],y:from[1],t:null,combo:0,face:1,any:G.nectar};if(G.nectar){G.nectar=false;updPowers()}}
function planSeq(g0,k,n,any){const g=cloneG(g0),S=[];let go=true;while(go&&n>0){go=false;for(let r=0;r<ROWS&&n>0;r++)for(let c=0;c<COLS&&n>0;c++){const v=g[r][c];if(mk(v,k)&&reach(g,r,c,any)){g[r][c]=crack(v);if(v.endsWith(KEY))unlockAll(g);n--;S.push([r,c]);go=true}}}return S}
function nextTarget(a){if(!a.seq)a.seq=planSeq(G.grid,a.k,a.n,a.any);const q=a.seq.shift();if(q){const[x,y]=cellXY(q[0],q[1]);return[q[0],q[1],x,y]}return null}
function nextTargetOld(a){let best=null,bd=1e9;
  for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++)if((G.grid[r][c]===a.k||G.grid[r][c]===a.k+ICE)&&reach(G.grid,r,c,a.any)){const[x,y]=cellXY(r,c),d=(x-a.x)**2+(y-a.y)**2;if(d<bd){bd=d;best=[r,c,x,y]}}
  return best}
function finishActive(){
  const a=G.active;G.active=null;
  if(a.combo>G.bestCombo)G.bestCombo=a.combo;
  if(a.n>0&&gone(G.grid,a.k)){floats.push({x:a.x,y:a.y-20,t:'¡Ya no hay de su color!',life:1.1});a.n=0}
  if(a.n<=0){sfx.done();const bonus=50;G.score+=bonus;floats.push({x:a.x,y:a.y-20,t:'+'+bonus,life:1});if(a.combo>=10&&!G.vs)say(a.combo>=15?'mielita_increible':'mielita_muy_bien',.9);afterMove();return}
  const i=G.slots.indexOf(null);if(i<0){G.lostBee={k:a.k,n:a.n};lose('slots');return}
  G.slots[i]={k:a.k,n:a.n,pop:1};sfx.slot();{const was=G.maxSlots<=Math.floor(G.N/2);G.maxSlots=Math.max(G.maxSlots,G.slots.filter(Boolean).length);if(was&&G.maxSlots>Math.floor(G.N/2)&&!G.vs&&!G.daily&&!G.ch)toast('Se fue una estrella: usaste más de '+Math.floor(G.N/2)+' lugares de espera')}
  if(G.slots.filter(Boolean).length===G.N-1&&!G.warned){G.warned=true;toast('¡Cuidado! Solo queda un lugar de espera');if(!G.vs&&G.N===5)say('mielita_tutorial_2',.9)}
  afterMove();
}
function afterMove(){
  G.busy=false;
  if(G.grid.every(r=>r.every(k=>!k))){G.done=true;floats.push({x:W/2,y:BY+BH/2,t:'¡Panal limpio!',life:1.3,big:1});for(let i=0;i<60;i++){const an=Math.random()*6.28,v=120+Math.random()*260;parts.push({x:W/2+(Math.random()-.5)*BW*.6,y:BY+BH*(.3+Math.random()*.4),vx:Math.cos(an)*v,vy:Math.sin(an)*v-120,life:1,k:Object.keys(COL)[i%10]})}sfx.done();vib(50);setTimeout(win,900);return}
  for(let i=0;i<G.N;i++){const s=G.slots[i];if(s&&gone(G.grid,s.k)){G.slots[i]=null;const[x,y]=slotXY(i,G.N);floats.push({x,y:y-30,t:'¡Libre!',life:1})}}
  for(let i=0;i<G.N;i++){const s=G.slots[i];if(s&&hasReach(G.grid,s.k)){G.slots[i]=null;launch(s,slotXY(i,G.N));return}}
  if(!G.lanes.some(L=>L.length)&&!G.slots.some(s=>s&&hasReach(G.grid,s.k)))lose('stuck');
}
function calcStars(){return 1+(G.maxSlots<=Math.floor(G.N/2)?1:0)+(G.powersUsed?0:1)}
function win(){
  if(state!=='play')return;$('rank').classList.remove('on');$('bAgain').style.display='';state='end';G.tEnd=performance.now();
  if(G.vs){endVs(true);return}
  const s=calcStars(),k=key(G.w,G.l),secs=Math.round((G.tEnd-G.t0)/1000);
  const timeBonus=Math.max(0,300-secs*3),freeBonus=(G.N-G.maxSlots)*100;G.score+=timeBonus+freeBonus;
  vib([40,60,40,60,90]);misAdd('wins',1);misAdd('stars',s);SV.wins=(SV.wins||0)+1;SV.bestCombo=Math.max(SV.bestCombo||0,G.bestCombo);if(s===3)SV.perfect=(SV.perfect||0)+1;
  track('level_win',{world:G.w+1,level:G.l+1,lv:(G.w+1)+'-'+(G.l+1),stars:s,secs,moves:G.moves,powers:G.powersUsed,daily:G.daily?1:0});G.stars=s;
  if(G.daily||G.ch){winSpecial(s,secs);return}
  const wasOpen={};for(const p in PW_UNLOCK)wasOpen[p]=pwOpen(p);
  const first=!SV.stars[k];const prevStars=SV.stars[k]||0;const prevBest=SV.best[k]||0;
  SV.stars[k]=Math.max(SV.stars[k]||0,s);SV.best[k]=Math.max(prevBest,G.score);
  const worldBonus=(first&&G.l===LV_PER-1)?30:0;const honey=(first?s*5+10:Math.max(2,(s-(prevStars||0))*5))+worldBonus;SV.honey+=honey;
  let gift='';for(const p in PW_UNLOCK)if(!wasOpen[p]&&pwOpen(p)){SV.pw[p]+=2;SV.pwNew=p;gift+=' ¡Ganaste un poder nuevo: '+PW_NAME[p]+' (x2)!'}
  if(!gift&&s===3&&first){const op=Object.keys(PW_UNLOCK).filter(pwOpen);if(op.length){const p=op[(G.w+G.l)%op.length];SV.pw[p]++;gift=' Regalo por 3 estrellas: +1 '+PW_NAME[p]+'.'}}
  SV.seenTut=true;save();
  duck(.05);
  const worldDone=G.l===LV_PER-1;
  setTimeout(()=>inGame()&&say(worldDone?'mielita_mundo_nuevo':'mielita_victoria'),1000);
  if(worldDone&&!G.vs&&(G.w===1||G.w===5)&&!(SV.rated||{})[G.w]){SV.rated=SV.rated||{};SV.rated[G.w]=1;save();setTimeout(askReview,3200)}
  $('winT').textContent=worldDone?(G.w===19?'¡Completaste la Colmena Real!':'¡Mundo completado!'):'¡Lo lograste!';
  showIl();
  $('winTbl').innerHTML=[['Puntos',G.score+(G.score>prevBest&&prevBest?' (¡récord!)':'')],['Movimientos',G.moves],['Tiempo',secs+' s'],['Mejor combo',G.bestCombo]].map(r=>'<span>'+r[0]+'</span><b>'+r[1]+'</b>').join('');
  $('winP').textContent=(s<3?(G.maxSlots>Math.floor(G.N/2)?'Estrella extra: usa máximo '+Math.floor(G.N/2)+' lugares de espera a la vez. ':'')+(G.powersUsed?'Estrella extra: gana sin poderes.':''):'¡Perfecto!')+gift;
  const nx=nextLevel(G.w,G.l);$('bNext').style.display=nx?'':'none';$('bNext').textContent=worldDone?'Siguiente mundo':'Siguiente';
  $('bShare').style.display='';
  setTimeout(()=>{$('win').classList.add('on');fanfare(s);celebrate(s,honey,gift?(gift.includes('nuevo')?'¡poder nuevo!':'+1 poder'):'')},650);
}
function celebrate(s,honey,gift){if(G){G.honeyWon=honey;G.doubled=false}$('bDouble').style.display=(AdM&&G&&!G.vs&&honey>0)?'':'none';const st=$('stars');st.className='stars';st.innerHTML='<span class="on">★</span>'.repeat(s)+'<span>★</span>'.repeat(3-s);void st.offsetWidth;st.classList.add('go','s'+s);
  const h=$('winT');h.classList.remove('party');void h.offsetWidth;h.classList.add('party');
  const rw=$('reward');rw.classList.remove('go');void rw.offsetWidth;rw.classList.add('go');$('rewS').textContent='de miel'+(gift?' · '+gift:'');
  let n=0;const t0=performance.now()+1100;const tick=()=>{const k=Math.min(1,Math.max(0,(performance.now()-t0)/700));const v=Math.round(honey*k);if(v!==n){n=v;sfx.pop(Math.min(20,v))}$('rewN').textContent='+'+v;if(k<1)requestAnimationFrame(tick);else{vib(30)}};$('rewN').textContent='+0';requestAnimationFrame(tick);
  for(let i=0;i<s;i++)setTimeout(()=>{sfx.pop(8+i*5);vib(25)},700+i*350);
  const cf=$('confetti');cf.innerHTML='';const nC=[14,34,70][Math.max(0,s-1)],cols=Object.values(COL);
  for(let i=0;i<nC;i++){const e=document.createElement('i');e.style.left=Math.random()*100+'%';e.style.background=cols[i%cols.length];e.style.animationDuration=(1.6+Math.random()*1.8)+'s';e.style.animationDelay=(Math.random()*(s===3?1.5:.8))+'s';e.style.transform='rotate('+Math.random()*360+'deg)';cf.appendChild(e)}}
function ilSrc(w,l){return 'a/il/'+WORLDS[w].id+'_'+(l%3+1)+'.webp'}
function showIl(){const e=$('reveal');e.classList.remove('il');void e.offsetWidth;e.classList.add('il');$('winPic').src=ilSrc(G.w,G.l);$('winPic').style.transform=G.l>=3?'scaleX(-1)':''}
function winSpecial(s,secs){
  let honey,title,msg='';
  if(G.daily){const t=todayStr(),first=SV.dailyDay!==t;honey=first?25:2;
    if(first){const y=dayStr(new Date(Date.now()-864e5));SV.dailyStreak=SV.dailyDay===y?(SV.dailyStreak||0)+1:1;SV.dailyDay=t}
    SV.dailyBest=SV.dailyBestDay===t?Math.max(SV.dailyBest||0,G.score):G.score;SV.dailyBestDay=t;
    title='¡Reto del día superado!';msg=first?'Racha de retos: '+SV.dailyStreak+' día'+(SV.dailyStreak>1?'s':'')+'. Mañana hay otro panal.':'Ya cobraste el premio de hoy. Tu mejor puntaje de hoy: '+SV.dailyBest+'.'}
  else{const beat=G.score>G.ch;honey=beat?10:2;title=beat?'¡Le ganaste a tu amigo!':'Ganaste el panal, pero…';
    msg=beat?'Hiciste '+G.score+' contra '+G.ch+'. Mándale la revancha.':'Te faltaron '+(G.ch-G.score+1)+' puntos para superar a tu amigo. ¡Inténtalo otra vez!'}
  SV.honey+=honey;SV.seenTut=true;save();duck(.05);setTimeout(()=>inGame()&&say('mielita_victoria'),1000);
  $('winT').textContent=title;showIl();
  $('winTbl').innerHTML=[['Puntos',G.score],['Movimientos',G.moves],['Tiempo',secs+' s']].map(r=>'<span>'+r[0]+'</span><b>'+r[1]+'</b>').join('');
  $('winP').textContent=msg;$('bNext').style.display='none';$('bShare').style.display='';if(G.daily)dailyRank(SV.dailyBest);
  setTimeout(()=>{$('win').classList.add('on');fanfare(s);celebrate(s,honey,'')},650);
}
function todayStr(){return dayStr(new Date())}
function dayStr(t){return t.getFullYear()+'-'+(t.getMonth()+1)+'-'+t.getDate()}
function dailyPick(){const t=new Date();let h=t.getFullYear()*372+t.getMonth()*31+t.getDate();h=(h*2654435761)>>>0;const C=[];for(let w=1;w<WORLDS.length;w++)for(let l=0;l<LV_PER;l++){const g=window.GEN&&window.GEN[w]&&window.GEN[w][l];if(g&&g.sk>=.25&&g.sk<=.7)C.push([w,l])}return C.length?C[h%C.length]:[1+h%10,(h>>>8)%5]}
// ---------- misiones ----------
const MIS=[{t:'Gana 3 niveles',k:'wins',n:3,r:15},{t:'Consigue 6 estrellas',k:'stars',n:6,r:20},{t:'Gánale un duelo a Zumbot',k:'vs',n:1,r:20}];
function misGet(){const t=todayStr();if(!SV.mis||SV.mis.day!==t)SV.mis={day:t,wins:0,stars:0,vs:0,cl:[0,0,0],bonus:0};return SV.mis}
function misAdd(k,n){const m=misGet();const before=MIS.map(x=>m[x.k]>=x.n);m[k]+=n;MIS.forEach((x,i)=>{if(!before[i]&&m[x.k]>=x.n)setTimeout(()=>toast('¡Misión cumplida: '+x.t+'! Cobra tu premio en Misiones'),2600)});save()}
function misReady(){const m=misGet();return MIS.some((x,i)=>!m.cl[i]&&m[x.k]>=x.n)||(!m.bonus&&m.cl.every(Boolean))}
function totStars(){let n=0;for(const k in SV.stars)n+=SV.stars[k]||0;return n}
function worldsDone(){let n=0;for(let w=0;w<WORLDS.length;w++){let ok=true;for(let l=0;l<LV_PER;l++)if(!SV.stars[key(w,l)])ok=false;if(ok)n++}return n}
const ACH=[{t:'Termina el mundo 1',v:worldsDone,n:1,r:30},{t:'Consigue 30 estrellas',v:totStars,n:30,r:40},{t:'Haz un combo de 20',v:()=>SV.bestCombo||0,n:20,r:40},
  {t:'Gana 3 duelos',v:()=>SV.vsWins||0,n:3,r:40},{t:'Racha de 3 retos del día',v:()=>SV.dailyStreak||0,n:3,r:50},{t:'Gana 10 niveles con 3 estrellas',v:()=>SV.perfect||0,n:10,r:60},
  {t:'Termina 5 mundos',v:worldsDone,n:5,r:100},{t:'Consigue 120 estrellas',v:totStars,n:120,r:120,av:7},{t:'Gana 20 duelos',v:()=>SV.vsWins||0,n:20,r:120,av:8},
  {t:'Racha de 7 retos del día',v:()=>SV.dailyStreak||0,n:7,r:150},{t:'Termina los 20 mundos',v:worldsDone,n:20,r:300,av:6}];
function achReady(){SV.ach=SV.ach||[];return ACH.some((a,i)=>!SV.ach[i]&&a.v()>=a.n)}
function renderAch(){SV.ach=SV.ach||[];$('achList').innerHTML=ACH.map((a,i)=>{const v=Math.min(a.v(),a.n),got=SV.ach[i];return '<div><span>'+a.t+(a.av?' <img src="a/avatar_'+a.av+'.webp" alt="avatar" style="height:2.6cqh;vertical-align:middle">':'')+'<br><small>'+v+'/'+a.n+'</small></span><progress max="'+a.n+'" value="'+v+'"></progress><button data-a="'+i+'"'+(got||v<a.n?' disabled':'')+'>'+(got?'Cobrado':'🍯'+a.r)+'</button></div>'}).join('')}
function renderMis(){renderAch();const m=misGet();$('misList').innerHTML=MIS.map((x,i)=>{const v=Math.min(m[x.k],x.n);return '<div><span>'+x.t+'<br><small>'+v+'/'+x.n+'</small></span><progress max="'+x.n+'" value="'+v+'"></progress><button data-m="'+i+'"'+(m.cl[i]||v<x.n?' disabled':'')+'>'+(m.cl[i]?'Cobrado':'🍯'+x.r)+'</button></div>'}).join('')+
  '<div><span><b>Premio por las tres</b></span><button data-m="b"'+(m.bonus||!m.cl.every(Boolean)?' disabled':'')+'>'+(m.bonus?'Cobrado':'🍯30')+'</button></div>'}
// ---------- album ----------
function albWon(w,b){for(let l=b;l<LV_PER;l+=3)if((SV.stars[key(w,l)]||0)>0)return true;return false}
function renderAlb(){SV.albPaid=SV.albPaid||[];let got=0,pay=0;
  $('albList').innerHTML=WORLDS.map((wd,w)=>{const ws=[0,1,2].map(b=>albWon(w,b));got+=ws.filter(Boolean).length;
    if(ws.every(Boolean)&&!SV.albPaid.includes(w)){SV.albPaid.push(w);pay+=50}
    return '<div class="aw"><h5>'+(w+1)+'. '+wd.name+' · '+ws.filter(Boolean).length+'/3'+(ws.every(Boolean)?' ✓':'')+'</h5><div class="ai">'+ws.map((o,b)=>'<img src="a/il/'+wd.id+'_'+(b+1)+'.webp" class="'+(o?'':'no')+'" alt="'+(o?wd.name:'Sin descubrir')+'" loading="lazy">').join('')+'</div></div>'}).join('');
  $('albP').textContent='Descubiertas: '+got+' de '+WORLDS.length*3+'. Completa un mundo del álbum y ganas 50 de miel.';
  if(pay){SV.honey+=pay;save();sfx.done();toast('¡Álbum: mundo completo! +'+pay+' miel')}}
// ---------- compartir / reto de amigo ----------
function shareText(){const st='⭐'.repeat(G.stars||0);const url=location.origin+location.pathname+'?r='+G.w+'.'+G.l+'.'+G.score;
  if(G.vs)return{t:'¡Le gané a Zumbot en Colmena! 🐝 ¿Tú puedes?',url:location.origin+location.pathname};
  return{t:(G.daily?'Superé el Reto del día de Colmena':'Terminé el nivel '+(G.w+1)+'-'+(G.l+1)+' de Colmena')+' con '+G.score+' puntos '+st+' 🐝 ¿Me superas en el mismo panal?',url}}
function shareCard(){const cv=document.createElement('canvas');cv.width=1080;cv.height=1350;const x=cv.getContext('2d');
  const gr=x.createLinearGradient(0,0,0,1350);gr.addColorStop(0,'#ffe27a');gr.addColorStop(1,'#ffb627');x.fillStyle=gr;x.fillRect(0,0,1080,1350);
  x.fillStyle='rgba(255,255,255,.18)';for(let i=0;i<40;i++){const hx=(i*173)%1080,hy=(i*311)%1350;x.beginPath();for(let k=0;k<6;k++){const an=Math.PI/6+k*Math.PI/3;x.lineTo(hx+38*Math.cos(an),hy+38*Math.sin(an))}x.fill()}
  const F='Fredoka,Arial Rounded MT Bold,sans-serif';x.textAlign='center';x.fillStyle='#6b3d12';x.font='bold 92px '+F;x.fillText('Colmena',540,130);
  const wd=WORLDS[G.w];x.font='600 44px '+F;x.fillText(G.vs?'¡Le gané a '+(ai&&ai.name||'Zumbot')+'!':G.daily?'Reto del día':(wd?wd.name:'')+' · nivel '+(G.w+1)+'-'+(G.l+1),540,200);
  x.fillStyle='#fff7e6';x.strokeStyle='#ffc928';x.lineWidth=10;x.beginPath();x.roundRect(90,240,900,800,40);x.fill();x.stroke();
  const g=G.grid0||G.grid,cW=840/(COLS+.5),cH=cW*2/Math.sqrt(3),rS=cH*.75,bh=(ROWS-1)*rS+cH,oy=240+(800-bh)/2;
  for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){const v=g[r][c];if(!v)continue;const cx=120+cW*(c+.5+(r%2?.5:0)),cy=oy+cH/2+r*rS;x.beginPath();for(let k=0;k<6;k++){const an=Math.PI/6+k*Math.PI/3;x.lineTo(cx+cH*.5*Math.cos(an),cy+cH*.5*Math.sin(an))}x.closePath();x.fillStyle=COL[bk(v)]||'#ccc';x.fill();x.strokeStyle='rgba(0,0,0,.12)';x.lineWidth=1.5;x.stroke()}
  x.fillStyle='#6b3d12';x.font='bold 76px '+F;x.fillText((G.vs?'':G.score+' puntos ')+'⭐'.repeat(G.vs?0:G.stars||0),540,1135);
  x.font='600 46px '+F;x.fillText('¿Me superas en el mismo panal? 🐝',540,1210);x.font='34px '+F;x.fillStyle='#8b5a2b';x.fillText('Toca el enlace para jugarlo',540,1275);
  return new Promise(res=>cv.toBlob(res,'image/png'))}
async function share(){const{t,url}=shareText();track('share',{lv:G?(G.w+1)+'-'+(G.l+1):'',vs:G&&G.vs?1:0});
  try{const b=await shareCard();const f=b&&new File([b],'colmena_reto.png',{type:'image/png'});if(f&&navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],text:t+' '+url});return}}catch(e){if(e&&e.name==='AbortError')return}
  if(navigator.share){navigator.share({text:t,url}).catch(()=>{})}else{window.open('https://wa.me/?text='+encodeURIComponent(t+' '+url),'_blank')}}
let pendingCh=null;(function(){const m=/[?&]r=(\d+)\.(\d+)\.(\d+)/.exec(location.search);if(m){const w=+m[1],l=+m[2],sc=+m[3];if(w<WORLDS.length&&l<LV_PER)pendingCh=[w,l,sc]}})();
function lose(why){if(G&&!G.tEnd)G.tEnd=performance.now();vib([140,80,140]);if(G&&!G.vs)track('level_lose',{world:G.w+1,level:G.l+1,lv:(G.w+1)+'-'+(G.l+1),why,collected:Math.round(100*G.collected/G.total),secs:Math.round((performance.now()-G.t0)/1000)});
  if(state!=='play')return;$('bRetry').textContent='Reintentar';$('bAgain').style.display='';state='end';sfx.bad();duck(.1);
  if(G.vs){endVs(false,why);return}
  say('jingle_derrota',.9);setTimeout(()=>inGame()&&say('mielita_derrota'),900);
  const pct=Math.round(100*G.collected/G.total),left=G.total-G.collected;$('near').style.display='';$('nearB').style.width='0';setTimeout(()=>$('nearB').style.width=pct+'%',50);
  $('nearT').textContent=left<=15?'¡Te faltaron solo '+left+' celdas!':'Llegaste al '+pct+'% del panal';
  $('bRevive').style.display=(G.revived||G.daily||G.ch)?'none':'';$('bReviveAd').style.display=(AdM&&!G.revived&&!G.daily&&!G.ch)?'':'none';$('bRevive').textContent='Revivir · 🍯'+CFG.revive_cost;
  $('loseT').textContent=left<=15?'¡Uy, por poquito!':'¡Ay, casi!';$('losePic').src='a/derrota.webp';
  $('loseP').textContent=why==='slots'?'Se llenaron los '+G.N+' lugares de espera. Piensa qué abeja mandar primero: las celdas solo se recogen desde abajo.':'Las abejas que quedan no alcanzan sus celdas.';
  setTimeout(()=>$('lose').classList.add('on'),600);
}
function endVs(playerWon,why){$('near').style.display='none';$('bRevive').style.display='none';$('bReviveAd').style.display='none';$('rank').classList.remove('on');track('duel_end',{won:playerWon?1:0,online:ai&&ai.online?1:0,why:why||''});
  const k='vs',on=ai&&ai.online,nm=on?ai.name:'Zumbot';$('bAgain').style.display=on?'none':'';$('bRetry').textContent=on?'Revancha':'Reintentar';if(on)netSend('end',playerWon?'win':'stuck',true);
  if(playerWon){SV.vsWins++;SV.honey+=10;misAdd('vs',1);G.stars=0;save();if(!on)setTimeout(()=>inGame()&&say('zumbot_pierde'),900);
    $('stars').innerHTML='';$('winT').textContent='¡Le ganaste a '+nm+'!';$('winPic').src=on?'a/avatar_'+ai.av+'.webp':'a/zumbot_triste.webp';
    $('winTbl').innerHTML=[['Tus puntos',G.score],['Tiempo',Math.round((G.tEnd-G.t0)/1000)+' s'],['Avance de '+nm,Math.round(100*ai.collected/G.total)+'%'],['Duelos ganados',SV.vsWins]].map(r=>'<span>'+r[0]+'</span><b>'+r[1]+'</b>').join('');
    $('winP').textContent='';$('bNext').style.display='';$('bNext').textContent='Revancha';$('reveal').classList.remove('il');$('winPic').style.transform='';$('bShare').style.display='';
    setTimeout(()=>{$('win').classList.add('on');fanfare(3);celebrate(3,10,'');$('stars').innerHTML=''},650)}
  else{say('jingle_derrota',.9);if(!on)setTimeout(()=>inGame()&&say('zumbot_gana'),900);
    $('loseT').textContent=why==='ai'?'¡'+nm+' terminó primero!':'¡Te trabaste!';$('losePic').src=on?'a/avatar_'+ai.av+'.webp':'a/zumbot_feliz.webp';
    $('loseP').textContent=why==='ai'?nm+' completó el panal antes que tú. ¡Pide la revancha!':'Se llenaron tus lugares de espera. '+nm+' sigue jugando…';
    setTimeout(()=>$('lose').classList.add('on'),600)}
}
function nextLevel(w,l){if(l<LV_PER-1)return[w,l+1];if(w<WORLDS.length-1)return[w+1,0];return null}

// ---------- AI (Zumbot) ----------
function aiStep(now){
  if(ai&&ai.online){if(ai.done||state!=='play')return;let moved=false;while(ai.q.length&&!ai.stuck){const l=ai.q.shift();if(!ai.st.lanes[l]||!ai.st.lanes[l].length)continue;if(!applyMove(ai.st,l)){ai.stuck=true;toast('¡'+ai.name+' se trabó!')}moved=true}
    if(moved){const after=ai.st.g.flat().filter(Boolean).length;ai.collected=G.total-after;ai.flash=now+500;if(after===0){ai.done=true;lose('ai')}}
    if(ai.oppWin&&!ai.done){ai.done=true;lose('ai');return}
    if(!ai.done&&!ai.stuck&&(ai.left||now-ai.last>120000)){ai.done=true;toast(ai.left?'¡'+ai.name+' se salió del duelo! Ganas tú.':'¡'+ai.name+' dejó de jugar! Ganas tú.');netSend('end','win',true);win()}return}
  if(!ai||ai.done||ai.stuck||state!=='play')return;
  if(now<ai.next)return;ai.next=now+ai.period*(.8+Math.random()*.4);
  const st=ai.st;const before=st.g.flat().filter(Boolean).length;
  if(ai.plan.length&&Math.random()<.06){ai.plan=[]}const l=ai.plan.length?ai.plan.shift():pickGreedy(st);if(l<0||!applyMove(st,l)){ai.stuck=true;toast('¡Zumbot se trabó!');return}
  const after=st.g.flat().filter(Boolean).length;ai.collected=G.total-after;ai.flash=now+500;sfx.buzz();
  if(before-after>=10&&Math.random()<.5)say('zumbot_combo',.8);
  if(after===0){ai.done=true;lose('ai')}
}

// ---------- powers ----------
function updPowers(){for(const[p,id]of [['pista','pPista'],['nectar','pNectar'],['humo','pHumo']]){const b=$(id),n=SV.pw[p]||0,s=b.querySelector('span');b.classList.toggle('lock',!pwOpen(p)||!!(G&&G.vs));s.textContent=n>0?n:'🍯'+PW_COST[p];s.className=n>0?'':'c';b.classList.toggle('act',p==='nectar'&&G&&G.nectar)}}
function usePower(p){
  if(state!=='play'||G.busy)return;
  const need=SV.pw[p]>0?0:PW_COST[p];if(need&&SV.honey<need){toast('Necesitas '+need+' de miel');return}
  if(p==='humo'&&!G.slots.some(Boolean)){toast('El humo regresa una abeja de la espera a la fila');return}
  if(p==='nectar'&&G.nectar){toast('El néctar ya está listo');return}
  if(need)SV.honey-=need;else SV.pw[p]--;G.powersUsed++;save();track('power_use',{power:p,paid:need?1:0,lv:(G.w+1)+'-'+(G.l+1)});sfx.power();
  if(p==='pista'){const st={g:cloneG(G.grid),lanes:G.lanes.map(L=>L.map(b=>({...b}))),slots:G.slots.map(s=>s&&{...s})};const pth=[];G.hint=solveDFS(G.grid,G.lanes,G.N,30000,pth,G.slots)&&pth.length?pth[0]:pickGreedy(st);G.hintT=performance.now()+3500;toast('Esta abeja es buena opción')}
  if(p==='nectar'){G.nectar=true;toast('La siguiente abeja alcanza celdas por cualquier lado')}
  if(p==='humo'){let bi=-1;for(let i=0;i<G.N;i++)if(G.slots[i]&&(bi<0||G.slots[i].n>G.slots[bi].n))bi=i;const b=G.slots[bi];G.slots[bi]=null;
    let li=0;for(let l=1;l<3;l++)if(G.lanes[l].length<G.lanes[li].length)li=l;G.lanes[li].push({k:b.k,n:b.n});toast('¡Fuera! La abeja regresó al final de una fila')}
  updPowers();
}

// ---------- input ----------
cv.addEventListener('pointerdown',e=>{
  if(state!=='play'||G.busy)return;const r=cv.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*W,y=(e.clientY-r.top)/r.height*H;
  for(let l=0;l<3;l++){if(!G.lanes[l].length)continue;const[bx,by]=laneXY(l,0);if(Math.abs(x-bx)<62&&Math.abs(y-by)<55){
    press={l,G,tm:setTimeout(()=>{if(press&&press.G===G&&G.lanes[l].length){G.preview=l;G.prevSet=previewSet(G.lanes[l][0]);press.shown=true}},380)};return}}
});
let press=null;
function previewSet(b){const g2=cloneG(G.grid);const got=collectInstant(g2,b.k,b.n,G.nectar);const S=[];for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++)if(G.grid[r][c]!==g2[r][c])S.push([r,c]);return{S,got,n:b.n}}
function pressEnd(fire){if(!press)return;clearTimeout(press.tm);const p=press;press=null;if(G&&p.G===G){const shown=p.shown;G.preview=-1;G.prevSet=null;
  if(fire&&!shown&&state==='play'&&!G.busy&&G.lanes[p.l].length){const[bx,by]=laneXY(p.l,0);const b=G.lanes[p.l].shift();if(!G.moves&&!G.vs)G.t0=performance.now();G.moves++;G.hint=-1;showTip(null);launch(b,[bx,by]);if(ai&&ai.online)netSend('moves',p.l)}}}
cv.addEventListener('pointerup',()=>pressEnd(true));cv.addEventListener('pointercancel',()=>pressEnd(false));cv.addEventListener('pointerleave',()=>pressEnd(false));

// ---------- update ----------
function update(dt,now){
  if(!G)return;const a=G.active;
  if(a&&state==='play'){
    if(!a.t){const t=a.n>0?nextTarget(a):null;if(!t){if(a.n>0){const i=G.slots.indexOf(null);const p=i<0?[W/2,SY]:slotXY(i,G.N);a.tx=p[0];a.ty=p[1]}else{a.tx=a.x<W/2?-60:W+60;a.ty=a.y-140}a.t='end'}else a.t=t}
    const tx=a.t==='end'?a.tx:a.t[2],ty=a.t==='end'?a.ty:a.t[3]-10;
    const dx=tx-a.x,dy=ty-a.y,d=Math.hypot(dx,dy),sp=(a.t==='end'||a.combo<1?1000:880)*dt;
    if(Math.abs(dx)>1)a.face=dx<0?-1:1;
    if(d<=sp){a.x=tx;a.y=ty;
      if(a.t==='end')finishActive();
      else if(G.grid[a.t[0]][a.t[1]].endsWith(ICE)){const[r,c,x,y]=a.t;G.grid[r][c]=crack(G.grid[r][c]);a.n--;sfx.slot();vib(15);floats.push({x,y:y-14,t:'¡Crack!',life:.8});for(let i=0;i<9;i++){const an=Math.random()*6.28,v=50+Math.random()*110;parts.push({x,y,vx:Math.cos(an)*v,vy:Math.sin(an)*v-30,life:.6,k:'hielo'})}a.t=null}
      else{const[r,c,x,y]=a.t;const ck=bk(G.grid[r][c]);if(G.grid[r][c].endsWith(KEY)){unlockAll(G.grid);sfx.power();vib([30,40,30]);floats.push({x,y:y-18,t:'¡Candados abiertos!',life:1.4})}G.grid[r][c]='';a.n--;a.combo++;G.collected++;const pts=10+2*(a.combo-1);G.score+=pts;sfx.pop(a.combo);vib(a.combo>=5&&a.combo%5===0?35:9);
        G.cells.push({x,y,k:ck,life:1});if(a.combo>=5&&a.combo%5===0){floats.push({x,y:y-16,t:'¡Combo x'+a.combo+'!',life:1.4,big:1});if(a.combo>=10&&!SV.noVib)cv.animate([{transform:'translate(0,0)'},{transform:'translate(-5px,3px)'},{transform:'translate(4px,-3px)'},{transform:'translate(-2px,2px)'},{transform:'translate(0,0)'}],{duration:260});for(let i=0;i<14;i++){const an=Math.random()*6.28,v=90+Math.random()*160;parts.push({x,y,vx:Math.cos(an)*v,vy:Math.sin(an)*v-60,life:.8,k:['amarilla','rosa','celeste','verde'][i%4]})}}
        for(let i=0;i<7;i++){const an=Math.random()*6.28,v=60+Math.random()*120;parts.push({x,y,vx:Math.cos(an)*v,vy:Math.sin(an)*v-40,life:.6,k:ck})}
        a.t=null}
    }else{a.x+=dx/d*sp;a.y+=dy/d*sp}
  }
  for(const p of parts){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=260*dt;p.life-=dt}parts=parts.filter(p=>p.life>0);
  for(const f of floats){f.y-=40*dt;f.life-=dt}floats=floats.filter(f=>f.life>0);
  for(const c of G.cells)c.life-=dt*3.5;G.cells=G.cells.filter(c=>c.life>0);
  for(const s of G.slots)if(s&&s.pop>0)s.pop-=dt*3;
  aiStep(now);
}

// ---------- draw ----------
function iceCell(x,y){const R=cw*.56;ctx.save();ctx.beginPath();for(let i=0;i<6;i++){const an=Math.PI/6+i*Math.PI/3;ctx.lineTo(x+R*Math.cos(an),y+R*Math.sin(an))}ctx.closePath();ctx.fillStyle='rgba(205,240,255,.62)';ctx.fill();ctx.strokeStyle='rgba(255,255,255,.95)';ctx.lineWidth=1.6;ctx.stroke();ctx.beginPath();ctx.moveTo(x-R*.45,y-R*.3);ctx.lineTo(x+R*.1,y+R*.05);ctx.lineTo(x-R*.05,y+R*.45);ctx.moveTo(x+R*.1,y+R*.05);ctx.lineTo(x+R*.45,y-R*.2);ctx.stroke();ctx.restore()}
function lockCell(x,y){const s=cw*.5;ctx.save();ctx.fillStyle='rgba(60,35,15,.45)';ctx.beginPath();ctx.arc(x,y,s*.95,0,7);ctx.fill();ctx.strokeStyle='#ffd34d';ctx.lineWidth=2.4;ctx.beginPath();ctx.arc(x,y-s*.18,s*.28,Math.PI,0);ctx.stroke();ctx.fillStyle='#ffc928';ctx.strokeStyle='#8b5a2b';ctx.lineWidth=1.2;rr(x-s*.42,y-s*.18,s*.84,s*.62,s*.12);ctx.fill();ctx.stroke();ctx.fillStyle='#8b5a2b';ctx.beginPath();ctx.arc(x,y+s*.08,s*.1,0,7);ctx.fill();ctx.restore()}
function keyCell(x,y,now){const s=cw*.5,p=1+.08*Math.sin(now/180);ctx.save();ctx.translate(x,y);ctx.scale(p,p);ctx.rotate(-.6);ctx.shadowColor='#fff27a';ctx.shadowBlur=10;ctx.fillStyle='#ffd34d';ctx.strokeStyle='#8b5a2b';ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(-s*.32,0,s*.26,0,7);ctx.fill();ctx.stroke();ctx.fillRect(-s*.1,-s*.08,s*.62,s*.16);ctx.strokeRect(-s*.1,-s*.08,s*.62,s*.16);ctx.fillRect(s*.3,0,s*.1,s*.24);ctx.fillRect(s*.44,0,s*.08,s*.18);ctx.fillStyle='#8b5a2b';ctx.beginPath();ctx.arc(-s*.32,0,s*.09,0,7);ctx.fill();ctx.restore()}
function rr(x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r)}
function txt(t,x,y,size,fill='#fff',align='left',stroke='#6b3d1f'){ctx.font='700 '+size+'px Fredoka,sans-serif';ctx.textAlign=align;ctx.textBaseline='middle';ctx.lineWidth=Math.max(3,size/5);ctx.strokeStyle=stroke;ctx.lineJoin='round';ctx.strokeText(t,x,y);ctx.fillStyle=fill;ctx.fillText(t,x,y)}
function badge(x,y,n,s=1){ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.fillStyle='#fff';ctx.strokeStyle='#6b3d1f';ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,15,0,7);ctx.fill();ctx.stroke();ctx.fillStyle='#6b3d1f';ctx.font='700 17px Fredoka,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(n,0,1);ctx.restore()}
function bee(k,x,y,size,face=1,bob=0,glow=false){const rb=k===RB,im=IMG['abeja_'+(rb?'amarilla':k)+'.webp'];ctx.save();if(rb){ctx.filter='hue-rotate('+Math.round(performance.now()/6%360)+'deg) saturate(1.6)';glow=true}ctx.translate(x,y+Math.sin(bob)*3);ctx.scale(face,1);if(glow){ctx.shadowColor='#fff27a';ctx.shadowBlur=22}if(im&&im.complete)ctx.drawImage(im,-size/2,-size/2,size,size);ctx.restore();if(SV.cb&&CB_SYM[k]){ctx.save();ctx.font='bold '+Math.round(size*.32)+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=3;ctx.strokeStyle='rgba(60,30,10,.8)';ctx.strokeText(CB_SYM[k],x-size*.32,y-size*.3);ctx.fillStyle='#fff';ctx.fillText(CB_SYM[k],x-size*.32,y-size*.3);ctx.restore()}}
function shadeHex(x,y){const R=cw*.55;ctx.beginPath();for(let i=0;i<6;i++){const an=Math.PI/6+i*Math.PI/3;ctx.lineTo(x+R*Math.cos(an),y+R*Math.sin(an))}ctx.closePath();ctx.fillStyle='rgba(60,35,15,.16)';ctx.fill()}
function hex(im,x,y,w,a=1){const s=w/84*96;ctx.globalAlpha=a;if(im&&im.complete)ctx.drawImage(im,x-s/2,y-s/2,s,s);ctx.globalAlpha=1}
function fmtT(ms){const s=Math.max(0,Math.floor(ms/1000));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
function draw(now){
  ctx.clearRect(0,0,W,H);
  if(state==='home'||state==='map'||!G)return;
  const any=(G.active&&G.active.any)||G.nectar;
  const bkey=G.grid.map(r=>r.join(',')).join('|')+any+state+(G.myst?G.myst.size:0)+SV.cb+cv.width+'x'+cv.height+imgVer+G.w;
  if(!BC||BC.key!==bkey){BC=BC||document.createElement('canvas');if(BC.width!==cv.width||BC.height!==cv.height){BC.width=cv.width;BC.height=cv.height}BC.key=bkey;const main=ctx;ctx=BC.getContext('2d');ctx.setTransform(cv.width/W,0,0,cv.height/H,0,0);ctx.clearRect(0,0,W,H);
  const world=WORLDS[G.w],f=IMG['fondo_'+world.id+'.jpg'];
  if(f&&f.complete)ctx.drawImage(f,0,0,W,H);else{ctx.fillStyle='#8fd6f7';ctx.fillRect(0,0,W,H)}
  // board
  ctx.fillStyle='rgba(255,247,230,.8)';rr(BX-14,BY-12,BW+28,BH+24,26);ctx.fill();ctx.strokeStyle='#ffc928';ctx.lineWidth=6;ctx.stroke();
  for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){const v=G.grid[r][c];if(!v)continue;const k=bk(v);const[x,y]=cellXY(r,c);const ok=reach(G.grid,r,c,any);
    if(G.myst&&G.myst.has(r*COLS+c)){if(exposedB(G.grid,r,c)){G.myst.delete(r*COLS+c);for(let i=0;i<6;i++){const an=Math.random()*6.28,v=40+Math.random()*80;parts.push({x,y,vx:Math.cos(an)*v,vy:Math.sin(an)*v-30,life:.5,k})}}else{mystCell(x,y);continue}}
    hex(IMG['celda_'+k+'.webp'],x,y,cw+1,1);if(!ok)shadeHex(x,y);cbMark(k,x,y);if(v.endsWith(ICE))iceCell(x,y);else if(v.endsWith(LOCK))lockCell(x,y);if(ok&&state==='play'&&!v.endsWith(LOCK)){ctx.strokeStyle='rgba(255,255,255,.9)';ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(x,y,cw*.17,0,7);ctx.stroke()}}
  ctx=main}
  ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(BC,0,0);ctx.restore();
  for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){const v=G.grid[r][c];if(v&&v.endsWith(KEY)&&!(G.myst&&G.myst.has(r*COLS+c))){const[x,y]=cellXY(r,c);keyCell(x,y,now)}}
  if(G.prevSet){const P=G.prevSet,pulse=.6+.4*Math.sin(now/120);ctx.fillStyle='rgba(60,30,10,.35)';rr(BX-14,BY-12,BW+28,BH+24,26);ctx.fill();
    for(const[r,c]of P.S){const[x,y]=cellXY(r,c);hex(IMG['celda_'+(bk(G.grid[r][c])||G.lanes[G.preview][0].k)+'.webp'],x,y,(cw+1)*(1+.12*pulse),1);ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y,cw*.3,0,7);ctx.stroke()}
    txt(P.got?'Recogería '+P.got+' de '+P.n+(P.got<P.n?' · '+(P.n-P.got)+' a esperar':''):'No alcanza ninguna: se iría a esperar',W/2,BY+BH+18,19,'#fff')}
  for(const c of G.cells){const s=c.life;hex(IMG['celda_'+c.k+'.webp'],c.x,c.y,(cw+1)*(.4+.6*s)*(1+.25*(1-s)),s)}
  for(const p of parts){ctx.globalAlpha=Math.max(0,p.life/.6);ctx.fillStyle=p.k==='hielo'?'#dff6ff':COL[p.k];ctx.beginPath();ctx.arc(p.x,p.y,4.5,0,7);ctx.fill()}ctx.globalAlpha=1;
  // header
  const mi=IMG['mundo_'+WORLDS[G.w].id+'.webp'];if(mi&&mi.complete)ctx.drawImage(mi,74,10,54,54);
  txt(G.vs?(ai&&ai.online?'Tú vs '+ai.name:'Contra Zumbot'):'Nivel '+(G.w+1)+'-'+(G.l+1),134,22,20);
  const el=(!G.moves&&!G.vs)?0:state==='play'?now-G.t0:G.tEnd-G.t0;
  const pills=G.vs?[['Puntos',G.score],['Tiempo',fmtT(el)]]:[['Puntos',G.score],['Mov.',G.moves],['Tiempo',fmtT(el)]];let px=134;
  for(const[lb,v]of pills){const w2=lb==='Puntos'?84:62;ctx.fillStyle='rgba(255,247,230,.92)';rr(px,40,w2,30,12);ctx.fill();ctx.strokeStyle='#e0a321';ctx.lineWidth=2;ctx.stroke();
    ctx.fillStyle='#a06a2c';ctx.font='600 9px Fredoka,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(lb.toUpperCase(),px+w2/2,48);
    ctx.fillStyle='#6b3d1f';ctx.font='700 15px Fredoka,sans-serif';ctx.fillText(v,px+w2/2,61);px+=w2+6}
  if(!G.vs&&!G.daily&&!G.ch){const half=Math.floor(G.N/2),c2=G.maxSlots<=half,c3=!G.powersUsed,now2=G.slots.filter(Boolean).length;
    const it=[['Vacía el panal',true],['Máx. '+half+' en espera ('+Math.min(now2,9)+'/'+half+')',c2],['Sin poderes',c3]];
    ctx.font='700 11px Fredoka,sans-serif';const ws=it.map(t=>ctx.measureText(t[0]).width+20);const tot=ws.reduce((x,y)=>x+y,0)+12;let sx=W/2-tot/2;
    ctx.fillStyle='rgba(60,35,15,.55)';rr(sx-8,75,tot+2,18,9);ctx.fill();
    it.forEach(([t,ok],i)=>{ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillStyle=ok?'#ffd84d':'rgba(255,255,255,.35)';ctx.font='700 12px Fredoka,sans-serif';ctx.fillText('★',sx,84.5);
      ctx.font='700 11px Fredoka,sans-serif';ctx.fillStyle=ok?'#fff':'rgba(255,255,255,.45)';ctx.fillText(t,sx+13,84.5);if(!ok){ctx.strokeStyle='rgba(255,255,255,.6)';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(sx+12,84.5);ctx.lineTo(sx+13+ctx.measureText(t).width,84.5);ctx.stroke()}sx+=ws[i]+6})}
  // progress bars
  if(G.vs&&ai){
    const zi=ai.online?img('avatar_'+ai.av+'.webp'):IMG['zumbot.webp'];ctx.fillStyle='rgba(255,247,230,.92)';rr(294,10,176,58,14);ctx.fill();ctx.strokeStyle='#e0a321';ctx.lineWidth=2;ctx.stroke();
    ctx.fillStyle='rgba(107,61,31,.45)';rr(330,18,130,14,7);ctx.fill();ctx.fillStyle='#ffc928';rr(330,18,130*G.collected/G.total,14,7);ctx.fill();
    ctx.fillStyle='rgba(107,61,31,.45)';rr(330,46,130,14,7);ctx.fill();ctx.fillStyle=ai.stuck?'#aaa':'#5bc0f0';rr(330,46,130*ai.collected/G.total,14,7);ctx.fill();
    {const pa=img('avatar_'+(SV.av||1)+'.webp');if(pa.complete)ctx.drawImage(pa,300,12,26,26);else txt('Tú',324,25,13,'#6b3d1f','right','#fff')}if(zi.complete)ctx.drawImage(zi,300,40,26,26);
    // Zumbot's own panal, live
    const zx=426,zy=588,zw=110,zh=146;ctx.fillStyle='rgba(255,247,230,.95)';rr(zx,zy,zw,zh,16);ctx.fill();ctx.strokeStyle='#5bc0f0';ctx.lineWidth=3;ctx.stroke();
    const ahead=ai.collected>G.collected+5,behind=ai.stuck||ai.collected+5<G.collected;
    const face=ai.online?img('avatar_'+ai.av+'.webp'):IMG[ahead?'zumbot_feliz.webp':behind?'zumbot_triste.webp':'zumbot.webp']||img(ahead?'zumbot_feliz.webp':behind?'zumbot_triste.webp':'zumbot.webp');
    const bounce=now<ai.flash?Math.sin(now/40)*3:0;if(face.complete)ctx.drawImage(face,zx+4,zy+4+bounce,46,46);
    txt((ai.name||'Zumbot').slice(0,11),zx+52,zy+18,13,'#2a6fb5','left','#fff');txt(Math.round(100*ai.collected/G.total)+'%',zx+52,zy+38,16,'#6b3d1f','left','#fff');
    const mc=7,mr=mc*Math.sqrt(3)/2*.98,ox=zx+(zw-13.5*mc)/2,oy=zy+56;
    for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){const k=ai.st.g[r][c];const x=ox+mc*(c+.5+(r%2?.5:0)),y=oy+mr*(r+.5);
      ctx.fillStyle=k?COL[bk(k)]:'rgba(107,61,31,.08)';ctx.beginPath();ctx.arc(x,y,mc*.46,0,7);ctx.fill()}
    if(ai.stuck)txt('¡Se trabó!',zx+zw/2,zy+zh-14,14,'#fff','center','#c0392b');
  }else{ctx.fillStyle='rgba(107,61,31,.4)';rr(BX,BY+BH+16,BW,10,5);ctx.fill();ctx.fillStyle='#ffc928';rr(BX,BY+BH+16,BW*G.collected/G.total,10,5);ctx.fill()}
  // slots
  const sw=G.N*SSTEP(G.N)+12,hs=G.N>5?64:72;ctx.fillStyle='rgba(107,61,31,.55)';rr(W/2-30-sw/2,SY-46,sw,92,30);ctx.fill();
  for(let i=0;i<G.N;i++){const[x,y]=slotXY(i,G.N);hex(IMG['celda_vacia.webp'],x,y,hs,.9);const s=G.slots[i];
    if(s){const sc=1+Math.max(0,s.pop)*.3;bee(s.k,x,y-4,(hs-8)*sc,1,now/300+i);badge(x+24,y+24,s.n,.9)}}
  // lanes
  for(let l=0;l<3;l++){const L=G.lanes[l];
    for(let j=Math.min(L.length,3)-1;j>=0;j--){const[x,y]=laneXY(l,j);const b=L[j],sz=j?66-j*8:100;
      if(!j){ctx.fillStyle='rgba(255,247,230,.9)';ctx.beginPath();ctx.ellipse(x,y+40,46,11,0,0,7);ctx.fill()}
      ctx.globalAlpha=j?.8:1;bee(b.k,x,y-(j?0:8),sz,1,j?0:now/260+l,!j&&G.nectar);ctx.globalAlpha=1;badge(x+(j?21:35),y+(j?13:25),b.n,j?.75:1.05)}
    if(L.length>3){const[x,y]=laneXY(l,3);txt('+'+(L.length-3),x,y-12,16,'#fff','center')}
    if(L.length&&state==='play'&&!G.busy){const ok=hasReach(G.grid,L[0].k,G.nectar);const[x,y]=laneXY(l,0);
      if(G.hint===l&&now<G.hintT){const p=(Math.sin(now/120)+1)/2;txt('▼',x,y-72-p*8,30,'#fff27a','center');if(G.w===0&&G.l===0&&!G.moves)txt('👆',x+34,y+58+p*10,44,'#fff','center')}
      if(ok){const p=(Math.sin(now/220)+1)/2;ctx.strokeStyle='rgba(255,255,255,'+(.35+.5*p)+')';ctx.lineWidth=4;ctx.beginPath();ctx.arc(x,y-6,54+p*4,0,7);ctx.stroke()}}
  }
  const a=G.active;if(a){bee(a.k,a.x,a.y,62,a.face,now/90,a.any);badge(a.x+22,a.y+20,Math.max(a.n,0),.85)}
  for(const f2 of floats){ctx.globalAlpha=Math.min(1,f2.life*2);txt(f2.t,f2.x,f2.y,f2.big?Math.round(30+10*Math.max(0,f2.life-1)):20,f2.big?'#ffffff':'#fff27a','center');ctx.globalAlpha=1}
}

// ---------- screens ----------
function showScreen(s){hush();
  state=s==='game'?'play':s;
  $('home').classList.toggle('on',s==='home');$('map').classList.toggle('on',s==='map');$('hud').classList.toggle('on',s==='game');
  for(const o of ['win','lose','shop','vsIntro','prof','mis','alb'])$(o).classList.remove('on');
  if(s!=='game'){showTip(null);G=null;if(ai&&ai.online)netLeave();ai=null}
  if(s==='map')renderMap();if(s==='home')updChip();
  if(s==='home'||s==='map')music('musica_menu',.3);
  $('bd').style.backgroundImage=s==='home'?'url(a/portada.jpg)':s==='game'&&G?'url(a/fondo_'+WORLDS[G.w].id+'.jpg)':'linear-gradient(#8fd6f7,#bfe9a8 60%,#7cc95a)';
}
function nodesDone(w){for(let l=0;l<LV_PER;l++)if(!SV.stars[key(w,l)])return false;return true}
function renderMap(){
  $('mStars').textContent='★ '+totalStars()+'/'+WORLDS.length*LV_PER*3;$('mHoney').textContent=SV.honey;
  let cur=null;
  $('worlds').innerHTML=WORLDS.map((wd,w)=>{
    const open=unlocked(w,0);let st=0;
    const nodes=Array.from({length:LV_PER},(_,l)=>{const s=SV.stars[key(w,l)]||0;st+=s;const u=unlocked(w,l);if(u&&!s&&!cur)cur=key(w,l);
      return '<button class="node'+(u?'':' lock')+(cur===key(w,l)&&!s?' cur':'')+'" data-w="'+w+'" data-l="'+l+'" aria-label="Nivel '+(w+1)+'-'+(l+1)+'">'+(cur===key(w,l)&&!s?'<i class="me"></i>':'')+(u?(l+1):'·')+'<span class="st">'+(u?'<b>'+'★'.repeat(s)+'</b>'+'☆'.repeat(3-s):'')+'</span></button>'}).join('');
    const done=st>0&&nodesDone(w);return '<div class="world'+(open?'':' locked')+(done?' done':'')+'" id="wd'+w+'" style="background-image:url(a/fondo_'+wd.id+'.jpg);animation-delay:'+Math.min(w,8)*.04+'s"><img class="ic" src="a/mundo_'+wd.id+'.webp" alt=""><h3>'+(w+1)+'. '+wd.name+'</h3><div class="meta">'+DIFF[w]+' · '+wd.used.length+' colores · ★ '+st+'/15</div><div class="nodes">'+nodes+'</div><div class="prog"><i style="width:'+Math.round(st/15*100)+'%"></i></div></div>'}).join('');
  const c=document.querySelector('.node.cur');if(c)c.closest('.world').scrollIntoView({block:'center'});
}
$('worlds').addEventListener('click',e=>{const n=e.target.closest('.node');if(!n||n.classList.contains('lock'))return;sfx.tap();startLevel(+n.dataset.w,+n.dataset.l)});
let greeted=false;
function firstTouch(){unlockAudio();if(introOn())return;if(!curMusic&&(state==='home'||state==='map'))music('musica_menu',.3);if(curMusic&&curMusic.paused&&!SV.muted&&!SV.offMus&&!introOn())curMusic.play().then(()=>{['pointerup','touchend','click','keydown'].forEach(ev=>document.removeEventListener(ev,firstTouch,true))}).catch(()=>{});if(!greeted&&state==='home'){greeted=true;setTimeout(()=>say('mielita_bienvenida'),250)}}
['pointerup','touchend','click','keydown'].forEach(ev=>document.addEventListener(ev,firstTouch,true));
if(state==='home')music('musica_menu',.3);
// Racha diaria v0.29: premios que suben, cofres el día 3 y 7, un día de perdón por semana y cofre de bienvenida al volver.
const GIFT=[{h:10},{h:15},{h:20,c:1},{h:20},{h:25},{h:30},{h:40,c:2}];
function dnum(s){const p=String(s||'').split('-').map(Number);return p.length===3&&p[0]?Math.round(Date.UTC(p[0],p[1]-1,p[2])/864e5):null}
function chestLoot(big){const op=Object.keys(PW_UNLOCK).filter(pwOpen),L=[];const pk=()=>op.length?op[Math.floor(Math.random()*op.length)]:'pista';
  if(big){const h=30+5*Math.floor(Math.random()*5);L.push({h});(op.length?op:['pista']).forEach(p=>L.push({p,n:1}));L.push({p:pk(),n:1})}
  else{L.push({h:10+5*Math.floor(Math.random()*3)});L.push({p:pk(),n:1})}return L}
function giveLoot(L){for(const r of L){if(r.h)SV.honey+=r.h;if(r.p)SV.pw[r.p]=(SV.pw[r.p]||0)+r.n}}
function lootTxt(r){return r.h?'🍯 +'+r.h+' miel':(r.p==='pista'?'💡':r.p==='nectar'?'🌼':'💨')+' +'+r.n+' '+PW_NAME[r.p]}
function dailyReward(){const t=new Date(),today=t.getFullYear()+'-'+(t.getMonth()+1)+'-'+t.getDate();if(SV.lastDay===today)return;
  const gap=SV.lastDay?dnum(today)-dnum(SV.lastDay):null,had=SV.streakDays||0;let grace=false,back=false;
  let cont=gap===1;if(gap===2&&had>=2&&(!SV.graceT||Date.now()-SV.graceT>6*864e5)){cont=true;grace=true;SV.graceT=Date.now()}
  if(gap!=null&&gap>=3)back=true;const lost=!cont&&had>=3?had:0;
  SV.streak=cont?(SV.streak||0)%7+1:1;SV.streakDays=cont?had+1:1;SV.streakBest=Math.max(SV.streakBest||0,SV.streakDays);SV.lastDay=today;
  const G0=GIFT[SV.streak-1];let loot=[{h:G0.h}];if(G0.c)loot.push(...chestLoot(G0.c===2));if(back)loot.push({h:25},{p:'pista',n:1});
  {const M={};for(const r of loot){const k=r.h?'h':r.p;M[k]=M[k]?(r.h?{h:M[k].h+r.h}:{p:r.p,n:M[k].n+r.n}):{...r}};loot=Object.values(M)}giveLoot(loot);save();updChip();track('streak',{days:SV.streakDays,grace:grace?1:0,back:back?1:0,chest:G0.c||0});
  setTimeout(()=>showGift(loot,lost,grace,back,G0.c||back?1:0),500)}
function showGift(loot,lost,grace,back,chest){const n=SV.streakDays;
  $('giftT').textContent=back?'💛 ¡Te extrañamos!':n>1?'🔥 ¡Racha de '+n+' días!':'🎁 Regalo del día';
  $('giftP').textContent=back?'Mielita te guardó un cofre de bienvenida.'+(lost?' Tu mejor racha: '+(SV.streakBest||lost)+' días.':''):
    grace?'🛡️ Ayer no viniste, pero Mielita cuidó tu racha (una vez por semana).':
    lost?'Empieza una racha nueva: tu récord es de '+(SV.streakBest||lost)+' días.':
    GIFT[SV.streak-1].c?'¡Hoy toca cofre! Ábrelo para ver qué trae.':n>1?'Vuelve mañana: el día 3 y el día 7 hay cofre.':'Juega cada día y el regalo va creciendo. ¡El día 3 hay cofre!';
  $('giftDays').innerHTML=GIFT.map((g,i)=>'<div class="gd'+(i+1<SV.streak?' done':i+1===SV.streak?' today':'')+(i===6?' d7':'')+(g.c?' gc':'')+'">Día '+(i+1)+'<b>'+(i+1<SV.streak?'✓':g.c?(g.c===2?'🧰':'🎁'):'🍯'+g.h)+'</b>'+(g.c&&i+1>=SV.streak?'<span>'+(g.c===2?'cofre grande':'cofre')+'</span>':'')+'</div>').join('');
  const ch=$('chest'),rl=$('chestL');rl.innerHTML=loot.map(r=>'<div>'+lootTxt(r)+'</div>').join('');rl.classList.remove('on');ch.className='chest'+(chest?' on':'');ch.textContent=GIFT[SV.streak-1].c===2?'🧰':'🎁';
  $('giftDays').style.display=back?'none':'';
  if(!chest)rl.classList.add('on');
  $('bGift').dataset.st=chest?'open':'ok';$('bGift').textContent=chest?'¡Abrir cofre!':'¡Recoger +'+loot[0].h+' miel!';$('gift').classList.add('on');sfx.done&&sfx.done()}
function openChest(){const ch=$('chest');ch.classList.add('pop');vib([20,30,20,30,60]);sfx.slot&&sfx.slot();setTimeout(()=>{ch.textContent='✨';$('chestL').classList.add('on');sfx.done&&sfx.done();track('chest_open',{})},450);$('bGift').dataset.st='ok';$('bGift').textContent='¡Genial!'}
$('chest').onclick=()=>{if($('bGift').dataset.st==='open')openChest()};
$('bGift').onclick=()=>{if($('bGift').dataset.st==='open'){openChest();return}$('gift').classList.remove('on');vib([30,40,30]);updChip()};
setTimeout(()=>{if(state==='home'&&!$('intro').classList.contains('on'))dailyReward()},1400);
function askReview(){try{const R=NATIVE&&Capacitor.Plugins&&Capacitor.Plugins.CapgoInAppReview;if(R&&R.requestReview){R.requestReview().catch(()=>{});track('review_ask',{})}}catch(e){}}
$('bPlay').onclick=()=>{unlockAudio();dailyReward();if(pendingCh){const c=pendingCh;pendingCh=null;greeted=true;startLevel(c[0],c[1],false,{ch:c[2]});return}showScreen('map');if(!greeted){greeted=true;say('mielita_bienvenida')}};
$('bDaily').onclick=()=>{unlockAudio();dailyReward();const[w,l]=dailyPick();startLevel(w,l,false,{daily:true})};
$('bMis').onclick=()=>{unlockAudio();renderMis();$('mis').classList.add('on')};$('bMisX').onclick=()=>{$('mis').classList.remove('on');updChip()};
$('achList').addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b||b.disabled)return;const i=+b.dataset.a,a=ACH[i];SV.ach=SV.ach||[];if(SV.ach[i]||a.v()<a.n)return;SV.ach[i]=1;SV.honey+=a.r;let m='¡Logro! +'+a.r+' miel';if(a.av&&!SV.avOwn.includes(a.av)){SV.avOwn.push(a.av);m+=' y un avatar nuevo'}save();sfx.done();vib([30,40,30]);toast(m);track('achievement',{id:i});renderMis();updChip()});
$('misList').addEventListener('click',e=>{const b=e.target.closest('[data-m]');if(!b||b.disabled)return;const m=misGet(),i=b.dataset.m;
  if(i==='b'){m.bonus=1;SV.honey+=30;toast('+30 miel: ¡misiones completas!')}else{m.cl[+i]=1;SV.honey+=MIS[+i].r;toast('+'+MIS[+i].r+' miel')}save();sfx.done();renderMis()});
$('bAlb').onclick=()=>{unlockAudio();renderAlb();$('alb').classList.add('on')};$('bAlbX').onclick=()=>{$('alb').classList.remove('on');updChip()};
$('bShare').onclick=share;
const CB_SYM={amarilla:'●',roja:'▲',azul:'■',celeste:'◆',verde:'✚',naranja:'★',morada:'♥',rosa:'✿',cafe:'▼',blanca:'○'};
function cbMark(k,x,y){if(!SV.cb||!CB_SYM[k])return;ctx.save();ctx.font='bold '+Math.round(cw*.5)+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=2.5;ctx.strokeStyle='rgba(60,30,10,.75)';ctx.strokeText(CB_SYM[k],x,y+1);ctx.fillStyle='#fff';ctx.fillText(CB_SYM[k],x,y+1);ctx.restore()}
const AV_PRICE=[0,0,100,100,100,250,250,500];
if(!SV.avOwn)SV.avOwn=[1,2];if(!SV.av)SV.av=1;if(!SV.name)SV.name='Jugador';
function updChip(){$('chipI').src='a/avatar_'+SV.av+'.webp';$('chipN').textContent=SV.name;$('chipH').textContent=SV.honey;$('chipS').textContent=(SV.streakDays||0)>1?'🔥'+SV.streakDays:'';$('dailyDot').classList.toggle('on',SV.dailyDay!==todayStr());$('misDot').classList.toggle('on',misReady()||achReady())}
function avGrid(el){el.innerHTML=AV_PRICE.map((p,i)=>{const n=i+1,own=SV.avOwn.includes(n);return '<button data-av="'+n+'" class="'+(SV.av===n?'sel':'')+(own?'':' no')+'"><img src="a/avatar_'+n+'.webp" alt="Avatar '+n+'">'+(own?(SV.av===n?'Puesto':'Usar'):'<i>🍯'+p+'</i>')+'</button>'}).join('')}
function buyAv(n){if(SV.avOwn.includes(n)){SV.av=n}else{const p=AV_PRICE[n-1];if(SV.honey<p){toast('Te faltan '+(p-SV.honey)+' de miel');return}SV.honey-=p;SV.avOwn.push(n);SV.av=n;sfx.done();toast('¡Nuevo avatar!')}save();renderShop();renderProf();updChip()}
const PRO_ID='pro_sin_anuncios';let proPrice='';
function natIAP(){return NATIVE&&Capacitor.Plugins&&Capacitor.Plugins.NativePurchases}
async function iapInit(){const P=natIAP();if(!P)return;try{const r=await P.getProducts({productIdentifiers:[PRO_ID],productType:'inapp'});const pr=r&&r.products&&r.products[0];if(pr){proPrice=pr.priceString||'';renderPro()}
  const h=await P.getPurchases({productType:'inapp'}).catch(()=>null);const own=h&&(h.purchases||[]).some(t=>(t.productIdentifier===PRO_ID||t.productId===PRO_ID)&&t.purchaseState!=='PENDING'&&t.purchaseState!==2);if(own&&!SV.pro){SV.pro=true;save()}renderPro()}catch(e){console.warn('iap',e)}}
function renderPro(){const b=$('proBox');if(!b)return;const show=!!natIAP();b.style.display=show?'':'none';$('bRestore').style.display=show&&!SV.pro?'':'none';
  if(SV.pro){$('bPro').textContent='¡Ya eres PRO!';$('bPro').disabled=true;$('proTxt').textContent='Gracias por apoyar a Colmena 💛'}else{$('bPro').disabled=false;$('bPro').textContent=proPrice?'Comprar · '+proPrice:'Comprar'}}
async function buyPro(){const P=natIAP();if(!P||SV.pro)return;try{const t=await P.purchaseProduct({productIdentifier:PRO_ID,productType:'inapp',quantity:1});if(t&&(t.purchaseState==='PENDING'||t.purchaseState===2)){toast('Tu pago está pendiente; se activará al confirmarse');return}
    SV.pro=true;SV.honey+=300;save();updChip();track('pro_buy',{});try{AdM&&AdM.hideBanner&&AdM.hideBanner()}catch(e){}sfx.power();toast('¡Ya eres PRO! Sin anuncios + 300 de miel');renderShop()}
  catch(e){const m=String((e&&(e.code||e.message))||e);if(/cancel/i.test(m))return;toast('No se pudo completar la compra')}}
async function restorePro(){const P=natIAP();if(!P)return;try{await P.restorePurchases();}catch(e){}await iapInit();toast(SV.pro?'Compra restaurada: eres PRO':'No encontramos compras en esta cuenta');renderShop()}
function renderShop(){renderPro();$('shopHoney').textContent=SV.honey;$('shopPw').innerHTML=['pista','nectar','humo'].map(p=>'<button data-pw="'+p+'"><img src="a/icono_'+p+'.webp" alt="">'+PW_NAME[p]+' (tienes '+(SV.pw[p]||0)+')<i>🍯'+PW_COST[p]+'</i></button>').join('');avGrid($('shopAv'))}
function renderProf(){$('optVib').checked=!SV.noVib;$('optCb').checked=!!SV.cb;$('profPic').src='a/avatar_'+SV.av+'.webp';$('profName').value=SV.name;avGrid($('profAv'));renderAcct()}
$('shopPw').addEventListener('click',e=>{const b=e.target.closest('[data-pw]');if(!b)return;const p=b.dataset.pw;if(SV.honey<PW_COST[p]){toast('Te faltan '+(PW_COST[p]-SV.honey)+' de miel');return}SV.honey-=PW_COST[p];SV.pw[p]=(SV.pw[p]||0)+1;save();sfx.power();renderShop();updChip()});
for(const id of ['shopAv','profAv'])$(id).addEventListener('click',e=>{const b=e.target.closest('[data-av]');if(b)buyAv(+b.dataset.av)});
$('bPro').onclick=buyPro;$('bRestore').onclick=restorePro;setTimeout(iapInit,2500);
$('bShop').onclick=()=>{unlockAudio();renderShop();$('shop').classList.add('on')};$('bShopX').onclick=()=>{$('shop').classList.remove('on');updChip();if(state==='map')renderMap()};
$('chip').onclick=()=>{unlockAudio();renderProf();$('prof').classList.add('on')};
$('optVib').onchange=e=>{SV.noVib=!e.target.checked;document.body.classList.toggle('novib',!!SV.noVib);save();vib(30)};document.body.classList.toggle('novib',!!SV.noVib);$('optCb').onchange=e=>{SV.cb=e.target.checked;save()};
$('bDelAcct').onclick=delAccount;
let wantOnline=false;
$('bProfX').onclick=()=>{const nm=$('profName').value.replace(/[<>&"]/g,'').trim().slice(0,14);if(wantOnline&&(nm.length<3||/^jugador$/i.test(nm))){toast('Escribe un apodo de al menos 3 letras');$('profName').focus();return}SV.name=nm||'Jugador';save();updChip();$('prof').classList.remove('on');$('profHint').style.display='none';if(wantOnline){wantOnline=false;findMatch()}};
if(!SV.seen09){SV.seen09=1;save();setTimeout(()=>toast('Nuevo: Reto del día, Misiones y Álbum'),900)}
updChip();if(pendingCh)setTimeout(()=>toast('¡Un amigo te retó! Toca Jugar para aceptar'),600);
function maxWorld(){let m=0;for(let w=0;w<WORLDS.length;w++)if(unlocked(w,0))m=w;return m}
let vsPick=null;
$('bVs').onclick=()=>{unlockAudio();const m=maxWorld();const w=Math.floor(Math.random()*(m+1));vsPick=[w,Math.floor(Math.random()*3)];
  $('vsP').textContent='Panal: '+WORLDS[w].name+'. Los dos tienen el mismo panal y las mismas abejas. Gana quien lo termine primero.';$('vsIntro').classList.add('on');music('musica_versus',.3)};
$('bVsGo').onclick=()=>startLevel(vsPick[0],vsPick[1],true);$('bVsX').onclick=()=>showScreen('home');
$('mBack').onclick=()=>showScreen('home');$('mMute').onclick=openSet;$('hSet').onclick=openSet;
const BACK=()=>G&&(G.vs||G.daily||G.ch)?'home':'map';
const midGame=()=>G&&state==='play'&&!G.done&&G.moves>0;
$('gBack').onclick=async()=>{if(midGame()&&!(await ask(G.vs?'¿Salir del duelo?':'¿Salir del nivel?',G.vs?'Si sales, pierdes este duelo.':'Perderás el avance de este panal.','Salir')))return;showScreen(BACK())};
const EX=()=>({daily:G.daily,ch:G.ch});
$('gRe').onclick=async()=>{if(!G)return;if(midGame()&&!(await ask('¿Reiniciar el nivel?','Empiezas este panal desde cero.','Reiniciar')))return;startLevel(G.w,G.l,G.vs,EX())};
$('bAgain').onclick=async()=>{if(!G.vs)await maybeInterstitial();startLevel(G.w,G.l,G.vs,EX())};$('bRetry').onclick=()=>{if(ai&&ai.online){findMatch();return}startLevel(G.w,G.l,G.vs,EX())};
// ---------- anuncios (solo en la app de Android) ----------
const NATIVE=!!(window.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform()),AdM=NATIVE&&Capacitor.Plugins&&Capacitor.Plugins.AdMob;
const AD_ID=window.AD_IDS||{inter:'ca-app-pub-3940256099942544/1033173712',reward:'ca-app-pub-3940256099942544/5224354917',test:true};
let adReady=false,lastAd=Date.now();
async function adInit(){if(!AdM)return;try{await AdM.initialize({initializeForTesting:!!AD_ID.test,tagForChildDirectedTreatment:false,tagForUnderAgeOfConsent:false,maxAdContentRating:'General'});adReady=true;
  try{const c=await AdM.requestConsentInfo();if(c&&c.isConsentFormAvailable&&c.status==='REQUIRED')await AdM.showConsentForm()}catch(e){}
  AdM.prepareInterstitial({adId:AD_ID.inter,isTesting:!!AD_ID.test}).catch(()=>{})}catch(e){}}
setTimeout(adInit,800);
async function maybeInterstitial(){if(!AdM||!adReady||SV.pro||!G||G.adCounted)return;G.adCounted=true;const idx=G?G.w*LV_PER+G.l:0;SV.winsSinceAd=(SV.winsSinceAd||0)+1;
  if(idx<CFG.ad_free_levels||SV.winsSinceAd<CFG.ad_every_wins||(Date.now()-lastAd)/1000<CFG.ad_min_secs)return;
  try{duck(0);await AdM.showInterstitial();SV.winsSinceAd=0;lastAd=Date.now();save();track('ad_inter',{})}catch(e){}finally{AdM.prepareInterstitial({adId:AD_ID.inter,isTesting:!!AD_ID.test}).catch(()=>{})}}
function showRewarded(){return new Promise(async res=>{if(!AdM||!adReady){res(false);return}let got=false;const hs=[];
  try{hs.push(await AdM.addListener('onRewardedVideoAdReward',()=>{got=true}));hs.push(await AdM.addListener('onRewardedVideoAdDismissed',()=>{for(const h of hs)h.remove&&h.remove();res(got)}));
    await AdM.prepareRewardVideoAd({adId:AD_ID.reward,isTesting:!!AD_ID.test});duck(0);await AdM.showRewardVideoAd()}catch(e){for(const h of hs)h.remove&&h.remove();toast('No hay anuncio disponible ahorita');res(false)}})}
$('bNext').onclick=async()=>{if(G.vs){if(ai&&ai.online){findMatch();return}$('bVs').onclick();return}const n=nextLevel(G.w,G.l);if(!n)return;await maybeInterstitial();startLevel(n[0],n[1])};
$('bRevive').onclick=()=>{if(!G||G.vs||G.revived)return;const RC=CFG.revive_cost;if(SV.honey<RC){toast('Te faltan '+(RC-SV.honey)+' de miel. Gana niveles o cumple misiones.');return}
  SV.honey-=RC;doRevive('honey')};
$('bDouble').onclick=async()=>{if(!G||G.doubled||!G.honeyWon)return;if(await showRewarded()){G.doubled=true;SV.honey+=G.honeyWon;save();updChip();$('bDouble').style.display='none';$('rewN').textContent='+'+G.honeyWon*2;toast('¡Miel duplicada! +'+G.honeyWon);track('ad_double',{})}};
$('bReviveAd').onclick=async()=>{if(!G||G.vs||G.revived)return;if(await showRewarded())doRevive('ad')};
function doRevive(via){G.revived=true;G.powersUsed++;save();track('revive',{lv:(G.w+1)+'-'+(G.l+1),via});
  const S=G.slots.map((s,i)=>[s,i]).filter(x=>x[0]).sort((a,b)=>b[0].n-a[0].n).slice(0,2);
  for(const[s,i]of S){G.slots[i]=null;let li=0;for(let l=1;l<3;l++)if(G.lanes[l].length<G.lanes[li].length)li=l;G.lanes[li].push({k:s.k,n:s.n})}
  if(G.lostBee&&G.lostBee.n>0&&!gone(G.grid,G.lostBee.k)){let lj=0;for(let l=1;l<3;l++)if(G.lanes[l].length<G.lanes[lj].length)lj=l;G.lanes[lj].push({k:G.lostBee.k,n:G.lostBee.n})}G.lostBee=null;
  let li=0;for(let l=1;l<3;l++)if(G.lanes[l].length<G.lanes[li].length)li=l;G.lanes[li].unshift({k:RB,n:4});
  $('lose').classList.remove('on');state='play';G.busy=false;G.done=false;G.active=null;music(G.w%2?'musica_juego_2':'musica_juego_1',.28);sfx.power();vib([30,40,30]);updChip&&updChip();
  showTip('¡Reviviste! Te devolví 2 abejas a las filas y te regalé una abeja arcoíris.','reina_mielita_feliz')}
$('bMap').onclick=async()=>{if(!G.vs)await maybeInterstitial();showScreen(BACK())};$('bMap2').onclick=()=>showScreen(BACK());
$('pPista').onclick=()=>usePower('pista');$('pNectar').onclick=()=>usePower('nectar');$('pHumo').onclick=()=>usePower('humo');
setMuted(SV.muted);
document.addEventListener('visibilitychange',()=>{if(document.hidden)curMusic&&curMusic.pause();else if(!SV.muted&&!SV.offMus&&!introOn())curMusic&&curMusic.play().catch(()=>{})});

// ---------- online (Firebase) ----------
function fbInit(){if(FB)return FB;if(!window.firebase||!window.FB_CONFIG)return null;try{firebase.initializeApp(window.FB_CONFIG);FB={auth:firebase.auth(),db:firebase.database()};if(/[?&]np=1/.test(location.search))FB.auth.setPersistence(firebase.auth.Auth.Persistence.NONE);
  FB.auth.onAuthStateChanged(u=>{renderAcct();if(u&&!u.isAnonymous)cloudSync()});FB.auth.getRedirectResult().then(r=>{if(r&&r.user){toast('¡Entraste con Google!');cloudSync()}}).catch(()=>{})}catch(e){console.warn(e);FB=null}return FB}
async function dailyRank(sc){const el=$('rank');el.classList.remove('on');try{const u=await ensureAuth(),ref=FB.db.ref('daily/'+todayStr());
  await ref.child(u.uid).set({n:SV.name.slice(0,14),av:SV.av,s:sc,t:Date.now()});
  const snap=await ref.once('value');const L=[];snap.forEach(c=>{const v=c.val();if(v&&typeof v.s==='number')L.push({...v,me:c.key===u.uid})});L.sort((a,b)=>b.s-a.s);
  const pos=L.findIndex(x=>x.me)+1,top=L.slice(0,5);const esc=t=>String(t||'').replace(/[<>&"]/g,'');
  el.innerHTML='<h5>Clasificación de hoy · vas en el lugar '+pos+' de '+L.length+'</h5>'+top.map((x,i)=>'<div class="'+(x.me?'me':'')+'">'+(i+1)+'. <img src="a/avatar_'+(+x.av||1)+'.webp" alt="">'+esc(x.n)+'<b>'+x.s+'</b></div>').join('');el.classList.add('on')}catch(e){}}
const CFG={revive_cost:30,ad_every_wins:4,ad_min_secs:300,ad_free_levels:5,ads_in_duels:0};
async function loadCfg(){try{if(!fbInit()||!firebase.remoteConfig)return;const rc=firebase.remoteConfig();rc.settings.minimumFetchIntervalMillis=3600000;rc.defaultConfig={...CFG};await rc.fetchAndActivate();for(const k in CFG){const v=rc.getValue(k);if(v&&v.getSource()!=='static'){const n=Number(v.asString());if(!isNaN(n))CFG[k]=n}}}catch(e){}}
setTimeout(loadCfg,1500);
async function delAccount(){if(!confirm('¿Borrar tu progreso, tu nombre y tus datos guardados en la nube? Esto no se puede deshacer.'))return;
  try{if(fbInit()){const u=gUser();if(u){const db=FB.db;await Promise.all([db.ref('users/'+u.uid).remove(),db.ref('queue/'+u.uid).remove(),db.ref('daily/'+todayStr()+'/'+u.uid).remove()].map(p=>p.catch(()=>{})));try{await u.delete()}catch(e){await FB.auth.signOut().catch(()=>{})}}}}catch(e){}
  try{localStorage.removeItem(SAVE_KEY)}catch(e){}track('account_delete');toast('Listo: tus datos se borraron');setTimeout(()=>location.reload(),1200)}
function track(n,p){try{if(!fbInit())return;if(!FB.an&&firebase.analytics)FB.an=firebase.analytics();FB.an&&FB.an.logEvent(n,p||{})}catch(e){}}
function gUser(){return FB&&FB.auth.currentUser}
function renderAcct(){const e=$('acct');if(!e)return;const u=gUser();
  if(u&&!u.isAnonymous)e.innerHTML='<span>Conectado con Google'+(u.email?' ('+u.email.replace(/(.{2}).*@/,'$1…@')+')':'')+'. Tu avance se guarda en la nube.</span><a id="bLogout">Cerrar sesión</a>';
  else if(isNat()&&!(window.GOOGLE_WEB_CLIENT_ID&&natSL()))e.innerHTML='<span>Entrar con Google llega en la próxima versión de la app. Tu avance se guarda en este celular.</span>';
  else e.innerHTML='<button class="btn gg" id="bGoogle"><b>G</b> Entrar con Google</button><span>Guarda tu avance y juega en línea con tu nombre.</span>';
  const g=$('bGoogle');if(g)g.onclick=googleLogin;const o=$('bLogout');if(o)o.onclick=()=>{FB.auth.signOut().then(()=>{toast('Sesión cerrada');renderAcct()})}}
async function ensureAuth(){if(!fbInit())throw new Error('offline');const u=gUser();if(u)return u;return (await FB.auth.signInAnonymously()).user}
function isNat(){return !!(window.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform())}
function natSL(){return window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.SocialLogin}
let slInit=null;
async function googleLoginNative(){const SL=natSL();
  try{if(!slInit)slInit=SL.initialize({google:{webClientId:window.GOOGLE_WEB_CLIENT_ID,skipAuthOnlyAuthorizationAfterSignIn:true}});await slInit;
    const res=await SL.login({provider:'google',options:{}});const tok=res&&res.result&&res.result.idToken;if(!tok)throw {code:'no-token'};
    const cred=firebase.auth.GoogleAuthProvider.credential(tok);const cur=gUser();
    if(cur&&cur.isAnonymous){try{await cur.linkWithCredential(cred)}catch(e){if(e.code==='auth/credential-already-in-use'||e.code==='auth/email-already-in-use')await FB.auth.signInWithCredential(cred);else throw e}}else await FB.auth.signInWithCredential(cred);
    const u=gUser();if(u&&(SV.name==='Jugador'||!SV.name)&&u.displayName){SV.name=u.displayName.split(' ')[0].slice(0,14);save();renderProf();updChip()}await cloudSync();toast('¡Entraste con Google!');track('login',{method:'google_native'});renderAcct()}
  catch(e){const m=String((e&&(e.code||e.message))||e);if(/cancel/i.test(m))return;console.warn('glogin',e);toast('No se pudo entrar con Google ('+m.slice(0,40)+')')}}
async function googleLogin(){if(!fbInit()){toast('Sin conexión');return}if(isNat()&&natSL()&&window.GOOGLE_WEB_CLIENT_ID)return googleLoginNative();const pv=new firebase.auth.GoogleAuthProvider();
  try{const cur=gUser();if(cur&&cur.isAnonymous){try{await cur.linkWithPopup(pv)}catch(e){if(e.code==='auth/credential-already-in-use'&&e.credential)await FB.auth.signInWithCredential(e.credential);else throw e}}else await FB.auth.signInWithPopup(pv);
    const u=gUser();if(u&&(SV.name==='Jugador'||!SV.name)&&u.displayName){SV.name=u.displayName.split(' ')[0].slice(0,14);save();renderProf();updChip()}await cloudSync();toast('¡Entraste con Google!');renderAcct()}
  catch(e){const c=e&&e.code;if(c==='auth/popup-blocked'||c==='auth/operation-not-supported-in-this-environment'||c==='auth/web-storage-unsupported'){toast('Abriendo Google…');try{await FB.auth.signInWithRedirect(pv);return}catch(e2){}}
    if(c==='auth/popup-closed-by-user'||c==='auth/cancelled-popup-request')return;
    if(/FBAN|FBAV|Instagram|WhatsApp|Line\/|; wv\)/.test(navigator.userAgent))toast('Google no deja entrar desde este navegador. Abre el juego en Chrome o Safari.');else toast('No se pudo entrar ('+(c||'error')+')')}}
function mergeSave(a,b){const o=Object.assign({},a);o.stars={...a.stars};for(const k in b.stars||{})o.stars[k]=Math.max(o.stars[k]||0,b.stars[k]);o.best={...a.best};for(const k in b.best||{})o.best[k]=Math.max(o.best[k]||0,b.best[k]);
  o.honey=Math.max(a.honey||0,b.honey||0);o.pro=!!(a.pro||b.pro);o.vsWins=Math.max(a.vsWins||0,b.vsWins||0);o.pw={};for(const p of ['pista','nectar','humo'])o.pw[p]=Math.max((a.pw||{})[p]||0,(b.pw||{})[p]||0);
  o.avOwn=[...new Set([...(a.avOwn||[]),...(b.avOwn||[])])];o.albPaid=[...new Set([...(a.albPaid||[]),...(b.albPaid||[])])];return o}
async function cloudSync(){const u=gUser();if(!u||u.isAnonymous)return;try{const r=await FB.db.ref('users/'+u.uid+'/save').once('value');const v=r.val();if(v&&v.data){const remote=JSON.parse(v.data);SV=mergeSave(SV,remote);try{localStorage.setItem(SAVE_KEY,JSON.stringify(SV))}catch(e){}updChip()}
  await FB.db.ref('users/'+u.uid+'/save').set({data:JSON.stringify(SV),t:firebase.database.ServerValue.TIMESTAMP})}catch(e){console.warn('sync',e)}}
function cloudPush(){const u=gUser();if(!u||u.isAnonymous)return;clearTimeout(pushT);pushT=setTimeout(()=>{FB.db.ref('users/'+u.uid+'/save').set({data:JSON.stringify(SV),t:firebase.database.ServerValue.TIMESTAMP}).catch(()=>{})},4000)}
function srchShow(t){$('srchP').textContent=t;$('vsIntro').classList.remove('on');$('win').classList.remove('on');$('lose').classList.remove('on');$('srch').classList.add('on')}
function mmCancel(silent){if(!mm)return;const m=mm;mm=null;clearTimeout(m.timer);clearInterval(m.hb);if(m.qref){m.qref.off();m.qref.remove().catch(()=>{})}if(m.mref)m.mref.off();if(!silent)$('srch').classList.remove('on')}
async function findMatch(){unlockAudio();if(!SV.name||/^jugador$/i.test(SV.name)){wantOnline=true;$('vsIntro').classList.remove('on');renderProf();$('profName').value='';$('profHint').style.display='';$('prof').classList.add('on');setTimeout(()=>$('profName').focus(),200);return}if(G)showScreen('home');mmCancel(true);srchShow('Buscando a alguien conectado para jugar el mismo panal…');music('musica_versus',.3);
  const my=mm={timer:0};let u;try{u=await ensureAuth()}catch(e){mm=null;$('srch').classList.remove('on');toast('Sin conexión: juega contra Zumbot');$('bVs').onclick();return}
  if(mm!==my)return;my.timer=setTimeout(()=>{if(mm!==my)return;mmCancel();toast('No hay nadie conectado ahorita. ¡Te toca contra Zumbot!');setTimeout(()=>{$('bVs').onclick();$('bVsGo').onclick()},500)},25000);
  const db=FB.db,now=Date.now();
  try{const qs=await db.ref('queue').orderByChild('t').limitToLast(25).once('value');const cands=[];qs.forEach(c=>{const v=c.val();if(c.key!==u.uid&&v&&!v.match&&typeof v.t==='number'&&Math.abs(now-v.t)<22000)cands.push([c.key,v])});
    for(const[k,v]of cands){if(mm!==my)return;const mid=db.ref('matches').push().key;const tx=await db.ref('queue/'+k+'/match').transaction(cur=>cur?undefined:mid);
      if(tx.committed){const m=maxWorld();const w=Math.floor(Math.random()*(Math.max(2,m)+1)),l=Math.floor(Math.random()*3);
        await db.ref('matches/'+mid).set({p1:{uid:k,name:v.name||'Rival',av:v.av||1},p2:{uid:u.uid,name:SV.name,av:SV.av},w,l,t:firebase.database.ServerValue.TIMESTAMP});
        if(mm!==my)return;mmCancel(true);startOnline(mid,w,l,{uid:k,name:v.name||'Rival',av:v.av||1});return}}
    if(mm!==my)return;const qref=db.ref('queue/'+u.uid);my.qref=qref;qref.onDisconnect().remove();await qref.set({name:SV.name,av:SV.av,t:firebase.database.ServerValue.TIMESTAMP});my.hb=setInterval(()=>{if(mm!==my||!my.qref){clearInterval(my.hb);return}qref.child('t').set(firebase.database.ServerValue.TIMESTAMP).catch(()=>{})},8000);
    qref.child('match').on('value',sn=>{const mid=sn.val();if(!mid||mm!==my)return;qref.child('match').off();srchShow('¡Rival encontrado! Preparando el panal…');
      const mref=db.ref('matches/'+mid);my.mref=mref;mref.on('value',ms=>{const M=ms.val();if(!M||M.w==null||mm!==my)return;mref.off();qref.onDisconnect().cancel();qref.remove().catch(()=>{});my.qref=null;mmCancel(true);startOnline(mid,M.w,M.l,M.p2)})})}
  catch(e){console.warn(e);if(mm===my){mmCancel();toast('No se pudo buscar rival: juega contra Zumbot');$('bVs').onclick()}}}
function startOnline(mid,w,l,opp){$('srch').classList.remove('on');startLevel(w,l,true,{online:true});const lv=makeLevel(w,l,true);
  ai={online:true,mid,name:(opp.name||'Rival').slice(0,14),av:opp.av||1,uid:opp.uid,q:[],st:{g:cloneG(lv.grid),lanes:lv.lanes.map(L=>L.map(b=>({...b}))),slots:Array(lv.N).fill(null)},collected:0,flash:0,stuck:false,done:false,oppWin:false,left:false,last:performance.now()};
  const me=gUser().uid,base=FB.db.ref('matches/'+mid);net={base,me,refs:[],ended:false};const a=ai;try{base.child('end/'+me).onDisconnect().set('left');base.child('on/'+me).set(Date.now())}catch(e){}
  const onr=base.child('on/'+opp.uid);onr.on('value',sn=>{if(ai===a&&sn.val())a.seen=true});net.refs.push(onr);
  setTimeout(()=>{if(ai!==a||a.seen||a.done||a.q.length)return;a.done=true;toast('Tu rival no se conectó. Buscando otro…');netLeave();ai=null;findMatch()},12000);
  const mv=base.child('moves/'+opp.uid);mv.on('child_added',sn=>{if(ai===a){a.q.push(sn.val());a.last=performance.now()}});net.refs.push(mv);
  const en=base.child('end/'+opp.uid);en.on('value',sn=>{const v=sn.val();if(ai!==a||!v)return;if(v==='win')a.oppWin=true;else if(v==='left')a.left=true;else if(v==='stuck'&&!a.stuck){a.stuck=true;toast('¡'+a.name+' se trabó!')}});net.refs.push(en);
  showTip('¡Duelo en línea contra '+ai.name+'! Mismo panal, mismas abejas. Gana quien lo termine primero.','reina_mielita');setTimeout(()=>showTip(null),3500)}
function netSend(kind,val,once){if(!net)return;try{if(kind==='end'&&!net.ended){net.ended=true;net.base.child('end/'+net.me).onDisconnect().cancel()}if(kind==='moves')net.base.child('moves/'+net.me).push(val);else net.base.child(kind+'/'+net.me).set(val)}catch(e){}}
function netLeave(){if(!net)return;if(!net.ended){net.ended=true;try{net.base.child('end/'+net.me).set('left')}catch(e){}}for(const r of net.refs)r.off();net=null}
$('bOnline').onclick=findMatch;$('bSrchX').onclick=()=>{mmCancel();showScreen('home')};
setTimeout(fbInit,300);

// ---------- loop ----------
function fit(){const d=Math.min(devicePixelRatio||1,2.5),r=cv.getBoundingClientRect();cv.width=Math.max(1,Math.round(r.width*d));cv.height=Math.max(1,Math.round(r.height*d));ctx.setTransform(cv.width/W,0,0,cv.height/H,0,0)}
const ro=new ResizeObserver(fit);ro.observe(cv);
let last=performance.now();
function loop(now){const dt=Math.min(.05,(now-last)/1000);last=now;update(dt,now);draw(now);requestAnimationFrame(loop)}
requestAnimationFrame(loop);
window.__colmena={get G(){return G},get ai(){return ai},win,lose,makeLevel,solveGreedy,solveDFS,pickGreedy,startLevel,unlockAll(){for(let w=0;w<WORLDS.length;w++)for(let l=0;l<LV_PER;l++)SV.stars[key(w,l)]=SV.stars[key(w,l)]||1;save();renderMap()}};

// ---------- confirm, settings, Android back ----------
let confRes=null;function ask(t,p,yes){return new Promise(r=>{if(confRes)confRes(false);confRes=r;$('confT').textContent=t;$('confP').textContent=p||'';$('bConfY').textContent=yes||'Sí';$('conf').classList.add('on')})}
function confDone(v){$('conf').classList.remove('on');const r=confRes;confRes=null;r&&r(v)}
$('bConfY').onclick=()=>confDone(true);$('bConfN').onclick=()=>confDone(false);
function openSet(){unlockAudio();$('setMus').checked=!SV.offMus&&!SV.muted;$('setSfx').checked=!SV.offSfx&&!SV.muted;$('setVox').checked=!SV.offVox&&!SV.muted;$('setVib').checked=!SV.noVib;$('set').classList.add('on')}
function applySet(){SV.muted=false;SV.offMus=!$('setMus').checked;SV.offSfx=!$('setSfx').checked;SV.offVox=!$('setVox').checked;SV.noVib=!$('setVib').checked;document.body.classList.toggle('novib',!!SV.noVib);
  if(SV.offVox)hush();if(SV.offMus){curMusic&&curMusic.pause()}else{curMusic&&curMusic.play().catch(()=>{})}$('mMute').textContent=SV.offMus&&SV.offSfx&&SV.offVox?'×':'⚙';save()}
for(const id of ['setMus','setSfx','setVox','setVib'])$(id).onchange=()=>{applySet();if(id==='setSfx'&&!SV.offSfx)sfx.done&&sfx.done();if(id==='setVib')vib(30)};
$('bSetX').onclick=()=>$('set').classList.remove('on');$('mMute').textContent=SV.muted||(SV.offMus&&SV.offSfx&&SV.offVox)?'×':'⚙';
async function onBack(){
  if($('intro').classList.contains('on')){$('introSkip').click();return}
  if($('conf').classList.contains('on')){confDone(false);return}
  const open=['set','gift','shop','mis','alb','prof','vsIntro','srch','win','lose'].find(o=>$(o).classList.contains('on'));
  if(open==='prof'){$('bProfX').click();return}if(open==='srch'){$('bSrchX').click();return}
  if(open==='win'){$('bMap').click();return}if(open==='lose'){showScreen(BACK());return}
  if(open==='shop'){$('bShopX').click();return}if(open==='mis'){$('bMisX').click();return}if(open==='alb'){$('bAlbX').click();return}
  if(open){$(open).classList.remove('on');return}
  if(state==='play'){$('gBack').onclick();return}
  if(state==='map'){showScreen('home');return}
  if(await ask('¿Salir de Colmena?','¡Vuelve mañana por tu regalo!','Salir')){try{Capacitor.Plugins.App.exitApp()}catch(e){}}}
window.__onBack=onBack;try{if(NATIVE&&Capacitor.Plugins.App)Capacitor.Plugins.App.addListener('backButton',onBack)}catch(e){}
// JS errors to Analytics
window.addEventListener('error',e=>{try{track('js_error',{msg:String(e.message).slice(0,90),src:String(e.filename||'').split('/').pop().slice(0,30)+':'+e.lineno})}catch(_){}});
window.addEventListener('unhandledrejection',e=>{try{track('js_error',{msg:('promise '+(e.reason&&e.reason.message||e.reason)).slice(0,90)})}catch(_){}});

// ---------- intro video ----------
function showIntro(first){const v=$('introV'),box=$('intro');hush();curMusic&&curMusic.pause();box.classList.add('on');$('introSnd').style.display='none';v.currentTime=0;v.muted=!!(SV.muted||SV.offVox&&SV.offMus);
  v.play().catch(()=>{v.muted=true;$('introSnd').style.display='block';v.play().catch(()=>{})});track('intro_start',{first:first?1:0});
  const end=()=>{v.pause();box.classList.remove('on');window.__introPend=false;SV.introSeen=1;save();v.onended=null;if(state==='home'||state==='map')music('musica_menu',.3);if(state==='home'&&!greeted){greeted=true;setTimeout(()=>say('mielita_bienvenida'),600)}if(state==='home')setTimeout(dailyReward,1200)};
  v.onended=end;$('introSkip').onclick=()=>{track('intro_skip',{t:Math.round(v.currentTime)});end()};$('introSnd').onclick=()=>{v.muted=false;$('introSnd').style.display='none';v.play().catch(()=>{})}}
$('bIntro').onclick=()=>{$('set').classList.remove('on');showIntro(false)};
if(!SV.introSeen&&!pendingCh)setTimeout(()=>showIntro(true),200);else window.__introPend=false;

// ---------- update check (sideloaded APK) ----------
async function checkUpdate(){try{if(!NATIVE)return;const mine=(document.querySelector('#home small').textContent.match(/\d+\.\d+(\.\d+)?/)||[''])[0];
  const r=await fetch('https://ivancastellanosrodriguez-dev.github.io/sala-retro/colmena/version.json?'+Date.now(),{cache:'no-store'});const j=await r.json();
  const cmp=(x,y)=>{const A=x.split('.').map(Number),B=y.split('.').map(Number);for(let i=0;i<3;i++){const d=(A[i]||0)-(B[i]||0);if(d)return d}return 0};
  if(j.v&&mine&&cmp(j.v,mine)>0){const b=$('upd');b.textContent='⬇ Hay una versión nueva ('+j.v+'). Toca para descargar';b.classList.add('on');b.onclick=()=>{track('update_tap',{v:j.v});window.open(j.url||'https://ivancastellanosrodriguez-dev.github.io/sala-retro/colmena/descargar.html','_blank')}}}catch(e){}}
setTimeout(checkUpdate,4000);

// ---------- beta testers signup ----------
function renderTesterBtn(){const b=$('bTester');if(b)b.style.display=SV.tester?'none':''}
function openTester(){const u=gUser();$('testerMail').value=(u&&!u.isAnonymous&&u.email)||SV.testerMail||'';$('testerMsg').textContent='';$('tester').classList.add('on');track('tester_open',{})}
async function saveTester(){const m=$('testerMail').value.trim().toLowerCase();if(!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(m)){$('testerMsg').textContent='Escribe un correo válido (de preferencia Gmail).';return}
  $('bTesterOk').disabled=true;$('testerMsg').textContent='Guardando…';
  try{const u=await ensureAuth();await FB.db.ref('users/'+u.uid+'/tester').set({email:m,name:(SV.name||'').slice(0,20),t:Date.now(),v:(document.querySelector('#home small').textContent.match(/\d+\.\d+/)||[''])[0]});
    SV.tester=1;SV.testerMail=m;save();track('tester_signup',{});$('tester').classList.remove('on');renderTesterBtn();toast('¡Listo! Te llegará la invitación a Google Play a '+m);sfx.done&&sfx.done()}
  catch(e){$('testerMsg').textContent='No se pudo guardar. Revisa tu internet e inténtalo de nuevo.'}finally{$('bTesterOk').disabled=false}}
$('bTester').onclick=()=>{unlockAudio();openTester()};$('bTesterOk').onclick=saveTester;$('bTesterX').onclick=()=>$('tester').classList.remove('on');
$('bTesterG').onclick=async()=>{try{await googleLogin()}catch(e){}setTimeout(()=>{const u=gUser();if(u&&!u.isAnonymous&&u.email)$('testerMail').value=u.email},800)};
renderTesterBtn();
}
