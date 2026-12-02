import { openLocalDatabase, loadSnapshot, storeSnapshot, newObject, readObjectMediaRecords, saveObjectRecord, saveObjectNote, deleteObjectNote } from './local-storage.js';
import { mountEstimateEditor, mountEstimateList, mountObjectWorkspace, createScreenRouter, hasNativePhotoFiles, makeThumbnail, saveGalleryPhotos } from './object-home.js';
import {estimatePrintHTML} from './print.js';
import {sections as defaultSections,approximateNote,validSectionName,estimateSections,money,lineTotal,total,validRevision,entities,revision,orderCatalog,reorderVisible,estimateCreationDates,sortEstimates,searchMatches} from './model.js';
import {catalog,catalogSearchTerms} from './seed.js';
import { initMd3Selects } from './md3-select.js';
if (typeof initMd3Selects === 'function') initMd3Selects();
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={chevron:'m6 9 6 6 6-6',gear:'M10 3h4l.6 2.4 2 .9 2.4-.7L21 9l-1.8 1.7v2.6L21 15l-2 3.4-2.4-.7-2 .9L14 21h-4l-.6-2.4-2-.9-2.4.7L3 15l1.8-1.7v-2.6L3 9l2-3.4 2.4.7 2-.9L10 3ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',share:'M18 8a3 3 0 1 0-2.83-4M6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM18 20a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM8.7 10.6l6.6-3.2M8.7 13.4l6.6 3.2',pin:'M9 3h6M10 3v6l-4 5v2h12v-2l-4-5V3M12 16v6',grip:'M5 9h14M5 15h14',trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7',grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',book:'M2 5l10 2.5L22 5v13l-10 2.5L2 18V5zm10 2.5v13',plus:'M12 5v14M5 12h14',arrow:'M5 12h14M13 6l6 6-6 6',back:'M19 12H5M11 6l-6 6 6 6',search:'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14M15 15l6 6',home:'M3 11l9-8 9 8M5 10v11h5v-7h4v7h5V10',folder:'M3 6h6l2 2h10v11H3zM3 9h18',user:'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4 21v-2a8 8 0 0 1 16 0v2',file:'M5 3h10l4 4v14H5zM14 3v5h5M8 12h8M8 16h6',check:'M5 12l4 4L20 5',download:'M12 3v12M7 10l5 5 5-5M4 16v5h16v-5',sync:'M20 7a9 9 0 0 0-15-2L2 8M2 3v5h5M4 17a9 9 0 0 0 15 2l3-3M22 21v-5h-5',leaf:'M20 3C7 2 2 7 5 15c8 7 16 0 15-12M4 21L16 8',edit:'M4 17L17 4l3 3L7 20H4z',close:'M6 6l12 12M18 6L6 18'};
paths.location='M20 10c0 5-8 11-8 11s-8-6-8-11a8 8 0 1 1 16 0z M15 10a3 3 0 1 0-6 0 3 3 0 0 0 6 0z';
paths.camera='M3 7h4l2-3h6l2 3h4v13H3z M12 10a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z';
paths.phone='M5 4h3l2 5-2 1.5a12.5 12.5 0 0 0 5.5 5.5L15 14l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z';
paths.photo='M3 3h18v18H3z M3 16l5-5 4 4 3-3 6 6 M16 8h.01';
paths.key='M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4';
paths.copy='M9 9h11v11H9z M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1';
const icon=(n,cls='')=>`<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[n]||paths.file}"/></svg>`;
function blueprintSvg(kind){
 const common='class="blueprint-svg" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
 if(kind==='estimate')return `<svg ${common}><rect x="9" y="7" width="30" height="34" rx="5"/><path d="M15 16h18M15 23h11M15 30h8" stroke-dasharray="2.5 2.5"/><circle cx="33" cy="31" r="6" fill="var(--md-sys-color-primary-container)"/><path d="M33 28.5v5M30.5 31h5"/></svg>`;
 if(kind==='catalog')return `<svg ${common}><circle cx="21" cy="21" r="10"/><path d="M28.5 28.5 39 39"/><path d="M17 21h8M21 17v8" stroke-dasharray="2 2"/></svg>`;
 return `<svg ${common}><path d="M10 18 24 9l14 9v18a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3z"/><path d="M18 39V26h12v13" stroke-dasharray="2.5 2.5"/></svg>`;
}
function normalizeCustomerPhone(value){
 const raw=String(value??'').trim();
 let digits=raw.replace(/\D/g,'');
 if(raw.startsWith('+7')) digits=digits.slice(1);
 if(digits.length===11 && /^[78]/.test(digits)) digits=digits.slice(1);
 const local=digits.slice(0,10);
 return local?'+7 '+local.slice(0,3)+(local.length>3?' '+local.slice(3,6):'')+(local.length>6?'-'+local.slice(6,8):'')+(local.length>8?'-'+local.slice(8,10):''):'';
}
function enforcePhonePrefix(event){
 const input=event.target;
 if(input?.type!=='tel') return;
 const value=normalizeCustomerPhone(input.value)||'+7';
 if(input.value!==value) input.value=value;
}
document.addEventListener?.('focusin',enforcePhonePrefix);
document.addEventListener?.('input',enforcePhonePrefix,true);
document.addEventListener?.('focusout',event=>{
 if(event.target?.type==='tel' && event.target.value==='+7') event.target.value='';
});
paths.building='M3 21V10h7v11m0 0V4h11v17H3m11-12h3m-3 4h3m-3 4h3M6 14h1m-1 3h1';
paths.area='M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5';
const nativeApp=typeof window.SmetaAndroid!=='undefined'&&window.SmetaAndroid.isNative();
const localOnly=nativeApp||['localhost','127.0.0.1'].includes(location.hostname);
let sections=[...defaultSections],customSections=[],deletedSections=[],sectionDeleteMode=null,sectionHoldUntil=0,catalogDeleteMode=false,lastPinnedCatalogId=null,skipCatalogAnim=false;
let customCatalog=[],priceOverrides={},nameOverrides={},sectionOverrides={},conditionOverrides={},unitOverrides={},customUnits=[],catalogOrder=[],pinnedCatalog=[],estimateOrder=[],deletedCatalog=new Set(); const allCatalog=()=>orderCatalog([...catalog,...customCatalog].filter(x=>!deletedCatalog.has(x.id)).map(x=>({...x,section:!((sectionOverrides[x.id]??x.section)||'').trim()||deletedSections.includes(sectionOverrides[x.id]??x.section)?'Без раздела':(sectionOverrides[x.id]??x.section),name:nameOverrides[x.id]??x.name,price:priceOverrides[x.id]??x.price,unit:unitOverrides[x.id]??x.unit,conditions:conditionOverrides[x.id]||[]})),catalogOrder,pinnedCatalog);
let defaultSectionOrder=[];
let estimateSort='created';
let db,revs=[],pending=new Set(),objects=[],objectSelected=null,page='home',selected=null,section=sections[0],query='',filter='Все',syncing=false,syncText='Подключаем синхронизацию',installEvent=null,toastTimer;
const appearanceModes=['system','light','dark'],accentColors={sage:['Шалфей',135],blue:['Океан',212],violet:['Лаванда',270],rose:['Роза',342],amber:['Янтарь',35],teal:['Бирюза',175],cyan:['Лёд',192],indigo:['Индиго',240],plum:['Слива',295],pink:['Пион',320],coral:['Коралл',12],orange:['Мандарин',25],lime:['Лайм',85],emerald:['Изумруд',153]};
let appearance={mode:'system',accent:'sage'};
function applyAppearance(){const root=document.documentElement;if(!root)return;root.dataset.theme=appearance.mode==='system'?(window.matchMedia?.('(prefers-color-scheme: dark)').matches?'dark':'light'):appearance.mode;root.style.setProperty('--hue',accentColors[appearance.accent][1]);const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=`hsl(${accentColors[appearance.accent][1]} 20% ${root.dataset.theme==='dark'?'10%':'96%'})`;if(nativeApp&&typeof window.SmetaAndroid.setNavigationAppearance==='function'){const probe=document.createElement('span');probe.style.color='var(--page)';probe.style.display='none';document.body.append(probe);const color=getComputedStyle(probe).color;probe.remove();const rgb=color.match(/\d+(?:\.\d+)?/g);if(rgb&&rgb.length>=3){const hex='#'+rgb.slice(0,3).map(x=>Math.round(Number(x)).toString(16).padStart(2,'0')).join('');window.SmetaAndroid.setNavigationAppearance(hex,root.dataset.theme==='dark');}}}
window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change',()=>{if(appearance.mode==='system')applyAppearance();});
function appearanceView(){return `<section class="panel appearance-panel"><h3>Оформление</h3><p>Выберите тему и акцентный цвет.</p><div class="theme-modes" role="group" aria-label="Тема оформления">${appearanceModes.map((m,i)=>`<button class="theme-choice ${appearance.mode===m?'selected':''}" data-theme-mode="${m}" aria-pressed="${appearance.mode===m}"><span class="theme-preview preview-${m}"><i></i><i></i></span>${['Системная','Светлая','Тёмная'][i]}</button>`).join('')}</div><p class="small">Акцентный цвет</p><div class="accent-options" role="group" aria-label="Акцентный цвет">${Object.entries(accentColors).map(([id,[name,hue]])=>`<button class="accent-choice ${appearance.accent===id?'selected':''}" style="--swatch:hsl(${hue} 35% 46%)" data-theme-accent="${id}" aria-pressed="${appearance.accent===id}"><span>${appearance.accent===id?'✓':''}</span>${name}</button>`).join('')}</div></section>`;}
async function changeAppearance(key,value){if(key==='mode'?!appearanceModes.includes(value):!Object.hasOwn(accentColors,value))return;const previous={...appearance};appearance={...appearance,[key]:value};applyAppearance();try{await saveState();render();}catch{appearance=previous;applyAppearance();render();toast('Не удалось сохранить оформление');}}
function openDB(){return openLocalDatabase();}
function readState(){return loadSnapshot(db);}
function saveState(){const snapshot={appearance:{...appearance},revs:structuredClone(revs),objects:structuredClone(objects),pending:[...pending],customCatalog:structuredClone(customCatalog),customSections:[...customSections],deletedSections:[...deletedSections],priceOverrides:{...priceOverrides},nameOverrides:{...nameOverrides},sectionOverrides:{...sectionOverrides},conditionOverrides:structuredClone(conditionOverrides),unitOverrides:{...unitOverrides},customUnits:[...customUnits],defaultSectionOrder:[...defaultSectionOrder],catalogOrder:[...catalogOrder],pinnedCatalog:[...pinnedCatalog],estimateOrder:[...estimateOrder],estimateSort,deletedCatalog:[...deletedCatalog]};return storeSnapshot(db,snapshot);}
function toast(t){const el=$('#toast');if(!el)return;el.style.removeProperty('transform');el.classList.remove('has-undo');el.textContent=t;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),4200);}
function undoToast(message,undo){const node=$('#toast');if(!node)return;node.style.removeProperty('transform');clearTimeout(toastTimer);node.textContent='';const label=document.createElement('span'),button=document.createElement('button');label.textContent=message;button.textContent='Вернуть';button.className='undo-action';node.append(label,button);node.classList.add('show','has-undo');button.onclick=async()=>{button.disabled=true;try{await undo();node.classList.remove('show','has-undo');toast('Восстановлено');}catch(error){console.error(error);node.classList.remove('has-undo');toast('Не удалось восстановить');}};toastTimer=setTimeout(()=>node.classList.remove('show','has-undo'),5000);}
function haptic(kind='tap'){
 try{
  if(window.SmetaAndroid?.haptic)window.SmetaAndroid.haptic(kind);
  else if(navigator.vibrate)navigator.vibrate(kind==='long'?18:8);
 }catch{}
}
if(typeof document?.addEventListener==='function'){
 document.addEventListener('click',e=>{
  const target=e.target?.closest?.('button, .chip, .nav-btn, .pick, .md3-select-option, .extra-work-card, .work-row-compact, .estimate-card-compact, .object-card-open, .catalog-item-name, .catalog-price-pill, .home-create, .home-chip, .home-list-item');
  if(!target||target.disabled)return;
  haptic(target.matches('.chip, .nav-btn, .md3-select-option, .home-chip')?'light':'tap');
 },true);
}
if(typeof document?.addEventListener==='function'){
 let tStartY=0,tDy=0,tActive=false;
 document.addEventListener('touchstart',e=>{const tEl=$('#toast');if(!tEl||!tEl.classList.contains('show')||!e.target.closest('#toast'))return;tStartY=e.touches[0].clientY;tDy=0;tActive=true;tEl.style.transition='none';},{passive:true});
 document.addEventListener('touchmove',e=>{if(!tActive)return;const tEl=$('#toast');if(!tEl)return;tDy=Math.max(0,e.touches[0].clientY-tStartY);tEl.style.transform=`translateX(-50%) translateY(${tDy}px)`;},{passive:true});
 document.addEventListener('touchend',()=>{if(!tActive)return;tActive=false;const tEl=$('#toast');if(!tEl)return;tEl.style.removeProperty('transition');if(tDy>26){clearTimeout(toastTimer);tEl.classList.remove('show','has-undo');}tEl.style.removeProperty('transform');});
}
async function undoEstimateParts(id,lines,workSections,restoreDeleted=false){const current=all().find(x=>x.data.id===id);if(!current||current.conflict)throw Error('Estimate is unavailable or conflicted');if(restoreDeleted&&!current.data.deleted)throw Error('Estimate has changed');const data=structuredClone(current.data);if(restoreDeleted)data.deleted=false;else{const ids=new Set(data.lines.map(x=>x.id));for(const item of lines)if(!ids.has(item.line.id)){data.lines.splice(Math.min(item.index,data.lines.length),0,item.line);ids.add(item.line.id);}data.workSections=[...new Set([...(data.workSections||[]),...workSections])];}await commit(data,current.heads.map(h=>h.id));render();scheduleSync();}
async function removeObjectDetail(field){if(!['address','note','customerPhone'].includes(field))return;const current=active();if(!current||current.conflict)return;const data=structuredClone(current.data),value=data[field]||'',wasExplicit=(data.detailsFields||[]).includes(field);data[field]='';data.detailsFields=(data.detailsFields||[]).filter(x=>x!==field);try{await commit(data,current.heads.map(h=>h.id));render();scheduleSync();undoToast('Поле удалено',async()=>{const latest=all().find(x=>x.data.id===data.id);if(!latest||latest.conflict||latest.data[field])throw Error('Field changed');const restored=structuredClone(latest.data);restored[field]=value;if(wasExplicit||!value)restored.detailsFields=[...new Set([...(restored.detailsFields||[]),field])];await commit(restored,latest.heads.map(h=>h.id));render();scheduleSync();});}catch(error){console.error(error);}}
async function removeEstimateLine(id){const current=active();if(!current||current.conflict)return;const index=current.data.lines.findIndex(x=>x.id===id);if(index<0)return;const line=structuredClone(current.data.lines[index]),data=structuredClone(current.data);data.lines.splice(index,1);try{await commit(data,current.heads.map(h=>h.id));render();scheduleSync();undoToast('Работа удалена',()=>undoEstimateParts(data.id,[{index,line}],[]));}catch(error){console.error(error);}}

const all=()=>orderCatalog(entities(revs).map(x=>({...x,id:x.data.id})),estimateOrder), active=()=>all().find(x=>x.data.id===selected);
function syncLabel(){document.querySelectorAll('[data-sync-text]').forEach(x=>x.textContent=syncText);document.querySelectorAll('.sync').forEach(x=>x.classList.toggle('warn',!localOnly&&(pending.size>0||!navigator.onLine)));}
const ruPlural=(n,one,few,many)=>{const m10=n%10,m100=n%100;return m10===1&&m100!==11?one:m10>=2&&m10<=4&&(m100<12||m100>14)?few:many;};
const monthKey=value=>{const d=new Date(value);return Number.isFinite(d.getTime())?`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`:`${new Date().getFullYear()}-${String(new Date().getMonth()+1).padStart(2,'0')}`;};
const formatMonthPill=(key,withYear=false)=>{if(key==='all')return 'Всё время';const [y,m]=key.split('-').map(Number);const d=new Date(y,m-1,1);const name=d.toLocaleString('ru-RU',{month:'long'});const cap=name.charAt(0).toUpperCase()+name.slice(1);return withYear||y!==new Date().getFullYear()?`${cap} ${y}`:cap;};
let homeSelectedMonth=monthKey(Date.now());
const estimateViewedKey='smeta.estimate-viewed';
function readEstimateViewed(){
 if(typeof localStorage==='undefined')return {};
 try{const raw=JSON.parse(localStorage.getItem(estimateViewedKey)||'{}');return raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};}
 catch{return {};}
}
let estimateViewed=readEstimateViewed();
let lastViewedEstimateId=null;
function markEstimateViewed(id){
 if(!id)return;
 const target=all().find(x=>x.data.id===id);
 const mainId=target?.data.parentEstimateId||id;
 estimateViewed={...estimateViewed,[mainId]:new Date().toISOString()};
 if(typeof localStorage!=='undefined'){
  try{localStorage.setItem(estimateViewedKey,JSON.stringify(estimateViewed));}catch{}
 }
}
async function copyTextToClipboard(text,message='Телефон скопирован'){
 if(!text)return;
 try{
  if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(text);
  else throw new Error('no-clipboard');
 }catch{
  const ta=document.createElement('textarea');
  ta.value=text;
  ta.setAttribute('readonly','');
  ta.style.position='fixed';
  ta.style.opacity='0';
  document.body.append(ta);
  ta.select();
  document.execCommand('copy');
  ta.remove();
 }
 toast(message);
}
function openEstimateCard(id,targetSection=''){
 editorActiveSection=targetSection||'';
 if(targetSection)section=targetSection;
 editorSearchQuery='';
 editorDetailsOpen=false;
 navigateObject({page:'estimates',estimateId:id});
}
function homeRecentCardHtml(item,dates,index){
 const {data,conflict}=item;
 const phone=data.customerPhone?.trim()||'';
 const tags=[...new Set(data.lines.map(line=>line.section))];
 const date=new Date(dates.get(data.id)||data.updated||Date.now()).toLocaleDateString('ru-RU');
 return `<article class="estimate-card estimate-card-compact" style="--stagger:${index}">
  <div class="estimate-card-body" role="button" tabindex="0" data-home-estimate="${esc(data.id)}">
   <div class="estimate-card-head">
    <div class="estimate-card-head-row">
     <span class="estimate-card-title">${esc(data.title)}</span>
     <span class="estimate-card-date">${esc(date)}</span>
    </div>
    <div class="estimate-card-meta">
     <span>${esc(data.customer||'Заказчик не указан')}</span>
     ${phone?`<span class="estimate-card-sep"> · </span><button type="button" class="estimate-card-phone" data-home-copy-phone="${esc(phone)}" aria-label="Скопировать телефон ${esc(phone)}" title="Скопировать телефон">${esc(phone)}</button>`:''}
    </div>
   </div>
   ${tags.length||conflict?`<div class="tags">${tags.slice(0,3).map(tag=>`<button type="button" class="tag estimate-tag-btn" data-home-estimate-section="${esc(tag)}" data-home-estimate-id="${esc(data.id)}" title="Открыть раздел ${esc(tag)}">${esc(tag)}</button>`).join('')}${tags.length>3?`<span class="tag">+${tags.length-3}</span>`:''}${conflict?'<span class="badge card-conflict">2 версии</span>':''}</div>`:''}
   <div class="estimate-card-summary-bar">
    <span class="estimate-card-summary-label">Итого по смете</span>
    <span class="estimate-card-summary-right">
     <strong class="estimate-card-summary-total">${money(total(data))}</strong>
     <svg class="estimate-card-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6" /></svg>
    </span>
   </div>
  </div>
 </article>`;
}
function homeView(){
 const dates=estimateCreationDates(revs);
 const mainEstimates=all().filter(x=>!x.data.deleted&&!x.data.parentEstimateId);
 const periodEstimates=homeSelectedMonth==='all'?mainEstimates:mainEstimates.filter(x=>monthKey(dates.get(x.data.id)||x.data.updated||Date.now())===homeSelectedMonth);
 const portfolioSum=periodEstimates.reduce((sum,item)=>sum+total(item.data),0);
 const recent=[...mainEstimates].sort((a,b)=>(estimateViewed[b.data.id]||b.data.updated||b.at||'').localeCompare(estimateViewed[a.data.id]||a.data.updated||a.at||'')).slice(0,2);
 const activeObjs=objects.filter(o=>o.status==='В работе');
 const stripObjs=(activeObjs.length?activeObjs:objects.filter(o=>o.status!=='Архив')).slice(0,8);
 const estLabel=`${periodEstimates.length} ${ruPlural(periodEstimates.length,'смета','сметы','смет')}`;
 const objCountText=activeObjs.length?`${activeObjs.length} ${ruPlural(activeObjs.length,'объект','объекта','объектов')} в работе`:`${objects.length} ${ruPlural(objects.length,'объект','объекта','объектов')}`;
 const eyebrowText=homeSelectedMonth==='all'?'Сумма по всем сметам':'Сумма за '+formatMonthPill(homeSelectedMonth).toLowerCase();
 return `<div class="home-dashboard">
  <header class="home-header home-anim" style="--d:0">
   <div><h1>Смета</h1><p class="home-subtitle">Инженерные работы</p></div>
   <button class="home-settings round" data-page="settings" aria-label="Настройки" title="Настройки">${icon('gear')}</button>
  </header>
  <section class="home-fin-card home-anim" style="--d:1" aria-label="Финансовая сводка">
   <div class="home-fin-top">
    <div class="home-fin-copy">
     <span class="home-fin-eyebrow">${esc(eyebrowText)}</span>
     <strong class="home-fin-total">${money(portfolioSum)}</strong>
     <small class="home-fin-meta">${estLabel} · ${objCountText}</small>
    </div>
    <button type="button" class="home-fin-month" data-action="home-month" aria-label="Выбрать период"><span>${esc(formatMonthPill(homeSelectedMonth))}</span>${icon('chevron')}</button>
   </div>
   <div class="home-fin-actions">
    <button type="button" class="home-fin-primary" data-action="new">${icon('plus')}<span>Новая смета</span></button>
    <button type="button" class="home-fin-secondary" data-page="estimates">Все сметы →</button>
   </div>
  </section>
  <section class="home-objects home-anim" style="--d:2">
   <div class="home-section-head">
    <h2>${activeObjs.length?'Объекты в работе':'Объекты'}</h2>
    ${objects.length?`<button type="button" class="home-recent-all" data-page="objects">Все (${objects.length}) →</button>`:''}
   </div>
   ${stripObjs.length?`<div class="home-objects-strip">${stripObjs.map(o=>`<button type="button" class="home-object-chip ${o.status==='В работе'?'is-active':''}" data-home-object="${esc(o.id)}"><span class="home-object-dot" aria-hidden="true"></span><span>${esc(o.title)}</span></button>`).join('')}</div>`:`<button type="button" class="home-object-chip home-object-add" data-page="objects">${icon('plus')}<span>Добавить первый объект</span></button>`}
  </section>
  <section class="home-recent home-anim" style="--d:3">
   <div class="home-section-head">
    <h2>Недавние сметы</h2>
    ${mainEstimates.length?`<button type="button" class="home-recent-all" data-page="estimates">Все (${mainEstimates.length}) →</button>`:''}
   </div>
   ${recent.length?`<div class="cards estimate-cards-compact">${recent.map((item,i)=>homeRecentCardHtml(item,dates,i)).join('')}</div>`:`<div class="home-recent-empty"><span>Пока нет сохранённых смет. Нажмите «Новая смета», чтобы начать.</span></div>`}
  </section>
 </div>`;
}
const getScrollBox=()=>{const l=$('.layout');return l&&l.scrollHeight>l.clientHeight?l:null;};
const getScrollY=()=>getScrollBox()?.scrollTop??window.scrollY;
const setScrollY=(y,smooth=false)=>{const b=getScrollBox();if(b)b.scrollTo({top:y,behavior:smooth?'smooth':'auto'});else window.scrollTo({top:y,behavior:smooth?'smooth':'auto'});};
function navigatePage(next){if(page===next&&!selected&&!objectSelected)return;page=next;selected=null;objectSelected=null;objectScreen='home';query='';filter='Все';sectionDeleteMode=null;catalogDeleteMode=false;editorActiveSection='';editorSearchQuery='';editorDetailsOpen=false;render();setScrollY(0);if(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)$('#view')?.animate?.([{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'translateY(0)'}],{duration:240,easing:'cubic-bezier(.2,.8,.2,1)'});}
function bindHomeSettingsTouch(){const button=$('.home-settings');if(!button)return;let start=null;button.addEventListener('touchstart',event=>{const t=event.touches.length===1?event.touches[0]:null;start=t?{id:t.identifier,x:t.clientX,y:t.clientY}:null;},{passive:true});button.addEventListener('touchcancel',()=>{start=null;},{passive:true});button.addEventListener('touchend',event=>{if(!start)return;const t=[...event.changedTouches].find(item=>item.identifier===start.id);const isTap=t&&Math.hypot(t.clientX-start.x,t.clientY-start.y)<12;start=null;if(!isTap)return;event.preventDefault();navigatePage('settings');},{passive:false});}
const bottomIcons={};
function ensureBottomNav(){let nav=$('.bottom-nav');if(!nav){nav=document.createElement('nav');nav.className='bottom-nav';nav.setAttribute('aria-label','Главное меню');document.body.append(nav);}if(!nav.children.length)nav.innerHTML=`${[['home','Главная','home'],['estimates','Сметы','file'],['objects','Объекты','folder'],['catalog','Справочник','book']].map(([p,t,i])=>`<button data-page="${p}"><span class="icon-wrap">${bottomIcons[p]||icon(i)}</span>${t}</button>`).join('')}`;for(const button of nav.querySelectorAll('[data-page]')){button.classList.toggle('active',button.dataset.page===page);button.setAttribute('aria-current',button.dataset.page===page?'page':'false');}positionBottomIndicator();if(nav.dataset.bound)return;nav.dataset.bound='true';let pointer=null;const move=e=>{if(pointer!==e.pointerId)return;const button=document.elementFromPoint(e.clientX,e.clientY)?.closest('.bottom-nav [data-page]');if(button)navigatePage(button.dataset.page);};nav.onpointerdown=e=>{if(e.pointerType==='mouse'||e.button!==0)return;e.preventDefault();pointer=e.pointerId;nav.setPointerCapture(pointer);move(e);};nav.onpointermove=move;nav.onpointerup=e=>{if(pointer!==e.pointerId)return;move(e);pointer=null;if(nav.hasPointerCapture(e.pointerId))nav.releasePointerCapture(e.pointerId);};nav.onpointercancel=()=>{pointer=null;};nav.onlostpointercapture=()=>{pointer=null;};}

