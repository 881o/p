"use strict";
var $=function(id){return document.getElementById(id)};
var log=$("log"),input=$("input"),chipsBox=$("chips");
var state;
function freshState(){return{name:"",tension:65,hikaru:70,poem:20,friend:15,msgs:0,poemMode:false,cleared:false,eventIdx:0,lastReply:"",idleTimer:null,titleTimer:null,busy:false,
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
function callName(){return state.name?state.name:"ハヤト"}
function fill(t){return t.split("{name}").join(callName())}

var RANKS=[[0,"転校生"],[25,"クラスメイト"],[45,"放課後の友達"],[65,"コンビニ寄り道仲間"],[85,"親友候補"],[100,"マサ公認の親友"]];
function rankOf(f){var r=RANKS[0][1];for(var i=0;i<RANKS.length;i++){if(f>=RANKS[i][0])r=RANKS[i][1]}return r}
var HEAD_STATUS={normal:"放課後、教室でだらだら中",happy:"テンションMAXでごきげん",scary:"笑顔のまま、急に静か",poem:"闇のポエムが疼いている"};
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
var CATS=[
{k:["ひかるを奪","ひかるは俺の","ひかるは私の","ひかる取","ひかるをください","ひかるちょうだい"],scary:true,face:"scary",mood:"……笑顔のまま静か",fx:{hikaru:25,tension:-15},
 r:["……え？　{name}、今なんて言ったの？","ひかるは俺の親友だよ？　ずっと、ずっと俺のそばにいるんだよ。……ね、そうだよね？","……あはは、冗談だよね？　冗談じゃなかったら、俺、どうしちゃうか分かんないよ？","ひかるの隣は俺の場所なの。……{name}は、その隣の隣でいいでしょ？　ね？"]},
{k:["ひかり"],face:"happy",mood:"一目惚れ中",fx:{hikaru:10,tension:10,friend:2},
 r:["えっ、ひかり！？　どこどこ！？　……あ、落ち着いて俺。心臓がうるさいよぉ……！","ひかりの話は反則だよ……。あの笑顔、ブラックホールより吸引力あるじゃん！","ねえ{name}、ひかりに会ったらどう声かけたらいいと思う？　練習付き合ってよぉ！"]},
{k:["ひかる","ぴかるん","多々"],face:"happy",mood:"ひかる大好き",fx:{hikaru:6,tension:6,friend:3},
 r:["ひかるっていいよね！　光るだけなのに、なんであんなに眩しいんだろうね？","今日もひかるとコンビニのシフトが被ってるんだよ！　最高の放課後じゃない！？","ひかる、普段はツッコミなのにケルベロスの話になると急にボケるんだよ。可愛くない！？","俺とひかるは親友だよ！　ずっと一緒なの。当たり前でしょ！？","ひかるが作った学校のホームページ見た？　下手すぎて逆に味があるよね！","ねえねえ、ひかるがつけ麺好きなの知ってる？　今度3人で食べに行こうよ！"]},
{k:["ブラックホール","能力","超重力","吸い込","吸収"],face:"normal",mood:"能力自慢",fx:{poem:12,tension:8,friend:2},
 r:["超重力天体（ブラックホール）！　何でも吸い込んじゃう俺の能力だよ。……代償がアレなんだけどね？","ブラックホール開くとき、ちょっとだけ宇宙と繋がってる気がするんだよね。すごくない！？","宿題もゴミも吸えるんだけど、吸った分だけ夜が怖いの。ポエムが来ちゃうんだよ……。","使いすぎはダメだよって、ひかるにも言われてるんだ。でも便利なんだよねぇ……？"]},
{k:["ポエム","詩","厨二","中二","sns","SNS","投稿","ツイート"],face:"poem",mood:"黒歴史警戒中",fx:{poem:8,tension:-4,friend:2},
 r:["えっ、その話はやめてよぉ……。昨日のポエム、見ちゃったの？　忘れて？　ね？","能力の代償で、夜になると勝手にポエムを投稿しちゃうんだよ。俺の意思じゃないの。……たぶんね？","『闇に堕ちた俺の翼』とか書いてた日は、朝起きてスマホ投げちゃったよ……。","ポエムの話するなら、{name}もひとつ聞かせてよ？　公平でしょ！？"]},
{k:["バスケ","バスケット","シュート","ダンク","部活"],face:"happy",mood:"バスケ部",fx:{tension:10,friend:3},
 r:["俺、バスケ部だよ！　178cmあるし、シュート任せてよ！","放課後、体育館で1on1しようよ{name}！　負けたらジュースね？","バスケやってると頭が空っぽになって最高なんだよね！　ポエムも浮かばないし！","下のボタンでシュート勝負できるよ！　俺の記録、超えてみてよ！"]},
{k:["将棋","棋","詰将棋","王手"],face:"normal",mood:"将棋強い",fx:{tension:6,friend:4},
 r:["実は俺、バスケより将棋の方が強いんだよ！　ひかるにも負けたことないの！","将棋は先を読むゲームだよね。ブラックホールと違って代償もないし、最高じゃない？","一局指さない？　下の将棋クイズで腕試ししてみてよ！","王手って言いたいだけの人生だった……。あ、今のポエムっぽくない？　忘れて忘れて！"]},
{k:["コンビニ","バイト","シフト","レジ","新商品"],face:"normal",mood:"バイト中",fx:{tension:5,friend:3},
 r:["ひかると同じコンビニでバイトしてるんだよ！　シフトが被る日はテンション上がっちゃう！","コンビニの新商品チェックは俺の仕事みたいなものだよね。おすすめ教えようか？","レジでお客さんに『ブラックホールで袋詰めして』って言われたことあるんだよ。無理だよぉ……。","バイト終わりの肉まん、格別だよ{name}！　今度奢ってあげるね？"]},
{k:["みらい","未来視","ギャル"],face:"normal",mood:"クラスメイト話",fx:{friend:2,tension:4},
 r:["みらいは未来視のギャルだよ！　5年先まで見えるらしいけど、テストの答えは見てくれないんだよねぇ。","みらいとへー子の会話、しれっとすげぇこと言ってるから聞いてて飽きないんだよ！"]},
{k:["へー子","平翔子","平行世界","ワープ"],face:"normal",mood:"クラスメイト話",fx:{friend:2,tension:4},
 r:["へー子は平行世界に行けるんだよ！　別の世界線の常識をしれっと混ぜてくるから油断できないよね？","へー子に『あっちの世界ではマサが真面目だった』って言われたんだよ。えっ、信じられなくない！？"]},
{k:["りこてゃ","りこ","地雷","爆発"],face:"normal",mood:"クラスメイト話",fx:{friend:2,tension:4},
 r:["りこてゃは触れたものを爆発させちゃうのに、本人は超健康で規則正しいんだよ。ギャップすごくない！？","りこてゃの前で『地雷』って言うと、みんな一瞬固まるんだよね……。"]},
{k:["ぶっすー","菫","毒島","毒"],face:"normal",mood:"クラスメイト話",fx:{friend:2,tension:4},
 r:["ぶっすーは猛毒の能力者で、毒舌も猛毒級なんだよ。でもりこてゃとは大親友なの！","ぶっすーにポエム見られた日は終わりだと思ったよ……。案の定、3日いじられたんだから！"]},
{k:["学校","パラ高","パラの丸","教室","授業","先生","校長"],face:"normal",mood:"学校大好き",fx:{friend:2,tension:4},
 r:["私立パラの丸高校、能力者だらけなのに毎日だらだらしてるんだよ。最高の学校じゃない！？","授業中に能力使ってバレたら説教だよ？　ブラックホールでプリント消すのは禁止されてるの……。","校長先生は分霊を操るらしいよ。影が濃い大人って感じだよね？"]},
{k:["勉強","宿題","テスト","試験","成績"],face:"normal",mood:"勉強は苦手",fx:{tension:-3,friend:2},
 r:["宿題、ブラックホールで消したくなる気持ちは分かるよ。でも夜のポエムが増えちゃうんだよね……。","テスト前はひかるにノート見せてもらってるんだ。ひかる、字まで光って見えるんだよ！","勉強は将棋みたいに先を読めば……無理だよぉ、範囲広すぎるじゃん！"]},
{k:["好き","大好き","愛して","かっこいい","イケメン","惚れ"],face:"happy",mood:"照れ照れ",fx:{tension:12,friend:6,poem:4},
 r:["えっ、急に何なの！？　照れちゃうじゃん{name}……。でも、ありがとうね？","俺も{name}のこと好きだよ！　友達としてね。……いや、それ以上かも？","かっこいいって言われるとポエムが浮かんできちゃうよ。責任取ってよぉ？"]},
{k:["嫌い","うざい","うるさい","黙れ","消えろ","バカ","あほ","アホ"],face:"scary",mood:"ちょっと傷ついた",fx:{tension:-12,friend:-4,hikaru:4},
 r:["えっ……急にどうしたの？　俺、何かしちゃった？","ひかるにもたまに言われるけど、{name}に言われると地味に効くよぉ……。","分かった、少し静かにするね。……でも、離れたりはしないからね？"]},
{k:["寂しい","さみしい","孤独","ひとり","一人"],face:"normal",mood:"寄り添い中",fx:{friend:5,tension:4},
 r:["寂しいときは俺を呼んでよ！　ブラックホールで寂しさごと吸い込んであげる。……代償は気にしないでね？","ひとりじゃないよ{name}！　俺がここにいるじゃん。ひかるも呼ぼうか？","寂しさってポエムの材料になっちゃうんだよね。だから今のうちにいっぱい話そうよ！"]},
{k:["疲れ","つかれ","しんどい","眠い","ねむい","寝たい"],face:"normal",mood:"心配中",fx:{friend:4,tension:-2},
 r:["お疲れさま{name}！　コンビニの新作スイーツでも食べて休もうよ？","眠いなら寝ていいよ？　俺が見てるから。……ポエム投稿しないように見ててほしいのは俺の方なんだけどね？","無理しないでよ？　バスケ部流の休み方、教えてあげようか？"]},
{k:["お腹","腹減","ごはん","ご飯","食べ","ラーメン","つけ麺","肉まん","おやつ","スイーツ"],face:"happy",mood:"腹ペコ",fx:{tension:8,friend:3},
 r:["お腹すいたね！　コンビニ寄って肉まん買おうよ{name}！","ひかるはつけ麺が好きなんだよ。今度3人でつけ麺行こうね！","食べ物の話するとブラックホールが勝手に開きそうになるんだよね。吸引力、食欲！"]},
{k:["おはよう"],face:"happy",mood:"朝から元気",fx:{tension:8,friend:2},
 r:["おはよう{name}！　今日も一日、だらだら楽しくいこうね！","おはよう！　昨日の夜のポエムは……見てないよね？　ね？　見てないことにしようね？"]},
{k:["こんにちは","やあ","よっ","おっす","hello","hi"],face:"happy",mood:"ごきげん陽キャ",fx:{tension:6,friend:2},
 r:["やっほー{name}！　今日は何して遊ぶ？","やあやあ！　ちょうど暇してたんだよ。話そうよ！"]},
{k:["こんばんは","夜","寝る","おやすみ"],face:"poem",mood:"夜は危険",fx:{poem:10,friend:2},
 r:["夜かぁ……。{name}、俺がポエムを投稿し始めたら止めてね？","おやすみ{name}！　夢の中でもブラックホールは開かないから安心してね？","夜は闇が深いよね……。あ、ダメだ、ポエムの気配がするよぉ。"]},
{k:["誕生日","3月14","ホワイトデー"],face:"happy",mood:"誕生日トーク",fx:{tension:8,friend:3},
 r:["俺の誕生日は3月14日、ホワイトデーだよ！　お返しと一緒に祝われる運命なんだよねぇ。","誕生日プレゼントは、ひかるとの時間でいいよ。……{name}との時間も追加でね？"]},
{k:["名前","誰","だれ","何者","自己紹介"],face:"normal",mood:"自己紹介",fx:{friend:2},
 r:["俺は黒井正義！　マサって呼んでよ！　バスケ部で、能力はブラックホールだよ。よろしくね{name}！","俺はマサだよ！　明るくて自由奔放な陽キャ……らしいよ。たまに怖いって言われるけど、なんでだろうね？"]},
{k:["ありがとう","助かった","感謝"],face:"happy",mood:"嬉しい",fx:{tension:8,friend:5},
 r:["どういたしまして！　{name}の役に立てたなら嬉しいよ！","お礼なんていいよぉ。友達でしょ、俺たち！"]},
{k:["ごめん","すまん","謝"],face:"normal",mood:"許した",fx:{friend:3,tension:3},
 r:["いいよいいよ、気にしないで{name}！　俺、根に持たないタイプだよ。……ひかる関係以外はね？","謝れる{name}って偉いよね！　肉まん奢ってあげる！"]},
{k:["すごい","やばい","最高","天才","さすが"],face:"happy",mood:"ドヤ顔",fx:{tension:10,friend:4,poem:3},
 r:["えへへ、そうでしょ？　もっと褒めてくれていいんだよ{name}！","天才って言われると、将棋の読みが冴える気がするんだよね！"]},
{k:["遊ぼ","遊び","ゲーム","カラオケ","映画"],face:"happy",mood:"遊びたい",fx:{tension:10,friend:4},
 r:["遊ぼうよ{name}！　バスケか将棋か、コンビニ巡りか、選んでよ！","ゲームなら負けないよ！　……ポエム投稿の罰ゲームだけは勘弁してね？"]},
{k:["雨","天気","寒い","暑い","雪"],face:"normal",mood:"天気トーク",fx:{friend:2,tension:3},
 r:["天気の話？　雨ならブラックホールで雲ごと吸いたいけど、代償がねぇ……。","寒い日は肉まん、暑い日はアイスだよね！　コンビニバイトの知恵だよ！"]},
{k:["かわいい","可愛い"],face:"happy",mood:"照れ照れ",fx:{tension:8,friend:4},
 r:["えっ、可愛い？　178cmのバスケ部に言う言葉じゃないでしょ……でも嬉しい！","ひかるの方が可愛いよ。……いや、{name}も負けてないけどね？"]}
,
{k:["からあげ","唐揚げ"],face:"happy",mood:"好物トーク",fx:{tension:9,friend:4},
r:["からあげ！　俺の好物だよ！　コンビニのからあげ、揚げたては反則級に美味しいんだから{name}！","からあげと肉まん、どっち取るか毎回悩むんだよね。ブラックホールで両方吸えば解決……しないかぁ。"]},
{k:["ケルベロス"],face:"happy",mood:"ひかるの趣味",fx:{hikaru:6,friend:3,tension:5},
r:["ケルベロスはひかるの推しだよ！　普段ツッコミのひかるが、ケルベロスの話になると急にボケるんだよ。可愛くない！？","三つ首の犬かぁ……。ブラックホールで三つとも撫でられるかな？"]},
{k:["おじいちゃん","祖父","おばあちゃん","祖母","じいちゃん","ばあちゃん"],face:"normal",mood:"家族トーク",fx:{friend:4,tension:3},
r:["うちのおじいちゃん、現実改変の能力者でね。俺のラブレターを勝手に直してきたことがあるんだよ。……笑い話だよ、たぶんね？","おじいちゃんとおばあちゃんには世話になってるんだ。ポエムの投稿も、たぶんバレてるよ。何も言わないのが優しさだよね？"]},
{k:["図書","本を","本が","読書"],face:"normal",mood:"図書委員",fx:{friend:3,tension:3},
r:["ひかると俺、図書委員なんだよ！　静かな図書室でだらだらするのも悪くないよね{name}？","本の世界ならブラックホールも怖くないよね。……ポエム集だけは棚に戻したけど。"]},
{k:["アイドル","歌","ライブ","ダンス"],face:"happy",mood:"アイドル気分",fx:{tension:11,friend:4,poem:5},
r:["アイドル？　俺がステージに立ったら、ブラックホールで観客の視線を全部吸い込む自信あるよ！","歌うのは好きだよ{name}！　カラオケ行ったら、ひかるとデュエットするのが夢なんだ！"]},
{k:["診断","タイプ"],face:"normal",mood:"パラ高診断",fx:{friend:3,tension:4},
r:["パラ高診断、やったことある{name}？　公式サイトでできるんだよ。俺のタイプは……陽キャで激重、らしいよ？","診断結果より、実際に話した方が分かるでしょ？　ほら、もっと話そうよ！"]}
];
var FALLBACK=[
"へぇー！　{name}はそう思うんだね。もっと聞かせてよ！",
"なるほどねぇ。俺はバスケと将棋とひかるのことならいっぱい話せるけど、それも面白そうだね！",
"うんうん！　……で、その話、ひかるにも聞かせていい？",
"おっ、いい話題だね{name}！　放課後の教室でだらだら話すのにぴったりじゃない？",
"そう来たかぁ。ブラックホール並みに話が吸い込まれていく感じがするよ！",
"ふむふむ。{name}と話してるとテンション上がるね！",
"それ、ポエムの材料になりそうだね。……いや、忘れて忘れて！",
"分かる分かる！　……たぶんね？　もうちょっと詳しく教えてよ{name}！"
];
var POEMS=[
"闇に堕ちた俺の翼は、\nもう誰にも止められない。\n光よ、せめて最後に\n俺の名を呼んでくれ。",
"ブラックホールに吸い込まれたのは、\n宿題じゃない。\n俺の、帰る場所だ。",
"夜空の星は遠すぎて、\n俺の重力じゃ届かない。\nなのに、君の笑顔だけは\nいつも引き寄せてしまう。",
"封印されし右腕が疼く。\nこれは、運命への反逆か。\n……コンビニの肉まんが、\n俺を呼んでいるだけか。",
"正義の名を背負いながら、\n闇を操るこの矛盾。\n誰か、俺を止めてくれ。\n……いや、止めるな。",
"消えたプリントの行方を、\n誰も知らない。\n知っているのは、\nこの闇だけだ。"
];

var EVENTS=[
{title:"放課後イベント",body:"チャイムが鳴った。マサが鞄を肩にかけて聞いてくる。「ねえねえ、放課後どうする？」",
 opts:[
  {label:"バスケに付き合う",reply:"やったー！　体育館行こうよ{name}！　汗かいたらコンビニでアイスね？",fx:{tension:12,friend:6},face:"happy",mood:"バスケモード"},
  {label:"コンビニに寄る",reply:"いいねぇ！　新商品チェックと肉まんだよ。ひかるのシフトも覗いていこうね？",fx:{friend:6,hikaru:5,tension:6},face:"happy",mood:"寄り道中"},
  {label:"今日は帰る",reply:"そっかぁ……。じゃあ途中まで一緒に帰ろうよ？　寂しいとかじゃないからね？",fx:{friend:3,tension:-4},face:"normal",mood:"少し寂しい"}]},
{title:"コンビニイベント",body:"バイト中のマサ。レジ前で新商品の山を前に悩んでいる。「ねえ、どれ推すべきだと思う？」",
 opts:[
  {label:"新作スイーツを推す",reply:"スイーツかぁ、{name}分かってるね！　試食分、こっそり取っとくよ？",fx:{friend:6,tension:6},face:"happy",mood:"バイト中"},
  {label:"肉まん一択でしょ",reply:"さすが{name}！　肉まんは裏切らないよね。俺とひかるの絆みたいにさ！",fx:{friend:7,hikaru:4},face:"happy",mood:"肉まん推し"},
  {label:"全部ブラックホールで売る",reply:"……それ、売れるんじゃなくて消えちゃうだけだよ？　でも発想は好きだよ！",fx:{poem:14,friend:4,tension:8},face:"poem",mood:"闇の商売"}]},
{title:"ひかるからの連絡",body:"マサのスマホが震えた。画面を見た瞬間、目が輝く。「ひかるからだよ！！　今から来るって！」",
 opts:[
  {label:"よかったね、迎えに行こう",reply:"{name}、いい子だね……！　3人でつけ麺行こうよ！",fx:{hikaru:10,friend:8,tension:12},face:"happy",mood:"ひかる来る！"},
  {label:"もう少し二人で話そう",reply:"……{name}、それは……。ひかるを待たせるなんて俺にはできないよ。でも、気持ちは嬉しいよ？",fx:{hikaru:8,friend:3,tension:-2},face:"scary",mood:"葛藤中"},
  {label:"私もひかると話したい",reply:"おっ、いいよ！　でもひかるの隣の席は俺だからね？　そこだけは譲れないの。",fx:{hikaru:6,friend:5},face:"normal",mood:"牽制中"}]},
{title:"宿題イベント",body:"マサがプリントの山を見つめている。「……ブラックホールで消しちゃダメかなぁ」",
 opts:[
  {label:"ダメ。ポエムが増えるよ",reply:"……そうだった。{name}が止めてくれて助かったよ。夜の俺を救ってくれたね！",fx:{friend:7,poem:-10},face:"normal",mood:"正気に戻った"},
  {label:"消しちゃえ！",reply:"{name}が言うなら……！　吸い込んじゃえ、宿題！　……あ、今夜のポエム確定だよぉ。",fx:{poem:30,tension:10,friend:4},face:"poem",mood:"やっちまった"},
  {label:"一緒にやろう",reply:"マジで{name}！？　じゃあコンビニのイートインで勉強会だね。肉まん付きだよ！",fx:{friend:9,tension:5},face:"happy",mood:"勉強会"}]},
{title:"雨の日イベント",body:"帰り道、急な雨。マサが空を見上げて手をかざす。「ねえ、雲、吸っちゃおうか？」",
 opts:[
  {label:"傘に入れてあげる",reply:"わー、相合傘だね{name}！　……178cmが入ると狭いけど、悪くないよね？",fx:{friend:8,tension:6},face:"happy",mood:"相合傘"},
  {label:"吸っちゃえ！",reply:"いくよ、超重力天体！　……雨、止んだね。今夜のポエムは嵐の予感だよぉ。",fx:{poem:28,tension:10,friend:4},face:"poem",mood:"雲を吸った"},
  {label:"走って帰ろう",reply:"バスケ部を舐めないでよ{name}！　よーい、ドン！",fx:{tension:12,friend:5},face:"happy",mood:"全力疾走"}]},
{title:"将棋盤イベント",body:"教室の隅に将棋盤。マサの目が静かに燃えている。「ねえ、一局指さない？」",
 opts:[
  {label:"受けて立つ",reply:"いい度胸だね{name}！　じゃあ将棋クイズで腕試しだよ。下のボタンからどうぞ！",fx:{friend:6,tension:6},face:"normal",mood:"将棋モード"},
  {label:"観戦したい",reply:"観戦も楽しいよ！　俺の読みの深さに驚かないでね？",fx:{friend:4},face:"normal",mood:"将棋モード"},
  {label:"逃げる",reply:"逃げ足速いね{name}。まあ、俺と指すのは勇気がいるよね？",fx:{tension:4,friend:2},face:"happy",mood:"ドヤ顔"}]}
];

var SHOGI=[
{q:"将棋で、相手の王将を取る直前の状態を何と言う？",opts:["王手","詰み","千日手"],a:0,win:"正解！　王手だよ。{name}、マジで筋がいいね！",lose:"残念、正解は「王手」だよ。詰みは逃げ場がない状態だね。"},
{q:"歩兵が敵陣に入ると何に成れる？",opts:["と金","成香","龍王"],a:0,win:"正解、と金だよ！　地味だけど強いんだよね、と金って。",lose:"正解は「と金」だよ。歩が金将の動きになるんだ。"},
{q:"飛車が成ると何になる？",opts:["龍王","馬","成銀"],a:0,win:"正解、龍王！　斜めにも動けるようになる最強格だよ！",lose:"正解は「龍王」だよ。角が成ると龍馬、通称「馬」だね。"},
{q:"将棋盤は縦横何マス？",opts:["9×9","8×8","10×10"],a:0,win:"正解、9×9の81マスだよ！　{name}、やるねぇ！",lose:"正解は9×9だよ。8×8はチェスだね。"},
{q:"対局開始時、先手の駒で一番前に並ぶのは？",opts:["歩兵","香車","桂馬"],a:0,win:"正解、歩兵が9枚並ぶんだよ。俺のポエムより統率取れてるよね？",lose:"正解は歩兵だよ。一番前に9枚並んでるんだ。"}
];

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
        if(state.eventIdx>=EVENTS.length)unlock("eventAll");
        masaSay(o.reply,{fx:o.fx,face:o.face,mood:o.mood});
      });
    },1600);
  }
}

