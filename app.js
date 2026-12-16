"use strict";
/* ===== エンジン ===== */
var INTENTS = [
  {k:"name",    re:/名前は|俺の名前|僕の名前|ぼくの名前/, g:4,b:-2},
  {k:"reject",  re:/好きじゃない|うるさい|やめて|別れ|嫌い(?!じゃな|ではな)|めんどくさい|放っておいて|一人にしてくれ|もういい|知らない/, g:-8,b:16},
  {k:"jealous", re:/友達と|他の人|他の子|誰かと|誰と話し|サヤ|元カレ|元彼|飲みに行く|出かけてくる|遊んできた|同僚と|先輩と/, g:-4,b:14},
  {k:"love",    re:/大好き|好き|愛してる|すき|以外.*興味ない/, g:9,b:-5},
  {k:"hug",     re:/抱きしめ|ぎゅ|ハグ|くっつ/, g:8,b:-5},
  {k:"praise",  re:/かわいい|可愛い|かっこいい|すごい|いい子|ありがとう|優しい|頼り/, g:7,b:-3},
  {k:"apology", re:/ごめん|すまん|悪かった|許して/, g:3,b:-8},
  {k:"greet",   re:/おはよう|こんにちは|こんばんは|ただいま|来たよ|やっほ/, g:4,b:-3},
  {k:"leave",   re:/帰る|寝る|バイバイ|またね|行ってくる|おやすみ/, g:0,b:6},
  {k:"food",    re:/ごはん|ご飯|おなか|腹減|食べ|飯|コーヒー/, g:4,b:-2},
  {k:"tired",   re:/疲れ|つかれ|眠い|しんどい/, g:4,b:-2},
  {k:"sad",     re:/寂しい|さみしい|つらい|辛い|泣|悲しい/, g:5,b:-3},
  {k:"question",re:/[？?]|どう思う|どうしよ|かな$/, g:2,b:0}
];
var state = {};
ORDER.forEach(function(id){
  var c = CHARS[id];
  state[id] = { good:c.start.good, bad:c.start.bad, sub:c.start.sub,
    log:[], ended:null, turns:0, lastAction:-1, eventDone:false, greeted:false,
    used:{}, gim:{taps:0, stamps:{}, cards:0, promiseBonus:false, wag:0, wagUntil:0} };
});
var cur = "souta";
var SAVE_KEY = "minna-talk-v1", idleTimer = null, lastDelta = null;