function navItem(id,title,i){const image=icon(i);return `<button class="nav ${page===id?'active':''}" data-page="${id}"><span class="nav-icon">${image}</span>${title}</button>`;}
let screenRouter;
let returningToScreen=false;
function applyScreenRoute(route) {
 const object=objects.find(item=>item.id===route.objectId);
 const estimate=route.estimateId && all().find(item=>item.data.id===route.estimateId && !item.data.deleted);
 const linked=object && estimate && object.estimateIds.includes(estimate.data.parentEstimateId || estimate.data.id);
 objectSelected=object?.id ?? null;
 objectScreen=linked?'estimates':object ? route.section || 'home' : 'home';
 selected=(linked || (!route.objectId && route.page==='estimates')) && estimate ? estimate.data.id : null;
 page=selected?'estimates':route.page;
}
function startScreenRouter() {
 if(typeof createScreenRouter!=='function') return;
 screenRouter=createScreenRouter(route=>{
  applyScreenRoute(route);
  render({resetScroll:true});
 });
 applyScreenRoute(screenRouter.initial);
}
let objectWorkspace;
let unmountEstimateList;
let estimateEditorHandle;
let estimateListQuery='';
let estimateListScroll=0;
let editorActiveSection='';
let editorSearchQuery='';
let editorDetailsOpen=false;
let workspaceRender=0;
function render({resetScroll=false}={}){
 if(screenRouter){
  const back=returningToScreen;
  returningToScreen=false;
  screenRouter.sync({page,objectId:objectSelected,section:objectScreen,estimateId:selected},back).catch(console.error);
 }
 if(selected){
  if(selected!==lastViewedEstimateId){lastViewedEstimateId=selected;markEstimateViewed(selected);}
 }else{
  lastViewedEstimateId=null;
 }
 const scroll=resetScroll?0:getScrollY();
 const generation=++workspaceRender;
 const prevCatalogChips=$('.catalog-filters');
 if(prevCatalogChips)catalogChipsScrollLeft=prevCatalogChips.scrollLeft;
 else if(page!=='catalog'){catalogChipsScrollLeft=0;catalogChipsAutoScroll=false;}
 const reuseEditor=page==='estimates'&&selected&&estimateEditorHandle;
 if(!reuseEditor){
  estimateEditorHandle?.unmount();
  estimateEditorHandle=null;
 }
 if(unmountEstimateList){
  estimateListScroll=getScrollY();
  unmountEstimateList();
  unmountEstimateList=null;
 }
 if(!reuseEditor&&(page!=='objects'||!objectWorkspace)){
  objectWorkspace?.unmount();
  objectWorkspace=null;
  $('#app').innerHTML=`<div class="layout"><aside class="sidebar"><div class="brand"><span class="brand-mark">${icon('file')}</span><span>смета<small>ИНЖЕНЕРНЫЕ РАБОТЫ</small></span></div><nav>${navItem('home','Главная','home')}${navItem('estimates','Мои сметы','file')}${navItem('objects','Объекты','folder')}${navItem('catalog','Справочник работ','book')}${navItem('settings','Настройки','gear')}</nav><div class="sidebar-bottom">${icon('leaf')} Всё начинается с точности.<br>Работы, объёмы и стоимость —<br>в одном спокойном месте.</div></aside><main class="content"><div id="view">${page==='catalog'?catalogView():page==='settings'?settingsView():page==='objects'?'<div id="object-workspace"></div>':selected?editorView():page==='home'?homeView():listView()}</div></main></div>`;
 }
 const estimateList=$('#estimate-list');
 if(estimateList)unmountEstimateList=mountEstimateList(estimateList,estimateListState());
 const estimateEditor=$('#estimate-editor');
 if(reuseEditor){
  estimateEditorHandle.update(estimateEditorState(active())).then(()=>{
   if(generation!==workspaceRender)return;
   ensureBottomNav();
   syncLabel();
   bind();
  });
  return;
 }
 if(estimateEditor)estimateEditorHandle=mountEstimateEditor(estimateEditor,estimateEditorState(active()));
 ensureBottomNav();
 syncLabel();
 bind();
 if(page==='catalog')syncCatalogChipsScroll();
 if(page==='objects'){
  const workspaceTarget=$('#object-workspace');
  const object=objects.find(item=>item.id===objectSelected);
  const state=objectWorkspaceState(object);
  if(!objectWorkspace) objectWorkspace=mountObjectWorkspace(workspaceTarget,state);
  objectWorkspace.update(state).then(()=>{
   if(generation!==workspaceRender)return;
   setScrollY(object?scroll:objectListScroll);
   ensureScrollTop();
  });
  if(object && objectScreen==='home'){
   prepareObjectListCover(object).then(()=>{
    if(generation===workspaceRender) objectWorkspace.update(objectWorkspaceState(object));
   });
  }
 }else{
  setScrollY(estimateList?estimateListScroll:scroll);
  ensureScrollTop();
 }
}
const sortIcon='<svg class="icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>';
function listView(){return '<div id="estimate-list"></div>';}
function estimateListState(){
 const dates=estimateCreationDates(revs);
 const list=sortEstimates(all().filter(item=>!item.data.deleted&&!item.data.parentEstimateId),dates,estimateSort);
 return {
  cards:list.map(({data,conflict})=>({
   id:data.id,title:data.title,customer:data.customer,phone:data.customerPhone?.trim()||'',address:data.address,
   conflict,tags:[...new Set(data.lines.map(line=>line.section))],total:money(total(data)),
   date:new Date(dates.get(data.id)||data.updated||Date.now()).toLocaleDateString('ru-RU')
  })),
  initialQuery:estimateListQuery,localOnly,
  icons:{...Object.fromEntries(['search','home','user','phone','trash','arrow','plus','leaf'].map(name=>[name,icon(name)])),sort:sortIcon},
  matches:searchMatches,change:value=>{estimateListQuery=value;},open:(id,targetSection)=>openEstimateCard(id,targetSection),
  remove:deleteEstimate,create:newDialog,sort:estimateSortDialog,drag:bindEstimateDrag,notify:toast
 };
}
const objectStatuses=['Новый','Замер','Первичный осмотр','Подготовка сметы','Согласование','В работе','Пауза','Завершён','Архив'];
const objectTypes=['Частный дом','Квартира','Коммерческое помещение','Другое'];
const validObjectHistory=h=>h===undefined||Array.isArray(h)&&h.length<=100&&h.every(x=>x&&typeof x.text==='string'&&x.text.length<=500&&typeof x.at==='string'&&Number.isFinite(Date.parse(x.at)));
const validObjectContacts=c=>c===undefined||Array.isArray(c)&&c.length<=30&&c.every(x=>x&&typeof x.id==='string'&&x.id.length<=100&&typeof x.name==='string'&&x.name.length<=200&&typeof x.role==='string'&&x.role.length<=100&&typeof x.phone==='string'&&x.phone.length<=50);
const validStringTags=(a,max=30,len=100)=>a===undefined||Array.isArray(a)&&a.length<=max&&a.every(s=>typeof s==='string'&&s.length<=len);
const validObject=o=>o&&typeof o.id==='string'&&o.id.length>0&&o.id.length<=200&&typeof o.title==='string'&&o.title.trim().length>0&&o.title.length<=200&&objectStatuses.includes(o.status)&&['address','customer','customerPhone','type','description','accessCode','accessNote','foremanName','foremanPhone','engineering','boiler','startDate','dueDate'].every(k=>o[k]===undefined||typeof o[k]==='string')&&(!o.address||o.address.length<=500)&&(!o.customer||o.customer.length<=200)&&(!o.customerPhone||o.customerPhone.length<=50)&&(!o.description||o.description.length<=4000)&&(!o.accessCode||o.accessCode.length<=200)&&(!o.accessNote||o.accessNote.length<=500)&&(!o.foremanName||o.foremanName.length<=200)&&(!o.foremanPhone||o.foremanPhone.length<=50)&&(!o.engineering||o.engineering.length<=300)&&(!o.boiler||o.boiler.length<=200)&&(!o.startDate||o.startDate.length<=40)&&(!o.dueDate||o.dueDate.length<=40)&&(o.area==null||Number.isFinite(o.area)&&o.area>=0)&&['floors','baths','points'].every(k=>o[k]==null||Number.isFinite(o[k])&&o[k]>=0&&o[k]<=10000)&&(o.paidAmount==null||Number.isFinite(o.paidAmount)&&o.paidAmount>=0&&o.paidAmount<=1e9)&&validObjectContacts(o.contacts)&&validStringTags(o.accessTags,20,120)&&validStringTags(o.engineeringSystems,20,120)&&Array.isArray(o.estimateIds)&&o.estimateIds.length<=10000&&o.estimateIds.every(id=>typeof id==='string'&&id.length<=200)&&new Set(o.estimateIds).size===o.estimateIds.length&&typeof o.createdAt==='string'&&Number.isFinite(Date.parse(o.createdAt))&&typeof o.updatedAt==='string'&&Number.isFinite(Date.parse(o.updatedAt))&&validObjectHistory(o.history);
function recordObjectChange(o,text,at=new Date().toISOString()){o.history=[{id:crypto.randomUUID(),at,text},...(o.history||[])].slice(0,100);o.updatedAt=at;}
function linkedEstimates(o){return [...new Set(o.estimateIds||[])].map(id=>all().find(x=>x.data.id===id&&!x.data.deleted&&!x.data.parentEstimateId)).filter(Boolean);}
let objectScreen = 'home';
const objectScreenLabels = {info:'Информация об объекте', photos:'Фотографии', notes:'Заметки', estimates:'Сметы'};

function openObjectScreen(screen) {
 navigateObject({page:'objects',objectId:objectSelected,section:screen});
}

function backFromObject() {
 if(objectWorkspace?.back()) return;
 const route=objectScreen!=='home'?{page:'objects',objectId:objectSelected,section:'home'}:{page:'objects'};
 navigateObject(route,true);
}

