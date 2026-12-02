/* 글자 데이터: [히라가나, 로마자, 한글발음] */
const HIRA_BASIC = [
  ["あ","a","아"],["い","i","이"],["う","u","우"],["え","e","에"],["お","o","오"],
  ["か","ka","카"],["き","ki","키"],["く","ku","쿠"],["け","ke","케"],["こ","ko","코"],
  ["さ","sa","사"],["し","shi","시"],["す","su","스"],["せ","se","세"],["そ","so","소"],
  ["た","ta","타"],["ち","chi","치"],["つ","tsu","츠"],["て","te","테"],["と","to","토"],
  ["な","na","나"],["に","ni","니"],["ぬ","nu","누"],["ね","ne","네"],["の","no","노"],
  ["は","ha","하"],["ひ","hi","히"],["ふ","fu","후"],["へ","he","헤"],["ほ","ho","호"],
  ["ま","ma","마"],["み","mi","미"],["む","mu","무"],["め","me","메"],["も","mo","모"],
  ["や","ya","야"],["ゆ","yu","유"],["よ","yo","요"],
  ["ら","ra","라"],["り","ri","리"],["る","ru","루"],["れ","re","레"],["ろ","ro","로"],
  ["わ","wa","와"],["を","wo","오(을)"],["ん","n","응"]
];
const HIRA_DAKU = [
  ["が","ga","가"],["ぎ","gi","기"],["ぐ","gu","구"],["げ","ge","게"],["ご","go","고"],
  ["ざ","za","자"],["じ","ji","지"],["ず","zu","즈"],["ぜ","ze","제"],["ぞ","zo","조"],
  ["だ","da","다"],["ぢ","ji","지"],["づ","zu","즈"],["で","de","데"],["ど","do","도"],
  ["ば","ba","바"],["び","bi","비"],["ぶ","bu","부"],["べ","be","베"],["ぼ","bo","보"],
  ["ぱ","pa","파"],["ぴ","pi","피"],["ぷ","pu","푸"],["ぺ","pe","페"],["ぽ","po","포"]
];
const HIRA_YOON = [
  ["きゃ","kya","캬"],["きゅ","kyu","큐"],["きょ","kyo","쿄"],
  ["しゃ","sha","샤"],["しゅ","shu","슈"],["しょ","sho","쇼"],
  ["ちゃ","cha","챠"],["ちゅ","chu","츄"],["ちょ","cho","쵸"],
  ["にゃ","nya","냐"],["にゅ","nyu","뉴"],["にょ","nyo","뇨"],
  ["ひゃ","hya","햐"],["ひゅ","hyu","휴"],["ひょ","hyo","효"],
  ["みゃ","mya","먀"],["みゅ","myu","뮤"],["みょ","myo","묘"],
  ["りゃ","rya","랴"],["りゅ","ryu","류"],["りょ","ryo","료"],
  ["ぎゃ","gya","갸"],["ぎゅ","gyu","규"],["ぎょ","gyo","교"],
  ["じゃ","ja","쟈"],["じゅ","ju","쥬"],["じょ","jo","죠"],
  ["びゃ","bya","뱌"],["びゅ","byu","뷰"],["びょ","byo","뵤"],
  ["ぴゃ","pya","퍄"],["ぴゅ","pyu","퓨"],["ぴょ","pyo","표"]
];

/* 히라가나 -> 가타카나 (유니코드 +0x60) */
function toKata(s){
  return [...s].map(c => String.fromCharCode(c.charCodeAt(0) + 0x60)).join("");
}

/* 학습 항목 목록 (학습 순서대로) */
const GROUPS = [
  { key:"hb", name:"히라가나 기본", script:"hira", list:HIRA_BASIC },
  { key:"kb", name:"가타카나 기본", script:"kata", list:HIRA_BASIC },
  { key:"hd", name:"히라가나 탁음·반탁음", script:"hira", list:HIRA_DAKU },
  { key:"kd", name:"가타카나 탁음·반탁음", script:"kata", list:HIRA_DAKU },
  { key:"hy", name:"히라가나 요음", script:"hira", list:HIRA_YOON },
  { key:"ky", name:"가타카나 요음", script:"kata", list:HIRA_YOON },
];
const ITEMS = [];      // {id, ch, ro, ko, script, group, nosrs}
const ITEM_BY_ID = {};
GROUPS.forEach(g => g.list.forEach(([h, ro, ko]) => {
  const ch = g.script === "kata" ? toKata(h) : h;
  const it = {
    id: g.key + ":" + h, ch, ro, ko, script: g.script, group: g.key,
    nosrs: (h === "ぢ" || h === "づ")   // じ/ず와 발음이 같아 퀴즈 제외
  };
  ITEMS.push(it); ITEM_BY_ID[it.id] = it;
}));

/* ===== 숫자 읽기 ===== */
const DIG = ["れい","いち","に","さん","よん","ご","ろく","なな","はち","きゅう"];
const KDIG = ["〇","一","二","三","四","五","六","七","八","九"];

