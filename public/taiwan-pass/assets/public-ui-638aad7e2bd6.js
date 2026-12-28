(function(){
'use strict';
const D=JSON.parse(document.getElementById('public-data').textContent),C=window.TaiwanPublicCore;
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl=s=>{try{const u=new URL(s);return ['https:','http:'].includes(u.protocol)?u.href:'';}catch{return'';}};
const link=(url,label)=>{const u=safeUrl(url);return u?'<a target="_blank" rel="noopener" href="'+esc(u)+'">'+esc(label)+'</a>':esc(label+'（網址缺漏）');};
const count=n=>Number(n).toLocaleString('zh-TW'),money=n=>n===null||n===undefined?'未提供':'NT$ '+count(n);
const stationMap=new Map(D.stations.map(s=>[s.id,s]));
const stationName=code=>stationMap.get(code)?.name||('未對照站碼 '+code);
const stationValue=id=>id+'｜'+stationName(id);
const options=(values,allLabel)=>'<option value="">'+esc(allLabel)+'</option>'+values.map(v=>'<option value="'+esc(v)+'">'+esc(v)+'</option>').join('');
const stationId=value=>{const v=String(value).trim(),id=v.split(/[｜|\s]/)[0];if(stationMap.has(id))return id;return D.stations.find(s=>C.norm(s.name)===C.norm(v))?.id;};
const time=seconds=>{const n=((seconds%86400)+86400)%86400;return String(Math.floor(n/3600)).padStart(2,'0')+':'+String(Math.floor(n%3600/60)).padStart(2,'0')+(seconds>=86400?'（次日）':'');};
const duration=seconds=>{const min=Math.round(seconds/60);return '約 '+(min>=60?Math.floor(min/60)+'時':'')+(min%60)+'分';};
const cityOrder=['基隆市','臺北市','新北市','桃園市','新竹市','新竹縣','苗栗縣','臺中市','彰化縣','南投縣','雲林縣','嘉義市','嘉義縣','臺南市','高雄市','屏東縣','宜蘭縣','花蓮縣','臺東縣'];
const cities=values=>[...new Set(values)].sort((a,b)=>cityOrder.indexOf(a)-cityOrder.indexOf(b));
const cov=D.meta.coverage;
$('coverage-cards').innerHTML=[['台鐵車站',cov.railStations+'站'],['公開班表',cov.railDates+'天'],['台灣好行',cov.shuttleRoutes+'條'],['景點資料',count(cov.attractions)+'筆']].map(a=>'<div class="coverage-card"><span>'+esc(a[0])+'</span><strong>'+esc(a[1])+'</strong></div>').join('');
$('source-details').innerHTML='<p>台鐵班表：'+esc(C.iso(cov.railFirst))+'～'+esc(C.iso(cov.railLast))+'，共'+count(cov.railServiceDays)+'筆「車次×營運日期」，已去除重複班表儲存。</p><p>台灣好行：'+cov.shuttleTimetables+'份方向／平假日表，'+count(cov.shuttleStopRecords)+'筆路線站點紀錄。景點原始'+count(cov.attractionsRaw)+'筆，依行政地址與已辨識離島排除'+cov.excludedAttractions+'筆。</p><p>景點資料包更新：'+esc(D.meta.sourceUpdates.attractions)+'。個別景點、營業時間及費用的更新日可能較早，請看各筆日期。</p><ul>'+D.meta.limits.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul><p>'+D.meta.sources.map(s=>link(s.url,s.name)).join(' · ')+'</p><p class="helper">政府資料依各資料集授權使用並保留來源。台灣好行時刻與站點為官方公開查詢快照，請以官網最新公告為準。</p>';
$('rail-date-range').textContent='已匯入班表：'+C.iso(cov.railFirst)+'～'+C.iso(cov.railLast)+'。可以選較遠日期先作預算規劃；本站未收錄班表不代表該日沒有車。只查直達列車，不含自動轉乘、即時誤點或座位保證。';
$('rail-date').removeAttribute('min');$('rail-date').removeAttribute('max');
$('station-options').innerHTML=D.stations.map(s=>'<option value="'+esc(stationValue(s.id))+'">'+esc(s.address)+'</option>').join('');
$('qf-stations').innerHTML=D.stations.map(s=>'<option value="'+esc(s.name)+'"></option>').join('');
let railDateTouched=false,lastToday=C.todayTaipei();
$('rail-date').value=lastToday;
function renderTimetableNotice(){
 const s=C.timetableStatus(cov.railLast),el=$('timetable-notice');el.hidden=false;el.className=s.expired||s.ending?'rule warning':'rule helper';
 el.textContent=s.expired?'本站班表已於'+s.last+'到期，目前查不到新日期的車次。請改用官方查詢，或等待本站更新班表。':s.ending?'本站班表即將到期：只收錄到'+s.last+'，還有'+s.daysLeft+'天。之後的日期請用官方查詢。':'本站班表收錄到'+s.last+'，還有'+s.daysLeft+'天。';
}
let railRows=[],railPage=0,fareRows=[],attractionRows=[],attractionLimit=10;
function renderRail(){
 const slice=railRows.slice(railPage*30,railPage*30+30);
 $('rail-results').innerHTML=slice.length?'<div class="table-scroll"><table class="data-table"><thead><tr><th>車次／車種</th><th>出發</th><th>抵達</th><th>車程</th><th>停靠與來源</th></tr></thead><tbody>'+slice.map(t=>'<tr><td><strong>'+esc(t.train)+'</strong><br>'+esc(t.label)+'<br><span class="helper">代碼 '+esc(t.carClass)+'</span></td><td>'+time(t.departure)+'</td><td>'+time(t.arrival)+'</td><td>'+duration(t.duration)+'</td><td><details><summary>'+t.stops.length+'個停靠點</summary><ol>'+t.stops.map(s=>'<li>'+esc(stationName(s[0]))+' '+time(s[1])+'／'+time(s[2])+'</li>').join('')+'</ol><p>'+esc(t.note||'原始備註空白')+'</p><p class="helper">'+esc(({0:'不經山海線',1:'山線',2:'海線',3:'成追',4:'山海'})[t.line]||'路線待核對')+'；方向碼 '+esc(t.direction)+'。'+(t.wheelchair?'有輪椅座資料；':'')+(t.bike?'有自行車設施資料；':'')+'訂位及載運規則另查。</p><p class="helper">班表所屬日 '+C.iso(t.originDate)+'；來源更新 '+esc(t.updated)+'</p></details></td></tr>').join('')+'</tbody></table></div>':'<p>此條件未找到直達列車。請檢查站名、時間、專列篩選，或至官方規劃轉乘。</p>';
 $('rail-pagination').hidden=railRows.length<=30;$('rail-prev').disabled=railPage===0;$('rail-next').disabled=(railPage+1)*30>=railRows.length;
 $('rail-page').textContent='第'+(railPage+1)+'／'+Math.max(1,Math.ceil(railRows.length/30))+'頁';
}
function renderFares(){
 const fareNames=D.fares.names||{};
 $('fare-results').innerHTML=fareRows.length?'<div class="table-scroll"><table class="data-table"><thead><tr><th>來源路徑</th><th>票價車種</th><th>全票</th><th>孩童票</th><th>使用選定票種</th></tr></thead><tbody>'+fareRows.map((r,i)=>D.fares.codes.map((code,j)=>{
  const pair=r.prices[j],ticket=Number($('fare-ticket').value),amount=pair[ticket];
  return '<tr><td>'+esc(r.km)+'公里<br>方向碼 '+esc(r.direction)+'</td><td>'+esc(fareNames[String(code)]||('車種代碼 '+code))+'</td><td>'+money(pair[0])+'</td><td>'+money(pair[1])+'</td><td>'+(amount===null||amount===undefined?'待確認':'<button type="button" data-fare="'+i+','+j+'">帶入 '+money(amount)+'</button>')+'</td></tr>';
 }).join('')).join('')+'</tbody></table></div>':'<p>此起訖站未查到票價資料，請在試算區手動輸入已確認金額。</p>';
}
function searchRail(){
 try{
  const from=stationId($('rail-from').value),to=stationId($('rail-to').value),date=$('rail-date').value;
  if(!from||!to)throw new Error('請從車站清單選擇出發站與到達站。');
  if(!date)throw new Error('請選擇上車日期。');
  if(from===to)throw new Error('請選擇不同的出發站與到達站。');
  const plan=C.planningDateInfo(date);
  if(!D.rail.days[C.key(date)]){
   railRows=[];railPage=0;fareRows=C.fares(D,from,to);renderFares();$('rail-pagination').hidden=true;
   $('rail-status').textContent=stationName(from)+' → '+stationName(to)+'，'+date+(plan.past?'：這是過去日期，本站未收錄當天班表。':'：本站未收錄此日期班表，可先作預算規劃。');
   $('rail-results').innerHTML='<div class="rule"><strong>此日期尚無本站班表，這不是無車結果。</strong><p>本站快照只涵蓋 '+esc(C.iso(cov.railFirst))+'～'+esc(C.iso(cov.railLast))+'；不把其他日期的列車當成這天的確認班次。</p><p>'+(plan.past?'這是過去日期，請改選今天或之後的日期。':plan.longTerm?'依APP目前90天設定範圍，'+esc(plan.appSettingOpens)+'起可再設定這個計畫旅遊日；修改前須尚未兌換或預約交通。':'請另查官方最新班表及各交通實際可預約日期。')+'</p>'+(plan.past?'':'<button type="button" data-plan-date="'+esc(date)+'">用這個日期試算PASS</button>')+'<p class="helper">下方可查看目前已匯入的參考票價，出發前仍須核對實際車次與票價。'+link('https://www.railway.gov.tw/tra-tip-web/tip','官方班表與訂票查詢')+'</p></div>';
   return;
  }
  railRows=C.direct(D,{from,to,date,after:$('rail-after').value,includeSpecial:$('rail-special').checked});railPage=0;
  fareRows=C.fares(D,from,to);renderRail();renderFares();
  const warning=C.key(date)===cov.railFirst?' 本快照首日無前一天來源，跨日列車請另核對。':'';
  $('rail-status').textContent=stationName(from)+' → '+stationName(to)+'，'+date+'，找到'+railRows.length+'班。'+(plan.past?' 提醒：這是過去日期，班次只供回顧，請改選今天或之後。':plan.daysUntil===0?' 今天的結果可能含已開走的班次（查詢時間'+C.clockTaipei()+'）。':'')+warning;
 }catch(e){$('rail-status').textContent=e.message;railRows=[];fareRows=[];railPage=0;renderRail();renderFares();}
}
function syncBudgetDays(){
 const state=window.TaiwanPassModel.getState(),old=$('fare-day').value;
 $('fare-day').innerHTML=Array.from({length:state.n},(_,i)=>'<option value="'+(i+1)+'">第'+(i+1)+'天'+(state.journeyDate?'｜'+C.shift(state.journeyDate,i):'')+'</option>').join('');
 if(Number(old)<=state.n&&Number(old)>0)$('fare-day').value=old;
}
function hourText(a){
 if(a.hoursText)return a.hoursText;
 if(!a.hours.length)return'資料未提供，請至官網確認。';
 return a.hours.map(h=>[h.Name,h.StartTime&&h.EndTime?h.StartTime.slice(0,5)+'–'+h.EndTime.slice(0,5):'',h.Description,h.EffectiveDate?'起日 '+h.EffectiveDate:'',h.ExpireDate?'迄日 '+h.ExpireDate:''].filter(Boolean).join('｜')).join('\n');
}
function feeText(a){
 if(a.feesText)return a.feesText;
 if(!a.fees.length)return'資料未提供，請至官網確認。';
 return a.fees.map(f=>[f.Name,f.Price===null||f.Price===undefined?'':money(f.Price),f.Description].filter(Boolean).join('｜')).join('\n');
}
function renderAttractions(){
 $('attraction-status').textContent='符合'+count(attractionRows.length)+'筆，已顯示'+Math.min(attractionLimit,attractionRows.length)+'筆。';
 $('attraction-results').innerHTML=attractionRows.slice(0,attractionLimit).map(a=>'<article class="attraction-card"><span class="badge">'+esc(a.city+' '+a.town)+'</span><h3>'+esc(a.name)+'</h3><p>'+esc(a.address||'地址未提供')+'</p><p class="helper">景點資料更新 '+esc(a.updated||'未提供')+'</p><details data-attraction="'+esc(a.id)+'"><summary>看營業、費用與附近交通</summary><div class="attraction-body" id="detail-'+esc(a.id)+'"></div></details></article>').join('')||(attractionRows.length?'':'<p>沒有符合資料，請換關鍵字或清除鄉鎮篩選。</p>');
 $('attraction-more').hidden=attractionLimit>=attractionRows.length;
 document.querySelectorAll('details[data-attraction]').forEach(el=>el.addEventListener('toggle',()=>{if(el.open&&!el.dataset.loaded){renderAttractionDetail(el.dataset.attraction);el.dataset.loaded='yes';}}));
}
function renderAttractionDetail(id){
 const a=D.attractions.find(x=>x.id===id),stations=C.nearestStations(D,a.position),shuttles=C.nearestShuttles(D,a.position);
 $('detail-'+id).innerHTML='<p class="preserve">'+esc(a.description||'介紹未提供')+'</p><h4>營業時間資料</h4><p class="preserve">'+esc(hourText(a))+'</p><p class="helper">營業時間獨立更新日 '+esc(a.hoursUpdated||'未提供，請參考景點整筆日期')+'；未核實出遊日是否正常開放。</p><h4>費用資料</h4><p class="preserve">'+esc(feeText(a))+'</p><p class="helper">費用獨立更新日 '+esc(a.feesUpdated||'未提供，請參考景點整筆日期')+'；票種與當期優惠另查。</p><p>'+link(a.website,'景點提供的網站')+(a.position?' · '+link('https://www.google.com/maps/search/?api=1&query='+a.position.join(','),'看地圖位置'):'')+'</p><h4>附近台鐵車站</h4><ul>'+stations.map(s=>'<li>'+esc(s.name)+'：直線'+s.km.toFixed(2)+'公里 <button type="button" data-station-to="'+esc(s.id)+'">設為到達站</button></li>').join('')+'</ul><h4>附近台灣好行站點</h4><ul>'+shuttles.map(s=>'<li>'+esc(s.busNo+' '+s.routeName+'／'+s.name)+'：直線'+s.km.toFixed(2)+'公里 <button type="button" data-shuttle="'+esc(s.routeId)+'">看這條路線</button></li>').join('')+'</ul><p class="warning helper">距離依座標計算直線距離，不能當成步行、公路距離或保證可轉乘；請逐段核對。</p><details><summary>景點原始交通說明</summary><p class="preserve">'+esc(a.traffic||'未提供，請另查實際交通。')+'</p><p class="helper">此為來源文字，可能包含舊路線或舊班次。資料ID：'+esc(a.id)+'</p></details>';
}
function updateTowns(){
 const city=$('attraction-city').value;
 $('attraction-town').innerHTML=options([...new Set(D.attractions.filter(a=>!city||a.city===city).map(a=>a.town))].filter(Boolean).sort(),'全部鄉鎮市區');
 searchAttractions();
}
function searchAttractions(){attractionRows=C.attractions(D,{city:$('attraction-city').value,town:$('attraction-town').value,query:$('attraction-query').value});attractionLimit=10;renderAttractions();}
function updateRoutes(prefer){
 const city=$('shuttle-city').value,rows=D.shuttles.filter(r=>!city||r.cityName===city);
 $('shuttle-route').innerHTML=rows.map(r=>'<option value="'+esc(r.routeId)+'">'+esc(r.busNo+'｜'+r.routeName)+'</option>').join('');
 if(prefer&&rows.some(r=>r.routeId===prefer))$('shuttle-route').value=prefer;
 renderShuttle();
}
function renderShuttle(){
 const r=D.shuttles.find(r=>r.routeId===$('shuttle-route').value);if(!r){$('shuttle-detail').textContent='此縣市沒有匯入路線。';return;}
 const new7=['R0071','R0073','R0069','R0012','R0006','R0099','R0039'].includes(r.routeId);
 $('shuttle-detail').innerHTML='<h3>'+esc(r.busNo+' '+r.routeName)+'</h3><p>'+link(r.source_url,'官方最新時刻／運行說明')+' · '+link('https://www.taiwantrip.com.tw/Frontend/Route/Detail?routeId='+r.routeId,'官方路線詳情')+'</p>'+(new7?'<p class="rule">這是新聞稿所列新增7條路線之一。實際可用票種、班次與單程／來回／一日券，仍須核對Taiwan PASS APP；本頁不代表所有班次均可用。</p>':'<p class="helper">本頁提供公開交通資料；Taiwan PASS適用性尚未在此逐項核對。</p>')+'<p class="helper">擷取日 '+esc(r.retrieved_at)+'；官網未在本資料提供統一的班表更新時間。假日行駛、季節停開、預約及臨時異動須另確認。</p><details><summary>看'+r.stops.length+'筆官方地圖站點順序</summary><ol>'+r.stops.map(s=>'<li>'+esc(s.name)+(s.position?' · '+link('https://www.google.com/maps/search/?api=1&query='+s.position.join(','),'位置'):'（缺少有效座標）')+'</li>').join('')+'</ol></details>'+r.timetables.map(t=>'<details class="timetable"><summary>'+esc(t.label||'官方時刻表')+'</summary><div class="table-scroll"><table class="data-table">'+t.rows.map(row=>'<tr>'+row.map(c=>'<'+(c.tag==='th'?'th':'td')+' colspan="'+Math.min(100,Math.max(1,Number(c.colspan)||1))+'" rowspan="'+Math.min(100,Math.max(1,Number(c.rowspan)||1))+'">'+esc(c.text)+'</'+(c.tag==='th'?'th':'td')+'>').join('')+'</tr>').join('')+'</table></div></details>').join('')+(r.errors.length?'<p class="warning">'+esc(r.errors.join('；'))+'</p>':'');
}
$('rail-submit').addEventListener('click',searchRail);$('rail-date').addEventListener('change',()=>{railDateTouched=true;searchRail();});$('use-trip-date').addEventListener('click',()=>{const date=window.TaiwanPassModel.getState().journeyDate;if(date){railDateTouched=true;$('rail-date').value=date;searchRail();}else $('rail-status').textContent='請先在PASS試算區填入行程第1天日期。';});$('rail-swap').addEventListener('click',()=>{const a=$('rail-from').value;$('rail-from').value=$('rail-to').value;$('rail-to').value=a;searchRail();});
$('rail-prev').addEventListener('click',()=>{railPage--;renderRail();});$('rail-next').addEventListener('click',()=>{railPage++;renderRail();});
$('fare-ticket').addEventListener('change',renderFares);
$('attraction-submit').addEventListener('click',searchAttractions);$('attraction-query').addEventListener('keydown',e=>{if(e.key==='Enter')searchAttractions();});
$('attraction-city').addEventListener('change',updateTowns);$('attraction-town').addEventListener('change',searchAttractions);$('attraction-more').addEventListener('click',()=>{attractionLimit+=10;renderAttractions();});
$('shuttle-city').addEventListener('change',()=>updateRoutes());$('shuttle-route').addEventListener('change',renderShuttle);
document.getElementById('planner').addEventListener('click',e=>{
 const planned=e.target.closest('[data-plan-date]');if(planned){window.TaiwanPassModel.setJourneyDate(planned.dataset.planDate);syncBudgetDays();$('budget').scrollIntoView({behavior:'smooth'});}
 const fare=e.target.closest('[data-fare]'),station=e.target.closest('[data-station-to]'),shuttle=e.target.closest('[data-shuttle]');
 if(fare){const [i,j]=fare.dataset.fare.split(',').map(Number),r=fareRows[i],amount=r.prices[j][Number($('fare-ticket').value)],day=Number($('fare-day').value);window.TaiwanPassModel.setDayFare(day,amount,$('fare-mode').value);$('fare-feedback').textContent='已將 '+money(amount)+' '+($('fare-mode').value==='add'?'加到':'帶入')+'第'+day+'天台鐵預算（'+r.km+'公里、方向碼'+r.direction+'、票價車種'+D.fares.codes[j]+'）。請核對適用性。';}
 if(station){$('rail-to').value=stationValue(station.dataset.stationTo);$('rail-search').scrollIntoView({behavior:'smooth'});searchRail();}
 if(shuttle){$('shuttle-city').value='';updateRoutes(shuttle.dataset.shuttle);$('shuttle-search').scrollIntoView({behavior:'smooth'});}
});
document.getElementById('planner').addEventListener('change',e=>{if(['trip-days','journey-date'].includes(e.target.id))syncBudgetDays();});
document.getElementById('planner').addEventListener('click',e=>{if(e.target.closest('[data-preset]'))syncBudgetDays();});
$('attraction-city').innerHTML=options(cities(D.attractions.map(a=>a.city)),'全部19縣市');
$('shuttle-city').innerHTML=options(cities(D.shuttles.map(r=>r.cityName)),'全部已收錄縣市');
// 快速填車資
let legs=[],qfDone=false,qfNote='';
const passState=()=>window.TaiwanPassModel.getState();
$('qf-days').innerHTML=Array.from({length:19},(_,i)=>'<option value="'+(i+3)+'">'+(i+3)+'天</option>').join('');
function qfLeg(d,k){const x=legs[d][k];return '<div class="qf-leg" data-d="'+d+'" data-k="'+k+'"><input data-end="from" list="qf-stations" autocomplete="off" placeholder="出發站" aria-label="第'+(d+1)+'天第'+(k+1)+'段出發站" value="'+esc(x.from)+'"><span aria-hidden="true">→</span><input data-end="to" list="qf-stations" autocomplete="off" placeholder="到達站" aria-label="第'+(d+1)+'天第'+(k+1)+'段到達站" value="'+esc(x.to)+'">'+(k?'<button type="button" data-qf-remove aria-label="刪除這一段">✕</button>':'<span></span>')+'<p class="qf-note'+(x.bad?' warning':'')+'">'+esc(x.note||'')+'</p></div>';}
function renderQuick(){
 const s=passState();while(legs.length<s.n)legs.push([{from:'',to:''}]);
 $('qf-days').value=s.n;if(['1250','850'].includes(s.passType))$('qf-ticket').value=s.passType;
 $('qf-rows').innerHTML=legs.slice(0,s.n).map((day,d)=>'<div class="qf-day"><div class="qf-head"><strong>第'+(d+1)+'天'+(s.journeyDate?'｜'+C.shift(s.journeyDate,d).slice(5).replace('-','/'):'')+'</strong><button type="button" data-qf-add="'+d+'">＋加一段</button></div>'+day.map((_,k)=>qfLeg(d,k)).join('')+'</div>').join('');
}
function renderQuickResult(){
 const el=$('qf-result');el.hidden=!qfDone;if(!qfDone)return;
 const m=window.TaiwanPassModel.compute(),s=passState(),extra=m.separate-m.rail;
 if(m.error){el.innerHTML='<p class="warning">'+esc(m.error)+'</p><p><a href="#budget">到完整試算調整</a></p>';return;}
 el.innerHTML='<strong class="'+(m.diff>=0?'status':'warning')+'">'+(m.diff>0?'買PASS省 '+money(m.diff):m.diff<0?'分開買較省，PASS多付 '+money(-m.diff):'兩種一樣')+'</strong><p>分開買 '+money(m.separate)+'　PASS'+(m.extra?'＋另付車資':'')+' '+money(m.withPass)+'</p>'+(s.n>3||s.count>1?'<p>台鐵三日券用在：'+s.packs.slice(0,s.count).map(p=>'第'+p.rail+'～'+(p.rail+2)+'天').join('、')+'</p>':'')+(qfNote.includes('改為')?'<p>'+esc(qfNote)+'</p>':'')+'<p>'+(extra?'已計入都會與景區交通 '+money(extra)+'。':'目前只算台鐵。PASS還可各選1項都會與景區交通，有用到會更划算。')+' <a href="#packs-panel">'+(extra?'修改':'加上')+'都會／景區交通</a></p>';
}
function runQuick(){
 const s=passState(),kind=Number($('qf-kind').value),ticket=$('qf-ticket').value==='850'?1:0,totals=[];let bad=0,used=0;
 legs.slice(0,s.n).forEach((day,d)=>{totals[d]=0;day.forEach(x=>{
  x.note='';x.bad=false;if(!x.from.trim()&&!x.to.trim())return;
  try{const from=stationId(x.from),to=stationId(x.to);if(!from)throw new Error(x.from.trim()?'找不到出發站「'+x.from+'」，請從清單選':'請填出發站');if(!to)throw new Error(x.to.trim()?'找不到到達站「'+x.to+'」，請從清單選':'請填到達站');
   const f=C.quickFare(D,{from,to,kind,ticket});totals[d]+=f.amount;used++;
   x.note=money(f.amount)+'・'+f.kind+'・'+f.km+'公里'+(!f.direct?'。沒有直達車，先以'+f.kind+'票價估；要更準請按「＋加一段」分段填轉乘':f.changed?'（這段沒有所選車種直達車，改用'+f.kind+'票價）':'');
  }catch(e){x.note=e.message;x.bad=true;bad++;}
 });});
 window.TaiwanPassModel.setPassType($('qf-ticket').value);renderQuick();
 if(bad||!used){qfDone=false;renderQuickResult();$('qf-result').hidden=false;$('qf-result').innerHTML='<p class="warning">'+(bad?'有'+bad+'段還沒填好，請看上面的提示。':'請至少填一段出發站和到達站。')+'</p>';return;}
 qfNote=window.TaiwanPassModel.fillFares(totals);syncBudgetDays();qfDone=true;renderQuickResult();$('qf-result').scrollIntoView({behavior:'smooth',block:'nearest'});
}
$('qf-rows').addEventListener('change',e=>{const row=e.target.closest('.qf-leg');if(!row)return;e.stopPropagation();const d=Number(row.dataset.d),k=Number(row.dataset.k),x=legs[d][k];x[e.target.dataset.end]=e.target.value;x.note='';x.bad=false;
 // 到達站自動接成下一段的出發站
 if(e.target.dataset.end==='to'&&stationId(e.target.value)){const next=legs[d][k+1]||(legs[d+1]&&legs[d+1][0]);if(next&&(!next.from||next.auto)){next.from=e.target.value;next.auto=true;const nd=legs[d][k+1]?d:d+1,nk=legs[d][k+1]?k+1:0,input=$('qf-rows').querySelector('[data-d="'+nd+'"][data-k="'+nk+'"] [data-end="from"]');if(input)input.value=next.from;}}
 if(e.target.dataset.end==='from')x.auto=false;row.querySelector('.qf-note').textContent='';qfDone=false;renderQuickResult();});
$('qf-rows').addEventListener('click',e=>{const add=e.target.closest('[data-qf-add]'),del=e.target.closest('[data-qf-remove]');
 if(add){const day=legs[Number(add.dataset.qfAdd)];day.push({from:day[day.length-1].to,to:'',auto:true});}
 else if(del){const row=del.closest('.qf-leg');legs[Number(row.dataset.d)].splice(Number(row.dataset.k),1);}else return;qfDone=false;renderQuick();renderQuickResult();});
$('qf-run').addEventListener('click',runQuick);
$('qf-kind').addEventListener('change',()=>{if(qfDone)runQuick();});
$('qf-ticket').addEventListener('change',()=>{if(qfDone)runQuick();else window.TaiwanPassModel.setPassType($('qf-ticket').value);});
$('qf-days').addEventListener('change',()=>{window.TaiwanPassModel.setTripDays(Number($('qf-days').value));syncBudgetDays();renderQuick();if(qfDone)runQuick();});
// 下方完整試算有改動時，這裡的天數與結果跟著更新
document.getElementById('planner').addEventListener('change',e=>{if(e.target.closest('#quick-fare'))return;if(['trip-days','journey-date','pass-type'].includes(e.target.id))renderQuick();renderQuickResult();});
document.getElementById('planner').addEventListener('click',e=>{if(e.target.closest('[data-preset]')){qfDone=false;renderQuick();}if(e.target.closest('[data-preset],#optimize,#optimize-fixed,[data-fare]')){qfNote='';renderQuickResult();}});
renderQuick();
// 網頁開著跨過午夜時，沒有手動改過的日期會跟著換成新的今天。
function rollToday(){const now=C.todayTaipei();if(now===lastToday)return;lastToday=now;renderTimetableNotice();window.TaiwanPassModel.rollDate();syncBudgetDays();renderQuick();if(!railDateTouched)$('rail-date').value=now;searchRail();}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)rollToday();});setInterval(rollToday,60000);
renderTimetableNotice();syncBudgetDays();updateTowns();updateRoutes('R0071');searchRail();
window.TaiwanPublicData={meta:D.meta,core:C,searchRail,getRailResults:()=>railRows,getData:()=>D};
})();