let objectListScroll=0;
let objectListQuery='';
function navigateObject(route,back=false){
 if(screenRouter?.navigate){
  screenRouter.navigate(route,back).catch(console.error);
  return;
 }
 applyScreenRoute(route);
 render({resetScroll:true});
}
async function createObjectFromList(fields){
 const object=newObject(fields,normalizeCustomerPhone);
 await saveObjectRecord(objects,null,object,saveState);
 objectListQuery='';
 objectListScroll=0;
 navigateObject({page:'objects',objectId:object.id,section:'home'});
}
async function updateObjectField(field,value,{keepView=false,objectId=objectSelected}={}){const obj=objects.find(x=>x.id===objectId);if(!obj)return;const allowed=['title','address','customer','customerPhone','type','area','description','status'];if(!allowed.includes(field))return;const previous=structuredClone(obj);if(field==='title'&&!String(value).trim()){toast('Название объекта не может быть пустым');if(!keepView)render();return;}if(field==='area'){value=value===''?null:Number(value);if(value!==null&&(!Number.isFinite(value)||value<0||value>100000000)){toast('Проверьте площадь объекта');if(!keepView)render();return;}}if(field==='customerPhone')value=normalizeCustomerPhone(value);if(field==='type'&&!objectTypes.includes(value))return;if(field==='status'&&!objectStatuses.includes(value))return;value=typeof value==='string'?value.trim():value;if(Object.is(obj[field],value))return;const previousValue=obj[field];obj[field]=value;const labels={title:'Название объекта',address:'Адрес',customer:'Заказчик',customerPhone:'Телефон заказчика',type:'Тип объекта',area:'Площадь',description:'Описание',status:'Статус'};recordObjectChange(obj,field==='status'?`Статус изменён: ${previousValue} → ${value}`:`Изменено поле «${labels[field]}»`);try{await saveState();if(!keepView)render();}catch{Object.assign(obj,previous);if(!keepView)render();toast('Не удалось сохранить изменения объекта');}}
function attachEstimateDialog(){const obj=objects.find(x=>x.id===objectSelected);if(!obj)return;const available=all().filter(x=>!x.data.deleted&&!x.data.parentEstimateId&&!obj.estimateIds.includes(x.data.id));showDialog('Прикрепить смету',available.length?`<div class="object-estimate-choices">${available.map(({data:e})=>`<label class="object-estimate-choice"><input type="checkbox" value="${esc(e.id)}"><span><strong>${esc(e.title)}</strong><small>${esc(e.customer||'Заказчик не указан')} · ${money(total(e))}</small></span></label>`).join('')}</div>`:'<p class="sub">Нет свободных смет для прикрепления.</p>',available.length?'<div class="dialog-actions"><button class="button primary" id="attach-estimates">Прикрепить выбранные</button></div>':'');if(available.length)$('#attach-estimates').onclick=async()=>{const ids=[...document.querySelectorAll('.object-estimate-choice input:checked')].map(i=>i.value);if(!ids.length){toast('Выберите хотя бы одну смету');return;}const oldIds=[...obj.estimateIds],oldHistory=structuredClone(obj.history||[]),oldUpdate=obj.updatedAt;obj.estimateIds=[...new Set([...obj.estimateIds,...ids])];recordObjectChange(obj,`Прикреплено смет: ${ids.length}`);try{await saveState();$('#dialog').close();render();}catch{obj.estimateIds=oldIds;obj.history=oldHistory;obj.updatedAt=oldUpdate;toast('Не удалось прикрепить сметы');}};}
function estimateWorkSections(e){const used=new Set([...(e.workSections||[]),...e.lines.map(x=>x.section)]);return estimateSections(e,sections).filter(s=>used.has(s));}
const collapsedEstimateSections=new Map();
function sectionIsCollapsed(id,name){return collapsedEstimateSections.get(id)?.has(name)||false;}
function conditionSelect(line){const work=allCatalog().find(w=>w.id===line.catalogId),conditions=work?.conditions||[];if(!conditions.length&&!line.conditionName)return '';const missing=line.conditionId&&!conditions.some(c=>c.id===line.conditionId);return `<div class="work-condition"><span class="work-condition-label">Условие</span><div class="work-condition-options" role="group" aria-label="Условие работы: ${esc(line.name)}">${missing?`<button type="button" class="work-condition-chip selected unavailable" data-work-condition="${esc(line.id)}" data-condition-value="${esc(line.conditionId)}" aria-pressed="true" title="Условие больше не доступно в справочнике">${esc(line.conditionName)}</button>`:''}${conditions.map(c=>`<button type="button" class="work-condition-chip ${line.conditionId===c.id?'selected':''}" data-work-condition="${esc(line.id)}" data-condition-value="${esc(c.id)}" aria-pressed="${line.conditionId===c.id}">${esc(line.conditionId===c.id?line.conditionName:c.name)}</button>`).join('')}</div></div>`;}
function estimateSectionState(e,section){
 const lines=e.lines.filter(line=>line.section===section);
 return {
  name:section,collapsed:sectionIsCollapsed(e.id,section),sum:money(lines.reduce((sum,line)=>sum+lineTotal(line),0)),
  lines:lines.map(line=>({...line,units:availableUnits(line.unit),priceFormatted:money(line.price),sum:money(lineTotal(line)),conditionsHtml:conditionSelect(line)}))
 };
}
function objectDetailsView(e){const extra=new Set(e.detailsFields||[]);if(e.address)extra.add('address');if(e.note)extra.add('note');if(e.customerPhone)extra.add('customerPhone');return `<section class="panel object-details"><div class="fields"><label>Название объекта<input data-field="title" maxlength="200" value="${esc(e.title)}" required></label><label>Заказчик<input data-field="customer" maxlength="200" value="${esc(e.customer)}" placeholder="Имя или компания"></label></div>${extra.size?`<div class="object-extra">${extra.has('address')?`<div class="optional-detail"><div class="optional-detail-head"><label for="object-address">Адрес объекта</label><button class="detail-remove" data-remove-detail="address" aria-label="Удалить адрес объекта">${icon('close')}</button></div><input id="object-address" data-field="address" maxlength="500" value="${esc(e.address)}" placeholder="Город, улица, дом"></div>`:''}${extra.has('customerPhone')?`<div class="optional-detail"><div class="optional-detail-head"><label for="object-phone">Телефон заказчика</label><button class="detail-remove" data-remove-detail="customerPhone" aria-label="Удалить телефон заказчика">${icon('close')}</button></div><input id="object-phone" type="tel" autocomplete="tel" data-field="customerPhone" maxlength="50" value="${esc(e.customerPhone||'')}" placeholder="+7 (___) ___-__-__"></div>`:''}${extra.has('note')?`<div class="optional-detail"><div class="optional-detail-head"><label for="object-note">Примечание для заказчика</label><button class="detail-remove" data-remove-detail="note" aria-label="Удалить примечание">${icon('close')}</button></div><textarea id="object-note" data-field="note" maxlength="4000" placeholder="Дополнительная информация">${esc(e.note||'')}</textarea></div>`:''}</div>`:''}${extra.size<3?`<button class="object-detail-add" data-action="object-detail-add" aria-label="Добавить информацию об объекте">${icon('plus')}<span>Дополнительная информация</span></button>`:''}</section>`;}
function objectDetailDialog(){const e=active()?.data;if(!e)return;const fields=[['address','Адрес объекта'],['note','Примечание'],['customerPhone','Телефон заказчика']].filter(([key])=>!e[key]&&!(e.detailsFields||[]).includes(key));showDialog('Дополнительная информация',`<div class="pick-list">${fields.map(([key,label])=>`<button class="pick" data-object-detail="${key}"><span>${label}</span>${icon('plus')}</button>`).join('')}</div>`);document.querySelectorAll('[data-object-detail]').forEach(b=>b.onclick=async()=>{try{const current=active(),data=structuredClone(current.data);data.detailsFields=[...new Set([...(data.detailsFields||[]),b.dataset.objectDetail])];await commit(data,current.heads.map(h=>h.id));$('#dialog').close();render();scheduleSync();}catch{toast('Не удалось добавить поле');}});}
function editorView(){
 if(!active()){selected=null;return listView();}
 return '<div id="estimate-editor"></div>';
}
function estimateEditorState(a){
 const e=a.data,viewSections=estimateWorkSections(e);
 const currentSection=viewSections.includes(editorActiveSection)?editorActiveSection:(viewSections[0]||'');
 editorActiveSection=currentSection;
 const extra=e.parentEstimateId?null:all().find(item=>item.data.parentEstimateId===e.id&&!item.data.deleted);
 const sectionCounts=Object.fromEntries(viewSections.map(s=>[s,e.lines.filter(l=>l.section===s).length]));
 return {
  estimateId:e.id,
  title:e.title,customer:e.customer||'Новый заказчик',count:e.lines.length,extra:!!e.parentEstimateId,
  backLabel:e.parentEstimateId?'Основная смета':objectSelected?'Сметы объекта':'Все сметы',
  native:nativeApp,grand:money(total(e)),approximateNote,
  activeSection:currentSection,
  searchQuery:editorSearchQuery,
  detailsOpen:editorDetailsOpen,
  detailsSummary:[e.customer,e.address,e.customerPhone].filter(Boolean).join(' · '),
  icons:Object.fromEntries(['back','file','download','share','plus','chevron','edit','trash','search','user','check','close'].map(name=>[name,icon(name)])),
  sections:viewSections.map(section=>estimateSectionState(e,section)),
  detailsHtml:objectDetailsView(e),
  conflictHtml:a.conflict?`<div class="conflict"><strong>Смета изменена на нескольких устройствах.</strong><br>Обе версии сохранены. Выберите нужную или сохраните каждую отдельной сметой.<br>${a.heads.map((h,i)=>`<button class="button outline" data-version="${h.id}">Версия ${i+1}: ${money(total(h.data))} · ${new Date(h.at).toLocaleString('ru-RU')}</button>`).join('')}<button class="button tonal" data-action="keep-both">Сохранить обе отдельно</button></div>`:'',
  sectionControlsHtml:viewSections.length?`<div class="filters estimate-section-chips">${viewSections.map(s=>`<span class="section-chip-wrap"><button class="chip ${s===currentSection?'selected':''}" data-estimate-section-jump="${esc(s)}" data-section-hold>${esc(s)}</button>${sectionDeleteMode===s?`<button class="section-delete-cross" data-estimate-section-delete="${esc(s)}" aria-label="Удалить раздел ${esc(s)}" title="Удалить раздел">${icon('close')}</button>`:''}</span>`).join('')}<button class="chip section-add" data-action="estimate-section-add" aria-label="Добавить раздел монтажных работ" title="Добавить раздел монтажных работ">${icon('plus')}</button></div>`:`<div class="estimate-empty-hero"><div class="estimate-empty-circle">${blueprintSvg('estimate')}</div><h3>Добавьте первые работы</h3><p>В смете пока нет позиций. Выберите работы из справочника или добавьте раздел в один тап.</p><button type="button" class="button primary estimate-empty-cta" data-action="add-from-catalog">${icon('plus')}Выбрать из справочника</button>${sections.filter(s=>s!=='Без раздела').length?`<div class="estimate-quick-chips-wrap"><span>Или сразу добавьте раздел:</span><div class="estimate-quick-chips">${sections.filter(s=>s!=='Без раздела').slice(0,3).map(s=>`<button type="button" class="chip" data-quick-estimate-section="${esc(s)}">+ ${esc(s)}</button>`).join('')}<button type="button" class="chip estimate-quick-other" data-action="estimate-section-add">+ Другой</button></div></div>`:''}</div>`,
  extraHtml:!e.parentEstimateId?`<button class="extra-work-card" data-action="extra-open"><span class="extra-work-icon">${icon('plus')}</span><span class="extra-work-copy"><strong>Дополнительные работы</strong><small>${extra?extra.data.lines.length+' позиций · отдельно от основной сметы':'Добавьте работы сверх основной сметы'}</small></span><span class="extra-work-amount">${extra?money(total(extra.data)):''}</span>${icon('arrow')}</button>`:'',
  onSelectSection:(name)=>{editorActiveSection=name;section=name;editorSearchQuery='';render();},
  onDeleteSection:(name)=>deleteEstimateSectionDialog(name),
  onAddSection:()=>estimateSectionDialog(),
  onAddWork:(name)=>{section=name;pickDialog();},
  onToggleCondition:(id,value)=>toggleWorkCondition(id,value),
  onSearchChange:(q)=>{editorSearchQuery=q;},
  onToggleDetails:()=>{editorDetailsOpen=!editorDetailsOpen;render();},
  onUpdateLine:async(id,patch)=>{
   const q=Number(patch.qty),p=Number(patch.price);
   if(!Number.isFinite(q)||q<0||q>1e7||!Number.isFinite(p)||p<0||p>1e9){toast('Введите положительное число или ноль');return false;}
   return await edit(est=>{
    const line=est.lines.find(x=>x.id===id);
    if(!line)return;
    line.qty=q;
    line.price=p;
    if(patch.unit)line.unit=patch.unit;
    if(patch.comment!==undefined)line.comment=String(patch.comment).trim().slice(0,2000);
    if(patch.approximate!==undefined)line.approximate=Boolean(patch.approximate);
   });
  },
  onRemoveLine:(id)=>removeEstimateLine(id),
  onEditLine:(id)=>customWork(active()?.data?.lines.find(x=>x.id===id)),
  onAction:(name)=>action(name),
  formatMoney:money
 };
}

let catalogChipsScrollLeft=0;
let catalogChipsAutoScroll=false;
let catalogChipsAnimFrame=0;
function updateCatalogChipFades(strip){
 if(!strip)return;
 const max=Math.max(0,strip.scrollWidth-strip.clientWidth);
 strip.classList.toggle('fade-left',strip.scrollLeft>4);
 strip.classList.toggle('fade-right',strip.scrollLeft<max-4);
}
function animateCatalogChips(strip,target,duration=320){
 cancelAnimationFrame(catalogChipsAnimFrame);
 const delta=target-strip.scrollLeft;
 if(Math.abs(delta)<1||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
  strip.scrollLeft=target;
  catalogChipsScrollLeft=target;
  updateCatalogChipFades(strip);
  return;
 }
 const start=strip.scrollLeft,t0=performance.now();
 const stop=()=>{cancelAnimationFrame(catalogChipsAnimFrame);catalogChipsAnimFrame=0;cleanup();};
 const cleanup=()=>{
  strip.removeEventListener('pointerdown',stop);
  strip.removeEventListener('touchstart',stop);
  strip.removeEventListener('wheel',stop);
 };
 strip.addEventListener('pointerdown',stop,{passive:true,once:true});
 strip.addEventListener('touchstart',stop,{passive:true,once:true});
 strip.addEventListener('wheel',stop,{passive:true,once:true});
 const step=now=>{
  if(!strip.isConnected){cleanup();catalogChipsAnimFrame=0;return;}
  const progress=Math.min(1,(now-t0)/duration);
  const eased=1-Math.pow(1-progress,3);
  strip.scrollLeft=start+delta*eased;
  catalogChipsScrollLeft=strip.scrollLeft;
  updateCatalogChipFades(strip);
  if(progress<1)catalogChipsAnimFrame=requestAnimationFrame(step);
  else{cleanup();catalogChipsAnimFrame=0;}
 };
 catalogChipsAnimFrame=requestAnimationFrame(step);
}
function syncCatalogChipsScroll(){
 const strip=$('.catalog-filters');
 if(!strip)return;
 const maxScroll=Math.max(0,strip.scrollWidth-strip.clientWidth);
 strip.scrollLeft=Math.max(0,Math.min(catalogChipsScrollLeft,maxScroll));
 updateCatalogChipFades(strip);
 strip.onscroll=()=>{
  catalogChipsScrollLeft=strip.scrollLeft;
  updateCatalogChipFades(strip);
 };
 if(!catalogChipsAutoScroll)return;
 catalogChipsAutoScroll=false;
 const activeChip=strip.querySelector('.chip.selected');
 if(!activeChip||maxScroll<=0)return;
 const stripRect=strip.getBoundingClientRect();
 const chipRect=activeChip.getBoundingClientRect();
 const chipLeft=chipRect.left-stripRect.left+strip.scrollLeft;
 const hasNext=Boolean(activeChip.closest('.section-chip-wrap')?.nextElementSibling);
 const rightSpace=hasNext?Math.max((strip.clientWidth-chipRect.width)/2,Math.min(88,Math.max(0,strip.clientWidth-chipRect.width-16))):(strip.clientWidth-chipRect.width)/2;
 const target=Math.max(0,Math.min(maxScroll,chipLeft+chipRect.width+rightSpace-strip.clientWidth));
 catalogChipsScrollLeft=target;
 requestAnimationFrame(()=>{if(strip.isConnected)animateCatalogChips(strip,target,320);});
}
function catalogSearchMatches(work,query){return searchMatches(work.name,query)||(catalogSearchTerms[work.id]||[]).some(term=>searchMatches(term,query));}
function catalogView(){const shown=allCatalog().filter(x=>(filter==='Все'||x.section===filter)&&catalogSearchMatches(x,query));const typing=typeof document!=='undefined'&&document.activeElement?.id==='search';const noAnim=typing||skipCatalogAnim;skipCatalogAnim=false;const animPin=lastPinnedCatalogId;lastPinnedCatalogId=null;return `<div class="heading"><div><p class="eyebrow">Ваши привычные расценки</p><h1>Справочник работ</h1></div></div><div class="toolbar estimate-toolbar"><div class="search">${icon('search')}<input id="search" placeholder="Найти работу" aria-label="Найти работу" value="${esc(query)}"></div><button type="button" class="estimate-sort-button catalog-delete-toggle" data-catalog-delete-toggle aria-pressed="${catalogDeleteMode}" aria-label="Удалить работы" title="Удалить работы">${icon('trash')}</button></div><div class="filters catalog-filters">${['Все',...sections].map(s=>`<span class="section-chip-wrap"><button class="chip ${filter===s?'selected':''}" data-filter="${esc(s)}">${esc(s)}</button>${catalogDeleteMode&&s!=='Все'&&s!=='Без раздела'?`<button type="button" class="section-delete-cross" data-section-delete="${esc(s)}" aria-label="Удалить раздел ${esc(s)}" title="Удалить раздел">${icon('close')}</button>`:''}</span>`).join('')}<button class="chip section-add" data-action="section-add" aria-label="Добавить раздел" title="Добавить свой раздел">${icon('plus')}</button></div><div class="catalog-swipe-viewport"><div class="catalog-list">${shown.map((x,i)=>{const pinned=pinnedCatalog.includes(x.id);const animCls=animPin===x.id?'just-pinned':(!noAnim&&!animPin?'catalog-anim':'');return `<article class="catalog-item ${pinned?'is-pinned':''} ${animCls}" style="--stagger:${Math.min(i,8)}" data-catalog-id="${esc(x.id)}"><button class="catalog-drag-handle" type="button" aria-label="Переместить работу: ${esc(x.name)}" title="Перетащите вверх или вниз">${icon('grip')}</button><div class="catalog-item-name" role="button" tabindex="0" data-catalog-open="${esc(x.id)}"><h3>${esc(x.name)}</h3><p class="small">${pinned?'Закреплено · ':''}${esc(x.section)}${x.custom?' · Своя работа':''}</p></div><span class="catalog-price-pill" role="button" tabindex="0" data-catalog-open="${esc(x.id)}">${money(x.price)} / ${esc(x.unit)}</span>${catalogDeleteMode?`<button type="button" class="section-delete-cross" data-work-delete="${esc(x.id)}" aria-label="Удалить работу ${esc(x.name)}" title="Удалить из справочника">${icon('close')}</button>`:''}</article>`;}).join('')||`<div class="catalog-empty-blueprint"><div class="catalog-empty-circle">${blueprintSvg('catalog')}</div><strong>Работы не найдены</strong><p class="small">Попробуйте изменить запрос или добавьте новую позицию в справочник.</p><button class="catalog-add-block" data-action="catalog-add"><span class="round">${icon('plus')}</span><strong>Добавить работу</strong><span>Новая позиция в справочнике</span></button></div>`}</div></div><button type="button" class="catalog-fab ${noAnim||animPin?'no-anim':''}" data-action="catalog-add" aria-label="Добавить работу">${icon('plus')}<span>Работа</span></button><div class="hint">${icon('book')}<span>Нажмите на работу, чтобы изменить название и цену. Удерживайте, чтобы закрепить.</span></div>`;}
function validDefaultSectionOrder(order){return Array.isArray(order)&&order.length<=1200&&order.every(validSectionName)&&new Set(order).size===order.length;}
function loadDefaultSectionOrder(value){return validDefaultSectionOrder(value)?[...value]:[];}
function orderedDefaultSections(){return [...defaultSectionOrder.filter(name=>sections.includes(name)),...sections.filter(name=>!defaultSectionOrder.includes(name))];}
function defaultSectionSettingsView(){const order=orderedDefaultSections();return `<section class="panel default-order-panel"><h3>Порядок разделов</h3><p>Для новых смет. Перетаскивайте разделы за значок слева.</p><div class="default-order-list" aria-label="Порядок разделов в новых сметах">${order.map(name=>`<div class="default-order-row" data-default-section="${esc(name)}"><button type="button" class="default-order-handle" aria-label="Перетащить раздел ${esc(name)}" title="Перетащите или используйте клавиши вверх и вниз">${icon('grip')}</button><span>${esc(name)}</span></div>`).join('')}</div></section>`;}
async function saveDefaultSectionOrder(order){if(!validDefaultSectionOrder(order))return;const previous=defaultSectionOrder;defaultSectionOrder=order;try{await saveState();render();toast('Порядок для новых смет сохранён');}catch(error){defaultSectionOrder=previous;render();toast('Не удалось сохранить порядок разделов');}}
function bindDefaultSectionOrder(){const list=$('.default-order-list');if(!list)return;let drag=null,frame=0;const rows=()=>[...list.querySelectorAll(':scope > [data-default-section]')],animations=new Map(),reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const move=()=>{if(!drag?.started)return;drag.ghost.style.transform=`translate3d(${drag.left}px,${drag.y-drag.offsetY}px,0) scale(1.015)`;const others=rows().filter(row=>row!==drag.row),center=drag.y-drag.offsetY+drag.height/2,before=others.find(row=>center<row.getBoundingClientRect().top+row.offsetHeight/2)||null;if(drag.row.nextElementSibling===before)return;const old=new Map(others.map(row=>[row,row.getBoundingClientRect().top]));for(const anim of animations.values())anim.cancel();animations.clear();list.insertBefore(drag.row,before);if(!reduced)for(const row of others){const delta=old.get(row)-row.getBoundingClientRect().top;if(Math.abs(delta)>1)animations.set(row,row.animate([{transform:`translateY(${delta}px)`},{transform:'translateY(0)'}],{duration:220,easing:'cubic-bezier(.2,.8,.2,1)'}));}};
 const tick=()=>{if(!drag?.started)return;const speed=drag.y<80?-Math.ceil((80-drag.y)/6):drag.y>innerHeight-85?Math.ceil((drag.y-innerHeight+85)/6):0;if(speed){window.scrollBy(0,speed);move();}frame=requestAnimationFrame(tick);};
 const finish=async(cancelled=false)=>{if(!drag)return;const current=drag;drag=null;cancelAnimationFrame(frame);if(list.hasPointerCapture?.(current.id))list.releasePointerCapture(current.id);if(!current.started)return;try{if(!cancelled&&!reduced){const rect=current.row.getBoundingClientRect();await current.ghost.animate([{transform:current.ghost.style.transform},{transform:`translate3d(${rect.left}px,${rect.top}px,0) scale(1)`}],{duration:180,easing:'cubic-bezier(.2,.8,.2,1)',fill:'forwards'}).finished;}}finally{current.ghost.remove();current.row.classList.remove('is-dragging');document.body.classList.remove('default-order-dragging');for(const anim of animations.values())anim.cancel();animations.clear();}if(cancelled){render();return;}const order=rows().map(row=>row.dataset.defaultSection);if(order.join('\0')!==current.before.join('\0'))await saveDefaultSectionOrder(order);};
 list.onpointermove=e=>{if(!drag||drag.id!==e.pointerId)return;drag.x=e.clientX;drag.y=e.clientY;if(!drag.started&&Math.hypot(drag.x-drag.startX,drag.y-drag.startY)>5){const rect=drag.row.getBoundingClientRect();drag.started=true;drag.left=rect.left;drag.height=rect.height;drag.offsetY=drag.startY-rect.top;drag.ghost=drag.row.cloneNode(true);drag.ghost.removeAttribute('data-default-section');drag.ghost.classList.add('default-order-ghost');drag.ghost.setAttribute('aria-hidden','true');drag.ghost.inert=true;drag.ghost.style.width=rect.width+'px';drag.ghost.style.height=rect.height+'px';document.body.append(drag.ghost);drag.row.classList.add('is-dragging');document.body.classList.add('default-order-dragging');navigator.vibrate?.(12);frame=requestAnimationFrame(tick);}move();};list.onpointerup=()=>finish();list.onpointercancel=()=>finish(true);list.onlostpointercapture=()=>{if(drag)finish(true)};
 for(const handle of list.querySelectorAll('.default-order-handle')){handle.ondragstart=e=>e.preventDefault();handle.onpointerdown=e=>{if(e.button!==0||drag)return;e.preventDefault();handle.focus({preventScroll:true});drag={id:e.pointerId,row:handle.closest('[data-default-section]'),before:rows().map(row=>row.dataset.defaultSection),started:false,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY};list.setPointerCapture(e.pointerId);};handle.onkeydown=e=>{if(!['ArrowUp','ArrowDown'].includes(e.key)||drag)return;e.preventDefault();const all=rows(),i=all.indexOf(handle.closest('[data-default-section]')),j=i+(e.key==='ArrowUp'?-1:1);if(j<0||j>=all.length)return;const order=all.map(row=>row.dataset.defaultSection);[order[i],order[j]]=[order[j],order[i]];saveDefaultSectionOrder(order);};}}
