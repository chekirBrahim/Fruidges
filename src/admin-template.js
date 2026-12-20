import {escapeHtml as e, formatMoney, formatPricePerKg} from './catalog-format.js';
import {formatKuwaitDateTime, toKuwaitDateTimeInput} from './supplier-order-settings.js';

export function parsePriceCsv(text, products) {
  const rows=String(text).replace(/^\uFEFF/,'').trim().split(/\r?\n/).filter(Boolean);
  if(rows.shift()?.trim().toUpperCase()!=='SKU,CIF_USD')throw new Error('CSV header must be SKU,CIF_USD.');
  if(!rows.length||rows.length>500)throw new Error('CSV must contain 1–500 price rows.');
  const seen=new Set();
  return rows.map((line,index)=>{
    const match=/^\s*"?([^",]+)"?\s*,\s*"?(\d+(?:\.\d{1,3})?)"?\s*$/.exec(line);
    if(!match)throw new Error(`Invalid CSV row ${index+2}.`);
    const sku=match[1].trim(), candidates=products.filter(p=>p.sku===sku);
    if(seen.has(sku)||candidates.length!==1||candidates[0].currency!=='USD'||candidates[0].price_term!=='CIF')throw new Error(`Row ${index+2}: SKU must be unique and belong to this supplier with CIF USD pricing.`);
    seen.add(sku);return {product:candidates[0],price:match[2]};
  });
}

