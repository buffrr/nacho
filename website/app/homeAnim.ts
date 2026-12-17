// @ts-nocheck
/* eslint-disable */
// Ported from the design canvas (HomeSplit6.dc.html) DCLogic script. Runs the hero
// canvas animation + the "make yourself at home" profile on the SSR-rendered DOM.
// onResolve, when given, is called with the typed keyname on a real lookup
// (Enter / the arrow / a "try a real one" chip). The host resolves it in place
// (mounts the real profile); the alice auto-play story stays a canvas demo.
export function initHome(onResolve?: (keyname: string) => void): () => void {
  class DCLogic {
    constructor() { this.state = {}; }
    setState(p) { this.state = Object.assign({}, this.state, typeof p === "function" ? p(this.state) : p); }
  }
class Component extends DCLogic {
_kaFind(node) {
var el = node.querySelector && node.querySelector('.ka');
if (el) return el;
var all = node.querySelectorAll ? node.querySelectorAll('*') : [];
for (var i = 0; i < all.length; i++) { if (all[i].shadowRoot) { var r = this._kaFind(all[i].shadowRoot); if (r) return r; } }
return null;
}
_kaInit() {
const self = this;
const RING='M23.9999 15.7377C23.9999 18.4539 21.798 20.6557 19.0819 20.6557C16.3657 20.6557 14.1638 18.4539 14.1638 15.7377C14.1638 13.0215 16.3657 10.8197 19.0819 10.8197C21.798 10.8197 23.9999 13.0215 23.9999 15.7377Z';
const SWIRL='M24.0001 10.8197V17.7049C24.0001 18.7484 24.4146 19.7491 25.1525 20.487C25.8903 21.2248 26.891 21.6393 27.9345 21.6393C28.978 21.6393 29.9787 21.2248 30.7166 20.487C31.4544 19.7491 31.8689 18.7484 31.8689 17.7049V15.7377C31.8689 13.2087 31.119 10.7365 29.714 8.63369C28.3089 6.5309 26.3119 4.89197 23.9754 3.92416C21.6389 2.95635 19.0679 2.70313 16.5875 3.19652C14.107 3.6899 11.8286 4.90773 10.0404 6.69601C8.25209 8.48429 7.03425 10.7627 6.54087 13.2431C6.04748 15.7235 6.30071 18.2945 7.26852 20.631C8.23632 22.9675 9.87525 24.9646 11.978 26.3696C14.0808 27.7747 16.5531 28.5246 19.0821 28.5246C23.4099 28.5246 25.5739 29.3115 28.1312 31.8689L29.705 33.4426L23.8034 39.3443H35.6067';
const CX=19.082,CY=15.738,SW_BIG=2.6,SW_IN=3.69;
let COLS=12,ROWS=12;const N=144,HEX='0123456789abcdef';
const UI='-apple-system,"SF Pro Display",Inter,system-ui,sans-serif',MONO='"JetBrains Mono",ui-monospace,"SF Mono",Menlo,Consolas,monospace';
const NAME='"JetBrains Mono",ui-monospace,Menlo,monospace',NAME_TRACK=0,NAME_Y=.35,GRID_ROW=26,GRID_FONT=.86;   // the name's face and tracking, its height on the card, and the key grid's row pitch and type size

// key side: the approved swirl and name, on its own clock (seconds at 1x; the hero plays it at RATE)
const RATE=2;
const T_REST=.9,T_FLY=1.5,T_LEAD=.32,T_SPREAD=3.6,F=T_FLY-T_LEAD;
const T_DONE=T_REST+T_FLY+T_SPREAD,T_FUSE=T_DONE+.05,T_MORPH=T_DONE+.55,D_MORPH=.95;
const T_LET=T_MORPH+D_MORPH*.7,T_SET=T_MORPH,D_SET=1,D_SPLIT=1,T_CAP=T_MORPH+1.15,T_KEY=T_MORPH+1.4,D_KEY=.8,T_OUT=11.8,T_STATIC=T_OUT+.7;
// the rest of the hero, in real seconds from the start of a loop
const B={name:T_DONE/RATE,flip:5.9,open:7.1,tap:8.2,proof:8.45,c1:9.65,c2:10.45,seal:10.95,clear:15.5,gone:15.95,back:16.05,fresh:16.6,loop:17.25};
const OUT=t=>{const x=Math.min(1,Math.max(0,(t-T_OUT)/.5));return 1-x*x*(3-2*x)},PDY=34,NAME_K=.78;   // the key, its caption and its pointer leave together; the name then sits PDY lower
const WHITE=[255,255,255],DIM=[156,148,134];

// elements are looked up by name and re-found if the page re-renders them
let ka = null, cache = {};
function root() { if (!ka || !ka.isConnected) { ka = self._kaFind(document); cache = {}; } return ka; }
function q(n) {
  let e = cache[n]; if (e && e.isConnected) return e;
  const r = root(); if (!r) return null;
  e = (r.parentNode || r).querySelector('[data-ka="' + n + '"]'); cache[n] = e; return e;
}
let cv = null, ctx = null;
function canvas() { const e = q('cv'); if (e && e !== cv) { cv = e; ctx = cv.getContext('2d'); W = 0; } return e ? cv : null; }
const mk = document.createElement('canvas'), mctx = mk.getContext('2d');
// two hidden paths, used only to measure the symbol
const NS = 'http://www.w3.org/2000/svg', probe = document.createElementNS(NS, 'svg'), pr = document.createElementNS(NS, 'path'), ps = document.createElementNS(NS, 'path');
probe.setAttribute('width', '0'); probe.setAttribute('height', '0'); probe.setAttribute('aria-hidden', 'true'); probe.style.position = 'absolute';
pr.setAttribute('d', RING); ps.setAttribute('d', SWIRL); probe.appendChild(pr); probe.appendChild(ps); document.body.appendChild(probe);
self._kaProbe = probe;
const LR = pr.getTotalLength(), LS = ps.getTotalLength(), LT = LR + LS;
const ringPath = new Path2D(RING), swirlPath = new Path2D(SWIRL);
const L_TAIL = (() => { let best = LS, bd = 1e9; for (let L = LS * .5; L <= LS; L += .1) { const p = ps.getPointAtLength(L), d = Math.hypot(p.x - 19.0821, p.y - 28.5246); if (d < bd) { bd = d; best = L; } } return best; })();
const endAt = true;   // the tail leaves the symbol and falls to become the tip of the pointer to the key
const split = true;   // true: the tail parts from the symbol as it starts to shrink, instead of after the name has formed

function rng(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const keys=new Map(),seed0=Math.random()*1e6|0;
function keyFor(k){
  if(!keys.has(k)){const r=rng(k*7919+13+seed0),ch=[],dim=[];for(let i=0;i<N;i++){ch.push(HEX[r()*16|0]);dim.push(r()<.14)}keys.set(k,{ch,dim});if(keys.size>4)keys.delete(keys.keys().next().value)}
  return keys.get(k);
}
const noise=(()=>{const r=rng(99);return Array.from({length:N},()=>r())})();
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v;
const ss=x=>x*x*(3-2*x),io=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
const mix=(a,b,t)=>`rgb(${a.map((v,i)=>Math.round(v+(b[i]-v)*t)).join(',')})`;

let W=0,H=0,dpr=1,fs=20,KS=.45,C={x:0,y:0},S=1,cells=[];
let em=36,x0=0,xR=0,yb=0,Ss=1,Cs={x:0,y:0},nameL=null,nameR=null,U=1,sig='';
function word(w,m){const t=NAME_TRACK;return{word:w,x:[...w].map((c,i)=>m(w.slice(0,i+1))-m(c)+i*t),w:m(w)+w.length*t}}
function layout(){
  if(!cv.clientWidth||!cv.clientHeight){W=0;return}
  const rr=root(),sc0=rr&&parseFloat(rr.style.getPropertyValue('--s'))||1;W=rr&&parseFloat(rr.style.getPropertyValue('--w'))||720;H=rr&&parseFloat(rr.style.getPropertyValue('--h'))||800;dpr=Math.min((window.devicePixelRatio||1)*1.5,3,Math.sqrt(6e6/(W*H)));cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);mk.width=cv.width;mk.height=cv.height;
  U=1.05;sig='';
  const pad=30/sc0,px=pad,top=(rr&&parseFloat(getComputedStyle(rr).getPropertyValue('--top'))||30)/sc0,bot=pad+34/sc0;TOPS=top;BOTS=bot;
  {let best=1e9;for(const [c,r] of [[18,8],[16,9],[12,12],[9,16],[8,18]]){const e=Math.abs(Math.log(((H-top-bot)/r)/((W-2*px)/c)/1.1));if(e<best){best=e;COLS=c;ROWS=r}}}
  const cw=(W-2*px)/COLS,chh=(H-top-bot)/ROWS;
  fs=Math.min(cw,chh)*.68;C={x:W*.5,y:(top+H-bot)/2};S=196/48;KS=SW_BIG*S*1.35/fs;
  cells=[];
  for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){
    const x=px+cw*(c+.5),y=top+chh*(r+.5),dx=x-C.x,dy=y-C.y;
    cells.push({x,y,d:Math.hypot(dx,dy),a0:Math.atan2(dy,dx)});
  }
  const order=cells.map((c,i)=>i).sort((a,b)=>(cells[a].d+noise[a]*cw*.7)-(cells[b].d+noise[b]*cw*.7));
  order.forEach((i,rank)=>{
    const c=cells[i],f=(rank+.5)/N,L=f*LT,p=L<LR?pr.getPointAtLength(L):ps.getPointAtLength(L-LR);
    const tx=(p.x-CX)*S,ty=(p.y-CY)*S;
    c.f=f;c.rf=Math.hypot(tx,ty);
    let dl=(Math.atan2(ty,tx)-c.a0)%(2*Math.PI);if(dl<0)dl+=2*Math.PI;if(dl<.6*Math.PI)dl+=2*Math.PI;
    const q=L<LR?pr:ps,l0=L<LR?L:L-LR,a=q.getPointAtLength(Math.max(0,l0-.4)),b=q.getPointAtLength(l0+.4);
    let rot=Math.atan2(b.y-a.y,b.x-a.x);if(Math.cos(rot)<0)rot+=Math.PI;
    c.st=rank%2===0;c.sx=tx;c.sy=ty;c.srot=rot;c.dl=dl;
    c.R=rot+2*Math.PI*Math.round((dl*.6-rot)/(2*Math.PI));
  });
  // the name: alice, the symbol in a 1.67em box set the way the site sets it, bitcoin
  ctx.setTransform(1,0,0,1,0,0);ctx.font=`800 100px ${NAME}`;
  const m=s=>ctx.measureText(s).width/100;
  nameL=word(NM.l,m);nameR=word(NM.r,m);
  const total=nameL.w+1.04+nameR.w;
  em=Math.min(W*.8/total,36);x0=(W-total*em)/2;yb=Math.max(176,Math.min(H/2-144,H-560));if(rr){rr.style.setProperty('--yb',(yb+34).toFixed(1));rr.style.setProperty('--cy',(yb+178).toFixed(1));rr.style.setProperty('--dy',(H/2-yb-178).toFixed(1));rr.style.setProperty('--k',Math.min(.76,(W-48)/812).toFixed(3))}
  const B2=1.67*em,boxL=x0+(nameL.w-.2)*em;
  Ss=B2/48;Cs={x:boxL+.439*B2,y:yb-1.07*em+.39*B2};xR=x0+(nameL.w+1.04)*em;
  gsig='';endGeo();
}

function glyph(ch,x,y,size,rot,color,alpha){
  ctx.globalAlpha=alpha;ctx.fillStyle=color;
  if(rot||size!==1){ctx.save();ctx.translate(x,y);ctx.rotate(rot);ctx.scale(size,size);ctx.fillText(ch,0,0);ctx.restore()}
  else ctx.fillText(ch,x,y);
}
function strokePart(m,path,L,from,to){
  if(to-from<.02)return;
  m.setLineDash([to-from,L*3]);m.lineDashOffset=-from;m.stroke(path);
}
function pill(x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}

function drawName(t){
  if(t<=T_LET)return;
  ctx.font=`800 ${em}px ${NAME}`;ctx.textAlign='left';ctx.textBaseline='alphabetic';ctx.fillStyle='#ffffff';
  const side=(nm,ox,dir,c0,c1)=>{
    ctx.save();
    ctx.beginPath();ctx.rect(c0,yb-em*1.3,c1-c0,em*2);ctx.clip();   // unfold from behind the symbol's edge
    const n=nm.word.length;
    for(let i=0;i<n;i++){
      const k=dir<0?n-1-i:i,p=clamp((t-T_LET-k*.055)/.65),e=1-Math.pow(1-p,4);
      if(e<=0)continue;
      ctx.globalAlpha=clamp(e*1.6);
      ctx.fillText(nm.word[i],ox+nm.x[i]*em-dir*(1-e)*.36*em,yb);
    }
    ctx.restore();
  };
  side(nameL,x0,-1,0,x0+(nameL.w+.03)*em);
  side(nameR,xR,1,xR-.03*em,W);
  ctx.globalAlpha=1;
}
const capYOf=()=>yb+em*(endAt?.16:.4)+32*U;
// the tail lets go of the symbol, shortens to a dot as it falls, and the line it leaves behind is the pointer to the key
function drawTail(t){
  const sp=clamp((t-T_SET)/D_SET);if(sp<=0)return;
  const y0=capYOf()+16*U,y1=y0+24*U,EX=35.6067,EY=39.3443;
  const ex0=Cs.x+(EX-CX)*Ss,ey0=Cs.y+(EY-CY)*Ss,ex=ex0+(W/2-ex0)*ss(sp),ey=ey0+(y1-ey0)*io(sp);
  if(ey>y0+.5){
    const g=ctx.createLinearGradient(0,y0,0,ey);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(1,'rgba(255,255,255,.6)');
    ctx.globalAlpha=OUT(t);ctx.strokeStyle=g;ctx.lineWidth=1.5*U;ctx.lineCap='round';ctx.setLineDash([]);
    ctx.beginPath();ctx.moveTo(W/2,y0);ctx.lineTo(ex,ey);ctx.stroke();
  }
  const from=L_TAIL+(LS-L_TAIL)*ss(clamp(sp/.6)),wpx=SW_IN*Ss+(6.4*U-SW_IN*Ss)*sp;
  ctx.globalAlpha=(1-.25*sp)*OUT(t);
  if(LS-from>.05){
    ctx.save();ctx.translate(ex,ey);ctx.scale(Ss,Ss);ctx.translate(-EX,-EY);
    ctx.strokeStyle='#ffffff';ctx.lineWidth=wpx/Ss;ctx.lineCap='round';ctx.lineJoin='round';
    strokePart(ctx,swirlPath,LS,from,LS);ctx.restore();ctx.setLineDash([]);
  }else{ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(ex,ey,wpx/2,0,7);ctx.fill()}
  ctx.globalAlpha=1;
}
// split: the tail parts from the symbol the moment it starts to shrink. The @ rises into the name; the tail shrinks toward its
// own end, becomes a dot and settles as the tip of the pointer, and the pointer's line then grows up from it
function drawTailSplit(t){
  const sp=clamp((t-T_MORPH)/D_SPLIT);if(sp<=0)return;
  const y0=capYOf()+16*U,y1=y0+24*U,EX=35.6067,EY=39.3443;
  const ex0=C.x+(EX-CX)*S,ey0=C.y+(EY-CY)*S,k=io(sp),ex=ex0+(W/2-ex0)*k,ey=ey0+(y1-ey0)*k;
  const sc=S*Math.pow(Ss/S,ss(sp)),from=L_TAIL+(LS-L_TAIL)*ss(clamp(sp/.75)),wpx=SW_BIG*S+(6.4*U-SW_BIG*S)*ss(sp);
  const g=ss(clamp((t-T_MORPH-D_SPLIT*.85)/.45));
  if(g>0){
    const top=ey-(ey-y0)*g,gr=ctx.createLinearGradient(0,top,0,ey);gr.addColorStop(0,'rgba(255,255,255,0)');gr.addColorStop(1,'rgba(255,255,255,.6)');
    ctx.globalAlpha=OUT(t);ctx.strokeStyle=gr;ctx.lineWidth=1.5*U;ctx.lineCap='round';ctx.setLineDash([]);
    ctx.beginPath();ctx.moveTo(W/2,top);ctx.lineTo(ex,ey);ctx.stroke();
  }
  ctx.globalAlpha=(1-.25*sp)*OUT(t);
  if(LS-from>.05){
    ctx.save();ctx.translate(ex,ey);ctx.scale(sc,sc);ctx.translate(-EX,-EY);
    ctx.strokeStyle='#ffffff';ctx.lineWidth=wpx/sc;ctx.lineCap='round';ctx.lineJoin='round';
    strokePart(ctx,swirlPath,LS,from,LS);ctx.restore();ctx.setLineDash([]);
  }else{ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(ex,ey,wpx/2,0,7);ctx.fill()}
  ctx.globalAlpha=1;
}
function drawInfo(t,T,key){
  if(t<=T_CAP)return;
  const out=OUT(t);if(out<=0)return;
  const capY=capYOf(),a=ss(clamp((t-T_CAP)/.45))*out;
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.globalAlpha=a*.88;ctx.fillStyle='#ffffff';ctx.font=`600 ${15*U}px ${UI}`;
  ctx.fillText(LBL.cap,W/2,capY+(1-a)*8*U);
  const b=endAt?0:ss(clamp((t-T_CAP-.15)/.4));
  if(b>0){
    const y0=capY+16*U,y1=y0+24*U*b,g=ctx.createLinearGradient(0,y0,0,y1);
    g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(1,'rgba(255,255,255,.6)');
    ctx.globalAlpha=b;ctx.strokeStyle=g;ctx.lineWidth=1.5*U;ctx.lineCap='round';ctx.setLineDash([]);
    ctx.beginPath();ctx.moveTo(W/2,y0);ctx.lineTo(W/2,y1);ctx.stroke();
    ctx.fillStyle='rgba(255,255,255,.75)';ctx.beginPath();ctx.arc(W/2,y1,3.2*U,0,7);ctx.fill();
  }
  // the whole key again, as a small grid in the style of the opening screen, spreading out from the link
  if(t>T_KEY){
    const GC=16,px2=(W-416)/2,gw=(W-2*px2)/GC,gh=GRID_ROW*U,top=capY+56*U,far=Math.hypot(W/2-px2,gh*(N/GC));
    ctx.font=`500 ${gw*GRID_FONT}px ${MONO}`;ctx.textAlign='center';ctx.textBaseline='middle';
    for(let i=0;i<N;i++){
      const x=px2+gw*(i%GC+.5),y=top+gh*((i/GC|0)+.5),q=(t-T_KEY-Math.hypot(x-W/2,y-top)/far*D_KEY)/.28;
      if(q<=0)continue;
      ctx.globalAlpha=clamp(q)*(key.dim[i]?.5:.92)*out;ctx.fillStyle=key.dim[i]?'#9c9486':'#ffffff';
      ctx.fillText(q<1.2?HEX[(i*7+Math.floor(T*24))&15]:key.ch[i],x,y+(1-ss(clamp(q)))*5*U);
    }
  }
  ctx.globalAlpha=1;
}

// t: position on the key-side clock. T: free-running time, for the small jitters
function draw(t,key,T){
  if(!W)return;
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);
  {const o=1-OUT(t);if(o){ctx.translate(0,PDY*o);const k=1-(1-NAME_K)*o;ctx.translate(W/2,yb);ctx.scale(k,k);ctx.translate(-W/2,-yb)}}   // on the profile the name sits lower, and smaller
  ctx.font=`500 ${fs}px ${MONO}`;ctx.textAlign='center';ctx.textBaseline='middle';
  for(let i=0;i<N;i++){
    const c=cells[i],start=T_REST+c.f*T_SPREAD,u=(t-start)/T_FLY,base=key.dim[i]?DIM:WHITE;
    if(u>=1)continue;
    if(u<=0)glyph(key.ch[i],c.x,c.y,1,0,mix(base,base,0),1);
    else{
      const v=clamp((t-start)/F),fr=ss(clamp(v/.78)),g=.78*fr*fr*fr+.22*ss(clamp((v-.55)/.45)),th=c.a0+c.dl*g;
      const co=Math.cos(th),si=Math.sin(th),EDGE=16*U;
      const wall=Math.min(co>1e-6?(W-EDGE-C.x)/co:co<-1e-6?(EDGE-C.x)/co:1e9,si>1e-6?(H-EDGE-C.y)/si:si<-1e-6?(EDGE-C.y)/si:1e9);
      const r=Math.min(c.d+(c.rf-c.d)*fr,wall);
      glyph(key.ch[i],C.x+r*co,C.y+r*si,1+(KS-1)*ss(clamp(v/.85)),c.R*g,mix(base,WHITE,v),c.st?1:1-.7*ss(clamp((v-.5)/.5)));
    }
  }
  const P=clamp((t-T_REST-T_FLY)/T_SPREAD)*LT;
  const lead=clamp((t-T_REST-F)/.3)*(1-clamp((t-T_DONE+.1)/.1)),span=LT*(T_LEAD/T_SPREAD+.03);
  if(lead>0){
    ctx.save();ctx.translate(C.x,C.y);ctx.scale(S,S);ctx.translate(-CX,-CY);
    ctx.strokeStyle='#ffffff';ctx.lineWidth=SW_BIG;ctx.lineCap='butt';ctx.lineJoin='round';ctx.globalAlpha=.07*lead;
    for(let n=1;n<=4;n++){const e=Math.min(LT,P+span*n/4);strokePart(ctx,ringPath,LR,Math.min(P,LR),Math.min(e,LR));strokePart(ctx,swirlPath,LS,Math.max(0,P-LR),Math.max(0,e-LR))}
    ctx.restore();ctx.setLineDash([]);
  }
  if(P>0){
    const mm=io(clamp((t-T_MORPH)/D_MORPH));
    const mx=C.x+(Cs.x-C.x)*mm,my=C.y+(Cs.y-C.y)*mm,sc=S*Math.pow(Ss/S,mm),lw=SW_BIG+(SW_IN-SW_BIG)*mm;
    const tailEnd=endAt&&t>(split?T_MORPH:T_SET)?L_TAIL:LS;
    const fz=1-ss(clamp((t-T_FUSE)/.5)),tex=fz>0,m=tex?mctx:ctx;
    if(tex){mctx.setTransform(dpr,0,0,dpr,0,0);mctx.clearRect(0,0,W,H)}
    m.globalAlpha=1;m.save();m.translate(mx,my);
    m.save();m.scale(sc,sc);m.translate(-CX,-CY);
    m.strokeStyle='#ffffff';m.lineWidth=lw;m.lineCap='round';m.lineJoin='round';
    strokePart(m,ringPath,LR,0,Math.min(P,LR));
    strokePart(m,swirlPath,LS,0,Math.min(tailEnd,Math.max(0,P-LR)));
    m.restore();m.setLineDash([]);
    if(tex){
      m.scale(sc/S,sc/S);m.globalCompositeOperation='source-atop';
      m.font=`500 ${SW_BIG*S*1.35}px ${MONO}`;m.textAlign='center';m.textBaseline='middle';m.fillStyle='#0c0c0e';
      for(let i=0;i<N;i++){
        const c=cells[i];if(!c.st)continue;
        const a=clamp((t-T_REST-c.f*T_SPREAD-T_FLY)/.06+1);if(a<=0)continue;
        m.globalAlpha=a*fz*(key.dim[i]?.85:.55);
        m.save();m.translate(c.sx,c.sy);m.rotate(c.srot);m.fillText(key.ch[i],0,0);m.restore();
      }
      m.globalCompositeOperation='source-over';
    }
    m.restore();
    if(tex){ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.drawImage(mk,0,0);ctx.setTransform(dpr,0,0,dpr,0,0)}
  }
  if(endAt)(split?drawTailSplit:drawTail)(t);
  drawName(t);drawInfo(t,T,key);
  const la=ss(clamp((t-T_MORPH-D_MORPH*.45)/.5));
  if(la>0){
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#ffffff';ctx.font=`600 ${20*U}px ${UI}`;
    ctx.globalAlpha=la*.96*OUT(t);ctx.fillText(LBL.top,W/2,yb-em*1.04-21*U+(1-la)*8*U);ctx.globalAlpha=1;
  }
  const lb=q('l0');if(lb)lb.style.opacity=1-ss(clamp((t-T_MORPH)/.5));   // the corner label bows out once the words on the card take over
}

// ---- the keyname avatar ("avatar-v1"), ported from the owner's keynameAvatar.ts so that any name gets its own picture here too.
// The same name always gives the same avatar. Everything is drawn in a 100 by 100 box on a canvas: ident() draws one name's avatar
// (p, 0..1, opens it up; tm turns it slowly), morphDraw() glides from one name's avatar to the next while a name is being typed ----
const SHK = new Uint32Array([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
function sha256(str) {
  const src = unescape(encodeURIComponent(str)), n = src.length, len = ((n + 9 + 63) >> 6) << 6, m = new Uint8Array(len), w = new Uint32Array(64);
  for (let i = 0; i < n; i++) m[i] = src.charCodeAt(i);
  m[n] = 0x80; const bits = n * 8; m[len - 4] = bits >>> 24; m[len - 3] = (bits >>> 16) & 255; m[len - 2] = (bits >>> 8) & 255; m[len - 1] = bits & 255;
  const h = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]), rr = (x, k) => (x >>> k) | (x << (32 - k));
  for (let o = 0; o < len; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = (m[o + 4 * i] << 24) | (m[o + 4 * i + 1] << 16) | (m[o + 4 * i + 2] << 8) | m[o + 4 * i + 3];
    for (let i = 16; i < 64; i++) { const a = w[i - 15], b = w[i - 2]; w[i] = (w[i - 16] + (rr(a, 7) ^ rr(a, 18) ^ (a >>> 3)) + w[i - 7] + (rr(b, 17) ^ rr(b, 19) ^ (b >>> 10))) | 0; }
    let a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], k = h[7];
    for (let i = 0; i < 64; i++) {
      const t1 = (k + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & f) ^ (~e & g)) + SHK[i] + w[i]) | 0, t2 = ((rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      k = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += k;
  }
  const out = new Uint8Array(32); for (let i = 0; i < 8; i++) { out[4 * i] = h[i] >>> 24; out[4 * i + 1] = (h[i] >>> 16) & 255; out[4 * i + 2] = (h[i] >>> 8) & 255; out[4 * i + 3] = h[i] & 255; }
  return out;
}
function oklch(L, C, hDeg) {
  const hh = hDeg * Math.PI / 180, a = C * Math.cos(hh), b = C * Math.sin(hh);
  const l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3), m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3), s = Math.pow(L - 0.0894841775 * a - 1.291485548 * b, 3);
  const enc = (x) => { const c = Math.min(1, Math.max(0, x)); return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055)); };
  return [enc(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), enc(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s), enc(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)];
}
// the scalloped outline; given several {count, phase, w} it is a blend of their outlines
function sealOf(parts) {
  const seal = new Path2D(), N = parts.length === 1 ? parts[0].count * 12 : 192;
  for (let i = 0; i < N; i++) { const t = (i / N) * 2 * Math.PI; let r = 47; for (const k of parts) r += 2.2 * k.w * Math.cos(k.count * t + k.phase); const x = 50 + r * Math.sin(t), y = 50 - r * Math.cos(t); if (i) seal.lineTo(x, y); else seal.moveTo(x, y); }
  seal.closePath(); return seal;
}
const AVP = new Map();
function avParams(name) {
  let v = AVP.get(name); if (v) return v;
  let nm = String(name).trim().toLowerCase(); try { nm = String(name).trim().normalize('NFC').toLowerCase(); } catch (x) {}
  const b = sha256('avatar-v1:' + nm), hue1 = (((b[0] << 8) | b[1]) / 65536) * 360, hue2 = hue1 + [35, 60, -35, -60, 90, -90][b[2] % 6];
  const petals = 3 + (b[4] % 6), kind = b[5] % 3, d = 13 + (b[6] % 9), l = Math.min(38 - d, 14 + (b[7] % 9)), w = kind === 1 ? l : 6 + (b[8] % 8), ring = [];
  for (let i = 0; i < 32; i++) ring.push(((b[12 + (i >> 3)] >> (i & 7)) & 1) === 1);
  const PAD = ((1.6 / 2 + 0.9) / 41.5) * (180 / Math.PI), on = (i) => ring[((i % 32) + 32) % 32], arcs = [];
  let s = 0; while (s < 32 && !(on(s) && !on(s - 1))) s++;
  if (s < 32) for (let i = 0; i < 32;) { if (!on(s + i)) { i++; continue; } let len = 1; while (i + len < 32 && on(s + i + len)) len++; arcs.push([(s + i) * 11.25 + PAD, (s + i + len) * 11.25 - PAD]); i += len; }
  const count = 9 + (b[17] % 8), phase = (b[18] % 8) * (Math.PI / 4);
  v = { top: oklch(0.78, 0.15, hue1), bottom: oklch(0.60, 0.19, hue2), ftop: oklch(0.82, 0.11, hue1), fbottom: oklch(0.72, 0.13, hue2), angle: (b[3] % 8) * 45, petals: petals, kind: kind, d: d, l: l, w: w, skew: [0, 0, 24, -24, 40, -40][b[9] % 6], rot: (b[10] % 8) * (360 / petals / 8), arcs: arcs, count: count, phase: phase, seal: sealOf([{ count: count, phase: phase, w: 1 }]) };
  if (AVP.size > 400) AVP.clear(); AVP.set(name, v); return v;
}
const avOut = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
// o: { top, bottom, angle, seal, sets, full, tm, alpha, z, glow }. Each of sets is one name's petals and ring: { v, p, a, spin },
// p (0..1) opens them, a is their opacity, spin an extra turn in degrees
function identDraw(c, o) {
  const D = Math.PI / 180, base = o.alpha, rgb = (k) => 'rgb(' + Math.round(k[0]) + ',' + Math.round(k[1]) + ',' + Math.round(k[2]) + ')';
  c.save(); c.translate(50, 50); c.scale(o.z, o.z); c.translate(-50, -50); c.globalAlpha = base;
  const a = o.angle * D, sx = 50 * Math.sin(a), sy = 50 * Math.cos(a);
  let g = c.createLinearGradient(50 + sx, 50 - sy, 50 - sx, 50 + sy); g.addColorStop(0, rgb(o.top)); g.addColorStop(1, rgb(o.bottom)); c.fillStyle = g; c.fill(o.seal);
  g = c.createRadialGradient(30, 22, 0, 30, 22, 80); g.addColorStop(0, 'rgba(255,255,255,.34)'); g.addColorStop(.55, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fill(o.seal);
  for (const s of o.sets) {                                     // the petals open out one after another, and afterwards turn very slowly
    const v = s.v, op = .2 + .6 / v.petals;
    for (let i = 0; i < v.petals; i++) {
      const q = avOut((s.p - .12 - i * .05) / .5); if (q <= 0 || s.a <= 0) continue;
      c.save(); c.translate(50, 50); c.rotate((v.rot + i * 360 / v.petals + (1 - q) * -80 + s.spin + o.tm * 4) * D); if (o.full) c.scale(.84, .84); c.scale(q * (.7 + .3 * s.a), q * (.7 + .3 * s.a)); c.translate(-50, -50);
      c.translate(50, 50 - v.d); c.rotate(v.skew * D); c.translate(-50, -(50 - v.d));
      c.beginPath();
      if (v.kind === 2) { const x = 50 - v.w, y = 50 - v.d - v.l, w = 2 * v.w, h = 2 * v.l, r = Math.min(v.w, v.l) * .55; c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
      else c.ellipse(50, 50 - v.d, v.w, v.l, 0, 0, 2 * Math.PI);
      c.globalAlpha = base * op * q * s.a; c.fillStyle = '#fff'; c.fill(); c.globalAlpha = base * .4 * q * s.a; c.strokeStyle = '#fff'; c.lineWidth = .6; c.stroke();
      c.restore();
    }
  }
  if (o.full) for (const s of o.sets) {                         // the ring's arcs are drawn round, then drift the other way
    const q = avOut((s.p - .4) / .55); if (q <= 0 || s.a <= 0) continue;
    c.save(); c.translate(50, 50); c.rotate((-o.tm * 2.5 - s.spin * .5) * D); c.translate(-50, -50); c.globalAlpha = base * .8 * s.a; c.strokeStyle = '#fff'; c.lineWidth = 1.6; c.lineCap = 'round';
    for (const ar of s.v.arcs) { c.beginPath(); c.arc(50, 50, 41.5, ar[0] * D - Math.PI / 2, (ar[0] + (ar[1] - ar[0]) * q) * D - Math.PI / 2); c.stroke(); }
    c.restore();
  }
  const gr = 15 * o.glow * (1 + .05 * Math.sin((o.gt == null ? o.tm : o.gt) * 1.7));
  c.globalAlpha = base; g = c.createRadialGradient(50, 50, 0, 50, 50, gr); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.4, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(50, 50, gr, 0, 2 * Math.PI); c.fill();
  g = c.createRadialGradient(50, 50, 0, 50, 50, 50); g.addColorStop(.68, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.12)'); c.fillStyle = g; c.fill(o.seal);
  c.globalAlpha = base * .2; c.strokeStyle = '#fff'; c.lineWidth = .8; c.stroke(o.seal);
  c.restore(); c.globalAlpha = 1;
}
function ident(c, name, full, p, tm) {
  const v = avParams(name), cl = (x) => Math.min(1, Math.max(0, x));
  const back = 1 + .1 * Math.sin(Math.PI * cl(p / .6)) * (1 - cl(p));
  identDraw(c, { top: v.top, bottom: v.bottom, angle: v.angle, seal: v.seal, sets: [{ v: v, p: p, a: 1, spin: 0 }], full: full, tm: tm, alpha: cl(p / .2), z: (.78 + .22 * avOut(p / .45)) * back, glow: .5 + .5 * avOut(p / .5) });
}
// while a name is typed its avatar is shown too, and each change of the name glides into the next avatar: the colours and the
// outline slide across, the old petals and ring turn away as the new ones open
// rate: how fast the turning runs (1 at rest; the loader winds it up while a name is being resolved). g: real seconds, for the glow
const AM = { name: '', top: null, bottom: null, ang: 0, sets: [], last: 0, come: 0, t: 0, g: 0, rate: 1 };
function morphReset() { AM.name = ''; AM.top = null; AM.sets = []; AM.last = 0; AM.come = 0; AM.t = 0; AM.g = 0; AM.rate = 1; }
function morphDraw(c, name, now, full) {
  const dt = AM.last ? Math.min(.05, (now - AM.last) / 1000) : 0; AM.last = now; AM.t += dt * AM.rate; AM.g += dt;
  if (name !== AM.name) {
    const nv = avParams(name); AM.name = name;
    if (!AM.top) { AM.top = nv.top.slice(); AM.bottom = nv.bottom.slice(); AM.ang = nv.angle; }
    for (const s of AM.sets) s.live = false;
    AM.sets.push({ v: nv, p: AM.sets.length ? .1 : 0, a: 1, spin: 0, m: AM.sets.length ? 0 : 1, live: true }); if (AM.sets.length > 4) AM.sets.shift();
  }
  const live = AM.sets[AM.sets.length - 1]; if (!live) return;
  const v = live.v, k = 1 - Math.exp(-dt * 9);
  for (let i = 0; i < 3; i++) { AM.top[i] += (v.top[i] - AM.top[i]) * k; AM.bottom[i] += (v.bottom[i] - AM.bottom[i]) * k; }
  AM.ang += ((((v.angle - AM.ang) % 360) + 540) % 360 - 180) * k; AM.come = Math.min(1, AM.come + dt / .5);
  let gone = 0;
  for (const s of AM.sets) { if (s.live) { s.p = Math.min(1, s.p + dt / .75); s.m = Math.min(1, s.m + dt / .3); } else { s.a = Math.max(0, s.a - dt / .3); s.spin += dt * 140; gone += s.a; } }
  AM.sets = AM.sets.filter((s) => s.live || s.a > 0);
  const w = live.m * live.m * (3 - 2 * live.m), parts = [{ count: v.count, phase: v.phase, w: gone > 0 ? w : 1 }];
  if (gone > 0) for (const s of AM.sets) if (!s.live) parts.push({ count: s.v.count, phase: s.v.phase, w: (1 - w) * s.a / gone });
  identDraw(c, { top: AM.top, bottom: AM.bottom, angle: AM.ang, seal: parts.length === 1 ? v.seal : sealOf(parts), sets: AM.sets, full: full, tm: AM.t, gt: AM.g, alpha: Math.min(1, AM.come / .4), z: (.8 + .2 * avOut(AM.come)) * (1 + .06 * Math.sin(Math.PI * live.m) * (AM.sets.length > 1 ? 1 : 0)), glow: .6 + .4 * avOut(AM.come) });
}
// small still copies for the wall, drawn once each and kept
const AVI = new Map();
function identImg(name, px) {
  px = Math.max(8, Math.min(256, px | 0)); const k = name + '|' + px; let cv2 = AVI.get(k); if (cv2) return cv2;
  cv2 = document.createElement('canvas'); cv2.width = cv2.height = px; const c = cv2.getContext('2d'); c.setTransform(px / 100, 0, 0, px / 100, 0, 0); ident(c, name, false, 1, 0);
  if (AVI.size > 200) AVI.clear(); AVI.set(k, cv2); return cv2;
}
// the profile's own avatar: it opens when the profile comes up, then idles
let avc = null, avx = null, avT = 0, avSig = '';
function avatar(dt) {
  const r = root(), e = r && r.querySelector('.kav canvas.pic'); if (!e) return;
  if (e !== avc) { avc = e; avx = e.getContext('2d'); avSig = ''; }
  const px = Math.round(64 * Math.min((window.devicePixelRatio || 1) * 1.6, 3)); if (avc.width !== px) { avc.width = avc.height = px; avSig = ''; }
  const name = NM.l + '@' + NM.r, vis = still || (mode === 'intro' && !TY.on && T >= B.flip && T < B.back);   // a looked-up name's avatar is drawn by the loader
  if (!vis) { avT = 0; if (avSig !== 'off') { avx.setTransform(1, 0, 0, 1, 0, 0); avx.clearRect(0, 0, px, px); avSig = 'off'; } return; }
  avT += dt; avSig = 'on';
  avx.setTransform(px / 100, 0, 0, px / 100, 0, 0); avx.clearRect(0, 0, 100, 100);
  ident(avx, name, true, still ? 1 : (avT - .25) / 1.25, still ? 0 : Math.max(0, avT - 1.5));
  if (!avc.parentNode.classList.contains('has-pic')) avc.parentNode.classList.add('has-pic');
}

// ---- the last beat rhymes with the first. Once the proof is stamped the profile steps back, and the black around it fills with the
// profiles of other keynames. Each arrives as one character of a key, the way the opening grid is set, and opens into a small copy of
// the same page; they come out from behind the profile in the order the opening's characters went in. alice's stays the only one
// lit and full size. The small ones are a backdrop, drawn on a canvas of their own behind the card: the names are placeholders ----
const END_AT=1.5,END_K=.9,END_IN=.45,END_SPREAD=1.35,END_CAP=END_IN+END_SPREAD+.25;
const PEOPLE=['buffrr','mike','sara','leo','nina','omar','jun','ines','tom','maya','kofi','lena','raj','ana','noor','finn','yuki','dev','ivy','theo','zara','luca','mei','sol','ada','hugo','nico','rosa','sven','tess','umar','vera','wren','xavi','yara','zane','bo','cleo','dan','emi','gus','hana','ike','jade'];
let fv=null,fx=null,E=0,EA=0,FH=342,SEC=39,TOPS=30,BOTS=60,G=null,tiles=[],gsig='',fsig='';
const twk={i:-1,t:0,next:0};
function fcanvas(){const e=q('fv');if(e&&e!==fv){fv=e;fx=fv.getContext('2d');fsig=''}return e?fv:null}
// where the profile comes to rest, and the wall of small profiles around it. The profile is exactly three (or four) of them wide
// and tall, gaps included, so it reads as one of them seen close
function endGeo(){
  const rr=root();if(!rr||!W)return;
  const face=rr.querySelector('.ka-face'),xt=face&&face.querySelector('.xtra');
  if(face&&face.offsetWidth>0){const h=(face.offsetHeight-(xt?xt.offsetHeight:0))*380/face.offsetWidth;if(h>120)FH=h;const sc=face.querySelector('.lab.sec');if(sc&&sc.offsetHeight)SEC=sc.offsetHeight*380/face.offsetWidth}   // the rows' height with the X row shut, and their title's
  const s=[W,H,FH,SEC,yb,TOPS,BOTS].map(v=>v.toFixed(1)).join();if(s===gsig)return;gsig=s;fsig='';
  const k=END_K,CH0=186+FH,cw=400*k,ch=CH0*k,capH=60*U;
  const n=(W-cw)/2>=128?3:4,g=n===3?16:13,tw=(cw+g)/n-g,th=(ch+g)/n-g,px=tw+g,py=th+g;
  // centred with its line of words between the header and the controls; lower if that lets the row above it clear the header
  const mid=TOPS+Math.max(0,(H-TOPS-BOTS-ch-capH)/2)+ch/2,cyU=yb-98+CH0/2,cyT=Math.max(mid,Math.min(TOPS-14+py+ch/2,H-BOTS-capH-ch/2+14));
  rr.style.setProperty('--ecy',cyU.toFixed(1));rr.style.setProperty('--edy',(cyT-cyU).toFixed(1));rr.style.setProperty('--ek',k);
  const xa=W/2-cw/2,ya=cyT-ch/2;
  G={k,cw,ch,cyU,cyT,tw,th,m:tw/400,mv:th/CH0};tiles=[];twk.i=-1;
  const r=rng(4242);
  for(let j=-Math.ceil((ya+th)/py);ya+j*py<H;j++)for(let i=-Math.ceil((xa+tw)/px);xa+i*px<W;i++){
    if(i>=0&&i<n&&j>=0&&j<=n)continue;                         // the profile itself, and the line of words under it
    const x=xa+i*px,y=ya+j*py;if(x+tw<=0||y+th<=0)continue;
    const vx=clamp((Math.min(x+tw,W-6)-Math.max(x,6))/tw),vy=clamp((Math.min(y+th,H-BOTS+8)-Math.max(y,TOPS*.7))/th);if(vx*vy<=.04)continue;
    tiles.push({x,y,d:Math.hypot(x+tw/2-W/2,y+th/2-cyT),z:r(),tone:r(),v:Math.pow(vx*vy,1.6)});   // v: how much of it is inside the block
  }
  let far=1,near=1e9;for(const t of tiles){far=Math.max(far,t.d);near=Math.min(near,t.d)}
  tiles.sort((a,b)=>(a.d+a.z*px*.6)-(b.d+b.z*px*.6));
  tiles.forEach((t,i)=>{t.t0=END_IN+(tiles.length>1?i/(tiles.length-1):0)*END_SPREAD;t.who=PEOPLE[i%PEOPLE.length];t.f=clamp((t.d-near)/(far-near||1));t.seed=(t.z*997)|0;
    t.in=t.x+tw/2>24&&t.x+tw/2<W-24&&t.y+th/2>TOPS&&t.y+th/2<H-BOTS});
}
function rbox(c,x,y,w,h,r){r=Math.min(r,w/2,h/2);c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
// one small profile. u: seconds since it began to arrive; a: how bright it is; re: seconds into a re-read of its name, or -1
function drawTile(c,t,u,a,re){
  const tw=G.tw,th=G.th,m=G.m,mv=G.mv,mx=t.x+tw/2,avy=t.y+54*mv,tk=Math.floor(E*24);
  const out=ss(clamp((u-.5)/.35)),gl=clamp(u/.2)*(1-out);
  if(gl>0){                                                    // first, one character of a key
    const my=t.y+th/2;
    c.globalAlpha=gl*Math.min(1,a*1.7);c.fillStyle='#ffffff';c.font=`500 ${fs*(1-.6*out)}px ${MONO}`;c.textAlign='center';c.textBaseline='middle';
    c.fillText(HEX[(t.seed+tk)&15],mx,my+(avy-my)*out+(1-ss(clamp(u/.2)))*5*U);
  }
  const b=ss(clamp((u-.45)/.5));if(b<=0)return;
  const hot=re>=0?1-clamp(re/.9):0,A=b*a,z=.94+.06*b;
  c.save();c.translate(mx,t.y+th/2);c.scale(z,z);c.translate(-mx,-t.y-th/2);
  c.globalAlpha=A;rbox(c,t.x,t.y,tw,th,32*m);c.fillStyle='#131316';c.fill();
  c.globalAlpha=b*Math.min(1,a+hot*.3);c.lineWidth=1;c.strokeStyle=`rgba(255,255,255,${(.34+hot*.4).toFixed(3)})`;c.stroke();
  c.globalAlpha=A;c.drawImage(identImg(t.who+'@bitcoin',Math.ceil(68*m*dpr*1.1)),mx-34*m,avy-34*m,68*m,68*m);c.fillStyle='#ffffff';
  // its name is read out of key characters, from the left
  const full=t.who+'@bitcoin',L=full.length,e2=Math.min(33*m,tw*.86/(L*.6));
  c.font=`800 ${e2}px ${NAME}`;c.textAlign='left';c.textBaseline='alphabetic';
  const cw1=c.measureText('0').width,nx=mx-L*cw1/2,ny=t.y+131*mv;
  for(let j=0;j<L;j++){const on=u>.62+j*.04&&!(re>=0&&re<.12+j*.045);c.globalAlpha=A*(on?1:.42);c.fillText(on?full[j]:HEX[(t.seed+j*5+tk)&15],nx+j*cw1,ny)}
  // and the rows under it, as on the profile in front, only small: Pay, the title, and three verified accounts
  const row=i=>ss(clamp((u-.7-i*.07)/.35)),say=(s,x,y,al,al2)=>{c.globalAlpha=A*al;c.textAlign=al2;c.fillText(s,x,y)};
  c.textBaseline='middle';c.font=`600 ${14.5*m}px ${UI}`;say('Verified accounts',t.x+28*m,t.y+(281.6+SEC/2)*mv,.62*row(1),'left');
  c.globalAlpha=A*.1*row(1);rbox(c,t.x+10*m,t.y+206.6*mv,380*m,62*mv,22*m);c.fill();
  c.globalAlpha=A*.1*row(2);rbox(c,t.x+10*m,t.y+(280.6+SEC)*mv,380*m,(th-10*mv)-(280.6+SEC)*mv,24*m);c.fill();
  c.font=`600 ${17.5*m}px ${UI}`;say('Pay '+t.who,t.x+28*m,t.y+237.6*mv,.9*row(1),'left');
  const LB=['Website','X','GitHub'];
  for(let i=0;i<3;i++)say(LB[i],t.x+28*m,t.y+(317.6+SEC+62*i)*mv,.9*row(2+i),'left');
  c.font=`500 ${16*m}px ${UI}`;say('Choose how to pay',t.x+347*m,t.y+237.6*mv,.42*row(1),'right');
  for(let i=0;i<3;i++){const yc=t.y+(317.6+SEC+62*i)*mv,al=row(2+i);
    if(i)say(t.who,t.x+309*m,yc,.42*al,'right');
    c.globalAlpha=A*.5*al;c.beginPath();c.arc(t.x+334*m,yc,11*m,0,7);c.fill();
    if(i){c.globalAlpha=A*.1*al;c.fillRect(t.x+28*m,t.y+(286.6+SEC+62*i)*mv,344*m,Math.max(.5,m))}}
  c.restore();
}
function wall(){
  const c=fcanvas();if(!c||!W||!cv)return;
  if(c.width!==cv.width||c.height!==cv.height){c.width=cv.width;c.height=cv.height;fsig=''}
  if(EA<=0||!G){if(fsig!=='0'){fx.setTransform(1,0,0,1,0,0);fx.clearRect(0,0,c.width,c.height);fsig='0'}return}
  const settled=E>END_IN+END_SPREAD+1.6;
  if(settled&&E>=twk.next){                                    // at rest, now and then one of them reads its name out of its key again
    const pool=[];for(let i=0;i<tiles.length;i++)if(tiles[i].in&&i!==twk.i)pool.push(i);
    twk.i=pool.length?pool[Math.random()*pool.length|0]:-1;twk.t=E;twk.next=E+1.3+Math.random()*1.4;
  }
  const reading=twk.i>=0&&E-twk.t<1.1;
  const s=!settled||EA<1||reading?'':'k'+Math.round(cx*120)+','+Math.round(cy*120);
  if(s&&s===fsig)return;fsig=s;
  fx.setTransform(dpr,0,0,dpr,0,0);fx.clearRect(0,0,W,H);
  fx.save();fx.translate(-cx*5,-cy*4);                         // it hangs a little behind the profile, and shifts against the pointer
  for(let i=0;i<tiles.length;i++){const t=tiles[i],u=E-t.t0;if(u>0)drawTile(fx,t,u,EA*(.6-.34*ss(t.f))*(.25+.75*t.v),reading&&i===twk.i?E-twk.t:-1)}
  fx.restore();
  // the wall fades out toward the edges of the block
  fx.globalCompositeOperation='destination-out';fx.globalAlpha=1;
  const fade=(x,y,w,h,ax,ay,bx,by)=>{const g=fx.createLinearGradient(ax,ay,bx,by);g.addColorStop(0,'rgba(0,0,0,1)');g.addColorStop(1,'rgba(0,0,0,0)');fx.fillStyle=g;fx.fillRect(x,y,w,h)};
  fade(0,0,W,TOPS,0,TOPS*.25,0,TOPS);fade(0,H-BOTS-56,W,BOTS+56,0,H-BOTS+6,0,H-BOTS-56);fade(0,0,56,H,4,0,56,0);fade(W-56,0,56,H,W-4,0,W-56,0);
  fx.globalCompositeOperation='source-over';
}
// the button under the profile comes in once the wall has filled, and hands over to the search field: the field lifts, two rings
// go out from it, and its placeholder is read out of key characters into "yourname@bitcoin", the way the names on the stage are
let capOn=false;
function cta(on){
  const rr=root(),b=q('cta');if(!rr||!b)return;
  if(G)rr.style.setProperty('--capy',(((G.cyT+G.ch/2)*(parseFloat(rr.style.getPropertyValue('--s'))||1))+40).toFixed(1));
  if(on!==capOn){capOn=on;b.classList.toggle('is-on',on)}
}
function callField(){
  const f=field();if(!f)return;const form=f.closest('.hero-form')||f;
  if(!form.style.position)form.style.position='relative';
  form.classList.remove('is-called');void form.offsetWidth;form.classList.add('is-called');FT.call=still?0:performance.now();
  try{form.scrollIntoView({behavior:still?'auto':'smooth',block:'nearest'})}catch(x){}
  try{f.focus({preventScroll:true})}catch(x){f.focus()}
  const want='yourname@bitcoin',t0=performance.now();cancelAnimationFrame(self._kaPh);
  if(still){f.placeholder=want;return}
  (function step(now){
    const u=(now-t0)/1000;let o='';for(let j=0;j<want.length;j++)o+=u>.3+j*.05?want[j]:HEX[(j*7+Math.floor(now/45))&15];
    f.placeholder=o;if(u<.35+want.length*.05)self._kaPh=requestAnimationFrame(step);else f.placeholder=want;
  })(t0);
}

// the same call from a button further down the page (Check your name): the page goes back up to the field first, and the field
// answers once it has come to rest in view, so the lift and the rings are not spent while it is still off screen
function callFar(){
  const f=field();if(!f)return;const form=f.closest('.hero-form')||f;
  const seen=()=>{const b=form.getBoundingClientRect(),vh=window.innerHeight||document.documentElement.clientHeight;return b.top>=0&&b.bottom<=vh};
  cancelAnimationFrame(self._kaFar);
  if(seen()){callField();return}
  try{form.scrollIntoView({behavior:still?'auto':'smooth',block:'center'})}catch(x){form.scrollIntoView()}
  if(still){callField();return}
  const t0=performance.now();let last=null,same=0;
  (function step(now){
    if(self._kaDead)return;
    const y=form.getBoundingClientRect().top;same=last!==null&&Math.abs(y-last)<.5?same+1:0;last=y;
    if((same>=6&&seen())||same>=24||now-t0>2600){callField();return}
    self._kaFar=requestAnimationFrame(step);
  })(t0);
}


// stage fit and the touch target
function fit() { const r = root(); if (!r) return; const kw = parseFloat(getComputedStyle(r).getPropertyValue('--kw')) || 690;   // --kw: the width the scene needs, narrower on phones
  const cw = r.clientWidth, ch = r.clientHeight, s = Math.max(.5, Math.min(1.1, ch / 740, cw / 440)); r.style.setProperty('--s', s.toFixed(3)); r.style.setProperty('--w', (cw / s).toFixed(1)); r.style.setProperty('--h', (ch / s).toFixed(1)); }
function aim() {
  const vp = q('vp'), face = vp && vp.closest('.ka-face'); if (!face) return;
  let x = 0, y = 0; for (let e = vp; e && e !== face; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
  face.style.setProperty('--fx', (x + vp.offsetWidth * .62) + 'px'); face.style.setProperty('--fy', (y + vp.offsetHeight * .5) + 'px');
}

const FLAGS = { 'is-flip': ['flip', 'back'], 'is-open': ['open', 'clear'], 'is-tapped': ['tap', 'clear'], 'is-proof': ['proof', 'clear'], 'is-c1': ['c1', 'gone'], 'is-c2': ['c2', 'gone'], 'is-sealed': ['seal', 'gone'] };
let T_END = B.seal + 4.3;                                   // it plays once and rests here, on the profile among the others
const BEAT_AT = [0, B.name, B.flip, B.open, B.seal], BEAT_TO = [B.name, B.flip, B.open, B.seal, T_END];
function setFlags(T) { const rig = q('rig'); if (!rig) return; for (const c in FLAGS) { const on = T >= B[FLAGS[c][0]] && T < B[FLAGS[c][1]]; if (rig.classList.contains(c) !== on) rig.classList.toggle(c, on); } }
function snap() { const rig = q('rig'); if (!rig) return; rig.classList.add('noanim'); requestAnimationFrame(() => requestAnimationFrame(() => { const r = q('rig'); if (r) r.classList.remove('noanim'); })); }

const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let T = 0, last = 0, playing = false, ended = false, ready = false, inView = false, autoPaused = false, begun = false, beat = -2, loopK = 0, tx = 0, ty = 0, cx = 0, cy = 0;
function ui() {
  const pp = q('pp'), r = root(), st = ended ? 'replay' : playing ? 'pause' : 'play';
  if (pp && pp.getAttribute('data-s') !== st) { pp.setAttribute('data-s', st); pp.setAttribute('aria-label', st === 'replay' ? 'Replay' : st === 'pause' ? 'Pause' : 'Play'); }
  if (r) r.classList.toggle('is-paused', !playing && !ended && begun);
  const resetting = T >= B.clear; let n = -1;
  for (let i = 0; i < 5; i++) {
    const b = q('b' + i); if (!b) continue;
    const f = resetting ? 0 : clamp((T - BEAT_AT[i]) / (BEAT_TO[i] - BEAT_AT[i]));
    if (b.firstElementChild) b.firstElementChild.style.setProperty('--f', f.toFixed(3));
    if (!resetting && T >= BEAT_AT[i]) n = i;
  }
  if (n !== beat) { beat = n; for (let i = 0; i < 5; i++) { const b = q('b' + i); if (!b) continue; if (i === n) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); } }
}
function paint() {
  if (!canvas()) return;
  if (!W) { layout(); if (!W) return; }
  if (TY.on) { drawType(performance.now()); sig = 't'; return; }
  if (mode === 'resolve' && !still) { drawLoad(performance.now()); sig = 'l'; return; }
  if (T < B.fresh) {
    const t = T * RATE;
    if (t <= T_STATIC) { draw(t, keyFor(loopK), T); sig = playing ? '' : 'p'; }
    else if (sig !== 's' + loopK) { draw(T_STATIC, keyFor(loopK), T); sig = 's' + loopK; }
  } else if (sig !== 'r' + loopK) { draw(0, keyFor(loopK + 1), T); sig = 'r' + loopK; }   // a fresh key is waiting when the card turns back
}
function tick(now) {
  if (self._kaDead) return;
  const dt = Math.min((now - last) / 1000, .1); last = now;
  if (playing) {
    T += dt * SPEED;
    if (T >= T_END && T < B.clear) { T = T_END; playing = false; ended = true; }   // rest
    if (T >= B.loop) { T -= B.loop; loopK++; sig = ''; }                             // a replay has finished clearing; start over
  }
  if (root()) {
    if (canvas() && !W) sig = '';
    setFlags(T);
    const inEnd = mode === 'intro' && !TY.on && T >= B.seal + END_AT && T < B.clear;   // the ending keeps a clock of its own, so it lives on while the story rests
    if (inEnd) { if (playing || ended) E += dt; if (E < 1.2) endGeo(); }
    EA += ((inEnd ? 1 : 0) - EA) * Math.min(1, dt * (inEnd ? 12 : 8)); if (inEnd && EA > .999) EA = 1; if (!inEnd && EA < .01) { EA = 0; E = 0; }
    if (playing || sig === '' || TY.on || mode === 'resolve') paint();
    wall(); cta(inEnd && E >= END_CAP && !leaving); avatar(dt);
    ui(); chrome(); fieldTint(dt);
    cx += (tx - cx) * .06; cy += (ty - cy) * .06;
    const scene = q('scene');
    if (scene) { scene.style.setProperty('--py', (cx * 3).toFixed(2) + 'deg'); scene.style.setProperty('--px', (-cy * 2.5).toFixed(2) + 'deg'); }
  }
  self._kaRaf = requestAnimationFrame(tick);
}
let leaving = false;
function again() {                                              // replay from rest: the whole profile fades out where it stands, then the story opens on a new key
  if (leaving) return; leaving = true;
  const f = q('fit'); if (f) f.style.opacity = 0;
  clearTimeout(self._kaJumpT);
  self._kaJumpT = setTimeout(() => { leaving = false; loopK++; T = 0; E = 0; EA = 0; sig = ''; ended = false; snap(); setFlags(0); playing = true; autoPaused = false; begun = true; const g = q('fit'); if (g) g.style.opacity = 1; }, 240);
}
function play() { if (ended) { again(); return; } playing = true; autoPaused = false; begun = true; }
function jump(i) {
  if (still || !ready) return;
  const f = q('fit'); if (f) f.style.opacity = 0;
  clearTimeout(self._kaJumpT); leaving = false;
  self._kaJumpT = setTimeout(() => { T = BEAT_AT[i] + .001; sig = ''; ended = false; snap(); setFlags(T); playing = true; autoPaused = false; begun = true; const g = q('fit'); if (g) g.style.opacity = 1; }, 180);
}
function gate() {                                              // runs only while it can be seen
  if (!ready || still) return;
  const vis = inView && !document.hidden;
  if (vis && !begun) play();
  else if (vis && autoPaused) play();
  else if (!vis && playing) { playing = false; autoPaused = true; }
}
function stillOn() { const rig = q('rig'); if (rig) for (const c in FLAGS) if (!rig.classList.contains(c)) rig.classList.add(c); }   // with motion reduced the whole story is one still frame: everything shown
function relayout() { fit(); aim(); if (canvas()) layout(); if (still && W) { stillOn(); draw(T_STATIC, keyFor(0), 0); avatar(0); fieldTint(1); } }

// the controls under the stage call these
self._kaToggle = () => { if (!ready || still) return; if (playing) { playing = false; autoPaused = false; } else play(); };
self._kaJump = jump;

// ---- the block answers to the search field: type a name and it is mirrored live; press Enter (or pick one of the two names under
// the field) and it resolves it. Resolving runs the same loader (the key drawn into the symbol) and ends on that name's profile.
// Typing only mirrors what is typed, live. Nothing is fetched here: the rows are placeholders until the site's own lookup is wired in ----
let NM = { l: 'alice', r: 'bitcoin' }, LBL = { top: 'Your keyname', cap: 'tied to your public key' }, mode = 'intro', SPEED = 1;
const T_END_INTRO = T_END, T_END_RES = B.open - .05;
const TY = { on: false, l: '', r: 'bitcoin', explicit: false, born: [], lw: -1, em: 36 };
const wide = window.matchMedia ? window.matchMedia('(min-width: 901px)') : { matches: true };
const clean = (s) => s.toLowerCase().replace(/[^a-z0-9_.-]/g, '');
function parse(v) { v = String(v || '').trim(); const i = v.indexOf('@'); const l = clean(i < 0 ? v : v.slice(0, i)).slice(0, 16), r = i < 0 ? '' : clean(v.slice(i + 1)).slice(0, 12); return { l: l, r: r || 'bitcoin', explicit: i >= 0 }; }
function field() { const r = root(), h = r && r.closest ? r.closest('.hero') : null; return h ? h.querySelector('#lookup') : null; }
function setTexts() {
  const r = root(); if (!r) return;
  const lab = r.querySelector('.ka-face>.lab:not(.sec)'); if (lab) lab.textContent = 'Signed by ' + NM.l;
  const v = r.querySelectorAll('.ka-face .acct .val');
  for (let i = 0; i < v.length; i++) v[i].textContent = NM.l === 'alice' ? (i === 0 ? 'example.com' : 'yourhandle') : i === 0 ? '' : NM.l;   // alice's rows are fixed placeholders
  const av = r.querySelector('.kav b'); if (av) av.textContent = NM.l.slice(0, 2);
  const pb = r.querySelector('.ka-face>.pay b'); if (pb) pb.textContent = 'Pay ' + NM.l;
  const fw = r.querySelector('.kfree .who'); if (fw) fw.textContent = NM.l + '@' + NM.r;
}
function start(l, r, full) {                                   // run the loader for a name; full: the whole story, as for alice
  if (!ready && !still) return;
  if (!full && !still) { lookup(l, r); return; }             // a looked-up name: the avatar is the loader
  NM = { l: l, r: r }; mode = full ? 'intro' : 'resolve'; TY.on = false;
  LBL = full ? { top: 'Your keyname', cap: 'tied to your public key' } : { top: 'Keyname', cap: 'tied to its public key' };
  T_END = full ? T_END_INTRO : T_END_RES; SPEED = full ? 1 : 1.3;
  if (still) { setTexts(); layout(); draw(T_STATIC, keyFor(0), 0); avatar(0); fieldTint(1); return; }
  const f = q('fit'); if (f) f.style.opacity = 0;
  clearTimeout(self._kaJumpT); leaving = true;
  self._kaJumpT = setTimeout(() => { leaving = false; loopK++; T = 0; E = 0; EA = 0; sig = ''; ended = false; setTexts(); layout(); snap(); setFlags(0); playing = true; autoPaused = false; begun = true; const g = q('fit'); if (g) g.style.opacity = 1; }, 180);
}
function typeIn(v) {                                           // mirror what is being typed
  const p = parse(v);
  if (!p.l || !wide.matches || still) { if (TY.on) { TY.on = false; sig = ''; } return; }
  const now = performance.now();
  if (!TY.on) { TY.on = true; TY.l = ''; TY.born = []; TY.lw = -1; morphReset(); playing = false; autoPaused = false; if (!ended) { T = T_END; ended = true; } }
  for (let i = 0; i < p.l.length; i++) if (TY.l[i] !== p.l[i] || TY.born[i] == null) TY.born[i] = now;
  TY.born.length = p.l.length; TY.l = p.l; TY.r = p.r; TY.explicit = p.explicit;
}
function drawType(now) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
  ctx.font = `800 100px ${NAME}`;
  const m = (s) => ctx.measureText(s).width / 100, xs = [...TY.l].map((c, i) => m(TY.l.slice(0, i + 1)) - m(c)), lwT = m(TY.l), rw = m(TY.r);
  if (TY.lw < 0) { TY.lw = lwT; TY.em = Math.min(W * .8 / (lwT + 1.04 + rw), 36); }
  TY.lw += (lwT - TY.lw) * .2; TY.em += (Math.min(W * .8 / (lwT + 1.04 + rw), 36) - TY.em) * .2;   // the symbol and the ending glide along as letters come and go
  const e = TY.em, lw = TY.lw, xa = (W - (lw + 1.04 + rw) * e) / 2;
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  { const S = 76 * U, top = yb - 36 * 1.04 - 8 * U - S;       // the avatar this name would get; it changes with every letter
    AM.rate = 1; ctx.save(); ctx.translate(W / 2 - S / 2, top); ctx.scale(S / 100, S / 100); morphDraw(ctx, TY.l + '@' + TY.r, now, true); ctx.restore(); ctx.fillStyle = '#ffffff'; }
  ctx.globalAlpha = .5; ctx.font = `600 ${15 * U}px ${UI}`; ctx.fillText('Press Enter to resolve it', W / 2, yb + 36 * .16 + 32 * U);
  ctx.font = `800 ${e}px ${NAME}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  for (let i = 0; i < TY.l.length; i++) { const a = clamp((now - TY.born[i]) / 170), k = 1 - Math.pow(1 - a, 3); ctx.globalAlpha = k; ctx.fillText(TY.l[i], xa + xs[i] * e, yb + (1 - k) * .2 * e); }
  const B2 = 1.67 * e, s2 = B2 / 48;
  ctx.globalAlpha = TY.explicit ? 1 : .5;                       // "@bitcoin" stays faint until it is typed
  ctx.save(); ctx.translate(xa + (lw - .2) * e + .439 * B2, yb - 1.07 * e + .39 * B2); ctx.scale(s2, s2); ctx.translate(-CX, -CY);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = SW_IN; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.setLineDash([]); ctx.stroke(ringPath); strokePart(ctx, swirlPath, LS, 0, L_TAIL);
  ctx.restore(); ctx.setLineDash([]);
  ctx.fillText(TY.r, xa + (lw + 1.04) * e, yb);
  ctx.globalAlpha = 1;
}
// ---- looking a name up: its avatar is the loader. It opens large in the middle of the block and turns faster while the name is
// being resolved, then drops into the avatar's place on the profile as the profile comes up around it. A name nobody has
// registered gets the same drop, onto a card that offers it. Nothing is fetched yet: TAKEN and LD_WAIT stand in for the answer ----
const TAKEN = new Set(['alice'].concat(PEOPLE)), LD_IN = .5, LD_WAIT = 1.4, LD_DROP = .75;
const LD = { t0: 0, from: null, ra0: 1, found: true };
function nameFit(l, r, cap, maxW) { ctx.font = `800 100px ${NAME}`; const m = (s) => ctx.measureText(s).width / 100; return Math.min(maxW / (m(l) + 1.04 + m(r)), cap); }
function nameWord(l, r, e, cx, y, a, ra) {                       // the name with the keyname's at, centred on cx, baseline y
  ctx.font = `800 100px ${NAME}`; const m = (s) => ctx.measureText(s).width / 100, lw = m(l), rw = m(r), xa = cx - (lw + 1.04 + rw) * e / 2;
  ctx.font = `800 ${e}px ${NAME}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#ffffff'; ctx.globalAlpha = a; ctx.fillText(l, xa, y);
  const B2 = 1.67 * e, s2 = B2 / 48; ctx.globalAlpha = a * ra;
  ctx.save(); ctx.translate(xa + (lw - .2) * e + .439 * B2, y - 1.07 * e + .39 * B2); ctx.scale(s2, s2); ctx.translate(-CX, -CY);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = SW_IN; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.setLineDash([]); ctx.stroke(ringPath); strokePart(ctx, swirlPath, LS, 0, L_TAIL);
  ctx.restore(); ctx.setLineDash([]); ctx.fillText(r, xa + (lw + 1.04) * e, y); ctx.globalAlpha = 1;
}
function lookup(l, r) {
  // if this very name is on screen from typing, the loader starts from that avatar where it stands
  const typed = TY.on && W && AM.name === l + '@' + r;
  const from = typed ? { x: W / 2, y: yb - 36 * 1.04 - 8 * U - 38 * U, s: 76 * U, ny: yb, e: TY.em } : null, ra0 = typed && !TY.explicit ? .5 : 1;
  const begin = () => {
    leaving = false; NM = { l: l, r: r }; mode = 'resolve'; TY.on = false; LBL = { top: 'Keyname', cap: 'tied to its public key' }; T_END = T_END_RES; SPEED = 1;
    LD.t0 = performance.now(); LD.from = from; LD.ra0 = ra0; LD.found = r === 'bitcoin' && TAKEN.has(l);
    if (!from) morphReset();
    T = 0; E = 0; EA = 0; sig = ''; ended = true; playing = false; autoPaused = false; begun = true;
    setTexts(); layout(); snap(); setFlags(0);
    const g = q('fit'); if (g) g.style.opacity = 1;
  };
  clearTimeout(self._kaJumpT);
  if (from) begin(); else { leaving = true; const f = q('fit'); if (f) f.style.opacity = 0; self._kaJumpT = setTimeout(begin, 180); }
}
function drawLoad(now) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
  const tau = (now - LD.t0) / 1000, name = NM.l + '@' + NM.r;
  const u = ss(clamp(tau / LD_IN)), dq = clamp((tau - LD_IN - LD_WAIT) / LD_DROP), d = dq < .5 ? 4 * dq * dq * dq : 1 - Math.pow(2 - 2 * dq, 3) / 2;
  if (dq > 0 && T !== T_END_RES) T = T_END_RES;                  // the profile starts to come up as the avatar starts down
  // three poses: where it starts (over the typed name, when it was being typed), the loader, its place on the profile
  const SL = Math.min(220, W * .46, H * .32), ly = Math.max(SL / 2 + 96, Math.min(H * .38, yb + 40));
  const P1 = { x: W / 2, y: ly, s: SL, ny: ly + SL / 2 + 64, e: nameFit(NM.l, NM.r, 34, W * .84) }, P0 = LD.from || P1;
  const P2 = { x: W / 2, y: yb - 39, s: 70, ny: yb + PDY, e: Math.min(nameFit(NM.l, NM.r, 36, W * .8) * NAME_K, nameFit(NM.l, NM.r, 99, 356)) };
  const at = (k) => { const a = P0[k] + (P1[k] - P0[k]) * u; return a + (P2[k] - a) * d; };
  const land = clamp((tau - LD_IN - LD_WAIT - LD_DROP) / .3), s = at('s') * (1 + .05 * Math.sin(Math.PI * land));   // it settles with one small swell
  AM.rate = 1 + 8 * ss(clamp(tau / .6)) * (1 - d);               // it turns faster while the name is being resolved
  ctx.save(); ctx.translate(at('x') - s / 2, at('y') - s / 2); ctx.scale(s / 100, s / 100); morphDraw(ctx, name, now, true); ctx.restore();
  nameWord(NM.l, NM.r, at('e'), W / 2, at('ny'), LD.from ? 1 : clamp(tau / .3), LD.ra0 + (1 - LD.ra0) * u);
  ctx.fillStyle = '#ffffff'; ctx.textBaseline = 'middle'; ctx.font = `600 ${15 * U}px ${UI}`;
  if (LD.from && tau < .15) { ctx.globalAlpha = .5 * (1 - tau / .15); ctx.textAlign = 'center'; ctx.fillText('Press Enter to resolve it', W / 2, yb + 36 * .16 + 32 * U); }
  const sa = .55 * clamp((tau - .2) / .25) * (1 - clamp(dq / .25));
  if (sa > 0) { const w = ctx.measureText('Resolving').width, y = P1.ny + 34 * U; ctx.globalAlpha = sa; ctx.textAlign = 'left'; ctx.fillText('Resolving', W / 2 - w / 2, y); ctx.fillText('...'.slice(0, Math.floor(tau * 3) % 4), W / 2 + w / 2 + 2, y); }
  ctx.globalAlpha = 1;
}
// ---- the search field's edge. Empty, it is a plain black line round the field. Holding a name, it becomes that name's seal: the
// same line ripples (count and phase from the avatar), in softer versions of the name's two avatar colours. Everything eases
// from one state to the next at the avatar's pace ----
// With the caret in the empty field the black line ripples slightly. When the field is called (Create your profile), the line
// runs through a few names' seals, colours and all, and lands on the one in the placeholder before it settles
const FT = { name: null, a: null, b: null, g: 0, amp: 0, t: 0, come: 0, waves: [], call: 0 }, FT_INK = [28, 25, 23], FT_REST = 'alice@bitcoin';
const FT_CALL = ['nina@bitcoin', 'mike@bitcoin', 'buffrr@bitcoin', 'yourname@bitcoin'], FT_STEP = .28, FT_HOLD = 1.5;
function fieldTint(dt) {                                        // dt of 1 or more: no easing
  const f = field(); if (!f) return;
  const form = f.closest('.hero-form') || f, cvs = form.querySelector('canvas.hf-seal'); if (!cvs) return;
  const cw = form.offsetWidth, ch = form.offsetHeight; if (!cw || !ch) return;
  const p = parse(f.value), on = !!p.l, k = dt >= 1 ? 1 : 1 - Math.exp(-9 * dt), focus = f.ownerDocument.activeElement === f;
  const ct = FT.call ? (performance.now() - FT.call) / 1000 : 99, calling = !on && ct < FT_HOLD, lit = on || calling;
  const name = on ? p.l + '@' + p.r : calling ? FT_CALL[Math.min(FT_CALL.length - 1, Math.floor(ct / FT_STEP))] : FT_REST, v = avParams(name);
  const ta = lit ? v.ftop : FT_INK, tb = lit ? v.fbottom : FT_INK;
  if (!FT.a) { FT.a = ta.slice(); FT.b = tb.slice(); FT.g = v.angle; }
  if (name !== FT.name) { FT.name = name; for (const w of FT.waves) w.live = false; FT.waves.push({ k: 2 * v.count + 6, ph: v.phase, w: FT.waves.length ? 0 : 1, live: true }); if (FT.waves.length > 4) FT.waves.shift(); }
  for (let i = 0; i < 3; i++) { FT.a[i] += (ta[i] - FT.a[i]) * k; FT.b[i] += (tb[i] - FT.b[i]) * k; }
  if (lit) FT.g += ((((v.angle - FT.g) % 360) + 540) % 360 - 180) * k;
  for (const w of FT.waves) w.w += ((w.live ? 1 : 0) - w.w) * k;
  FT.waves = FT.waves.filter((w) => w.live || w.w > .01);
  const amp = lit ? 1 : focus ? .4 : 0;                         // flat at rest, a slight ripple with the caret, the full one for a name
  FT.amp += (amp - FT.amp) * k; if (!amp && FT.amp < .004) FT.amp = 0;
  FT.come = dt >= 1 ? 1 : Math.min(1, FT.come + dt / .3); if (dt < 1) FT.t += dt;
  if (!form.classList.contains('is-seal')) form.classList.add('is-seal');
  const m = 8, d = Math.min(window.devicePixelRatio || 1, 3), pw = Math.round((cw + 2 * m) * d), ph = Math.round((ch + 2 * m) * d);
  if (cvs.width !== pw || cvs.height !== ph) { cvs.width = pw; cvs.height = ph; }
  const c = cvs.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, cw + 2 * m, ch + 2 * m);
  // round the field's own outline (a pill), pushed in and out by the ripple
  const r = Math.min(ch, cw) / 2, L = Math.max(0, cw - 2 * r), P = 2 * L + 2 * Math.PI * r, N = Math.ceil(P / 2.5), drift = FT.t * .7;
  c.beginPath();
  for (let i = 0; i < N; i++) {
    const sd = (i / N) * P, th = (i / N) * 2 * Math.PI; let x, y, nx, ny, ea = 1;    // ea: the ripple is gentler round the two ends, so they stay round
    if (sd < L) { x = r + sd; y = 0; nx = 0; ny = -1; }
    else if (sd < L + Math.PI * r) { const a = -Math.PI / 2 + (sd - L) / r; nx = Math.cos(a); ny = Math.sin(a); x = cw - r + r * nx; y = r + r * ny; ea = 1 - .55 * Math.cos(a); }
    else if (sd < 2 * L + Math.PI * r) { x = cw - r - (sd - L - Math.PI * r); y = ch; nx = 0; ny = 1; }
    else { const a = Math.PI / 2 + (sd - 2 * L - Math.PI * r) / r; nx = Math.cos(a); ny = Math.sin(a); x = r + r * nx; y = r + r * ny; ea = 1 + .55 * Math.cos(a); }
    let off = 0; for (const w of FT.waves) off += w.w * Math.cos(w.k * th + w.ph + drift);
    off = (.2 + 1.7 * ea * off) * FT.amp;
    if (i) c.lineTo(m + x + nx * off, m + y + ny * off); else c.moveTo(m + x + nx * off, m + y + ny * off);
  }
  c.closePath();
  const ga = FT.g * Math.PI / 180, dx = -Math.sin(ga), dy = Math.cos(ga), ext = Math.abs(dx) * cw / 2 + Math.abs(dy) * ch / 2, mx = m + cw / 2, my = m + ch / 2;   // the avatar's angle 0 runs top to bottom
  const col = (x) => 'rgb(' + Math.round(x[0]) + ',' + Math.round(x[1]) + ',' + Math.round(x[2]) + ')';
  const g = c.createLinearGradient(mx - dx * ext, my - dy * ext, mx + dx * ext, my + dy * ext); g.addColorStop(0, col(FT.a)); g.addColorStop(1, col(FT.b));
  c.globalAlpha = FT.come; c.strokeStyle = g; c.lineWidth = 2; c.lineJoin = 'round'; c.stroke(); c.globalAlpha = 1;
}
let chromeSig = '';
function chrome() {                                            // tells the block's styles what state it is in
  const r = root(), st = r && r.parentNode; if (!st || !st.classList) return;
  const done = !TY.on && (mode === 'intro' ? T >= B.seal + END_AT && T < B.clear : ended);   // the proof has been stamped: the card goes, the profile stays
  const free = mode === 'resolve' && !TY.on && !LD.found;
  const s = (ended && !TY.on ? 'r' : '') + (TY.on ? 't' : '') + (mode !== 'intro' || TY.on ? 'u' : '') + (done ? 'd' : '') + (free ? 'f' : '');
  if (s === chromeSig && st.classList.contains('is-live')) return; chromeSig = s;
  st.classList.add('is-live'); st.classList.toggle('is-done', done); st.classList.toggle('is-wall', done && mode === 'intro'); st.classList.toggle('is-rest', s.indexOf('r') >= 0); st.classList.toggle('is-type', s.indexOf('t') >= 0); st.classList.toggle('is-user', s.indexOf('u') >= 0); st.classList.toggle('is-free', free);
}
const own = (e) => { const r = root(), h = r && r.closest ? r.closest('.hero') : null; if (!h) return null; const p = e.composedPath ? e.composedPath() : [e.target]; return p.indexOf(h) >= 0 ? p[0] : null; };
// Restart the hero's idle demo. The host calls this (via self._kaHome) when the
// viewer returns to the hero from an in-place resolve, so it's never left frozen
// on an end/preview/key frame — it always comes back animating from the top.
const resetHero = () => { const f = field(); if (f) f.value = ''; start('alice', 'bitcoin', true); };
const go = () => { const f = field(), p = parse(f && f.value); if (!p.l) return; if (onResolve) { onResolve(p.l + '@' + p.r); return; } start(p.l, p.r, false); };
const onInput = (e) => { const t = own(e); if (t && t.id === 'lookup') { typeIn(t.value); if (still) fieldTint(1); } };
const go2 = () => {                                            // the same lookup from the field in the closing panel: it hands the name to the hero and goes back up to it
  const r = root(), m = r && r.closest ? r.closest('.site-main') : null, f2 = m ? m.querySelector('#lookup2') : null, p = parse(f2 && f2.value); if (!p.l) return;
  const f = field(); if (f) f.value = p.l + '@' + p.r; try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (x) { window.scrollTo(0, 0); }
  if (onResolve) { onResolve(p.l + '@' + p.r); return; }
  start(p.l, p.r, false);
};
const first = (e) => (e.composedPath ? e.composedPath()[0] : e.target);
const onKey = (e) => { const t0 = first(e); if (t0 && t0.id === 'lookup2' && e.key === 'Enter') { e.preventDefault(); go2(); return; } const t = own(e); if (t && t.id === 'lookup' && e.key === 'Enter') { e.preventDefault(); go(); } };
const onClick = (e) => {
  const t0 = first(e); if (t0 && t0.closest && t0.closest('[data-go2]')) { e.preventDefault(); go2(); return; }
  if (t0 && t0.closest && t0.closest('[data-call]')) { e.preventDefault(); callFar(); return; }   // Check your name, anywhere on the page
  const t = own(e); if (!t || !t.closest) return;
  if (t.closest('[data-go]')) { e.preventDefault(); go(); return; }
  if (t.closest('[data-cta]')) { e.preventDefault(); callField(); return; }
  if (t.closest('[data-reg]')) { e.preventDefault(); const g = t.ownerDocument.getElementById('get'); if (g) { try { g.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' }); } catch (x) { g.scrollIntoView(); } } return; }
  const b = t.closest('[data-pick]'); if (!b) return;
  e.preventDefault(); const p = parse(b.getAttribute('data-pick')), f = field(), me = p.l === 'alice';
  if (f) f.value = me ? '' : p.l + '@' + p.r;
  if (!me && onResolve) { onResolve(p.l + '@' + p.r); return; }   // a real name resolves in place; alice stays the demo
  start(p.l, p.r, me);
};
document.addEventListener('input', onInput, true); document.addEventListener('keydown', onKey, true); document.addEventListener('click', onClick, true);
const onFocus = () => { if (still) setTimeout(() => { if (!self._kaDead) fieldTint(1); }, 0); };
document.addEventListener('focusin', onFocus, true); document.addEventListener('focusout', onFocus, true);
const toggle0 = self._kaToggle;                                // after a lookup, the round button goes back to alice's story
self._kaToggle = () => { if (mode !== 'intro' && ended && !TY.on) { const f = field(); if (f) f.value = ''; start('alice', 'bitcoin', true); return; } toggle0(); };
// On the real window so the host (page.tsx) can call it on Back. relayout()
// FIRST recomputes --w/--h/--s and the canvas buffer for the hero's current size
// (otherwise it can come back sized for a stale layout — the grid only filling
// part of the panel until the next resize), then the demo restarts.
window._kaHome = () => { relayout(); resetHero(); };
self._kaWhat = () => {                                         // the chip over the headline → play the quick-intro video
  let ov = document.getElementById('ka-video');
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'ka-video';
    ov.className = 'ka-video';
    const box = document.createElement('div');
    box.className = 'ka-video-box';
    const vid = document.createElement('video');
    vid.className = 'ka-video-el';
    vid.src = '/nacho-quick-intro.mp4';
    vid.controls = true;
    vid.preload = 'auto';
    vid.setAttribute('playsinline', '');
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'ka-video-x';
    x.setAttribute('aria-label', 'Close');
    x.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    box.appendChild(x); box.appendChild(vid); ov.appendChild(box);
    document.body.appendChild(ov);
    const close = () => { try { vid.pause(); } catch (e) {} ov.classList.remove('on'); document.documentElement.style.overflow = ''; };
    ov.addEventListener('click', (e) => { if (e.target === ov) close(); });
    x.addEventListener('click', close);
    vid.addEventListener('ended', close);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && ov.classList.contains('on')) close(); });
    ov._vid = vid;
  }
  const vid = ov._vid;
  ov.classList.add('on');
  document.documentElement.style.overflow = 'hidden';
  try { vid.currentTime = 0; const p = vid.play(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
};
self._kaOff = () => { document.removeEventListener('input', onInput, true); document.removeEventListener('keydown', onKey, true); document.removeEventListener('click', onClick, true); document.removeEventListener('focusin', onFocus, true); document.removeEventListener('focusout', onFocus, true); };

let tries = 0;
(function wait() {
  if (self._kaDead) return;
  if (!root() || !canvas()) { if (tries++ < 300) self._kaW = requestAnimationFrame(wait); return; }
  fit(); aim(); layout();
  if (window.ResizeObserver) { self._kaRo = new ResizeObserver(relayout); self._kaRo.observe(ka); }
  self._kaFit = relayout; window.addEventListener('resize', relayout);
  if (document.fonts) { document.fonts.load('800 40px Inter').then(relayout, () => {}); document.fonts.load('800 40px "JetBrains Mono"').then(relayout, () => {}); document.fonts.load('500 20px "JetBrains Mono"').then(relayout, () => {}); if (document.fonts.ready) document.fonts.ready.then(relayout); }
  if (still) {
    stillOn(); draw(T_STATIC, keyFor(0), 0);
    let avTry = 0; (function avStill() { if (self._kaDead) return; stillOn(); if (!FT.come) fieldTint(1); if (!avc || !avc.isConnected || !avc.parentNode.classList.contains('has-pic')) avatar(0); if (avTry++ < 240) requestAnimationFrame(avStill); })();   // the profile may not be laid out yet, and the page may set it again
    return;
  }
  const go = () => { if (ready || self._kaDead) return; ready = true; relayout(); snap(); setFlags(0); last = performance.now(); self._kaRaf = requestAnimationFrame(tick); gate(); };
  snap(); setFlags(0); draw(0, keyFor(0), 0);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(go);
  self._kaGo = setTimeout(go, 1500);
  if ('IntersectionObserver' in window) { self._kaIo = new IntersectionObserver((es) => { inView = es[es.length - 1].isIntersecting; gate(); }, { threshold: .35 }); self._kaIo.observe(ka); } else inView = true;
  self._kaVis = gate; document.addEventListener('visibilitychange', gate);
  self._kaMove = (e) => { tx = (e.clientX / window.innerWidth - .5) * 2; ty = (e.clientY / window.innerHeight - .5) * 2; };
  window.addEventListener('pointermove', self._kaMove);
})();
}
_kaStop() {
this._kaDead = true;
window._kaHome = null;
if (this._kaOff) { this._kaOff(); this._kaOff = null; }
clearTimeout(this._kaGo); clearTimeout(this._kaJumpT); cancelAnimationFrame(this._kaW); cancelAnimationFrame(this._kaRaf); cancelAnimationFrame(this._kaPh); cancelAnimationFrame(this._kaFar);
if (this._kaRo) this._kaRo.disconnect();
if (this._kaIo) this._kaIo.disconnect();
if (this._kaFit) window.removeEventListener('resize', this._kaFit);
if (this._kaVis) document.removeEventListener('visibilitychange', this._kaVis);
if (this._kaMove) window.removeEventListener('pointermove', this._kaMove);
if (this._kaProbe && this._kaProbe.parentNode) this._kaProbe.parentNode.removeChild(this._kaProbe);
}
_mhFind(node) {
var el = node.querySelector && node.querySelector('.mh');
if (el) return el;
var all = node.querySelectorAll ? node.querySelectorAll('*') : [];
for (var i = 0; i < all.length; i++) { if (all[i].shadowRoot) { var r = this._mhFind(all[i].shadowRoot); if (r) return r; } }
return null;
}
_mhStart() {
const self = this; self._mhDead = false;
// ---- the live profile. One script drives everything on this artboard: which feature is on show (data-f on the root, steps as
// classes s1..s3), the little hand that taps the card, the name typed in the field, the avatar and the tint.
// Nothing is fetched. Only the keyname follows what is typed; every handle, address, key and site on the card is a fixed placeholder ----
const still = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
let el = null;
function root() { if (!el || !el.isConnected) el = self._mhFind(document); return el; }
function q(s) { const r = root(); return r ? r.querySelector(s) : null; }
function qa(s) { const r = root(); return r ? Array.prototype.slice.call(r.querySelectorAll(s)) : []; }
const clamp = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

// the keyname avatar ("avatar-v1") and its glide from one name to the next, as on the landing page's hero
const SHK = new Uint32Array([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
function sha256(str) {
  const src = unescape(encodeURIComponent(str)), n = src.length, len = ((n + 9 + 63) >> 6) << 6, m = new Uint8Array(len), w = new Uint32Array(64);
  for (let i = 0; i < n; i++) m[i] = src.charCodeAt(i);
  m[n] = 0x80; const bits = n * 8; m[len - 4] = bits >>> 24; m[len - 3] = (bits >>> 16) & 255; m[len - 2] = (bits >>> 8) & 255; m[len - 1] = bits & 255;
  const h = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]), rr = (x, k) => (x >>> k) | (x << (32 - k));
  for (let o = 0; o < len; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = (m[o + 4 * i] << 24) | (m[o + 4 * i + 1] << 16) | (m[o + 4 * i + 2] << 8) | m[o + 4 * i + 3];
    for (let i = 16; i < 64; i++) { const a = w[i - 15], b = w[i - 2]; w[i] = (w[i - 16] + (rr(a, 7) ^ rr(a, 18) ^ (a >>> 3)) + w[i - 7] + (rr(b, 17) ^ rr(b, 19) ^ (b >>> 10))) | 0; }
    let a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], k = h[7];
    for (let i = 0; i < 64; i++) {
      const t1 = (k + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & f) ^ (~e & g)) + SHK[i] + w[i]) | 0, t2 = ((rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      k = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += k;
  }
  const out = new Uint8Array(32); for (let i = 0; i < 8; i++) { out[4 * i] = h[i] >>> 24; out[4 * i + 1] = (h[i] >>> 16) & 255; out[4 * i + 2] = (h[i] >>> 8) & 255; out[4 * i + 3] = h[i] & 255; }
  return out;
}
function oklch(L, C, hDeg) {
  const hh = hDeg * Math.PI / 180, a = C * Math.cos(hh), b = C * Math.sin(hh);
  const l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3), m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3), s = Math.pow(L - 0.0894841775 * a - 1.291485548 * b, 3);
  const enc = (x) => { const c = Math.min(1, Math.max(0, x)); return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055)); };
  return [enc(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), enc(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s), enc(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)];
}
// the scalloped outline; given several {count, phase, w} it is a blend of their outlines
function sealOf(parts) {
  const seal = new Path2D(), N = parts.length === 1 ? parts[0].count * 12 : 192;
  for (let i = 0; i < N; i++) { const t = (i / N) * 2 * Math.PI; let r = 47; for (const k of parts) r += 2.2 * k.w * Math.cos(k.count * t + k.phase); const x = 50 + r * Math.sin(t), y = 50 - r * Math.cos(t); if (i) seal.lineTo(x, y); else seal.moveTo(x, y); }
  seal.closePath(); return seal;
}
const AVP = new Map();
function avParams(name) {
  let v = AVP.get(name); if (v) return v;
  let nm = String(name).trim().toLowerCase(); try { nm = String(name).trim().normalize('NFC').toLowerCase(); } catch (x) {}
  const b = sha256('avatar-v1:' + nm), hue1 = (((b[0] << 8) | b[1]) / 65536) * 360, hue2 = hue1 + [35, 60, -35, -60, 90, -90][b[2] % 6];
  const petals = 3 + (b[4] % 6), kind = b[5] % 3, d = 13 + (b[6] % 9), l = Math.min(38 - d, 14 + (b[7] % 9)), w = kind === 1 ? l : 6 + (b[8] % 8), ring = [];
  for (let i = 0; i < 32; i++) ring.push(((b[12 + (i >> 3)] >> (i & 7)) & 1) === 1);
  const PAD = ((1.6 / 2 + 0.9) / 41.5) * (180 / Math.PI), on = (i) => ring[((i % 32) + 32) % 32], arcs = [];
  let s = 0; while (s < 32 && !(on(s) && !on(s - 1))) s++;
  if (s < 32) for (let i = 0; i < 32;) { if (!on(s + i)) { i++; continue; } let len = 1; while (i + len < 32 && on(s + i + len)) len++; arcs.push([(s + i) * 11.25 + PAD, (s + i + len) * 11.25 - PAD]); i += len; }
  const count = 9 + (b[17] % 8), phase = (b[18] % 8) * (Math.PI / 4);
  v = { top: oklch(0.78, 0.15, hue1), bottom: oklch(0.60, 0.19, hue2), ftop: oklch(0.82, 0.11, hue1), fbottom: oklch(0.72, 0.13, hue2), h1: hue1, angle: (b[3] % 8) * 45, petals: petals, kind: kind, d: d, l: l, w: w, skew: [0, 0, 24, -24, 40, -40][b[9] % 6], rot: (b[10] % 8) * (360 / petals / 8), arcs: arcs, count: count, phase: phase, seal: sealOf([{ count: count, phase: phase, w: 1 }]) };
  if (AVP.size > 400) AVP.clear(); AVP.set(name, v); return v;
}
const avOut = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
// o: { top, bottom, angle, seal, sets, full, tm, alpha, z, glow }. Each of sets is one name's petals and ring: { v, p, a, spin },
// p (0..1) opens them, a is their opacity, spin an extra turn in degrees
function identDraw(c, o) {
  const D = Math.PI / 180, base = o.alpha, rgb = (k) => 'rgb(' + Math.round(k[0]) + ',' + Math.round(k[1]) + ',' + Math.round(k[2]) + ')';
  c.save(); c.translate(50, 50); c.scale(o.z, o.z); c.translate(-50, -50); c.globalAlpha = base;
  const a = o.angle * D, sx = 50 * Math.sin(a), sy = 50 * Math.cos(a);
  let g = c.createLinearGradient(50 + sx, 50 - sy, 50 - sx, 50 + sy); g.addColorStop(0, rgb(o.top)); g.addColorStop(1, rgb(o.bottom)); c.fillStyle = g; c.fill(o.seal);
  g = c.createRadialGradient(30, 22, 0, 30, 22, 80); g.addColorStop(0, 'rgba(255,255,255,.34)'); g.addColorStop(.55, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fill(o.seal);
  for (const s of o.sets) {                                     // the petals open out one after another, and afterwards turn very slowly
    const v = s.v, op = .2 + .6 / v.petals;
    for (let i = 0; i < v.petals; i++) {
      const q = avOut((s.p - .12 - i * .05) / .5); if (q <= 0 || s.a <= 0) continue;
      c.save(); c.translate(50, 50); c.rotate((v.rot + i * 360 / v.petals + (1 - q) * -80 + s.spin + o.tm * 4) * D); if (o.full) c.scale(.84, .84); c.scale(q * (.7 + .3 * s.a), q * (.7 + .3 * s.a)); c.translate(-50, -50);
      c.translate(50, 50 - v.d); c.rotate(v.skew * D); c.translate(-50, -(50 - v.d));
      c.beginPath();
      if (v.kind === 2) { const x = 50 - v.w, y = 50 - v.d - v.l, w = 2 * v.w, h = 2 * v.l, r = Math.min(v.w, v.l) * .55; c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
      else c.ellipse(50, 50 - v.d, v.w, v.l, 0, 0, 2 * Math.PI);
      c.globalAlpha = base * op * q * s.a; c.fillStyle = '#fff'; c.fill(); c.globalAlpha = base * .4 * q * s.a; c.strokeStyle = '#fff'; c.lineWidth = .6; c.stroke();
      c.restore();
    }
  }
  if (o.full) for (const s of o.sets) {                         // the ring's arcs are drawn round, then drift the other way
    const q = avOut((s.p - .4) / .55); if (q <= 0 || s.a <= 0) continue;
    c.save(); c.translate(50, 50); c.rotate((-o.tm * 2.5 - s.spin * .5) * D); c.translate(-50, -50); c.globalAlpha = base * .8 * s.a; c.strokeStyle = '#fff'; c.lineWidth = 1.6; c.lineCap = 'round';
    for (const ar of s.v.arcs) { c.beginPath(); c.arc(50, 50, 41.5, ar[0] * D - Math.PI / 2, (ar[0] + (ar[1] - ar[0]) * q) * D - Math.PI / 2); c.stroke(); }
    c.restore();
  }
  const gr = 15 * o.glow * (1 + .05 * Math.sin((o.gt == null ? o.tm : o.gt) * 1.7));
  c.globalAlpha = base; g = c.createRadialGradient(50, 50, 0, 50, 50, gr); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.4, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(50, 50, gr, 0, 2 * Math.PI); c.fill();
  g = c.createRadialGradient(50, 50, 0, 50, 50, 50); g.addColorStop(.68, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.12)'); c.fillStyle = g; c.fill(o.seal);
  c.globalAlpha = base * .2; c.strokeStyle = '#fff'; c.lineWidth = .8; c.stroke(o.seal);
  c.restore(); c.globalAlpha = 1;
}
function ident(c, name, full, p, tm) {
  const v = avParams(name), cl = (x) => Math.min(1, Math.max(0, x));
  const back = 1 + .1 * Math.sin(Math.PI * cl(p / .6)) * (1 - cl(p));
  identDraw(c, { top: v.top, bottom: v.bottom, angle: v.angle, seal: v.seal, sets: [{ v: v, p: p, a: 1, spin: 0 }], full: full, tm: tm, alpha: cl(p / .2), z: (.78 + .22 * avOut(p / .45)) * back, glow: .5 + .5 * avOut(p / .5) });
}
// while a name is typed its avatar is shown too, and each change of the name glides into the next avatar: the colours and the
// outline slide across, the old petals and ring turn away as the new ones open
// rate: how fast the turning runs (1 at rest; the loader winds it up while a name is being resolved). g: real seconds, for the glow
const AM = { name: '', top: null, bottom: null, ang: 0, sets: [], last: 0, come: 0, t: 0, g: 0, rate: 1 };
function morphReset() { AM.name = ''; AM.top = null; AM.sets = []; AM.last = 0; AM.come = 0; AM.t = 0; AM.g = 0; AM.rate = 1; }
function morphDraw(c, name, now, full) {
  const dt = AM.last ? Math.min(.05, (now - AM.last) / 1000) : 0; AM.last = now; AM.t += dt * AM.rate; AM.g += dt;
  if (name !== AM.name) {
    const nv = avParams(name); AM.name = name;
    if (!AM.top) { AM.top = nv.top.slice(); AM.bottom = nv.bottom.slice(); AM.ang = nv.angle; }
    for (const s of AM.sets) s.live = false;
    AM.sets.push({ v: nv, p: AM.sets.length ? .1 : 0, a: 1, spin: 0, m: AM.sets.length ? 0 : 1, live: true }); if (AM.sets.length > 4) AM.sets.shift();
  }
  const live = AM.sets[AM.sets.length - 1]; if (!live) return;
  const v = live.v, k = 1 - Math.exp(-dt * 9);
  for (let i = 0; i < 3; i++) { AM.top[i] += (v.top[i] - AM.top[i]) * k; AM.bottom[i] += (v.bottom[i] - AM.bottom[i]) * k; }
  AM.ang += ((((v.angle - AM.ang) % 360) + 540) % 360 - 180) * k; AM.come = Math.min(1, AM.come + dt / .5);
  let gone = 0;
  for (const s of AM.sets) { if (s.live) { s.p = Math.min(1, s.p + dt / .75); s.m = Math.min(1, s.m + dt / .3); } else { s.a = Math.max(0, s.a - dt / .3); s.spin += dt * 140; gone += s.a; } }
  AM.sets = AM.sets.filter((s) => s.live || s.a > 0);
  const w = live.m * live.m * (3 - 2 * live.m), parts = [{ count: v.count, phase: v.phase, w: gone > 0 ? w : 1 }];
  if (gone > 0) for (const s of AM.sets) if (!s.live) parts.push({ count: s.v.count, phase: s.v.phase, w: (1 - w) * s.a / gone });
  identDraw(c, { top: AM.top, bottom: AM.bottom, angle: AM.ang, seal: parts.length === 1 ? v.seal : sealOf(parts), sets: AM.sets, full: full, tm: AM.t, gt: AM.g, alpha: Math.min(1, AM.come / .4), z: (.8 + .2 * avOut(AM.come)) * (1 + .06 * Math.sin(Math.PI * live.m) * (AM.sets.length > 1 ? 1 : 0)), glow: .6 + .4 * avOut(AM.come) });
}


// ---- the name: typed in the field, shown everywhere on the card ----
const NAME_DEF = 'alice';
let name = NAME_DEF;
const full = () => name + '@bitcoin';
function clean(v) { return String(v || '').toLowerCase().replace(/@.*$/, '').replace(/[^a-z0-9_-]/g, '').slice(0, 18); }
function texts() {
  const put = (k, v) => { for (const e of qa('[data-t="' + k + '"]')) if (e.textContent !== v) e.textContent = v; };
  put('l', name); put('pay', 'Pay ' + name); put('full', full());
  const nm = q('.pc-name'); if (nm) nm.style.fontSize = Math.min(30, 368 / ((name.length + 8) * .6)).toFixed(1) + 'px';
  fxDirty = true;
}
function setName(v) { const n = clean(v) || NAME_DEF; if (n === name) return; name = n; texts(); }

// ---- the tint, as the theme spec has it (dark values): one hue at fixed lightness, chroma scaled by the strength.
// The hue follows the avatar until the strip is moved; "Match avatar" hands it back ----
const TN = { on: true, match: true, h: null, s: .45, f: 1, th: 0, ts: .45, sig: '' };
const TN_DEF = { pg: [19, 19, 22], wash: [19, 19, 22], row: [30, 30, 34], line: [46, 46, 51], sub: [160, 160, 168] };
const TN_TOK = { pg: [.165, .03], wash: [.31, .085], row: [.215, .032], line: [.285, .038], sub: [.74, .04] };
function tint(dt) {
  const card = q('.pc'); if (!card) return;
  if (TN.match) TN.th = avParams(full()).h1;
  if (TN.h === null) TN.h = TN.th;
  const k = dt >= 1 ? 1 : 1 - Math.exp(-7 * dt);
  TN.h += ((((TN.th - TN.h) % 360) + 540) % 360 - 180) * k; TN.s += (TN.ts - TN.s) * k; TN.f += ((TN.on ? 1 : 0) - TN.f) * k;
  const hh = ((TN.h % 360) + 360) % 360, sig = Math.round(hh * 4) + '|' + Math.round(TN.s * 200) + '|' + Math.round(TN.f * 200);
  if (sig === TN.sig) return; TN.sig = sig;
  for (const key in TN_TOK) {
    const t = oklch(TN_TOK[key][0], TN_TOK[key][1] * TN.s, hh), d = TN_DEF[key];
    card.style.setProperty('--' + key, 'rgb(' + [0, 1, 2].map((i) => Math.round(d[i] + (t[i] - d[i]) * TN.f)).join(',') + ')');
  }
  const hi = q('.tn-hue'); if (hi && TN.match && root().ownerDocument.activeElement !== hi) hi.value = String(Math.round(hh));
  const tb = q('.tn'); if (tb) { const c = oklch(.74, .13, hh); tb.style.setProperty('--thumb', 'rgb(' + c.join(',') + ')'); }
}

// ---- the avatar: it glides to the next name's as the name is typed ----
let avc = null, avx = null;
function avatar(now) {
  const e = q('canvas.pc-av'); if (!e) return;
  if (e !== avc) { avc = e; avx = e.getContext('2d'); }
  const px = Math.round(76 * Math.min((window.devicePixelRatio || 1) * 1.5, 3)); if (avc.width !== px) avc.width = avc.height = px;
  avx.setTransform(px / 100, 0, 0, px / 100, 0, 0); avx.clearRect(0, 0, 100, 100);
  if (still) ident(avx, full(), true, 1, 0); else morphDraw(avx, full(), now, true);
}

// ---- the features. Each is a short scene on the card: the hand taps, a part opens ----
const ORDER = ['pay', 'soc', 'key', 'site'], HOLD = { pay: 5.4, soc: 9.6, key: 5.6, site: 5.2 }, LAST = { pay: 1, soc: 5, key: 1, site: 1 };
let F = '', ft = 0, cue = 0, auto = !still, fxT0 = -1, fxDirty = true;
function step(n) { const r = root(); if (!r) return; for (let i = 1; i <= 5; i++) r.classList.toggle('s' + i, n >= i); if (n >= 1 && fxT0 < 0) fxT0 = performance.now(); }
function hand(sel, ax) {                                         // move the hand onto a part of the card, or away
  const f = q('.pc-finger'), card = q('.pc'); if (!f || !card) return;
  const t = sel ? q(sel) : null; if (!t) { f.classList.remove('on'); return; }
  const c = card.getBoundingClientRect(), b = t.getBoundingClientRect(), k = c.width / card.offsetWidth || 1;
  f.style.left = ((b.left - c.left + b.width * ax) / k).toFixed(1) + 'px'; f.style.top = ((b.top - c.top + b.height / 2) / k).toFixed(1) + 'px';
  f.classList.add('on');
}
function tap() { const f = q('.pc-finger'); if (!f) return; f.classList.remove('tap'); void f.offsetWidth; f.classList.add('tap'); }
const CUES = {
  pay: [[.75, () => hand('[data-mh="payrow"]', .86)], [1.2, tap], [1.34, () => step(1)], [2.1, () => hand(null)]],
  soc: [[.75, () => hand('[data-mh="xrow"]', .9)], [1.2, tap], [1.34, () => step(1)], [2.05, () => hand('[data-mh="vp"]', .5)], [2.5, tap], [2.64, () => step(2)], [2.75, () => hand(null)], [3.84, () => step(3)], [4.64, () => step(4)], [5.14, () => step(5)]],
  key: [[.55, () => step(1)]],
  site: [[.55, () => step(1)]]
};
function setF(f, byUser) {
  const r = root(); if (!r) return;
  if (byUser) auto = false;
  if (f === F) return;
  F = f; ft = 0; cue = 0; fxT0 = -1; fxDirty = true; r.setAttribute('data-f', f); step(0); hand(null);
  for (const b of qa('[data-pick]')) if (b.tagName === 'BUTTON') b.setAttribute('aria-pressed', b.getAttribute('data-pick') === f ? 'true' : 'false');
  if (still) { step(LAST[f]); fx(performance.now()); }
}
// keys decode into place, and the note is typed, once their part opens
const SCR = 'abcdef0123456789';
function fx(now) {
  const u = still ? 9 : fxT0 < 0 ? 0 : (now - fxT0) / 1000;
  if (!fxDirty && (fxT0 < 0 || u > 2.4)) return; fxDirty = u <= 2.4;
  qa('[data-scr]').forEach((e, i) => {
    const fin = e.getAttribute('data-scr'), p = F === 'key' ? clamp((u - i * .14) / .9) : 1, n = Math.floor(fin.length * p); let out = '';
    for (let j = 0; j < fin.length; j++) { const ch = fin.charAt(j); out += j < n || /[^a-zA-Z0-9]/.test(ch) ? ch : SCR.charAt((j * 7 + i * 3 + Math.floor(now / 45)) % 16); }
    if (e.textContent !== out) e.textContent = out;
  });
  qa('[data-type]').forEach((e) => { const fin = e.getAttribute('data-type'), out = F === 'site' ? fin.slice(0, Math.floor(fin.length * clamp((u - .35) / .9))) : fin; if (e.textContent !== out) e.textContent = out; });
}

// ---- the tint keeps moving by itself: the hue glides slowly along the strip and back, and the strength breathes around a low
// setting (the card looks best lightly tinted). It holds still while the pointer or the keyboard is on the controls, and stops
// for good once the visitor sets anything there. Typing a name stops it too, and hands the colour back to the avatar ----
const REST = .45;
const AMB = { on: !still, hover: false, th: -1, t: 0 };
function ambient(dt) {
  if (!AMB.on || TN.h === null) return;
  const hi = q('.tn-hue'), si = q('.tn-str'), mb = q('.tn-match'); if (!hi || !si) return;
  if (AMB.hover || q('.tn :focus')) return;
  if (AMB.th < 0) { AMB.th = Math.acos(Math.max(-1, Math.min(1, (TN.h - 179.5) / 171.5))); if (mb) mb.setAttribute('aria-pressed', 'false'); }   // start from the colour the card has now
  AMB.th += dt * Math.PI / 16; AMB.t += dt;                    // one pass along the strip takes 16 s
  const hue = 179.5 + 171.5 * Math.cos(AMB.th), str = REST + .1 * Math.sin(AMB.t * 2 * Math.PI / 9);
  TN.match = false; TN.on = true; TN.h = TN.th = hue; TN.s = TN.ts = str;
  hi.value = String(Math.round(hue)); si.value = String(Math.round(str * 100));
}
function ambStop(home) {
  if (!AMB.on) return; AMB.on = false;
  if (home) { TN.match = true; TN.on = true; const mb = q('.tn-match'); if (mb) mb.setAttribute('aria-pressed', 'true'); }
}

// ---- what the visitor does ----
const inside = (e) => { const r = root(); if (!r) return null; const p = e.composedPath ? e.composedPath() : [e.target]; return p.indexOf(r) >= 0 ? p[0] : null; };
const pickOf = (t) => { const b = t && t.closest ? t.closest('[data-pick]') : null; return b ? b.getAttribute('data-pick') : null; };
const onOver = (e) => { if (e.pointerType && e.pointerType !== 'mouse') return; const t = inside(e), b = t && t.closest ? t.closest('button[data-pick]') : null; AMB.hover = !!(t && t.closest && t.closest('.tn')); if (b) setF(b.getAttribute('data-pick'), true); };
const onClick = (e) => {
  const t = inside(e); if (!t || !t.closest) return;
  if (t.closest('.tn-match')) { ambStop(false); TN.match = true; TN.on = true; const b = q('.tn-match'); if (b) b.setAttribute('aria-pressed', 'true'); const s = q('.tn-str'); if (s && +s.value < 20) { s.value = String(Math.round(REST * 100)); TN.ts = REST; } auto = false; return; }
  const f = pickOf(t); if (!f) return;
  setF(f, true);
  // in one column the card is under the features: bring the part just picked into view once it has opened
  if (t.closest('button[data-pick]') && (window.innerWidth || 1200) < 1000) {
    clearTimeout(self._mhScroll);
    self._mhScroll = setTimeout(() => { const sec = F === f ? q(f === 'soc' ? '.pc-proof' : '[data-sec="' + f + '"]') : null; if (sec && sec.scrollIntoView) sec.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' }); }, still ? 0 : 620);
  }
};
const onFocus = (e) => { const t = inside(e), b = t && t.closest ? t.closest('button[data-pick]') : null; if (b) setF(b.getAttribute('data-pick'), true); };
const onInput = (e) => {
  const t = inside(e); if (!t) return;
  if (t.id === 'mh-name') { setName(t.value); auto = false; ambStop(true); }
  else if (t.classList.contains('tn-hue')) { ambStop(false); TN.match = false; TN.th = +t.value; const b = q('.tn-match'); if (b) b.setAttribute('aria-pressed', 'false'); if (!TN.on) { TN.on = true; TN.ts = Math.max(TN.ts, .2); const s = q('.tn-str'); if (s) s.value = String(Math.round(TN.ts * 100)); } auto = false; }
  else if (t.classList.contains('tn-str')) { ambStop(false); const v = +t.value; TN.on = v >= 10; if (TN.on) TN.ts = Math.max(.2, v / 100); auto = false; }
  if (still) { tint(1); avatar(performance.now()); }
};
const onChange = (e) => { const t = inside(e); if (t && t.classList && t.classList.contains('tn-str')) { const v = +t.value; t.value = v < 10 ? '0' : String(Math.max(20, v)); } };
document.addEventListener('pointerover', onOver, true); document.addEventListener('click', onClick, true); document.addEventListener('focusin', onFocus, true);
document.addEventListener('input', onInput, true); document.addEventListener('change', onChange, true);
self._mhOff = () => { clearTimeout(self._mhScroll); document.removeEventListener('pointerover', onOver, true); document.removeEventListener('click', onClick, true); document.removeEventListener('focusin', onFocus, true); document.removeEventListener('input', onInput, true); document.removeEventListener('change', onChange, true); };

// ---- the clock ----
let last = 0, ready = false;
function tick(now) {
  if (self._mhDead) return;
  const r = root();
  if (r && q('.pc') && q('canvas.pc-av')) {
    const dt = last ? Math.min(.05, (now - last) / 1000) : 0; last = now;
    if (!ready) { ready = true; texts(); setF('pay', false); r.classList.add('is-live'); const s0 = q('.tn-str'); if (s0) s0.value = String(Math.round(REST * 100)); }   // the sliders' starting places are set here, not in the markup, so that they stay free to move
    const b = r.getBoundingClientRect(), vh = window.innerHeight || 800, seen = b.top < vh * .9 && b.bottom > vh * .1;
    if (seen && !still) {
      ft += dt; const list = CUES[F] || [];
      while (cue < list.length && ft >= list[cue][0]) { list[cue][1](); cue++; }
      if (auto && ft >= HOLD[F]) setF(ORDER[(ORDER.indexOf(F) + 1) % ORDER.length], false);
      ambient(dt);
    }
    tint(still ? 1 : dt); avatar(now); fx(now);
  }
  if (!still || !ready) self._mhRaf = requestAnimationFrame(tick);
}
self._mhRaf = requestAnimationFrame(tick);

}
_mhStop() {
this._mhDead = true; if (this._mhRaf) cancelAnimationFrame(this._mhRaf); if (this._mhOff) this._mhOff();
}
componentDidMount() {
this._kaInit();
this._mhStart();
const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
this._stop = () => {
if (this._heroDone) return;
this._heroDone = true;
clearTimeout(this._t);
if (((this.state || {}).auto ?? -1) !== -1) this.setState({ auto: -1 });
};
window.addEventListener('scroll', this._stop, { passive: true });
if (reduce) { this._heroDone = true; this._filling = true; this.setState({ step: 4 }); return; }
const order = [0, 1, 2, -1];
let k = -1;
const tick = () => {
if (this._heroDone) return;
k += 1;
const f = order[k];
this.setState({ auto: f });
if (f === -1) { this._heroDone = true; return; }
this._t = setTimeout(tick, 2400);
};
this._heroDone = true;
const fill = () => {
if (this._filling) return;
this._filling = true;
const next = () => {
const n = ((this.state || {}).step || 0) + 1;
this.setState({ step: n });
if (n < 4) this._f = setTimeout(next, 1100);
};
this._f = setTimeout(next, 300);
};
const el = document.getElementById('what');
if (el && 'IntersectionObserver' in window) {
this._io = new IntersectionObserver((es) => {
if (es.some((e) => e.isIntersecting)) { fill(); this._io.disconnect(); }
}, { threshold: 0.350 });
this._io.observe(el);
} else {
fill();
}
}
componentWillUnmount() {
this._kaStop();
this._mhStop();
clearTimeout(this._t);
clearTimeout(this._f);
if (this._io) this._io.disconnect();
window.removeEventListener('scroll', this._stop);
}
renderVals() {
const s = this.state || {};
const auto = s.auto === undefined ? -1 : s.auto;
const hover = s.hover === undefined ? null : s.hover;
const row = (p, i, handle) => {
const on = hover !== null ? hover === i : auto === i;
const dim = hover === null && auto !== -1 && !on;
const r = {};
r[p + 'Z'] = on ? '2' : '1';
r[p + 'T'] = on ? 'scale(1.045)' : 'scale(1)';
r[p + 'S'] = on ? '0 14px 34px 0 rgba(0, 0, 0, 0.090), 0 0 0 1px rgba(0, 0, 0, 0.030)' : '0 0 0 0 rgba(0, 0, 0, 0.000), 0 0 0 0 rgba(0, 0, 0, 0.000)';
r[p + 'O'] = dim ? '0.450' : '1';
r[p + 'Scale'] = on ? 'scale(1.160)' : 'scale(1)';
r[p + 'Val'] = on ? '#1C1917' : '#6E6E73';
r[p + 'Enter'] = () => this.setState({ hover: i });
r[p + 'Leave'] = () => this.setState({ hover: null });
r[p + 'Chars'] = Array.from(handle || '').map((ch, j) => ({ ch: ch, pad: on ? '2.500px' : '0px', color: on ? '#1C1917' : '#6E6E73', delay: on ? (j * 35) + 'ms' : '0ms' }));
return r;
};
const step = s.step || 0;
const picked = s.picked === undefined ? null : s.picked;
const active = picked !== null ? picked : step - 1;
const w = (i) => ({
lift: 'none', dim: '1',
pressed: active === i ? 'true' : 'false',
bg: active === i ? '#FFFFFF' : 'rgba(255, 255, 255, 0)', fg: active === i ? '#1C1917' : '#FFFFFF',
sub: active === i ? '#3A3A3C' : '#B4B4BE', bd: active === i ? '#FFFFFF' : 'rgba(255, 255, 255, 0.22)',
tile: active === i ? '#1C1917' : 'rgba(255, 255, 255, 0.12)',
pick: () => { clearTimeout(this._f); this._filling = true; this.setState({ step: 4, picked: i }); }
});
const r = (i) => ({
opacity: i < step ? '1' : '0',
transform: i < step ? 'translateY(0px)' : 'translateY(8px)',
bg: active === i ? '#2A2A30' : '#1C1C21',
shadow: active === i ? 'inset 0 0 0 1.5px rgba(255, 255, 255, 0.6)' : 'inset 0 0 0 1.5px rgba(255, 255, 255, 0)'
});
const ord = s.ord || [0, 1, 3, 4, 5, 2, 6];
const SLOT = [{ x: '0px', y: '0px', r: '0deg' }, { x: '-150px', y: '-26px', r: '-11deg' }, { x: '146px', y: '22px', r: '10deg' }];
const deck = {};
for (let j = 0; j < 7; j++) {
const p = ord.indexOf(j); const sl = SLOT[p] || { x: '0px', y: '14px', r: '0deg' }; const big = j === 0;
deck['k' + j] = { x: sl.x, y: sl.y, r: sl.r, s: p === 0 ? (big ? 1 : 1.13) : (p < 3 ? (big ? 0.97 : 1.1) : 0.8), z: p === 0 ? 5 : (p < 3 ? 3 : 1), o: p < 3 ? 1 : 0, pe: p < 3 ? 'auto' : 'none', cur: p === 0 ? 'default' : 'pointer', amp: p === 0 ? 0 : 1,
pick: () => { if (ord[0] === j) return; this.setState({ ord: [j].concat(ord.filter((v) => v !== j)) }); } };
}
return {
...deck,
glow: ['#FFC98F', '#39FF14', '#AEB8F0', '#FFD25A', '#F2A93B', '#7C6CF8', '#8FD3B4'][ord[0]],
...row('hx', 0, '@alice'), ...row('hn', 1, null), ...row('hw', 2, 'alice.com'),
stop: () => { if (this._stop) this._stop(); },
kaToggle: () => { if (this._kaToggle) this._kaToggle(); },
kaWhat: () => { if (this._kaWhat) this._kaWhat(); },
kaJump0: () => { if (this._kaJump) this._kaJump(0); },
kaJump1: () => { if (this._kaJump) this._kaJump(1); },
kaJump2: () => { if (this._kaJump) this._kaJump(2); },
kaJump3: () => { if (this._kaJump) this._kaJump(3); },
kaJump4: () => { if (this._kaJump) this._kaJump(4); },
w0: w(0), w1: w(1), w2: w(2), w3: w(3),
r0: r(0), r1: r(1), r2: r(2), r3: r(3)
};
}
}
  const inst = new Component();
  inst.componentDidMount();
  const click = (sel, fn) => { const el = document.querySelector(sel); if (el) el.addEventListener("click", fn); };
  click(".hero-what", () => inst._kaWhat && inst._kaWhat());
  click('[data-ka="pp"]', () => inst._kaToggle && inst._kaToggle());
  for (let i = 0; i < 5; i++) { const b = document.querySelector('[data-ka="b' + i + '"]'); if (b) b.addEventListener("click", () => inst._kaJump && inst._kaJump(i)); }
  return () => { try { inst.componentWillUnmount(); } catch (e) {} };
}
