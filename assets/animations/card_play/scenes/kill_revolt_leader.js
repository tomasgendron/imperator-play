/* scenes/kill_revolt_leader.js — v3 sword-chop; built from scenes_src_krl/ (base copied, not edited in scenes_src_b) */
/* Imperator card scene base (inlined into each scenes/<card>.js). Window = card art window, 492x695 face-px units. */
(function(){
var SCRIPT=(document.currentScript&&document.currentScript.src)||'';
var DIR=SCRIPT.replace(/[^\/]*$/,'');
var NS='http://www.w3.org/2000/svg',W=492,H=695,HOLD=400,CX=246,CY=347.5;
var uid=0;
function el(tag,at,par){var e=document.createElementNS(NS,tag);for(var k in at)e.setAttribute(k,at[k]);if(par)par.appendChild(e);return e;}
function cl(x,a,b){return Math.max(a,Math.min(b,x));}
function P(t,a,b){return cl((t-a)/(b-a),0,1);}
function mix(a,b,u){return a+(b-a)*u;}
var E={lin:function(x){return x;},out:function(x){return 1-Math.pow(1-x,3);},io:function(x){return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;},back:function(x){var c=1.70158;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2);}};
function rnd(i){var s=Math.sin(i*127.1+311.7)*43758.5453;return s-Math.floor(s);}
function radial(defs,stops,cx,cy,r){var id='g'+(++uid);var g=el('radialGradient',{id:id,cx:cx||.5,cy:cy||.5,r:r||.5},defs);stops.forEach(function(s){el('stop',{offset:s[0],'stop-color':s[1],'stop-opacity':s[2]==null?1:s[2]},g);});return 'url(#'+id+')';}
function coinGrad(par){var svg=par.ownerSVGElement||par,defs=svg.querySelector('defs');if(!defs)return null;var id='cgrad';if(defs.querySelector('#'+id))return id;
 var g=el('radialGradient',{id:id,cx:.35,cy:.3,r:.85},defs);[[0,'#fff1a8'],[.35,'#f2c33a'],[.8,'#c98a14'],[1,'#8f5a0c']].forEach(function(s){el('stop',{offset:s[0],'stop-color':s[1]},g);});
 var g2=el('linearGradient',{id:'cgrad2',x1:0,y1:0,x2:1,y2:1},defs);[[0,'#fff4b8'],[1,'#b97a10']].forEach(function(s){el('stop',{offset:s[0],'stop-color':s[1]},g2);});return id;}
function coin(par,r){var g=el('g',{},par),id=coinGrad(par);
 el('ellipse',{rx:r,ry:r,fill:id?'url(#'+id+')':'#d9a21f',stroke:'#6e4508','stroke-width':Math.max(1,r*.1)},g);
 el('ellipse',{rx:r*.78,ry:r*.78,fill:'none',stroke:'url(#cgrad2)','stroke-width':Math.max(.8,r*.09)},g);
 el('ellipse',{rx:r*.78,ry:r*.78,fill:'none',stroke:'#7a4d0a','stroke-width':Math.max(.5,r*.03),opacity:.6,transform:'translate(0 '+r*.05+')'},g);
 el('path',{d:'M'+(-r*.28)+' '+(-r*.38)+'q'+(r*.42)+' '+(-r*.1)+' '+(r*.46)+' '+(r*.36)+'q'+(-r*.1)+' '+(r*.5)+' '+(-r*.46)+' '+(r*.7)+'z',fill:'#a8700f',opacity:.75},g);
 el('path',{d:'M'+(-r*.6)+' '+(-r*.35)+'A'+r*.7+' '+r*.7+' 0 0 1 '+(-r*.1)+' '+(-r*.7),stroke:'#fffbe0','stroke-width':Math.max(1,r*.12),fill:'none','stroke-linecap':'round',opacity:.85},g);
 return {g:g,set:function(x,y,spin,s,a){var sx=Math.max(.12,Math.abs(Math.cos(spin)));g.setAttribute('transform','translate('+x.toFixed(1)+' '+y.toFixed(1)+') scale('+(sx*(s==null?1:s)).toFixed(3)+' '+(s==null?1:s).toFixed(3)+')');g.setAttribute('opacity',a==null?1:a);}};}
function star(par,r,fill){return el('path',{d:'M0 '+(-r)+'Q'+(r*.14)+' '+(-r*.14)+' '+r+' 0Q'+(r*.14)+' '+(r*.14)+' 0 '+r+'Q'+(-r*.14)+' '+(r*.14)+' '+(-r)+' 0Q'+(-r*.14)+' '+(-r*.14)+' 0 '+(-r)+'z',fill:fill||'#fff4b8'},par);}
function setT(e,x,y,s,rot,a){e.setAttribute('transform','translate('+x.toFixed(1)+' '+y.toFixed(1)+')'+(rot?' rotate('+rot.toFixed(1)+')':'')+(s==null?'':' scale('+s.toFixed(3)+')'));if(a!=null)e.setAttribute('opacity',a);}
function label(par,txt,size,fill){var t=el('text',{'text-anchor':'middle','font-family':'Cinzel,Georgia,"Times New Roman",serif','font-weight':'900','font-size':size,fill:fill||'#f7d874',stroke:'#4a2a06','stroke-width':size*.16,'paint-order':'stroke','stroke-linejoin':'round'},par);t.textContent=txt;return t;}
function tag(par,txt,size,fill){var g=el('g',{},par),w=size*.66*txt.length+34;el('rect',{x:-w/2,y:-size*.95,width:w,height:size*1.5,rx:size*.4,fill:'#2b1209','fill-opacity':.85,stroke:'#c9a24a','stroke-width':2.5},g);label(g,txt,size,fill);return g;}
function bee(par,k){k=k||1;var g=el('g',{},par),ws=el('g',{},g);
 var w1=el('ellipse',{cx:14*k,cy:-18*k,rx:10*k,ry:17*k,fill:'#f2f6fb',stroke:'#c4ccd6','stroke-width':1,transform:'rotate(25 '+14*k+' '+(-18*k)+')',opacity:.92},ws);
 var w2=el('ellipse',{cx:2*k,cy:-17*k,rx:8*k,ry:14*k,fill:'#e4eaf2',opacity:.85,transform:'rotate(-5 '+2*k+' '+(-17*k)+')'},ws);
 el('ellipse',{cx:18*k,cy:6*k,rx:30*k,ry:15*k,fill:'#f3b61f',stroke:'#3a2a10','stroke-width':2*k,transform:'rotate(22 '+18*k+' '+6*k+')'},g);
 el('path',{d:'M10 '+(-3*k)+'q'+6*k+' '+14*k+' 0 '+26*k,stroke:'#2b1c0c','stroke-width':7*k,fill:'none',transform:'translate('+4*k+' 0)'},g);
 el('path',{d:'M28 '+(0)+'q'+6*k+' '+14*k+' 0 '+26*k,stroke:'#2b1c0c','stroke-width':7*k,fill:'none',transform:'translate('+8*k+' '+(-2*k)+')'},g);
 el('circle',{cx:-18*k,cy:-2*k,r:14*k,fill:'#f7c52e',stroke:'#3a2a10','stroke-width':2*k},g);
 el('circle',{cx:-22*k,cy:-5*k,r:3.2*k,fill:'#1a1208'},g);
 el('path',{d:'M-22 '+(-14*k)+'q-6 -10 -14 -8M-14 '+(-15*k)+'q0 -12 -6 -14',stroke:'#1a1208','stroke-width':2*k,fill:'none','stroke-linecap':'round'},g);
 return {g:g,flap:function(T){var s=.55+.45*Math.abs(Math.sin(T*58));ws.setAttribute('transform','translate(0 '+0+') scale(1 '+s+')');}};}
function puff(par,x,y,r,col){return el('circle',{cx:x,cy:y,r:r,fill:col||'#e2c48c',opacity:0},par);}
function torch(par,k){k=k||1;var g=el('g',{},par);
 el('rect',{x:-4*k,y:0,width:8*k,height:60*k,rx:3*k,fill:'#6b4423',stroke:'#3a2410','stroke-width':1.5},g);
 el('rect',{x:-8*k,y:-4*k,width:16*k,height:12*k,fill:'#3a3a40'},g);
 var f=el('g',{},g);el('path',{d:'M0 '+(-52*k)+'C'+16*k+' '+(-28*k)+' '+18*k+' '+(-8*k)+' 0 '+(-4*k)+'C'+(-18*k)+' '+(-8*k)+' '+(-16*k)+' '+(-28*k)+' 0 '+(-52*k)+'Z',fill:'#ff8a1f'},f);
 el('path',{d:'M0 '+(-30*k)+'C'+8*k+' '+(-16*k)+' '+8*k+' '+(-8*k)+' 0 '+(-4*k)+'C'+(-8*k)+' '+(-8*k)+' '+(-8*k)+' '+(-16*k)+' 0 '+(-30*k)+'Z',fill:'#ffe48a'},f);
 return {g:g,f:f};}
function eleToken(par,k){k=k||1;var g=el('g',{},par);
 el('circle',{r:34*k,fill:'#d9c9a0',stroke:'#c9a24a','stroke-width':4*k},g);
 var e=el('g',{fill:'#7d8189',stroke:'#4a4d54','stroke-width':1.5},g);
 el('ellipse',{cx:2*k,cy:2*k,rx:17*k,ry:11*k},e);
 el('circle',{cx:-15*k,cy:-5*k,r:8*k},e);
 el('path',{d:'M-20 '+(-2*k)+'q-6 '+14*k+' -2 '+22*k+'l'+5*k+' 0q-2 -10 3 -18z'},e);
 el('ellipse',{cx:-9*k,cy:-2*k,rx:6*k,ry:8*k,fill:'#6a6e76'},e);
 el('rect',{x:-8*k,y:8*k,width:6*k,height:14*k,rx:2*k},e);el('rect',{x:10*k,y:8*k,width:6*k,height:14*k,rx:2*k},e);
 el('path',{d:'M-30 '+(-20*k)+'q-18 -14 -4 -32',stroke:'none'},g);
 return g;}
/* painted cut-out from a face PNG: pts in face px (540x1080), soft alpha edge. returns <g> in FACE coords; place with place(g,x,y,s,rot,flip) */
function cut(par,defs,href,polys,feather){var id='m'+(++uid),m=el('mask',{id:id,maskUnits:'userSpaceOnUse',x:0,y:0,width:540,height:1080},defs);
 var fid='f'+id,f=el('filter',{id:fid,x:'-5%',y:'-5%',width:'110%',height:'110%'},defs);el('feGaussianBlur',{stdDeviation:feather==null?1.4:feather},f);
 var mg=el('g',{filter:'url(#'+fid+')'},m);polys.forEach(function(p){el('polygon',{points:p.map(function(q){return q[0]+','+q[1];}).join(' '),fill:'#fff'},mg);});
 var g=el('g',{mask:'url(#'+id+')'},par);el('image',{href:href,x:0,y:0,width:540,height:1080},g);return g;}
function place(wrap,x,y,s,rot,flip,ax,ay,a){wrap.setAttribute('transform','translate('+x.toFixed(1)+' '+y.toFixed(1)+') rotate('+(rot||0).toFixed(2)+') scale('+((flip?-1:1)*s).toFixed(3)+' '+s.toFixed(3)+') translate('+(-ax)+' '+(-ay)+')');if(a!=null)wrap.setAttribute('opacity',a);}
function faceHref(c){return c.svg.querySelector('image').getAttribute('href');}
function sprite(c,href,polys,feather){var w=el('g',{},c.g),inner=cut(w,c.defs,href,polys,feather);return w;}
function legion(par,s){ // small legionary facing left
 var g=el('g',{},par),k=s||1;
 var body=el('g',{},g);
 el('rect',{x:-6*k,y:-14*k,width:12*k,height:16*k,rx:2*k,fill:'#a3282b'},body);
 el('rect',{x:-6*k,y:-4*k,width:12*k,height:3*k,fill:'#6b6f78'},body);
 var l1=el('rect',{x:-5*k,y:2*k,width:4*k,height:10*k,fill:'#e0a878'},body),l2=el('rect',{x:1*k,y:2*k,width:4*k,height:10*k,fill:'#e0a878'},body);
 el('circle',{cx:0,cy:-19*k,r:5*k,fill:'#e0a878'},body);
 el('path',{d:'M'+(-5.5*k)+' '+(-19*k)+'a'+(5.5*k)+' '+(5.5*k)+' 0 0 1 '+(11*k)+' 0z',fill:'#6b6f78'},body);
 el('path',{d:'M'+(-2*k)+' '+(-24*k)+'q'+(2*k)+' '+(-6*k)+' '+(5*k)+' 0z',fill:'#b8232a'},body);
 el('line',{x1:8*k,y1:-30*k,x2:8*k,y2:12*k,stroke:'#7a5230','stroke-width':1.6*k},body);
 el('path',{d:'M'+(8*k)+' '+(-34*k)+'l'+(2*k)+' '+(5*k)+'h'+(-4*k)+'z',fill:'#c9ccd2'},body);
 el('rect',{x:-13*k,y:-15*k,width:10*k,height:20*k,rx:3*k,fill:'#9e2227',stroke:'#e2b84a','stroke-width':1.2*k},g);
 el('circle',{cx:-8*k,cy:-5*k,r:2*k,fill:'#e2b84a'},g);
 return {g:g,l1:l1,l2:l2,body:body};}
function sndUrl(name){var a=document.createElement('audio');var ogg=a.canPlayType&&a.canPlayType('audio/ogg; codecs="vorbis"');return DIR+'../sounds/'+name+(ogg?'.ogg':'.mp3');}
function make(name,def){
 var scene={duration:def.duration||3400,sound:def.sound,name:name,
 prepare:function(container,opts){
  opts=opts||{};if(container.__cs)container.__cs.destroy();
  container.innerHTML='';
  var stage=document.createElement('div');
  stage.style.cssText='position:relative;width:960px;height:540px;overflow:hidden;background:radial-gradient(ellipse at 50% 50%,#2b1e17,#0d0807);transform-origin:0 0;';
  var cw=container.clientWidth;if(cw&&Math.abs(cw-960)>2)stage.style.transform='scale('+(cw/960)+')';
  container.appendChild(stage);
  var card=document.createElement('div');card.style.cssText='position:absolute;left:345px;top:0;width:270px;height:540px;box-shadow:0 0 40px rgba(0,0,0,.7);';
  var img=document.createElement('img');img.src=opts.face||DIR+'../faces/'+name+'.png';img.style.cssText='display:block;width:270px;height:540px;';img.draggable=false;card.appendChild(img);
  var win=document.createElement('div');win.style.cssText='position:absolute;left:12px;top:72px;width:246px;height:347.5px;overflow:hidden;clip-path:inset(0);';
  card.appendChild(win);stage.appendChild(card);
  var svg=el('svg',{width:246,height:347.5,viewBox:'0 0 '+W+' '+H,style:'display:block'},win);
  var defs=el('defs',{},svg);
  var cam=el('g',{},svg);
  el('image',{href:img.src,x:-24,y:-144,width:540,height:1080},cam);
  var g=el('g',{},cam),top=el('g',{},svg);
  var ctx={g:g,top:top,defs:defs,svg:svg,cam:cam,W:W,H:H};
  var upd=def.build(ctx);
  var keys=[[0,CX,CY,1]].concat(def.cam||[]);
  function camAt(T){var a=keys[0],b=keys[keys.length-1];
   if(T>=b[0])return b;
   for(var i=0;i<keys.length-1;i++){if(T>=keys[i][0]&&T<keys[i+1][0]){var u=E.io(P(T,keys[i][0],keys[i+1][0]));var A=keys[i],B=keys[i+1];return [0,mix(A[1],B[1],u),mix(A[2],B[2],u),mix(A[3],B[3],u)];}}
   return a;}
  var audio=null,dead=false,raf=0;
  var sess={seek:function(ms){var T=(ms-HOLD)/1000;var c=camAt(Math.max(0,T)).slice();var hw=W/(2*c[3]),hh=H/(2*c[3]);c[1]=cl(c[1],hw,W-hw);c[2]=cl(c[2],hh,H-hh);var sx=0,sy=0;
    if(def.shake&&T>0){var s=def.shake(T);sx=s[0];sy=s[1];}
    cam.setAttribute('transform','translate('+(CX+sx)+' '+(CY+sy)+') scale('+(c[3]*(def.shake?1.04:1))+') translate('+(-c[1])+' '+(-c[2])+')');
    upd(T,ms);},
   destroy:function(){dead=true;cancelAnimationFrame(raf);if(audio){try{audio.pause();}catch(e){}}if(sess.done)sess.done();container.__cs=null;},
   duration:scene.duration};
  container.__cs=sess;sess.seek(0);
  sess.start=function(muted){var t0=performance.now(),played=false;
   return new Promise(function(res){sess.done=res;
    (function f(){if(dead)return;var ms=performance.now()-t0;
     if(!muted&&!played&&ms>=HOLD-60&&def.sound){played=true;try{audio=new Audio(sndUrl(def.sound));audio.volume=.8;var p=audio.play();if(p&&p.catch)p.catch(function(){});}catch(e){}}
     sess.seek(Math.min(ms,scene.duration));
     if(ms<scene.duration)raf=requestAnimationFrame(f);else{sess.done=null;res();}})();});};
  return sess;},
 play:function(container,opts){opts=opts||{};var s=scene.prepare(container,opts);return s.start(!!opts.muted);}
 };
 window.CardScenes=window.CardScenes||{};window.CardScenes[name]=scene;return scene;}
window.__CS={DIR:DIR,make:make,el:el,cl:cl,P:P,mix:mix,E:E,rnd:rnd,radial:radial,coin:coin,star:star,setT:setT,label:label,tag:tag,cut:cut,place:place,faceHref:faceHref,sprite:sprite,bee:bee,puff:puff,torch:torch,eleToken:eleToken,legion:legion,W:W,H:H,CX:CX,CY:CY};
})();

