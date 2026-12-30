// Taiwan PASS 頁的票價預設：改成一般版定價票（成人 2,500、兒童 1,700），五折票留給已經買到的人選。
// public/taiwan-pass/ 每月由另一個試算專案重新產生，所以在部署時（optimize-taiwan-pass.js）套用，不直接改那一頁。
// 任何一處對不上就整組不套用，避免頁面上兩種預設混在一起。
// 規則來源（2026/12/30 查證）：五折已售完 https://twpass.pages.fontrip.com/TR_FAQ.html；一般版票價與資格 https://twpass.funpass.app/TR?lang=zh_TW
'use strict';

const options = `<option value="2500">成人定價票（2,500元）</option><option value="1700">兒童定價票（1,700元）</option><option value="1250">已有五折票・成人（1,250元）</option><option value="850">已有五折票・敬老／兒童（850元）</option>`;

// [原文, 新文字, 預期出現次數（預設 1）]
const HTML = [
  ['<option value="1250">成人（PASS 1,250元）</option><option value="850">敬老／兒童（PASS 850元）</option>', options],
  ['<option value="1250">雙省方案成人票（1,250元）</option><option value="850">雙省方案敬老／兒童票（850元）</option>', options],
  ['敬老票以半價估算。</p>', '兒童與敬老以半價估算。定價票沒有敬老價，65歲以上分開買半價車票通常較省。</p>'],
  ['step="1" value="1250">', 'step="1" value="2500">'],
  ["price:1250,passType:'1250'", "price:2500,passType:'2500'", 4],
  ["if(!['1250','850'].includes(type))return;", "if(!['2500','1700','1250','850'].includes(type))return;"],
  ['return expiryDate||window.TaiwanPublicCore.latestDualUse;', "return expiryDate||(['2500','1700'].includes(state.passType)?'9999-12-31':window.TaiwanPublicCore.latestDualUse);"],
  ['未填最晚使用日時，以雙省方案最晚可能的2027/12/31檢查；一般版請照APP填入。', '五折票未填最晚使用日時，以最晚可能的2027/12/31檢查；定價票請照APP填入。'],
  ['<strong>雙省方案的銷售與APP開通都只到2026/12/31。</strong>逾期未開通視同放棄。', '<strong>五折票已售完，試算預設改用定價票（成人2,500元）。</strong>已買到雙省方案的人，請在2026/12/31前到APP開通，逾期視同放棄。'],
  ["el.innerHTML=s.open?'<strong>雙省方案的銷售與APP開通都只到2026/12/31'+(s.daysLeft===0?'，今天是最後一天':'，還有'+s.daysLeft+'天')+'。</strong>數量有限，可能提前售完；逾期未開通視同放棄，不能延期或退款。':'<strong>雙省方案已於2026/12/31截止銷售與開通。</strong>已在期限前開通的人，仍可在開通後365天內使用。現在才要購買，請先查目前方案與售價，並在試算區選「其他方案」自行填入。';",
    "el.innerHTML='<strong>五折票已售完，試算預設改用定價票（成人2,500元）。</strong>'+(s.open?'已買到雙省方案的人，請在2026/12/31前到APP開通（'+(s.daysLeft===0?'今天是最後一天':'還有'+s.daysLeft+'天')+'），逾期視同放棄，不能延期或退款。':'雙省方案已於2026/12/31截止。期限前開通的五折票，仍可在開通後365天內使用，試算時請把票種改成「已有五折票」。');"],
  ['<section class="panel" id="eligibility"><h2>先確認自己能不能用</h2>', '<section class="panel" id="eligibility"><h2>先確認自己能不能用</h2><p><strong>定價票：</strong>成人2,500元、兒童1,700元，國內外旅客都能買，沒有敬老價。購買後365天內開通，開通後365天內用完。<a href="https://twpass.funpass.app/TR?lang=zh_TW" target="_blank" rel="noopener">官方產品頁</a></p><p><strong>雙省方案（五折已售完，以下供已買到的人核對）：</strong></p>'],
];
const UI = [
  ["if(['1250','850'].includes(s.passType))$('qf-ticket').value=s.passType;", "if(['2500','1700','1250','850'].includes(s.passType))$('qf-ticket').value=s.passType;"],
  ["ticket=$('qf-ticket').value==='850'?1:0", "ticket=['1700','850'].includes($('qf-ticket').value)?1:0"],
];

function swap(text, list) {
  for (const [from, to, times = 1] of list) {
    const n = text.split(from).length - 1;
    if (n !== times) throw new Error(`找到 ${n} 處「${from.slice(0, 40)}」，預期 ${times} 處`);
    text = text.replaceAll(from, () => to);
  }
  return text;
}

module.exports = (html, ui) => {
  try { return [swap(html, HTML), swap(ui, UI)]; } catch (e) { console.error(`⚠ Taiwan PASS 頁票價預設沒有套用（${e.message}）`); return [html, ui]; }
};