var $ = function(id){ return document.getElementById(id); };
function esc(s){ return s.replace(/[&<>"']/g,function(m){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m];}); }
function fill(s,id){ return s.split("{name}").join(CHARS[id||cur].player); }
function pick(a){ return a[Math.floor(Math.random()*a.length)]; }
function applyBg(id){
  document.body.style.setProperty("--bg-img", 'url("' + CHARS[id].img + '")');
  document.body.style.setProperty("--bg-pos", CHARS[id].pos);
}
function clamp(v){ return Math.max(0, Math.min(100, Math.round(v))); }

function moodOf(id){
  var st = state[id], c = CHARS[id];
  if (st.ended === "clear") return "クリア済み";
  if (st.ended === "over") return "関係破綻…";
  for (var i=0;i<c.goodMoods.length;i++) if (st.good>=c.goodMoods[i][0] && st.bad<55) return c.goodMoods[i][1];
  for (var j=0;j<c.moods.length;j++) if (st.bad>=c.moods[j][0]) return c.moods[j][1];
  return c.moods[c.moods.length-1][1];
}

function renderTabs(){
  $("tabs").innerHTML = ORDER.map(function(id){
    var c = CHARS[id], st = state[id];
    var badge = st.ended==="clear" ? '<span class="badge clear">★ CLEAR</span>'
              : st.ended==="over"  ? '<span class="badge over">✕ 破綻</span>' : "";
    return '<button class="tab" role="tab" data-id="'+id+'" aria-selected="'+(id===cur)+'" style="--c:'+c.color+'">'
      + badge + '<span class="face" style="border-color:'+(st.ended==="clear"?"var(--gold)":st.ended==="over"?"#999":st.bad>=75?"var(--danger)":c.color)+'">'
      + '<img src="'+c.img+'" alt="" style="object-position:'+c.pos+(st.ended==="over"?";filter:grayscale(1)":"")+'" /></span><span class="nm">'+c.short+'</span>'
      + '<span class="st">'+esc(moodOf(id))+'</span></button>';
  }).join("");
  Array.prototype.forEach.call(document.querySelectorAll(".tab"), function(t){
    t.addEventListener("click", function(){ switchTo(t.getAttribute("data-id")); });
  });
  var allClear = ORDER.every(function(id){ return state[id].ended==="clear"; });
  $("allclear").className = allClear ? "show" : "";
}

/* ゲージは一度だけ組み立て、以降は値だけ更新する（再構築でバーが飛ばないように） */
var meterFor = null, gimKey = "";
function meterHtml(cls){
  return '<div class="meter '+cls+'"><span class="lb"></span>'
    + '<span class="bar"><span class="fill"></span></span>'
    + '<span class="vl"></span><span class="delta"></span></div>';
}
function updateMeter(row,label,val,delta,goodWhenUp){
  row.querySelector(".lb").textContent = label;
  row.querySelector(".fill").style.width = val + "%";
  row.querySelector(".vl").textContent = val;
  var d = row.querySelector(".delta");
  d.textContent = delta ? (delta>0?"+":"") + delta : "";
  d.className = "delta" + (delta ? ((delta>0)===goodWhenUp ? " pos" : " neg") : "");
  row.classList.toggle("warn", row.classList.contains("bad") && val>=75);
}
function renderProfile(){
  var c = CHARS[cur], st = state[cur], img = $("thumb-img");
  if (img.getAttribute("data-id") !== cur){
    img.setAttribute("data-id", cur);
    img.src = c.img; img.alt = c.alt; img.style.objectPosition = c.pos;
  }
  $("thumb").className = "thumb" + (st.ended ? " " + st.ended : st.bad >= 75 ? " tense" : "");
  $("p-who").textContent = c.name;
  $("p-mood").textContent = moodOf(cur);
  $("p-you").textContent = "あなた：" + c.player;
  $("p-cap").textContent = c.cap;
}
function curfewText(){
  var now = new Date(), limit = new Date(now);
  limit.setHours(21,0,0,0);
  if (now.getHours() < 5) limit.setDate(limit.getDate()-1); /* 深夜は前日の門限超過 */
  var diff = Math.round((limit - now)/60000);
  if (diff >= 0) return "門限21:00まで あと" + Math.floor(diff/60) + "時間" + (diff%60) + "分";
  return "門限21:00を " + Math.floor(-diff/60) + "時間" + (-diff%60) + "分 過ぎてる…";
}
function renderGimmick(){
  var st = state[cur], g = st.gim, dis = st.ended ? " disabled" : "";
  var html = "";
  if (cur === "souta"){
    var promises = [[0,"位置を報告"],[1,"写真を送る"],[3,"門限を守って帰宅"]];
    html = '<span class="gtitle">ソウタとの約束リスト</span> <span class="gnote">' + curfewText() + '</span>'
      + '<div class="gbody">' + promises.map(function(pr){
          var done = !!st.used[pr[0]];
          return '<span class="gchip'+(done?" done":"")+'">'+(done?"✓ ":"○ ")+pr[1]+'</span>';
        }).join("")
      + (g.promiseBonus ? '<span class="gnote">全部守ったな。</span>'
                        : '<span class="gnote">全部守ると、ソウタが上機嫌になる</span>') + '</div>';
  } else if (cur === "haruto"){
    html = '<span class="gtitle">ハルトにちょっかい</span>'
      + '<div class="gbody"><button class="gbtn" id="g-pet"'+dis+'>髪に触る</button>'
      + '<span class="gchip'+(g.taps?" done":"")+'">触った回数 ' + g.taps + '</span>'
      + '<span class="gnote">8回ごとにちょっかいを返してくる</span></div>';
  } else if (cur === "yuma"){
    var ear = st.bad>=75 ? "耳ぺたんこ" : st.bad>=55 ? "耳そわそわ" : "耳ぴんっ";
    var dur = (Date.now() < g.wagUntil) ? 0.22 : Math.max(0.35, 1.5 - st.good/100*1.05);
    html = '<span class="gtitle">しっぽ＆耳チェック</span>'
      + '<div class="gbody"><span class="tailwrap">'
      + '<svg class="tail" width="30" height="30" viewBox="0 0 30 30" style="animation-duration:'+dur+'s" aria-hidden="true">'
      + '<path d="M6 27 Q4 12 16 5 Q24 1 26 6 Q18 9 14 17 Q11 23 13 27 Z" fill="#5a4232"/></svg>'
      + '<span class="gnote">しっぽの速さ＝安心度</span></span>'
      + '<span class="gchip'+(st.bad>=55?"":" done")+'">'+ear+'</span>'
      + '<button class="gbtn" id="g-wag"'+dis+'>しっぽを触る</button></div>';
  } else if (cur === "minato"){
    var stamps = [["food","飯"],["sleep","睡眠"],["water","水分"]];
    html = '<span class="gtitle">お世話スタンプカード</span>'
      + (g.cards ? ' <span class="gnote">'+g.cards+'枚目コンプリート済み</span>' : '')
      + '<div class="gbody">' + stamps.map(function(sm){
          var done = !!g.stamps[sm[0]];
          return '<button class="gbtn" data-stamp="'+sm[0]+'"'+(done||st.ended?" disabled":"")+'>'
            + (done?"✓ ":"")+sm[1]+'</button>';
        }).join("")
      + '<span class="gnote">全部押すと湊が甘やかしてくれる</span></div>';
  }
  var key = cur + "|" + html;
  if (key === gimKey) return;
  gimKey = key;
  $("gimmick").innerHTML = html;
  var wag = $("g-wag");
  if (wag) wag.addEventListener("click", wagTail);
  var pet = $("g-pet");
  if (pet) pet.addEventListener("click", petHaruto);
  Array.prototype.forEach.call(document.querySelectorAll("[data-stamp]"), function(b){
    b.addEventListener("click", function(){ stampCard(b.getAttribute("data-stamp")); });
  });
}
function wagTail(){
  var st = state.yuma;
  if (st.ended) return;
  resetIdle(); st.idleCount = 0;
  st.gim.wag++; st.gim.wagUntil = Date.now() + 2600;
  renderGimmick();
  setTimeout(function(){ if (cur==="yuma") renderGimmick(); }, 2700);
  if (st.gim.wag % 5 === 0){
    push("yuma","them", pick(["……！ しっぽ、勝手にぶんぶんしちゃう。湊、もっと触って？",
      "えへ……しっぽ触られると、安心するんだ。"]));
    applyDelta("yuma",3,-2,3);
    checkEnd("yuma");
  }
}
function stampCard(key){
  var st = state.minato;
  if (st.ended || st.gim.stamps[key]) return;
  resetIdle(); st.idleCount = 0;
  st.gim.stamps[key] = true;
  var lines = {food:"飯は食った。お前も食え、悠真。",
    sleep:"寝たっての。……お前が離さねぇから二度寝だ。",
    water:"飲んだ。これで満足か、駄犬。"};
  push("minato","them",lines[key]);
  applyDelta("minato",2,-1,2);
  if (st.gim.stamps.food && st.gim.stamps.sleep && st.gim.stamps.water){
    st.gim.cards++; st.gim.stamps = {};
    setTimeout(function(){
      if (state.minato !== st || st.ended) return;
      push("minato","them","……全部揃ったな。しゃーないな、今日は好きにしろ、駄犬。");
      applyDelta("minato",6,-4,0);
      toast("<b>湊</b> のスタンプカード完成！");
      checkEnd("minato");
      if (cur==="minato") renderGimmick();
    }, 700);
  }
  renderGimmick();
  checkEnd("minato");
}
function checkPromise(id){
  if (id !== "souta") return;
  var st = state.souta;
  if (st.gim.promiseBonus || st.ended) return;
  if (st.used[0] && st.used[1] && st.used[3]){
    st.gim.promiseBonus = true;
    push("souta","them","約束は全部守ったな。……今夜は僕のそばを離れるな。");
    applyDelta("souta",7,-5,5);
    toast("<b>ソウタ</b> の約束リスト達成！");
    checkEnd("souta");
  }
  if (cur==="souta") renderGimmick();
}
function renderMeters(){
  var c = CHARS[cur], st = state[cur], box = $("meters");
  var d = lastDelta && lastDelta.id===cur ? lastDelta : null;
  if (meterFor !== cur){
    box.innerHTML = '<div class="goal"></div>' + meterHtml("good") + meterHtml("bad") + meterHtml("sub");
    meterFor = cur;
  }
  box.querySelector(".goal").textContent = c.goodLabel+"100でクリア / "+c.badLabel+"100で破綻";
  var rows = box.querySelectorAll(".meter");
  updateMeter(rows[0], c.goodLabel, st.good, d?d.g:0, true);
  updateMeter(rows[1], c.badLabel, st.bad, d?d.b:0, false);
  updateMeter(rows[2], c.subLabel, st.sub, 0, true);
  document.body.classList.toggle("danger", !st.ended && st.bad>=75);
  document.body.classList.toggle("danger-hard", !st.ended && st.bad>=90);
  renderProfile();
  renderGimmick();
}

function renderLog(){
  var st = state[cur];
  $("log").innerHTML = st.log.map(function(m){
    if (m.t==="sys") return '<div class="msg sys">'+esc(m.text)+'</div>';
    if (m.t==="them"){
      var c = CHARS[cur];
      return '<div class="msgrow"><img class="avatar" src="'+c.img+'" alt="" style="object-position:'+c.pos+'" />'
        + '<div class="msg them">'+esc(fill(m.text,cur))+'</div></div>';
    }
    return '<div class="msg me"><span class="me-who">'+esc(CHARS[cur].player)+'</span>'+esc(m.text)+'</div>';
  }).join("");
  if (st.busy) $("log").insertAdjacentHTML("beforeend", '<div class="msg them typing">・・・</div>');
  else if (st.pending && !st.ended) renderChoices(cur);
  $("log").scrollTop = $("log").scrollHeight;
}
function push(id,t,text){
  var log = state[id].log;
  log.push({t:t,text:text});
  if (log.length > 200) log.shift();
  if (id===cur) renderLog();
  save();
}
function save(){
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({cur:cur, state:state})); } catch(e){}
}
function load(){
  try {
    var d = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (!d || !ORDER.every(function(id){ var s = d.state[id]; return s && Array.isArray(s.log) && s.gim; })) return false;
    state = d.state;
    if (CHARS[d.cur]) cur = d.cur;
    ORDER.forEach(function(id){ state[id].busy = false; });
    return true;
  } catch(e){ return false; }
}

function renderDock(){
  var c = CHARS[cur], st = state[cur];
  var dis = st.ended || st.busy;
  $("actions").innerHTML = c.actions.map(function(a,i){
    return '<button class="chip act" data-i="'+i+'"'+(dis?" disabled":"")+'>'+a.label+'</button>';
  }).join("");
  $("chips").innerHTML = c.chips.map(function(s){
    return '<button class="chip" data-s="'+esc(s)+'"'+(dis?" disabled":"")+'>'+esc(s)+'</button>';
  }).join("");
  Array.prototype.forEach.call(document.querySelectorAll("#actions .chip"), function(b){
    b.addEventListener("click", function(){ doAction(+b.getAttribute("data-i")); });
  });
  Array.prototype.forEach.call(document.querySelectorAll("#chips .chip"), function(b){
    b.addEventListener("click", function(){ send(b.getAttribute("data-s")); });
  });
  $("input").disabled = !!st.ended;
  $("send").disabled = !!(st.ended || st.busy);
  $("input").placeholder = st.ended ? "完了済み" : CHARS[cur].short+"にメッセージを送る";
  var note = $("ended-note");
  if (st.ended){
    note.style.display = "block";
    note.innerHTML = (st.ended==="clear" ? "★ クリア済み" : "✕ 関係破綻")
      + ' <button id="retry2">最初からやり直す</button>';
    $("retry2").addEventListener("click", function(){ retry(cur); });
  } else note.style.display = "none";
}
function renderAll(){ renderTabs(); renderMeters(); renderLog(); renderDock(); }

function applyDelta(id,g,b,s){
  var st = state[id];
  st.good = clamp(st.good+g); st.bad = clamp(st.bad+b); st.sub = clamp(st.sub+(s||0));
  var dl = lastDelta = {id:id, g:g, b:b};
  if (id===cur) renderMeters();
  renderTabs();
  save();
  setTimeout(function(){ if (lastDelta === dl){ lastDelta=null; if(id===cur) renderMeters(); } }, 2600);
}

function checkEnd(id){
  var st = state[id];
  if (st.ended) return false;
  if (st.bad >= 100){ st.ended = "over"; }
  else if (st.good >= 100){ st.ended = "clear"; }
  else return false;
  setTimeout(function(){ if (state[id] === st) showEnding(id); }, 900);
  return true;
}

function reply(id, text, g, b, s, after){
  var st = state[id];
  st.busy = true;
  if (id===cur){ renderLog(); renderDock(); }
  setTimeout(function(){
    if (state[id] !== st) return; /* やり直し後の古い返信は捨てる */
    st.busy = false;
    if (st.ended){ if (id===cur){ renderLog(); renderDock(); } return; }
    push(id,"them",text);
    applyDelta(id,g,b,s);
    var ended = checkEnd(id);
    if (!ended && after) after();
    if (id===cur) renderDock();
    resetIdle();
  }, 650 + Math.random()*550);
}

function maybeEvent(id){
  var st = state[id], c = CHARS[id];
  if (st.eventDone || st.ended || st.turns < 4) return;
  if (Math.random() > 0.30) return;
  st.eventDone = true;
  push(id,"sys","― イベント発生 ―");
  push(id,"them",c.event.q);
  st.pending = true;
  if (id===cur) renderLog();
  save();
}
function renderChoices(id){
  var box = document.createElement("div");
  box.className = "choices";
  CHARS[id].event.choices.forEach(function(ch){
    var btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = ch.t;
    btn.addEventListener("click", function(){
      var st = state[id];
      if (st.busy || st.ended) return;
      st.pending = false;
      st.turns++; st.idleCount = 0;
      push(id,"me",ch.t);
      reply(id, ch.r, ch.g, ch.b, 3);
    });
    box.appendChild(btn);
  });
  $("log").appendChild(box);
}

function send(text){
  text = (text||"").trim();
  if (!text || state[cur].busy || state[cur].ended) return false;
  var id = cur, c = CHARS[id], st = state[id];
  push(id,"me",text);
  st.turns++; st.idleCount = 0;
  var intent = null;
  for (var i=0;i<INTENTS.length;i++){
    var m = text.match(INTENTS[i].re);
    if (m){ intent = INTENTS[i]; break; }
  }
  if (!intent) intent = {k:"fallback", g:2, b:1};
  var g = intent.g, b = intent.b;
  if (id==="souta" && intent.k==="apology") b = -4; /* ソウタは謝っても収まりにくい */
  if (id==="haruto" && intent.k==="jealous") b = 16;
  var line = pick(c.replies[intent.k] || c.replies.fallback);
  reply(id, line, g, b, intent.k==="love"||intent.k==="hug" ? 4 : 1, function(){
    maybeEvent(id);
  });
  return true;
}

function doAction(i){
  var id = cur, c = CHARS[id], st = state[id];
  if (st.busy || st.ended) return;
  st.idleCount = 0;
  var a = c.actions[i];
  st.used[i] = true;
  push(id,"me","（"+a.label+"）");
  st.turns++;
  var mul = (st.lastAction === i) ? 0.5 : 1; /* 連打は効きが鈍る */
  st.lastAction = i;
  reply(id, pick(a.lines), Math.round(a.g*mul), Math.round(a.b*mul), a.s, function(){
    checkPromise(id); maybeEvent(id);
  });
}

function showEnding(id){
  var c = CHARS[id], st = state[id];
  var clear = st.ended === "clear";
  document.body.classList.remove("danger","danger-hard");
  var card = $("endcard");
  card.className = "endcard " + (clear ? "clear" : "over");
  card.innerHTML =
    '<figure class="endimg"><img src="'+c.img+'" alt="'+esc(c.alt)+'" style="object-position:'+c.pos+'" /></figure>'
    + '<div class="kind">'+(clear ? "★ CLEAR ★" : "✕ GAME OVER ✕")+'</div>'
    + '<h2>'+esc(clear ? c.clearTitle : c.overTitle)+'</h2>'
    + '<div class="scene">'+esc(fill(clear ? c.clearScene : c.overScene, id))+'</div>'
    + '<div class="stats">'+c.goodLabel+' '+st.good+' / '+c.badLabel+' '+st.bad+' / '+c.subLabel+' '+st.sub+' ・ '+st.turns+'回のやり取り</div>'
    + '<div class="btns"><button class="primary" id="end-retry">リトライする</button>'
    + '<button id="end-close">タブに戻る</button></div>';
  $("ending").className = "show";
  $("end-retry").addEventListener("click", function(){ $("ending").className=""; retry(id); });
  $("end-close").addEventListener("click", function(){ $("ending").className=""; renderAll(); });
  renderAll();
  $("end-retry").focus();
  toast(clear ? "<b>"+c.short+"</b> 編クリア！" : "<b>"+c.short+"</b> との関係が破綻した…");
}

function retry(id){
  lastDelta = null;
  var c = CHARS[id];
  state[id] = { good:c.start.good, bad:c.start.bad, sub:c.start.sub,
    log:[], ended:null, turns:0, lastAction:-1, eventDone:false, greeted:true,
    used:{}, gim:{taps:0, stamps:{}, cards:0, promiseBonus:false, wag:0, wagUntil:0} };
  push(id,"sys","― 最初から ― あなたは"+c.player+"。");
  push(id,"them",c.intro);
  if (id===cur) renderAll(); else renderTabs();
  save();
  resetIdle();
}

function switchTo(id){
  if (id === cur) return;
  drafts[cur] = $("input").value;
  cur = id;
  $("input").value = drafts[id] || "";
  document.body.setAttribute("data-char", id);
  applyBg(id);
  lastDelta = null;
  renderAll();
  save();
  resetIdle();
}

var drafts = {};
var toastTimer = null;
function toast(html){
  var t = $("toast");
  t.innerHTML = html;
  t.className = "show";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function(){ t.className=""; }, 3400);
}

