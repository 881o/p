"use strict";
var $=function(id){return document.getElementById(id)};
var log=$("log"),input=$("input"),chipsBox=$("chips");
var state;
function freshState(){return{name:"",tension:65,hikaru:70,poem:20,friend:15,msgs:0,poemMode:false,cleared:false,eventIdx:0,lastReply:"",idleTimer:null,titleTimer:null,busy:false,
stats:{shootTry:0,shootHit:0,shogiTry:0,shogiHit:0,hole:0},sucked:[],ach:{},talked:{},pats:0,sound:true,hikaruAuto:false}}
var chatLog=[];
var timers=[];
function later(fn,ms){var id=setTimeout(function(){timers.splice(timers.indexOf(id),1);fn()},ms);timers.push(id);return id}
var SAVE_KEY="masa-save-v1",SAVE_KEYS=["name","tension","hikaru","poem","friend","msgs","cleared","eventIdx","stats","sucked","ach","talked","pats","sound","hikaruAuto"];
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
function applyFx(fx){
  if(!fx)return;
  for(var k in fx){if(k in state)state[k]=clamp(state[k]+fx[k])}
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
      ["超重力天体（ブラックホール）！　……ふう、吸い込んだ吸い込んだ。すごかったでしょ！？",{face:"happy",mood:"能力使用後",fx:{poem:22,tension:10,friend:3}}],
      [rnd(["今夜のポエム、確定だね……。{name}、見なかったことにしてね？",
            "あ、宿題も混ざってた気がするよ。まあ、いっかぁ。",
            "ひかるに見られたら説教だよ。内緒だよ{name}？"]),{}]
    ]);
  },suckEnd+HOLD+BACK+160);
}

/* ---------- shoot game ---------- */
function shootGame(){
  if(state.busy)return;
  addSys("シュート勝負：マーカーがオレンジのゾーンで止めよう");
  var card=document.createElement("div");card.className="choice-card";
  card.innerHTML="<h3>フリースロー勝負</h3><p>マーカーが中央のゾーンに来たら「シュート！」を押してね。</p>";
  var bar=document.createElement("div");bar.className="shoot-bar";
  bar.innerHTML='<div class="zone"></div><div class="marker"></div>';
  card.appendChild(bar);
  var btn=document.createElement("button");btn.type="button";btn.textContent="シュート！";
  card.appendChild(btn);log.appendChild(card);scrollLog();
  var marker=bar.querySelector(".marker");
  var pos=0,dir=1,speed=1.5+Math.random()*1.1,raf=null,done=false;
  var last=0;
  function tick(now){
    if(done||(last&&!card.isConnected))return;
    var dt=last?Math.min(now-last,50)/16.7:0;last=now||0;
    pos+=dir*speed*dt;
    if(pos>=97){pos=97;dir=-1}
    if(pos<=0){pos=0;dir=1}
    marker.style.left=pos+"%";
    raf=requestAnimationFrame(tick);
  }
  raf=requestAnimationFrame(tick);
  btn.addEventListener("click",function(){
    if(done)return;done=true;cancelAnimationFrame(raf);btn.disabled=true;state.stats.shootTry++;
    var d=Math.abs(pos-50);
    if(d<=6){btn.textContent="決まった！";state.stats.shootHit++;unlock("shoot");beep(1046,.18,"triangle",.06);beep(1318,.22,"triangle",.06,.12);masaSeq([
      ["うわー、マジで入った！　{name}、バスケ部入らない！？",{face:"happy",mood:"大興奮",fx:{tension:14,friend:8}}],
      ["俺の記録に並ぶなんて、マジですごいじゃん！　次は1on1だね！",{}]]);}
    else if(d<=16){btn.textContent="惜しい！";masaSay("惜しい！　リングに当たって跳ねちゃったね。もう一回いこうよ{name}！",{face:"happy",mood:"惜しい",fx:{tension:8,friend:5}});}
    renderStats();
if(d>16){btn.textContent="外れた…";masaSay("あー、外れちゃったかぁ。でも挑戦する{name}は好きだよ。次は入るよ！",{face:"normal",mood:"励まし中",fx:{friend:3,tension:3}});}
  });
}

/* ---------- shogi quiz ---------- */
function shogiQuiz(){
  var q=rnd(SHOGI);
  addSys("将棋クイズ"); choiceCard("将棋クイズ",q.q,q.opts.map(function(o){return{label:o}}),function(o,i){
state.stats.shogiTry++;
if(i===q.a){state.stats.shogiHit++;unlock("shogi");masaSay(q.win,{face:"happy",mood:"将棋強い",fx:{friend:7,tension:8}})}
else masaSay(q.lose,{face:"normal",mood:"将棋講座",fx:{friend:3}});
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
  var f=rnd(FALLBACK);
  if(f===state.lastReply)f=rnd(FALLBACK);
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
addGuestBubble(c.name,c.icon,c.line);
later(function(){masaSay(c.reply,{face:"happy",mood:c.name+"と一緒",fx:c.fx})},700);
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
masaSay(s.reply,{face:"happy",mood:"スタンプもらった",fx:s.fx});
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
  var keepName=state.name,keepSound=state.sound;
  timers.forEach(clearTimeout);timers=[];
  Array.prototype.forEach.call(document.querySelectorAll(".suck-item,.confetti,.heart-pop"),function(el){el.remove()});
  ["holeOverlay","poemOverlay","certOverlay","vignette","achToast"].forEach(function(id){$(id).classList.remove("on")});
  document.body.classList.remove("shake");cancelHoleAnims();
  state=freshState();state.name=keepName;state.sound=keepSound;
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
    masaSay("あっ、戻ってきたね{name}！　どこ行ってたの？　……心配とかじゃないよ？",{face:"happy",mood:"おかえり",fx:{friend:2}});
    lastHidden=0;
  }
});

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
if(returning&&state.name){masaSay("おかえり{name}！　待ってたよ！",{face:"happy",mood:"おかえり"})}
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