const baseUnits=['шт.','м2','м.п.','компл.','час','усл.'];
function validUnit(value){return typeof value==='string'&&value.trim().length>0&&value.length<=30&&!/[\x00-\x1f\x7f]/.test(value);}
function validCustomUnits(value){return Array.isArray(value)&&value.length<=200&&value.every(validUnit)&&new Set(value.map(x=>x.trim().toLocaleLowerCase('ru-RU'))).size===value.length&&!value.some(x=>baseUnits.some(b=>b.toLocaleLowerCase('ru-RU')===x.trim().toLocaleLowerCase('ru-RU')));}
function validUnitOverrides(value){return value&&typeof value==='object'&&!Array.isArray(value)&&Object.entries(value).length<=10000&&Object.entries(value).every(([id,unit])=>validCatalogId(id)&&validUnit(unit));}
function availableUnits(current){return [...new Set([...baseUnits,...customUnits,...(current?[current]:[])])];}
function unitSettingsView(){return `<section class="panel units-panel"><h3>Единицы измерения</h3><p>Добавьте свои обозначения для работ. В существующих сметах они сохранятся.</p><div class="units-list">${customUnits.map((unit,i)=>`<div class="unit-row"><span>${esc(unit)}</span><button type="button" data-unit-edit="${i}" aria-label="Изменить единицу ${esc(unit)}">${icon('edit')}</button><button type="button" data-unit-delete="${i}" aria-label="Удалить единицу ${esc(unit)}">${icon('trash')}</button></div>`).join('')||'<p class="small">Своих единиц пока нет.</p>'}</div><button type="button" class="button tonal unit-add" data-unit-add>${icon('plus')}Добавить единицу</button></section>`;}
function bindUnitSettings(){document.querySelectorAll('[data-unit-add]').forEach(b=>b.onclick=()=>unitDialog());document.querySelectorAll('[data-unit-edit]').forEach(b=>b.onclick=()=>unitDialog(Number(b.dataset.unitEdit)));document.querySelectorAll('[data-unit-delete]').forEach(b=>b.onclick=()=>deleteUnit(Number(b.dataset.unitDelete)));}
function unitDialog(index){const old=Number.isInteger(index)?customUnits[index]:undefined;if(Number.isInteger(index)&&old===undefined)return;showDialog(old?'Изменить единицу':'Новая единица',`<form id="unit-form"><label>Название или обозначение<input name="unit" maxlength="30" required value="${esc(old||'')}" placeholder="Например, точка"></label><p class="small">В уже созданных сметах обозначение не изменится.</p><div class="dialog-actions"><button class="button primary" type="submit">Сохранить</button></div></form>`);$('#unit-form').onsubmit=async event=>{event.preventDefault();const name=new FormData(event.target).get('unit').trim(),next=[...customUnits];if(!validUnit(name)){toast('Введите обозначение до 30 символов');return;}if(old!==undefined)next[index]=name;else next.push(name);if(!validCustomUnits(next)){toast('Такая единица уже есть или достигнут предел');return;}const previousUnits=customUnits,previousOverrides=unitOverrides;customUnits=next;if(old!==undefined&&old!==name){const updated={...unitOverrides};for(const work of [...catalog,...customCatalog])if((unitOverrides[work.id]??work.unit)===old)updated[work.id]=name;unitOverrides=updated;}const button=event.target.querySelector('[type=submit]');button.disabled=true;try{await saveState();$('#dialog').close();render();toast('Единица сохранена');}catch(error){customUnits=previousUnits;unitOverrides=previousOverrides;button.disabled=false;toast('Не удалось сохранить единицу');}};}
function deleteUnit(index){const unit=customUnits[index];if(unit===undefined)return;confirmDialog('Удалить единицу?',`«${unit}» исчезнет из списка. В существующих сметах и работах обозначение сохранится.`,async()=>{const previous=customUnits;customUnits=customUnits.filter((_,i)=>i!==index);try{await saveState();render();toast('Единица удалена');}catch(error){customUnits=previous;throw error;}});}
function settingsView(){if(nativeApp)return nativeSettingsView();return `<div class="heading"><div><p class="eyebrow">Всегда под рукой</p><h1>Настройки</h1><p class="sub">Ваши сметы — на телефоне и компьютере.</p></div></div><div class="settings-grid">${appearanceView()}${defaultSectionSettingsView()}${unitSettingsView()}<section class="panel"><h3>Синхронизация</h3><p>${localOnly?'Сейчас приложение работает только на этом компьютере. Облачная публикация отложена по вашему выбору, обмен с телефоном пока не подключён.':'На обоих устройствах откройте этот адрес и войдите в один и тот же аккаунт ChatGPT. При подключении к интернету изменения передаются автоматически.'}</p><div class="status-box"><span data-sync-text>${esc(syncText)}</span><br><span class="small">${localOnly?'Локальные данные хранятся в браузере':'Неотправленных изменений: '+pending.size}</span></div><button class="button primary" data-action="sync">${icon('sync')}Синхронизировать сейчас</button><p>Если одну смету одновременно изменили без связи, обе версии сохранятся. Вы сможете выбрать версию или оставить их отдельными сметами.</p></section><section class="panel"><h3>Приложение на Android</h3><p>${localOnly?'Установка на телефон станет доступна после размещения приложения по защищённому HTTPS-адресу. Адрес localhost работает только на этом ПК.':'Откройте этот адрес в Chrome на телефоне. В меню браузера выберите «Установить приложение» или «Добавить на главный экран».'}</p><button class="button tonal" data-action="install">${icon('download')}Установить приложение</button><p>После первого открытия с интернетом приложение доступно офлайн. Это устанавливаемое веб-приложение (PWA), отдельный APK не требуется.</p><div class="status-box">${'serviceWorker' in navigator?'Офлайн-режим поддерживается браузером':'Браузер не поддерживает офлайн-режим'}<br><span class="small">При очистке данных браузера локальные копии удаляются. Синхронизируйте сметы и сохраняйте резервные копии.</span></div></section><section class="panel"><h3>Резервная копия</h3><p>Скачайте файл с вашими сметами и собственными работами справочника. Его можно восстановить на этом или другом устройстве. При восстановлении существующие версии сохраняются.</p><button class="button tonal" data-action="backup">${icon('download')}Скачать резервную копию</button><button class="button outline" data-action="restore">Восстановить из файла</button><input type="file" id="restore-file" accept="application/json,.json" hidden></section><section class="panel"><h3>О приложении</h3><p>Смета · версия 1.0<br>Водоснабжение, канализация, отопление, котельная и подготовительные работы.</p><p>Оформление в духе Material You: природная палитра, мягкие формы, удобные кнопки и интерфейс, адаптированный под телефон.</p><p>Рубли · Только работы · PDF через печать браузера</p></section></div>`;}
const sectionAnimations=new WeakMap();
function animateSectionBody(panel,closing){const body=panel.querySelector('.section-body');if(!body)return;const old=sectionAnimations.get(body),height=body.hidden?0:body.getBoundingClientRect?.().height||0,opacity=body.hidden?0:Number(getComputedStyle(body).opacity);if(old){old.onfinish=null;old.cancel();}const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;if(reduced||!body.animate){body.hidden=closing;return;}body.hidden=false;const full=body.scrollHeight;const animation=body.animate([{height:height+'px',opacity},{height:(closing?0:full)+'px',opacity:closing?0:1}],{duration:300,easing:'cubic-bezier(.2,.8,.2,1)',fill:'both'});sectionAnimations.set(body,animation);animation.onfinish=()=>{if(sectionAnimations.get(body)!==animation)return;body.hidden=closing;sectionAnimations.delete(body);animation.cancel();};}
function positionBottomIndicator(){const nav=$('.bottom-nav'),button=nav?.querySelector?.('[data-page].active'),wrap=button?.querySelector?.('.icon-wrap');if(!nav?.style||!wrap?.getBoundingClientRect)return;const n=nav.getBoundingClientRect(),r=wrap.getBoundingClientRect();nav.style.setProperty('--indicator-x',(r.left-n.left)+'px');nav.style.setProperty('--indicator-y',(r.top-n.top)+'px');nav.style.setProperty('--indicator-width',r.width+'px');nav.style.setProperty('--indicator-height',r.height+'px');nav.classList.toggle('has-indicator',r.width>0);}
window.addEventListener('resize',positionBottomIndicator);
let objectMediaRevision=0;
const objectListCovers=new Map();
function getObjectCover(object, photos) {
 return photos.find(photo => photo.id === object?.coverPhotoId) ?? photos[0];
}

async function prepareObjectListCover(object){
 const revision=objectMediaRevision;
 const previous=objectListCovers.get(object.id);
 const selection=object.coverPhotoId;
 if(previous?.revision===revision && previous.selection===selection) return previous;
 try{
  const records=await readObjectMediaRecords(db,object.id);
  const photos=records.filter(record=>record.image||record.storageKey).sort((a,b)=>b.created.localeCompare(a.created));
  const cover=getObjectCover(object,photos);
  let image=previous?.id===cover?.id ? previous?.image : undefined;
  let url=image?.src;
  if((cover?.image || cover?.thumbnail) && !image){
   url=URL.createObjectURL(await photoThumbnail(cover));
   image=new Image();
   image.src=url;
   try { await image.decode(); }
   catch { URL.revokeObjectURL(url); return previous; }
  }
  if(revision!==objectMediaRevision || selection!==object.coverPhotoId){
   if(url && url!==previous?.url) URL.revokeObjectURL(url);
   return objectListCovers.get(object.id);
  }
  const current=objectListCovers.get(object.id);
  const entry={id:cover?.id,url,image,revision,selection,photoCount:photos.length,noteCount:records.length-photos.length};
  objectListCovers.set(object.id,entry);
  if(current?.url && current.url!==url) URL.revokeObjectURL(current.url);
  return entry;
 }catch(error){
  console.warn('Не удалось загрузить обложку объекта',error);
  return previous;
 }
}

async function prepareObjectLaunch(){
 if(!objects.length) return;
 const image=new Image();
 image.src='/object-card-art.png';
 const artwork=image.decode().catch(()=>{});
 const queue=[...objects].sort((a,b)=>Date.parse(b.updatedAt)-Date.parse(a.updatedAt));
 await Promise.all([artwork,...Array.from({length:Math.min(3,queue.length)},async ()=>{
  while(queue.length) await prepareObjectListCover(queue.shift());
 })]);
}

const thumbnails=new Map();
async function photoThumbnail(record) {
 if(record.storageKey) return record.thumbnail;
 if(thumbnails.has(record.id)) return thumbnails.get(record.id);
 let bitmap;
 try{
  bitmap=await createImageBitmap(record.image,{resizeWidth:480,resizeQuality:'medium'});
  const canvas=document.createElement('canvas');
  canvas.width=bitmap.width;
  canvas.height=bitmap.height;
  canvas.getContext('2d').drawImage(bitmap,0,0);
  const thumbnail=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.82));
  if(!thumbnail) return record.image;
  if(thumbnails.size>=48) thumbnails.delete(thumbnails.keys().next().value);
  thumbnails.set(record.id,thumbnail);
  return thumbnail;
 }catch{return record.image;}
 finally{bitmap?.close();}
}

