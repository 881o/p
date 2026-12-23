"use strict";
var $=function(id){return document.getElementById(id)};
var log=$("log"),input=$("input"),chipsBox=$("chips");
var state;
function freshState(){return{name:"",tension:65,hikaru:70,poem:20,friend:15,msgs:0,poemMode:false,cleared:false,eventIdx:0,lastReply:"",idleTimer:null,busy:false,
stats:{shootTry:0,shootHit:0,shogiTry:0,shogiHit:0,hole:0},sucked:[],ach:{},talked:{},pats:0,sound:true,hikaruAuto:false,level:1}}
var chatLog=[];
var timers=[];
function later(fn,ms){var id=setTimeout(function(){timers.splice(timers.indexOf(id),1);fn()},ms);timers.push(id);return id}
var SAVE_KEY="masa-save-v1",SAVE_KEYS=["name","tension","hikaru","poem","friend","msgs","cleared","eventIdx","stats","sucked","ach","talked","pats","sound","hikaruAuto","level"];
function save(){try{var o={};SAVE_KEYS.forEach(function(k){o[k]=state[k]});localStorage.setItem(SAVE_KEY,JSON.stringify(o))}catch(e){}}
function load(){try{var o=JSON.parse(localStorage.getItem(SAVE_KEY));if(!o)return false;SAVE_KEYS.forEach(function(k){if(k in o)state[k]=o[k]});return true}catch(e){return false}}
state=freshState();
var returning=load();
function rnd(a){return a[Math.floor(Math.random()*a.length)]}
function clamp(v){return Math.max(0,Math.min(100,Math.round(v)))}
function callName(){return state.name?state.name:DEFAULT_NAME}
function fill(t){return t.split("{name}").join(callName())}

function rankOf(f){var r=RANKS[0][1];for(var i=0;i<RANKS.length;i++){if(f>=RANKS[i][0])r=RANKS[i][1]}return r}
function setFace(face,mood){
$("avatarBox").setAttribute("data-face",face);
if(mood)$("moodBadge").textContent=mood;
if(HEAD_STATUS[face])$("headStatus").textContent=HEAD_STATUS[face];
}
function miniImg(src){var m=document.createElement("span");m.className="mini";var i=document.createElement("img");i.src=src;i.alt="";m.appendChild(i);return m}
var audioCtx=null;
function beep(freq,dur,type,vol,when){
if(!state.sound)return;
try{
if(!audioCtx)audioCtx=new (window.AudioContext||window.webkitAudioContext)();
if(audioCtx.state==="suspended")audioCtx.resume();
var t=audioCtx.currentTime+(when||0);
var o=audioCtx.createOscillator(),g=audioCtx.createGain();
o.type=type||"sine";o.frequency.setValueAtTime(freq,t);
g.gain.setValueAtTime(vol||.05,t);g.gain.exponentialRampToValueAtTime(.0001,t+(dur||.15));
o.connect(g);g.connect(audioCtx.destination);o.start(t);o.stop(t+(dur||.15)+.02);
}catch(e){}
}
function renderMeters(){
  later(save,0);
  [["tension"],["hikaru"],["poem"],["friend"]].forEach(function(k){
    k=k[0];var v=clamp(state[k]);state[k]=v;
    $("v-"+k).textContent=v;
    $("b-"+k).querySelector("i").style.width=v+"%";
  });
  $("b-poem").classList.toggle("danger",state.poem>=80);
  $("rankLabel").textContent=rankOf(state.friend);
}
/* 難易度による上昇量の倍率 [かんたん, ふつう, むずかしい] */
var LV_MULT={friend:[1.3,1,.75],poem:[.8,1,1.2]};
function applyFx(fx){
  if(!fx)return;
  for(var k in fx){if(k in state){var d=fx[k];if(d>0&&LV_MULT[k])d=d*LV_MULT[k][state.level==null?1:state.level];state[k]=clamp(state[k]+d)}}
  renderMeters();
  if(state.poem>=100&&!state.poemMode){later(startPoemMode,900)}
  if(state.friend>=100&&!state.cleared){state.cleared=true;later(showCert,1100)}
if(state.hikaru>=95&&!state.hikaruAuto&&!state.poemMode){state.hikaruAuto=true;later(function(){if(!state.poemMode)callHikaru(true)},2200)}
}
function scrollLog(){log.scrollTop=log.scrollHeight}
function addSys(t){var d=document.createElement("div");d.className="sys";d.textContent=t;log.appendChild(d);chatLog.push("―― "+t+" ――");scrollLog()}
function addBubble(who,text,scary){
var row=document.createElement("div");row.className="row "+who+(scary?" scary":"");
if(who==="masa")row.appendChild(miniImg("image/icon.png"));
var col=document.createElement("div");col.className="col";
var b=document.createElement("div");b.className="bubble";b.textContent=who==="me"?text:fill(text);col.appendChild(b);
row.appendChild(col);
log.appendChild(row);scrollLog();
chatLog.push((who==="masa"?"マサ":(state.name||"あなた"))+"："+b.textContent);
return row;
}
function addGuestBubble(name,icon,text){
var row=document.createElement("div");row.className="row guest";
row.appendChild(miniImg(icon));
var col=document.createElement("div");col.className="col";
var nm=document.createElement("span");nm.className="who-name";nm.textContent=name;col.appendChild(nm);
var b=document.createElement("div");b.className="bubble";b.textContent=fill(text);col.appendChild(b);
row.appendChild(col);log.appendChild(row);scrollLog();
chatLog.push(name+"："+fill(text));
beep(990,.12,"sine",.04);
return row;
}
function masaSay(text,opts){
  opts=opts||{};
  return new Promise(function(resolve){ var row=document.createElement("div");row.className="row masa";
row.appendChild(miniImg("image/icon.png"));
    var b=document.createElement("div");b.className="bubble typing";b.innerHTML="<i></i><i></i><i></i>";
    row.appendChild(b);log.appendChild(row);scrollLog();
    later(function(){
      row.remove();
      addBubble("masa",text,opts.scary);beep(880,.1,"sine",.03);
      if(opts.face)setFace(opts.face,opts.mood);
      if(opts.fx)applyFx(opts.fx);
      resolve();
    },opts.delay||(650+Math.random()*650));
  });
}
function masaSeq(list){
  var p=Promise.resolve();
  list.forEach(function(item){
    p=p.then(function(){return masaSay(item[0],item[1]||{})});
  });
  return p;
}