function resetIdle(){
  clearTimeout(idleTimer);
  idleTimer = setTimeout(function(){
    var id = cur, st = state[id];
    if (st.ended || st.busy || document.hidden || !st.turns || st.idleCount >= 2 || $("ending").className){ resetIdle(); return; }
    st.idleCount = (st.idleCount||0) + 1; /* 放置だけで破綻しないよう2回まで */
    push(id,"them",pick(CHARS[id].idle));
    applyDelta(id,-2,4,0);
    toast("<b>"+CHARS[id].short+"</b> が返事を待っている…");
    if (!checkEnd(id)) resetIdle();
  }, 50000);
}

function petHaruto(){
  var st = state.haruto;
  if (st.ended || st.busy) return;
  resetIdle(); st.idleCount = 0;
  st.gim.taps++; save();
  renderGimmick();
  if (st.gim.taps % 8 === 0){
    push("haruto","them", pick(["なに、構ってほしいの？ 羊飼いさん。","くすぐったいって。……ま、続けていいけど。"]));
    applyDelta("haruto",3,-2,4);
    checkEnd("haruto");
  }
}
setInterval(function(){ if (cur==="souta") renderGimmick(); }, 30000);
$("form").addEventListener("submit", function(e){
  e.preventDefault();
  if (send($("input").value)) $("input").value = "";
});
/* 日本語変換の確定Enterで送信しない（Safari対策） */
$("input").addEventListener("keydown", function(e){
  if (e.key === "Enter" && (e.isComposing || e.keyCode === 229)) e.preventDefault();
});
/* 入力中は放置扱いにしない */
$("input").addEventListener("input", resetIdle);
document.addEventListener("visibilitychange", function(){
  if (document.hidden){ save(); return; }
  resetIdle();
  if (!state[cur].ended && state[cur].turns>0){
    toast("<b>"+CHARS[cur].short+"</b>「"+({souta:"……どこに行っていた。",haruto:"おかえり。逃げたかと思った？",yuma:"……どこ行ってたの？",minato:"……遅ぇよ。"})[cur]+"」");
  }
});