async function shareObjectPhoto(blob,title){
    const extensions={'image/png':'png','image/webp':'webp','image/gif':'gif','image/heic':'heic','image/avif':'avif'};
    const file=new File([blob],(title||'Фото').replace(/[\\/:*?"<>|]/g,'_').slice(0,100)+'.'+(extensions[blob.type]||'jpg'),{type:blob.type||'image/jpeg'});
    if(window.SmetaAndroid?.photoShareChunk){
     const id=crypto.randomUUID();
     for(let offset=0;offset<file.size;offset+=262144){
      const bytes=new Uint8Array(await file.slice(offset,offset+262144).arrayBuffer());
      let data='';
      for(let i=0;i<bytes.length;i+=8192) data+=String.fromCharCode(...bytes.subarray(i,i+8192));
      if(!window.SmetaAndroid.photoShareChunk(id,btoa(data),offset===0)) throw new Error('Share write failed');
     }
     if(!window.SmetaAndroid.openPhotoShare(id,file.name,file.type)) throw new Error('Share failed');
    }else if(navigator.canShare?.({files:[file]})){
     await navigator.share({files:[file]});
    }else{
     const url=URL.createObjectURL(file);
     const link=document.createElement('a');
     link.href=url;link.download=file.name;link.click();
     setTimeout(()=>URL.revokeObjectURL(url),1000);
    }
   }
async function uploadObjectCover(object,image){
 if(!image.type.startsWith('image/') || image.size>100*1024*1024) return toast('Выберите изображение до 100 МБ');
 try{
  const id=crypto.randomUUID(),now=new Date().toISOString(),thumbnail=await makeThumbnail(image);
  await saveGalleryPhotos(db,[{image,metadata:{id,objectId:object.id,storageKey:id,nativeFile:hasNativePhotoFiles(),
   mime:image.type,thumbnail,title:image.name||'',description:'',categoryId:'other',created:now,updated:now,takenAt:now}}]);
  objectMediaRevision++;
  await saveObjectRecord(objects,object,{...object,coverPhotoId:id},saveState);
  if(page==='objects' && objectSelected===object.id)render();
 }catch{toast('Не удалось сохранить обложку');}
}
async function saveObjectProfile(object,draft){
 const {area,floors,baths,points,paidAmount,contacts,accessTags,engineeringSystems,...fields}=draft;
 const parseOptionalInt=v=>(v===undefined||v===''||v===null)?null:Math.max(0,Math.round(Number(v)));
 const parsedPaid=paidAmount===undefined?object.paidAmount:(paidAmount===''?null:Number(paidAmount));
 const nextContacts=Array.isArray(contacts)?contacts.map(c=>({
  id:String(c.id||crypto.randomUUID()),
  name:String(c.name||'').trim(),
  role:String(c.role||'Заказчик').trim()||'Заказчик',
  phone:normalizeCustomerPhone(c.phone||'')
 })).filter(c=>c.name||c.phone):object.contacts;
 const primaryCustomer=Array.isArray(nextContacts)?nextContacts.find(c=>c.role==='Заказчик')||nextContacts[0]:null;
 const primaryForeman=Array.isArray(nextContacts)?nextContacts.find(c=>c.role==='Прораб'):null;
 const cleanTags=arr=>Array.isArray(arr)?[...new Set(arr.map(s=>String(s).trim()).filter(Boolean))].slice(0,20):undefined;
 const next={...object,...Object.fromEntries(Object.entries(fields).map(([key,value])=>[key,typeof value==='string'?value.trim():value])),
  customerPhone:normalizeCustomerPhone(primaryCustomer?primaryCustomer.phone:fields.customerPhone),
  ...(primaryCustomer?{customer:primaryCustomer.name}:{}),
  ...(primaryForeman?{foremanName:primaryForeman.name,foremanPhone:primaryForeman.phone}:(fields.foremanPhone!==undefined?{foremanPhone:normalizeCustomerPhone(fields.foremanPhone)}:{})),
  ...(nextContacts!==undefined?{contacts:nextContacts}:{}),
  ...(accessTags!==undefined?{accessTags:cleanTags(accessTags)}:{}),
  ...(engineeringSystems!==undefined?{engineeringSystems:cleanTags(engineeringSystems)}:{}),
  area:area===''||area===null||area===undefined?null:Number(area),
  ...(floors!==undefined?{floors:parseOptionalInt(floors)}:{}),
  ...(baths!==undefined?{baths:parseOptionalInt(baths)}:{}),
  ...(points!==undefined?{points:parseOptionalInt(points)}:{}),
  ...(parsedPaid!==undefined?{paidAmount:parsedPaid}:{})};
 if(!next.title) throw new Error('Введите название объекта');
 if(!validObject(next) || (next.area!=null && next.area>100000000)) throw new Error('Проверьте данные объекта');
 const norm=v=>(v===undefined||v===''||v===null)?null:v;
 const changed=Object.keys(draft).some(key=>JSON.stringify(norm(object[key]))!==JSON.stringify(norm(next[key])));
 if(!changed)return structuredClone(object);
 recordObjectChange(next,'Обновлён паспорт объекта');
 await saveObjectRecord(objects,object,next,saveState);
 Object.assign(object,next);
 objects[objects.indexOf(next)]=object;
 return structuredClone(object);
}
async function saveObjectPayment(object,amount){
 const parsed=amount===null||amount===''?null:Number(amount);
 if(parsed!==null&&(!Number.isFinite(parsed)||parsed<0||parsed>1e9))return toast('Проверьте сумму оплаты');
 const next={...object,paidAmount:parsed};
 recordObjectChange(next,'Обновлена оплата по объекту');
 try{
  await saveObjectRecord(objects,object,next,saveState);
  Object.assign(object,next);
  render();
  toast('Оплата сохранена');
 }catch{toast('Не удалось сохранить оплату');}
}
async function createLinkedEstimate(object){
 const e={id:crypto.randomUUID(),title:object.title,customer:object.customer||'',customerPhone:object.customerPhone||'',
  address:object.address||'',status:'',note:'',lines:[],sectionOrder:orderedDefaultSections()};
 try{
  await commit(e,[]);
  const next={...object,estimateIds:[...new Set([...object.estimateIds,e.id])]};
  recordObjectChange(next,'Создана и привязана смета');
  await saveObjectRecord(objects,object,next,saveState);
  navigateObject({page:'estimates',objectId:object.id,estimateId:e.id});
  scheduleSync();
 }catch{toast('Не удалось создать смету для объекта');}
}
async function unlinkObjectEstimate(object,id){
 const next={...object,estimateIds:object.estimateIds.filter(value=>value!==id)};
 recordObjectChange(next,'Смета отвязана');
 try{await saveObjectRecord(objects,object,next,saveState);render();}
 catch{toast('Не удалось отвязать смету');}
}
function objectWorkspaceState(object){
 const icons=(...names)=>Object.fromEntries(names.map(name=>[name,icon(name)]));
 const cachedCover=id=>objectListCovers.get(id)?.url||'';
 const cover=async id=>{
  const item=objects.find(candidate=>candidate.id===id);
  return item?(await prepareObjectListCover(item))?.url||'':'';
 };
 const confirmRemove=(title,remove)=>confirmDialog(title,'',remove,{label:'Удалить',danger:true});
 const state={screen:object?objectScreen:'list',objectId:object?.id,leave:backFromObject,backIcon:icon('back'),config:{}};
 if(!object){
  state.config.list={
   remove:async id=>{
    const index=objects.findIndex(object=>object.id===id);
    if(index<0)return;
    const [object]=objects.splice(index,1);
    try{await saveState();render();}
    catch(error){objects.splice(index,0,object);throw error;}
   },
   confirmRemove:(remove)=>confirmDialog('Удалить объект?','Связанные сметы останутся в списке смет.',remove,{label:'Удалить',danger:true}),
   editIcon:icon('edit'),trashIcon:icon('close'),
   objects:objects.slice(),initialQuery:objectListQuery,matches:searchMatches,
   summaries:Object.fromEntries(objects.map(o=>{
    const est=linkedEstimates(o);
    const estTotal=Math.round(est.reduce((sum,{data:e})=>sum+total(e),0)*100)/100;
    const cachedInfo=objectListCovers.get(o.id);
    return [o.id,{estimatesTotal:estTotal,estimatesCount:est.length,paidAmount:o.paidAmount??0,photoCount:cachedInfo?.photoCount??0}];
   })),
   icons:{...icons('plus','search','location','user','phone','home','close','arrow'),sort:sortIcon},cover,cachedCover,
   change:value=>{objectListQuery=value;},
   open:id=>{objectListScroll=getScrollY();navigateObject({page:'objects',objectId:id,section:'home'});},
   create:createObjectFromList,
   notify:toast
  };
  return state;
 }
 const cached=objectListCovers.get(object.id);
 const estimates=linkedEstimates(object);
 const estimatesSum=Math.round(estimates.reduce((sum,{data:e})=>sum+total(e),0)*100)/100;
 const paidAmount=object.paidAmount??0;
 state.config={
  home:{object:structuredClone(object),db,objectId:object.id,title:object.title,address:object.address||'',status:object.status,
   estimateCount:estimates.length,
   estimates:estimates.map(({data:e})=>({id:e.id,title:e.title,
    subtitle:e.lines.length+' поз.'+(estimateWorkSections(e).length?' · '+estimateWorkSections(e).slice(0,2).join(', '):''),
    total:money(total(e)),rawTotal:total(e)})),
   estimatesTotal:money(estimatesSum),estimatesRawTotal:estimatesSum,
   paidAmount,paidFormatted:money(paidAmount),remainingFormatted:money(Math.max(0,estimatesSum-paidAmount)),
   links:Object.entries(objectScreenLabels).map(([screen,label])=>({screen,label})),
   pinIcon:icon('location'),statusIcon:icon('check'),onNavigate:openObjectScreen,
   onOpenEstimate:id=>navigateObject({page:'estimates',objectId:object.id,estimateId:id}),
   onAttachEstimate:attachEstimateDialog,
   onCreateEstimate:()=>createLinkedEstimate(object),
   cover:cached?.url||'',photoCount:cached?.photoCount??0,noteCount:cached?.noteCount??0,
   icons:icons('location','phone','key','plus','edit','home','arrow','camera','check','copy','file','user'),
   editIcon:icon('edit'),homeIcon:icon('home'),uploadCover:file=>uploadObjectCover(object,file),
   onCopy:copyTextToClipboard,onNotify:toast,
   onSaveNote:async note=>{await saveObjectNote(db,object.id,note);objectMediaRevision++;},
   onUpdatePayment:amount=>saveObjectPayment(object,amount)},
  info:{object:structuredClone(object),statuses:['Замер','В работе','Пауза','Завершён'],types:objectTypes,
   icons:icons('back','edit','building','location','user','phone','area','file','key','copy','arrow','camera','share','plus','trash'),
   initialCover:cachedCover(object.id),cover:()=>cover(object.id),uploadCover:file=>uploadObjectCover(object,file),
   leave:backFromObject,save:draft=>saveObjectProfile(object,draft),
   onCopy:copyTextToClipboard,onNotify:toast,
   onStatusChange:async status=>{await updateObjectField('status',status,{keepView:false,objectId:object.id});}},
  notes:{title:object.title,icons:{...icons('back','search','plus','pin','trash','close','check','share'),sort:sortIcon},leave:backFromObject,
   onCopy:copyTextToClipboard,
   load:async()=> (await readObjectMediaRecords(db,object.id)).filter(record=>!record.image&&!record.storageKey),
   save:async note=>{await saveObjectNote(db,object.id,note);objectMediaRevision++;},
   undoToast,
   remove:async id=>{await deleteObjectNote(db,id);objectMediaRevision++;},
   confirm:remove=>confirmRemove('Удалить заметку?',remove)},
  photos:{db,object,icons:icons('photo','folder','plus','search','gear','back','arrow','camera','edit','share','trash','close','grip','check','home'),
   sortIcon,confirmDelete:remove=>confirmRemove('Удалить фотографию?',remove),
   undoToast,
   confirmCategoryDelete:remove=>confirmDialog('Удалить категорию?','Снимки останутся в разделе «Все фотографии».',remove,{label:'Удалить',danger:true}),
   chooseSort:(value,select)=>openSortDialog([['date','По дате добавления','Сначала новые'],['name','По названию','От А до Я']],
    value,'Порядок фотографий',next=>{select(next);$('#dialog').close();}),
   changed:()=>{objectMediaRevision++;},leave:backFromObject,share:shareObjectPhoto,
   onSetCover:async photoId=>{
    const next={...object,coverPhotoId:photoId};
    await saveObjectRecord(objects,object,next,saveState);
    objectMediaRevision++;
    toast('Обложка объекта обновлена');
    render();
   }},
  estimates:{estimates:estimates.map(({data:e,conflict})=>({id:e.id,title:e.title,
    subtitle:(e.customer||'Заказчик не указан')+' · '+e.lines.length+' позиций',total:money(total(e)),conflict})),
   icons:icons('file','plus','arrow','close'),onAttach:attachEstimateDialog,onCreate:()=>createLinkedEstimate(object),
   onOpen:id=>navigateObject({page:'estimates',objectId:object.id,estimateId:id}),
   onUnlink:id=>unlinkObjectEstimate(object,id)}
 };
 return state;
}
async function toggleWorkCondition(id,value){
 const estimateId=selected;
 let conditionChanged=false;
 const saved=await edit(e=>{
  const line=e.lines.find(x=>x.id===id);
  if(!line)return;
  const work=allCatalog().find(w=>w.id===line.catalogId);
  if(line.conditionId===value){
   line.conditionId='';
   line.conditionName='';
   if(work)line.price=work.price;
   conditionChanged=true;
   return;
  }
  const condition=work?.conditions.find(c=>c.id===value);
  if(!condition)return;
  line.conditionId=condition.id;
  line.conditionName=condition.name;
  line.price=condition.price;
  conditionChanged=true;
 });
 if(saved&&conditionChanged&&selected===estimateId)highlightEditedTotal(id,value);
}
function bind(){bindHomeSettingsTouch();bindCatalogSwipe();bindEstimateSectionDrag();bindDefaultSectionOrder();bindUnitSettings();document.querySelectorAll('[data-toggle-section]').forEach(button=>button.onclick=()=>{const name=button.dataset.toggleSection,panel=button.closest('[data-estimate-section-panel]');if(!panel||!selected)return;let collapsed=collapsedEstimateSections.get(selected);if(!collapsed){collapsed=new Set();collapsedEstimateSections.set(selected,collapsed);}const closing=!collapsed.has(name);if(closing)collapsed.add(name);else collapsed.delete(name);panel.classList.toggle('is-collapsed',closing);panel.querySelectorAll('.total-highlight').forEach(clearTotalHighlight);animateSectionBody(panel,closing);const headerAdd=panel.querySelector('.section-controls [data-add-section]');if(headerAdd){headerAdd.hidden=panel.dataset.sectionEmpty==='true';headerAdd.disabled=closing;headerAdd.setAttribute('aria-hidden',String(closing));}button.setAttribute('aria-expanded',String(!closing));button.setAttribute('aria-label',(closing?'Развернуть':'Свернуть')+' раздел '+name);button.title=(closing?'Развернуть':'Свернуть')+' раздел';});document.querySelectorAll('[data-remove-detail]').forEach(b=>b.onclick=()=>removeObjectDetail(b.dataset.removeDetail));bindSectionRemoval();document.querySelectorAll('[data-theme-mode]').forEach(b=>b.onclick=()=>changeAppearance('mode',b.dataset.themeMode));document.querySelectorAll('[data-theme-accent]').forEach(b=>b.onclick=()=>changeAppearance('accent',b.dataset.themeAccent));document.querySelectorAll('[data-work-pin]').forEach(b=>b.onclick=()=>toggleCatalogPin(b.dataset.workPin));document.querySelectorAll('[data-unit]').forEach(input=>input.onchange=()=>edit(e=>e.lines.find(x=>x.id===input.dataset.unit).unit=input.value));bindCatalogDrag();bindUnassignedWorkHold();bindCatalogPinHold();document.querySelector('[data-catalog-delete-toggle]')&&(document.querySelector('[data-catalog-delete-toggle]').onclick=()=>{if(catalogDeleteMode){exitCatalogDeleteMode();return;}catalogDeleteMode=true;skipCatalogAnim=true;render();});document.querySelectorAll('[data-catalog-open]').forEach(el=>el.onclick=()=>{if(catalogDeleteMode){exitCatalogDeleteMode();return;}if(Date.now()<catalogHoldUntil)return;catalogPriceDialog(el.dataset.catalogOpen);});document.querySelectorAll('[data-work-delete]').forEach(b=>b.onclick=()=>deleteCatalogWork(b.dataset.workDelete));document.querySelectorAll('[data-work-price]').forEach(b=>b.onclick=()=>catalogPriceDialog(b.dataset.workPrice));document.querySelectorAll('[data-delete-estimate]').forEach(b=>b.onclick=()=>deleteEstimate(b.dataset.deleteEstimate));document.querySelectorAll('[data-home-object]').forEach(b=>b.onclick=()=>navigateObject({page:'objects',objectId:b.dataset.homeObject,section:'home'}));document.querySelectorAll('[data-home-estimate]').forEach(el=>{el.onclick=e=>{if(e.target.closest('button'))return;openEstimateCard(el.dataset.homeEstimate);};el.onkeydown=e=>{if((e.key==='Enter'||e.key===' ')&&!e.target.closest('button')){e.preventDefault();openEstimateCard(el.dataset.homeEstimate);}};});document.querySelectorAll('[data-home-estimate-section]').forEach(b=>b.onclick=e=>{e.stopPropagation();openEstimateCard(b.dataset.homeEstimateId,b.dataset.homeEstimateSection);});document.querySelectorAll('[data-home-copy-phone]').forEach(b=>b.onclick=e=>{e.stopPropagation();copyTextToClipboard(b.dataset.homeCopyPhone);});document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>navigatePage(b.dataset.page));document.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>action(b.dataset.action));document.querySelectorAll('[data-quick-estimate-section]').forEach(b=>b.onclick=async()=>{const name=b.dataset.quickEstimateSection,current=active();if(!current||current.conflict||!name)return;b.disabled=true;try{const data=structuredClone(current.data);data.workSections=[...new Set([...(data.workSections||[]),name])];await commit(data,current.heads.map(h=>h.id));section=name;editorActiveSection=name;render();scheduleSync();}catch{b.disabled=false;toast('Не удалось добавить раздел');}});document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{if(page==='objects')page='estimates';selected=b.dataset.open;section=sections[0];editorActiveSection='';editorSearchQuery='';editorDetailsOpen=false;render();window.scrollTo(0,0);});document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{if(Date.now()<sectionHoldUntil)return;sectionDeleteMode=null;filter=b.dataset.filter;skipCatalogAnim=true;catalogChipsAutoScroll=true;render();});document.querySelectorAll('[data-section]').forEach(b=>b.onclick=()=>{section=b.dataset.section;render();});if($('#search'))$('#search').oninput=e=>{const pos=e.target.selectionStart;query=e.target.value;render();$('#search').focus();$('#search').setSelectionRange(pos,pos);};document.querySelectorAll('[data-field]').forEach(i=>{if(i.dataset.field==='customerPhone')i.onfocus=()=>{if(!i.value){i.value='+7 ';i.setSelectionRange(i.value.length,i.value.length);}};i.onchange=()=>{if(i.dataset.field==='title'&&!i.value.trim()){toast('Введите название объекта');i.value=active().data.title;return;}const value=i.dataset.field==='customerPhone'?normalizeCustomerPhone(i.value):i.value.trim();if(i.dataset.field==='customerPhone')i.value=value;edit(e=>e[i.dataset.field]=value);};});for(const field of ['qty','price'])document.querySelectorAll(`[data-${field}]`).forEach(i=>i.onchange=async()=>{const n=Number(i.value),max=field==='qty'?1e7:1e9;if(i.value===''||!Number.isFinite(n)||n<0||n>max){toast('Введите положительное число или ноль');render();return;}const estimateId=selected,id=i.dataset[field];let amountChanged=false;const saved=await edit(e=>{const line=e.lines.find(x=>x.id===id),before=money(lineTotal(line));line[field]=n;amountChanged=before!==money(lineTotal(line));});if(saved&&amountChanged&&selected===estimateId)highlightEditedTotal(id);});document.querySelectorAll('[data-line-edit]').forEach(b=>b.onclick=()=>customWork(active().data.lines.find(x=>x.id===b.dataset.lineEdit)));document.querySelectorAll('[data-version]').forEach(b=>b.onclick=()=>versionDialog(b.dataset.version));if($('#restore-file'))$('#restore-file').onchange=restore;}
async function commit(data,parents){const r=revision({...data,updated:new Date().toISOString()},parents),linkedObject=objects.find(o=>o.estimateIds?.includes(data.id)),previousObjectUpdate=linkedObject?.updatedAt,previousObjectHistory=linkedObject?structuredClone(linkedObject.history||[]):null;revs.push(r);pending.add(r.id);if(linkedObject)recordObjectChange(linkedObject,`Изменена смета «${data.title}»`,r.at);try{await saveState();}catch(err){revs=revs.filter(x=>x.id!==r.id);pending.delete(r.id);if(linkedObject){linkedObject.updatedAt=previousObjectUpdate;linkedObject.history=previousObjectHistory;}toast('Не удалось сохранить. Проверьте свободное место на устройстве.');throw err;}return r;}
function clearTotalHighlight(element){
 element.classList.remove('total-highlight','total-highlight-delayed');
 element.removeEventListener('animationend',finishTotalHighlight);
}
function finishTotalHighlight(event){
 if(event.target===event.currentTarget&&event.animationName==='estimate-total-bounce')clearTotalHighlight(event.currentTarget);
}
function animateTotalHighlight(element,delayed=false){
 if(!element||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 element.addEventListener('animationend',finishTotalHighlight);
 element.classList.add('total-highlight');
 if(delayed)element.classList.add('total-highlight-delayed');
}
function highlightEditedTotal(id,conditionValue){
 const row=document.querySelector(`[data-qty="${CSS.escape(id)}"]`)?.closest('.work-row');
 if(!row)return;
 if(conditionValue!==undefined){
  animateTotalHighlight(row.querySelector(`.work-condition-chip[data-condition-value="${CSS.escape(conditionValue)}"]`));
 }
 animateTotalHighlight(row.querySelector('.work-sum'));
 animateTotalHighlight(row.closest('.estimate-section')?.querySelector('.section-total strong'),true);
}
async function edit(fn){try{const a=active();if(a.conflict){toast('Сначала выберите версию сметы');return;}const e=structuredClone(a.data);fn(e);await commit(e,a.heads.map(x=>x.id));render();scheduleSync();return true;}catch(e){console.error(e);}}
let syncTimer;function scheduleSync(){if(localOnly){syncText=nativeApp?'Сохранено на телефоне':'Сохранено на ПК · без облака';syncLabel();return;}clearTimeout(syncTimer);syncText=navigator.onLine?'Есть изменения · отправляем…':'Офлайн · сохранено на устройстве';syncLabel();syncTimer=setTimeout(sync,1500);}
async function action(a){try{if(a==='home-month'){homeMonthDialog();return;}if(a==='check-updates'){window.SmetaAndroid?.checkUpdates?.();return;}if(a==='configure-updates'){window.SmetaAndroid?.configureUpdates?.();return;}if(a==='estimate-sort'){estimateSortDialog();return;}if(a==='scroll-top'){window.scrollTo({top:0,behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});return;}if(a==='object-detail-add'){objectDetailDialog();return;}if(a==='estimate-section-add'){estimateSectionDialog();return;}if(a==='section-add'){sectionDialog();return;}if(a==='catalog-add'){catalogWorkDialog();return;}if(a==='new'){newDialog();return;}if(a==='sync'){await sync(true);return;}if(a==='back'){returningToScreen=true;const current=active()?.data;if(current?.parentEstimateId)selected=current.parentEstimateId;else if(objectSelected){selected=null;page='objects';}else selected=null;render();window.scrollTo(0,0);return;}if(a==='extra-open'){const parent=active();if(!parent||parent.conflict){toast('Сначала выберите версию сметы');return;}let extra=all().find(x=>x.data.parentEstimateId===parent.data.id&&!x.data.deleted);if(!extra){const data={id:crypto.randomUUID(),parentEstimateId:parent.data.id,title:parent.data.title,customer:parent.data.customer,address:parent.data.address||'',status:'',note:'',lines:[]};await commit(data,[]);extra={data};scheduleSync();}selected=extra.data.id;render();window.scrollTo(0,0);return;}if(a==='add'){pickDialog();return;}if(a==='add-from-catalog'){pickDialog(true);return;}if(a==='duplicate'){const e=structuredClone(active().data);e.id=crypto.randomUUID();e.title+=' — копия';e.status='Черновик';await commit(e,[]);selected=e.id;render();scheduleSync();return;}if(a==='print'){printEstimate();return;}if(a==='share-pdf'){shareEstimate();return;}if(a==='delete-estimate'){deleteEstimate(selected);return;}if(a==='backup'){download(JSON.stringify({format:'smeta-backup-v1',revisions:revs,customCatalog,customSections,deletedSections,priceOverrides,nameOverrides,sectionOverrides,conditionOverrides,unitOverrides,customUnits,defaultSectionOrder,catalogOrder,pinnedCatalog,estimateOrder,deletedCatalog:[...deletedCatalog],objects},null,2),'smeta-backup-'+new Date().toISOString().slice(0,10)+'.json','application/json');return;}if(a==='restore'){$('#restore-file').click();return;}if(a==='install'){if(installEvent){await installEvent.prompt();await installEvent.userChoice;installEvent=null;}else toast('В Chrome: меню ⋮ → «Установить приложение» или «Добавить на главный экран»');return;}if(a==='keep-both'){const a=active();for(const h of a.heads.slice(1)){const copy=structuredClone(h.data);copy.id=crypto.randomUUID();copy.title+=' — другая версия';await commit(copy,[]);}await commit(a.heads[0].data,a.heads.map(x=>x.id));render();scheduleSync();toast('Версии сохранены отдельными сметами');}}catch(e){toast('Не удалось выполнить действие: '+e.message);}}
let dialogScrollY=null;
function lockDialogScroll(){if(dialogScrollY!==null)return;dialogScrollY=window.scrollY;document.documentElement.classList.add('modal-open');Object.assign(document.body.style,{position:'fixed',top:`-${dialogScrollY}px`,left:'0',right:'0',width:'100%'});}
function unlockDialogScroll(){if(dialogScrollY===null)return;const scroll=dialogScrollY;dialogScrollY=null;document.documentElement.classList.remove('modal-open');for(const property of ['position','top','left','right','width'])document.body.style.removeProperty(property);window.scrollTo(0,scroll);}
function showDialog(title,body,footer=''){const d=$('#dialog');d.innerHTML=`<div class="dialog-head"><h2>${title}</h2><button class="round" id="close-dialog" aria-label="Закрыть">${icon('close')}</button></div><div class="dialog-body">${body}</div>${footer}`;$('#close-dialog').onclick=()=>d.close();d.onclose=unlockDialogScroll;if(!d.open){lockDialogScroll();try{d.showModal();}catch(error){unlockDialogScroll();throw error;}}}
function openSortDialog(choices,current,label,onSelect,title='Сортировка'){
 showDialog(title,`<div class="estimate-sort-options" role="radiogroup" aria-label="${esc(label)}">${choices.map(([value,optionTitle,description])=>`<button type="button" class="estimate-sort-option ${current===value?'selected':''}" role="radio" aria-checked="${current===value}" data-sort-value="${esc(value)}"><span><strong>${esc(optionTitle)}</strong><small>${esc(description)}</small></span><span class="sort-radio" aria-hidden="true"></span></button>`).join('')}</div>`);
 $('#dialog').querySelectorAll('[data-sort-value]').forEach(button=>button.onclick=()=>onSelect(button.dataset.sortValue));
}
function homeMonthDialog(){
 const dates=estimateCreationDates(revs);
 const mainEstimates=all().filter(x=>!x.data.deleted&&!x.data.parentEstimateId);
 const grouped=new Map();
 for(const item of mainEstimates){
  const key=monthKey(dates.get(item.data.id)||item.data.updated||Date.now());
  const bucket=grouped.get(key)||{count:0,sum:0};
  bucket.count++;
  bucket.sum+=total(item.data);
  grouped.set(key,bucket);
 }
 const currentKey=monthKey(Date.now());
 if(!grouped.has(currentKey))grouped.set(currentKey,{count:0,sum:0});
 const keys=[...grouped.keys()].sort((a,b)=>b.localeCompare(a));
 const allSum=mainEstimates.reduce((sum,item)=>sum+total(item.data),0);
 const choices=[
  ['all','За всё время',`${mainEstimates.length} ${ruPlural(mainEstimates.length,'смета','сметы','смет')} · ${money(allSum)}`],
  ...keys.map(k=>{
   const {count,sum}=grouped.get(k);
   return [k,formatMonthPill(k,true),`${count} ${ruPlural(count,'смета','сметы','смет')} · ${money(sum)}`];
  })
 ];
 openSortDialog(choices,homeSelectedMonth,'Период расчёта',value=>{homeSelectedMonth=value;$('#dialog').close();render();},'Период расчёта');
}
function estimateSortDialog(){
 openSortDialog([['created','По дате создания','Сначала новые'],['name','По алфавиту','От А до Я'],['total','По стоимости','Сначала дорогие'],['manual','Вручную','Перетаскивайте карточки']],estimateSort,'Порядок смет',async value=>{
  const previous=estimateSort;
  estimateSort=value;
  try{await saveState();$('#dialog').close();render();}
  catch{estimateSort=previous;toast('Не удалось сохранить сортировку');}
 });
}
function newDialog(){showDialog('Новая смета',`<form id="new-form"><div class="dialog-body"><label>Название объекта<input name="title" placeholder="Например, частный дом" required maxlength="200"></label><label>Адрес объекта<input name="address" placeholder="Город, улица, дом" maxlength="500"></label><label>Заказчик<input name="customer" placeholder="Имя или компания" maxlength="200"></label><label>Телефон заказчика<input name="customerPhone" type="tel" autocomplete="tel" placeholder="+7 (___) ___-__-__" maxlength="50"></label></div><div class="dialog-actions"><button class="button primary" type="submit">Создать смету ${icon('arrow')}</button></div></form>`);$('#new-form').onsubmit=async ev=>{ev.preventDefault();const f=new FormData(ev.target),title=f.get('title').trim();if(!title)return;const address=(f.get('address')||'').toString().trim(),customerPhone=normalizeCustomerPhone(f.get('customerPhone'));try{const e={id:crypto.randomUUID(),title,customer:(f.get('customer')||'').toString().trim(),address,customerPhone,detailsFields:[...(address?['address']:[]),...(customerPhone?['customerPhone']:[])],status:'',note:'',lines:[],sectionOrder:orderedDefaultSections()};await commit(e,[]);selected=e.id;page='estimates';section=sections[0];$('#dialog').close();render();scheduleSync();}catch{toast('Не удалось сохранить смету');}};}
function nativeSettingsView(){return `<div class="heading"><div><p class="eyebrow">Всегда под рукой</p><h1>Настройки</h1><p class="sub">Смета для Android · версия ${esc(window.SmetaAndroid.appVersion?.() || '1.0.5')}</p></div></div><div class="settings-grid">${appearanceView()}${defaultSectionSettingsView()}${unitSettingsView()}${window.SmetaAndroid.checkUpdates?`<section class="panel"><h3>Обновления</h3><button class="button tonal" data-action="check-updates">Проверить обновления</button></section>`:''}<section class="panel"><h3>Данные на телефоне</h3><p>Сметы, справочник, свои разделы и расценки сохраняются в приложении. Интернет для работы не требуется.</p><div class="status-box">Облачная синхронизация пока не подключена.<br><span class="small">Для переноса с компьютера сохраните резервную копию в Windows-версии и восстановите её здесь.</span></div></section><section class="panel"><h3>Резервная копия</h3><p>В файл включаются сметы, собственные работы, разделы, названия, расценки и порядок позиций.</p><button class="button tonal" data-action="backup">${icon('download')}Сохранить резервную копию</button><button class="button outline" data-action="restore">Восстановить из файла</button><input type="file" id="restore-file" accept="application/json,.json" hidden><p>При удалении приложения его локальные данные удаляются. Сохраняйте резервные копии в папку на телефоне.</p></section><section class="panel"><h3>PDF для заказчика</h3><p>В смете нажмите PDF, затем выберите папку и подтвердите сохранение файла. Разделы, нумерация, суммы и примечания об ориентировочном объёме включаются в документ.</p></section><section class="panel"><h3>Обновления</h3><p>Устанавливайте новую версию APK поверх текущей, чтобы сохранить данные. Перед обновлением сохраните резервную копию.</p><p>Смета · Инженерные работы<br>Офлайн-приложение для Android</p></section></div>`;}
function validEstimateOrder(ids){return Array.isArray(ids)&&ids.length<=10000&&ids.every(id=>typeof id==='string'&&id.length>0&&id.length<=200)&&new Set(ids).size===ids.length;}
let savingEstimateOrder=false;
function bindEstimateDrag(list){const cards=()=>[...list.querySelectorAll('[data-estimate-id]')];let drag=null,frame=0,suppressClick=false;const animations=new Map(),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const blockClick=e=>{if(suppressClick){e.preventDefault();e.stopImmediatePropagation();}};
 list.addEventListener('click',blockClick,true);
 const move=()=>{if(!drag?.started)return;drag.ghost.style.transform=`translate3d(${drag.x-drag.offsetX}px,${drag.y-drag.offsetY}px,0) scale(1.025) rotate(-.5deg)`;const hit=document.elementFromPoint(drag.x,drag.y),target=hit?.closest('[data-estimate-id]');let before;if(target&&list.contains(target)&&target!==drag.card){const columns=getComputedStyle(list).gridTemplateColumns.split(' ').length;const bounds=list.getBoundingClientRect();const after=columns===1?drag.y>bounds.top+target.offsetTop+target.offsetHeight/2:drag.x>bounds.left+target.offsetLeft+target.offsetWidth/2;before=after?target.nextElementSibling:target;}else if(hit?.closest('.new-card'))before=list.querySelector('.new-card');else return;if(before===drag.card||drag.card.nextElementSibling===before)return;const other=cards().filter(c=>c!==drag.card),old=new Map(other.map(c=>[c,c.getBoundingClientRect()]));for(const a of animations.values())a.cancel();animations.clear();list.insertBefore(drag.card,before);if(!reduced)for(const card of other){const rect=card.getBoundingClientRect(),prior=old.get(card),dx=prior.left-rect.left,dy=prior.top-rect.top;if(Math.abs(dx)+Math.abs(dy)>1)animations.set(card,card.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:'translate(0,0)'}],{duration:240,easing:'cubic-bezier(.2,.8,.2,1)'}));}};
 const tick=()=>{if(!drag?.started)return;const speed=drag.y<75?-Math.ceil((75-drag.y)/5):drag.y>innerHeight-75?Math.ceil((drag.y-innerHeight+75)/5):0;if(speed){scrollBy(0,speed);move();}frame=requestAnimationFrame(tick);};
 const pointerMove=e=>{if(!drag||drag.pointerId!==e.pointerId)return;drag.x=e.clientX;drag.y=e.clientY;if(!drag.started&&Math.hypot(drag.x-drag.startX,drag.y-drag.startY)>7){const rect=drag.card.getBoundingClientRect();drag.started=true;suppressClick=true;drag.offsetX=drag.startX-rect.left;drag.offsetY=drag.startY-rect.top;drag.ghost=drag.card.cloneNode(true);drag.ghost.removeAttribute('data-estimate-id');drag.ghost.classList.add('estimate-drag-ghost');drag.ghost.setAttribute('aria-hidden','true');drag.ghost.style.width=rect.width+'px';drag.ghost.style.height=rect.height+'px';document.body.append(drag.ghost);drag.card.classList.add('estimate-placeholder');document.body.classList.add('estimate-dragging');frame=requestAnimationFrame(tick);}move();};
 const cleanup=()=>{document.removeEventListener('pointermove',pointerMove);document.removeEventListener('pointerup',pointerUp);document.removeEventListener('pointercancel',cancel);document.removeEventListener('keydown',escape);cancelAnimationFrame(frame);};
 const finish=async(cancelled=false)=>{if(!drag)return;const current=drag;drag=null;cleanup();if(!current.started)return;savingEstimateOrder=true;try{if(!cancelled&&!reduced){const rect=current.card.getBoundingClientRect();await current.ghost.animate([{transform:current.ghost.style.transform},{transform:`translate3d(${rect.left}px,${rect.top}px,0) scale(1) rotate(0deg)`}],{duration:200,easing:'cubic-bezier(.2,.8,.2,1)',fill:'forwards'}).finished;}}finally{current.ghost.remove();current.card.classList.remove('estimate-placeholder');document.body.classList.remove('estimate-dragging');for(const a of animations.values())a.cancel();animations.clear();setTimeout(()=>{suppressClick=false;},0);}try{const ids=cards().map(c=>c.dataset.estimateId);restoreOrder(current.before);if(cancelled)return;if(ids.join('|')!==current.before.join('|')){const previous=estimateOrder,previousSort=estimateSort;estimateSort='manual';estimateOrder=reorderVisible(all().filter(x=>!x.data.deleted).map(x=>x.data.id),ids);try{await saveState();render();toast('Порядок смет сохранён');}catch{estimateOrder=previous;estimateSort=previousSort;render();toast('Не удалось сохранить порядок смет');}}}finally{savingEstimateOrder=false;}};
 const restoreOrder=ids=>{const items=new Map(cards().map(card=>[card.dataset.estimateId,card]));for(const id of ids){const card=items.get(id);if(card)list.insertBefore(card,list.querySelector('.new-card'));}};
 const pointerUp=()=>finish(),cancel=()=>finish(true),escape=e=>{if(e.key==='Escape'){e.preventDefault();finish(true);}};
 for(const card of cards()){card.ondragstart=e=>e.preventDefault();card.onpointerdown=e=>{if(e.button!==0||e.pointerType==='touch'||savingEstimateOrder||drag||e.target.closest('a,input,select,textarea,label,button:not(.card-title)'))return;e.preventDefault();drag={card,pointerId:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,before:cards().map(c=>c.dataset.estimateId),started:false};document.addEventListener('pointermove',pointerMove);document.addEventListener('pointerup',pointerUp);document.addEventListener('pointercancel',cancel);document.addEventListener('keydown',escape);};}
 return ()=>{
  list.removeEventListener('click',blockClick,true);
  const current=drag;drag=null;cleanup();
  if(current?.started){
   current.ghost.remove();current.card.classList.remove('estimate-placeholder');
   document.body.classList.remove('estimate-dragging');restoreOrder(current.before);
  }
  for(const animation of animations.values())animation.cancel();
  for(const card of cards()){card.ondragstart=null;card.onpointerdown=null;}
 };
}
function validCustomSections(names){return Array.isArray(names)&&names.length<=200&&names.every(validSectionName);}
function validSectionOverrides(value){return value&&typeof value==='object'&&!Array.isArray(value)&&Object.entries(value).length<=10000&&Object.entries(value).every(([id,name])=>validCatalogId(id)&&validSectionName(name));}
function refreshSections(){const names=[...customSections,...customCatalog.map(x=>x.section),...Object.values(sectionOverrides),...revs.flatMap(r=>r.data.lines.map(x=>x.section))];customSections=[...new Set(names.filter(s=>validSectionName(s)&&s!=='Без раздела'&&!defaultSections.includes(s)))];sections=[...new Set([...defaultSections,...customSections])].filter(s=>!deletedSections.includes(s)&&s!=='Без раздела');const hasUnassigned=[...catalog,...customCatalog].some(x=>!deletedCatalog.has(x.id)&&(!((sectionOverrides[x.id]??x.section)||'').trim()||deletedSections.includes(sectionOverrides[x.id]??x.section)||(sectionOverrides[x.id]??x.section)==='Без раздела'));if(hasUnassigned)sections.push('Без раздела');}