/* ---------- reply data ---------- */

function choiceCard(title,body,opts,onPick){
  var card=document.createElement("div");card.className="choice-card";
  var h=document.createElement("h3");h.textContent=title;card.appendChild(h);
  var p=document.createElement("p");p.textContent=fill(body);card.appendChild(p);
  var box=document.createElement("div");box.className="opts";card.appendChild(box);
  opts.forEach(function(o,i){
    var b=document.createElement("button");b.type="button";b.textContent=o.label;
    b.addEventListener("click",function(){
      Array.prototype.forEach.call(box.children,function(x){x.disabled=true});
      b.classList.add("picked");
      onPick(o,i);
    });
    box.appendChild(b);
  });
  log.appendChild(card);scrollLog();
  return card;
}
function maybeEvent(){
  if(state.msgs>0&&state.msgs%6===0&&state.eventIdx<EVENTS.length){
    var ev=EVENTS[state.eventIdx++]; 
    later(function(){
      addSys("イベント発生");
      choiceCard(ev.title,ev.body,ev.opts,function(o){
        masaSay(o.reply,{fx:o.fx,face:o.face,mood:o.mood});
      });
    },1600);
  }
}

/* ---------- black hole ---------- */
var holeAnims=[];
function cancelHoleAnims(){holeAnims.forEach(function(an){try{an.cancel()}catch(e){}});holeAnims=[]}
/* 画面内に見えている要素を集める（中心＝ブラックホールの位置） */
function collectSuckTargets(cx,cy){
  var vw=window.innerWidth,vh=window.innerHeight,out=[];
  var SKIP={SCRIPT:1,STYLE:1,LINK:1,META:1,BR:1,WBR:1,TITLE:1,NOSCRIPT:1};
  var ATOM={IMG:1,INPUT:1,BUTTON:1,SVG:1,CANVAS:1,TEXTAREA:1,SELECT:1,VIDEO:1};
  function inter(a,b){var l=Math.max(a.l,b.l),t=Math.max(a.t,b.t),r=Math.min(a.r,b.r),bt=Math.min(a.b,b.b);return r>l&&bt>t?{l:l,t:t,r:r,b:bt}:null}
  function visit(el,clip){
    if(out.length>700||SKIP[el.tagName.toUpperCase()])return;
    if(el.id==="holeOverlay"||el.id==="vignette"||el.id==="drawerBack"||el.classList.contains("suck-item"))return;
    var cs=getComputedStyle(el);
    if(cs.display==="none"||cs.visibility==="hidden"||parseFloat(cs.opacity)===0)return;
    var r=el.getBoundingClientRect();
    if(r.width<1||r.height<1)return;
    var box=inter({l:r.left,t:r.top,r:r.right,b:r.bottom},clip);
    if(!box)return;
    var tag=el.tagName.toUpperCase();
    var isInline=cs.display==="inline"&&!ATOM[tag];
    var clips=cs.overflowX!=="visible"||cs.overflowY!=="visible";
    var inside=cx>=r.left&&cx<=r.right&&cy>=r.top&&cy<=r.bottom;
    /* はみ出し隠しの箱が中心を含まないなら、中身ごと一つの塊として吸う */
    var atom=!!ATOM[tag]||el.children.length===0||(clips&&!inside);
    var needsSelf=atom;
    if(!needsSelf){
      var bg=cs.backgroundColor,paints=(bg&&bg!=="rgba(0, 0, 0, 0)"&&bg!=="transparent")||cs.backgroundImage!=="none"||
        cs.boxShadow!=="none"||parseFloat(cs.borderTopWidth)>0||parseFloat(cs.borderBottomWidth)>0||parseFloat(cs.borderLeftWidth)>0;
      needsSelf=paints;
      for(var n=el.firstChild;n&&!needsSelf;n=n.nextSibling){
        if(n.nodeType===3&&n.nodeValue.trim())needsSelf=true;
        else if(n.nodeType===1&&!SKIP[n.tagName.toUpperCase()]&&getComputedStyle(n).display==="inline"&&!ATOM[n.tagName.toUpperCase()])needsSelf=true;
      }
    }
    if(needsSelf&&!isInline)out.push({el:el,r:r});
    if(atom)return;
    var nextClip=clips?box:clip;
    for(var ch=el.firstElementChild;ch;ch=ch.nextElementSibling)visit(ch,nextClip);
  }
  var full={l:0,t:0,r:vw,b:vh};
  for(var k=document.body.firstElementChild;k;k=k.nextElementSibling)visit(k,full);
  return out;
}
function openHole(){
  if(state.busy)return;state.busy=true;
  var ov=$("holeOverlay");
  var cx=window.innerWidth/2,cy=window.innerHeight/2; var items=[];state.stats.hole++;beep(160,.7,"sawtooth",.035);beep(80,.9,"sine",.06,.05);
  var reduce=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var K=reduce?.3:1;
  /* ブラックホールを出す前に、画面内の全要素の位置を記録する */
  var targets=collectSuckTargets(cx,cy);
  ov.classList.add("on");
  var maxD=1;
  targets.forEach(function(t){t.d=Math.hypot((t.r.left+t.r.right)/2-cx,(t.r.top+t.r.bottom)/2-cy);if(t.d>maxD)maxD=t.d});
  var SUCK=1000*K,DELAY=450*K,HOLD=350*K,BACK=650*K;
  var suckEnd=SUCK+DELAY+130*K;
  cancelHoleAnims();
  targets.forEach(function(t){
    var o=(cx-t.r.left)+"px "+(cy-t.r.top)+"px";
    t.o=o;t.rot=reduce?0:(Math.random()<.5?-1:1)*(150+Math.random()*210);
    holeAnims.push(t.el.animate([
      {transformOrigin:o,transform:"rotate(0deg) scale(1)",opacity:1},
      {transformOrigin:o,transform:"rotate("+t.rot+"deg) scale(.02)",opacity:0}
    ],{duration:SUCK*(.85+Math.random()*.25),delay:(t.d/maxD)*DELAY+Math.random()*130*K,easing:"cubic-bezier(.6,0,.9,.5)",fill:"forwards"}));
  });
  var hole=ov.querySelector(".hole");
  if(hole&&hole.animate){
    holeAnims.push(hole.animate([{scale:.35},{scale:2.1}],{duration:suckEnd+HOLD,easing:"ease-in",fill:"forwards"}));
  }
  if(ov.animate)holeAnims.push(ov.animate([{backgroundColor:"rgba(8,10,28,.1)"},{backgroundColor:"rgba(8,10,28,.7)"}],{duration:suckEnd,easing:"ease-in",fill:"forwards"}));
  /* 小物も一緒に吸い込まれる */
  for(var i=0;i<6;i++){
    var el=document.createElement("div");el.className="suck-item";
    el.textContent=SUCK_ITEMS[Math.floor(Math.random()*SUCK_ITEMS.length)];
    if(state.sucked.indexOf(el.textContent)===-1)state.sucked.push(el.textContent);
    var ang=Math.random()*Math.PI*2,dist=Math.min(150+Math.random()*160,Math.min(cx,cy)-10);
    var x=Math.max(6,Math.min(window.innerWidth-110,cx+Math.cos(ang)*dist-50));
    var y=Math.max(6,Math.min(window.innerHeight-44,cy+Math.sin(ang)*dist-18));
    el.style.left=x+"px";el.style.top=y+"px";el.style.opacity="1";
    document.body.appendChild(el);items.push(el);
    (function(el){
      requestAnimationFrame(function(){requestAnimationFrame(function(){
        el.style.left=(cx-40)+"px";el.style.top=(cy-16)+"px";
        el.style.transform="rotate(540deg) scale(.1)";el.style.opacity="0";
      })});
    })(el);
  }
  document.body.classList.add("shake");
  later(function(){document.body.classList.remove("shake")},450);
  /* 吸い込み終わり → ブラックホールが閉じて、要素がポンと戻ってくる */
  later(function(){
    items.forEach(function(el){el.remove()});
    cancelHoleAnims();
    ov.classList.remove("on");
    targets.forEach(function(t){
      holeAnims.push(t.el.animate([
        {transformOrigin:t.o,transform:"rotate("+(-t.rot)+"deg) scale(.02)",opacity:0},
        {transformOrigin:t.o,transform:"rotate(0deg) scale(1)",opacity:1}
      ],{duration:BACK,delay:Math.random()*120*K,easing:"cubic-bezier(.2,.9,.3,1.2)",fill:"both"}));
    });
  },suckEnd+HOLD);
  later(function(){
    cancelHoleAnims();
    state.busy=false;renderStats();unlock("hole");
    if(state.stats.hole>=3)unlock("hole3");
    masaSeq([
      [rnd(HOLE_OPEN),{face:"happy",mood:"能力使用後",fx:{poem:22,tension:10,friend:3}}],
      [rnd(HOLE_AFTER),{}]
    ]);
  },suckEnd+HOLD+BACK+160);
}