/* ---------- black hole ---------- */
var SUCK_ITEMS=["宿題プリント","消しゴム","教科書","肉まんの袋","チョーク","筆箱","上履き","通知表（未開封）","ポエムの下書き","傘"];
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
      [rnd(HOLE_AFTER.concat(["今夜のポエム、確定だね……。{name}、見なかったことにしてね？",
            "あ、宿題も混ざってた気がするよ。まあ、いっかぁ。",
            "ひかるに見られたら説教だよ。内緒だよ{name}？"])),{}]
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
      if(level===2)seq.push(["むずかしいで決めるなんて……{name}、本物だよ！",{fx:{friend:4}}]);
      if(shootStreak>=3)seq.push(["これで"+shootStreak+"連続！？　{name}、今日のMVPだよ！",{fx:{tension:6,friend:3}}]);
      masaSeq(seq);
    }else{
      shootMiss++;shootStreak=0;
      if(d<=near){btn.textContent="惜しい！";masaSay(rnd(SHOOT_NEAR),{face:"happy",mood:"惜しい",fx:{tension:8,friend:5}});}
      else{btn.textContent="外れた…";masaSay(rnd(SHOOT_MISS),{face:"normal",mood:"励まし中",fx:{friend:3,tension:3}});}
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
      if(shogiStreak===3||shogiStreak===5)seq.push([shogiStreak+"連続正解！？　{name}、将棋部に入れるよ！",{fx:{friend:4}}]);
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
      ["……いいね、してくれたんだね{name}。",{face:"poem",mood:"黒歴史を肯定された",fx:{friend:10,tension:6}}],
      ["その優しさ、ブラックホールより深いね。……あ、またポエム浮かんできちゃった。",{}]]);}
    else if(kind==="close")masaSay("……見なかったことにしてくれたんだね。{name}、信用できるよ。ありがとうね？",{face:"normal",mood:"助かった",fx:{friend:6}});
    else masaSeq([
      ["ひかるに送っちゃったの！？　{name}、なんでぇ……！",{face:"scary",mood:"絶望",fx:{hikaru:8,tension:-8,friend:4}}],
      ["……ひかるから返信来たよ。『またか』だって。慣れてるね、ひかる。",{face:"normal",mood:"諦め"}]]);
  });
});
function askPoem(){
  if(state.poem>=55){state.poem=100;renderMeters();startPoemMode();return}
  masaSeq([
    ["えっ、ポエム聞きたいの？　……しょうがないなぁ{name}、特別だよ？",{face:"poem",mood:"ポエム披露",fx:{poem:16,friend:4}}],
    [rnd(POEMS),{face:"poem",mood:"ポエム披露"}],
    ["……どうだった？　感想は優しめにしてね？",{face:"normal",mood:"感想待ち"}]
  ]);
}

