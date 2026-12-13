import {unzipSync,strFromU8} from 'fflate';
import {escapeHtml as esc, fxForm, fxFields} from './catalog-format.js';
import {marketRoleLabels,normalizeAudience} from './market-access.js';
const isoCountryCodes='AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ');
const countryFlag=code=>String.fromCodePoint(...[...code].map(letter=>127397+letter.charCodeAt(0)));
export function countryOptionsFor(language){
 const names=new Intl.DisplayNames([language],{type:'region'});
 return isoCountryCodes.map(code=>({code,name:names.of(code)||code,flag:countryFlag(code)}))
  .sort((a,b)=>a.name.localeCompare(b.name,language,{sensitivity:'base'}));
}
const countryText={en:{origin:'Origin country (applies to all rows)',select:'Select a country'},ar:{origin:'بلد المنشأ (ينطبق على جميع الصفوف)',select:'اختر بلداً'}};
const importFeedback={en:{importing:'Importing…',stockRequired:'Enter available stock as a whole number of cartons. Row: '},ar:{importing:'جارٍ الاستيراد…',stockRequired:'أدخل المخزون المتاح بعدد صحيح من الكراتين. الصف: '}};
export function readOrderWorkbook(bytes){
 const zip=unzipSync(bytes,{filter:entry=>{
  if(entry.originalSize>12*1024*1024)throw Error('Workbook too large');
  return /^xl\/(sharedStrings.xml|worksheets\/sheet\d+.xml)$/.test(entry.name);
 }});
 const xml=path=>new DOMParser().parseFromString(strFromU8(zip[path]),'application/xml');
 const elements=(node,name)=>{
  const namespaced=node.getElementsByTagNameNS?.('*',name);
  return Array.from(namespaced?.length?namespaced:node.getElementsByTagName(name));
 };
 const texts=node=>elements(node,'t').map(n=>n.textContent).join('');
 const strings=zip['xl/sharedStrings.xml']?elements(xml('xl/sharedStrings.xml'),'si').map(texts):[];
 const matches=[];
 for(const path of Object.keys(zip).filter(p=>p.startsWith('xl/worksheets/'))){
  const rows=elements(xml(path),'row').map(r=>({number:Number(r.getAttribute('r')),cells:Object.fromEntries(elements(r,'c').map(c=>{
   const col=c.getAttribute('r').replace(/\d/g,'');const raw=elements(c,'v')[0]?.textContent||'';
   const value=c.getAttribute('t')==='s'?strings[Number(raw)]||'':c.getAttribute('t')==='inlineStr'?texts(c):raw;
   return [col,{value,formula:elements(c,'f').length>0}];
  }))}));
  const header=rows.findIndex(r=>r.cells.E?.value.trim()==='Product'&&r.cells.H?.value.trim()==='Net box Weight (Kg)');
  if(header<0)continue;
  const h=rows[header].cells;
  const expected={C:'Category',D:'Photos',E:'Product',F:'Arabic desgnation',G:'Size/pack',H:'Net box Weight (Kg)'};
  const clean=s=>String(s||'').trim().replace(/\s+/g,' ');
  if(Object.entries(expected).some(([k,v])=>clean(h[k]?.value)!==v)||Object.keys(h).some(k=>(k.length>1||k>'N')&&clean(h[k]?.value)))throw Error('format');
  const price=clean(h.I?.value);
  const currency=price.match(/\(([A-Z]{3})\s*\/\s*BOX\)/i)?.[1].toUpperCase();
  const destination=price.match(/\bCIF\s+(.+?)\s+\([A-Z]{3}\s*\/\s*BOX\)/i)?.[1]?.trim()||null;
  if(!currency)throw Error('currency');
  const products=[];
  // L, M and N are excluded before mapping. Order quantities are never stock.
  for(const row of rows.slice(header+1)){
   const kept=Object.fromEntries(['C','D','E','F','G','H','I','J','K'].map(k=>[k,row.cells[k]]));
   if(!kept.E?.value.trim())continue;
   const get=k=>String(kept[k]?.value||'').trim();
   products.push({row:row.number,name_en:get('E'),name_ar:get('F'),category_en:get('C')||null,packaging:get('G'),net_weight_kg:get('H'),price_per_carton:get('I'),currency,price_destination:destination,calculated:['C','E','F','G','H','I'].some(k=>kept[k]?.formula)});
  }
  matches.push(products);
 }
 if(matches.length!==1||!matches[0].length||matches[0].length>500)throw Error('format');
 return matches[0];
}
export async function prepareProducts(rows,owner,origin,audience){
 if(!owner||!['source','resale','distribution'].includes(owner.channel)||!/^[A-Z]{2}$/.test(origin))throw Error('settings');
 const selectedAudience=audience===undefined?undefined:normalizeAudience(audience);
 const result=[],seen=new Set();
 for(const r of rows){
  if(!['USD','KWD'].includes(r.currency))throw Error(`currency:${r.currency}`);
  const stockText=String(r.stock_cartons??'').trim();
  if(!/^\d+$/.test(stockText)||Number(stockText)>2147483647||!r.name_en||!r.name_ar||!r.packaging||!/^\d+(\.\d{1,3})?$/.test(r.net_weight_kg)||Number(r.net_weight_kg)<=0||Number(r.net_weight_kg)>=1e9||!/^\d+(\.\d{1,4})?$/.test(r.price_per_carton)||Number(r.price_per_carton)>=1e11)throw Error('row:'+r.row);
  const stock=Number(stockText);
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([r.name_en,r.packaging,String(Number(r.net_weight_kg)),origin])));
  const sku='XL-'+Array.from(new Uint8Array(digest)).map(b=>b.toString(16).padStart(2,'0')).join('');
  if(seen.has(sku))throw Error('duplicate:'+r.row);seen.add(sku);
  const product={organization_id:owner.id,sales_channel:owner.channel,sku,name_en:r.name_en,name_ar:r.name_ar,category_en:r.category_en,origin_country:origin,packaging:r.packaging,net_weight_kg:r.net_weight_kg,stock_cartons:stock,price_per_carton:r.price_per_carton,currency:r.currency,price_term:'CIF',price_destination:r.price_destination,photo_path:null,photo_status:'missing',status:'draft'};
  if(selectedAudience)Object.assign(product,{audience_roles:selectedAudience,audience_override:true});
  result.push(product);
 }
 return result;
}
const labels={en:{open:'Upload Excel',owner:'Supplier / Buyer',file:'Excel file (.xlsx, max 5 MB)',origin:'Origin country (2 letters, applies to all rows)',audience:'Visible to (choose one or more roles)',audienceHint:'After publication, active accounts with any selected role can view these offers.',audienceRequired:'Select at least one audience role.',preview:'Preview',confirm:'Import as drafts',previewRow:'Row',previewProduct:'Product',previewArabic:'Arabic name',previewPack:'Packaging',previewWeight:'Net weight / carton',previewCIF:'CIF price / carton',previewStock:'Available stock (cartons)',previewCalculated:'Formula value',note:'Last 3 columns are excluded. Landed-cost columns are not imported as CIF prices. Enter available stock separately for each product below; order quantities are not stock. Photos are not imported. Cached formula values require review. Existing SKUs are skipped, never overwritten.',directStockNote:'Last 3 columns are excluded. Direct import creates drafts with 0 cartons available. Set stock in Admin Control before publishing; order quantities are not stock. Photos are not imported. Cached formula values require review. Existing SKUs are skipped, never overwritten.',review:'Review calculated values (*). Uncheck rows to exclude them; correct Size/pack or price here. Enter stock for each selected row. Duplicate products must be resolved before importing.',directStockReview:'Review calculated values (*). Uncheck rows to exclude them; correct Size/pack or price here. Imported drafts start with 0 cartons available; set stock before publishing. Duplicate products must be resolved before importing.',currencyUnsupported:'CIF prices must be provided in USD or KWD. No currency conversion or landed-cost substitution is performed.',fxInvalid:'For no conversion, leave both rates, the date and source empty. Otherwise provide both positive rates, a date and source; the rate for the product currency must equal 1.',error:'Import blocked: check the format, required values, duplicates and currency or exchange-rate fields. Row: ',success:'New products imported: ',skipped:' · existing SKUs skipped: ',ready:'Rows ready: ',cancel:'Close'},ar:{open:'رفع ملف Excel',owner:'المورد / المشتري',file:'ملف Excel (.xlsx، حتى 5 ميغابايت)',origin:'بلد المنشأ (حرفان، لجميع الصفوف)',audience:'مرئي لـ (اختر دوراً أو أكثر)',audienceHint:'بعد النشر، يمكن للحسابات النشطة ذات أي دور محدد مشاهدة هذه العروض.',audienceRequired:'اختر دوراً واحداً على الأقل لجمهور المنتج.',preview:'معاينة',confirm:'استيراد كمسودات',previewRow:'الصف',previewProduct:'المنتج',previewArabic:'الاسم بالعربية',previewPack:'التعبئة',previewWeight:'الوزن الصافي / كرتون',previewCIF:'سعر CIF / كرتون',previewStock:'المخزون المتاح (كراتين)',previewCalculated:'قيمة محسوبة',note:'تُستبعد آخر 3 أعمدة. لا تُستورد أعمدة التكلفة النهائية كسعر CIF. أدخل مخزون كل منتج على حدة أدناه؛ كميات الطلب ليست مخزوناً. لا تُستورد الصور. راجع القيم المحسوبة. يتم تخطي الرموز الموجودة دون تعديلها.',directStockNote:'تُستبعد آخر 3 أعمدة. ينشئ الاستيراد المباشر مسودات بمخزون 0 كرتون. حدّث المخزون في لوحة المدير قبل النشر؛ كميات الطلب ليست مخزوناً. لا تُستورد الصور. راجع القيم المحسوبة. يتم تخطي الرموز الموجودة دون تعديلها.',review:'راجع القيم المحسوبة (*). ألغ تحديد الصفوف لاستبعادها أو صحح الحجم والسعر. أدخل مخزون كل صف محدد. يجب معالجة التكرارات قبل الاستيراد.',directStockReview:'راجع القيم المحسوبة (*). ألغ تحديد الصفوف لاستبعادها أو صحح الحجم والسعر. يبدأ مخزون المسودات المستوردة بـ 0 كرتون؛ حدّث المخزون قبل النشر. يجب معالجة التكرارات قبل الاستيراد.',currencyUnsupported:'يجب إدخال أسعار CIF بالدولار الأمريكي USD أو الدينار الكويتي KWD. لا يتم تحويل العملات أو استبدالها بتكلفة نهائية.',fxInvalid:'لعدم إجراء تحويل، اترك سعري الصرف والتاريخ والمصدر فارغة. وإلا فأدخل سعري صرف موجبين وتاريخاً ومصدراً؛ يجب أن يساوي سعر العملة الأصلية 1.',error:'تعذر الاستيراد: تحقق من التنسيق والقيم والتكرار والعملة وأسعار الصرف. الصف: ',success:'المنتجات الجديدة المستوردة: ',skipped:' · تم تخطي الرموز الموجودة: ',ready:'الصفوف الجاهزة: ',cancel:'إغلاق'}};
export function mountExcelImport(host,client,language,owners,isCurrent,onSaved,audienceOptions=[],options={}){
 const t=labels[language],directStockZero=options.stockAtImport===0;let prepared=null,loading=false;
 const countries=countryOptionsFor(language);
 const originField=`<label>${countryText[language].origin}<select name="origin" required><option value="">${countryText[language].select}</option>${countries.map(({code,name,flag})=>`<option value="${code}">${flag} ${esc(name)} (${code})</option>`).join('')}</select></label>`;
 const roles=audienceOptions.length?normalizeAudience(audienceOptions):[];
 const fixedOwner=options.fixedOwner?owners[0]:null;
 const ownerField=fixedOwner
  ?`<p>${esc(t.owner)}: ${esc(fixedOwner.name)}</p>`
  :`<label>${t.owner}<select name="owner" required><option value="">—</option>${owners.map((o,i)=>`<option value="${i}">${esc(o.name)} — ${o.channel==='source'?(language==='ar'?'مورد':'Supplier'):o.channel==='resale'?(language==='ar'?'مستورد / تاجر جملة':'Importer / Wholesaler'):(language==='ar'?'مشتري / موزع':'Buyer / Distributor')}</option>`).join('')}</select></label>`;
 const audienceField=roles.length
  ?`<fieldset class="product-audience"><legend>${t.audience}</legend><p>${t.audienceHint}</p><div class="product-audience-options">${roles.map(role=>`<label><input type="checkbox" name="audience" value="${role}"> ${esc(marketRoleLabels[language][role])}</label>`).join('')}</div></fieldset>`
  :'';
 host.innerHTML=`<details class="excel-import"><summary>${t.open}</summary><form>${ownerField}${audienceField}<label>${t.file}<input name="file" type="file" accept=".xlsx" required></label>${originField}${fxForm(language)}<p>${directStockZero?t.directStockNote:t.note}</p><button>${t.preview}</button></form><div data-preview></div><button type="button" data-confirm hidden>${t.confirm}</button><p data-status role="status"></p></details>`;
 const q=s=>host.querySelector(s),alive=()=>host.isConnected&&isCurrent();
 q('form').addEventListener('input',()=>{prepared=null;q('[data-confirm]').hidden=true;q('[data-preview]').innerHTML='';});
 q('form').addEventListener('submit',async e=>{
  e.preventDefault();if(loading)return;loading=true;prepared=null;q('[data-confirm]').hidden=true;q('form button').disabled=true;
  const form=new FormData(e.currentTarget);
  try{  const file=form.get('file');if(!file||file.size>5*1024*1024||!file.name.toLowerCase().endsWith('.xlsx'))throw Error('file');
  const audience=roles.length?form.getAll('audience').map(String).filter(role=>roles.includes(role)):undefined;
  if(roles.length&&!audience.length)throw Error('audience');
   const rows=readOrderWorkbook(new Uint8Array(await file.arrayBuffer()));
   const unsupportedCurrency=rows.find(r=>!['USD','KWD'].includes(r.currency));
   if(unsupportedCurrency)throw Error(`currency:${unsupportedCurrency.currency}`);
   const owner=fixedOwner||owners[Number(form.get('owner'))];if(!owner)throw Error('owner');
   if(!alive())return;prepared={rows,form,owner,audience};
   q('[data-preview]').innerHTML=`<p>${directStockZero?t.directStockReview:t.review}</p><div class="admin-user-table"><table><thead><tr><th>${t.previewRow}</th><th>${t.previewProduct}</th><th>${t.previewArabic}</th><th>${t.previewPack}</th><th>${t.previewWeight}</th><th>${t.previewCIF}</th><th>${t.previewStock}</th><th>${t.previewCalculated}</th></tr></thead><tbody>${rows.map(r=>`<tr><td><input type="checkbox" data-include="${r.row}" aria-label="${t.previewRow} ${r.row}" checked>${r.row}</td><td>${esc(r.name_en)}</td><td dir="rtl">${esc(r.name_ar)}</td><td><input data-pack="${r.row}" aria-label="${t.previewPack} ${r.row}" value="${esc(r.packaging)}"></td><td>${esc(r.net_weight_kg)} kg</td><td><input data-price="${r.row}" aria-label="${t.previewCIF} ${r.row}" value="${esc(r.price_per_carton)}">${esc(r.currency)}</td>${directStockZero?'<td>0</td>':`<td><input data-stock="${r.row}" type="number" min="0" step="1" inputmode="numeric" aria-label="${t.previewStock} ${r.row}" value=""></td>`}<td>${r.calculated?'*':''}</td></tr>`).join('')}</tbody></table></div>`;
   q('[data-status]').textContent=t.ready+rows.length;q('[data-confirm]').hidden=false;
  }catch(error){if(alive()){
   const currencyError=/^currency:([A-Z]{3})$/.exec(String(error.message));
   q('[data-status]').textContent=error.message==='audience'?t.audienceRequired:currencyError?`${t.currencyUnsupported} (${currencyError[1]}).`:t.error+String(error.message).slice(0,80);
  }}
  finally{loading=false;if(alive())q('form button').disabled=false;}
 });
 q('[data-confirm]').onclick=async()=>{
  if(loading||!prepared||!alive())return;loading=true;q('[data-confirm]').disabled=true;q('[data-confirm]').textContent=importFeedback[language].importing;
  try{
   const selected=prepared.rows.filter(r=>q(`[data-include="${r.row}"]`).checked).map(r=>({...r,packaging:q(`[data-pack="${r.row}"]`).value.trim(),price_per_carton:q(`[data-price="${r.row}"]`).value.trim(),stock_cartons:directStockZero?'0':q(`[data-stock="${r.row}"]`).value.trim()}));
   if(!selected.length)throw Error('empty');
   const invalidStock=directStockZero?null:selected.find(r=>!/^\d+$/.test(r.stock_cartons)||Number(r.stock_cartons)>2147483647);
   if(invalidStock)throw Error(`stock:${invalidStock.row}`);
   const payload=await prepareProducts(selected,prepared.owner,String(prepared.form.get('origin')).toUpperCase(),prepared.audience);
   for(const p of payload)Object.assign(p,fxFields(prepared.form,p.currency));
   if(!alive())return;
   let imported;
   if(options.saveProducts){
    imported=await options.saveProducts(payload);
   }else{
    const {data,error}=await client.from('fruidges_products').upsert(payload,{onConflict:'organization_id,sku',ignoreDuplicates:true}).select('id');
    if(error)throw Error();imported={inserted:data.length,skipped:payload.length-data.length};
   }
   if(!alive())return;
   q('[data-status]').textContent=t.success+imported.inserted+(imported.skipped?`${t.skipped}${imported.skipped}`:'');
   prepared=null;q('[data-confirm]').hidden=true;onSaved();
  }catch(error){if(alive()){
   const stockError=/^stock:(\d+)$/.exec(String(error.message));
   const status=q('[data-status]');
   status.textContent=stockError?`${importFeedback[language].stockRequired}${stockError[1]}`:String(error.message)==='fx'?t.fxInvalid:t.error+String(error.message).slice(0,80);
   status.scrollIntoView({block:'nearest'});
   if(stockError)q(`[data-stock="${stockError[1]}"]`)?.focus();
  }}
  finally{loading=false;if(alive()){q('[data-confirm]').disabled=false;q('[data-confirm]').textContent=t.confirm;}}
 };
}