/* ---------- shoot game ---------- */
function shootGame(){
  if(state.busy)return;
  var level=state.level==null?1:state.level,lv=SHOOT_LV[level];
  /* 3回続けて決められないと、かんたん／ふつうではゾーンを少し広げる */
  var assist=(shootMiss>=3&&level<2)?3:0;
  var hit=lv.hit+assist,near=lv.near+assist;
  var center=lv.move?30+Math.random()*40:50;
  addSys("シュート勝負（"+lv.name+"）：マーカーがオレンジのゾーンで止めよう");
  var card=document.createElement("div");card.className="choice-card";
  card.innerHTML="<h3>フリースロー勝負（"+lv.name+"）</h3><p>マーカーがオレンジのゾーンに来たら「シュート！」を押してね。"+(lv.move?"ゾーンの位置は毎回変わるよ。":"")+(assist?"（ゾーンを少し広げておいたよ）":"")+"</p>";
  var bar=document.createElement("div");bar.className="shoot-bar";
  bar.innerHTML='<div class="zone"></div><div class="marker"></div>';
  var zone=bar.querySelector(".zone");zone.style.left=(center-hit)+"%";zone.style.width=(hit*2)+"%";
  card.appendChild(bar);
  var btn=document.createElement("button");btn.type="button";btn.textContent="シュート！";
  card.appendChild(btn);log.appendChild(card);scrollLog();
  var marker=bar.querySelector(".marker");
  var pos=0,dir=1,speed=lv.min+Math.random()*lv.rng,raf=null,done=false;
  var last=0;
  function tick(now){
    if(done||(last&&!card.isConnected))return;
    var dt=last?Math.min(now-last,50)/16.7:0;last=now||0;
    pos+=dir*speed*dt;
    if(pos>=97){pos=97;dir=-1;if(lv.move)speed=lv.min+Math.random()*lv.rng}
    if(pos<=0){pos=0;dir=1;if(lv.move)speed=lv.min+Math.random()*lv.rng}
    marker.style.left=pos+"%";
    raf=requestAnimationFrame(tick);
  }
  raf=requestAnimationFrame(tick);
  btn.addEventListener("click",function(){
    if(done)return;done=true;cancelAnimationFrame(raf);btn.disabled=true;state.stats.shootTry++;
    var d=Math.abs(pos+1-center);
    if(d<=hit){
      btn.textContent="決まった！";state.stats.shootHit++;unlock("shoot");
      if(level===2)unlock("shootHard");
      shootMiss=0;shootStreak++;
      beep(1046,.18,"triangle",.06);beep(1318,.22,"triangle",.06,.12);
      var seq=[[rnd(SHOOT_WIN1),{face:"happy",mood:"大興奮",fx:{tension:14,friend:8}}],[rnd(SHOOT_WIN2),{}]];
      if(level===2)seq.push([TEXT.shootHard,{fx:{friend:4}}]);
      if(shootStreak>=3)seq.push([TEXT.shootStreak.replace("{n}",shootStreak),{fx:{tension:6,friend:3}}]);
      masaSeq(seq);
    }else{
      shootMiss++;shootStreak=0;
      if(d<=near){btn.textContent="惜しい！";masaSay(rnd(SHOOT_NEAR),{face:"happy",mood:"惜しい",fx:{tension:8,friend:5}});}
      else{btn.textContent="外れた……";masaSay(rnd(SHOOT_MISS),{face:"normal",mood:"励まし中",fx:{friend:3,tension:3}});}
    }
    renderStats();
  });
}