(function(){
var S=window.__CS,el=S.el,P=S.P,E=S.E,mix=S.mix,setT=S.setT,cl=S.cl;
function deg(a){return a*Math.PI/180;}
function tip(px,py,ang,len){return [px+len*Math.sin(deg(ang)), py-len*Math.cos(deg(ang))];}
function sword(par){
  var g=el('g',{},par);
  /* blade points -Y (up) at rotate(0); pivot is the hilt / guard */
  el('path',{d:'M-12 -16 L-8 -198 L0 -236 L8 -198 L12 -16 Z',fill:'url(#krlSteel)',stroke:'#2e3844','stroke-width':1.4,'stroke-linejoin':'round'},g);
  el('path',{d:'M-5.5 -28 L-4.5 -200 L0 -224 L4.5 -200 L5.5 -28 Z',fill:'#9aa7b4',opacity:.28},g);
  el('path',{d:'M-7 -30 L-5.5 -196 L0 -220',fill:'none',stroke:'#f7fbff','stroke-width':2.2,opacity:.7,'stroke-linecap':'round'},g);
  el('path',{d:'M0 -36 L0 -188',stroke:'#5a6572','stroke-width':1.7,opacity:.45,'stroke-linecap':'round'},g);
  el('rect',{x:-26,y:-22,width:52,height:12,rx:2.5,fill:'url(#krlGold)',stroke:'#6a4a10','stroke-width':1.3},g);
  el('rect',{x:-28,y:-19,width:6,height:6,rx:1.2,fill:'#e8c76a',stroke:'#6a4a10','stroke-width':.8},g);
  el('rect',{x:22,y:-19,width:6,height:6,rx:1.2,fill:'#e8c76a',stroke:'#6a4a10','stroke-width':.8},g);
  el('rect',{x:-7,y:-10,width:14,height:40,rx:2.2,fill:'#5a3a22',stroke:'#2a160c','stroke-width':1.1},g);
  el('path',{d:'M-7 -2 H7 M-7 6 H7 M-7 14 H7 M-7 22 H7',stroke:'#3a2414','stroke-width':1.6},g);
  el('circle',{cx:0,cy:34,r:9,fill:'url(#krlGold)',stroke:'#6a4a10','stroke-width':1.3},g);
  el('circle',{cx:0,cy:34,r:3.4,fill:'#f3e0a6'},g);
  return g;
}
S.make('kill_revolt_leader',{duration:3600,sound:'kill_revolt_chop',
cam:[[0.45,224,328,1.12],[2.8,220,322,1.14]],
build:function(c){
  var defs=c.defs;
  if(!defs.querySelector('#krlSteel')){
    var st=el('linearGradient',{id:'krlSteel',x1:'0',y1:'1',x2:'1',y2:'0'},defs);
    [['0%','#dfe6ee'],['28%','#f7fbff'],['55%','#8a96a4'],['100%','#3e4854']].forEach(function(s){el('stop',{offset:s[0],'stop-color':s[1]},st);});
    var gd=el('linearGradient',{id:'krlGold',x1:'0',y1:'0',x2:'0',y2:'1'},defs);
    [['0%','#f6e28a'],['45%','#e0b44f'],['100%','#8f5a12']].forEach(function(s){el('stop',{offset:s[0],'stop-color':s[1]},gd);});
    var bf=el('filter',{id:'krlBlur',x:'-20%',y:'-20%',width:'140%',height:'140%'},defs);
    el('feGaussianBlur',{stdDeviation:'3.2'},bf);
  }
  var PX=330, PY=150, i;
  var trailN=6, trails=[];
  var trailG=el('g',{opacity:0},c.g);
  for(i=0;i<trailN;i++) trails.push(sword(trailG));
  var streak=el('path',{d:'',fill:'none',stroke:'#fff4c4','stroke-width':28,'stroke-linecap':'round',opacity:0,filter:'url(#krlBlur)'},c.g);
  var streak2=el('path',{d:'',fill:'none',stroke:'#ffe27a','stroke-width':11,'stroke-linecap':'round',opacity:0},c.g);
  var main=sword(el('g',{'class':'krl-sword'},c.g));
  var sm=[];
  for(i=0;i<7;i++) sm.push(el('ellipse',{cx:0,cy:0,rx:18,ry:14,fill:i%2?'#6a6e76':'#8a8e96',opacity:0},c.top));
  var flash=el('rect',{x:0,y:0,width:492,height:695,fill:'#fffdf6',opacity:0},c.top);
  var flash2=el('rect',{x:0,y:0,width:492,height:695,fill:'#ffe9a0',opacity:0},c.top);
  var sh=el('g',{opacity:0},c.top);
  el('path',{d:'M0 -70C44 -62 66 -66 66 -66C66 0 50 50 0 78C-50 50 -66 0 -66 -66C-66 -66 -44 -62 0 -70Z',fill:'#8c1319',stroke:'#e2b84a','stroke-width':8},sh);
  el('path',{d:'M0 -58C32 -52 50 -54 50 -54C50 0 38 38 0 60C-38 38 -50 0 -50 -54C-50 -54 -32 -52 0 -58Z',fill:'none',stroke:'#f6d56a','stroke-width':2.2,opacity:.7},sh);
  el('path',{d:'M-22 -8 l18 22 36 -44',stroke:'#f6d56a','stroke-width':12,fill:'none','stroke-linecap':'round','stroke-linejoin':'round'},sh);
  var tg=el('g',{opacity:0},c.top);
  el('rect',{x:-200,y:-36,width:400,height:72,rx:8,fill:'#1A0E08',stroke:'#E0B44F','stroke-width':3.2},tg);
  var tx=el('text',{'text-anchor':'middle',y:12,'font-family':'Cinzel,Georgia,"Times New Roman",serif','font-weight':'700','font-size':28,fill:'#E8C76A','letter-spacing':1.6},tg);
  tx.textContent='REVOLT BLOCKED';

  /* 0 = blade up. Raised overhead (tip up), then chops DOWN through the left to down-left onto the card (fixed 2026-12-01: was swinging up). Linear chop so mid-swing is readable. */
  var A0=10, A1=30, A2=-135;
  function angAt(T){
    if(T<0.12) return A0;
    if(T<0.82) return mix(A0,A1,E.out(P(T,0.12,0.82)));
    if(T<0.98) return A1;
    return mix(A1,A2,P(T,0.98,1.22));
  }
  function arcPath(a0,a1,r){
    var steps=12,d='',k,a,p;
    for(k=0;k<=steps;k++){
      a=mix(a0,a1,k/steps);
      p=tip(PX,PY,a,r);
      d+=(k?' L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1);
    }
    return d;
  }
  return function(T){
    var a=angAt(T);
    var shown=T>=0.10 && T<1.18;
    var sop=shown? (T<0.26?P(T,0.10,0.26):1-P(T,1.14,1.18)) : 0;
    setT(main,PX,PY,1.12,a,sop);

    var chop=P(T,0.98,1.18);
    if(chop>0 && T<1.20){
      trailG.setAttribute('opacity','1');
      for(i=0;i<trailN;i++){
        var u=(i+1)/(trailN+1);
        var ta=mix(A1,a,1-u*0.9);
        var to=0.55*(1-u)*chop*(1-P(T,1.14,1.20));
        setT(trails[i],PX,PY,1.12,ta,to);
      }
      var aTrail=mix(A1,a,0.08);
      streak.setAttribute('d',arcPath(aTrail,a,125));
      streak2.setAttribute('d',arcPath(aTrail,a,125));
      streak.setAttribute('opacity',(0.88*chop*(1-P(T,1.14,1.20))).toFixed(3));
      streak2.setAttribute('opacity',(1.0*chop*(1-P(T,1.14,1.20))).toFixed(3));
    }else{
      trailG.setAttribute('opacity','0');
      streak.setAttribute('opacity','0');
      streak2.setAttribute('opacity','0');
    }

    var fl=0;
    if(T>=1.16){
      fl=T<1.22? (0.55+0.45*P(T,1.16,1.20)) : (1-P(T,1.22,1.58));
    }
    flash.setAttribute('opacity',(0.96*fl).toFixed(3));
    flash2.setAttribute('opacity',(0.40*fl).toFixed(3));

    sm.forEach(function(p,j){
      var v=P(T,1.24+j*0.06,2.15);
      var ox=(j-3)*28 + Math.sin(j*1.7+T)*8;
      var oy=330 - v*v*210 - j*6;
      p.setAttribute('cx',(246+ox).toFixed(1));
      p.setAttribute('cy',oy.toFixed(1));
      p.setAttribute('rx',(16+v*36+j*3).toFixed(1));
      p.setAttribute('ry',(12+v*28).toFixed(1));
      p.setAttribute('opacity',(Math.sin(v*Math.PI)*0.5*(1-P(T,1.9,2.3))).toFixed(3));
    });

    var bu=E.back(P(T,1.68,2.10));
    setT(sh,246,390,0.2+bu*1.05,0,P(T,1.68,1.82));
    setT(tg,246,575,1,0,P(T,1.92,2.10));
  };
}});
})();