function bindSectionRemoval(){document.onpointerdown=e=>{if(sectionDeleteMode&&!e.target.closest('.section-chip-wrap,dialog')){sectionDeleteMode=null;sectionHoldUntil=0;document.querySelectorAll('[data-section-delete],[data-estimate-section-delete]').forEach(b=>b.remove());}};for(const b of document.querySelectorAll('[data-section-hold]')){let timer=null,startX=0,startY=0;const stop=()=>{clearTimeout(timer);timer=null;};b.oncontextmenu=e=>e.preventDefault();b.onpointerdown=e=>{if(e.button!==0)return;startX=e.clientX;startY=e.clientY;timer=setTimeout(()=>{timer=null;sectionHoldUntil=Date.now()+700;sectionDeleteMode=b.dataset.filter||b.dataset.estimateSectionJump;render();},550);};b.onpointermove=e=>{if(Math.hypot(e.clientX-startX,e.clientY-startY)>8)stop();};b.onpointerup=stop;b.onpointercancel=stop;b.onpointerleave=stop;}for(const b of document.querySelectorAll('[data-section-delete]'))b.onclick=()=>deleteSectionDialog(b.dataset.sectionDelete);for(const b of document.querySelectorAll('[data-estimate-section-delete]'))b.onclick=()=>deleteEstimateSectionDialog(b.dataset.estimateSectionDelete);}
function deleteEstimateSectionDialog(name){const count=active()?.data.lines.filter(x=>x.section===name).length||0;showDialog('Удалить раздел из сметы?',`<p class="sub">Раздел «${esc(name)}» будет удалён из этой сметы${count?' вместе с работами ('+count+')':''}. Работы в справочнике сохранятся.</p><div class="dialog-actions"><button class="button outline" id="cancel-estimate-section">Отмена</button><button class="button primary" id="delete-estimate-section">Удалить раздел</button></div>`);$('#cancel-estimate-section').onclick=()=>$('#dialog').close();$('#delete-estimate-section').onclick=async()=>{try{const current=active(),data=structuredClone(current.data),removed=data.lines.map((line,index)=>({line:structuredClone(line),index})).filter(x=>x.line.section===name),hadSection=(data.workSections||[]).includes(name);data.lines=data.lines.filter(x=>x.section!==name);data.workSections=(data.workSections||[]).filter(s=>s!==name);await commit(data,current.heads.map(h=>h.id));sectionDeleteMode=null;$('#dialog').close();render();scheduleSync();undoToast('Раздел удалён',()=>undoEstimateParts(data.id,removed,hadSection?[name]:[]));}catch{toast('Не удалось удалить раздел');}};}
function deleteSectionDialog(name){showDialog('Удалить раздел?',`<p class="sub">Раздел «${esc(name)}» будет удалён из справочника. Работы останутся в «Без раздела». Готовые сметы сохранят свои разделы.</p><div class="dialog-actions"><button class="button outline" id="cancel-section-delete">Отмена</button><button class="button primary" id="confirm-section-delete">Удалить раздел</button></div>`);$('#cancel-section-delete').onclick=()=>$('#dialog').close();$('#confirm-section-delete').onclick=async()=>{const previous=[...deletedSections];deletedSections=[...new Set([...deletedSections,name])];refreshSections();try{await saveState();sectionDeleteMode=null;filter='Все';$('#dialog').close();render();undoToast('Раздел удалён',async()=>{const old=[...deletedSections];deletedSections=deletedSections.filter(s=>s!==name);refreshSections();try{await saveState();render();}catch(error){deletedSections=old;refreshSections();throw error;}});}catch{deletedSections=previous;refreshSections();toast('Не удалось удалить раздел');}};}
function estimateSectionDialog(){const e=active()?.data;if(!e)return;const used=new Set(estimateWorkSections(e)),available=estimateSections(e,sections).filter(s=>sections.includes(s)&&!used.has(s));showDialog('Добавить раздел монтажных работ',available.length?`<div class="pick-list">${available.map(s=>`<button class="pick" data-estimate-section="${esc(s)}"><span>${esc(s)}</span>${icon('plus')}</button>`).join('')}</div>`:'<p class="sub">Все разделы уже добавлены. Новый раздел можно создать в справочнике работ.</p>');document.querySelectorAll('[data-estimate-section]').forEach(b=>b.onclick=async()=>{const name=b.dataset.estimateSection;b.disabled=true;try{const current=active(),data=structuredClone(current.data);data.workSections=[...new Set([...(data.workSections||[]),name])];await commit(data,current.heads.map(h=>h.id));section=name;editorActiveSection=name;$('#dialog').close();render();scheduleSync();}catch{b.disabled=false;toast('Не удалось добавить раздел');}});}
function sectionDialog(){showDialog('Новый раздел',`<form id="section-form"><div class="dialog-body"><label>Название раздела<input name="name" required maxlength="100" placeholder="Например, Автоматика" autofocus></label><p class="small">Раздел появится в справочнике и при составлении смет. В него можно добавлять свои работы.</p></div><div class="dialog-actions"><button class="button primary" type="submit">Добавить раздел</button></div></form>`);$('#section-form').onsubmit=async ev=>{ev.preventDefault();const name=new FormData(ev.target).get('name').trim().replace(/\s+/g,' ');if(!validSectionName(name)){toast('Введите название раздела до 100 символов');return;}const key=s=>s.toLocaleLowerCase('ru-RU').replace(/ё/g,'е');if(key(name)==='все'||sections.some(s=>key(s)===key(name))){toast('Такой раздел уже существует');return;}if(customSections.length>=200){toast('Можно создать не более 200 своих разделов');return;}const button=ev.target.querySelector('[type=submit]');button.disabled=true;const previous=[...customSections],previousDeleted=[...deletedSections];deletedSections=deletedSections.filter(s=>s!==name);customSections.push(name);refreshSections();try{await saveState();filter=name;query='';catalogChipsAutoScroll=true;$('#dialog').close();render();toast('Раздел добавлен');}catch{customSections=previous;deletedSections=previousDeleted;refreshSections();button.disabled=false;toast('Не удалось сохранить раздел. Проверьте свободное место.');}};}
function validCatalogOrder(order){return Array.isArray(order)&&order.length<=10000&&order.every(validCatalogId)&&new Set(order).size===order.length;}
let savingCatalogOrder=false;
async function saveCatalogOrder(ids,focusId){if(savingCatalogOrder)return;savingCatalogOrder=true;const previous=catalogOrder;catalogOrder=reorderVisible(allCatalog().map(x=>x.id),ids);try{await saveState();skipCatalogAnim=true;render();if(focusId)document.querySelector(`[data-catalog-id="${focusId}"] .catalog-drag-handle`)?.focus({preventScroll:true});toast('Порядок работ сохранён');}catch{catalogOrder=previous;skipCatalogAnim=true;render();toast('Не удалось сохранить порядок. Проверьте свободное место.');}finally{savingCatalogOrder=false;}}
function bindEstimateSectionDrag(){
 const container=$('.estimate-sections-list');if(!container)return;const panels=()=>[...container.querySelectorAll(':scope > [data-estimate-section-panel]')];if(panels().length<2)return;
 let drag=null,timer=null,saving=false,frame=0;const reduce=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const clear=()=>{clearTimeout(timer);timer=null;cancelAnimationFrame(frame);document.removeEventListener('touchmove',touchMove);document.removeEventListener('touchend',touchEnd);document.removeEventListener('touchcancel',cancel);document.removeEventListener('mousemove',mouseMove);document.removeEventListener('mouseup',mouseEnd);document.removeEventListener('keydown',escape);};
 const position=()=>{if(!drag?.started)return;const rect=container.getBoundingClientRect(),center=drag.y-drag.offsetY+drag.height/2;drag.ghost.style.transform=`translate3d(${drag.left}px,${drag.y-drag.offsetY}px,0) scale(1.015)`;const others=panels().filter(p=>p!==drag.panel),before=others.find(p=>center<p.getBoundingClientRect().top+p.offsetHeight/2)||null;if(drag.panel.nextElementSibling===before)return;const old=new Map(others.map(p=>[p,p.getBoundingClientRect().top]));container.insertBefore(drag.panel,before);if(!reduce)for(const p of others){const delta=old.get(p)-p.getBoundingClientRect().top;if(Math.abs(delta)>1)p.animate([{transform:`translateY(${delta}px)`},{transform:'translateY(0)'}],{duration:180,easing:'ease-out'});}};
 const tick=()=>{if(!drag?.started)return;const v=drag.y<80?-Math.ceil((80-drag.y)/7):drag.y>innerHeight-100?Math.ceil((drag.y-(innerHeight-100))/7):0;if(v){window.scrollBy(0,v);position();}frame=requestAnimationFrame(tick);};
 const begin=()=>{if(!drag)return;const rect=drag.panel.getBoundingClientRect();drag.started=true;drag.left=rect.left;drag.height=rect.height;drag.offsetY=drag.y-rect.top;drag.ghost=drag.panel.cloneNode(true);drag.ghost.classList.add('estimate-section-ghost');drag.ghost.removeAttribute('data-estimate-section-panel');drag.ghost.setAttribute('aria-hidden','true');drag.ghost.inert=true;drag.ghost.style.width=rect.width+'px';drag.ghost.style.height=rect.height+'px';document.body.append(drag.ghost);drag.panel.classList.add('estimate-section-placeholder');document.body.classList.add('estimate-section-dragging');navigator.vibrate?.(12);position();frame=requestAnimationFrame(tick);};
 const move=(x,y,event)=>{if(!drag)return;if(!drag.started&&Math.hypot(x-drag.startX,y-drag.startY)>9){clear();drag=null;return;}drag.x=x;drag.y=y;if(drag.started){if(event?.cancelable)event.preventDefault();position();}};
 const finish=async(cancelled=false)=>{if(!drag)return;const current=drag;drag=null;clear();if(!current.started)return;current.ghost.remove();current.panel.classList.remove('estimate-section-placeholder');document.body.classList.remove('estimate-section-dragging');const order=panels().map(p=>p.dataset.estimateSectionPanel);if(cancelled||order.join('\0')===current.before.join('\0')){render();return;}const state=active();if(!state||state.data.id!==current.estimateId||state.conflict){render();return;}saving=true;try{const data=structuredClone(state.data);data.sectionOrder=order;await commit(data,state.heads.map(h=>h.id));render();scheduleSync();toast('Порядок разделов сохранён');}catch(error){console.error(error);render();toast('Не удалось сохранить порядок разделов');}finally{saving=false;}};
 const touchMove=e=>{if(!drag||e.touches.length!==1){finish(true);return;}const t=[...e.touches].find(t=>t.identifier===drag.id);if(t)move(t.clientX,t.clientY,e);};const touchEnd=e=>{if(drag&&[...e.changedTouches].some(t=>t.identifier===drag.id))finish();};const mouseMove=e=>move(e.clientX,e.clientY,e),mouseEnd=()=>finish(),cancel=()=>finish(true),escape=e=>{if(e.key==='Escape')finish(true);};
 const start=(panel,x,y,id,touch)=>{if(saving||drag||active()?.conflict)return;drag={panel,x,y,startX:x,startY:y,id,estimateId:active().data.id,before:panels().map(p=>p.dataset.estimateSectionPanel),started:false};timer=setTimeout(begin,500);if(touch){document.addEventListener('touchmove',touchMove,{passive:false});document.addEventListener('touchend',touchEnd);document.addEventListener('touchcancel',cancel);}else{document.addEventListener('mousemove',mouseMove);document.addEventListener('mouseup',mouseEnd);}document.addEventListener('keydown',escape);};
 for(const panel of panels()){const allowed=t=>!t.closest('button,input,select,textarea,a,label,.work-row,.section-total,.section-empty,.work-name,h3');panel.addEventListener('touchstart',e=>{if(e.touches.length===1&&allowed(e.target)){const t=e.touches[0];start(panel,t.clientX,t.clientY,t.identifier,true);}},{passive:true});panel.addEventListener('mousedown',e=>{if(e.button===0&&allowed(e.target))start(panel,e.clientX,e.clientY,null,false);});}
}
function bindCatalogSwipe(){
 if(page!=='catalog')return;
 const view=$('#view'),list=view?.querySelector('.catalog-list'),viewport=view?.querySelector('.catalog-swipe-viewport');if(!view||!list||!viewport)return;
 let gesture=null,settling=false;
 const cleanup=()=>{viewport.querySelector('.catalog-swipe-preview')?.remove();list.style.transform='';list.style.transition='';list.style.willChange='';};
 view.addEventListener('touchstart',e=>{if(settling||e.touches.length!==1||e.target.closest('input,textarea,select,dialog,.catalog-drag-handle,[data-work-pin],[data-work-price],[data-work-delete],.section-add,.section-delete-cross')||!e.target.closest('.catalog-list')){gesture=null;return;}const t=e.touches[0];gesture={id:t.identifier,x:t.clientX,y:t.clientY,dx:0,axis:null,next:null,preview:null};},{passive:true});
 view.addEventListener('touchmove',e=>{if(!gesture||e.touches.length!==1)return;const t=[...e.touches].find(x=>x.identifier===gesture.id);if(!t)return;const dx=t.clientX-gesture.x,dy=t.clientY-gesture.y;if(!gesture.axis&&Math.hypot(dx,dy)>9)gesture.axis=Math.abs(dx)>Math.abs(dy)*1.25?'horizontal':'vertical';if(gesture.axis!=='horizontal')return;if(e.cancelable)e.preventDefault();sectionHoldUntil=Date.now()+500;const options=['Все',...sections],index=options.indexOf(filter),next=options[index+(dx<0?1:-1)];if(!next){cleanup();gesture.next=null;gesture.dx=0;return;}if(gesture.next!==next){cleanup();const oldFilter=filter,oldSkip=skipCatalogAnim;let html;try{filter=next;skipCatalogAnim=true;html=catalogView();}finally{filter=oldFilter;skipCatalogAnim=oldSkip;}const temp=document.createElement('div');temp.innerHTML=html;const preview=temp.querySelector('.catalog-list');if(!preview)return;preview.classList.add('catalog-swipe-preview');preview.setAttribute('aria-hidden','true');preview.inert=true;viewport.append(preview);gesture.next=next;gesture.preview=preview;}const width=viewport.clientWidth,offset=Math.max(-width,Math.min(width,dx)),side=offset<0?1:-1;gesture.dx=offset;list.style.willChange='transform';list.style.transform=`translate3d(${offset}px,0,0)`;gesture.preview.style.transform=`translate3d(${offset+side*width}px,0,0)`;},{passive:false});
 const finish=(cancelled=false)=>{if(!gesture)return;const g=gesture;gesture=null;if(g.axis!=='horizontal'||!g.preview){cleanup();return;}const width=viewport.clientWidth,commit=!cancelled&&Math.abs(g.dx)>Math.min(90,width*.22),direction=g.dx<0?-1:1,reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;settling=true;const duration=reduced?0:Math.round(240*(1-Math.min(Math.abs(g.dx)/width,.75)));list.style.transition=`transform ${duration}ms cubic-bezier(0.2, 0, 0, 1)`;g.preview.style.transition=list.style.transition;list.style.transform=`translate3d(${commit?direction*width:0}px,0,0)`;g.preview.style.transform=`translate3d(${commit?0:-direction*width}px,0,0)`;setTimeout(()=>{settling=false;if(!view.isConnected)return;if(commit){filter=g.next;sectionDeleteMode=null;sectionHoldUntil=Date.now()+500;skipCatalogAnim=true;catalogChipsAutoScroll=true;render();}else cleanup();},duration);};
 view.addEventListener('touchend',e=>{if(!gesture)return;if(e.touches.length){finish(true);return;}if(![...e.changedTouches].some(t=>t.identifier===gesture.id)){finish(true);return;}finish();},{passive:true});view.addEventListener('touchcancel',()=>finish(true),{passive:true});
}
function bindCatalogDrag(){const list=$('.catalog-list');if(!list)return;let drag=null,frame=0,moveFrame=0;
 const rows=()=>[...list.querySelectorAll('[data-catalog-id]')];
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches,animations=new Map();
 const move=()=>{if(!drag?.started)return;const bounds=list.getBoundingClientRect();drag.ghost.style.transform=`translate3d(${drag.left+Math.max(-12,Math.min(12,drag.x-drag.startX))}px,${drag.y-drag.offsetY}px,0) scale(1.015) rotate(-.35deg)`;if(drag.x<bounds.left-50||drag.x>bounds.right+50)return;const others=rows().filter(r=>r!==drag.row),center=drag.y-drag.offsetY+drag.height/2;const before=others.find(r=>center<bounds.top+r.offsetTop+r.offsetHeight/2)||list.querySelector('.catalog-add-block')||null;if(drag.row.nextElementSibling===before)return;const positions=new Map(others.map(r=>[r,r.getBoundingClientRect().top]));for(const a of animations.values())a.cancel();animations.clear();list.insertBefore(drag.row,before);if(!reduced)for(const r of others){const delta=positions.get(r)-r.getBoundingClientRect().top;if(Math.abs(delta)>1)animations.set(r,r.animate([{transform:`translateY(${delta}px)`},{transform:'translateY(0)'}],{duration:240,easing:'cubic-bezier(.2,.8,.2,1)'}));}};
 const scheduleMove=()=>{if(!moveFrame)moveFrame=requestAnimationFrame(()=>{moveFrame=0;move();});};
 const tick=()=>{if(!drag?.started)return;const edge=85,space=window.innerHeight;const speed=drag.y<edge?-Math.ceil((edge-drag.y)/5):drag.y>space-edge?Math.ceil((drag.y-space+edge)/5):0;if(speed){window.scrollBy(0,speed);move();}frame=requestAnimationFrame(tick);};
 const finish=async(cancelled=false)=>{if(!drag)return;cancelAnimationFrame(frame);cancelAnimationFrame(moveFrame);moveFrame=0;const current=drag;drag=null;document.onpointermove=null;document.onpointerup=null;document.onpointercancel=null;document.removeEventListener('keydown',escape);if(list.hasPointerCapture?.(current.pointerId))list.releasePointerCapture(current.pointerId);if(!current.started)return;savingCatalogOrder=true;try{if(!cancelled&&!reduced){const rect=current.row.getBoundingClientRect();await current.ghost.animate([{transform:current.ghost.style.transform},{transform:`translate3d(${rect.left}px,${rect.top}px,0) scale(1) rotate(0deg)`}],{duration:200,easing:'cubic-bezier(.2,.8,.2,1)',fill:'forwards'}).finished;}}finally{current.ghost.remove();document.body.classList.remove('catalog-dragging');current.row.classList.remove('is-dragging');for(const a of animations.values())a.cancel();animations.clear();savingCatalogOrder=false;}if(cancelled){skipCatalogAnim=true;render();return;}const ids=rows().map(r=>r.dataset.catalogId);if(ids.join('|')!==current.before.join('|'))await saveCatalogOrder(ids,current.row.dataset.catalogId);const placed=document.querySelector(`[data-catalog-id="${current.row.dataset.catalogId}"]`);if(placed&&!reduced)placed.animate([{backgroundColor:'var(--accent)'},{backgroundColor:'var(--card)'}],{duration:650,easing:'ease-out'});};
 const escape=e=>{if(e.key==='Escape'){e.preventDefault();finish(true);}};
 for(const handle of list.querySelectorAll('.catalog-drag-handle')){
  handle.ondragstart=e=>e.preventDefault();
  handle.onpointerdown=e=>{if(e.button!==0||savingCatalogOrder||drag)return;e.preventDefault();handle.focus({preventScroll:true});drag={handle,row:handle.closest('[data-catalog-id]'),pointerId:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,before:rows().map(r=>r.dataset.catalogId),started:false};list.setPointerCapture(e.pointerId);document.onpointermove=pointerMove;document.onpointerup=()=>finish();document.onpointercancel=()=>finish(true);document.addEventListener('keydown',escape);};
  const pointerMove=e=>{if(!drag||drag.pointerId!==e.pointerId)return;drag.x=e.clientX;drag.y=e.clientY;if(!drag.started&&Math.hypot(drag.x-drag.startX,drag.y-drag.startY)>5){const rect=drag.row.getBoundingClientRect();drag.started=true;drag.left=rect.left;drag.height=rect.height;drag.offsetY=drag.startY-rect.top;drag.ghost=drag.row.cloneNode(true);drag.ghost.removeAttribute('data-catalog-id');drag.ghost.classList.add('catalog-drag-ghost');drag.ghost.setAttribute('aria-hidden','true');drag.ghost.style.width=rect.width+'px';drag.ghost.style.height=rect.height+'px';document.body.append(drag.ghost);drag.row.classList.add('is-dragging');document.body.classList.add('catalog-dragging');if(typeof haptic==='function')haptic('light');frame=requestAnimationFrame(tick);move();}else if(drag.started){scheduleMove();}};
  handle.onpointerup=()=>finish();handle.onpointercancel=()=>finish(true);
  handle.onkeydown=e=>{if(!['ArrowUp','ArrowDown'].includes(e.key)||savingCatalogOrder||drag)return;e.preventDefault();const ids=rows().map(r=>r.dataset.catalogId),id=handle.closest('[data-catalog-id]').dataset.catalogId,i=ids.indexOf(id),next=i+(e.key==='ArrowUp'?-1:1);if(next<0||next>=ids.length)return;[ids[i],ids[next]]=[ids[next],ids[i]];saveCatalogOrder(ids,id);};
 }
}
async function toggleCatalogPin(id){if(!allCatalog().some(x=>x.id===id))return;const previous=[...pinnedCatalog],wasPinned=pinnedCatalog.includes(id);pinnedCatalog=wasPinned?pinnedCatalog.filter(x=>x!==id):[...pinnedCatalog,id];try{await saveState();render();toast(wasPinned?'Работа откреплена':'Работа закреплена в начале списка');}catch{pinnedCatalog=previous;render();toast('Не удалось сохранить закрепление');}}
function validCatalogId(id){return typeof id==='string'&&/^(work-\d+|custom-[a-z0-9-]{1,80})$/i.test(id);}
function deleteCatalogWork(id){const work=allCatalog().find(x=>x.id===id);if(!work)return;confirmDialog('Удалить работу из справочника?',`«${work.name}» больше не будет доступна для выбора в новых позициях. В уже составленных сметах эта работа и её цена сохранятся.`,async()=>{deletedCatalog.add(id);try{refreshSections();await saveState();}catch(e){deletedCatalog.delete(id);refreshSections();throw Error('Не удалось сохранить удаление. Проверьте свободное место.');}if(filter==='Без раздела'&&!sections.includes('Без раздела'))filter='Все';render();undoToast('Работа удалена',async()=>{deletedCatalog.delete(id);refreshSections();try{await saveState();render();}catch(error){deletedCatalog.add(id);refreshSections();throw error;}});});}
function validPriceOverrides(o){return o&&typeof o==='object'&&!Array.isArray(o)&&Object.entries(o).every(([id,p])=>validCatalogId(id)&&Number.isFinite(p)&&p>=0&&p<=1e9);}
function validNameOverrides(o){return o&&typeof o==='object'&&!Array.isArray(o)&&Object.entries(o).every(([id,name])=>validCatalogId(id)&&typeof name==='string'&&name.trim().length>0&&name.length<=2000);}
let catalogHoldUntil=0;
function bindCatalogPinHold(){
 if(page!=='catalog'||filter==='Без раздела')return;
 for(const row of document.querySelectorAll('.catalog-item[data-catalog-id]')){
  let timer=null,x=0,y=0;
  const stop=()=>{clearTimeout(timer);timer=null;};
  row.addEventListener('pointerdown',e=>{
   if(e.button!==0||catalogDeleteMode||e.target.closest('.catalog-drag-handle,.section-delete-cross,input,select,textarea'))return;
   x=e.clientX;y=e.clientY;
   timer=setTimeout(()=>{
    timer=null;
    catalogHoldUntil=Date.now()+400;
    lastPinnedCatalogId=row.dataset.catalogId;
    haptic('long');
    toggleCatalogPin(row.dataset.catalogId);
   },450);
  });
  row.addEventListener('pointermove',e=>{if(timer&&Math.hypot(e.clientX-x,e.clientY-y)>8)stop();});
  row.addEventListener('pointerup',stop);
  row.addEventListener('pointercancel',stop);
  row.addEventListener('pointerleave',stop);
  row.addEventListener('contextmenu',e=>{
   if(e.target.closest('.catalog-drag-handle,.section-delete-cross'))return;
   e.preventDefault();
  });
 }
}
function exitCatalogDeleteMode(){
 if(!catalogDeleteMode)return;
 catalogDeleteMode=false;
 const toggle=document.querySelector('[data-catalog-delete-toggle]');
 if(toggle)toggle.setAttribute('aria-pressed','false');
 const crosses=[...document.querySelectorAll('.catalog-item .section-delete-cross, .catalog-filters .section-delete-cross')];
 if(!crosses.length)return;
 for(const c of crosses)c.classList.add('is-leaving');
 setTimeout(()=>{
  if(catalogDeleteMode)return;
  for(const c of crosses)c.remove();
 },180);
}
document.addEventListener?.('pointerdown',e=>{
 if(!catalogDeleteMode)return;
 if(e.target.closest('[data-catalog-delete-toggle], .catalog-item .section-delete-cross, .catalog-filters .section-delete-cross'))return;
 if(!e.target.closest('.catalog-item, .catalog-filters .section-chip-wrap'))exitCatalogDeleteMode();
},true);
function bindUnassignedWorkHold(){if(page!=='catalog'||filter!=='Без раздела')return;for(const row of document.querySelectorAll('.catalog-item[data-catalog-id]')){let timer=null,x=0,y=0;const stop=()=>{clearTimeout(timer);timer=null;};row.addEventListener('pointerdown',e=>{if(e.button!==0||e.target.closest('button,input,select,textarea'))return;x=e.clientX;y=e.clientY;timer=setTimeout(()=>{timer=null;moveUnassignedDialog(row.dataset.catalogId);},550);});row.addEventListener('pointermove',e=>{if(Math.hypot(e.clientX-x,e.clientY-y)>8)stop();});row.addEventListener('pointerup',stop);row.addEventListener('pointercancel',stop);row.addEventListener('pointerleave',stop);row.addEventListener('contextmenu',e=>{if(e.target.closest('button'))return;e.preventDefault();stop();moveUnassignedDialog(row.dataset.catalogId);});}}
function moveUnassignedDialog(id){const work=allCatalog().find(x=>x.id===id&&x.section==='Без раздела');if(!work)return;const available=sections.filter(s=>s!=='Без раздела');showDialog('Переместить работу',`<p class="small">${esc(work.name)}</p><div class="pick-list">${available.map(s=>`<button class="pick" data-move-work="${esc(s)}"><span>${esc(s)}</span>${icon('arrow')}</button>`).join('')||'<p class="small">Сначала добавьте раздел в справочнике.</p>'}</div>`);document.querySelectorAll('[data-move-work]').forEach(b=>b.onclick=async()=>{const name=b.dataset.moveWork;if(!sections.includes(name)||name==='Без раздела')return;b.disabled=true;const old=sectionOverrides;sectionOverrides={...sectionOverrides,[id]:name};refreshSections();try{await saveState();if(!sections.includes('Без раздела')&&filter==='Без раздела')filter='Все';$('#dialog').close();render();toast('Работа перемещена');}catch{sectionOverrides=old;refreshSections();b.disabled=false;toast('Не удалось переместить работу');}});}
function validConditions(items){return Array.isArray(items)&&items.length<=50&&items.every(c=>c&&typeof c.id==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(c.id)&&typeof c.name==='string'&&c.name.trim().length>0&&c.name.length<=100&&Number.isFinite(c.price)&&c.price>=0&&c.price<=1e9)&&new Set(items.map(c=>c.id)).size===items.length&&new Set(items.map(c=>c.name.trim().toLocaleLowerCase('ru-RU'))).size===items.length;}
function validConditionOverrides(value){return value&&typeof value==='object'&&!Array.isArray(value)&&Object.entries(value).length<=10000&&Object.entries(value).every(([id,items])=>validCatalogId(id)&&validConditions(items));}
function conditionEditor(items=[]){return `<section class="condition-editor"><div class="condition-editor-head"><strong>Условия и цены</strong><span>Необязательно</span></div><p class="small">Добавьте варианты, если цена зависит от условий работы.</p><div class="condition-rows">${items.map(conditionRow).join('')}</div><button type="button" class="condition-add" data-condition-add>${icon('plus')}Добавить условие</button></section>`;}
function conditionRow(c){return `<div class="condition-row" data-condition-row data-condition-id="${esc(c.id)}"><label>Условие<input data-condition-name maxlength="100" required value="${esc(c.name)}" placeholder="Например, бетон"></label><label>Цена, ₽<input data-condition-price type="number" min="0" max="1000000000" step="0.01" inputmode="decimal" required value="${esc(c.price??'')}"></label><button type="button" class="condition-remove" data-condition-remove aria-label="Удалить условие">${icon('trash')}</button></div>`;}
function bindConditionEditor(form){const rows=form.querySelector('.condition-rows');form.querySelector('[data-condition-add]').onclick=()=>{if(rows.children.length>=50){toast('Можно добавить до 50 условий');return;}rows.insertAdjacentHTML('beforeend',conditionRow({id:crypto.randomUUID(),name:'',price:''}));};rows.onclick=e=>{const button=e.target.closest('[data-condition-remove]');if(button)button.closest('[data-condition-row]').remove();};}
function readConditions(form){const result=[...form.querySelectorAll('[data-condition-row]')].map(row=>({id:row.dataset.conditionId,name:row.querySelector('[data-condition-name]').value.trim(),price:Number(row.querySelector('[data-condition-price]').value)}));if(!validConditions(result))throw Error('Проверьте условия: названия должны быть заполнены и не повторяться, цена — от 0 до 1 000 000 000 ₽');return result;}
function catalogPriceDialog(id){const work=allCatalog().find(x=>x.id===id);if(!work)return;showDialog('Изменить работу',`<form id="catalog-price-form"><div class="dialog-body"><label>Наименование работы<input name="name" required maxlength="2000" value="${esc(work.name)}"></label><p class="small">${esc(work.section)}</p><label>Единица измерения<select name="unit">${availableUnits(work.unit).map(u=>`<option value="${esc(u)}" ${u===work.unit?'selected':''}>${esc(u)}</option>`).join('')}</select></label><label>Цена за единицу, ₽<input name="price" type="number" min="0" max="1000000000" step="0.01" inputmode="decimal" required value="${work.price}"></label>${conditionEditor(work.conditions)}<p class="small">Новое название и цена будут использоваться при добавлении работы в смету. Уже добавленные позиции сохранят прежние названия и стоимость.</p></div><div class="dialog-actions"><button class="button primary" type="submit">Сохранить изменения</button></div></form>`);bindConditionEditor($('#catalog-price-form'));$('#catalog-price-form').onsubmit=async ev=>{ev.preventDefault();const form=new FormData(ev.target),name=form.get('name').trim(),value=form.get('price'),price=Number(value);if(!name||name.length>2000){toast('Введите название работы');return;}if(value===''||!Number.isFinite(price)||price<0||price>1e9){toast('Введите цену от 0 до 1 000 000 000 ₽');return;}let conditions;try{conditions=readConditions(ev.target);}catch(error){toast(error.message);return;}const button=ev.target.querySelector('[type=submit]');button.disabled=true;const previousPrices=priceOverrides,previousNames=nameOverrides,previousConditions=conditionOverrides,previousUnits=unitOverrides;unitOverrides={...unitOverrides,[id]:form.get('unit')};conditionOverrides={...conditionOverrides,[id]:conditions};priceOverrides={...priceOverrides,[id]:price};nameOverrides={...nameOverrides,[id]:name};try{await saveState();$('#dialog').close();render();toast('Работа в справочнике обновлена');}catch{priceOverrides=previousPrices;nameOverrides=previousNames;conditionOverrides=previousConditions;unitOverrides=previousUnits;button.disabled=false;toast('Не удалось сохранить работу. Проверьте свободное место.');}};}
function validCatalogWork(w){return w&&typeof w.id==='string'&&/^custom-[a-z0-9-]{1,80}$/i.test(w.id)&&typeof w.name==='string'&&w.name.trim().length>0&&w.name.length<=2000&&validSectionName(w.section)&&typeof w.unit==='string'&&w.unit.trim().length>0&&w.unit.length<=30&&Number.isFinite(w.price)&&w.price>=0&&w.price<=1e9;}
function catalogWorkDialog(){showDialog('Новая работа в справочнике',`<form id="catalog-form"><div class="dialog-body"><label>Раздел<select name="section">${sections.map(s=>`<option ${s===filter?'selected':''}>${esc(s)}</option>`).join('')}</select></label><label>Наименование работы<input name="name" required maxlength="2000" placeholder="Например, сверление отверстия под трубу"></label><div class="fields"><label>Единица измерения<select name="unit" required>${availableUnits().map(u=>`<option value="${esc(u)}">${esc(u)}</option>`).join('')}</select></label><label>Цена за единицу, ₽<input name="price" type="number" min="0" max="1000000000" step="0.01" required inputmode="decimal" placeholder="0"></label></div>${conditionEditor()}<p class="small">Работа сохранится в справочнике и будет доступна во всех сметах.</p></div><div class="dialog-actions"><button class="button primary" type="submit">Сохранить работу</button></div></form>`);bindConditionEditor($('#catalog-form'));$('#catalog-form').onsubmit=async ev=>{ev.preventDefault();const f=new FormData(ev.target);const w={id:'custom-'+crypto.randomUUID(),name:f.get('name').trim(),section:f.get('section'),unit:f.get('unit').trim(),price:Number(f.get('price')),custom:true};if(!validCatalogWork(w)){toast('Проверьте название, единицу измерения и цену');return;}let conditions;try{conditions=readConditions(ev.target);}catch(error){toast(error.message);return;}const previousConditions=conditionOverrides;conditionOverrides={...conditionOverrides,[w.id]:conditions};const submit=ev.target.querySelector('[type=submit]');submit.disabled=true;customCatalog.push(w);try{await saveState();filter=w.section;query='';catalogChipsAutoScroll=true;$('#dialog').close();render();toast('Работа добавлена в справочник');}catch{customCatalog=customCatalog.filter(x=>x.id!==w.id);conditionOverrides=previousConditions;submit.disabled=false;toast('Не удалось сохранить работу. Проверьте свободное место.');}};}
function pickDialog(allSectionsMode=false){const picked=new Set(),selectedSection=allSectionsMode?'':section;showDialog('Добавить работы',`<p class="small">${allSectionsMode?'Все разделы справочника · Отметьте нужные работы.':esc(selectedSection)+' · Отметьте нужные работы.'}</p><div class="search" style="max-width:none">${icon('search')}<input id="pick-search" placeholder="Поиск по работам" aria-label="Поиск по работам"></div><div class="pick-list" id="pick-list"></div><div class="pick-actions"><button class="button outline" id="custom-work">${icon('plus')}Своя работа</button><button class="button primary" id="pick-add" disabled>Добавить</button></div>`);const updateButton=()=>{const button=$('#pick-add');button.disabled=!picked.size;button.textContent=picked.size?'Добавить · '+picked.size:'Добавить';};const draw=()=>{const q=$('#pick-search').value;$('#pick-list').innerHTML=allCatalog().filter(x=>(allSectionsMode||x.section===selectedSection)&&catalogSearchMatches(x,q)).map(x=>`<button class="pick pick-multiple ${picked.has(x.id)?'is-selected':''}" data-pick="${esc(x.id)}" aria-pressed="${picked.has(x.id)}"><span>${esc(x.name)}<br><small class="small">${allSectionsMode?esc(x.section)+' · ':''}${esc(x.unit)}</small></span><b>${money(x.price)}</b><span class="pick-check" aria-hidden="true">${picked.has(x.id)?'✓':''}</span></button>`).join('')||'<p class="small">Работ не найдено. Создайте свою позицию.</p>';document.querySelectorAll('[data-pick]').forEach(button=>button.onclick=()=>{const id=button.dataset.pick;picked.has(id)?picked.delete(id):picked.add(id);button.classList.toggle('is-selected',picked.has(id));button.setAttribute('aria-pressed',String(picked.has(id)));button.querySelector('.pick-check').textContent=picked.has(id)?'✓':'';updateButton();});};$('#pick-search').oninput=draw;$('#custom-work').onclick=()=>customWork();$('#pick-add').onclick=async()=>{const button=$('#pick-add'),current=active();if(!current||current.conflict||!picked.size)return;const works=allCatalog().filter(x=>(allSectionsMode||x.section===selectedSection)&&picked.has(x.id));if(!works.length){toast('Выбранные работы больше недоступны');return;}button.disabled=true;try{const data=structuredClone(current.data);for(const work of works){const found=data.lines.find(l=>l.catalogId===work.id&&!l.conditionId);if(found)found.qty++;else{const {conditions,...base}=work;data.lines.push({...base,id:crypto.randomUUID(),catalogId:work.id,qty:1});}}if(allSectionsMode&&works[0]?.section){section=works[0].section;editorActiveSection=works[0].section;}await commit(data,current.heads.map(h=>h.id));$('#dialog').close();render();scheduleSync();toast('Работы добавлены: '+works.length);}catch(error){console.error(error);button.disabled=false;}};draw();}