/* ---------- shogi quiz ---------- */
var SHOGI_PICK=[[0,0,0,1],[0,1,1,1,2],[1,2,2,2]];
var shogiRecent=[],shogiStreak=0;
function pickShogi(){
  var want=rnd(SHOGI_PICK[state.level==null?1:state.level]),idx=[];
  SHOGI.forEach(function(q,i){if((q.lv==null?1:q.lv)===want&&shogiRecent.indexOf(i)<0)idx.push(i)});
  if(!idx.length)SHOGI.forEach(function(q,i){if(shogiRecent.indexOf(i)<0)idx.push(i)});
  if(!idx.length){shogiRecent=[];SHOGI.forEach(function(q,i){idx.push(i)})}
  var i=rnd(idx);shogiRecent.push(i);if(shogiRecent.length>8)shogiRecent.shift();
  return SHOGI[i];
}
function shogiQuiz(){
  var level=state.level==null?1:state.level,q=pickShogi();
  var order=q.opts.map(function(o,i){return i});
  for(var j=order.length-1;j>0;j--){var k=Math.floor(Math.random()*(j+1)),t=order[j];order[j]=order[k];order[k]=t}
  var ans=order.indexOf(q.a);
  addSys("将棋クイズ（"+LV_NAMES[level]+"）");
  choiceCard("将棋クイズ（"+LV_NAMES[level]+"）",q.q,order.map(function(i){return{label:q.opts[i]}}),function(o,i){
    state.stats.shogiTry++;
    if(i===ans){
      state.stats.shogiHit++;shogiStreak++;unlock("shogi");
      if(level===2)unlock("shogiHard");
      var seq=[[q.win||rnd(SHOGI_PRAISE)+q.exp,{face:"happy",mood:"将棋強い",fx:{friend:7,tension:8}}]];
      if(shogiStreak===3||shogiStreak===5)seq.push([TEXT.shogiStreak.replace("{n}",shogiStreak),{fx:{friend:4}}]);
      masaSeq(seq);
    }else{
      shogiStreak=0;
      masaSay(q.lose||rnd(SHOGI_PRE_LOSE)+q.exp,{face:"normal",mood:"将棋講座",fx:{friend:3}});
    }
    renderStats();
  });
}

