/* scenes/treason.js — v32.40. Scene kit copied verbatim from scenes/kill_revolt_leader.js, except build() also receives the scene opts (leaderName). */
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
  var upd=def.build(ctx, opts); /* v32.40 Treason: the build gets the scene opts (leaderName) */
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
/* Treason! — v32.40. Built from the mockup v5 panels (mockup-treason-animation-v5.png):
   frame 1 the real card; the senator's head crossfades profile -> turned (the turned head is a
   generated variant of the same painting, assets/cards/game/treason_turned.png, derived from the
   face URL in build); TRAITOR! banner slams in; the hooded conspirator flinches back; the
   subtitle names the prestige leader passed in as opts.leaderName (never hard-coded).
   Sound: Tomas's own "Traitor! Traitor!" shout with a synthesized dramatic bed
   (sounds/treason.mp3/.ogg, 2.72 s). The sound starts at HOLD-60 (340 ms into the scene),
   shout 1 at once, shout 2 at ~1.63 s into the file (~1.97 s into the scene); the scene runs
   3.1 s so the sound finishes inside it. */
(function(){
var S=window.__CS,el=S.el,P=S.P,E=S.E,mix=S.mix,setT=S.setT,cl=S.cl;
/* Face-px boxes from mockup v5 (540x1080 card art). Cam coords are face px minus (24,144):
   the kit draws the face image at x=-24,y=-144, so a face point (fx,fy) sits at (fx-24,fy-144). */
function oct(box,c){var x0=box[0],y0=box[1],x1=box[2],y1=box[3];
 return [[x0+c,y0],[x1-c,y0],[x1,y0+c],[x1,y1-c],[x1-c,y1],[x0+c,y1],[x0,y1-c],[x0,y0+c]];}
S.make('treason',{duration:3100,sound:'treason',
cam:[[0.35,246,347.5,1.02],[1.1,210,310,1.2],[2.9,210,310,1.2]],
shake:function(T){
  var amp=0,ph=0;
  if(T>=0.95&&T<1.25){amp=2*(1-P(T,0.95,1.25));ph=1;}
  else if(T>=1.57&&T<2.45){amp=3.5*(1-P(T,1.57,2.45));ph=2;}
  if(!amp)return [0,0];
  var k=Math.floor(T*47)+ph*13;
  return [(S.rnd(k)-0.5)*2*amp,(S.rnd(k+7)-0.5)*2*amp];
},
build:function(c,opts){
  opts=opts||{};
  var face=S.faceHref(c);
  var turned=/treason\.png($|\?)/.test(face)?face.replace(/treason\.png/,'treason_turned.png'):null;
  /* Heads: the original (from the face) sits exactly over the painted head; the turned head
     (from the variant) is placed where mockup v5 put it — crop (40,230,210,490) scaled 0.95,
     its corner at face (45,203), i.e. cam (21,59). Crossfade between them. If the variant
     cannot be derived (a placeholder face), the scene still plays without the turn. */
  var orig=S.sprite(c,face,[oct([30,225,185,430],20)],2);
  var turn=turned?S.sprite(c,turned,[oct([40,230,210,490],22)],3):null;
  /* The hooded conspirator, cut from the face so he can flinch back at the shout. */
  var hood=S.sprite(c,face,[oct([270,230,520,830],30)],3);
  /* Shout burst: lines leaving the mouth (face (148,354) -> cam (124,210)) up and to the right. */
  var burst=el('g',{},c.g);
  var dirs=[[-55,104],[-30,124],[-5,132],[20,116],[45,88]];
  dirs.forEach(function(d){
    var r=d[0]*Math.PI/180,sx=Math.sin(r),sy=-Math.cos(r),x2=sx*d[1],y2=sy*d[1];
    var x1=sx*18+10,y1=sy*18;
    el('line',{x1:x1,y1:y1,x2:x2,y2:y2,stroke:'#ffe88a','stroke-width':4,'stroke-linecap':'round'},burst);
    el('line',{x1:x1,y1:y1,x2:x2,y2:y2,stroke:'#ffffff','stroke-width':2,'stroke-linecap':'round'},burst);
  });
  /* Vignette: the edges darken as he turns (top group: fixed to the window, not the camera). */
  var vg=S.radial(c.defs,[[0,'#000000',0],[0.62,'#000000',0],[1,'#000000',0.6]],0.5,0.42,0.72);
  var vig=el('rect',{x:0,y:0,width:492,height:695,fill:vg,opacity:0},c.top);
  /* TRAITOR! banner across the middle (mockup: panel y 290 -> face 580 -> cam 436; bar 460x64). */
  var ban=el('g',{},c.top);
  el('rect',{x:-230,y:-32,width:460,height:64,rx:8,fill:'#1A0E08',stroke:'#E0B44F','stroke-width':3},ban);
  var bt=S.label(ban,'TRAITOR!',34,'#e0301e');bt.setAttribute('x',0);bt.setAttribute('y',12);
  /* Subtitle bar at the bottom of the art window: "[leader] has been accused / of treason!" */
  var name=opts.leaderName||'The prestige leader';
  var line1=name+' has been accused';
  var sub=el('g',{opacity:0},c.top);
  el('rect',{x:0,y:626,width:492,height:58,fill:'#0C0604'},sub);
  el('rect',{x:0,y:626,width:492,height:2,fill:'#C9A24A'},sub);
  el('rect',{x:0,y:682,width:492,height:2,fill:'#C9A24A'},sub);
  var sz=line1.length>28?17:20;
  var t1=S.label(sub,line1,sz);t1.setAttribute('x',246);t1.setAttribute('y',649);
  var t2=S.label(sub,'of treason!',sz);t2.setAttribute('x',246);t2.setAttribute('y',672);
  return function(T){
    /* The turn: crossfade the heads 0.35-1.0 s, as the first shout lands. */
    var u=E.io(P(T,0.35,1.0));
    S.place(orig,6,81,1,0,false,30,225,1-u);
    if(turn)S.place(turn,21,59,0.95,0,false,40,230,u);
    /* The conspirator flinches back at the second shout (T~1.57 s) and stays recoiled. */
    var f=E.out(P(T,1.57,1.85));
    S.place(hood,246+f*6,86+f*5,1,0,false,270,230);
    /* Shout burst radiates with the second shout, then fades. */
    var bp=T>=1.57&&T<2.5?Math.sin(P(T,1.57,2.5)*Math.PI):0;
    setT(burst,124,210,1+0.2*P(T,1.57,2.0),0,bp*0.95);
    /* Vignette deepens through the turn. */
    vig.setAttribute('opacity',(P(T,0.4,1.2)*0.9).toFixed(3));
    /* Banner slams in just after the turn completes. */
    var bop=P(T,0.95,1.05),bsc=0.6+0.4*E.back(P(T,0.95,1.25));
    setT(ban,246,494,bsc,0,bop);
    /* Subtitle slides in with the second shout. */
    var sop=P(T,1.7,2.0);
    setT(sub,0,12*(1-sop),1,0,sop);
  };
}});
})();