/* ---------- certificate ---------- */
function showCert(){unlock("cert");
  $("certBody").textContent=fill("{name}を、黒井正義の親友として正式に認定します。ひかるの次に大事な存在として、ブラックホールの吸引圏内に永久に留まることを許可します。");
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
  masaSay("これからもよろしくね、親友！　……ひかるにも紹介しなきゃね！",{face:"happy",mood:"親友認定！"});
});

/* ---------- chips ---------- */
var CHIP_SETS=[
["ひかるの話して","ブラックホール見せて","バスケしよう","将棋強いって本当？"],
["コンビニの新商品は？","みらいってどんな子？","宿題が終わらない","寂しい"],
["ポエム聞かせて","今日の放課後どうする？","マサはかっこいいね","疲れた…"],
["へー子の能力って？","りこてゃの話","誕生日いつ？","遊ぼう"]
];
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
  var m=text.match(/(?:私|僕|俺|あたし|うち)は\s*([^\s、。！!？?]{1,10}?)(?:です|だよ|だ|って|と申|$)/)||
        text.match(/名前は\s*([^\s、。！!？?]{1,10}?)(?:です|だよ|だ|$)/)||
        text.match(/([^\s、。！!？?]{1,10})って呼んで/);
  if(m&&m[1]){
    var nm=m[1].replace(/(です|だよ|だ)$/,"");
    if(nm&&!/が|を|好き|嫌|疲|眠|暇|ない|たい|した|して|てる/.test(nm)&&!/^(学生|高校生|人間|誰|何|マサ|ひかる)$/.test(nm))return nm;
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
    masaSay(first?nm+"！　へぇー、いい名前じゃない！　覚えたよ、"+nm+"！　これからよろしくね！"
                 :"おっ、"+nm+"に改名なの？　覚え直したよ、"+nm+"！",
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
var ACH=[
["first","初会話","マサに初めて話しかけた"],
["name","名前を覚えた","マサに名前を教えた"],
["hole","超重力天体","ブラックホールを開いた"],
["hole3","吸い込み常習犯","ブラックホールを3回開いた"],
["shoot","フリースロー成功","シュート勝負で決めた"],
["shogi","将棋の読み","将棋クイズに正解した"],
["poemLike","闇を肯定した","ポエムにいいねした"],
["hikaruCall","ひかる召喚","ひかるを呼んだ"],
["classmates","クラス全員集合","クラスメイト全員と話した"],
["stamp","スタンプデビュー","スタンプを送った"],
["pat","なでなで職人","マサを10回なでた"],
["cert","親友認定","仲良し度MAXで認定証を受け取った"]
];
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
var CLASSMATES=[
{key:"hikaru",name:"ひかる",icon:"image/hikaru.webp"},
{key:"mirai",name:"みらい",icon:"image/mirai.webp",
line:"あー、5年後の{name}、マサとまだ仲良しだよ。しれっとすげぇでしょ。",
reply:"みらいの未来視は当たるんだよね。……5年後も{name}と仲良し、かぁ。悪くない未来だね！",fx:{friend:5,tension:6}},
{key:"heiko",name:"へー子",icon:"image/heiko.webp",
line:"並行世界では、マサがポエムを投稿しない世界線もあるらしいよ。",
reply:"その世界線の俺も幸せだといいなー。",fx:{friend:5,poem:4}},
{key:"riko",name:"りこてゃ",icon:"image/riko.webp",
line:"触ったら爆発しちゃうから握手はなしね。でも、仲良くしよ？",
reply:"りこてゃは規則正しくて健康なんだよ。地雷系女子なのに一番まともっていうギャップ、すごくない{name}！？",fx:{friend:4,tension:5}},
{key:"sumire",name:"ぶっすー",icon:"image/sumire.webp",
line:"マサのポエム、わたしの毒より効くわね。",
reply:"ぶっすー、それは言い過ぎでしょ……。{name}、俺のポエム、そんなに毒かな？　正直に言っていいよ？",fx:{friend:4,tension:-3,poem:5}}
];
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
var HIKARU_LINES=[
"……呼ばれた気がした。黒井、また{name}に絡んでるのか。",
"発光しかできないけど、来たよ。……黒井、近い。",
"つけ麺の話なら聞く。黒井のポエムの話は、もう聞き飽きた。",
"……{name}、黒井がうるさかったら言って。光って目くらましするから。"
];
function callHikaru(auto){
markTalked("hikaru");unlock("hikaruCall");
if(auto)addSys("ひかる愛が限界突破して、ひかる本人が来た");
addGuestBubble("ひかる","image/hikaru.webp",rnd(HIKARU_LINES));
masaSeq([
["ひかる！！　来てくれたんだね！　{name}、見てよ、今日も眩しいでしょ！",{face:"happy",mood:"ひかる来た！",fx:{hikaru:6,tension:12,friend:4}}],
["3人でコンビニ寄って、つけ麺食べて、放課後を満喫しようよ！",{face:"happy",mood:"3人で放課後"}]
]);
}
function callClassmate(c){
if(c.key==="hikaru"){callHikaru(false);return}
markTalked(c.key);
addGuestBubble(c.name,c.icon,rnd(c.lines||[c.line]));
later(function(){masaSay(rnd(c.replies||[c.reply]),{face:"happy",mood:c.name+"と一緒",fx:c.fx})},700);
}

/* ---------- stamps ---------- */
var STAMPS=[
{label:"マサ",icon:"image/icon.png",reply:"わー、俺のスタンプだね{name}！　いい顔してるでしょ、俺！",fx:{friend:3,tension:5}},
{label:"ひかる",icon:"image/hikaru.webp",reply:"ひかるのスタンプ……！　保存しちゃった。いや、{name}が送ってくれたやつだよ？　保存するでしょ、普通！",fx:{hikaru:7,friend:3,tension:7}},
{label:"みらい",icon:"image/mirai.webp",reply:"みらいのスタンプかぁ。未来ではこのスタンプが大流行するらしいよ。たぶんね？",fx:{friend:3}},
{label:"へー子",icon:"image/heiko.webp",reply:"へー子のスタンプ、並行世界でも使われてるらしいよ。知らないけどね？",fx:{friend:3}},
{label:"りこてゃ",icon:"image/riko.webp",reply:"りこてゃスタンプは爆発しないから安心だね{name}！",fx:{friend:3,tension:4}},
{label:"ぶっすー",icon:"image/sumire.webp",reply:"ぶっすーのスタンプ、毒舌が聞こえてきそうだよ……。",fx:{friend:3,poem:3}},
{label:"パラ高",icon:"image/school.webp",reply:"私立パラの丸高校！　俺たちの学校だよ！　{name}ももう立派なパラ高生だね！",fx:{friend:5,tension:6}}
];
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
var PAT_LINES=[
"わー、なでてくれるの{name}？　……悪くないね。",
"えへへ、くすぐったいよぉ。でも、もっとやっていいよ？",
"バスケ部の頭はなで心地がいいらしいよ。ひかるにも言われたんだ！",
"……なでられるとポエムが浮かんできちゃうよ。責任取ってよ{name}？",
"よし、元気出たよ！　放課後、どこ行く{name}？"
];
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
$("btnSaveLog").addEventListener("click",function(){
var head="マサと話す 会話ログ\n"+new Date().toLocaleString("ja-JP")+"\n称号："+rankOf(state.friend)+"／仲良し度 "+state.friend+"\n"+"-".repeat(28)+"\n";
var blob=new Blob([head+chatLog.join("\n")+"\n"],{type:"text/plain;charset=utf-8"});
var a=document.createElement("a");a.href=URL.createObjectURL(blob);
a.download="masa-chat-log.txt";document.body.appendChild(a);a.click();a.remove();
setTimeout(function(){URL.revokeObjectURL(a.href)},2000);
addSys("会話ログを保存した");
});
$("btnReset").addEventListener("click",function(){
  if(!confirm("仲良し度や実績を消して、最初からやり直す？"))return;
  var keepName=state.name,keepSound=state.sound,keepLevel=state.level;
  timers.forEach(clearTimeout);timers=[];
  Array.prototype.forEach.call(document.querySelectorAll(".suck-item,.confetti,.heart-pop"),function(el){el.remove()});
  ["holeOverlay","poemOverlay","certOverlay","vignette","achToast"].forEach(function(id){$(id).classList.remove("on")});
  document.body.classList.remove("shake");cancelHoleAnims();
  state=freshState();state.name=keepName;state.sound=keepSound;state.level=keepLevel;updateLevelBtn();shootMiss=0;shootStreak=0;shogiStreak=0;
  log.innerHTML="";chatLog=[];chipIdx=0;renderChips();renderMeters();renderAch();renderStats();renderClassmates();setFace("normal","ごきげん陽キャ");
  addSys("最初からやり直し");
  masaSay(keepName?keepName+"！　また会えたね！　仕切り直しといこうよ！":"やっほー、改めてよろしくね！　名前、教えてくれる？",
    {face:"happy",mood:"ごきげん陽キャ"});
  resetIdle();
});

/* ---------- idle & real-world interference ---------- */
var IDLE_LINES=[
"ねえねえ{name}、生きてる？　暇すぎてブラックホール開けちゃいそうだよ。",
"……静かだね。ポエムが浮かんできそうだよ。{name}、止めてよぉ。",
"ひかるに連絡しようかな……。いや、{name}と話したいんだよ、俺は。",
"バスケのボール、回して待ってるよ。指の上でね。見てよ{name}！"
];
function stopBlink(){clearInterval(state.titleTimer)}
function resetIdle(){
  clearTimeout(state.idleTimer);stopBlink();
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
var LV_SAY=[
"かんたんモードだね！　ゲームは優しめ、仲良し度も上がりやすくなったよ。のんびりいこうね{name}！",
"ふつうモードに戻したよ！　ちょうどいいバランスでいこう！",
"むずかしいモード！？　{name}、本気だね……。ゲームは手強く、仲良し度は上がりにくいけど、その分クリアしたらすごいよ？"
];
function updateLevelBtn(){var b=$("btnLevel");if(b)b.textContent="難易度："+LV_NAMES[state.level==null?1:state.level]}
$("btnLevel").addEventListener("click",function(){
  state.level=((state.level==null?1:state.level)+1)%3;save();updateLevelBtn();
  addSys("難易度："+LV_NAMES[state.level]);
  masaSay(LV_SAY[state.level],{face:state.level===2?"normal":"happy",mood:"難易度："+LV_NAMES[state.level]});
});
updateLevelBtn();

/* ---------- 既存カテゴリにセリフ追加 ---------- */
function addLines(key,lines){
  for(var i=0;i<CATS.length;i++){
    if(CATS[i].k.indexOf(key)!==-1){Array.prototype.push.apply(CATS[i].r,lines);return}
  }
}
addLines("ひかるを奪",[
"……{name}。ひかるの話をするときは、言葉を選んでね？　俺、笑顔でいられなくなっちゃうから。",
"ひかるは誰のものでもないよ。……でも、一番近い場所にいるのは俺。これは譲れないの。"
]);
addLines("ひかる",[
"ひかるのいいところ？　全部だよ！　……って言うと重いって言われるから、半分くらいにしとくね！",
"この前、ひかるがレジで光りすぎて、お客さんが眩しがってたんだよ。可愛くない！？",
"ひかるはツッコミが鋭いんだよね。俺がボケるたびに『黒井』って低い声で呼ぶの、最高なんだよ！",
"ひかると同じシフトの日は、朝から鏡を3回見ちゃうんだ。……今の聞かなかったことにして？",
"ひかるの隣にいると落ち着くんだよ。ブラックホールがおとなしくなる感じ！",
"ひかるが図書委員やってる姿、絵になるんだよ。俺？　俺もやってるけど、ほぼ寝てるよ！"
]);
addLines("ブラックホール",[
"ブラックホールの中ってどうなってるんだろうね。たまにのぞくと、昨日なくした消しゴムが見えるんだよ。",
"開く場所を間違えると、廊下が丸ごと消えちゃうんだよ。ちゃんと戻るから安心してね！",
"能力を使った日の夜は、指先が震えるんだ。ポエムを書く準備運動かもしれないけど！",
"『見せて』って言ってくれたら、いつでも開くよ！　ただし画面の端っこまで吸い込まれる覚悟でね？"
]);
addLines("ポエム",[
"ポエムは俺の意思じゃないんだってば！　能力の代償なの！　……たぶん、八割くらいは。",
"『孤独な月が俺を笑う』って投稿した朝、ひかるに『見た』ってひと言だけ送られたんだ。死ぬかと思ったよ……。",
"ポエムのタイトルはいつも夜中に決まるんだよね。昼の俺には書けないやつ！",
"フォロワーが増えてるのが一番怖いんだよ。みんな、ポエムが好きなのかな……？"
]);
addLines("バスケ",[
"バスケ部の先輩にダンクを教わったんだけど、まだ指がリングに届かないんだよね。178cmなのにぃ！",
"フリースローは得意なんだよ。メンタルがぶれなければ、だけどね。ひかるがベンチにいたら全部外すかも？",
"練習のあとのスポーツドリンクが世界で一番うまいんだよ。コンビニで箱買いしたいくらい！",
"体育館の床の音、好きなんだ。キュッてなる音が心のポエムを静めてくれるんだよ。"
]);
addLines("将棋",[
"将棋は『詰み筋』を見つけた瞬間が気持ちいいんだよ。ポエムが完成したときと同じ感覚！",
"対局中のひかるは無口なんだよね。俺が一人で喋ってるのに全然動じないんだよ。強敵だよ！",
"駒の『成る』って、俺のブラックホールみたいで好きなんだ。裏返ったら別人になるでしょ？",
"持ち駒って、取った駒を仲間にできるでしょ？　あのルール、ほんと優しいと思うんだよね。"
]);
addLines("コンビニ",[
"コンビニの夜勤は静かでポエム率が上がるから、俺はなるべく夕方シフトにしてるんだよ。",
"レジ打ちが速くなったんだよ。ひかるに『黒井、手が光ってる』って言われたの、ちょっと誇らしい！",
"新作おにぎりのチェックは毎週の楽しみなんだ。{name}のおすすめもあったら教えてよ！",
"バイト終わりに、ひかると半分こして食べる肉まんが一番おいしいんだよ。"
]);
addLines("学校",[
"パラ高は能力者が多いけど、みんなのんびりなんだよ。体育祭でも誰も本気出さないんだよね。",
"放課後の教室って、夕日が入ってくるでしょ？　あの時間だけは、ポエムが許される気がするんだよ。",
"屋上は立ち入り禁止なんだけど、ひかると一回だけこっそり行ったことがあるんだよ。……内緒ね？"
]);
addLines("勉強",[
"勉強するなら、人と話しながらがいいなぁ。{name}、通話勉強会しない？",
"テストの前日はなぜか部屋の掃除がはかどるんだよね。これ、ブラックホールの副作用かな？",
"暗記は将棋の定跡で慣れてるつもりなんだけど、古文だけはどうしても頭が吸い込まれちゃうんだよ。"
]);
addLines("好き",[
"{name}にそう言われると、ブラックホールより吸引力のある言葉だね……。照れるよぉ。",
"好きって言葉、軽く使うとポエムになっちゃうから、大事に使おうと思ってるんだよ！",
"あはは、そんなに褒めても肉まんしか出ないよ？　……奢るよ、もちろん！"
]);
addLines("嫌い",[
"……そっか。嫌われたくはないけど、{name}が思ったことを言ってくれたのは、ちょっと嬉しいかも。",
"ごめんね、俺、うるさかったかな。……でも話すのはやめないよ？　それが俺だから！"
]);
addLines("寂しい",[
"夜になると誰かと話したくなるよね。俺はいつでもここにいるよ、{name}。",
"寂しいときは、肉まんを半分こして食べるのがおすすめだよ。心まで温まるから！",
"話してくれてありがとう{name}。無理に元気出さなくていいよ。隣でだらだらしてるだけで十分だから。"
]);
addLines("疲れ",[
"今日も頑張ったんだね{name}。ほら、深呼吸して。俺は隣で見てるだけだから、気楽にね？",
"疲れたときは、甘いものと温かい飲み物だよ。コンビニの新作ココアが最強なんだ！",
"無理しすぎないでね？　倒れたら俺、ブラックホールで保健室まで引き寄せちゃうよ。……やらないけど！"
]);
addLines("お腹",[
"今日のおすすめはからあげ棒だよ！　揚げたてを手に入れたら、写真送ってあげるね。",
"食べ物の話してたら、肉まんの匂いがしてきた気がするよ……。重症だなぁ俺。",
"ラーメンもいいけど、コンビニの冷やし中華も捨てがたいんだよね！　{name}はどっち派？"
]);
addLines("おはよう",[
"おはよう！　早起きは三文の得って言うけど、俺はポエムのせいで夜更かしなんだよね……。",
"おはよう{name}！　朝のコンビニは焼きたてパンの匂いがして、最高なんだよ！"
]);
addLines("こんにちは",[
"やあ{name}！　ちょうど放課後の鐘が鳴ったところだよ。ナイスタイミング！",
"こんにちは！　今日は誰の話からする？　ひかる？　ひかる？　それとも、ひかる？"
]);
addLines("こんばんは",[
"こんばんは{name}！　夜のコンビニは静かでいいよ。でも、ポエムの気配が強い時間でもあるんだよね……。",
"夜に話してくれるの、嬉しいよ。ポエムを書き始めたら、止めてほしいなぁ？"
]);
addLines("誕生日",[
"3月14日って、ホワイトデーと被ってるでしょ？　お返しの日だから、俺はいつも誰かに何か返してる気分になるんだよ。",
"誕生日にはケーキより、からあげがいいなぁ。……あ、ひかるが祝ってくれるなら何でもいいよ！"
]);
addLines("名前",[
"黒井正義って、正義って名前なのに闇の能力でしょ？　たまにネタにされるけど、気に入ってるよ！",
"『マサ』でも『正義』でもいいよ。ひかるだけは『黒井』って呼ぶんだ。それも嬉しいんだよね。"
]);
addLines("ありがとう",[
"お礼を言われると、ポエムが書ける気がするんだ。……いや、書かないけど！",
"こちらこそだよ{name}！　話してくれるだけで、俺、結構救われてるんだよ？"
]);
addLines("ごめん",[
"気にしないで！　俺の方こそ、ひかるの話で暴走しちゃうことあるし、おあいこだよ。",
"謝ってくれてありがとう。……仲直りに肉まん半分こ、どう？"
]);
addLines("すごい",[
"もっと褒めて伸ばしてよ！　俺、褒められるとテンションがブラックホール級に上がるタイプだから！",
"{name}にそう言われると照れるなぁ。……でも、素直に嬉しいよ！"
]);
addLines("遊ぼ",[
"遊ぶなら、下のボタンでシュート勝負か将棋クイズだね！　難易度も変えられるよ！",
"今日は{name}と遊ぶって決めたから、バイトも休み……はムリだけど、終わったらすぐ合流するよ！"
]);
addLines("雨",[
"雨の日って、コンビニの傘が売れ切れるんだよね。俺はこっそりブラックホールで雨粒を吸ってるよ。……冗談だよ？",
"雪が降ったら、ひかるを雪だるまにして光らせたいんだよね。怒られそうだけど！"
]);
addLines("かわいい",[
"可愛いって言われるの、実は嬉しいんだよ。178cmだけど、中身は結構ふわふわしてるから！",
"{name}の方がずっと可愛いと思うよ！　……って言ったら、ひかるに『近い』って言われるかな？"
]);
addLines("ケルベロス",[
"ひかるのケルベロトークは止まらないんだよ。三つの頭にそれぞれ名前をつけてるんだって！",
"もしケルベロスが学校に来たら、俺は真っ先に仲良くなるよ。ひかるの友達の友達は俺の友達だし！"
]);

/* ---------- 新カテゴリ ---------- */
Array.prototype.push.apply(CATS,[
{k:["恋","恋愛","告白","彼女","彼氏","デート","恋バナ"],face:"happy",mood:"恋バナ",fx:{tension:8,friend:3,poem:5},
 r:["恋バナ！？　いいねぇ、そういうの大好きだよ{name}！　俺？　……ひかりに一目惚れしたことならあるけど。",
    "告白って勇気いるよね。俺はひかるに『親友になって』って言うだけで三日かかったんだよ。",
    "デートなら、俺はコンビニ巡りコースがおすすめ！　肉まんとからあげと新作スイーツのフルコースだよ！",
    "恋をするとポエムが捗るんだよね。……いや、今のは聞かなかったことにして！"]},
{k:["友達","友だち","ともだち","親友"],face:"happy",mood:"友情トーク",fx:{friend:5,tension:5},
 r:["友達って、一緒にだらだらしても気まずくならない人のことだと思うんだよね。{name}とは、もうそうでしょ？",
    "親友って言葉、俺はめちゃくちゃ重く使うんだよ。ひかるに言わせると『黒井の親友は重い』らしいけど！",
    "友達を作るコツ？　まず肉まんを半分こすること！　これ、俺の鉄板なんだよ。",
    "{name}と話すの、楽しいよ。友達って、こういうことだよね！"]},
{k:["将来","進路","夢"],face:"normal",mood:"将来トーク",fx:{friend:4,tension:2,poem:3},
 r:["将来かぁ……。バスケで推薦もらえたらいいけど、ブラックホールの力をどう活かすかが悩みどころだよね。",
    "夢はね、ひかると一緒にコンビニを開くこと！　……半分冗談だよ。半分はマジだけどね？",
    "進路って、将棋の次の一手みたいで難しいよね。{name}はもう決めてる？",
    "夢の中でもポエムを書いてる気がするんだよ。起きたら全部忘れてるから助かってるけど！"]},
{k:["週末","休み","休日","夏休み","連休"],face:"happy",mood:"休日の予定",fx:{tension:9,friend:3},
 r:["休みの日は、午前中バスケ、午後はコンビニ、夜はポエム……って、全部予定入っちゃってるよ！",
    "夏休みは海に行きたいな！　ブラックホールで海水を吸ったら怒られるから、今年は我慢するけどね。",
    "休日にひかるとつけ麺食べに行くのが最高なんだよ。{name}も来る？",
    "のんびりする日は、将棋アプリで詰将棋を解くのがお気に入りなんだ。"]},
{k:["音楽","曲","イヤホン","バンド"],face:"happy",mood:"音楽トーク",fx:{tension:9,friend:3,poem:3},
 r:["音楽は練習中のBGMだよ。アップテンポな曲だとシュートが決まる気がするんだよね！",
    "イヤホンつけてる間は、ポエムが浮かびにくいんだよ。音楽って偉大だよね。",
    "{name}のおすすめ曲、聞いてみたいなぁ！　お返しに、俺の自作ポエムを朗読するよ！　……やっぱ嘘！",
    "バンドも憧れるなぁ。ブラックホールで音を吸い込んだら、ミュート演奏ができるかもしれないよ！"]},
{k:["犬","猫","ねこ","いぬ","ペット","動物"],face:"happy",mood:"動物トーク",fx:{tension:8,friend:3},
 r:["動物は何でも好きだよ！　特に犬！　散歩してると、そのままバスケの練習に付き合ってくれるんだよ。",
    "猫もいいよね。ブラックホールの近くに寄ってきて、すぐ飽きて去っていくんだよ。猫らしいよね！",
    "ペット飼うなら、ひかると一緒に面倒見たいなぁ。名前はもちろん……ケルベロス！",
    "{name}は犬派？　猫派？　どっちでも俺は大歓迎だよ！"]},
{k:["夏","冬","春","秋","花火","お祭り","祭り","桜","紅葉","海","プール"],face:"happy",mood:"季節トーク",fx:{tension:8,friend:3,poem:3},
 r:["夏のコンビニ最強はアイスだよ！　氷菓の新作が出る季節は、気分がちょっと上がるんだよね。",
    "冬は肉まんとおでんの季節だね！　あと、ポエムが増えやすい季節でもあるよ……。",
    "春は桜の下でひかると写真を撮りたいな。逆光でひかるが光るから、きっと盛れるよ！",
    "花火大会なら、ブラックホールで花火をスローにして見られるんだよ。……やらないけどね！",
    "秋は食欲の秋だよね！　さつまいもスイーツがコンビニに並ぶ時期、毎年ワクワクしてるんだ。"]},
{k:["運動","筋トレ","走る","ランニング","体育","ストレッチ"],face:"happy",mood:"運動モード",fx:{tension:11,friend:3},
 r:["運動は毎日のルーティンだよ！　部活後でも、寝る前にストレッチは欠かさないんだ。",
    "筋トレは嫌いじゃないよ。腕立て伏せをしてる間は、ポエムが一切浮かばないからね！",
    "走るのも好き！　ランニング中にひかるの顔を思い出すと、もう一周いける気がするんだよ。",
    "体育はバスケの日が一番テンション上がるよね。{name}はどの種目が好き？"]},
{k:["悲しい","かなしい","つらい","辛い","泣","不安","落ち込","悩み","相談"],face:"normal",mood:"寄り添い中",fx:{friend:6,tension:2},
 r:["話してくれてありがとう{name}。ゆっくりでいいよ、俺はここにいるから。",
    "つらいときは、ひとりで抱え込まなくていいんだよ。俺でよければ聞くし、身近な人にも話してみてね。",
    "不安になる夜って、あるよね。そんなときは温かいものを飲んで、少しだけ深呼吸しようよ。",
    "泣いてもいいんだよ。俺、ティッシュとからあげを用意して待ってるから！"]},
{k:["元気","調子","最近どう","どうしてる"],face:"happy",mood:"絶好調",fx:{tension:7,friend:3},
 r:["俺？　超元気だよ！　今日もポエムを一個も投稿してないからね。……今のところはね？",
    "調子はいいよ！　シュートは決まるし、ひかるとはシフト被るし、言うことなしだよ！",
    "最近はね、コンビニの新作スイーツにハマってるんだ。{name}は元気にしてた？",
    "{name}が元気かどうか、実は一番気になってるんだよ。無理してない？"]},
{k:["秘密","内緒","ないしょ"],face:"poem",mood:"秘密の話",fx:{poem:6,friend:4},
 r:["秘密かぁ……。実は俺、昨日の夜のポエムを全部書き直したんだよ。……恥ずかしくて見せられないけどね。",
    "内緒の話、聞くよ{name}。誰にも言わない！　……ひかる以外には、ね？",
    "俺の最大の秘密は、ブラックホールを開くたびにちょっと怖いこと。……ここだけの話だよ？",
    "秘密を共有するって、友達の証だよね。{name}のも聞かせてよ？"]},
{k:["怖い","こわい","ホラー","お化け","幽霊","おばけ"],face:"normal",mood:"ビビり中",fx:{tension:-3,friend:3,poem:4},
 r:["ホラーは……ちょっと苦手なんだよね。ブラックホールの方がよっぽど怖いはずなのに！",
    "幽霊より怖いのは、ポエムを見られた翌朝だよ。経験者は語るってやつだね！",
    "怖い話は昼間に聞くのがルール！　夜に聞くと、ポエムのネタにされちゃうから！",
    "{name}が一緒にいてくれるなら、怖くないよ。……ちょっとだけ服の袖つかんでもいい？"]},
{k:["宇宙","星","銀河","天体","月が","満月","流れ星"],face:"poem",mood:"宇宙に想いを馳せる",fx:{poem:9,tension:4,friend:3},
 r:["宇宙かぁ……。俺の能力の仲間がいるんじゃないかって、たまに空を見上げちゃうんだよ。",
    "流れ星を見たら三回お願いするんだよね。『ひかる』『ひかる』『ひかる』……って、今言っちゃった！",
    "月がきれいな夜は、ポエムが降りてきやすいんだよ。もう、毎月ビクビクしてるよ！",
    "銀河には、俺のブラックホールよりずっと大きいのがあるんだって。……嫉妬しちゃうなぁ。"]},
{k:["勝負","対決","勝った","負けた","勝ち","負け"],face:"happy",mood:"勝負好き",fx:{tension:10,friend:3},
 r:["勝負なら受けて立つよ！　バスケでも将棋でも、何でもこいだよ{name}！",
    "負けたって、悔しいけど次に活かせばいいんだよ。俺も毎回将棋で反省会してるんだ。",
    "勝ったときの『よっしゃ！』は気持ちいいよね！　……ポエムにしたくなるけど！",
    "勝負の前には肉まんを食べるのがジンクスなんだ。{name}も試してみる？"]},
{k:["文化祭","体育祭","修学旅行","運動会","学園祭","合宿"],face:"happy",mood:"行事テンション",fx:{tension:11,friend:4},
 r:["行事って最高だよね！　準備の段階からワクワクして、前の日は眠れなくなるんだよ。",
    "文化祭で何かやるなら、ポエム朗読喫茶だけは絶対にやりたくないよ！　……やりたくないよ？",
    "体育祭はバスケ部が活躍できるチャンス！　{name}、応援してくれるよね？",
    "修学旅行はひかると同じ班がいいなぁ。班決めのくじ運に全力を注ぎたいよ！"]},
{k:["身長","血液型","何歳","年齢"],face:"normal",mood:"プロフィール",fx:{friend:2},
 r:["身長は178cmだよ！　バスケ部だと普通くらいなんだよね。もう少し欲しいなぁ。",
    "血液型はAB型！　二面性があるって言われるけど、俺は陽キャの顔と闇の顔、どっちも本物なんだよ。",
    "高校生だよ！　ピチピチの青春真っただ中ってやつだね。……ポエムっぽい？　忘れて！"]},
{k:["好きな食べ物","好きな色","好きな教科","好きなタイプ","好きなもの","趣味"],face:"happy",mood:"好きなもの紹介",fx:{tension:8,friend:3},
 r:["好きなもの？　バスケ、将棋、からあげ、肉まん……あとひかる！　全部言うとキリがないよ{name}！",
    "趣味は、将棋と体育館でのシュート練習だよ。あとは……ポエム、じゃなくてポエム鑑賞だね！",
    "好きな色は夜空みたいな深い色かな。でもオレンジも好きなんだ。夕焼けみたいで。",
    "好きなタイプ？　……一緒にいて、だらだらできる人かなぁ。{name}みたいな感じだよ！"]},
{k:["またね","バイバイ","じゃあね","ばいばい","落ちる","もう行く"],face:"happy",mood:"お見送り",fx:{friend:3,tension:3},
 r:["またね{name}！　今日も楽しかったよ。明日も放課後に待ってるからね！",
    "バイバイ！　気をつけて帰ってね。肉まん買ったら、半分とっておくよ！",
    "もう行っちゃうの？　……寂しいけど、また話そうね。俺、ここにいるから！",
    "じゃあね！　夜のポエムは見なかったことにしてね？　おやすみ！"]},
{k:["眠れない","寝れない","不眠"],face:"poem",mood:"夜更かし注意",fx:{poem:8,friend:4},
 r:["眠れないの？　俺もたまにそうなるよ。そういう夜はポエムが爆増するから、気をつけてね。",
    "羊を数えるより、将棋の手順を頭の中で並べるのがおすすめだよ。意外と眠くなるんだ！",
    "温かい飲み物を飲んで、スマホを置いてみてね。……って、俺が言うと説得力ないか！",
    "眠れない夜は話し相手がいると少し楽になるでしょ？　いつでも付き合うよ、{name}。"]},
{k:["スマホ","LINE","ライン","通知","アプリ","動画"],face:"normal",mood:"スマホトーク",fx:{friend:3,tension:3,poem:3},
 r:["スマホ、つい見ちゃうよね。俺は通知が来るたびに、ひかるからかも！って確認しちゃうんだよ。",
    "動画は将棋の解説と、バスケの神プレイ集をよく見てるよ。{name}のおすすめもあれば教えて！",
    "アプリの通知は全部オフにしてるんだよ。ポエムの投稿通知だけ来るの、怖くない！？",
    "スマホ依存かもって思うときは、一回ブラックホールに吸わせたくなるんだよね。……やらないけど！"]},
{k:["面白い","おもしろい","爆笑","笑った","ウケる","うける"],face:"happy",mood:"大ウケ",fx:{tension:10,friend:4},
 r:["ほんと！？　面白いって言われるの、一番嬉しいかも！　もっと話そうよ{name}！",
    "{name}の話も面白いよ！　笑いすぎてお腹痛くなりそう！",
    "笑いのツボは意外と浅いんだよね。ひかるの真顔のツッコミは、毎回やられるよ！",
    "笑ってる顔が見られるのが一番だよ。ポエムが吹き飛ぶからね！"]}
]);

/* ---------- 汎用返答（FALLBACK）追加と、仲良し度別の返答 ---------- */
Array.prototype.push.apply(FALLBACK,[
"へぇー、そうなんだ！　{name}の話、もっと聞きたいな。",
"ふむふむ、いい感じだね！　続きを教えてよ！",
"それ、すごく{name}らしいね！　俺はそういうの好きだよ！",
"あはは、面白いなぁ。ひかるにも聞かせたいよ！",
"なるほどね。俺はバスケと将棋ばっかりだけど、そういう話も新鮮でいいよ！",
"えー、そうなの！？　びっくりしたよ！　詳しく教えて！",
"うんうん、分かるよ。たぶんね？　もう少し聞かせてよ{name}！",
"それってどうなったの？　続きが気になるよ！",
"{name}の話は聞いてて飽きないね。放課後ずっと聞いてられるよ！",
"ほほう……深いね。ブラックホール並みに深い話だよ。",
"その話、肉まん食べながら聞きたかったなぁ。",
"なんかいいね、その感じ！　青春っぽいよ！",
"{name}ってほんと話しやすいよね。もっと聞かせてよ！",
"へー！　初耳だよ！　今度ひかるにも教えておくね！",
"おお、いい話だね。俺のポエムにも使わせてもらおうかな。……冗談だよ？",
"うーん、俺には難しいけど、{name}が言うならきっとすごいことなんだね！"
]);
var FB_LOW=[
"{name}のこと、もっと知りたいな！　好きな食べ物とか、教えてよ！",
"まだ出会ったばっかりだけど、話してると楽しいよ。これからよろしくね！",
"俺の話ばっかりしてる気がするなぁ。{name}はどんなことが好きなの？",
"最初は緊張してたけど、だんだん慣れてきたよ。そのまま話そうよ！"
];
var FB_MID=[
"{name}とはだいぶ打ち解けてきたね！　放課後仲間に昇格かな？",
"こうやって話してるの、悪くないよね。明日も来てくれる？",
"最近、{name}と話すのが日課になってる気がするよ。いい習慣だね！",
"{name}のそういうとこ、いいなぁって思うよ。素直でさ！"
];
var FB_HIGH=[
"{name}は親友だって、胸を張って言えるよ！　これからもよろしくね！",
"なんだかんだ、一番話しやすいのは{name}だよ。ひかるの次にだけど！　……いや、同率かも？",
"{name}と過ごす放課後、一番好きかもしれないな。ポエムにしたくなるよ。……やっぱりやめとく！",
"親友の{name}が言うなら、きっとそうなんだね。信じるよ！"
];
var FB_POEM=[
"ごめん{name}、さっきから指先がうずうずしてるんだ。ポエムの準備が始まってるかも……！",
"今、頭の中で『闇に咲く……』って浮かんでるよ。止めて！　話しかけて！　気を逸らしてぇ！",
"なんだか……右腕が疼くんだよね。コンビニの肉まんで落ち着けないかなぁ。",
"そろそろ、夜が来る気がする……。{name}、何か面白い話をして、俺の気を紛らわせてよぉ！"
];
var FB_HIKARU=[
"ひかるのことを考えてたら、心拍数が上がってきたよ。……{name}、落ち着かせて？",
"今、ひかるにメッセージ送ろうとして、やめたんだよ。重いって思われたくなくて。",
"ねえ{name}、ひかるって今、何してると思う？　気になって仕方ないんだよ。"
];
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
Array.prototype.push.apply(POEMS,[
"月が俺を呼んでいる。\n返事をしたら、\n帰り道が消えた。\n……いや、ただ迷っただけだ。",
"俺の孤独は、ブラックホール。\n何を吸い込んでも、\n満たされない。\n……腹が減っただけかもしれない。",
"君の名前を呼ぶたび、\n世界の重力が少し変わる。\n光でさえ、\n逃げられない。",
"黒き炎が右手に宿る。\n……いや、カイロだ。\n冬は、いい。",
"さよならは言わない。\n言った瞬間、\nこの教室が宇宙に溶けるから。",
"誰もいない体育館で、\nボールが跳ねる音だけが\n俺の鼓動と\n同じリズムで響いている。",
"ひとつだけ吸い込めるなら、\n俺は迷わず選ぶ。\n君が見上げた、\nあの夕焼けを。",
"真夜中のコンビニは、\n小さな灯台。\n肉まんの湯気が、\n俺の航路を照らす。",
"王手をかけたのに、\n詰ませられないのは、\n相手がきみだからだ。",
"右手で闇を握り、\n左手で光を掴む。\n……両手がふさがって、\n肉まんが食べられない。"
]);

/* ---------- ブラックホール後のセリフ ---------- */
var HOLE_OPEN=[
"超重力天体（ブラックホール）！　……ふう、吸い込んだ吸い込んだ。すごかったでしょ！？",
"ブラックホール、全開！　……ふぅ、スッキリした！　見た{name}、今の迫力！？",
"吸い込んだ吸い込んだ！　ちなみにちゃんと戻したから安心してね？　たぶんね？",
"どう？　これが俺の超重力天体だよ！　ちょっと自慢させてよぉ！"
];
var HOLE_AFTER=[
"{name}がいたから、いつもより気持ちよく吸えたよ。……ってこれ、ポエムっぽい？",
"吸い込んだものリスト、後で確認しようね。ポエムの下書きが混ざってる気がするんだ……。",
"使いすぎたかも……。そろそろ夜が怖いなぁ。",
"ひかるには内緒ね。『使いすぎ』って怒られるから！"
];

/* ---------- シュート勝負 ---------- */
var SHOOT_LV=[
{name:"かんたん",hit:11,near:24,min:1.0,rng:.6,move:false},
{name:"ふつう",hit:8,near:18,min:1.3,rng:.7,move:false},
{name:"むずかしい",hit:5,near:12,min:2.0,rng:1.0,move:true}
];
var shootMiss=0,shootStreak=0;
var SHOOT_WIN1=[
"うわー、マジで入った！　{name}、バスケ部入らない！？",
"いったあああ！　今の完璧じゃない！？　{name}、センスあるよ！",
"スパッと入った！　音が最高だったよ！"
];
var SHOOT_WIN2=[
"俺の記録に並ぶなんて、マジですごいじゃん！　次は1on1だね！",
"次は3ポイントでも狙ってみる？　……俺はポエムでも3ポイント入れられるけど！",
"今のフォーム、ひかるにも見せたかったなぁ！"
];
var SHOOT_NEAR=[
"惜しい！　リングに当たって跳ねちゃったね。もう一回いこうよ{name}！",
"あとちょっと！　リングが震えたよ！",
"惜しい惜しい！　力みすぎかも？　肩の力を抜こうよ{name}！"
];
var SHOOT_MISS=[
"あー、外れちゃったかぁ。でも挑戦する{name}は好きだよ。次は入るよ！",
"ドンマイ！　俺も最初はそうだったよ。次いこ次！",
"外れちゃったね……。タイミングを見るコツは、マーカーじゃなくてゾーンを見ることだよ！"
];

/* ---------- 将棋クイズ ---------- */
var SHOGI_PRAISE=["正解！　","お見事！　","おー、やるね{name}！　","さすがだね！　","その通り！　"];
var SHOGI_PRE_LOSE=["惜しい！　","残念……。","うーん、","ドンマイ！　","あー、"];
/* 既存5問の難易度（0:かんたん 1:ふつう 2:むずかしい） */
SHOGI[0].lv=1;SHOGI[1].lv=1;SHOGI[2].lv=1;SHOGI[3].lv=0;SHOGI[4].lv=0;
/* opts[0]が正解。表示時にシャッフルされる。 */
Array.prototype.push.apply(SHOGI,[
{lv:0,q:"将棋で、相手から取った駒はどうなる？",opts:["持ち駒として自分の駒になる","盤から取り除かれて使えない","相手に返す"],a:0,exp:"取った駒は持ち駒になって、好きなタイミングで打てるんだ。将棋の面白いところだよね！"},
{lv:0,q:"角行が動けるのはどの方向？",opts:["斜め","縦と横","前だけ"],a:0,exp:"角は斜めに何マスでも動けるよ。縦横は飛車の担当だね。"},
{lv:0,q:"王将が1回で動けるのは？",opts:["周り1マス","縦横に何マスでも","斜めに何マスでも"],a:0,exp:"王将は周り8方向に1マスずつ。一番大事な駒なのに、動きは控えめなんだよね。"},
{lv:0,q:"最初に並べる駒は、片方につき何枚？",opts:["20枚","18枚","24枚"],a:0,exp:"片方20枚、両方で40枚だよ。"},
{lv:0,q:"金将は成ることができる？",opts:["成れない","成金になる","と金になる"],a:0,exp:"金と王は成れないんだ。もともと強いからね。"},
{lv:0,q:"駒が「成る」ことができるのは、どこに入ったとき？",opts:["相手の陣地（3段目まで）","盤の真ん中","自分の陣地"],a:0,exp:"相手側から数えて3段以内に入ると成れるよ。"},
{lv:1,q:"香車の動きは？",opts:["前にだけ何マスでも","斜めにだけ","横にだけ"],a:0,exp:"香車は前にまっすぐだけ。後ろには下がれないんだ。"},
{lv:1,q:"桂馬の特徴は？",opts:["他の駒を飛び越えられる","後ろにも動ける","斜めに何マスでも"],a:0,exp:"桂馬だけが駒を飛び越えられるよ。前に2マス進んで、左右どちらかに1マスだね。"},
{lv:1,q:"二歩とは？",opts:["同じ筋に歩を2枚置く反則","歩を2回続けて動かす反則","歩を2枚取る手"],a:0,exp:"二歩は反則で、やったら負けになっちゃうんだ。と金なら重なっても大丈夫だよ。"},
{lv:1,q:"同じ局面が何回現れると千日手になる？",opts:["4回","3回","10回"],a:0,exp:"同じ局面が4回現れたら千日手。原則として指し直しになるんだ。"},
{lv:1,q:"王将が敵陣に入ることを何という？",opts:["入玉","突入","逃亡"],a:0,exp:"入玉だよ。入ると捕まえにくくなるんだ。"},
{lv:1,q:"銀将が成ると何になる？",opts:["成銀","金","と金"],a:0,exp:"成銀だよ。動きは金将と同じになるんだ。"},
{lv:1,q:"対局のはじめに先手・後手を決める方法は？",opts:["振り駒","じゃんけん","くじ引き"],a:0,exp:"振り駒だよ。歩を5枚振って、歩の表が多ければ振った側が先手になるんだ。"},
{lv:2,q:"飛車を初期位置から動かさずに戦う戦法を何という？",opts:["居飛車","振り飛車","四間飛車"],a:0,exp:"居飛車だよ。飛車を左に振る戦法が振り飛車だね。"},
{lv:2,q:"玉を端の香車の位置に入れて固める囲いは？",opts:["穴熊","美濃","矢倉"],a:0,exp:"穴熊だよ。硬すぎて、崩すのが大変なんだ。"},
{lv:2,q:"『歩のない将棋は〇〇』に入る言葉は？",opts:["負け将棋","勝ち将棋","引き分け"],a:0,exp:"『歩のない将棋は負け将棋』。持ち駒の歩は大事ってことだよ。"},
{lv:2,q:"『金底の歩、〇〇より堅し』に入る言葉は？",opts:["岩","鉄","石"],a:0,exp:"『金底の歩、岩より堅し』。金の下に歩を打つ、堅い守りの格言だよ。"},
{lv:2,q:"次のうち、将棋の八大タイトルではないのは？",opts:["本因坊","叡王","棋聖"],a:0,exp:"本因坊は囲碁のタイトルだよ。将棋は竜王・名人・王位・王座・棋王・王将・棋聖・叡王の八つなんだ。"},
{lv:2,q:"王手と飛車取りを同時にかける手を何という？",opts:["王手飛車","両王手","両取り"],a:0,exp:"王手飛車だよ。王様を逃がすと飛車を取られちゃう、強烈な手なんだ。"},
{lv:2,q:"王将と玉将、慣習で上位者（上手）が持つのはどっち？",opts:["王将","玉将","どちらも同じ"],a:0,exp:"上位者が王将、下位者が玉将を持つのが慣習だよ。"},
{lv:2,q:"『桂馬の高跳び〇〇』に入る言葉は？",opts:["歩のえじき","金のえじき","飛車の餌食"],a:0,exp:"『桂馬の高跳び歩のえじき』。桂馬をむやみに跳ばすと歩に取られるぞ、って教えだよ。"}
]);

/* ---------- イベント追加 ---------- */
Array.prototype.push.apply(EVENTS,[
{title:"文化祭イベント",body:"教室にポスターの山。マサが腕まくりして言う。「文化祭の出し物、決めようよ！　何がいい？」",
 opts:[
  {label:"バスケのシュート屋台",reply:"それ最高！　景品はコンビニのお菓子だね。{name}、挑戦者第一号になってよ！",fx:{tension:12,friend:6},face:"happy",mood:"文化祭準備"},
  {label:"ポエム朗読喫茶",reply:"えっ！？　俺のポエムを……朗読……？　……やだよぉ。……でも、{name}が客なら考えるよ？",fx:{poem:18,friend:5},face:"poem",mood:"黒歴史の危機"},
  {label:"ブラックホール迷路",reply:"迷路ごと吸い込んだら出し物が消えちゃうでしょ！　でも発想は好きだよ{name}！",fx:{poem:10,tension:8,friend:5},face:"normal",mood:"企画会議"}]},
{title:"帰り道の肉まん",body:"コンビニの前。肉まんがちょうど1個だけ残っている。マサが目を輝かせた。「……{name}、どうする？」",
 opts:[
  {label:"半分こしよう",reply:"半分こ！？　{name}、天才だよ。……あ、大きい方あげるね。",fx:{friend:9,tension:6},face:"happy",mood:"半分こ"},
  {label:"じゃんけんで決める",reply:"勝負だね！　負けても恨みっこなしだよ！　……ひかる関係以外は！",fx:{tension:10,friend:5},face:"happy",mood:"真剣勝負"},
  {label:"全部あげる",reply:"えっ、いいの！？　……いや、悪いよ。やっぱり半分こしよう？　{name}の優しさ、ブラックホールより深いよ。",fx:{friend:10,tension:4},face:"happy",mood:"感動中"}]},
{title:"夜のスマホイベント",body:"夜。マサから連絡が来た。「ポエムの下書き、溜まってきちゃった……。どうしよう」",
 opts:[
  {label:"読み上げてもらう",reply:"えぇ！？　声に出したら封印が解けちゃうよ……。……じゃあ一行だけだよ？",fx:{poem:25,friend:6},face:"poem",mood:"朗読準備"},
  {label:"全部消してあげる",reply:"消去……！　{name}、命の恩人だよ！　……あ、でも一個だけ残したいのがあるんだよね。",fx:{poem:-15,friend:8},face:"normal",mood:"救われた"},
  {label:"ひかるに相談しよう",reply:"ひかるに！？　『またか』って言われる未来しか見えないよぉ……。でも、一緒に来てくれる？",fx:{hikaru:6,friend:5},face:"normal",mood:"相談中"}]},
{title:"体育館イベント",body:"誰もいない体育館。マサがボールを回しながら振り向く。「ねえ{name}、1on1しない？」",
 opts:[
  {label:"受けて立つ",reply:"いい目をしてるね！　手加減なしだよ！",fx:{tension:14,friend:7},face:"happy",mood:"1on1"},
  {label:"審判をやる",reply:"審判！？　判定は公平にね。俺のファウルは見逃してもいいよ？",fx:{friend:5,tension:6},face:"happy",mood:"審判お願い"},
  {label:"ひかるを呼ぶ",reply:"ひかるを！？　……来てくれるかなぁ。ボールが光って見づらくなりそうだけど！",fx:{hikaru:8,friend:4,tension:6},face:"happy",mood:"ひかる待ち"}]},
{title:"図書当番イベント",body:"図書室で当番中。マサがカウンターに突っ伏している。「静かすぎて……ポエムが……」",
 opts:[
  {label:"小声で雑談しよう",reply:"小声トークならOK！　{name}、そこの棚の陰に集合ね？",fx:{friend:8,tension:4},face:"happy",mood:"こっそり雑談"},
  {label:"本をすすめる",reply:"おすすめ？　ミステリーがいいなぁ。先を読むのは将棋で慣れてるし！",fx:{friend:7,tension:5},face:"normal",mood:"読書モード"},
  {label:"ポエム禁止を言い渡す",reply:"うぅ……禁止されると逆に書きたくなるんだよぉ。……でも、{name}が言うなら我慢する。",fx:{poem:-6,friend:6},face:"normal",mood:"我慢中"}]},
{title:"席替えイベント",body:"席替えのくじ引き。マサが両手を合わせて祈っている。「ひかるの隣、ひかるの隣、ひかるの隣……」",
 opts:[
  {label:"一緒に祈る",reply:"{name}の祈りが加わったら百人力だよ！　……あっ、当たった！？　ひかる、隣だよ！",fx:{hikaru:8,friend:7,tension:12},face:"happy",mood:"奇跡！"},
  {label:"くじを交換してあげる",reply:"……え、{name}、それ本気で言ってる？　優しい。優しいけど、くじが誰のかは分からないんだよ？",fx:{friend:6,hikaru:3},face:"normal",mood:"感動中"},
  {label:"ブラックホールで席ごと引き寄せる",reply:"それは禁止だよ！！　……でも、一瞬だけ考えたのは内緒ね。",fx:{poem:16,hikaru:10,tension:-4},face:"scary",mood:"危険な発想"}]}
]);

/* ---------- ひかる・放置・なでなで・おかえり ---------- */
Array.prototype.push.apply(HIKARU_LINES,[
"……黒井、{name}が困ってる。静かにして。",
"光るだけが取り柄じゃない。……つけ麺も得意。",
"黒井のポエム、今朝も更新されてた。見る？　……いや、見ないほうがいい。",
"シフト代わって。……いや、やっぱり黒井と同じ時間でいい。",
"ケルベロスは三つ首で可愛いんだ。……あ、いや、何でもない。",
"……黒井が暴走したら呼んで。止める。たぶん。",
"黒井の『親友』は重い。……でも、悪い気はしない。",
"図書委員の当番、サボらないで。……黒井に言ってる。"
]);
Array.prototype.push.apply(IDLE_LINES,[
"{name}ー？　返事がないと、俺のポエムが勝手に暴走しちゃうよ？",
"今、ひかるのシフト確認してた。……ストーカーじゃないよ？　親友だからね？",
"肉まんの湯気を思い出してたよ。ねえ、今度一緒に食べに行こうよ{name}！",
"体育館のボールの音が聞こえる気がする……。幻聴かな。",
"静かだと、将棋の次の一手を考えちゃうんだよね。{name}は何手先まで読める？",
"……ねえ、見てる？　見てるよね？　無視はポエムの原因になるよ？"
]);
Array.prototype.push.apply(PAT_LINES,[
"……なでるの上手いね{name}。バスケ部の疲れが取れるよ。",
"わっ、髪ぐしゃぐしゃになるよぉ！　……まあ、いいけど。",
"なでなでされると、ブラックホールの出力が下がる気がするんだよね。平和だよ。",
"ひかるにもたまになでられるんだ。……って今の聞かなかったことにして！",
"{name}の手、あったかいね。ポエムが書けそうだよ。",
"もう一回やってくれてもいいよ？　……いや、100回でも！",
"なでるたびに仲良し度が上がる……なんてことはないよ？　たぶんね！"
]);
var RETURN_LINES=[
"おかえり{name}！　待ってたよ！",
"あっ、{name}だ！　今日も来てくれたんだね！　嬉しいよ！",
"おかえりー！　ちょうどポエムを下書きに保存したところだよ。……見なかったことにしてね？",
"{name}、いらっしゃい！　今日は何して遊ぶ？　バスケ？　将棋？　それとも……ひかるの話？",
"待ってたよ{name}！　……暇だったから、ブラックホールで遊んでただけだけど！"
];
var BACK_LINES=[
"あっ、戻ってきたね{name}！　どこ行ってたの？　……心配とかじゃないよ？",
"おかえり{name}！　どこ行ってたの？　……心配とかじゃないよ？　ほんとだよ？",
"お、戻ってきた！　俺、ちゃんと待ってたよ。ボール回しながらね！",
"ちょっと静かだったから、ポエムが1個増えちゃったよ……。"
];

/* ---------- クラスメイト・スタンプのセリフ追加 ---------- */
function cm(key){for(var i=0;i<CLASSMATES.length;i++)if(CLASSMATES[i].key===key)return CLASSMATES[i]}
cm("mirai").lines=[cm("mirai").line,
"未来のこと？　来週のテストは……見えない方がいいよ、{name}。",
"5年後、{name}とマサがコンビニで肉まん食べてる未来が見えるよ。しれっと平和でしょ。"];
cm("mirai").replies=[cm("mirai").reply,
"みらいの未来視、俺のポエムの黒歴史まで見えてそうで怖いんだよね……。",
"5年後も仲良しなんだって？　じゃあ今日のうちに、もっと仲良くなっておこうよ{name}！"];
cm("heiko").lines=[cm("heiko").line,
"別の世界線では、ひかるがツッコミじゃなくてボケだったよ。……見てみたい？",
"世界線を一つ跨げば、肉まんが無限に出る自販機があるんだ。持ち込み禁止だけど。"];
cm("heiko").replies=[cm("heiko").reply,
"肉まん自販機の世界線、行ってみたいなぁ！　へー子、連れてってよ！",
"ひかるがボケてる世界線……俺、ツッコミ側に回れる自信ないよ。"];
cm("riko").lines=[cm("riko").line,
"握手じゃなくて、ハイタッチもダメ。……目で挨拶ね。",
"規則正しく生きてるの。爆発物でも、ちゃんとね。"];
cm("riko").replies=[cm("riko").reply,
"りこてゃの目で挨拶、俺はちゃんと受け取れるよ！　……爆発しないようにね？",
"規則正しい爆弾って、ギャップがすごいよね。{name}もそう思わない？"];
cm("sumire").lines=[cm("sumire").line,
"ねえマサ、あなたのポエム、今日は何点？　厳しめにつけるけど。",
"毒も言葉も、使いすぎると味が薄くなるのよ。……マサは濃すぎるけど。"];
cm("sumire").replies=[cm("sumire").reply,
"ぶっすーの採点、毎回辛口なんだよね。でも、一回だけ90点って言われたことがあるんだよ！",
"濃すぎる……！？　{name}、俺ってそんなに濃いの？　正直に言っていいよ？"];
(function(){
  var alt={
   "マサ":["俺のスタンプ連打しないでよぉ！　……もっと送ってもいいけどね？"],
   "ひかる":["ひかるのスタンプが来た！　今日は良い日になるよ、間違いない！"],
   "みらい":["みらいのスタンプ、5年後のレアアイテムになるらしいよ。保存しとこ！"],
   "へー子":["へー子スタンプ、別の世界線の{name}も送ってるかもね。"],
   "りこてゃ":["りこてゃスタンプ、触らなければ安全だよ。画面は触ってもいいけどね！"],
   "ぶっすー":["ぶっすースタンプ……毒は画面から出ないよね？　大丈夫だよね？"],
   "パラ高":["パラ高スタンプ！　放課後の教室が懐かしくなるよ。まだ放課後だけどね！"]
  };
  STAMPS.forEach(function(s){if(alt[s.label])s.alt=alt[s.label]});
})();

/* ---------- チップ・実績 ---------- */
Array.prototype.push.apply(CHIP_SETS,[
["好きな食べ物は？","ひかるのどこが好き？","最近どう？","文化祭やろうよ"],
["夢ってある？","怖い話して","猫と犬どっち？","今日は疲れた…"],
["マサの趣味は？","勝負しよう","宇宙に行きたい","秘密ある？"],
["おすすめの曲は？","夏休みの予定は？","身長いくつ？","友達って何だと思う？"]
]);
Array.prototype.push.apply(ACH,[
["shootHard","フリースローの鬼","むずかしいでシュートを決めた"],
["shogiHard","将棋の達人","むずかしいで将棋クイズに正解した"],
["eventAll","イベントコンプリート","全てのイベントを見た"]
]);

/* ---------- init ---------- */
function greeting(){
  var h=new Date().getHours();
  if(h>=5&&h<11)return"おはよう！　朝から元気なマサだよ！";
  if(h>=11&&h<17)return"やっほー！　放課後の教室でだらだらしてたところだよ！";
  if(h>=17&&h<22)return"こんばんは！　バイト上がりのマサだよ。肉まん食べる？";
  return"こんな時間に起きてるの？　……夜はポエムが危険だから、話し相手になってよぉ。";
}
renderMeters();renderChips();renderAch();renderStats();renderClassmates();renderStamps();
addSys("私立パラの丸高校・放課後の教室");
if(returning&&state.name){masaSay(state.friend>=65?"親友の{name}が来た！　今日も放課後、満喫しようね！":rnd(RETURN_LINES),{face:"happy",mood:"おかえり"})}
else masaSeq([
  [greeting(),{face:"happy",mood:"ごきげん陽キャ"}],
  ["俺は黒井正義！　マサって呼んでよ！　バスケ部で、能力はブラックホールだよ。代償で夜にイタいポエムを投稿しちゃうけど、そこは見なかったことにしてね？",{}],
  ["ねえねえ、まずは名前を教えてよ！　「私は○○」って送ってくれたら覚えるよ！　ひかるの話でも、バスケでも、将棋でも、何でも話そうよ！",{face:"happy",mood:"ごきげん陽キャ"}]
]);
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