/* ---------- poem mode ---------- */
function startPoemMode(){
  if(state.poemMode)return;state.poemMode=true;
  setFace("poem","ポエム投稿中…");
  $("poemText").textContent=rnd(POEMS);
  var stars=$("stars");stars.innerHTML="";
  for(var i=0;i<70;i++){
    var s=document.createElement("i");
    s.style.left=Math.random()*100+"%";s.style.top=Math.random()*100+"%";
    s.style.animationDelay=(Math.random()*1.6)+"s";
    stars.appendChild(s);
  }
  $("poemOverlay").classList.add("on");
  document.querySelector('[data-poem="close"]').focus();
}
Array.prototype.forEach.call(document.querySelectorAll("[data-poem]"),function(b){
  b.addEventListener("click",function(){
    var kind=b.getAttribute("data-poem");
    $("poemOverlay").classList.remove("on");
    state.poemMode=false;
    state.poem=25;renderMeters();
    if(kind==="like"){unlock("poemLike");masaSeq([
      [TEXT.likeA,{face:"poem",mood:"黒歴史を肯定された",fx:{friend:10,tension:6}}],
      [TEXT.likeB,{}]]);}
    else if(kind==="close")masaSay(TEXT.poemClose,{face:"normal",mood:"助かった",fx:{friend:6}});
    else masaSeq([
      [TEXT.reportA,{face:"scary",mood:"絶望",fx:{hikaru:8,tension:-8,friend:4}}],
      [TEXT.reportB,{face:"normal",mood:"諦め"}]]);
  });
});
function askPoem(){
  if(state.poem>=55){state.poem=100;renderMeters();startPoemMode();return}
  masaSeq([
    [TEXT.askA,{face:"poem",mood:"ポエム披露",fx:{poem:16,friend:4}}],
    [rnd(POEMS),{face:"poem",mood:"ポエム披露"}],
    [TEXT.askB,{face:"normal",mood:"感想待ち"}]
  ]);
}

/* ---------- certificate ---------- */
function showCert(){unlock("cert");
  $("certBody").textContent=fill(TEXT.certBody);
  $("certOverlay").classList.add("on");$("certClose").focus();
  var colors=["#f07300","#ff9a2e","#6c4bd8","#ff6b9d","#1fa97a"];
  for(var i=0;i<50;i++){
    var c=document.createElement("div");c.className="confetti";
    c.style.left=Math.random()*100+"vw";
    c.style.background=rnd(colors);
    c.style.animationDuration=(2.2+Math.random()*1.8)+"s";
    c.style.animationDelay=(Math.random()*.7)+"s";
    document.body.appendChild(c);
    (function(c){later(function(){c.remove()},5200)})(c);
  }
  setFace("happy","親友認定！");
}
$("certClose").addEventListener("click",function(){
  $("certOverlay").classList.remove("on");
  masaSay(TEXT.certAfter,{face:"happy",mood:"親友認定！"});
});

function introduce(){
  masaSeq([
    [greeting(),{face:"happy",mood:"ごきげん陽キャ"}],
    [TEXT.intro,{}],
    [TEXT.askName,{face:"happy",mood:"ごきげん陽キャ"}]
  ]);
}

/* ---------- chips ---------- */
var chipIdx=0;
function renderChips(){
  chipsBox.innerHTML="";
  CHIP_SETS[chipIdx%CHIP_SETS.length].forEach(function(t){
    var b=document.createElement("button");b.type="button";b.textContent=t;
    b.addEventListener("click",function(){send(t)});
    chipsBox.appendChild(b);
  });
}

/* ---------- send / reply engine ---------- */
function extractName(text){
  if(/(マサ|君|きみ|あなた|お前)の名前/.test(text))return"";
  var m=text.match(/(?:私|僕|俺|あたし|うち)は\s*([^\s、。！!？?]{1,10}?)(?:です|だよ|だ|って|と申|$)/)||
        text.match(/名前は\s*([^\s、。！!？?]{1,10}?)(?:です|だよ|だ|$)/)||
        text.match(/([^\s、。！!？?]{1,10})って呼んで/);
  if(m&&m[1]){
    var nm=m[1].replace(/(です|だよ|だ)$/,"");
    if(nm&&!/(部|派|好き|元気|大丈夫|バスケ|将棋|暇|ひま)$/.test(nm)&&!/が|を|好き|嫌|疲|眠|暇|ない|たい|した|して|てる/.test(nm)&&!/^(学生|高校生|人間|誰|何|マサ|ひかる)$/.test(nm))return nm;
  }
  return "";
}
function replyFor(text){
  var lower=text.toLowerCase();
  var c=null,best=0;
  CATS.forEach(function(cat){cat.k.forEach(function(k){
    var hit=/^[a-z]+$/i.test(k)?new RegExp("\\b"+k+"\\b","i").test(lower):lower.indexOf(k.toLowerCase())!==-1;
    var score=k.length+(cat.scary?100:0);
    if(hit&&score>best){c=cat;best=score}
  })});
  if(c){
    var pool=c.r.filter(function(x){return x!==state.lastReply});
    state.lastReply=rnd(pool.length?pool:c.r);
    return{text:state.lastReply,fx:c.fx,face:c.face,mood:c.mood,scary:!!c.scary};
  }
  var f=pickFallback();
  state.lastReply=f;
  return{text:f,fx:{friend:2,tension:2},face:"normal",mood:"ごきげん陽キャ"};
}
function send(text){
  text=(text||"").trim();if(!text)return; addBubble("me",text);beep(660,.09,"sine",.04);
state.msgs++;unlock("first");
  resetIdle();
  if(/ブラックホール.*(見せ|開|使)|見せて.*ブラックホール/.test(text)){
    later(openHole,500);maybeEvent();return;
  }
  var nm=extractName(text);
  if(nm&&nm!==state.name){
    var first=!state.name;state.name=nm;unlock("name");
    masaSay(first?TEXT.nameFirst:TEXT.nameChange,
      {face:"happy",mood:"名前を覚えた",fx:{friend:6,tension:6}});
    maybeEvent();return;
  }
  var r=replyFor(text);
  if(r.scary){
    $("vignette").classList.add("on");
    later(function(){$("vignette").classList.remove("on")},2600);
  }
  masaSay(r.text,{fx:r.fx,face:r.face,mood:r.mood,scary:r.scary});
  if(state.msgs%4===0){chipIdx++;renderChips()}
  maybeEvent();
}
$("composer").addEventListener("submit",function(e){
  e.preventDefault();
  var v=input.value;input.value="";send(v);
});

