/* ---------- koleksi cue ala 8 Ball Pool (art prosedural asli) ---------- */
export interface CueDef {
  id: string;
  name: string;
  coll: string;
  tag: string;
  tip: string;
  fer: string;
  shaft: [string, string];
  fore: [string, string];
  style: string;
  a1?: string;
  a2?: string;
  cap: string;
  txt?: string;
  pal?: string[];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const RAW: any[] = [
{id:'wooden',name:'Wooden Cue',coll:'Pemula',tag:'STD',tip:'#3f6fb5',fer:'#efe6cf',shaft:['#e8c98a','#c99a55'],fore:['#a5713a','#5e3a1c'],style:'rings',a1:'#2b1c10',a2:'#f2ead8',cap:'#141414'},
{id:'winning',name:'Winning Cue',coll:'Pool Pass Premium',tag:'PREM',tip:'#c9372c',fer:'#f5d060',shaft:['#f0d9a0','#b98a4a'],fore:['#b3202c','#5b0d16'],style:'crown',a1:'#ffd75e',a2:'#ff8a5c',cap:'#3d0a10'},
{id:'billion',name:'1.5 Billion Cue',coll:'Bling',tag:'LEG',tip:'#f5d060',fer:'#e8c96a',shaft:['#f7e7b0','#caa84f'],fore:['#141414','#3a2f08'],style:'gem',a1:'#ffe98a',a2:'#ffffff',cap:'#0a0a0a'},
{id:'years10',name:'10 Years Cue',coll:'Pool Pass Premium',tag:'PREM',tip:'#3f6fb5',fer:'#e8c96a',shaft:['#e8c98a','#a5763a'],fore:['#0d0d0d','#262626'],style:'text',txt:'10',a1:'#ffd75e',a2:'#8a6a1e',cap:'#050505'},
{id:'years15',name:'15 Years Cue',coll:'Victory Cues',tag:'WIN',tip:'#59c98a',fer:'#efe6cf',shaft:['#e8c98a','#b98a4a'],fore:['#0f3d24','#1d5c37'],style:'text',txt:'15',a1:'#ffd75e',a2:'#2c804f',cap:'#082413'},
{id:'eight',name:'8 Ball Cue',coll:'Special Offer',tag:'STD',tip:'#3f6fb5',fer:'#efe6cf',shaft:['#efe0c0','#c9a768'],fore:['#101010','#2a2a2a'],style:'ball8',a1:'#f5f2e8',a2:'#ffd75e',cap:'#000000'},
{id:'bowl',name:'8 Bowl Cue',coll:'Treasure',tag:'TRES',tip:'#8a4a2c',fer:'#efe6cf',shaft:['#e0b878','#a5763a'],fore:['#6e3f1d','#3d2310'],style:'laces',a1:'#f5f2e8',a2:'#8a5a2b',cap:'#2b1a0c'},
{id:'carat',name:'8 Carat Cue',coll:'Bling',tag:'BLING',tip:'#9fd8ff',fer:'#dff2ff',shaft:['#eaf6ff','#9fc4d8'],fore:['#bfe8ff','#5e93b5'],style:'gem',a1:'#ffffff',a2:'#7fd0ff',cap:'#3a6a85'},
{id:'bit',name:'8-Bit Pool Cue',coll:'Pool Pass Premium',tag:'PREM',tip:'#39d0c0',fer:'#efe6cf',shaft:['#f2ead8','#c9a768'],fore:['#141414','#1f1f1f'],style:'pixel',pal:['#ff4040','#ffd319','#2fd05f','#3b82f6','#b565ff'],cap:'#000000'},
{id:'bitshow',name:'8-Bit Showdown Cue',coll:'Event Exclusive',tag:'EVENT',tip:'#ff5a36',fer:'#efe6cf',shaft:['#e8c98a','#a5763a'],fore:['#0b0b12','#1c1c2a'],style:'pixel',pal:['#ffd319','#ff5a36','#8a2be2'],cap:'#05050a'},
{id:'anniv8',name:'8BP Anniversary Cue',coll:'Win Streak',tag:'WIN',tip:'#59b5c9',fer:'#dff2ff',shaft:['#e8f4f4','#9fb8c4'],fore:['#164e63','#0e7490'],style:'text',txt:'8',a1:'#a5f3fc',a2:'#155e75',cap:'#082f3a'},
{id:'love',name:'8BallLove Cue',coll:'Win Streak',tag:'WIN',tip:'#ff6b9d',fer:'#ffd0e0',shaft:['#ffe3ec','#e8a0b8'],fore:['#5b1030','#a12050'],style:'heart',a1:'#ff8ab5',a2:'#ffd0e0',cap:'#330a1e'},
{id:'nine',name:'9 Ball Cue',coll:'Treasure',tag:'TRES',tip:'#f2b705',fer:'#efe6cf',shaft:['#f5e3a0','#caa84f'],fore:['#5b3fd4','#2e1d86'],style:'text',txt:'9',a1:'#f2b705',a2:'#2e1d86',cap:'#1d1040'},
{id:'master',name:'9 Ball Master Cue',coll:'Standard',tag:'STD',tip:'#3f6fb5',fer:'#ffd75e',shaft:['#e8c98a','#b98a4a'],fore:['#141414','#2b2b2b'],style:'rings',a1:'#f2b705',a2:'#ffd75e',cap:'#000000'},
{id:'alist',name:'A-List Cue',coll:'Bling',tag:'BLING',tip:'#dfe6ef',fer:'#8a94a3',shaft:['#f4f7fb','#aeb8c6'],fore:['#101418','#2c3540'],style:'text',txt:'A',a1:'#ffffff',a2:'#8a94a3',cap:'#05070a'},
{id:'kraken',name:'Abyssal Kraken Cue',coll:'Treasure',tag:'TRES',tip:'#b565ff',fer:'#2b0f4a',shaft:['#d8ccf0','#8a76b5'],fore:['#2a0a45','#150522'],style:'waves',a1:'#b565ff',a2:'#39d0c0',cap:'#0d021a'},
{id:'academy',name:'Academy Cue',coll:'Treasure',tag:'TRES',tip:'#b3202c',fer:'#ffd75e',shaft:['#e8c98a','#a5763a'],fore:['#4a1020','#701c2e'],style:'rings',a1:'#ffd75e',a2:'#701c2e',cap:'#2b0812'},
{id:'emblem',name:'Academy Emblem Cue',coll:'Pool Pass',tag:'PASS',tip:'#3f6fb5',fer:'#efe6cf',shaft:['#e8d9b0','#a5763a'],fore:['#571b1b','#7a2a2a'],style:'star',a1:'#ffd75e',a2:'#7a2a2a',cap:'#330d0d'},
{id:'honor',name:'Academy Honor Cue',coll:'Pool Pass Premium',tag:'PREM',tip:'#3f6fb5',fer:'#ffd75e',shaft:['#e0cfa0','#9a7a44'],fore:['#0e2440','#1d3a5f'],style:'crown',a1:'#ffd75e',a2:'#1d3a5f',cap:'#071627'},
{id:'aceadv',name:'Ace Advantage Cue',coll:'Treasure',tag:'TRES',tip:'#d33022',fer:'#efe6cf',shaft:['#e8e0d0','#b5a884'],fore:['#7a0f0f','#111111'],style:'duo',a1:'#d33022',a2:'#111111',cap:'#050505'},
{id:'acepool',name:'Ace Of Pool Cue',coll:'Gambit',tag:'EVOL',tip:'#39d0c0',fer:'#ffd75e',shaft:['#d0f0ea','#7ab5a8'],fore:['#0f4a44','#14655c'],style:'ombre',a1:'#39d0c0',a2:'#ffd75e',cap:'#083028'},
{id:'ace',name:'Ace of Spades Cue',coll:'Gambit',tag:'TRES',tip:'#dfe6ef',fer:'#0c0c10',shaft:['#c9ccd4','#7a7f8a'],fore:['#08080c','#1a1a24'],style:'spade',a1:'#eef1f7',a2:'#8a8f9a',cap:'#000000'},
{id:'action',name:'Action Cue',coll:'Stories',tag:'PASS',tip:'#ff8a00',fer:'#ffe9b0',shaft:['#ffd9a0','#c98a3a'],fore:['#8a2b00','#c25200'],style:'spikes',a1:'#ffd319',a2:'#ff5a00',cap:'#3d1c00'},
{id:'adrenaline',name:'Adrenaline Cue',coll:'Special Offer',tag:'STD',tip:'#ff5a36',fer:'#1a1a1a',shaft:['#e8c98a','#a5763a'],fore:['#1a0505','#3a0a0a'],style:'crack',a1:'#ffe93c',a2:'#ff3b3b',cap:'#0d0202'},
{id:'sixth',name:'Advanced 6th Birthday Cue',coll:'Anniversary',tag:'TRES',tip:'#b565ff',fer:'#ffd75e',shaft:['#e8d8f0','#a076b5'],fore:['#2e1052','#4a2470'],style:'confetti',pal:['#ffd319','#ff6b9d','#39d0c0','#b565ff'],cap:'#1a0530'},
{id:'bday',name:'Advanced Birthday Cue',coll:'Standard',tag:'STD',tip:'#ffd319',fer:'#efe6cf',shaft:['#f2ead8','#c9a768'],fore:['#173a5f','#1d4a73'],style:'confetti',pal:['#ffd319','#ff5a36','#2fd05f','#3b82f6','#ff6b9d'],cap:'#0d2438'},
{id:'earth',name:'Advanced Earth Cue',coll:'Treasure',tag:'TRES',tip:'#2fd05f',fer:'#efe6cf',shaft:['#d8e8c8','#8aa66a'],fore:['#1d4020','#2f5a30'],style:'dots',a1:'#59d67a',a2:'#8a5a2b',cap:'#0f240f'},
{id:'fall',name:'Advanced Fall Cue',coll:'Treasure',tag:'TRES',tip:'#ff8a00',fer:'#efe6cf',shaft:['#e8c8a0','#a5763a'],fore:['#4a2408','#733d12'],style:'dots',a1:'#ff9a3c',a2:'#c2410c',cap:'#2b1405'},
{id:'oktober',name:'Advanced Oktoberfest Cue',coll:'Treasure',tag:'TRES',tip:'#3b82f6',fer:'#efe6cf',shaft:['#e8e8e8','#b0b0b0'],fore:['#123a6e','#1d5c9e'],style:'diamonds',a1:'#ffffff',a2:'#3b82f6',cap:'#08203a'},
{id:'summer',name:'Advanced Summer Gift Cue',coll:'Treasure',tag:'TRES',tip:'#39d0c0',fer:'#efe6cf',shaft:['#d0f5ee','#7ac9b8'],fore:['#0b4a52','#126b78'],style:'waves',a1:'#ffd319',a2:'#ff6b5c',cap:'#052a30'},
{id:'adventure',name:'Adventure Cue',coll:'Stories',tag:'PASS',tip:'#c98a3a',fer:'#efe6cf',shaft:['#e8c98a','#a5763a'],fore:['#4a3316','#6e4f22'],style:'dots',a1:'#ffd75e',a2:'#8a6a1e',cap:'#241505'},
{id:'aeolus',name:'Aeolus Cue',coll:'Mythology',tag:'PASS',tip:'#9fd8ff',fer:'#dff2ff',shaft:['#e8f4fc','#93b8d4'],fore:['#123a5c','#1d5c8a'],style:'waves',a1:'#dff2ff',a2:'#59b5e8',cap:'#082032'},
{id:'affluent',name:'Affluent Cue',coll:'Bling',tag:'BLING',tip:'#f5d060',fer:'#e8c96a',shaft:['#f7ecc8','#caa84f'],fore:['#241a05','#4a3810'],style:'ombre',a1:'#ffd75e',a2:'#8a6a1e',cap:'#120c02'},
{id:'aimruler',name:'Aim Ruler Cue',coll:'Classic',tag:'TRES',tip:'#d33022',fer:'#efe6cf',shaft:['#e8d0b0','#a5763a'],fore:['#260b0b','#401414'],style:'rings',a1:'#d33022',a2:'#ffd75e',cap:'#140404'},
{id:'airmile',name:'Air Mile Cue',coll:'Pool Pass Premium',tag:'PREM',tip:'#59b5e8',fer:'#dff2ff',shaft:['#ffffff','#c9dbe8'],fore:['#0e3a5c','#1d5c8a'],style:'waves',a1:'#ffffff',a2:'#9fd8ff',cap:'#071e30'},
{id:'albania',name:'Albania Cue',coll:'Country',tag:'STD',tip:'#d33022',fer:'#efe6cf',shaft:['#e8c98a','#a5763a'],fore:['#5c0a0a','#8a1414'],style:'duo',a1:'#111111',a2:'#5c0a0a',cap:'#280404'},
{id:'alchemy',name:'Alchemy Armor Cue',coll:'Special Offer',tag:'SPEC',tip:'#2fd05f',fer:'#c0d4c8',shaft:['#dfe8e0','#8a9a8f'],fore:['#101f18','#1d3328'],style:'circuit',a1:'#59d67a',a2:'#c9a227',cap:'#050d09'},
{id:'alex',name:'Alex Pereira Cue',coll:'Special Offer',tag:'SPEC',tip:'#ff5a36',fer:'#1a1a1a',shaft:['#d8c8b0','#8a7a5c'],fore:['#0d0d0d','#262626'],style:'crack',a1:'#ff3b3b',a2:'#ff8a00',cap:'#050505'},
{id:'alexander',name:'Alexander Cue',coll:'Treasure',tag:'TRES',tip:'#b565ff',fer:'#ffd75e',shaft:['#e0c8f0','#8a5aa8'],fore:['#1f1030','#38204f'],style:'crown',a1:'#ffd75e',a2:'#b565ff',cap:'#100820'},
{id:'algeria',name:'Algeria Cue',coll:'Country',tag:'STD',tip:'#2fd05f',fer:'#efe6cf',shaft:['#e8e8e8','#b8b8b8'],fore:['#0f3d1d','#1d5c30'],style:'star',a1:'#d33022',a2:'#ffffff',cap:'#082412'},
{id:'alien',name:'Alien Cue',coll:'Space',tag:'PASS',tip:'#39ff6e',fer:'#0d0d0d',shaft:['#c8e8c8','#7a9a7a'],fore:['#050d05','#0f240f'],style:'eyes',a1:'#39ff6e',a2:'#0f240f',cap:'#020602'},
{id:'amber',name:'Amber Cue',coll:'Gemstones',tag:'WIN',tip:'#ffb347',fer:'#ffe8c0',shaft:['#ffe8c0','#c9954a'],fore:['#3a1c00','#663300'],style:'gem',a1:'#ffc266',a2:'#fff0d0',cap:'#241000'},
{id:'marble',name:'Ancient Marble Cue',coll:'Ancient',tag:'PREM',tip:'#f5f2e8',fer:'#c9c2b0',shaft:['#f5f2e8','#a8a290'],fore:['#2b2b30','#45454d'],style:'waves',a1:'#ffd75e',a2:'#e8e4d4',cap:'#17171c'}
];

export const CUES: CueDef[] = RAW as CueDef[];

export const CUE_W = 352;
export const CUE_H = 18;

const cueCache = new Map<string, HTMLCanvasElement>();
export function getCueById(id: string | null): CueDef {
  return CUES.find((q) => q.id === id) ?? CUES[0];
}

function mulberry32(a: number): () => number {return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function crownPath(s: CanvasRenderingContext2D,x: number,cy: number,w: number,color: string){
  const h=w*.62;
  s.fillStyle=color;s.beginPath();
  s.moveTo(x-w/2,cy+h/2-1);s.lineTo(x-w/2,cy+1);
  s.lineTo(x-w*.3,cy-h/2+3.2);s.lineTo(x-w*.17,cy+1.2);
  s.lineTo(x,cy-h/2);s.lineTo(x+w*.17,cy+1.2);
  s.lineTo(x+w*.3,cy-h/2+3.2);s.lineTo(x+w/2,cy+1);
  s.lineTo(x+w/2,cy+h/2-1);s.closePath();s.fill();
  s.fillRect(x-w/2,cy+h/2-1,w,1.8);
}
function cueSprite(q: CueDef){
  if(cueCache.has(q.id))return cueCache.get(q.id)!;
  const cv=document.createElement('canvas');cv.width=CUE_W;cv.height=CUE_H;
  const s=cv.getContext('2d')!,cy=9;
  const rnd=mulberry32([...q.id].reduce((a,c)=>a*31+c.charCodeAt(0)|0,7));
  const taper=(): void=>{s.beginPath();s.moveTo(0,cy-8.2);s.lineTo(CUE_W,cy-4.3);s.lineTo(CUE_W,cy+4.3);s.lineTo(0,cy+8.2);s.closePath()};
  const lg=(x0: number,x1: number,c0: string,c1: string)=>{const gr=s.createLinearGradient(x0,0,x1,0);gr.addColorStop(0,c0);gr.addColorStop(1,c1);return gr};
  s.save();taper();s.clip();
  s.fillStyle=q.cap;s.fillRect(0,0,30,CUE_H);
  s.fillStyle=lg(30,150,q.fore[0],q.fore[1]);s.fillRect(30,0,120,CUE_H);
  s.fillStyle='#1c1c20';s.fillRect(150,0,12,CUE_H);s.fillStyle='#e8c96a';s.fillRect(150,0,1.4,CUE_H);s.fillRect(160.6,0,1.4,CUE_H);
  s.fillStyle=lg(162,330,q.shaft[0],q.shaft[1]);s.fillRect(162,0,168,CUE_H);
  s.globalAlpha=.13;s.strokeStyle='#5e3a1c';for(let i=0;i<3;i++){s.beginPath();s.moveTo(167,4.4+i*3.4);s.lineTo(328,4.8+i*3.2);s.stroke()}s.globalAlpha=1;
  s.fillStyle=q.fer;s.fillRect(330,0,14,CUE_H);s.fillStyle='#00000030';s.fillRect(330,0,1.1,CUE_H);s.fillRect(342.9,0,1.1,CUE_H);
  s.fillStyle=q.tip;s.fillRect(344,0,8,CUE_H);
  const A=q.a1||'#ffd75e',B=q.a2||'#ffffff';
  const ringBorder=()=>{s.fillStyle=A;s.fillRect(30,0,1.8,CUE_H);s.fillRect(148.2,0,1.8,CUE_H)};
  switch(q.style){
    case 'rings':
      for(const x of [46,72,98,124]){s.fillStyle=A;s.fillRect(x,0,2.5,CUE_H);s.fillStyle='#00000055';s.fillRect(x+2.5,0,1,CUE_H)}
      s.fillStyle=A;s.fillRect(138.5,0,1.7,CUE_H);break;
    case 'crown':
      for(const x of [60,104])crownPath(s,x,cy,10.5,A);
      ringBorder();break;
    case 'text':
      ringBorder();
      s.fillStyle=A;s.font='800 10px system-ui';s.textAlign='center';s.textBaseline='middle';s.fillText(q.txt||'8',90,cy+.5);break;
    case 'ball8':
      ringBorder();s.fillStyle='#f5f2e8';s.beginPath();s.arc(90,cy,4.9,0,7);s.fill();
      s.fillStyle='#111';s.font='800 6.6px system-ui';s.textAlign='center';s.textBaseline='middle';s.fillText('8',90,cy+.4);break;
    case 'laces':
      s.strokeStyle=A;s.lineWidth=1.6;s.beginPath();s.moveTo(64,cy);s.lineTo(116,cy);s.stroke();
      for(const x of [76,90,104]){s.beginPath();s.moveTo(x,cy-3.1);s.lineTo(x,cy+3.1);s.stroke()}break;
    case 'pixel':
      for(let x=31;x<149;x+=7.4)for(let y=.8;y<15;y+=7.4){if(rnd()<.6){s.fillStyle=q.pal![(rnd()*q.pal!.length)|0];s.globalAlpha=.92;s.fillRect(x+.5,y+.5,6.4,6.4);s.globalAlpha=1}}break;
    case 'waves':
      ringBorder();
      for(let w=-1;w<=1;w++){s.strokeStyle=w?A:B;s.lineWidth=1.9;s.beginPath();for(let x=32;x<=148;x+=4){const y=cy+w*3.8+Math.sin((x-30)/9+w*1.7)*2.2;x===32?s.moveTo(x,y):s.lineTo(x,y)}s.stroke()}
      for(const x of [52,90,128]){s.fillStyle=B;s.beginPath();s.arc(x,cy,1.2,0,7);s.fill()}break;
    case 'heart':
      ringBorder();s.fillStyle=A;s.textAlign='center';s.textBaseline='middle';s.font='10px system-ui';
      for(const x of [52,90,128])s.fillText('♥',x,cy+.5);break;
    case 'star':
      ringBorder();s.fillStyle=A;s.textAlign='center';s.textBaseline='middle';s.font='bold 10px system-ui';
      for(const x of [52,90,128])s.fillText('★',x,cy+.5);break;
    case 'spade':
      ringBorder();s.fillStyle=A;s.textAlign='center';s.textBaseline='middle';s.font='bold 10px system-ui';
      for(const x of [52,90,128])s.fillText('♠',x,cy+.5);break;
    case 'dots':
      for(let i=0;i<24;i++){s.fillStyle=i%2?A:B;s.globalAlpha=.9;s.beginPath();s.arc(33+rnd()*112,2.4+rnd()*13.2,1.1+rnd()*1.5,0,7);s.fill();s.globalAlpha=1}
      ringBorder();break;
    case 'confetti':
      for(let i=0;i<30;i++){s.save();s.translate(33+rnd()*112,2.2+rnd()*13.5);s.rotate((rnd()-.5)*1.6);s.fillStyle=q.pal![(rnd()*q.pal!.length)|0];s.fillRect(-2,-1.2,4,2.4);s.restore()}break;
    case 'diamonds':
      for(const y of [5.1,12.9])for(let x=42,i=0;x<150;x+=15,i++){s.fillStyle=i%2?A:B;s.save();s.translate(x,y);s.rotate(Math.PI/4);s.fillRect(-2.4,-2.4,4.8,4.8);s.restore()}break;
    case 'spikes':
      for(let x=30;x<150;x+=12){const h=5.5+rnd()*6;const gr=s.createLinearGradient(0,18,0,18-h);gr.addColorStop(0,A);gr.addColorStop(1,'transparent');s.fillStyle=gr;s.beginPath();s.moveTo(x,18);s.lineTo(x+6,18-h);s.lineTo(x+12,18);s.closePath();s.fill()}
      s.fillStyle=B;s.globalAlpha=.8;s.fillRect(30,0,1.8,CUE_H);s.fillRect(148.2,0,1.8,CUE_H);s.globalAlpha=1;break;
    case 'crack':
      s.strokeStyle=B;s.lineWidth=3;s.globalAlpha=.9;s.beginPath();let px=36,py=14;s.moveTo(px,py);
      while(px<142){px+=9+rnd()*8;py=3.5+rnd()*11;s.lineTo(px,py)}s.stroke();
      s.strokeStyle=A;s.lineWidth=1.3;s.globalAlpha=1;s.beginPath();px=36;py=14;s.moveTo(px,py);
      const r2=mulberry32(99);while(px<142){px+=9+r2()*8;py=3.5+r2()*11;s.lineTo(px,py)}s.stroke();break;
    case 'duo':
      s.fillStyle=A;s.beginPath();s.moveTo(30,0);s.lineTo(112,0);s.lineTo(66,18);s.lineTo(30,18);s.closePath();s.fill();
      s.strokeStyle='#ffffff66';s.lineWidth=1.3;s.beginPath();s.moveTo(112,0);s.lineTo(66,18);s.stroke();break;
    case 'ombre':
      s.fillStyle=lg(30,150,A,B);s.globalAlpha=.85;s.fillRect(30,0,120,CUE_H);s.globalAlpha=1;
      s.fillStyle=B;s.fillRect(30,0,1.8,CUE_H);s.fillRect(148.2,0,1.8,CUE_H);break;
    case 'gem':
      ringBorder();s.fillStyle=A;s.textAlign='center';s.textBaseline='middle';s.font='bold 9px system-ui';
      for(const x of [52,90,128])s.fillText('◆',x,cy+.5);
      s.fillStyle=B;for(const [x,y] of [[38,3.6],[70,14.5],[112,3.6],[138,14.5]]){s.beginPath();s.arc(x,y,1,0,7);s.fill()}break;
    case 'circuit':
      ringBorder();s.strokeStyle=B;s.lineWidth=1.2;
      for(const y of [5,9,13]){s.beginPath();s.moveTo(34,y);s.lineTo(58+rnd()*10,y);s.lineTo(66+rnd()*8,y+(y===9?0:(y<9?3:-3)));s.lineTo(96+rnd()*10,y+(y===9?0:(y<9?3:-3)));s.lineTo(104+rnd()*8,y);s.lineTo(146,y);s.stroke()}
      s.fillStyle=A;for(const [x,y] of [[46,5],[74,12],[88,6],[118,12],[130,5]]){s.beginPath();s.arc(x,y,1.5,0,7);s.fill()}break;
    case 'eyes':
      for(const x of [62,116]){s.fillStyle=A;s.beginPath();s.ellipse(x,cy,6.2,4.1,0,0,7);s.fill();s.fillStyle='#0a0f0a';s.beginPath();s.ellipse(x,cy,2.1,2.6,0,0,7);s.fill();s.fillStyle='#ffffffcc';s.beginPath();s.arc(x-1,cy-1,.8,0,7);s.fill()}break;
  }
  s.fillStyle='#ffffff30';s.beginPath();s.moveTo(0,cy-8.2);s.lineTo(CUE_W,cy-4.3);s.lineTo(CUE_W,cy-2.2);s.lineTo(0,cy-6);s.closePath();s.fill();
  s.fillStyle='#00000036';s.beginPath();s.moveTo(0,cy+6);s.lineTo(CUE_W,cy+2.2);s.lineTo(CUE_W,cy+4.3);s.lineTo(0,cy+8.2);s.closePath();s.fill();
  s.restore();
  taper();s.strokeStyle='rgba(0,0,0,.55)';s.lineWidth=1.1;s.stroke();
  cueCache.set(q.id,cv);return cv;
}

export function getCueSprite(q: CueDef): HTMLCanvasElement {
  return cueSprite(q);
}