function readUnder10000(n){
  let s = "";
  const th = Math.floor(n / 1000) % 10, h = Math.floor(n / 100) % 10,
        t = Math.floor(n / 10) % 10, o = n % 10;
  if (th) s += th === 1 ? "せん" : th === 3 ? "さんぜん" : th === 8 ? "はっせん" : DIG[th] + "せん";
  if (h)  s += h === 1 ? "ひゃく" : h === 3 ? "さんびゃく" : h === 6 ? "ろっぴゃく" : h === 8 ? "はっぴゃく" : DIG[h] + "ひゃく";
  if (t)  s += t === 1 ? "じゅう" : DIG[t] + "じゅう";
  if (o)  s += DIG[o];
  return s;
}
function readNumber(n){
  if (n === 0) return "れい";
  let s = "";
  if (n >= 10000){
    const m = Math.floor(n / 10000);
    s += (m === 1 ? "いち" : readUnder10000(m)) + "まん";
    n %= 10000;
  }
  return s + (n ? readUnder10000(n) : "");
}
function kanjiUnder10000(n){
  let s = "";
  const th = Math.floor(n / 1000) % 10, h = Math.floor(n / 100) % 10,
        t = Math.floor(n / 10) % 10, o = n % 10;
  if (th) s += (th === 1 ? "" : KDIG[th]) + "千";
  if (h)  s += (h === 1 ? "" : KDIG[h]) + "百";
  if (t)  s += (t === 1 ? "" : KDIG[t]) + "十";
  if (o)  s += KDIG[o];
  return s;
}
function kanjiNumber(n){
  if (n === 0) return "〇";
  let s = "";
  if (n >= 10000){ s += kanjiUnder10000(Math.floor(n / 10000)) + "万"; n %= 10000; }
  return s + (n ? kanjiUnder10000(n) : "");
}

const HOUR_R = ["","いちじ","にじ","さんじ","よじ","ごじ","ろくじ","しちじ","はちじ","くじ","じゅうじ","じゅういちじ","じゅうにじ"];
const MIN_U = ["","いっぷん","にふん","さんぷん","よんぷん","ごふん","ろっぷん","ななふん","はっぷん","きゅうふん"];
function readMinute(m){
  if (m === 0) return "";
  const t = Math.floor(m / 10), u = m % 10;
  if (u === 0) return t === 1 ? "じゅっぷん" : DIG[t] + "じゅっぷん";
  return (t ? (t === 1 ? "じゅう" : DIG[t] + "じゅう") : "") + MIN_U[u];
}
const MONTH_R = ["","いちがつ","にがつ","さんがつ","しがつ","ごがつ","ろくがつ","しちがつ","はちがつ","くがつ","じゅうがつ","じゅういちがつ","じゅうにがつ"];
const DAY_R = ["","ついたち","ふつか","みっか","よっか","いつか","むいか","なのか","ようか","ここのか","とおか",
  "じゅういちにち","じゅうににち","じゅうさんにち","じゅうよっか","じゅうごにち","じゅうろくにち","じゅうしちにち","じゅうはちにち","じゅうくにち","はつか",
  "にじゅういちにち","にじゅうににち","にじゅうさんにち","にじゅうよっか","にじゅうごにち","にじゅうろくにち","にじゅうしちにち","にじゅうはちにち","にじゅうくにち","さんじゅうにち","さんじゅういちにち"];
const WEEK_R = ["にちようび","げつようび","かようび","すいようび","もくようび","きんようび","どようび"];
const WEEK_K = ["日曜日","月曜日","火曜日","水曜日","木曜日","金曜日","土曜日"];

function readYen(n){
  let r = readNumber(n);
  if (n % 10 === 4) r = r.slice(0, -2) + "よ";   // よん -> よ
  return r + "えん";
}

const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
/* 숫자 카테고리: 문제(표기)와 읽기를 만든다 */
const NUM_CATS = {
  num:  { name:"숫자", gen(){
            const mag = [10, 100, 1000, 10000, 99999][rnd(0, 4)];
            const n = rnd(Math.floor(mag / 10) || 0, mag);
            return { q: n.toLocaleString("en-US"), sub: kanjiNumber(n), r: readNumber(n) };
        }},
  yen:  { name:"가격(엔)", gen(){
            const base = [rnd(1, 9) * 10, rnd(1, 99) * 10, rnd(1, 99) * 100, rnd(1, 9999), rnd(1, 20) * 1000][rnd(0, 4)];
            return { q: base.toLocaleString("en-US") + "円", sub: "", r: readYen(base) };
        }},
  time: { name:"시간", gen(){
            const h = rnd(1, 12), m = [0, 0, 5, 10, 15, 20, 30, 40, 45, rnd(1, 59)][rnd(0, 9)];
            return { q: h + ":" + String(m).padStart(2, "0"), sub: h + "時" + (m ? m + "分" : ""), r: HOUR_R[h] + readMinute(m) };
        }},
  month:{ name:"월", gen(){
            const m = rnd(1, 12);
            return { q: m + "月", sub: "", r: MONTH_R[m] };
        }},
  day:  { name:"날짜(일)", gen(){
            const d = rnd(1, 31);
            return { q: d + "日", sub: "", r: DAY_R[d] };
        }},
  week: { name:"요일", gen(){
            const w = rnd(0, 6);
            return { q: WEEK_K[w], sub: "", r: WEEK_R[w] };
        }},
};