/* ---------- achievements / stats ---------- */
function renderAch(){
  later(save,0);
var g=$("achGrid");g.innerHTML="";
ACH.forEach(function(a){
var d=document.createElement("div");d.className="ach"+(state.ach[a[0]]?" on":"");
var b=document.createElement("b");b.textContent=(state.ach[a[0]]?"★ ":"☆ ")+a[1];d.appendChild(b);
d.appendChild(document.createTextNode(a[2]));g.appendChild(d);
});
}
var toastTimer=null;
function unlock(id){
if(state.ach[id])return;state.ach[id]=true;renderAch();
var def=ACH.filter(function(a){return a[0]===id})[0];
var t=$("achToast");t.textContent="実績解除："+(def?def[1]:id);t.classList.add("on");
beep(784,.14,"triangle",.05);beep(1046,.2,"triangle",.05,.12);
clearTimeout(toastTimer);toastTimer=later(function(){t.classList.remove("on")},2600);
chatLog.push("実績解除："+(def?def[1]:id));
}
function renderStats(){
  later(save,0);
var s=state.stats;
$("statsBox").innerHTML="シュート成功 <b>"+s.shootHit+" / "+s.shootTry+"</b>　将棋正解 <b>"+s.shogiHit+" / "+s.shogiTry+"</b><br>ブラックホール使用 <b>"+s.hole+"回</b>　なでた回数 <b>"+state.pats+"回</b>"+
(state.sucked.length?'<div class="sucked-list">吸い込んだ物：'+state.sucked.join("、")+"</div>":"");
}

/* ---------- classmates & hikaru ---------- */
function renderClassmates(){
var box=$("classmates");box.innerHTML="";
CLASSMATES.forEach(function(c){
var b=document.createElement("button");b.type="button";
if(state.talked[c.key])b.className="talked";
var i=document.createElement("img");i.src=c.icon;i.alt=c.name+"のアイコン";b.appendChild(i);
b.appendChild(document.createTextNode(c.name));
b.addEventListener("click",function(){callClassmate(c)});
box.appendChild(b);
});
}
function markTalked(key){
state.talked[key]=true;renderClassmates();
if(CLASSMATES.every(function(c){return state.talked[c.key]}))unlock("classmates");
}
function callHikaru(auto){
markTalked("hikaru");unlock("hikaruCall");
if(auto)addSys(TEXT.hikaruAuto);
addGuestBubble("ひかる","image/hikaru.webp",rnd(HIKARU_LINES));
masaSeq([
[TEXT.hikaruA,{face:"happy",mood:"ひかる来た！",fx:{hikaru:6,tension:12,friend:4}}],
[TEXT.hikaruB,{face:"happy",mood:"3人で放課後"}]
]);
}
function callClassmate(c){
if(c.key==="hikaru"){callHikaru(false);return}
markTalked(c.key);
addGuestBubble(c.name,c.icon,rnd(c.lines||[c.line]));
later(function(){masaSay(rnd(c.replies||[c.reply]),{face:"happy",mood:c.name+"と一緒",fx:c.fx})},700);
}

/* ---------- stamps ---------- */
function renderStamps(){
var box=$("stamps");box.innerHTML="";
STAMPS.forEach(function(s){
var b=document.createElement("button");b.type="button";
var i=document.createElement("img");i.src=s.icon;i.alt=s.label+"のスタンプ";b.appendChild(i);
b.appendChild(document.createTextNode(s.label));
b.addEventListener("click",function(){sendStamp(s)});
box.appendChild(b);
});
}
function sendStamp(s){
var row=document.createElement("div");row.className="row me";
var col=document.createElement("div");col.className="col";
var b=document.createElement("div");b.className="bubble stamp-bubble";
var i=document.createElement("img");i.src=s.icon;i.alt=s.label+"のスタンプ";b.appendChild(i);col.appendChild(b);
row.appendChild(col);log.appendChild(row);scrollLog();
chatLog.push((state.name||"あなた")+"：［スタンプ："+s.label+"］");
state.msgs++;unlock("stamp");resetIdle();beep(740,.1,"sine",.04);
masaSay(rnd([s.reply].concat(s.alt||[])),{face:"happy",mood:"スタンプもらった",fx:s.fx});
maybeEvent();
}