// Presentation adapter for admin-controle.html. It never owns or persists business data.
export function adminTemplate(view) {
  const {role, organization, organizations, products, available, selected, language, ui, busy, status, statusLabel, legacy, identity, actorSelection, organizationSelection, adminViews, activeAdminView, supplierOrderMinimums, supplierOrderMinimumsLoaded, supplierOrderMinimumsError, variant, selectedOrganizationCountry, directoryLoading, directoryError, orders, tab} = view;
  const ar=language==='ar';
  const bis=variant==='bis';
  const l=(en,arabic)=>e(ar?arabic:en);
  const missing=l('Not configured','غير مهيأ');
  const minimums=Array.isArray(supplierOrderMinimums)?supplierOrderMinimums:[];
  const minimumsFor=organizationId=>minimums.find(row=>row.organization_id===organizationId);
  const minimumText=(row,key,unit)=>row?.[key]==null?l('Not configured','غير مهيأ'):`${e(row[key])} ${unit}`;
  const scheduleText=value=>value?`${e(formatKuwaitDateTime(value,language))} (${l('Kuwait time','بتوقيت الكويت')})`:l('Not configured','غير مهيأ');
  const productIndicatorOptions=[
    {field:'is_best_price',icon:'🔥',en:'Best price',ar:'أفضل سعر'},
    {field:'is_new_item',icon:'🌟',en:'New item',ar:'منتج جديد'},
    {field:'is_price_down',icon:'🔻',en:'Price reduced',ar:'انخفاض السعر',variant:'down'}
  ];
  const productIndicatorBadges=p=>productIndicatorOptions.filter(item=>p[item.field]===true).map(item=>
    `<span class="product-indicator-badge" title="${l(item.en,item.ar)}" aria-label="${l(item.en,item.ar)}">${item.icon}</span>`).join('');
  const productIndicatorControls=p=>`<div class="icon-toggles" aria-label="${l('Product highlights','مميزات المنتج')}">
    ${productIndicatorOptions.map(item=>`<button type="button" class="icon-toggle-btn${p[item.field]?' active':''}${item.variant?' '+item.variant:''}"
      data-template-indicator="${item.field}" data-template-product="${e(p.id)}"
      aria-label="${l(item.en,item.ar)}" aria-pressed="${p[item.field]===true}"
      title="${l(item.en,item.ar)}"${busy?' disabled':''}>${item.icon}</button>`).join('')}
  </div>`;
  const minimumSummary=organizationId=>{
    if(supplierOrderMinimumsError)return l('Unavailable','غير متاح');
    if(!supplierOrderMinimumsLoaded)return l('Loading…','جارٍ التحميل…');
    const row=minimumsFor(organizationId);
    return `${l('Cartons','كراتين')}: ${minimumText(row,'minimum_order_quantity_cartons',l('cartons','كراتين'))} · ${l('Pallets','طبالي')}: ${minimumText(row,'minimum_order_pallets',l('pallets','طبالي'))} · ${l('Cut-off','الإغلاق')}: ${scheduleText(row?.pre_order_cutoff_at)} · ${l('Kuwait ETA','موعد الوصول للكويت')}: ${scheduleText(row?.kuwait_arrival_eta)} · ${l('Flight / ULD','الرحلة / وحدة التحميل')}: ${e(row?.cold_chain_flight_uld_reference||l('Not configured','غير مهيأ'))}`;
  };
  const roleNames={supplier:['Supplier','المورّد'],importer:['Importer & Wholesale','المستورد والجملة'],distributor:['Distributor','الموزع المعتمد'],horeca:['HoReCa & Retailer','الفنادق والمطاعم']};
  const button=(text,attrs='',style='outline')=>`<button type="button" class="btn btn-${style} btn-sm" ${attrs}>${text}</button>`;
  const unavailable=(text)=>button(text,`disabled title="${missing}"`);
  const field=(name,value='',type='text')=>`<label class="field">${name}<input class="input" type="${type}" value="${e(value)}" placeholder="${missing}" disabled></label>`;
  const card=(title,subtitle,content,actions='',className='')=>`<section class="card${className?` ${className}`:''}"><div class="card-header"><div><h2 class="card-title">${title}</h2><p class="card-subtitle">${subtitle}</p></div>${actions}</div>${content}</section>`;
  const price=p=>e(formatMoney(p.price_per_carton,p.currency));
  const kg=p=>e(formatPricePerKg(p.price_per_carton,p.net_weight_kg,p.currency));
  const thumb=p=>p.imageUrl?`<img class="lot-thumb" src="${e(p.imageUrl)}" alt="${e(ar?p.name_ar:p.name_en)}" loading="lazy">`:`<span class="lot-thumb text-xs">${l('No photo','لا توجد صورة')}</span>`;
  const countryFlag=code=>/^[A-Z]{2}$/i.test(String(code||''))
    ?String.fromCodePoint(...[...String(code).toUpperCase()].map(letter=>127397+letter.charCodeAt(0))):'🌐';
  const supplierProductStatus=p=>role!=='supplier'?'':`<div class="flex items-center gap-2 mt-1"><span class="badge ${p.status==='draft'?'badge-amber':'badge-mint'}">${p.status==='draft'?l('Draft','مسودة'):l('Published','منشور')}</span>${p.status==='draft'?button(l('Publish','نشر'),`data-publish="${e(p.id)}" ${busy?'disabled':''}`,'mint'):''}</div>`;
  const name=p=>`<div class="font-bold">${e(ar?p.name_ar:p.name_en)}</div><div class="ar text-emerald text-xs">${e(ar?p.name_en:p.name_ar)}</div><div class="text-xs text-muted">${e(p.sku)}</div>${supplierProductStatus(p)}${role==='importer'&&ui.mode==='compact'?productIndicatorBadges(p):''}`;
  const country=code=>{try{return `${String(code).replace(/./g,c=>String.fromCodePoint(c.charCodeAt(0)+127397))} ${new Intl.DisplayNames([language],{type:'region'}).of(code)}`;}catch{return code;}};
  const originLabel=p=>p.origin_country?e(country(String(p.origin_country).toUpperCase())):l('Origin not provided','بلد المنشأ غير محدد');
  const sellerName=p=>{
    const seller=organizations.find(item=>item.id===p.organization_id);
    return seller?.name?e(seller.name):l('Seller unavailable','البائع غير متاح');
  };
  const stockState=p=>{
    const raw=p.stock_cartons;
    if(raw===null||raw===undefined||String(raw).trim()==='')return 'unknown';
    const stock=Number(raw);
    return !Number.isSafeInteger(stock)||stock<0?'unknown':stock>0?'in_stock':'out_of_stock';
  };
  const stockLabel=p=>{
    const state=stockState(p);
    if(state==='unknown')return l('Stock not specified','المخزون غير محدد');
    if(state==='out_of_stock')return l('Out of stock','نفد المخزون');
    return `${e(p.stock_cartons)} ${l('cartons available','كراتين متوفرة')}`;
  };
  const commercialTerms=p=>{
    if(!p.price_term)return l('Price term unavailable','شرط السعر غير محدد');
    const isCif=String(p.price_term).toUpperCase()==='CIF';
    const destination=p.price_destination?e(p.price_destination):l('Not specified','غير محدد');
    return `${e(p.price_term)}${isCif?` · ${l('CIF destination','وجهة CIF')}: ${destination}`:''}`;
  };
  const originButtons=(rows,cls='country-grid')=>`<div class="${cls} mb-3">${button(l('All Origins','كل المناشئ'),'data-template-origin=""',ui.origin?'outline':'primary')}${[...new Set(rows.map(p=>p.origin_country).filter(Boolean))].map(code=>button(e(country(code)),`data-template-origin="${e(code)}"`,ui.origin===code?'primary':'outline')).join('')}</div>${role==='supplier'?supplierCatalogFilters()+supplierNewProductForm():''}`;
  const filter=rows=>role==='supplier'?supplierCatalogFilter(rows):rows.filter(p=>(!ui.origin||p.origin_country===ui.origin)&&(!ui.category||p.category_en===ui.category)&&(!ui.search||`${p.name_en} ${p.name_ar} ${p.sku}`.toLowerCase().includes(ui.search.toLowerCase())));
  const supplierCatalogFilter=rows=>{
    const query=String(ui.supplierSearch||'').trim().toLocaleLowerCase();
    return rows.filter(p=>{
      if(ui.origin&&p.origin_country!==ui.origin)return false;
      if(query&&!`${p.name_en||''} ${p.name_ar||''} ${p.sku||''}`.toLocaleLowerCase().includes(query))return false;
      if(ui.supplierIndicator&&p[ui.supplierIndicator]!==true)return false;
      const rawStock=p.stock_cartons;
      const stock=rawStock===null||rawStock===undefined||String(rawStock).trim()===''?null:Number(rawStock);
      const stockState=stock===null||!Number.isSafeInteger(stock)||stock<0?'unknown':stock>0?'in_stock':'out_of_stock';
      return !ui.supplierStock||ui.supplierStock===stockState;
    });
  };
  const supplierCatalogFilters=()=>`<div class="form-grid cols-3 mb-3">
    <label class="field">${l('Search product name or SKU','ابحث باسم المنتج أو الرمز')}<input class="input" type="search" value="${e(ui.supplierSearch||'')}" data-template-supplier-search></label>
    <label class="field">${l('Product highlight','ميزة المنتج')}<select class="select" data-template-supplier-indicator>
      <option value=""${ui.supplierIndicator?'':' selected'}>${l('All highlights','كل الميزات')}</option>
      ${productIndicatorOptions.map(item=>`<option value="${item.field}"${ui.supplierIndicator===item.field?' selected':''}>${l(item.en,item.ar)}</option>`).join('')}
    </select></label>
    <label class="field">${l('Stock availability','توفر المخزون')}<select class="select" data-template-supplier-stock>
      ${[['',l('All stock levels','كل مستويات المخزون')],['in_stock',l('In stock (cartons)','متوفر (كراتين)')],['out_of_stock',l('Out of stock','نفد المخزون')],['unknown',l('Stock not specified','المخزون غير محدد')]].map(([value,label])=>`<option value="${value}"${(ui.supplierStock||'')===value?' selected':''}>${label}</option>`).join('')}
    </select></label>
  </div>`;
  const supplierNewProductForm=(title=l('Add product to supplier','إضافة منتج للمورد'))=>`<details class="ac-supplier-add-product mb-3">
    <summary class="btn btn-primary btn-sm">+ ${title}</summary>
    <form data-create-product class="form-grid cols-2 mt-3">
      <label class="field">${l('SKU','رمز المنتج')}<input class="input" name="sku" maxlength="80" required></label>
      <label class="field">${l('Name (English)','الاسم بالإنجليزية')}<input class="input" name="name_en" maxlength="200" required></label>
      <label class="field">${l('Name (Arabic)','الاسم بالعربية')}<input class="input" name="name_ar" maxlength="200" dir="rtl" required></label>
      <label class="field">${l('Origin country code','رمز بلد المنشأ')}<input class="input" name="origin_country" maxlength="2" pattern="[A-Za-z]{2}" required dir="ltr"></label>
      <label class="field">${l('Packaging','التعبئة')}<input class="input" name="packaging" maxlength="120" required></label>
      <label class="field">${l('Net weight / carton (kg)','الوزن الصافي / كرتون (كغ)')}<input class="input" name="net_weight_kg" type="number" min="0.001" step="0.001" required></label>
      <label class="field">${l('Available stock (cartons)','المخزون المتاح (كراتين)')}<input class="input" name="stock_cartons" type="number" min="0" step="1" value="0" required></label>
      <label class="field">${l('Price per carton','السعر لكل كرتون')}<input class="input" name="price_per_carton" type="number" min="0" step="0.001" required></label>
      <label class="field">${l('Currency','العملة')}<select class="select" name="currency"><option value="USD">USD</option><option value="KWD">KWD</option></select></label>
      <label class="field">${l('Price term','شرط السعر')}<select class="select" name="price_term"><option value="CIF">CIF</option><option value="FOB">FOB</option><option value="EXW">EXW</option></select></label>
      <label class="field">${l('CIF destination, if known','وجهة CIF إن كانت معروفة')}<input class="input" name="price_destination" maxlength="160"></label>
      <label class="field">${l('Lot photo (optional)','صورة الدفعة (اختيارية)')}<input class="input" name="image" type="file" accept="image/jpeg,image/png,image/webp"></label>
      <p class="text-xs text-muted">${l('JPG, PNG or WebP · Up to 5 MB','JPG أو PNG أو WebP · حتى 5 ميغابايت')} ${l('New products are saved as drafts for review.','تُحفظ المنتجات الجديدة كمسودات للمراجعة.')}</p>
      <p data-create-status role="status" aria-live="polite"></p>
      <button class="btn btn-primary btn-sm" type="submit">${l('Save as draft','حفظ كمسودة')}</button>
    </form>
  </details>`;
  const categories=rows=>`<div class="flex flex-wrap gap-1">${button(l('All','الكل'),'data-template-category=""',!ui.category?'primary':'outline')}${[...new Set(rows.map(p=>p.category_en).filter(Boolean))].map(c=>button(e(c),`data-template-category="${e(c)}"`,ui.category===c?'primary':'outline')).join('')}</div>`;
  const search=()=>`<input class="input" style="max-width:240px" aria-label="${l('Search produce','البحث عن المنتجات')}" placeholder="${l('Search SKU, English or Arabic…','ابحث بالرمز أو الاسم…')}" value="${e(ui.search)}" data-template-search>`;
  const qty=p=>Number(selected[p.id]||0);
  const add=(p,n)=>button(`+${n}`,`data-quantity="${n}" data-product="${e(p.id)}" ${busy||qty(p)>=Number(p.stock_cartons)?'disabled':''}`,'mint');
  const decimal=v=>{const m=/^(\d+)(?:\.(\d{1,3}))?$/.exec(String(v));return m?BigInt(m[1])*1000n+BigInt((m[2]||'').padEnd(3,'0')):null;};
  const dec=n=>`${n/1000n}.${String(n%1000n).padStart(3,'0')}`;
  const lines=available.filter(p=>qty(p)>0);
  const totals=new Map();let boxes=0,weight=0n,weightKnown=true;
  for(const p of lines){const n=qty(p),v=decimal(p.price_per_carton),w=decimal(p.net_weight_kg);boxes+=n;if(w===null)weightKnown=false;else weight+=w*BigInt(n);if(v!==null)totals.set(p.currency,(totals.get(p.currency)||0n)+v*BigInt(n));}
  const total=[...totals].map(([currency,value])=>e(formatMoney(dec(value),currency))).join(' · ')||'—';
  const totalWeight=weightKnown?dec(weight):'—';
  const supplierMinimumsList=()=>{
    const suppliers=[...new Set(available.filter(product=>product.sales_channel==='source').map(product=>product.organization_id).filter(Boolean))];
    if(!suppliers.length)return '';
    return `<div class="ac-formula"><strong>${l('Supplier order minimums','الحدود الدنيا لطلبات المورد')}</strong>${suppliers.map(id=>`<p>${e(organizations.find(item=>item.id===id)?.name||l('Supplier','المورد'))}: ${e(minimumSummary(id))}</p>`).join('')}</div>`;
  };
  const moq=()=>`<div class="flex justify-between text-xs mb-1"><span>${l('Airfreight Consolidation MOQ','الحد الأدنى لتجميع الشحن الجوي')}</span><strong>${missing}</strong></div><div class="progress-track"><div class="progress-fill" style="width:0"></div></div>${supplierMinimumsList()}`;
  const orgSelect=()=>bis?'':`<select class="select" data-template-organization aria-label="${l('Acting organization','المؤسسة الحالية')}">${organizations.filter(o=>o.membership_counts?.[role]?.active>0).map(o=>`<option value="${e(o.id)}" ${organization?.id===o.id?'selected':''}>${e(o.name)}</option>`).join('')}</select>`;
  const empty=()=>`<p class="text-muted ac-empty">${l('No matching products.','لا توجد منتجات مطابقة.')}</p>`;
  const compactProductList=rows=>`<div class="ac-compact-list">${rows.map(p=>`<button class="compact-row ${qty(p)?'in-po':''}" data-template-detail="${e(p.id)}">
    <span class="compact-product-identity">${thumb(p)}<span class="compact-product-copy">
      <span class="compact-product-title-en">${e(p.name_en||l('Name not provided','الاسم غير محدد'))}</span>
      <span class="compact-product-title-ar ar" lang="ar" dir="rtl">${e(p.name_ar||l('Name not provided','الاسم غير محدد'))}</span>
      <span class="compact-product-reference">${l('SKU','الرمز')}: <bdi dir="ltr">${e(p.sku||'—')}</bdi> · ${e(p.packaging||l('Packaging not specified','التعبئة غير محددة'))} · ${e(p.net_weight_kg??'—')} kg / ${l('carton','كرتون')}</span>
      <span class="compact-product-seller">${l('Supplier','المورد')}: ${sellerName(p)} · ${originLabel(p)}</span>
    </span></span>
    <span class="compact-product-offer">
      <span class="compact-product-prices">
        <span class="compact-product-price"><small>${l('Price / carton','السعر / كرتون')}</small><strong>${price(p)}</strong></span>
        <span class="compact-product-price"><small>${l('Price / kg','السعر / كغ')}</small><strong>${kg(p)}</strong></span>
      </span>
      <span class="badge ${stockState(p)==='in_stock'?'badge-mint':stockState(p)==='out_of_stock'?'badge-amber':'badge-slate'}">${stockLabel(p)}</span>
      <span class="compact-product-term">${commercialTerms(p)}</span>
      <span class="compact-product-signals">${productIndicatorBadges(p)}${qty(p)?`<span class="badge badge-mint">${qty(p)} ${l('in cart','في السلة')}</span>`:''}</span>
    </span>
  </button>`).join('')||empty()}</div>`;
  const productCards=(rows,horeca=false)=>horeca
    ?`<div class="cards-grid">${rows.map(p=>`<article class="produce-card ${qty(p)?'in-po':''}"><button type="button" class="ac-product-detail" data-template-detail="${e(p.id)}"><span class="flex items-start gap-3">${thumb(p)}<span>${name(p)}<span class="text-xs text-muted">${e(p.packaging)} · ${e(p.net_weight_kg)} kg</span></span></span></button>${productIndicatorBadges(p)}<div class="ac-prices"><div><small>${e(p.currency)} / ${l('Box','كرتون')}</small><strong>${price(p)}</strong></div><div><small>${l('Price / KG','السعر / كغ')}</small><strong>${kg(p)}</strong></div></div><div class="flex justify-between items-center gap-2"><div class="flex gap-1">${[1,5,10].map(n=>add(p,n)).join('')}</div>${button(qty(p)?`${qty(p)} ${l('in cart','في السلة')}`:l('Details','التفاصيل'),`data-template-detail="${e(p.id)}"`)}</div></article>`).join('')||empty()}</div>`
    :`<div class="cards-grid">${rows.map(p=>`<article class="produce-card ${qty(p)?'in-po':''}"><button type="button" class="ac-product-detail" data-template-detail="${e(p.id)}"><span class="flex items-start gap-3">${thumb(p)}<span>${name(p)}<span class="text-xs text-muted">${e(p.packaging||l('Packaging not specified','التعبئة غير محددة'))} · ${e(p.net_weight_kg??'—')} kg / ${l('carton','كرتون')}</span></span></span></button>${productIndicatorBadges(p)}<div class="ac-product-meta"><span>${l('Origin','المنشأ')}: ${originLabel(p)}</span><span>${l('Supplier','المورد')}: ${sellerName(p)}</span><span>${l('Stock','المخزون')}: ${stockLabel(p)}</span><span>${commercialTerms(p)}</span></div><div class="ac-prices"><div><small>${e(p.currency)} / ${l('Carton','كرتون')}</small><strong>${price(p)}</strong></div><div><small>${l('Price / KG','السعر / كغ')}</small><strong>${kg(p)}</strong></div></div><div class="flex justify-between items-center gap-2"><div class="flex gap-1">${[10,50].map(n=>add(p,n)).join('')}</div>${button(qty(p)?`${qty(p)} ${l('in cart','في السلة')}`:l('Details','التفاصيل'),`data-template-detail="${e(p.id)}"`)}</div></article>`).join('')||empty()}</div>`;
  const supplierSettingsForm=()=>`<form data-supplier-order-settings data-organization-id="${e(organization?.id||'')}">
    <div class="form-grid cols-3">
      <label class="field">${l('Pre-order cut-off date and time (Kuwait time)','تاريخ ووقت إغلاق الطلب المسبق (بتوقيت الكويت)')}<input class="input" type="datetime-local" name="pre_order_cutoff_at" step="60" dir="ltr" value="${e(toKuwaitDateTimeInput(minimumsFor(organization?.id)?.pre_order_cutoff_at))}"></label>
      <label class="field">${l('Kuwait arrival ETA (Kuwait time)','الوقت المتوقع للوصول إلى الكويت (بتوقيت الكويت)')}<input class="input" type="datetime-local" name="kuwait_arrival_eta" step="60" dir="ltr" value="${e(toKuwaitDateTimeInput(minimumsFor(organization?.id)?.kuwait_arrival_eta))}"></label>
      <label class="field">${l('Cold-chain flight / ULD reference','مرجع رحلة الشحن المبرد / وحدة التحميل')}<input class="input" type="text" name="cold_chain_flight_uld_reference" maxlength="160" value="${e(minimumsFor(organization?.id)?.cold_chain_flight_uld_reference||'')}"></label>
    </div>
    <div class="form-grid cols-2">
      <label class="field">${l('Minimum order quantity (cartons)','الحد الأدنى لكمية الطلب (كراتين)')}<input class="input" type="number" name="minimum_order_quantity_cartons" min="1" max="2147483647" step="1" value="${e(minimumsFor(organization?.id)?.minimum_order_quantity_cartons??'')}"></label>
      <label class="field">${l('Minimum order pallets','الحد الأدنى لعدد الطبالي')}<input class="input" type="number" name="minimum_order_pallets" min="1" max="2147483647" step="1" value="${e(minimumsFor(organization?.id)?.minimum_order_pallets??'')}"></label>
    </div>
    <p data-supplier-order-settings-status role="${supplierOrderMinimumsError?'alert':'status'}" aria-live="polite">${supplierOrderMinimumsError?l('Supplier order settings could not be loaded. Confirm migration 19.','تعذر تحميل إعدادات طلب المورد. تحقق من تطبيق الترحيل 19.'):!supplierOrderMinimumsLoaded?l('Loading supplier order settings…','جارٍ تحميل إعدادات طلب المورد…'):''}</p>
    <button class="btn btn-primary btn-sm" type="submit"${busy||!supplierOrderMinimumsLoaded||supplierOrderMinimumsError?' disabled':''}>${l('Save supplier settings','حفظ إعدادات المورد')}</button>
  </form>`;
  const cutOff=()=>card(l('Pre-Order Cut-Off Schedule & Kuwait Airfreight ETA','موعد إغلاق الطلب المسبق وموعد وصول الشحن الجوي'),l('Optional supplier-wide schedule and order minimums. Dates and times use Kuwait time.','جدول وحدود اختيارية على مستوى المورد. التواريخ والأوقات بتوقيت الكويت.'),supplierSettingsForm(),'','ac-supplier-settings');
  const exporter=()=>cutOff()+card(l('Supplier Export Catalog & Price List','كتالوج التصدير وقائمة أسعار الموردين'),l('Filter supplier products by origin and manage their live price list and photos.','صفِّ منتجات المورد حسب المنشأ وأدر قائمة الأسعار والصور المباشرة.'),`${originButtons(products)}<div class="flex justify-end items-center gap-3 mb-3">${button(l('⬆ Upload Price CSV','⬆ تحميل أسعار CSV'),'data-template-dialog="import"')}${button(l('⬇ Export CSV','⬇ تصدير CSV'),'data-template-export')}</div><div class="ac-icon-legend text-xs">${l('Product List Icons','رموز قائمة المنتجات')}: 🔥 ${l('Best Price','أفضل سعر')} · 🌟 ${l('New Item','منتج جديد')} · 🔻 ${l('Price Down','انخفاض السعر')} — ${missing}</div><div class="table-wrap"><table><thead><tr>${[l('Lot / Photo','الدفعة / الصورة'),l('Icons','الرموز'),l('Pack / Net KG','التعبئة / الوزن'),l('Price / Box','السعر / كرتون'),l('Add / Load Photo','إضافة / تحميل صورة')].map(h=>`<th>${h}</th>`).join('')}</thead><tbody>${filter(products).map(p=>`<tr><td><div class="flex items-center gap-3">${thumb(p)}<div>${name(p)}</div></div></td><td>${productIndicatorControls(p)}</td><td><strong>${e(p.packaging)}</strong><div class="text-xs">${e(p.net_weight_kg)} kg</div></td><td>${button(price(p),`data-template-edit="${e(p.id)}"`)}<div class="text-xs text-muted">${e(p.price_term)} · ${e(p.price_destination||'—')}</div></td><td>${button(l('📷 Load Photo','📷 تحميل صورة'),`data-template-edit="${e(p.id)}"`)}</td></tr>`).join('')||`<tr><td colspan="5">${empty()}</td></tr>`}</tbody></table></div>`);
  const engine=()=>card(l('🧮 Live CIF USD to KD Landed Cost Engine','🧮 حساب التكلفة النهائية من USD إلى KWD'),l('Airfreight & clearance pool distributed per net kilogram','توزيع تكلفة الشحن والتخليص حسب الوزن الصافي'),`<div class="form-grid cols-3">${field(l('FX Rate (1 USD to KD)','سعر صرف الدولار إلى الدينار'),'','number')}${field(l('Airfreight & Clearance Pool (KD)','إجمالي الشحن والتخليص بالدينار'),'','number')}${field(l('Consolidation Pool Basis (KG)','وزن تجميع الشحنة (كغ)'),'','number')}</div><div class="ac-formula">${l('Formula','المعادلة')}: Landed / Box = (CIF × FX) + (Net KG × Freight / KG)</div>`,`<span class="badge badge-mint">${missing}</span>`);
  const importerSchedule=()=>{
    const supplierProduct=(available||[]).find(product=>product.organization_id);
    const row=supplierProduct?minimumsFor(supplierProduct.organization_id):null;
    const cutoff=Date.parse(row?.pre_order_cutoff_at||'');
    const arrival=row?.kuwait_arrival_eta?scheduleText(row.kuwait_arrival_eta):missing;
    const cutoffOpen=Number.isFinite(cutoff)&&cutoff>Date.now();
    const cutoffDisplay=row?.pre_order_cutoff_at
      ?`${e(formatKuwaitDateTime(row.pre_order_cutoff_at,language))} (${l('Kuwait time','بتوقيت الكويت')})`
      :missing;
    const quantity=row?.minimum_order_quantity_cartons;
    const pallets=row?.minimum_order_pallets;
    const quantityText=quantity==null?missing:`${e(quantity)} ${l('cartons','كراتين')}`;
    const palletsText=pallets==null?missing:`${e(pallets)} ${l('pallet','طبالي')}`;
    return `<section class="ac-importer-schedule lg-col-5" aria-label="${l('Cut-Off Order Time and ETA','وقت إغلاق الطلب والموعد المتوقع')}">
      <div class="ac-importer-schedule__header">
        <div class="ac-importer-schedule__identity">
          <span class="ac-importer-schedule__icon" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></span>
          <div><h2>${l('Cut-Off Order Time &amp; ETA','وقت إغلاق الطلب والموعد المتوقع')}</h2><p>${l('Airfreight booking window to Kuwait','نافذة حجز الشحن الجوي إلى الكويت')}</p></div>
        </div>
        ${supplierOrderMinimumsError
          ?`<span class="ac-importer-schedule__status is-locked">${l('Unavailable','غير متاح')}</span>`
          :`<span class="ac-importer-schedule__status${cutoffOpen?' is-open':' is-locked'}">${cutoffOpen?l('Window Open','النافذة مفتوحة'):l('Window Closed','النافذة مغلقة')}</span>`}
      </div>
      <div class="ac-importer-schedule__body">
        <div class="ac-importer-schedule__cutoff"><small>${l('PRE-ORDER CUT-OFF TIME','وقت إغلاق الطلب المسبق')}</small><strong dir="ltr">${cutoffDisplay}</strong></div>
        <div class="ac-importer-schedule__eta"><small>${l('KUWAIT CARGO ARRIVAL ETA','موعد وصول الشحنة إلى الكويت')}</small><strong dir="ltr">${arrival}</strong></div>
        <div class="ac-importer-schedule__details">
          <div><small>${l('FLIGHT ROUTE','مسار الرحلة')}</small><strong dir="ltr">${row?.cold_chain_flight_uld_reference?e(row.cold_chain_flight_uld_reference):missing}</strong></div>
          <div><small>${l('MOQ / MOP','الحد الأدنى للطلب')}</small><strong dir="ltr">${quantityText} · ${palletsText}</strong></div>
        </div>
      </div>
    </section>`;
  };
  const importerStatusReport=()=>{
    const liveOrders=Array.isArray(orders)?orders:[];
    const ownOrders=organization?liveOrders.filter(order=>order.buyer_organization_id===organization.id||order.seller_organization_id===organization.id):[];
    const pendingOrders=ownOrders.filter(order=>order.status==='in_progress');
    const confirmedOrders=ownOrders.filter(order=>order.status==='confirmed');
    const pendingAmount=pendingOrders.reduce((total,order)=>total+(order.items||[]).reduce((sum,item)=>{
      const unit=Number(item.unit_price)||0;
      return sum+unit*(Number(item.cartons)||0);
    },0),0);
    const paidAmount=confirmedOrders.reduce((total,order)=>total+(order.items||[]).reduce((sum,item)=>{
      const unit=Number(item.unit_price)||0;
      return sum+unit*(Number(item.cartons)||0);
    },0),0);
    const shipmentCount=ownOrders.filter(order=>order.status==='confirmed'||order.status==='in_progress').length;
    const totalBoxes=ownOrders.reduce((total,order)=>total+(order.items||[]).reduce((sum,item)=>sum+(Number(item.cartons)||0),0),0);
    const supplierProduct=(available||[]).find(product=>product.organization_id);
    const row=supplierProduct?minimumsFor(supplierProduct.organization_id):null;
    const cutoff=Date.parse(row?.pre_order_cutoff_at||'');
    const cutoffOpen=Number.isFinite(cutoff)&&cutoff>Date.now();
    const cutoffLabel=row?.pre_order_cutoff_at?e(formatKuwaitDateTime(row.pre_order_cutoff_at,language)):missing;
    const etaLabel=row?.kuwait_arrival_eta?scheduleText(row.kuwait_arrival_eta):missing;
    const flightRoute=row?.cold_chain_flight_uld_reference||missing;
    const quantity=row?.minimum_order_quantity_cartons;
    const pallets=row?.minimum_order_pallets;
    const pendingRows=pendingOrders.map(order=>`<div class="ac-importer-invoice-row">
      <div class="ac-importer-invoice-main"><div><strong dir="ltr">${e(order.reference||order.id)}</strong><span class="ac-importer-invoice-badge">${l('Pending','معلق')}</span></div>
      <p>${l('Seller','البائع')}: ${e(order.seller_company_name||'—')} · ${e(order.items?.length||0)} ${l('lines','أصناف')} · ${l('Awaiting seller confirmation','بانتظار تأكيد البائع')}</p></div>
      <strong class="ac-importer-invoice-amount" dir="ltr">—</strong>
    </div>`).join('');
    return `<div class="ac-importer-status stack-md">
      <section class="surface-card card-pad stack-md">
        <div class="row-between ac-importer-status__heading">
          <div class="row ac-importer-status__identity"><span class="ac-importer-status__flag" aria-hidden="true">${e(countryFlag(String(organization?.country_code||'')))}</span><div><h2>${e(organization?.name||'—')} — ${l('Status Report','تقرير حالة المورد')}</h2><p>${l('Live purchase orders, pending confirmations and shipment status','طلبات الشراء المباشرة والتأكيدات المعلقة وحالة الشحنات')}</p></div></div>
          <span class="badge badge-slate font-mono-tabular">${l('Live Data','بيانات مباشرة')}</span>
        </div>
        <div class="grid-kpi-4">
          <div class="kpi-card kpi-card--rose"><div class="kpi-label"><span>${l('Outstanding Balance','الرصيد المستحق')}</span><span aria-hidden="true">◷</span></div><div class="kpi-val" dir="ltr">${l(pendingOrders.length?'—':'$0.00',pendingOrders.length?'—':'0.00 $')}</div><div class="kpi-sub">${l('Live pending orders','طلبات معلقة مباشرة')}</div></div>
          <div class="kpi-card kpi-card--amber"><div class="kpi-label"><span>${l('Pending Invoices','الفواتير المعلقة')}</span><span aria-hidden="true">!</span></div><div class="kpi-val">${pendingOrders.length} <span>${l(pendingOrders.length===1?'invoice':'invoices',pendingOrders.length===1?'فاتورة':'فواتير')}</span></div><div class="kpi-sub">${pendingOrders.length?l('Awaiting confirmation','بانتظار التأكيد'):l('All invoices settled','جميع الفواتير مسددة')}</div></div>
          <div class="kpi-card kpi-card--slate"><div class="kpi-label"><span>${l('Paid & Settled','المدفوع والمسدد')}</span><span aria-hidden="true">✓</span></div><div class="kpi-val" dir="ltr">${paidAmount?e(formatMoney(String(paidAmount),'USD')):'$0.00'}</div><div class="kpi-sub">${confirmedOrders.length} ${l('settled','مسددة')} · ${l('CN','إشعار دائن')} $0.00</div></div>
          <div class="kpi-card kpi-card--slate"><div class="kpi-label"><span>${l('Total Shipments','إجمالي الشحنات')}</span><span aria-hidden="true">◇</span></div><div class="kpi-val">${shipmentCount} <span>(${totalBoxes} ${l('bx','صندوق')})</span></div><div class="kpi-sub">${l('Live PO records','سجلات الطلب المباشرة')}</div></div>
        </div>
      </section>
      <section class="surface-card card-pad stack-sm">
        <div class="row-between ac-importer-status__invoices-heading"><div class="row"><span class="section-header-icon icon-amber" aria-hidden="true">▤</span><div><h3>${l('Pending Invoices & Days to Pay','الفواتير المعلقة وأيام الاستحقاق')}</h3><p>${pendingOrders.length?l(`${pendingOrders.length} open purchase orders (oldest first)`,`${pendingOrders.length} أمر شراء مفتوح (الأقدم أولاً)`):l('No open pending purchase orders','لا توجد أوامر شراء معلقة')}</p></div></div>${pendingOrders.length?`<span class="badge badge-rose">${l('Due','المستحق')}: —</span>`:''}</div>
        ${pendingRows||`<div class="kpi-card kpi-card--emerald ac-importer-status__settled">${l('No pending purchase orders. All visible live orders are settled or cancelled.','لا توجد أوامر شراء معلقة. جميع الطلبات المباشرة الظاهرة مسددة أو ملغاة.')}</div>`}
      </section>
      <div class="grid-12">
        ${importerSchedule()}
        <section class="surface-card card-pad stack-sm lg-col-7">
          <div class="row-between ac-importer-status__tracking-heading"><div class="row"><span class="section-header-icon icon-sky" aria-hidden="true">✈</span><div><h3>${l('PO Shipment Tracking Status','حالة تتبع شحنة أمر الشراء')}</h3><p>${l('Latest shipment consignment, flight legs, AWB & KWI clearance','تتبع آخر شحنة ومسار الرحلة والبوليصة وتخليص الكويت')}</p></div></div><span class="badge badge-slate">${l('Latest Shipment','آخر شحنة')}</span></div>
          <div class="ac-importer-status__tracking-empty">${l('No active PO consignment is tracked for this organization yet.','لا توجد شحنة نشطة مسجلة لهذه المؤسسة حتى الآن.')}</div>
        </section>
      </div>
    </div>`;
  };
  const importerOrderAndPo=()=>{
    const sourceOrders=(Array.isArray(orders)?orders:[])
      .filter(order=>order.buyer_organization_id===organization?.id&&order.seller_channel==='source')
      .slice()
      .sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||'')));
    const priorByProduct=new Map();
    for(const order of sourceOrders){
      for(const item of order.items||[]){
        const key=`${order.seller_organization_id}:${item.sku}`;
        if(!priorByProduct.has(key))priorByProduct.set(key,{...item,order});
      }
    }
    const previousQuantity=product=>Number(priorByProduct.get(`${product.organization_id}:${product.sku}`)?.cartons||0);
    const priceChanged=product=>{
      const previous=priorByProduct.get(`${product.organization_id}:${product.sku}`);
      return previous&&previous.currency===product.currency&&
        Number(previous.unit_price)!==Number(product.price_per_carton);
    };
    const query=String(ui.importerSearch||'').trim().toLocaleLowerCase();
    const filterName=ui.importerFilter||'all';
    const sortName=ui.importerSort||'sheet';
    const repeatedCount=available.filter(product=>previousQuantity(product)>0).length;
    const selectedCount=available.filter(product=>qty(product)>0).length;
    const changedCount=available.filter(priceChanged).length;
    const newCount=available.filter(product=>product.is_new_item===true).length;
    let rows=available.filter(product=>{
      if(query&&!`${product.sku||''} ${product.name_en||''} ${product.name_ar||''} ${product.packaging||''} ${product.category_en||''} ${sellerName(product)}`.toLocaleLowerCase().includes(query))return false;
      if(filterName==='repeated'&&!previousQuantity(product))return false;
      if(filterName==='in-po'&&!qty(product))return false;
      if(filterName==='price-changed'&&!priceChanged(product))return false;
      if(filterName==='new'&&product.is_new_item!==true)return false;
      return true;
    });
    if(sortName==='name-asc')rows=rows.slice().sort((a,b)=>String(ar?a.name_ar:a.name_en).localeCompare(String(ar?b.name_ar:b.name_en),language));
    else if(sortName==='price-asc'||sortName==='price-desc')rows=rows.slice().sort((a,b)=>{
      const currencyOrder=String(a.currency).localeCompare(String(b.currency));
      if(currencyOrder)return currencyOrder;
      const diff=Number(a.price_per_carton)-Number(b.price_per_carton);
      return sortName==='price-asc'?diff:-diff;
    });
    else if(sortName==='qty-desc')rows=rows.slice().sort((a,b)=>qty(b)-qty(a));
    const filterButton=(id,label,count,disabled=false)=>`<button type="button" class="filter-tab-btn font-mono-tabular${filterName===id?' is-active':''}" data-template-importer-filter="${id}"${disabled?' disabled':''}>${label} (${count})</button>`;
    const selectedRows=available.filter(product=>qty(product)>0);
    const selectedSellerIds=[...new Set(selectedRows.map(product=>product.organization_id))];
    const minimumBySeller=selectedSellerIds.map(id=>({
      id,
      name:organizations.find(item=>item.id===id)?.name||l('Supplier','المورد'),
      minimum:minimumsFor(id),
      cartons:selectedRows.filter(product=>product.organization_id===id).reduce((sum,product)=>sum+qty(product),0)
    }));
    const minimumsComplete=minimumBySeller.length>0&&minimumBySeller.every(item=>item.minimum?.minimum_order_quantity_cartons!=null);
    const minimumCartons=minimumsComplete
      ?minimumBySeller.reduce((sum,item)=>sum+Number(item.minimum.minimum_order_quantity_cartons),0):0;
    const minimumProgress=minimumCartons?Math.min(100,Math.round(boxes/minimumCartons*100)):0;
    const amountTotals=[...totals].map(([currency,value])=>`<div class="pinned-metric-value font-mono-tabular" dir="ltr">${e(formatMoney(dec(value),currency))}</div>`).join('')||`<div class="pinned-metric-value">—</div>`;
    const priorOrder=sourceOrders[0];
    const restoreLabel=priorOrder?l('Previous Order Qty','كميات الطلب السابق'):l('Previous Order Qty · unavailable','كميات الطلب السابق · غير متاح');
    const catalogRows=rows.map(product=>{
      const selectedQuantity=qty(product);
      const previous=previousQuantity(product);
      const isNew=product.is_new_item===true;
      const isChanged=priceChanged(product);
      const classes=`catalog-row${selectedQuantity?' is-ordered':''}${!selectedQuantity&&previous?' is-prev-ordered':''}`;
      const oldPrice=priorByProduct.get(`${product.organization_id}:${product.sku}`);
      return `<button type="button" class="${classes}" data-template-detail="${e(product.id)}">
        <span class="min-w-0"><span class="row" style="gap:5px"><strong class="truncate">${e(ar?product.name_ar:product.name_en)}</strong>${isNew?`<span class="badge badge-mint">${l('New','جديد')}</span>`:''}${isChanged?`<span class="trend-down" aria-label="${l('Price changed since last order','تغير السعر منذ آخر طلب')}">↓</span>`:''}</span>
          <span class="compact-product-title-ar ar" lang="ar" dir="rtl">${e(ar?product.name_en:product.name_ar)}</span>
          <span class="truncate text-xs text-muted">${e(product.sku)} · ${e(product.packaging||l('Packaging not specified','التعبئة غير محددة'))} · ${e(product.net_weight_kg??'—')} kg / ${l('carton','كرتون')} · ${sellerName(product)} · ${originLabel(product)}</span></span>
        <span class="text-center font-mono-tabular"><span class="qty-pill${selectedQuantity?' is-active':''}">${selectedQuantity}</span>${previous?`<small class="ac-importer-order-previous">${l('Last', 'السابق')}: ${previous}</small>`:''}</span>
        <span class="text-center font-mono-tabular ac-importer-order-weight" dir="ltr">${e(product.net_weight_kg??'—')} kg</span>
        <span class="price-cell font-mono-tabular" dir="ltr"><span>${price(product)}</span>${isChanged&&oldPrice?`<small class="ac-importer-order-old-price">${e(formatMoney(oldPrice.unit_price,oldPrice.currency))}</small>`:''}</span>
      </button>`;
    }).join('');
    const poRows=selectedRows.map(product=>`<div class="ac-importer-po-line">
      <div class="min-w-0"><strong>${e(ar?product.name_ar:product.name_en)}</strong><small>${e(product.sku)} · ${e(organizations.find(item=>item.id===product.organization_id)?.name||l('Supplier','المورد'))} · ${qty(product)} × ${price(product)}</small></div>
      <div class="ac-importer-po-line__actions"><button type="button" data-quantity="-1" data-product="${e(product.id)}" aria-label="${l('Remove one carton','إزالة كرتون')}" ${busy?'disabled':''}>−</button><span>${qty(product)}</span><button type="button" data-quantity="1" data-product="${e(product.id)}" aria-label="${l('Add one carton','إضافة كرتون')}" ${busy||qty(product)>=Number(product.stock_cartons)?'disabled':''}>+</button></div>
    </div>`).join('');
    const supplierMoqMarkup=minimumBySeller.length
      ?minimumBySeller.map(item=>`<p class="ac-importer-po-moq"><strong>${e(item.name)}:</strong> ${item.minimum?.minimum_order_quantity_cartons==null?l('Carton MOQ not configured','حد الكراتين الأدنى غير محدد'):`${l('MOQ','الحد الأدنى')}: ${e(item.minimum.minimum_order_quantity_cartons)} ${l('cartons','كراتين')}`} · ${item.minimum?.minimum_order_pallets==null?l('MOP not configured','عدد الطبالي غير محدد'):`${l('MOP','الطبالي')}: ${e(item.minimum.minimum_order_pallets)} ${l('pallets','طبالي')}`}</p>`).join('')
      :`<p class="ac-importer-po-moq">${l('Supplier minimums appear after adding an item to the draft.','تظهر الحدود الدنيا للمورد بعد إضافة منتج إلى المسودة.')}</p>`;
    return `<div class="stack-md ac-importer-order">
      <section class="pinned-summary-box">
        <div class="pinned-grid">
          <div><div class="row-between ac-importer-moq-label"><span>${l('Supplier MOQ Progress','التقدم نحو الحد الأدنى للمورد')}</span><strong dir="ltr">${minimumCartons?`${boxes} / ${minimumCartons} ${l('cartons','كراتين')} (${minimumProgress}%)`:l('Not configured','غير محدد')}</strong></div><div class="progress-track"><div class="progress-fill${minimumCartons&&minimumProgress<100?' is-amber':''}" style="width:${minimumProgress}%"></div></div></div>
          <div class="pinned-metric"><div class="pinned-metric-label">${l('Total Boxes','إجمالي الصناديق')}</div><div class="pinned-metric-value font-mono-tabular">${boxes} <span>${l('boxes','صندوق')}</span></div><div class="kpi-sub">${l('Net weight','الوزن الصافي')}: ${totalWeight} kg</div></div>
          <div class="pinned-metric"><div class="pinned-metric-label">${l('Total Amount · Original Currency','الإجمالي · العملة الأصلية')}</div>${amountTotals}</div>
        </div>
      </section>
      <section class="surface-card engine-card stack-sm">
        <div class="row-between"><div class="row"><div class="section-header-icon icon-emerald" aria-hidden="true">▦</div><h3 class="ac-importer-engine-title">${l('CIF → Landed Cost Engine','محرك التكلفة الواصلة CIF')}</h3></div><span class="engine-rate-pill">${l('Not configured','غير محدد')}</span></div>
        <fieldset class="grid-3 ac-importer-engine-fields" disabled><label class="engine-field">${l('FX (USD → KWD)','سعر الصرف')}<input class="field-input" placeholder="—"></label><label class="engine-field">${l('Freight Pool (KWD)','تكلفة الشحن')}<input class="field-input" placeholder="—"></label><label class="engine-field">${l('Pool Basis (KG)','وزن الشحنة')}<input class="field-input" placeholder="—"></label></fieldset>
        <p class="text-xs text-muted">${l('Landed cost is not configured. Product prices remain in their original currencies.','التكلفة الواصلة غير مهيأة. تبقى أسعار المنتجات بعملاتها الأصلية.')}</p>
      </section>
      <section class="surface-card card-pad stack-sm">
        <div class="search-wrap"><span class="search-icon" aria-hidden="true">⌕</span><input type="search" class="field-input" value="${e(ui.importerSearch||'')}" data-template-importer-search placeholder="${l('Search SKU, product name, packaging…','ابحث عن الرمز أو المنتج أو التعبئة…')}"></div>
        <select class="field-input w-full" data-template-importer-sort aria-label="${l('Sort products','ترتيب المنتجات')}">
          ${[['sheet','Sheet Order','ترتيب القائمة'],['name-asc','Name (A → Z)','الاسم أبجدياً'],['price-asc','Price (Low → High)','السعر من الأقل للأعلى'],['price-desc','Price (High → Low)','السعر من الأعلى للأقل'],['qty-desc','Order Qty (Highest)','الكمية المطلوبة']].map(([value,en,arabic])=>`<option value="${value}"${sortName===value?' selected':''}>${l(`Sort: ${en}`,`الترتيب: ${arabic}`)}</option>`).join('')}
        </select>
        <div class="filter-tabs-scroll">
          ${filterButton('all',l('All','الكل'),available.length)}
          ${filterButton('repeated',l('Repeated','متكرر'),repeatedCount)}
          ${filterButton('in-po',l('In PO','في الطلب'),selectedCount)}
          ${filterButton('price-changed',l('Price Changed','تغيّر السعر'),changedCount,!changedCount)}
          ${filterButton('new',l('New','جديد'),newCount)}
        </div>
        <div class="row-wrap ac-importer-order-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-template-restore-previous${priorOrder?'':' disabled'}>${restoreLabel}</button>
          <button type="button" class="btn btn-rose-outline btn-sm" data-template-clear${busy||!selectedCount?' disabled':''}>${l('Clear Draft','مسح المسودة')}</button>
        </div>
      </section>
      <div class="grid-12 ac-importer-order-grid">
        <section class="surface-card xl-col-7 ac-importer-order-catalog">
          <div class="catalog-header"><strong>${l('Purchase Catalog','كتالوج الشراء')} (${rows.length})</strong><span>${l('Click an item to inspect details and choose carton quantity','اضغط على المنتج لعرض التفاصيل وتحديد عدد الكراتين')}</span></div>
          <div class="catalog-cols"><div>${l('Item','الصنف')}</div><div class="text-center">${l('Qty','الكمية')}</div><div class="text-center">${l('Weight','الوزن')}</div><div class="text-end">${l('Price','السعر')}</div></div>
          <div class="ac-importer-order-rows">${catalogRows||`<div class="ac-importer-order-empty"><strong>${l('No products match your current search or filter.','لا توجد منتجات مطابقة للبحث أو التصفية الحالية.')}</strong><button type="button" class="btn btn-emerald-soft btn-sm" data-template-importer-filter="all">${l('Reset search & filters','إعادة ضبط البحث والتصفية')}</button></div>`}</div>
        </section>
        <aside class="surface-card ac-importer-po xl-col-5 xl-sticky">
          <div class="catalog-header ac-importer-po__header"><div><strong>${l('Importer Purchase Order','أمر شراء المستورد')}</strong><small>${l('Draft · reference assigned after submission','مسودة · يحدد الرقم بعد الإرسال')}</small></div><span class="badge badge-slate">${l('Draft','مسودة')}</span></div>
          <div class="ac-importer-po__buyer"><span>${l('Buyer','المشتري')}</span><strong>${e(organization?.name||'—')}</strong></div>
          <div class="ac-importer-po__items">${poRows||`<p class="ac-importer-order-empty">${l('No cartons added yet. Open a catalog item to add it to this PO.','لم تتم إضافة كراتين بعد. افتح منتجاً من الكتالوج لإضافته إلى أمر الشراء.')}</p>`}</div>
          <div class="ac-importer-po__totals"><div><span>${l('Total boxes','إجمالي الكراتين')}</span><strong>${boxes}</strong></div><div><span>${l('Total net weight','إجمالي الوزن الصافي')}</span><strong>${totalWeight} kg</strong></div>${[...totals].map(([currency,value])=>`<div><span>${l('Total','الإجمالي')} (${e(currency)})</span><strong dir="ltr">${e(formatMoney(dec(value),currency))}</strong></div>`).join('')}</div>
          <div class="ac-importer-po__minimums"><strong>${l('Supplier order minimums','الحدود الدنيا لطلبات المورد')}</strong>${supplierMoqMarkup}</div>
          <div class="ac-importer-po__actions"><button type="button" class="btn btn-primary w-full" data-checkout${busy||!selectedCount?' disabled':''}>${l('Place Order','إرسال الطلب')}</button><p data-checkout-status role="status"></p><button type="button" class="btn btn-secondary w-full" data-tab="cart"${selectedCount?'':' disabled'}>${l('PDF & WhatsApp Draft Actions','خيارات PDF وWhatsApp للمسودة')}</button></div>
        </aside>
      </div>
    </div>`;
  };
  const margin=()=>card(l('📊 Distributor Margin Builder','📊 تحديد هامش الموزع'),missing,`<input type="range" aria-label="${l('Distributor margin','هامش الموزع')}" disabled><div class="form-grid ac-four mt-3">${[8,12,15,20].map(n=>unavailable(`+${n}%`)).join('')}</div><div class="text-xs text-muted mt-3">${l('Landed → Distributor price','التكلفة النهائية ← سعر الموزع')}: —</div>`,`<span class="badge badge-mint">— %</span>`);
  const calendar=()=>{const now=new Date(),year=now.getFullYear(),month=now.getMonth(),start=new Date(year,month,1),days=new Date(year,month+1,0).getDate();let cells=`<div class="cal-head">WK</div>${Array.from({length:7},(_,i)=>`<div class="cal-head">${e(new Intl.DateTimeFormat(language,{weekday:'short'}).format(new Date(2026,10,1+i)))}</div>`).join('')}`;for(let r=0;r<Math.ceil((start.getDay()+days)/7);r++){cells+='<div class="cal-wk">—</div>';for(let d=0;d<7;d++){const day=r*7+d-start.getDay()+1;cells+=`<div class="cal-cell ${day===now.getDate()?'today':''}"><div class="cal-day-num">${day>0&&day<=days?day:''}</div></div>`;}}return card(`📅 ${e(new Intl.DateTimeFormat(language,{month:'long',year:'numeric'}).format(now))} — ${l('PO ETA & Cold-Chain Arrival Schedule','جدول وصول الشحنات المبردة')}`,l('Shipment scheduling is not configured.','جدولة الشحنات غير مهيأة.'),`<div class="table-wrap"><div class="cal-grid">${cells}</div></div><div class="flex gap-3 mt-3">${[['scheduled',l('Scheduled','مجدولة')],['transit',l('In Transit','في الطريق')],['customs',l('Customs','الجمارك')],['arrived',l('Arrived','وصلت')]].map(([c,n])=>`<span class="cal-badge ${c}">${n}</span>`).join('')}</div>`,button(l('+ Schedule PO','+ جدولة طلب'),'data-template-dialog="schedule"'));};
  const lineMarkup=()=>lines.map(p=>`<div class="ac-po-line"><div>${name(p)}<small>${e(p.packaging)} · ${qty(p)} × ${price(p)}</small></div><div class="flex gap-2">${button('−',`data-quantity="-1" data-product="${e(p.id)}"`)}${button('+',`data-quantity="1" data-product="${e(p.id)}" ${qty(p)>=Number(p.stock_cartons)?'disabled':''}`)}</div></div>`).join('')||empty();
  const purchaseOrder=()=>`<section class="card" id="full-po-section"><div class="card-header"><div><span class="text-xs text-emerald">${l('Draft — reference assigned after submission','مسودة — يحدد المرجع بعد الإرسال')}</span><h2 class="card-title">${l('Bilingual Importer Purchase Order','أمر شراء المستورد والجملة')}</h2></div><strong>${boxes} ${l('boxes','كرتون')} · ${totalWeight} KG</strong></div><div class="ac-formula">${e(organization?.name||'—')}</div>${moq()}<div class="ac-po-lines mt-3">${lineMarkup()}</div><div class="flex justify-between items-center mb-3 mt-3"><strong>${l('Grand Total · Supplier Offer','الإجمالي · عرض المورد')}</strong><strong class="text-emerald">${total}</strong></div><div class="form-grid cols-2">${button(l('🖨️ Issue PDF PO','🖨️ إصدار PDF'),'data-tab="cart"','primary')}${button(l('📋 Copy PO Text','📋 نسخ الطلب'),'data-template-copy')}${button(l('✉️ Send Email','✉️ البريد الإلكتروني'),'data-template-email')}${button(l('💬 Send WhatsApp','💬 إرسال واتساب'),'data-tab="cart"','mint')}</div><div class="flex justify-between mt-3">${button(l('Clear draft','مسح المسودة'),'data-template-clear')}</div></section>`;
  const importer=()=>bis
    ?(tab==='offers'
      ?importerStatusReport()
      :tab==='market'
        ?importerOrderAndPo()
        :importerSchedule()+card(
          l('Bilingual Importer Purchase Order','أمر شراء المستورد والجملة'),
          e(organization?.name||'—'),
          `<div class="flex justify-between mb-3"><span>${boxes} ${l('boxes','كرتون')} · ${totalWeight} KG</span><strong class="text-emerald">${total}</strong></div>${moq()}<a href="#full-po-section" class="text-emerald text-xs">${l('Full PO ↓','الطلب الكامل ↓')}</a>`,
          orgSelect()
        )+card(
          l('Countries of Origin & Live Trade Catalog','بلدان المنشأ وكتالوج التجارة'),
          l('Select an origin, filter by category, or switch the catalogue view.','اختر المنشأ والفئة وطريقة العرض.'),
          `${originButtons(available)}<div class="flex flex-wrap justify-between gap-2 mb-3">${categories(available)}${search()}</div>${ui.mode==='cards'?productCards(filter(available)):compactProductList(filter(available))}`,
          `<div class="flex gap-2">${button(l('☰ Compact List','☰ قائمة مختصرة'),'data-template-mode="compact"',ui.mode==='compact'?'primary':'outline')}${button(l('▦ Quality Cards','▦ بطاقات المنتجات'),'data-template-mode="cards"',ui.mode==='cards'?'primary':'outline')}</div>`
        )+margin()+calendar()+purchaseOrder())
    :engine()+card(
        l('Bilingual Importer Purchase Order','أمر شراء المستورد والجملة'),
        e(organization?.name||'—'),
        `<div class="flex justify-between mb-3"><span>${boxes} ${l('boxes','كرتون')} · ${totalWeight} KG</span><strong class="text-emerald">${total}</strong></div>${moq()}<a href="#full-po-section" class="text-emerald text-xs">${l('Full PO ↓','الطلب الكامل ↓')}</a>`,
        orgSelect()
      )+card(
        l('Countries of Origin & Live Trade Catalog','بلدان المنشأ وكتالوج التجارة'),
        l('Select an origin, filter by category, or switch the catalogue view.','اختر المنشأ والفئة وطريقة العرض.'),
        `${originButtons(available)}<div class="flex flex-wrap justify-between gap-2 mb-3">${categories(available)}${search()}</div>${ui.mode==='cards'?productCards(filter(available)):compactProductList(filter(available))}`,
        `<div class="flex gap-2">${button(l('☰ Compact List','☰ قائمة مختصرة'),'data-template-mode="compact"',ui.mode==='compact'?'primary':'outline')}${button(l('▦ Quality Cards','▦ بطاقات المنتجات'),'data-template-mode="cards"',ui.mode==='cards'?'primary':'outline')}</div>`
      )+margin()+calendar()+purchaseOrder();
  const distributor=()=>card(l('🚚 Distributor Trade Desk','🚚 مكتب تجارة الموزع'),l('Wholesale offers and weekly HoReCa prices','عروض الجملة وأسعار الفنادق والمطاعم'),`<div class="flex justify-between items-center gap-2 mb-3">${orgSelect()}<span class="badge badge-amber">${e(organization?.name||'—')}</span></div>${originButtons(products)}${ui.distributor==='flights'?`<p class="text-xs font-bold">${l('SCHEDULED PRE-ORDER FLIGHTS & ETAS','الرحلات المجدولة ومواعيد الوصول')}</p><p class="ac-empty text-muted">${missing}</p>`:`<div class="flex justify-between items-center mb-3"><span class="text-xs text-muted">${l('Weekly HoReCa prices use the published currency of each product.','أسعار أسبوعية حسب عملة كل منتج.')}</span>${button(l('⬇ Export HoReCa CSV Price List','⬇ تصدير قائمة الأسعار'),'data-template-export','mint')}</div><div class="table-wrap"><table><thead><tr>${[l('Product','المنتج'),l('Landed / Box','التكلفة / كرتون'),l('Auto Dist.','سعر الموزع التلقائي'),l('Weekly HoReCa Override','سعر الفنادق والمطاعم'),l('Effective / KG','السعر / كغ'),l('Margin %','الهامش %')].map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${filter(products).map(p=>`<tr><td><div class="flex gap-2">${thumb(p)}<div>${name(p)}</div></div></td><td>—</td><td>—</td><td>${button(price(p),`data-template-edit="${e(p.id)}"`)}</td><td>${kg(p)}</td><td>—</td></tr>`).join('')||`<tr><td colspan="6">${empty()}</td></tr>`}</tbody></table></div>`}`,`<div class="flex gap-2">${button(l('✈️ Pre-Order Origins & Flights','✈️ المناشئ والرحلات'),'data-template-distributor="flights"',ui.distributor==='flights'?'primary':'outline')}${button(l('📋 Weekly HoReCa Pricing Sheet','📋 أسعار الفنادق والمطاعم'),'data-template-distributor="pricing"',ui.distributor==='pricing'?'primary':'outline')}</div>`);
  const horeca=()=>`<div class="card ac-dispatch"><div class="flex justify-between gap-2"><span><strong>${l('❄️ Next Cold-Van Dispatch','❄️ موعد التوصيل المبرد القادم')}:</strong> ${missing}</span><span class="badge badge-slate">${l('Live Weekly Sheet','الأسعار الأسبوعية')}</span></div></div><div class="horeca-layout">${card(l('🍽️ HoReCa & Retailer Daily Produce','🍽️ المنتجات اليومية للفنادق والمطاعم'),l('Published distributor offers in their original currencies','عروض الموزعين المنشورة بعملاتها الأصلية'),`${originButtons(available,'flex flex-wrap gap-1')}${categories(available)}${productCards(filter(available),true)}`,search())}<aside class="card horeca-cart-sticky"><h3 class="card-title mb-1">${l('🚐 Daily Cold-Van Requisition','🚐 طلب التوصيل المبرد اليومي')}</h3><p class="text-xs text-muted mb-3">${missing}</p><div class="form-grid mb-3">${field(l('Property / Buyer Name','اسم المشتري'),organization?.name||'')}${field(l('Kuwait Governorate','المحافظة'))}${field(l('Chilled-Van Time Slot','موعد التوصيل المبرد'))}${field(l('Delivery Notes','ملاحظات التسليم'))}</div><div class="ac-po-lines">${lineMarkup()}</div><div class="ac-requisition-total mt-3 mb-3"><div>${boxes} ${l('boxes','كراتين')} · ${totalWeight} KG</div><strong>${total}</strong></div>${button(l('✓ Submit Cold-Van Requisition','✓ إرسال طلب توصيل مبرد'),`data-checkout ${!lines.length||busy?'disabled':''}`,'primary')}<p data-checkout-status role="status"></p><div class="form-grid ac-three mt-3">${button(l('📋 Copy','📋 نسخ'),'data-template-copy')}${button('💬 WA','data-template-wa','mint')}${button(l('🖨️ Print','🖨️ طباعة'),'data-template-print')}</div></aside></div>`;
  const portals=Object.entries(roleNames).map(([r,n],i)=>`<button type="button" class="portal-card ${r===role?'active':''}" data-role="${r}" aria-pressed="${r===role}" ${busy?'disabled':''}><span class="portal-num">${i+1}</span><span><span class="portal-label-en only-en">${e(n[0])}</span><span class="portal-label-ar only-ar">${e(n[1])}</span></span></button>`).join('');
  const drawerContent=Array.isArray(adminViews)&&adminViews.length
    ?`<nav class="ac-admin-drawer-nav" aria-label="${l('Administrator navigation','قائمة المسؤول')}">
      ${adminViews.map(item=>button(e(item.label),`data-admin-view="${e(item.id)}" ${item.id===activeAdminView?'aria-current="page"':''}`,item.id===activeAdminView?'primary':'outline')).join('')}
    </nav>`
    :`<div class="ac-formula"><div class="flex justify-between"><span>${l('Live FX Rate','سعر الصرف')}</span><strong>—</strong></div><div class="flex justify-between"><span>${l('Freight Pool','تكلفة الشحن')}</span><strong>—</strong></div><div class="flex justify-between"><span>${l('PO MOQ Status','الحد الأدنى للطلب')}</span><strong>${missing}</strong></div><div class="flex justify-between"><span>${l('Cut-Off','الإغلاق')}</span><strong>${missing}</strong></div></div><h3 class="text-xs mb-2">DISPLAY MODE / اللغة</h3><div class="flex gap-2 mb-3">${button('EN','data-template-language="en"')}${button('عربي','data-template-language="ar"')}${button('Bilingual','data-template-language="bilingual"')}</div><h3 class="text-xs mb-2">PORTALS / المنصات</h3><div class="form-grid">${Object.entries(roleNames).map(([r,n],i)=>button(`${i+1}. ${e(n[0])} | ${e(n[1])}`,`data-role="${r}"`,role===r?'primary':'outline')).join('')}</div><div class="form-grid mt-3">${button(l('👤+ Request B2B Access','👤+ طلب حساب'),'data-template-dialog="access"','primary')}${unavailable(l('↺ Reset Demo Data','↺ إعادة بيانات العرض'))}</div>`;
  const drawer=`<dialog class="ac-drawer" data-template-drawer><div class="flex justify-between mb-3"><strong>${adminViews?.length?l('Administrator menu','قائمة المسؤول'):'↕ Fruidges'}</strong>${button('✕','data-template-drawer-close aria-label="Close menu"')}</div>${drawerContent}</dialog>`;
  const header=`<header class="site-header"><div class="container header-inner"><div class="brand"><div class="brand-mark">↕</div><div class="brand-text"><span>Fruidges</span><span class="brand-divider"></span><span class="brand-ar">فرويدجز</span></div></div><nav class="header-nav">${Object.entries(roleNames).map(([r,n])=>`<button class="nav-link ${r===role?'active':''}" data-role="${r}">${e(n[ar?1:0])}</button>`).join('')}</nav><div class="header-actions"><div class="lang-switcher">${button('EN','data-template-language="en"')}${button('عربي','data-template-language="ar"')}${button('Bilingual','data-template-language="bilingual"')}</div><button type="button" class="status-pill" data-template-admin-menu title="Administration"><span class="pulse-dot"></span><span>${l('Administrator','المدير')} · ${e(identity||'')}</span></button>${button(l('👤+ Request Access','👤+ طلب حساب'),'data-template-dialog="access"','primary')}${button('☰',`data-template-menu aria-label="${l('Menu','القائمة')}"`)}</div></div></header>`;
  const bisSupplierWorkspace=()=>{
    const supplierProducts=Array.isArray(products)?products:[];
    const settings=minimumsFor(organization?.id);
    const cutoffTime=Date.parse(settings?.pre_order_cutoff_at||'');
    const cutoffOpen=Number.isFinite(cutoffTime)&&cutoffTime>Date.now();
    const displaySchedule=value=>value?e(formatKuwaitDateTime(value,language)):l('Not configured','غير مهيأ');
    const priceCurrencies=new Set(supplierProducts.map(product=>product.currency));
    const priceHeading=priceCurrencies.size===1&&priceCurrencies.has('USD')&&
      supplierProducts.every(product=>String(product.price_term).toUpperCase()==='CIF')
      ?l('CIF USD / Box','CIF USD / صندوق'):l('Price / Box','السعر / صندوق');
    const productRows=supplierProducts.map(product=>{
      const amount=Number(product.price_per_carton);
      const priceValue=Number.isFinite(amount)?amount.toFixed(product.currency==='USD'?2:3):String(product.price_per_carton??'');
      const priceControl=product.currency==='USD'&&product.price_term==='CIF'
        ?`<div class="row price-cell" dir="ltr"><input type="number" step="0.001" min="0" class="field-input font-mono-tabular exporter-price-input" data-template-price="${e(product.id)}" value="${e(priceValue)}" aria-label="${l('CIF USD per box','سعر CIF بالدولار للصندوق')}">${product.is_price_down===true?`<span class="trend-down" aria-label="${l('Price reduced','انخفاض السعر')}">↓</span>`:''}</div>`
        :`<button type="button" class="exporter-price-display" data-template-edit="${e(product.id)}">${price(product)}</button>`;
      return `<tr>
        <td><button type="button" class="lot-thumb-btn" data-template-edit="${e(product.id)}" aria-label="${l('Edit product photo','تعديل صورة المنتج')}">${thumb(product)}</button></td>
        <td><div class="exporter-product-name">${e(product.name_en||l('Name not provided','الاسم غير محدد'))}</div><div class="exporter-product-sku">${e(product.sku||'—')} · <span class="ar" lang="ar" dir="rtl">${e(product.name_ar||'')}</span></div></td>
        <td class="font-mono-tabular exporter-pack">${e(product.packaging||l('Packaging not specified','التعبئة غير محددة'))} · ${e(product.net_weight_kg??'—')} kg</td>
        <td>${priceControl}</td>
        <td class="exporter-media">${button(l('Photo','صورة'),`data-template-edit="${e(product.id)}"`,'outline')}</td>
      </tr>`;
    }).join('');
    const sampleCsvAvailable=supplierProducts.some(product=>product.sku&&/^[^",]+$/.test(String(product.sku))&&
      product.currency==='USD'&&product.price_term==='CIF');
    return `<div class="grid-2 supplier-workspace-panels">
      <section class="surface-card card-pad stack-sm">
        <div class="row-between"><div class="row"><div class="section-header-icon icon-emerald" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg></div><div><h2 class="supplier-workspace-title">${l('Cut-Off & Airfreight ETA','موعد الإغلاق والوصول المتوقع')}</h2><p class="supplier-workspace-subtitle">${l('Live booking window synced to Portal B','نافذة الحجز المتزامنة مع بوابة المستورد')}</p></div></div>
          <span class="btn btn-sm ${cutoffOpen?'btn-emerald-soft':'btn-rose-outline'}" role="status">${cutoffOpen?l('OPEN · Lock','مفتوح · إغلاق'):l('LOCKED · Open','مغلق · فتح')}</span>
        </div>
        <div class="stack-sm">
          <div><label class="supplier-schedule-label">${l('Cut-Off Time','وقت الإغلاق')}</label><input class="field-input w-full font-mono-tabular" value="${displaySchedule(settings?.pre_order_cutoff_at)}" readonly></div>
          <div><label class="supplier-schedule-label">${l('Kuwait Arrival ETA','الوصول المتوقع للكويت')}</label><input class="field-input w-full" value="${displaySchedule(settings?.kuwait_arrival_eta)}" readonly></div>
        </div>
      </section>
      <section class="surface-card card-pad stack-sm">
        <div class="row"><div class="section-header-icon icon-sky" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg></div><div><h2 class="supplier-workspace-title">${l('Batch CSV CIF Price Sheet','جدول أسعار CIF عبر CSV')}</h2><p class="supplier-workspace-subtitle">${l('Update live CIF USD prices for this supplier.','حدّث أسعار CIF بالدولار المباشرة لهذا المورد.')}</p></div></div>
        <div class="row-wrap supplier-csv-actions">
          <button type="button" class="btn btn-primary btn-sm" data-template-dialog="import">${l('Upload CIF CSV','رفع ملف CIF CSV')}</button>
          <button type="button" class="btn btn-secondary btn-sm" data-template-csv-sample${sampleCsvAvailable?'':' disabled'}>${l('Load Sample CIF Batch','تحميل عينة أسعار CIF')}</button>
        </div>
        <p class="supplier-csv-format">${l('Format: SKU,CIF_USD','الصيغة: SKU,CIF_USD')}</p>
      </section>
    </div>
    <section class="surface-card exporter-price-list">
      <div class="catalog-header"><div><h2>${l('Exporter Price List (CIF USD)','قائمة أسعار المصدّر (دولار CIF)')} (${supplierProducts.length})</h2><p>${l('Edit CIF USD/box inline or upload lot photos','عدّل سعر الصندوق بالدولار مباشرة أو ارفع صور الأصناف')}</p></div>${supplierNewProductForm(l('Add Export Lot','إضافة صنف تصدير'))}</div>
      <div class="exporter-table-wrap"><table class="exporter-table"><thead><tr><th>${l('Photo','الصورة')}</th><th>${l('Product / SKU','الصنف / الرمز')}</th><th>${l('Pack & Weight','التعبئة والوزن')}</th><th>${priceHeading}</th><th class="exporter-media">${l('Media','صورة')}</th></tr></thead>
        <tbody>${productRows||`<tr><td colspan="5" class="exporter-empty">${l('No export lots listed for this supplier yet.','لا توجد أصناف مسجلة لهذا المورد بعد.')}</td></tr>`}</tbody></table></div>
    </section>
    <details class="supplier-settings-details supplier-settings-advanced"><summary>${l('Edit supplier settings','تعديل إعدادات المورد')}</summary>${supplierSettingsForm()}</details>`;
  };
  const getContent=()=>organizationSelection||(status==='ready'?(bis&&role==='supplier'?bisSupplierWorkspace():role==='supplier'?exporter():role==='importer'?importer():role==='distributor'?distributor():horeca()):`<section class="card" role="status">${e(statusLabel)}</section>`);
  if(bis){
    const liveProducts=Array.isArray(products)?products:[];
    const portalContent={
      supplier:{title:['Portal A · Supplier / Exporter Hub','بوابة أ · بوابة الموردين والمصدرين'],sub:['Select a supplier country to manage exporters, Cut-Off windows, CIF USD prices & CSV sheets','اختر بلد المؤسسة لإدارة المصدرين ومواعيد الإغلاق وأسعار CIF بالدولار ورفع ملفات CSV'],name:['Supplier Portal','بوابة الموردين'],subName:['Exporters · CIF USD','المصدرون · CIF دولار']},
      importer:{title:['Portal B · Importer Command Center','بوابة ب · مركز المستورد وإدارة الموردين'],sub:['Choose an origin country to inspect live supplier reports, financial balances and build purchase orders.','اختر بلد المنشأ لعرض تقارير الموردين والأرصدة المباشرة وإنشاء أوامر الشراء.'],name:['Importer Portal','بوابة المستوردين'],subName:['Status Report · PO','التقارير · أمر الشراء']},
      distributor:{title:['Portal C · Distributor Workspace','بوابة ج · مساحة الموزع'],sub:['Choose an organization country to manage live distribution offers and orders.','اختر بلد المؤسسة لإدارة عروض التوزيع والطلبات المباشرة.'],name:['Distributor Portal','بوابة الموزعين'],subName:['Kuwait Wholesale · KD','توزيع الجملة · د.ك']},
      horeca:{title:['Portal D · HoReCa Workspace','بوابة د · مساحة هوريكا'],sub:['Choose an organization country to manage live HoReCa offers and orders.','اختر بلد المؤسسة لإدارة عروض هوريكا والطلبات المباشرة.'],name:['HoReCa Portal','بوابة الفنادق والمطاعم'],subName:['Shuwaikh 2°C–4°C','الشويخ المبرد ٢-٤°م']}
    };
    const roleOrder=['supplier','importer','distributor','horeca'];
    const roleOrgs=role?organizations.filter(org=>org.membership_counts?.[role]?.active>0):[];
    const countryCode=org=>org.country_code||'__missing__';
    const countryName=code=>{
      if(code==='__missing__')return l('Country not provided','البلد غير محدد');
      try{return new Intl.DisplayNames([language],{type:'region'}).of(String(code).toUpperCase())||code;}
      catch{return code;}
    };
    const organizationCode=organization?.code||organization?.organization_code||'';
    const countryFlag=code=>/^[A-Z]{2}$/i.test(String(code||''))
      ?String.fromCodePoint(...[...String(code).toUpperCase()].map(letter=>127397+letter.charCodeAt(0))):'🌐';
    const roleChannels={supplier:'source',importer:'resale',distributor:'distribution'};
    const productsFor=org=>liveProducts.filter(product=>product.organization_id===org.id&&
      (!roleChannels[role]||product.sales_channel===roleChannels[role]));
    const countries=[...new Set(roleOrgs.map(countryCode))].sort();
    const countryOrganizations=selectedOrganizationCountry
      ?roleOrgs.filter(org=>countryCode(org)===selectedOrganizationCountry):[];
    const roleButtons=roleOrder.map((item,index)=>{
      const count=organizations.filter(org=>org.membership_counts?.[item]?.active>0).length;
      const labels=portalContent[item];
      return `<button type="button" class="portal-tab${role===item?' is-active':''}" data-role="${item}" aria-pressed="${role===item}"${!count||busy?' disabled':''}>
        <span class="portal-tab-badge">${String.fromCharCode(65+index)}</span>
        <span class="min-w-0"><span class="portal-tab-title truncate">${l(labels.name[0],labels.name[1])}</span>
        <span class="portal-tab-sub truncate">${l(labels.subName[0],labels.subName[1])}</span></span></button>`;
    }).join('');
    const statusClass=status==='ready'?'badge-emerald':status==='error'?'badge-rose':'badge-amber';
    const statusBadge=`<span class="badge ${statusClass}" role="status" data-admin-control-status="${e(status||'loading')}">${e(statusLabel||l('Loading database data…','جارٍ تحميل بيانات قاعدة البيانات…'))}</span>`;
    const countryTiles=countries.map(code=>{
      const grouped=roleOrgs.filter(org=>countryCode(org)===code);
      const lotCount=grouped.reduce((count,org)=>count+productsFor(org).length,0);
      const organizationLabel=role==='supplier'
        ?l(grouped.length===1?'supplier':'suppliers',grouped.length===1?'مورد':'موردين')
        :l(grouped.length===1?'organization':'organizations',grouped.length===1?'مؤسسة':'مؤسسات');
      const productLabel=role==='supplier'?l('lots','أصناف'):l('products','منتجات');
      return `<button type="button" class="surface-interactive country-tile" data-organization-country="${e(code)}" aria-pressed="false"${busy?' disabled':''}>
        <span class="country-tile-top"><span class="country-flag" aria-hidden="true">${countryFlag(code)}</span><span style="color:var(--ink-400);" aria-hidden="true">›</span></span>
        <span class="country-name">${e(countryName(code))}</span>
        <span class="country-meta">${grouped.length} ${organizationLabel} · ${lotCount} ${productLabel}</span>
      </button>`;
    }).join('');
    const organizationTiles=countryOrganizations.map(org=>{
      const count=productsFor(org).length;
      const itemLabel=role==='supplier'
        ?l(count===1?'active export lot':'active export lots',count===1?'صنف تصدير نشط':'أصناف تصدير نشطة')
        :l(count===1?'live product':'live products',count===1?'منتج مباشر':'منتجات مباشرة');
      return `<button type="button" class="surface-interactive supplier-tile" data-organization="${e(org.id)}" aria-pressed="${org.id===organization?.id}"${busy?' disabled':''}>
        <span class="row-between w-full"><span class="supplier-name">${e(org.name)}</span><span class="badge badge-emerald font-mono-tabular">${count}</span></span>
        <span class="country-meta">${e(countryName(countryCode(org)))}</span>
        <span class="row-between w-full" style="font-size:11.5px;color:var(--ink-600);padding-top:4px;border-top:1px solid rgba(15,23,42,0.06);">
          <span>${count} ${itemLabel}</span><span class="row" style="gap:4px;color:var(--emerald-800);font-weight:700;">${l('Manage','إدارة')} ›</span>
        </span></button>`;
    }).join('');
    const content=getContent();
    const tabLabels={offers:role==='importer'?['Status Report','تقرير الحالة']:['Offers','العروض'],market:role==='importer'?['Order & PO','الطلب وأمر الشراء']:['Purchase offers','عروض الشراء'],cart:['Cart','السلة'],orders:['Orders','الطلبات']};
    const tabs=organization?(role==='supplier'?['offers','orders']:role==='importer'?['offers','market','cart','orders']:role==='distributor'?['offers','market','orders']:['market','orders']):[];
    const cartCount=Object.values(selected||{}).filter(value=>Number(value)>0).length;
    const tabButtons=tabs.map(tab=>`<button type="button" class="btn ${view.tab===tab?'btn-primary':'btn-secondary'} btn-sm" data-tab="${tab}" aria-current="${view.tab===tab?'page':'false'}">${e(tabLabels[tab][ar?1:0])}${tab==='cart'&&cartCount?` (${cartCount})`:''}</button>`).join('');
    const statusContent=directoryError
      ?`<section class="surface-card card-pad" role="alert"><span class="badge badge-rose">${l('The actor directory could not be loaded. Confirm the secure admin-organizations service.','تعذر تحميل دليل الجهات. تحقق من خدمة admin-organizations الآمنة.')}</span></section>`
      :directoryLoading
        ?`<section class="surface-card card-pad" role="status">${l('Loading active organizations…','جارٍ تحميل المؤسسات النشطة…')}</section>`
        :!roleOrgs.length
          ?`<section class="surface-card card-pad" role="status">${l('No active organization has this role.','لا توجد مؤسسة نشطة لهذا الدور.')}</section>`
          :!selectedOrganizationCountry
            ?`<section class="surface-card card-pad stack-md">
              <div class="row"><span class="section-header-icon icon-emerald" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg></span><div>
                <h1 class="section-title">${l(portalContent[role].title[0],portalContent[role].title[1])}</h1>
                <p class="section-sub">${l(portalContent[role].sub[0],portalContent[role].sub[1])}</p></div></div>
              <div class="grid-countries">${countryTiles||`<p class="text-muted">${l('No country data is available.','بيانات البلدان غير متاحة.')}</p>`}</div>
            </section>`
            :!organization
              ?`<div class="stack-md">
                <div class="surface-card breadcrumb-bar">
                  <button type="button" class="btn btn-secondary btn-sm" data-organization-country="">‹ <span>${l('Countries','الدول')}</span></button>
                  <span class="row"><span class="country-flag" aria-hidden="true">${countryFlag(selectedOrganizationCountry)}</span><strong>${e(countryName(selectedOrganizationCountry))}</strong></span>
                  <span class="badge badge-slate">${countryOrganizations.length} ${l(countryOrganizations.length===1?'organization':'organizations',countryOrganizations.length===1?'مؤسسة':'مؤسسات')}</span>
                </div>
                <section class="surface-card card-pad stack-md">
                  <div><h2 class="section-title">${l(role==='supplier'?'Select Exporter / Packing House':role==='importer'?'Select Supplier for Status Report & PO':'Select organization',role==='supplier'?'اختر المصدّر / محطة التعبئة':role==='importer'?'اختر المورد لتقرير الحالة وأمر الشراء':'اختر المؤسسة')}</h2>
                  <p class="section-sub">${l(role==='importer'?'Open a supplier to review live availability, Cut-Off ETA and build a purchase order.':'Choose an organization to open its live workspace and manage current products and orders.',role==='importer'?'افتح المورد لمراجعة المخزون المباشر وموعد الإغلاق وإنشاء أمر شراء.':'اختر مؤسسة لفتح مساحة العمل المباشرة وإدارة المنتجات والطلبات الحالية.')}</p></div>
                  <div class="grid-suppliers">${organizationTiles||`<p class="text-muted">${l('No active organizations are available in this country.','لا توجد مؤسسات نشطة في هذا البلد.')}</p>`}</div>
                </section></div>`
              :status!=='ready'
                ?`<section class="surface-card card-pad" role="status">${e(statusLabel||l('Loading database data…','جارٍ تحميل بيانات قاعدة البيانات…'))}</section>`
                :`<div class="stack-md">
                  <div class="surface-card breadcrumb-bar">
                    <div class="row-wrap">
                    <button type="button" class="btn btn-return btn-sm" data-bis-back-countries>‹ <span>${l('Countries','الدول')}</span></button>
                    <button type="button" class="btn btn-return btn-sm" data-bis-back-organizations>‹ <span>${e(countryName(selectedOrganizationCountry))}</span></button>
                    ${selectedOrganizationCountry==='__missing__'?'':`<span class="breadcrumb-country-code">${e(selectedOrganizationCountry)}</span>`}
                    <strong>${e(organization.name)}</strong>${organizationCode?`<span class="badge badge-emerald font-mono-tabular">${e(organizationCode)}</span>`:''}
                    </div>
                  </div>
                  ${view.notice||''}
                  ${tabButtons&&!(role==='supplier'&&view.tab==='offers')?`<nav class="row-wrap" aria-label="${e(roleNames[role]?.[ar?1:0]||l('Workspace','مساحة العمل'))}">${tabButtons}</nav>`:''}
                  <div id="portal-root" aria-live="polite">${view.tab==='orders'||view.tab==='cart'?legacy:content}</div>
                </div>`;
    const drawerContent=Array.isArray(adminViews)&&adminViews.length
      ?`<nav class="ac-admin-drawer-nav" aria-label="${l('Administrator navigation','قائمة المسؤول')}">
        ${adminViews.map(item=>button(e(item.label),`data-admin-view="${e(item.id)}" ${item.id===activeAdminView?'aria-current="page"':''}`,item.id===activeAdminView?'primary':'outline')).join('')}
      </nav>${organization&&role==='supplier'?`<nav class="ac-admin-drawer-nav supplier-workspace-nav" aria-label="${l('Supplier workspace','مساحة عمل المورد')}">
        ${button(l('Offers','العروض'),`data-tab="offers" ${view.tab==='offers'?'aria-current="page"':''}`,view.tab==='offers'?'primary':'outline')}
        ${button(l('Orders','الطلبات'),`data-tab="orders" ${view.tab==='orders'?'aria-current="page"':''}`,view.tab==='orders'?'primary':'outline')}
      </nav>`:''}`:'';
    const bisDrawer=`<dialog id="admin-bis-menu" class="ac-drawer" aria-labelledby="admin-bis-menu-title" data-template-drawer><div class="flex justify-between mb-3"><strong id="admin-bis-menu-title">${l('Administrator menu','قائمة المسؤول')}</strong>${button('✕',`data-template-drawer-close aria-label="${l('Close menu','إغلاق القائمة')}"`)}</div>${drawerContent}</dialog>`;
    return `<div class="ac-template ac-template-bis lang-${language}" dir="${ar?'rtl':'ltr'}" lang="${language}">
      <header class="site-header no-print"><div class="container header-inner">
        <div class="brand-btn"><span class="brand-logo" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 20A7 7 0 0 1 4 13C4 5 19 3 21 3c0 2-2 17-10 17"/><path d="M8 16c2-2 5-5 8-7"/></svg></span>
          <span><span class="brand-title">FRUIDGE SG <span style="font-weight:600;color:var(--emerald-700);">Pte. Ltd.</span></span><span class="brand-sub">${l('Singapore ⇄ Kuwait Cold-Chain B2B','منصة التجارة المبردة · سنغافورة ⇄ الكويت')}</span></span></div>
        <div class="header-actions"><div class="lang-switch" role="group" aria-label="${l('Language','اللغة')}">
          <button type="button" class="lang-btn${ar?'':' is-active'}" data-template-language="en" aria-pressed="${!ar}">EN</button>
          <button type="button" class="lang-btn font-arabic${ar?' is-active':''}" data-template-language="ar" aria-pressed="${ar}">عربي</button></div>
          <button type="button" class="btn btn-secondary btn-sm desktop-only" data-bis-reset title="${l('Reset view','إعادة ضبط العرض')}"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 2v6h6"/><path d="M3.05 11a9 9 0 1 1 .5 5.2"/></svg><span>${l('Reset','إعادة ضبط')}</span></button>
          <button type="button" class="btn btn-primary btn-sm desktop-only" data-template-dialog="access"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg><span>${l('Request Access','طلب عضوية')}</span></button>
          <button type="button" class="btn btn-secondary btn-sm" data-admin-view="admin-control"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z"/><path d="m9 12 2 2 4-4"/></svg><span>${l('Admin Control','لوحة التحكم')}</span></button>
          <button type="button" class="icon-btn" data-template-menu aria-label="${l('Menu','القائمة')}" aria-haspopup="dialog" aria-controls="admin-bis-menu"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg></button>
        </div></div></header>
      <nav class="portal-switcher-bar no-print" aria-label="${l('Trade Portals','بوابات التجارة')}"><div class="container portal-tabs">${roleButtons}</div></nav>
      <main class="app-main no-print"><div class="container">${statusContent}</div></main>
      <footer class="site-footer no-print"><div class="container row-between"><div><strong>FRUIDGE SG Pte. Ltd.</strong> · ${l('Singapore ⇄ Kuwait Cold-Chain B2B','منصة التجارة المبردة · سنغافورة ⇄ الكويت')}</div>${statusBadge}</div></footer>
      ${bisDrawer}<dialog class="ac-modal" data-template-modal><button type="button" class="modal-close" data-template-close aria-label="${l('Close','إغلاق')}">✕</button><div data-template-modal-content></div></dialog>
      <div class="toast-container" aria-live="polite"></div><div id="print-area"></div></div>`;
  }
  if(actorSelection)return `<div class="ac-template lang-${ui.display||'bilingual'}" dir="${ar?'rtl':'ltr'}" lang="${language}">${header}<div class="container ac-main">${view.notice||''}<section class="card ac-switcher"><div class="portal-switcher">${portals}</div></section></div>${drawer}<dialog class="ac-modal"><button type="button" class="modal-close" data-template-close aria-label="${l('Close','إغلاق')}">✕</button><div data-template-modal-content></div></dialog></div>`;
  const content=getContent();
  return `<div class="ac-template lang-${ui.display||'bilingual'}" dir="${ar?'rtl':'ltr'}" lang="${language}"><header class="site-header"><div class="container header-inner"><div class="brand"><div class="brand-mark">↕</div><div class="brand-text"><span>Fruidges</span><span class="brand-divider"></span><span class="brand-ar">فرويدجز</span></div></div><nav class="header-nav">${Object.entries(roleNames).map(([r,n])=>`<button class="nav-link ${r===role?'active':''}" data-role="${r}">${e(n[ar?1:0])}</button>`).join('')}</nav><div class="header-actions"><div class="lang-switcher">${button('EN','data-template-language="en"')}${button('عربي','data-template-language="ar"')}${button('Bilingual','data-template-language="bilingual"')}</div><button type="button" class="status-pill" data-template-admin-menu title="Administration"><span class="pulse-dot"></span><span>${l('Administrator','المدير')} · ${e(identity||'')}</span></button>${button(l('👤+ Request Access','👤+ طلب حساب'),'data-template-dialog="access"','primary')}${button('☰',`data-template-menu aria-label="${l('Menu','القائمة')}"`)}</div></div></header><div class="container ac-main"><section class="card ac-switcher"><div class="portal-switcher">${portals}</div></section>${view.notice||''}<div id="portal-root">${view.tab==='orders'||view.tab==='cart'?legacy:content}</div></div><footer class="ac-footer"><div class="container flex flex-wrap justify-between gap-3"><div><strong>Fruidges</strong> · ${l('Cold-Chain Fresh Produce Trade Hub','منصة تجارة المنتجات الطازجة المبردة')}</div><div class="flex gap-3"><span class="badge badge-${status==='ready'?'mint':'amber'}" role="status" data-admin-control-status="${status}">${e(statusLabel)}</span>${unavailable(l('Reset Demo Data','إعادة بيانات العرض'))}</div></div></footer>${drawer}<dialog class="ac-modal" data-template-modal><button type="button" class="modal-close" data-template-close aria-label="${l('Close','إغلاق')}">✕</button><div data-template-modal-content></div></dialog><div class="toast-container" aria-live="polite"></div><div id="print-area"></div></div>`;
}