function customWork(existing){showDialog(existing?'Изменить работу':'Своя работа',`<form id="work-form"><div class="dialog-body"><label>Наименование<input name="name" required maxlength="2000" value="${esc(existing?.name||'')}" placeholder="Наименование работы"></label><div class="fields"><label>Единица измерения<select name="unit">${availableUnits(existing?.unit).map(u=>`<option value="${esc(u)}" ${existing?.unit===u?'selected':''}>${esc(u)}</option>`).join('')}</select></label><label>Количество<input name="qty" type="number" min="0" max="10000000" step="any" required value="${existing?.qty??1}"></label><label>Цена за единицу, ₽<input name="price" type="number" min="0" max="1000000000" step="0.01" required value="${existing?.price??0}"></label></div><label>Комментарий к работе<textarea name="comment" maxlength="2000" placeholder="Например, высота монтажа более 3 метров">${esc(existing?.comment||'')}</textarea></label><fieldset class="volume-choice"><legend>Объём работ</legend><div class="volume-options"><label><input type="radio" name="volume" value="exact" ${!existing?.approximate?'checked':''}><span>${icon('check')}Точный</span></label><label><input type="radio" name="volume" value="approximate" ${existing?.approximate?'checked':''}><span>≈ Ориентировочный</span></label></div><p class="small">При выборе ориентировочного объёма в PDF появятся ** и пояснение: «Кол-во указано ориентировочно, итоговая стоимость по факту выполненных работ».</p></fieldset></div><div class="dialog-actions"><button class="button primary" type="submit">${existing?'Сохранить':'Добавить работу'}</button></div></form>`);$('#work-form').onsubmit=async ev=>{ev.preventDefault();const f=new FormData(ev.target),name=f.get('name').trim();if(!name)return;await edit(e=>{const x={...existing,id:existing?.id||crypto.randomUUID(),name,unit:f.get('unit'),qty:Number(f.get('qty')),price:Number(f.get('price')),comment:f.get('comment').trim(),approximate:f.get('volume')==='approximate',section:existing?.section||section};if(existing)e.lines=e.lines.map(l=>l.id===existing.id?x:l);else e.lines.push(x);});$('#dialog').close();};}
function deleteEstimate(id){const target=all().find(x=>x.data.id===id);if(!target||target.data.deleted)return;confirmDialog('Удалить смету?',`«${target.data.title}» исчезнет из списка смет.${localOnly?'':' После синхронизации она также исчезнет на других устройствах.'}`,async()=>{const current=all().find(x=>x.data.id===id);if(!current||current.data.deleted)return;await commit({...current.data,deleted:true},current.heads.map(x=>x.id));if(selected===id)selected=null;render();scheduleSync();undoToast('Смета удалена',()=>undoEstimateParts(id,[],[],true));});}
function confirmDialog(title,text,fn,{label='Подтвердить',danger=false}={}){showDialog(title,text?`<p class="sub">${esc(text)}</p>`:'',`<div class="dialog-actions"><button class="button outline" id="cancel-confirm">Отмена</button><button class="button ${danger?'card-delete':'primary'}" id="accept-confirm">${esc(label)}</button></div>`);$('#cancel-confirm').onclick=()=>$('#dialog').close();$('#accept-confirm').onclick=async()=>{const button=$('#accept-confirm');button.disabled=true;try{await fn();$('#dialog').close();}catch(e){toast(e.message);}finally{button.disabled=false;}};}
function versionDialog(id){const a=active(),h=a.heads.find(x=>x.id===id);showDialog('Выбрать эту версию?',`<h3>${esc(h.data.title)}</h3><p class="small">${new Date(h.at).toLocaleString('ru-RU')} · ${esc(h.data.customer)} · ${money(total(h.data))}</p><div class="pick-list">${h.data.lines.map(l=>`<div class="pick"><span>${esc(l.name)}<br><small>${l.qty} ${esc(l.unit)} × ${money(l.price)}</small></span><b>${money(lineTotal(l))}</b></div>`).join('')}</div><p class="small">Выбранная версия станет основной. Чтобы оставить все варианты в списке смет, закройте окно и нажмите «Сохранить обе отдельно».</p>`,`<div class="dialog-actions"><button id="choose-version" class="button primary">Выбрать эту версию</button></div>`);$('#choose-version').onclick=async()=>{await commit(h.data,a.heads.map(x=>x.id));$('#dialog').close();render();scheduleSync();};}
function shareEstimate(){const a=active();if(!a)return;if(a.conflict){toast('Сначала выберите версию сметы');return;}window.SmetaAndroid.shareEstimate((a.data.parentEstimateId?'Дополнительные работы — ':'')+a.data.title,JSON.stringify({...a.data,sectionOrder:estimateSections(a.data,sections),pdfAccentHue:accentColors[appearance.accent][1]}));}
function printEstimate(){const a=active();if(a.conflict){toast('Сначала выберите версию сметы');return;}document.querySelector('.print-only')?.remove();const out=document.createElement('div');out.className='print-only';out.innerHTML=estimatePrintHTML(a.data,sections);document.body.append(out);if(nativeApp){const pdfData={...a.data,sectionOrder:estimateSections(a.data,sections),pdfAccentHue:accentColors[appearance.accent][1]};delete pdfData.customerPhone;window.SmetaAndroid.printEstimate(out.innerHTML,(a.data.parentEstimateId?'Дополнительные работы — ':'')+a.data.title,JSON.stringify(pdfData));}else window.print();}
function download(content,name,type){if(nativeApp){window.SmetaAndroid.saveFile(content,name,type);return;}const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
async function restore(ev){const file=ev.target.files[0];if(!file)return;try{if(file.size>20000000)throw Error('Файл слишком большой');const b=JSON.parse(await file.text());if(b.format!=='smeta-backup-v1'||!Array.isArray(b.revisions)||!b.revisions.every(validRevision))throw Error('Неподходящий формат резервной копии');if(b.deletedSections!==undefined&&!validCustomSections(b.deletedSections))throw Error('Некорректные удалённые разделы');if(b.customSections!==undefined&&!validCustomSections(b.customSections))throw Error('Некорректные разделы');if(b.customCatalog!==undefined&&(!Array.isArray(b.customCatalog)||!b.customCatalog.every(validCatalogWork)))throw Error('Некорректные работы в справочнике');if(b.priceOverrides!==undefined&&!validPriceOverrides(b.priceOverrides))throw Error('Некорректные расценки');if(b.nameOverrides!==undefined&&!validNameOverrides(b.nameOverrides))throw Error('Некорректные названия работ');if(b.sectionOverrides!==undefined&&!validSectionOverrides(b.sectionOverrides))throw Error('Некорректные разделы работ');if(b.conditionOverrides!==undefined&&!validConditionOverrides(b.conditionOverrides))throw Error('Некорректные условия работ');if(b.defaultSectionOrder!==undefined&&!validDefaultSectionOrder(b.defaultSectionOrder))throw Error('Некорректный порядок разделов');if(b.customUnits!==undefined&&!validCustomUnits(b.customUnits))throw Error('Некорректные единицы измерения');if(b.unitOverrides!==undefined&&!validUnitOverrides(b.unitOverrides))throw Error('Некорректные единицы работ');if(b.catalogOrder!==undefined&&!validCatalogOrder(b.catalogOrder))throw Error('Некорректный порядок справочника');if(b.pinnedCatalog!==undefined&&!validCatalogOrder(b.pinnedCatalog))throw Error('Некорректные закрепления');if(b.estimateOrder!==undefined&&!validEstimateOrder(b.estimateOrder))throw Error('Некорректный порядок смет');if(b.deletedCatalog!==undefined&&(!Array.isArray(b.deletedCatalog)||!b.deletedCatalog.every(validCatalogId)))throw Error('Некорректные удалённые позиции');if(b.objects!==undefined&&(!Array.isArray(b.objects)||!b.objects.every(validObject)))throw Error("Некорректные карточки объектов");const known=new Set(revs.map(r=>r.id)),added=b.revisions.filter(r=>!known.has(r.id));for(const r of added){revs.push(r);pending.add(r.id);}const workIds=new Set([...catalog,...customCatalog].map(x=>x.id));for(const w of b.customCatalog||[])if(!workIds.has(w.id)){customCatalog.push(w);workIds.add(w.id);}customSections=[...new Set([...customSections,...(b.customSections||[])])];deletedSections=[...new Set([...deletedSections,...(b.deletedSections||[])])];refreshSections();priceOverrides={...(b.priceOverrides||{}),...priceOverrides};nameOverrides={...(b.nameOverrides||{}),...nameOverrides};sectionOverrides={...(b.sectionOverrides||{}),...sectionOverrides};conditionOverrides={...(b.conditionOverrides||{}),...conditionOverrides};if(b.defaultSectionOrder!==undefined)defaultSectionOrder=[...b.defaultSectionOrder];customUnits=[...customUnits,...(b.customUnits||[]).filter(unit=>!customUnits.some(existing=>existing.trim().toLocaleLowerCase('ru-RU')===unit.trim().toLocaleLowerCase('ru-RU')))].slice(0,200);unitOverrides={...(b.unitOverrides||{}),...unitOverrides};if(b.estimateOrder)estimateOrder=[...b.estimateOrder,...estimateOrder.filter(id=>!b.estimateOrder.includes(id))];if(b.catalogOrder)catalogOrder=[...b.catalogOrder,...catalogOrder.filter(id=>!b.catalogOrder.includes(id))];pinnedCatalog=[...new Set([...pinnedCatalog,...(b.pinnedCatalog||[])])];deletedCatalog=new Set([...deletedCatalog,...(b.deletedCatalog||[])]);if(Array.isArray(b.objects)){const knownObjectIds=new Set(objects.map(o=>o.id));for(const object of b.objects)if(!knownObjectIds.has(object.id)){objects.push(object);knownObjectIds.add(object.id);}}refreshSections();await saveState();render();scheduleSync();toast('Резервная копия восстановлена');}catch(e){toast('Не удалось восстановить: '+e.message);}}
async function sync(manual=false){if(localOnly){syncText=nativeApp?'Сохранено на телефоне':'Сохранено на ПК · без облака';syncLabel();if(manual&&!nativeApp)toast('Локальная версия: синхронизация между устройствами пока не подключена.');return;}if(syncing)return;if(!navigator.onLine){syncText='Офлайн · сохранено на устройстве';syncLabel();if(manual)toast('Изменения сохраняются здесь. Синхронизируем после подключения.');return;}syncing=true;syncText='Синхронизация…';syncLabel();try{const first=await fetch('/api/revisions',{cache:'no-store',signal:AbortSignal.timeout(20000)});if(first.status===401){syncText='Нужен вход в аккаунт';syncLabel();if(manual)showDialog('Войти для синхронизации','<p class="sub">Войдите в тот же аккаунт ChatGPT, что и на другом устройстве.</p><a class="button primary" href="/signin-with-chatgpt?returnTo=%2F" target="_top">Войти в аккаунт</a>');return;}if(!first.ok)throw Error('Сервер временно недоступен');const incoming=await first.json();if(!Array.isArray(incoming)||!incoming.every(validRevision))throw Error('Некорректный ответ сервера');const known=new Set(revs.map(x=>x.id));let changed=false;for(const r of incoming)if(!known.has(r.id)){revs.push(r);known.add(r.id);changed=true;}await saveState();const toSend=revs.filter(r=>pending.has(r.id));for(let i=0;i<toSend.length;i+=25){const batch=toSend.slice(i,i+25);const res=await fetch('/api/revisions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(batch),signal:AbortSignal.timeout(25000)});if(!res.ok)throw Error('Не удалось отправить изменения');for(const r of batch)pending.delete(r.id);await saveState();}syncText=pending.size?'Есть изменения для отправки':'Всё синхронизировано';if(changed&&!$('#dialog').open&&!document.activeElement?.matches('input,textarea,select'))render();if(manual)toast('Синхронизация завершена');}catch(e){syncText='Сохранено здесь · повторим позже';if(manual)toast('Не удалось связаться с сервером. Сметы сохранены на устройстве.');}finally{syncing=false;syncLabel();if(pending.size)scheduleRetry();}}
let retryTimer;function scheduleRetry(){clearTimeout(retryTimer);retryTimer=setTimeout(sync,30000);}
function ensureScrollTop(){
 let button=$('.scroll-to-top');
 if(!selected){button?.remove();return;}
 if(!button){
  button=document.createElement('button');
  button.type='button';
  button.className='scroll-to-top';
  button.setAttribute('aria-label','Вернуться наверх');
  button.title='Наверх';
  button.innerHTML=icon('arrow');
  button.onclick=()=>action('scroll-top');
  button.classList.toggle('visible',getScrollY()>350);
  document.body.append(button);
 }
 updateScrollTop();
}
function updateScrollTop(){document.querySelector('.scroll-to-top')?.classList.toggle('visible',getScrollY()>350);}
document.addEventListener?.('scroll',updateScrollTop,{capture:true,passive:true});
window.addEventListener('online',()=>sync());window.addEventListener('offline',()=>{syncText='Офлайн · сохранено на устройстве';syncLabel();});window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e;});window.addEventListener('visibilitychange',()=>{if(!document.hidden)sync();});
function showReleaseNotes(){
 const bridge=window.SmetaAndroid;
 const dialog=$('#dialog');
 if(!bridge?.releaseNotes || !dialog || dialog.open)return;
 try{
  const {versionName,versionCode,updated,changes,heading,footer}=JSON.parse(bridge.releaseNotes());
  const key='smeta.release-notes.last-seen';
  if(!Number.isSafeInteger(versionCode)||!Array.isArray(changes))return;
  if(Number(localStorage.getItem(key))>=versionCode)return;
  if(!updated||!changes.length){localStorage.setItem(key,String(versionCode));return;}
  showDialog('Что нового в Smeta',`<div class="release-notes">
   <span class="release-notes-version">Версия ${esc(versionName)}</span>
   ${heading?`<h3 class="release-notes-heading">${esc(heading)}</h3>`:''}
   <ul>${changes.map(change=>{
    const split=change.indexOf('. ');
    const copy=split<0?esc(change):`<strong>${esc(change.slice(0,split+1))}</strong> ${esc(change.slice(split+2))}`;
    return `<li><span class="release-notes-check" aria-hidden="true">${icon('check')}</span><span>${copy}</span></li>`;
   }).join('')}</ul>
   ${footer?`<p class="release-notes-footer">${esc(footer)}</p>`:''}
  </div>`,`<div class="dialog-actions"><button class="button primary" id="release-notes-done">Понятно</button></div>`);
  dialog.addEventListener('close',()=>{
   try{localStorage.setItem(key,String(versionCode));}catch{}
  },{once:true});
  $('#release-notes-done').onclick=()=>dialog.close();
 }catch(error){console.warn('Не удалось открыть список изменений',error);}
}
const launchStartedAt=Date.now();let launchFinishing=false;
function finishLaunch(){const splash=$('#launch-screen');if(!splash||launchFinishing)return;launchFinishing=true;const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;setTimeout(()=>{splash.classList.add('launch-exit');splash.setAttribute('aria-hidden','true');$('#app')?.removeAttribute('inert');$('.bottom-nav')?.removeAttribute('inert');setTimeout(()=>{splash.remove();showReleaseNotes();},reduced?0:450);},Math.max(0,(reduced?100:1250)-(Date.now()-launchStartedAt)));}
async function start(){try{db=await openDB();const state=await readState();if(state){if(state.appearance&&appearanceModes.includes(state.appearance.mode)&&Object.hasOwn(accentColors,state.appearance.accent))appearance={...state.appearance};revs=(state.revs||[]).filter(validRevision);objects=Array.isArray(state.objects)?state.objects.filter(validObject).map(o=>({...o,history:validObjectHistory(o.history)?o.history:[{id:crypto.randomUUID(),at:o.updatedAt,text:'Объект создан'}]})):[];pending=new Set(state.pending||[]);customCatalog=(state.customCatalog||[]).filter(validCatalogWork);deletedSections=validCustomSections(state.deletedSections||[])?(state.deletedSections||[]):[];sectionOverrides=validSectionOverrides(state.sectionOverrides||{})?(state.sectionOverrides||{}):{};conditionOverrides=validConditionOverrides(state.conditionOverrides||{})?(state.conditionOverrides||{}):{};defaultSectionOrder=loadDefaultSectionOrder(state.defaultSectionOrder);customUnits=validCustomUnits(state.customUnits||[])?[...(state.customUnits||[])]:[];unitOverrides=validUnitOverrides(state.unitOverrides||{})?{...(state.unitOverrides||{})}:{};deletedCatalog=new Set((state.deletedCatalog||[]).filter(validCatalogId));customSections=validCustomSections(state.customSections||[])?(state.customSections||[]):[];refreshSections();priceOverrides=validPriceOverrides(state.priceOverrides||{})?(state.priceOverrides||{}):{};nameOverrides=validNameOverrides(state.nameOverrides||{})?(state.nameOverrides||{}):{};catalogOrder=validCatalogOrder(state.catalogOrder||[])?(state.catalogOrder||[]):[];pinnedCatalog=validCatalogOrder(state.pinnedCatalog||[])?(state.pinnedCatalog||[]):[];estimateOrder=validEstimateOrder(state.estimateOrder||[])?(state.estimateOrder||[]):[];estimateSort=['created','name','total','manual'].includes(state.estimateSort)?state.estimateSort:'created';deletedCatalog=new Set((state.deletedCatalog||[]).filter(validCatalogId));}else{await saveState();}startScreenRouter();applyAppearance();await prepareObjectLaunch();render();finishLaunch();if(!nativeApp&&'serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>toast('Офлайн-запуск пока недоступен: обновите страницу с интернетом.'));navigator.storage?.persist?.().catch(()=>{});await sync();}catch(e){console.error(e);const app=$('#app');if(app)app.innerHTML='<div class="empty"><h2>Не удалось открыть хранилище</h2><p class="sub">Разрешите хранение данных в браузере и откройте приложение снова.</p></div>';}finally{finishLaunch();}}
window.smetaNativeBack=()=>{const d=$('#dialog');if(d?.open){d.close();return true;}if(estimateEditorHandle?.back())return true;if(selected){const parent=active()?.data.parentEstimateId;const route=parent?{page:'estimates',objectId:objectSelected,estimateId:parent}:objectSelected?{page:'objects',objectId:objectSelected,section:'estimates'}:{page:'estimates'};navigateObject(route,true);return true;}if(page==='objects'&&objectSelected){backFromObject();return true;}if(objectWorkspace?.back())return true;if(page!=='home'){navigatePage('home');return true;}return false;};
start();