/* ---------- avatar pat ---------- */
function patAvatar(){
state.pats++;renderStats();
if(state.pats>=10)unlock("pat");
var box=$("avatarBox");
for(var i=0;i<4;i++){
var s=document.createElement("span");s.className="heart-pop";s.textContent="♥";
s.style.left=(30+Math.random()*55)+"%";s.style.top=(8+Math.random()*30)+"%";
s.style.fontSize=(14+Math.random()*14)+"px";
box.appendChild(s);(function(s){later(function(){s.remove()},1150)})(s);
}
beep(920,.1,"sine",.035);
masaSay(rnd(PAT_LINES),{face:"happy",mood:"なでられ中",fx:{friend:1,tension:3}});
}

/* ---------- actions ---------- */
$("btnHole").addEventListener("click",openHole);
$("btnShoot").addEventListener("click",shootGame);
$("btnShogi").addEventListener("click",shogiQuiz);
$("btnPoem").addEventListener("click",askPoem);
$("btnHikaru").addEventListener("click",function(){send("ひかるの話して")});
$("btnCallHikaru").addEventListener("click",function(){callHikaru(false)});
$("btnPat").addEventListener("click",patAvatar);
$("btnStamp").addEventListener("click",function(){$("stamps").classList.toggle("on")});
$("btnSound").addEventListener("click",function(){
state.sound=!state.sound;save();this.textContent=state.sound?"音:ON":"音:OFF";
if(state.sound)beep(880,.12,"sine",.05);
});
$("btnReset").addEventListener("click",function(){
  if(!confirm("名前・仲良し度・実績を消して、最初からやり直す？"))return;
  var keepSound=state.sound,keepLevel=state.level;
  timers.forEach(clearTimeout);timers=[];
  Array.prototype.forEach.call(document.querySelectorAll(".suck-item,.confetti,.heart-pop"),function(el){el.remove()});
  ["holeOverlay","poemOverlay","certOverlay","vignette","achToast"].forEach(function(id){$(id).classList.remove("on")});
  document.body.classList.remove("shake");cancelHoleAnims();
  state=freshState();state.sound=keepSound;state.level=keepLevel;updateLevelBtn();shootMiss=0;shootStreak=0;shogiStreak=0;shogiRecent=[];fbRecent=[];input.value="";$("stamps").classList.remove("on");
  save();
  log.innerHTML="";chatLog=[];chipIdx=0;renderChips();renderMeters();renderAch();renderStats();renderClassmates();setFace("normal","ごきげん陽キャ");
  addSys("最初からやり直し");
  introduce();
  resetIdle();
});

/* ---------- idle & real-world interference ---------- */
function resetIdle(){
  clearTimeout(state.idleTimer);
  state.idleTimer=later(function(){
    if(document.hidden||state.poemMode)return;
    masaSay(rnd(IDLE_LINES),{face:"normal",mood:"暇してる",fx:{poem:6}});
  },60000);
}
document.addEventListener("pointerdown",resetIdle);
document.addEventListener("keydown",resetIdle);
var lastHidden=0;
document.addEventListener("visibilitychange",function(){
  if(document.hidden){lastHidden=Date.now()}
  else if(lastHidden&&Date.now()-lastHidden>20000&&state.msgs>0){
    masaSay(rnd(BACK_LINES),{face:"happy",mood:"おかえり",fx:{friend:2}});
    lastHidden=0;
  }
});

/* =====================================================================
   追加セリフ・難易度データ
   ===================================================================== */

/* ---------- 難易度 ---------- */
var LV_NAMES=["かんたん","ふつう","むずかしい"];
function updateLevelBtn(){var b=$("btnLevel");if(b)b.textContent="難易度："+LV_NAMES[state.level==null?1:state.level]}
$("btnLevel").addEventListener("click",function(){
  state.level=((state.level==null?1:state.level)+1)%3;save();updateLevelBtn();
  addSys("難易度："+LV_NAMES[state.level]);
  masaSay(LV_SAY[state.level],{face:state.level===2?"normal":"happy",mood:"難易度："+LV_NAMES[state.level]});
});
updateLevelBtn();

/* ---------- 既存カテゴリにセリフ追加 ---------- */

/* ---------- 新カテゴリ ---------- */

/* ---------- 汎用返答（FALLBACK）追加と、仲良し度別の返答 ---------- */
var fbRecent=[];
function pickFallback(){
  var pool;
  if(state.poem>=70&&Math.random()<.5)pool=FB_POEM;
  else if(state.hikaru>=85&&Math.random()<.35)pool=FB_HIKARU;
  else{
    var tier=state.friend>=70?FB_HIGH:state.friend>=35?FB_MID:FB_LOW;
    pool=FALLBACK.concat(tier,tier);
  }
  var cand=pool.filter(function(x){return fbRecent.indexOf(x)<0&&x!==state.lastReply});
  if(!cand.length)cand=pool;
  var f=rnd(cand);
  fbRecent.push(f);if(fbRecent.length>8)fbRecent.shift();
  return f;
}