/* 初期化 */
var resetTimer = null;
$("reset").addEventListener("click", function(){
  var btn = this;
  clearTimeout(resetTimer);
  if (!btn.dataset.armed){
    btn.dataset.armed = "1"; btn.textContent = "もう一度で消去";
    resetTimer = setTimeout(function(){ delete btn.dataset.armed; btn.textContent = "最初から"; }, 3000);
    return;
  }
  delete btn.dataset.armed; btn.textContent = "最初から";
  retry(cur);
});
document.addEventListener("keydown", function(e){
  if (e.key === "Escape" && $("ending").className){ $("ending").className = ""; renderAll(); }
});
window.addEventListener("pagehide", save);
if (!load()) ORDER.forEach(function(id){
  push(id,"sys","あなたは"+CHARS[id].player+"。"+CHARS[id].goodLabel+"を100にすればクリア、"+CHARS[id].badLabel+"が100になると破綻する。");
  push(id,"them",CHARS[id].intro);
});
document.body.setAttribute("data-char", cur);
applyBg(cur);
renderAll();
resetIdle();
/* 返信待ちの途中で閉じた場合は、返事を届ける */
ORDER.forEach(function(id){
  var last = state[id].log[state[id].log.length-1];
  if (last && last.t === "me" && !state[id].ended) reply(id, pick(CHARS[id].replies.fallback), 0, 0, 0);
});
if ("serviceWorker" in navigator && location.protocol !== "file:"){
  navigator.serviceWorker.register("sw.js", {updateViaCache:"none"}).catch(function(e){ console.warn(e); });
}
/* Service Worker の更新をすぐ反映する（古いキャッシュで画像が壊れたままにならないように） */
if ("serviceWorker" in navigator && location.protocol !== "file:"){
  var hadController = !!navigator.serviceWorker.controller;
  var swReloaded = false;
  navigator.serviceWorker.addEventListener("controllerchange", function(){
    if (!hadController || swReloaded || sessionStorage.getItem("sw-reloaded")) return;
    swReloaded = true;
    sessionStorage.setItem("sw-reloaded", "1");
    location.reload();
  });
  navigator.serviceWorker.getRegistration()
    .then(function(reg){ if (reg) return reg.update(); })
    .catch(function(){});
}

/* iOS Safari ではキーボードを出しても dvh が縮まないため、
   visualViewport の高さをレイアウトに反映する（キーボード表示中のみ）。 */
;(function () {
  const vv = window.visualViewport;
  if (!vv) return;
  const root = document.documentElement;
  const sync = () => {
    const kb = window.innerHeight - vv.height;
    if (kb > 100 && vv.scale < 1.01) {
      root.style.setProperty("--app-h", vv.height + "px");
      if (vv.offsetTop) window.scrollTo(0, 0);
      const log = document.getElementById("log");
      if (log) log.scrollTop = log.scrollHeight;
    } else {
      root.style.removeProperty("--app-h");
    }
  };
  vv.addEventListener("resize", sync);
  vv.addEventListener("scroll", sync);
  sync();
})();