/* ---------- ポエム ---------- */

/* ---------- ブラックホール後のセリフ ---------- */

/* ---------- シュート勝負 ---------- */
var SHOOT_LV=[
{name:"かんたん",hit:11,near:24,min:1.0,rng:.6,move:false},
{name:"ふつう",hit:8,near:18,min:1.3,rng:.7,move:false},
{name:"むずかしい",hit:5,near:12,min:2.0,rng:1.0,move:true}
];
var shootMiss=0,shootStreak=0;

/* ---------- 将棋クイズ ---------- */
/* 既存5問の難易度（0:かんたん 1:ふつう 2:むずかしい） */
/* opts[0]が正解。表示時にシャッフルされる。 */

/* ---------- イベント追加 ---------- */

/* ---------- ひかる・放置・なでなで・おかえり ---------- */

/* ---------- クラスメイト・スタンプのセリフ追加 ---------- */

/* ---------- チップ・実績 ---------- */

/* ---------- init ---------- */
function greeting(){
  var h=new Date().getHours();
  if(h>=5&&h<11)return TEXT.morning;
  if(h>=11&&h<17)return TEXT.day;
  if(h>=17&&h<22)return TEXT.evening;
  return TEXT.night;
}
renderMeters();renderChips();renderAch();renderStats();renderClassmates();renderStamps();
addSys(TEXT.start);
if(returning&&state.name){masaSay(state.friend>=65?TEXT.welcomeFriend:rnd(RETURN_LINES),{face:"happy",mood:"おかえり"})}
else introduce();
resetIdle();

document.addEventListener("keydown",function(e){
  if(e.key!=="Escape")return;
  if($("certOverlay").classList.contains("on"))$("certClose").click();
  else if($("poemOverlay").classList.contains("on"))document.querySelector('[data-poem="close"]').click();
});
input.addEventListener("keydown",function(e){if(e.key==="Enter"&&(e.isComposing||e.keyCode===229))e.preventDefault()});
document.querySelector(".profile").addEventListener("click",function(e){
  var b=e.target.closest("button");
  if(b&&b.id!=="btnPat"&&!b.classList.contains("tab")){var back=$("drawerBack");if(back.classList.contains("on"))back.click();}
});
$("btnSound").textContent=state.sound?"音:ON":"音:OFF";

/* ---------- profile tabs ---------- */
(function(){
  var tabs=Array.prototype.slice.call(document.querySelectorAll(".tabs .tab"));
  function select(t,focus){
    tabs.forEach(function(x){
      var on=x===t;
      x.setAttribute("aria-selected",on?"true":"false");
      x.tabIndex=on?0:-1;
      var p=$(x.getAttribute("aria-controls"));
      p.classList.toggle("on",on);p.hidden=!on;
    });
    if(focus)t.focus();
  }
  tabs.forEach(function(t,i){
    t.addEventListener("click",function(){select(t)});
    t.addEventListener("keydown",function(e){
      var n=e.key==="ArrowRight"?i+1:e.key==="ArrowLeft"?i-1:e.key==="Home"?0:e.key==="End"?tabs.length-1:null;
      if(n===null)return;
      e.preventDefault();select(tabs[(n+tabs.length)%tabs.length],true);
    });
  });
})();

/* ---------- menu drawer ---------- */
(function(){
  var p=document.querySelector(".profile"),back=$("drawerBack"),btn=$("btnMenu");
  function set(o){
    p.classList.toggle("open",o);back.classList.toggle("on",o);
    btn.setAttribute("aria-expanded",o?"true":"false");
    if(o){var t=p.querySelector('.tab[aria-selected="true"]');if(t)t.focus()}
    else if(p.contains(document.activeElement))btn.focus();
  }
  btn.addEventListener("click",function(){set(!p.classList.contains("open"))});
  back.addEventListener("click",function(){set(false)});
  /* 広い画面ではメニューが常時表示になるので、ドロワーの状態をリセット */
  var wide=window.matchMedia&&window.matchMedia("(min-width:1024px)");
  if(wide){var onWide=function(e){if(e.matches)set(false)};if(wide.addEventListener)wide.addEventListener("change",onWide);else if(wide.addListener)wide.addListener(onWide)}
  document.addEventListener("keydown",function(e){if(e.key==="Escape"&&p.classList.contains("open"))set(false)});
})();
/* ---------- ソフトキーボード対応（表示領域の高さに追従） ---------- */
(function(){
  var vv=window.visualViewport;if(!vv)return;
  var root=document.documentElement;
  function sync(){
    if(vv.scale>1.01)return;
    var kb=window.innerHeight-vv.height>120;
    root.style.setProperty("--vvh",vv.height+"px");
    root.classList.toggle("kb",kb);
    window.scrollTo(0,0);
    if(kb&&document.activeElement===input){var l=$("log");l.scrollTop=l.scrollHeight}
  }
  vv.addEventListener("resize",sync);
  window.addEventListener("orientationchange",function(){setTimeout(sync,250)});
})();
if("serviceWorker" in navigator)window.addEventListener("load",function(){navigator.serviceWorker.register("sw.js").catch(function(){})});
