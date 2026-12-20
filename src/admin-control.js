import { mountExcelImport } from './excel-import.js';
import { escapeHtml, formatMoney, formatPricePerKg } from './catalog-format.js';
import { uploadImage, validateImage } from './product-images.js';
import { buyerWhatsAppText, createBuyerOrderPdf } from './buyer-order.js';
import { adminTemplate, parsePriceCsv } from './admin-template.js';
import { formatKuwaitDateTime, parseSupplierOrderSettings } from './supplier-order-settings.js';

const roles = ['supplier','importer','distributor','horeca'];
const channels = {supplier:'source',importer:'resale',distributor:'distribution'};
const productIndicatorFields = ['is_best_price','is_new_item','is_price_down'];
const messages = {
  en:{
    title:'ADMIN CONTROL BAR',sub:'Choose an actor and work in their business workspace.',
    workspaceEyebrow:'Unified trade workspace',workspaceTitle:'Centralized Control & Actor Portals',
    actorWorkspaces:'Actor workspaces',organizationShort:'org',organizationsShort:'orgs',
    activeOrganization:'active organization',activeOrganizations:'active organizations',
    databaseReady:'Database data loaded',databaseLoading:'Loading database data…',databaseUnavailable:'Database data unavailable',
    supplier:'Supplier Portal',importer:'Importer & Wholesale',distributor:'Distributor',horeca:'HORECA & Retailer',
    selectOrganization:'Select organization',noOrganization:'No active organization has this role.',
    acting:'Acting for',identity:'Your administrator identity remains active. Completed actions are recorded.',
    offers:'Offers & lots',market:'Purchase offers',orders:'Orders',newLot:'Add new lot',refresh:'Refresh',
    cart:'Cart',cartEmpty:'Your cart is empty. Browse purchase offers and add cartons to begin.',
    browseOffers:'Browse purchase offers',
    cartPdfDownload:'Download PDF',cartPdfWhatsApp:'Send PDF via WhatsApp',
    cartPdfEmpty:'Add at least one carton from Purchase offers to enable PDF actions.',
    cartPdfPreparing:'Preparing the cart PDF…',cartPdfReady:'PDF ready. Choose WhatsApp, select a recipient and confirm Send.',
    cartPdfRetry:'Retry PDF generation',cartPdfError:'The cart PDF could not be generated.',
    cartPdfInvalid:'Check the selected quantities, prices and product weights before generating the PDF.',
    cartPdfDownloadError:'The PDF could not be downloaded. Try again.',
    cartPdfFallback:'This device cannot share files. A PDF download was started; attach it to the WhatsApp message manually.',
    cartPdfShareComplete:'The share sheet closed. Fruidges cannot confirm WhatsApp delivery.',
    cartPdfShareCancelled:'Sharing cancelled. No message was sent.',
    cartPdfShareError:'The file share failed. Download the PDF and attach it manually in WhatsApp.',
    cartPdfManual:'Open WhatsApp to attach the downloaded PDF',
    cartPdfDraftNote:'This is a non-contractual draft. Place the order separately to submit it.',
    chooseOrigin:'Select origin country',allOrigins:'All origins',productsCount:'products',suppliersCount:'suppliers',
    noCountryOffers:'No published offers are available for this origin.',
    noOffers:'No offers for this organization yet.',catalogError:'The catalogue could not be loaded.',loading:'Loading live catalogue…',
    name:'Product name',nameEn:'Name (English)',nameAr:'Name (Arabic)',sku:'SKU',
    origin:'Origin country code',packaging:'Packaging',weight:'Net weight / carton (kg)',
    stock:'Available stock (cartons)',price:'Price per carton',currency:'Currency',
    term:'Price term',destination:'CIF destination, if known',image:'Lot photo (optional)',
    saveLot:'Save as draft',saving:'Saving…',saved:'Lot saved as a draft.',
    createError:'Could not save this lot. Check the fields, authorization and Admin Control migration.',
    imageError:'Could not upload this photo. Check the file and storage policies.',
    imageHint:'JPG, PNG or WebP · Up to 5 MB',edit:'Edit price / stock',saveChanges:'Save changes',
    updated:'Offer updated.',updateError:'Could not update this offer. Check pending reservations and permissions.',
    publish:'Publish offer',published:'Offer published.',publishError:'Could not publish this offer.',
    photoMissing:'Photo not provided',photoUnavailable:'Photo could not be loaded',noDestination:'Destination not specified',
    editPhoto:'Replace photo (optional)',draft:'Draft',publishedStatus:'Published',
    cif:'CIF',fob:'FOB',exw:'EXW',carton:'carton',perKg:'per kg',
    noMarketOffers:'No published offers are available to this role.',
    addCarton:'Add one carton',removeCarton:'Remove one carton',cartQuantity:'Cartons to order',
    checkout:'Place order',placing:'Placing order…',orderCreated:'Order saved. Stock is reserved pending seller confirmation.',
    orderError:'The order could not be saved. Check availability and the Admin Control migration.',
    ordersUnavailable:'Orders are unavailable. Confirm migrations 13–16 and retry.',
    noOrders:'No orders for this organization yet.',buyer:'Buyer',seller:'Seller',placed:'Placed',
    total:'Line total',items:'Items',awaiting:'Awaiting seller confirmation',confirmed:'Confirmed',
    rejected:'Declined',cancelled:'Cancelled',accept:'Accept',reject:'Decline',cancel:'Cancel order',
    orderUpdated:'Order status updated.',orderActionError:'Could not update this order. Refresh and retry.',
    confirmCancel:'Cancel this pending order?',confirmReject:'Decline this order and release its reserved stock?',
    importHelp:'Upload an Excel workbook to add its rows as new draft lots. Existing SKUs are never overwritten.',
    importComplete:'Excel import complete — new drafts: ',importSkipped:' · existing SKUs skipped: ',
    noStock:'Out of stock',countryMissing:'Country not provided',status:'Status',
    selectRole:'Select a role to continue.',chooseOrganizationCountry:'Choose a country to view its organizations.',migrationNote:'Admin Control writes require the prepared SQL migration 16 to be applied.',
    directoryError:'The actor directory could not be loaded. Confirm the secure admin-organizations service.',
    directoryLoading:'Loading active organizations…',
    minimumSave:'Save supplier settings',minimumSaving:'Saving…',
    minimumSaved:'Supplier order settings saved.',minimumSaveError:'Could not save supplier order settings. Check permissions and confirm migration 19.',
    minimumInvalid:'Enter positive whole numbers, valid dates and times, and a reference of at most 160 characters.',
    minimumLoadError:'Supplier order settings are unavailable. Confirm migration 19 is applied.',
    minimumLoading:'Loading supplier order settings…',minimumQuantity:'Minimum order quantity (cartons)',
    minimumPallets:'Minimum order pallets',minimumHelp:'Optional supplier-wide order and shipment settings.',
    cutoff:'Pre-order cut-off',arrival:'Kuwait arrival ETA',flightReference:'Flight / ULD reference',kuwaitTime:'Kuwait time',
    minimums:'Supplier order minimums',minimumNotConfigured:'Not configured',
    bestPrice:'Best price',newItem:'New item',priceDown:'Price reduced',
    indicatorSaved:'Product highlight updated.',indicatorSaveError:'Could not update the product highlight.',
    tabSupplier:'Supplier',tabImporter:'Importer',tabDistributor:'Distributor',tabHoreca:'HORECA'
  },
  ar:{
    title:'شريط تحكم المدير',sub:'اختر جهة ودوراً للعمل ضمن مساحة أعمالها.',
    workspaceEyebrow:'مساحة التجارة الموحدة',workspaceTitle:'التحكم المركزي ومساحات الجهات',
    actorWorkspaces:'مساحات الجهات',organizationShort:'مؤسسة',organizationsShort:'مؤسسات',
    activeOrganization:'مؤسسة نشطة',activeOrganizations:'مؤسسات نشطة',
    databaseReady:'تم تحميل بيانات قاعدة البيانات',databaseLoading:'جارٍ تحميل بيانات قاعدة البيانات…',databaseUnavailable:'بيانات قاعدة البيانات غير متاحة',
    supplier:'بوابة المورد',importer:'المستورد وتجارة الجملة',distributor:'الموزع',horeca:'الفنادق والمطاعم والتجزئة',
    selectOrganization:'اختر المؤسسة',noOrganization:'لا توجد مؤسسة نشطة لهذا الدور.',
    acting:'العمل نيابة عن',identity:'تبقى هويتك كمدير فعالة، وتُسجّل العمليات المنجزة.',
    offers:'العروض والدفعات',market:'عروض الشراء',orders:'الطلبات',newLot:'إضافة دفعة جديدة',refresh:'تحديث',
    cart:'سلة المشتريات',cartEmpty:'سلة المشتريات فارغة. تصفح عروض الشراء وأضف الكراتين للبدء.',
    browseOffers:'تصفح عروض الشراء',
    cartPdfDownload:'تنزيل PDF',cartPdfWhatsApp:'إرسال PDF عبر WhatsApp',
    cartPdfEmpty:'أضف كرتوناً واحداً على الأقل من عروض الشراء لتفعيل خيارات PDF.',
    cartPdfPreparing:'جارٍ إعداد ملف PDF للسلة…',cartPdfReady:'ملف PDF جاهز. اختر WhatsApp والمستلم ثم أكد الإرسال.',
    cartPdfRetry:'إعادة إنشاء PDF',cartPdfError:'تعذر إنشاء PDF للسلة.',
    cartPdfInvalid:'تحقق من الكميات والأسعار وأوزان المنتجات المحددة قبل إنشاء PDF.',
    cartPdfDownloadError:'تعذر تنزيل PDF. حاول مجدداً.',
    cartPdfFallback:'هذا الجهاز لا يدعم مشاركة الملفات. بدأ تنزيل PDF؛ أرفقه برسالة WhatsApp يدوياً.',
    cartPdfShareComplete:'أُغلقت قائمة المشاركة. لا يمكن لـ Fruidges تأكيد تسليم الرسالة عبر WhatsApp.',
    cartPdfShareCancelled:'أُلغيت المشاركة. لم يتم إرسال أي رسالة.',
    cartPdfShareError:'تعذرت مشاركة الملف. نزّل PDF وأرفقه يدوياً في WhatsApp.',
    cartPdfManual:'افتح WhatsApp لإرفاق ملف PDF الذي تم تنزيله',
    cartPdfDraftNote:'هذه مسودة غير ملزمة. أرسل الطلب بشكل منفصل لإتمامه.',
    chooseOrigin:'اختر بلد المنشأ',allOrigins:'جميع بلدان المنشأ',productsCount:'منتجات',suppliersCount:'موردين',
    noCountryOffers:'لا توجد عروض منشورة من بلد المنشأ هذا.',
    noOffers:'لا توجد عروض لهذه المؤسسة بعد.',catalogError:'تعذر تحميل الكتالوج.',loading:'جارٍ تحميل الكتالوج المباشر…',
    name:'اسم المنتج',nameEn:'الاسم بالإنجليزية',nameAr:'الاسم بالعربية',sku:'رمز المنتج',
    origin:'رمز بلد المنشأ',packaging:'التعبئة',weight:'الوزن الصافي / كرتون (كغ)',
    stock:'المخزون المتاح (كراتين)',price:'السعر لكل كرتون',currency:'العملة',
    term:'شرط السعر',destination:'وجهة CIF إن كانت معروفة',image:'صورة الدفعة (اختيارية)',
    saveLot:'حفظ كمسودة',saving:'جارٍ الحفظ…',saved:'تم حفظ الدفعة كمسودة.',
    createError:'تعذر حفظ الدفعة. تحقق من الحقول والصلاحيات وترحيل لوحة المدير.',
    imageError:'تعذر رفع الصورة. تحقق من الملف وسياسات التخزين.',
    imageHint:'JPG أو PNG أو WebP · حتى 5 ميغابايت',edit:'تعديل السعر / المخزون',saveChanges:'حفظ التعديلات',
    updated:'تم تحديث العرض.',updateError:'تعذر تحديث العرض. تحقق من الحجوزات المعلقة والصلاحيات.',
    publish:'نشر العرض',published:'تم نشر العرض.',publishError:'تعذر نشر العرض.',
    photoMissing:'لم تُقدّم صورة',photoUnavailable:'تعذر تحميل الصورة',noDestination:'لم تُحدّد الوجهة',
    editPhoto:'استبدال الصورة (اختياري)',draft:'مسودة',publishedStatus:'منشور',
    cif:'CIF',fob:'FOB',exw:'EXW',carton:'كرتون',perKg:'لكل كغ',
    noMarketOffers:'لا توجد عروض منشورة متاحة لهذا الدور.',
    addCarton:'إضافة كرتون',removeCarton:'إزالة كرتون',cartQuantity:'عدد الكراتين المطلوبة',
    checkout:'إرسال الطلب',placing:'جارٍ إرسال الطلب…',orderCreated:'تم حفظ الطلب وحجز المخزون بانتظار تأكيد البائع.',
    orderError:'تعذر حفظ الطلب. تحقق من المخزون وترحيل لوحة المدير.',
    ordersUnavailable:'الطلبات غير متاحة. تحقق من الترحيلات 13–16 ثم أعد المحاولة.',
    noOrders:'لا توجد طلبات لهذه المؤسسة بعد.',buyer:'المشتري',seller:'البائع',placed:'التاريخ',
    total:'إجمالي السطر',items:'المنتجات',awaiting:'بانتظار تأكيد البائع',confirmed:'مؤكد',
    rejected:'مرفوض',cancelled:'ملغى',accept:'قبول',reject:'رفض',cancel:'إلغاء الطلب',
    orderUpdated:'تم تحديث حالة الطلب.',orderActionError:'تعذر تحديث الطلب. حدّث الصفحة ثم أعد المحاولة.',
    confirmCancel:'هل تريد إلغاء هذا الطلب المعلق؟',confirmReject:'هل تريد رفض الطلب وإعادة مخزونه المحجوز؟',
    importHelp:'ارفع ملف Excel لإضافة صفوفه كدفعات جديدة بحالة مسودة. لن يتم استبدال رموز المنتجات الموجودة.',
    importComplete:'اكتمل استيراد Excel — المسودات الجديدة: ',importSkipped:' · تم تخطي الرموز الموجودة: ',
    noStock:'نفد المخزون',countryMissing:'بلد المنشأ غير محدد',status:'الحالة',
    selectRole:'اختر دوراً للمتابعة.',chooseOrganizationCountry:'اختر بلداً لعرض مؤسساته.',migrationNote:'تتطلب الكتابة من لوحة المدير تطبيق ترحيل SQL رقم 16.',
    directoryError:'تعذر تحميل دليل الجهات. تحقق من خدمة admin-organizations الآمنة.',
    directoryLoading:'جارٍ تحميل المؤسسات النشطة…',
    minimumSave:'حفظ إعدادات المورد',minimumSaving:'جارٍ الحفظ…',
    minimumSaved:'تم حفظ إعدادات طلب المورد.',minimumSaveError:'تعذر حفظ إعدادات المورد. تحقق من الصلاحيات وتطبيق الترحيل 19.',
    minimumInvalid:'أدخل أعداداً صحيحة موجبة وتواريخ وأوقات صالحة ومرجعاً لا يتجاوز 160 حرفاً.',
    minimumLoadError:'إعدادات طلب المورد غير متاحة. تحقق من تطبيق الترحيل 19.',
    minimumLoading:'جارٍ تحميل إعدادات طلب المورد…',minimumQuantity:'الحد الأدنى لكمية الطلب (كراتين)',
    minimumPallets:'الحد الأدنى لعدد الطبالي',minimumHelp:'إعدادات اختيارية للطلبات والشحن على مستوى المورد.',
    cutoff:'إغلاق الطلب المسبق',arrival:'موعد الوصول إلى الكويت',flightReference:'مرجع الرحلة / وحدة التحميل',kuwaitTime:'بتوقيت الكويت',
    minimums:'الحدود الدنيا لطلبات المورد',minimumNotConfigured:'غير محدد',
    bestPrice:'أفضل سعر',newItem:'منتج جديد',priceDown:'انخفاض السعر',
    indicatorSaved:'تم تحديث ميزة المنتج.',indicatorSaveError:'تعذر تحديث ميزة المنتج.',
    tabSupplier:'المورد',tabImporter:'المستورد',tabDistributor:'الموزع',tabHoreca:'هوريكا'
  }
};

let selectedRole = '';
let bisSelectionInitialized = false;
let templateUi = {origin:'',category:'',search:'',supplierSearch:'',supplierIndicator:'',supplierStock:'',importerSearch:'',importerFilter:'all',importerSort:'sheet',mode:'compact',distributor:'pricing'};
let selectedOrganizationId = '';
let selectedOrganizationCountry = '';
let activeTab = 'offers';
let originFilters = {};
let cart = {};
let checkoutKeys = {};
let orders = [];
let ordersError = false;
let ordersLoading = false;
let ordersKey = '';
let ordersLoaded = false;
let ordersRequestId = 0;
let ordersPromise = null;
let operationBusy = false;
let mountVersion = 0;
let statusMessage = '';
let statusError = false;
let cartPdfState = null;
let cartPdfRequest = 0;

export function resetAdminControl() {
  templateUi = {origin:'',category:'',search:'',supplierSearch:'',supplierIndicator:'',supplierStock:'',importerSearch:'',importerFilter:'all',importerSort:'sheet',mode:'compact',distributor:'pricing'};
  selectedRole = '';
  bisSelectionInitialized = false;
  selectedOrganizationId = '';
  selectedOrganizationCountry = '';
  activeTab = 'offers';
  originFilters = {};
  cart = {};
  checkoutKeys = {};
  orders = [];
  ordersError = false;
  ordersLoading = false;
  ordersKey = '';
  ordersLoaded = false;
  ordersRequestId++;
  ordersPromise = null;
  operationBusy = false;
  statusMessage = '';
  statusError = false;
  cartPdfState = null;
  cartPdfRequest++;
  mountVersion++;
}

function countryFlag(code) {
  return /^[A-Z]{2}$/.test(String(code || ''))
    ? String.fromCodePoint(...[...code].map(letter => 127397 + letter.charCodeAt(0)))
    : '';
}

function displayCountry(code, language) {
  if (!/^[A-Z]{2}$/.test(String(code || ''))) return '';
  const name = new Intl.DisplayNames([language],{type:'region'}).of(code);
  return `${countryFlag(code)} ${name && name!==code ? name : code}`;
}

function activeOrganizations(organizations, role) {
  return organizations.filter(org => org.membership_counts?.[role]?.active > 0);
}

function selectedOrganization(organizations) {
  return organizations.find(org => org.id===selectedOrganizationId) || null;
}

function channelProducts(products, organization) {
  const channel=channels[selectedRole];
  if (!channel || !organization) return [];
  return products.filter(product => product.organization_id===organization.id &&
    product.sales_channel===channel);
}

function originFilterKey() {
  return `${selectedRole}:${selectedOrganizationId}:${activeTab}`;
}

function originFilterMarkup(products, language, t, countSuppliers = false) {
  const countries = new Map();
  for (const product of products) {
    const code = String(product.origin_country || '').toUpperCase();
    if (!/^[A-Z]{2}$/.test(code)) continue;
    if (countSuppliers) {
      if (!product.organization_id) continue;
      const organizations = countries.get(code) || new Set();
      organizations.add(product.organization_id);
      countries.set(code, organizations);
    } else {
      countries.set(code, (countries.get(code) || 0) + 1);
    }
  }
  const selected = originFilters[originFilterKey()] || '';
  const total = countSuppliers
    ? new Set(products.map(product => product.organization_id).filter(Boolean)).size
    : products.length;
  const countText = count => `${count} ${t(countSuppliers?'suppliersCount':'productsCount')}`;
  const allOrigins = `<button type="button" class="admin-control-origin-card${selected?'':' is-active'}" data-origin-filter="" aria-pressed="${!selected}">
    <span class="admin-control-origin-flag" aria-hidden="true">🌐</span><span><strong>${escapeHtml(t('allOrigins'))}</strong><small>${escapeHtml(countText(total))}</small></span><b>${total}</b>
  </button>`;
  const cards = [...countries].sort(([a],[b])=>a.localeCompare(b)).map(([code,count])=>{
    const value = count instanceof Set ? count.size : count;
    const flag = countryFlag(code);
    const name = displayCountry(code,language).slice(flag.length).trim();
    return `<button type="button" class="admin-control-origin-card${selected===code?' is-active':''}" data-origin-filter="${escapeHtml(code)}" aria-pressed="${selected===code}">
      <span class="admin-control-origin-flag" aria-hidden="true">${escapeHtml(flag)}</span><span><strong>${escapeHtml(name)}</strong><small>${escapeHtml(countText(value))}</small></span><b>${value}</b>
    </button>`;
  }).join('');
  return `<section class="admin-control-origin-picker"><h3>${escapeHtml(t('chooseOrigin'))}</h3><div class="admin-control-origin-grid">${allOrigins}${cards}</div></section>`;
}

function supplierMinimumsMarkup(organizationId, state, language, t) {
  if (state.error) return `<p class="supplier-order-minimums error" role="alert">${escapeHtml(t('minimumLoadError'))}</p>`;
  if (!state.loaded) return `<p class="supplier-order-minimums" role="status">${escapeHtml(t('minimumLoading'))}</p>`;
  const row=(Array.isArray(state.rows)?state.rows:[]).find(item=>item.organization_id===organizationId);
  const quantity=row?.minimum_order_quantity_cartons;
  const pallets=row?.minimum_order_pallets;
  const missing=escapeHtml(t('minimumNotConfigured'));
  const date=value=>value
    ?`${escapeHtml(formatKuwaitDateTime(value,language))} (${escapeHtml(t('kuwaitTime'))})`
    :missing;
  return `<div class="supplier-order-minimums">
    <p><strong>${escapeHtml(t('minimums'))}:</strong>
      ${escapeHtml(t('minimumQuantity'))}: ${escapeHtml(quantity==null?missing:`${quantity} ${language==='ar'?'كراتين':'cartons'}`)} ·
      ${escapeHtml(t('minimumPallets'))}: ${escapeHtml(pallets==null?missing:`${pallets} ${language==='ar'?'طبالي':'pallets'}`)}</p>
    <p>${escapeHtml(t('cutoff'))}: ${date(row?.pre_order_cutoff_at)}</p>
    <p>${escapeHtml(t('arrival'))}: ${date(row?.kuwait_arrival_eta)}</p>
    <p>${escapeHtml(t('flightReference'))}: ${escapeHtml(row?.cold_chain_flight_uld_reference||missing)}</p>
  </div>`;
}

function renderProduct(product, language, t) {
  const name=language==='ar' ? product.name_ar : product.name_en;
  const price=formatMoney(product.price_per_carton,product.currency);
  const priceKg=formatPricePerKg(product.price_per_carton,product.net_weight_kg,product.currency);
  const status=product.status==='published'?t('publishedStatus'):t('draft');
  return `<article class="admin-control-product">
    <div class="admin-control-product__top">
      ${product.imageUrl?`<img src="${escapeHtml(product.imageUrl)}" alt="${escapeHtml(name)}" loading="lazy">`:`<div class="admin-control-photo-missing">${escapeHtml(t(product.photo_path?'photoUnavailable':'photoMissing'))}</div>`}
      <div class="admin-control-product__name"><span class="product-status">${escapeHtml(status)}</span>
        <h3>${escapeHtml(name)}</h3><p dir="ltr">${escapeHtml(product.sku)}</p>
        <p>${escapeHtml(displayCountry(product.origin_country,language)||t('countryMissing'))} · ${escapeHtml(product.packaging)}</p>
        <p>${escapeHtml(String(product.net_weight_kg))} kg / ${escapeHtml(t('carton'))} · ${escapeHtml(String(product.stock_cartons))} ${escapeHtml(t('carton'))}</p>
      </div>
      <div class="admin-control-product__price"><strong dir="ltr">${escapeHtml(price)}</strong>
        <span>${escapeHtml(priceKg)}</span>
        <span>${escapeHtml(product.price_term)}${product.price_term==='CIF'?` · ${escapeHtml(product.price_destination||t('noDestination'))}`:''}</span>
      </div>
    </div>
    <div class="admin-control-product__actions">
      <button type="button" class="secondary" data-edit="${escapeHtml(product.id)}">${escapeHtml(t('edit'))}</button>
      ${product.status==='draft'?`<button type="button" data-publish="${escapeHtml(product.id)}" ${operationBusy?'disabled':''}>${escapeHtml(t('publish'))}</button>`:''}
    </div>
    <form class="admin-control-edit" data-edit-form="${escapeHtml(product.id)}" hidden>
      <label>${escapeHtml(t('price'))}<input name="price_per_carton" type="number" min="0" step="0.001" required value="${escapeHtml(product.price_per_carton)}"></label>
      <label>${escapeHtml(t('currency'))}<select name="currency"><option value="USD"${product.currency==='USD'?' selected':''}>USD</option><option value="KWD"${product.currency==='KWD'?' selected':''}>KWD</option></select></label>
      <label>${escapeHtml(t('stock'))}<input name="stock_cartons" type="number" min="0" step="1" required value="${escapeHtml(product.stock_cartons)}"></label>
      <label>${escapeHtml(t('term'))}<select name="price_term"><option value="CIF"${product.price_term==='CIF'?' selected':''}>CIF</option><option value="FOB"${product.price_term==='FOB'?' selected':''}>FOB</option><option value="EXW"${product.price_term==='EXW'?' selected':''}>EXW</option></select></label>
      <label>${escapeHtml(t('destination'))}<input name="price_destination" maxlength="160" value="${escapeHtml(product.price_destination||'')}"></label>
      <label>${escapeHtml(t('editPhoto'))}<input name="image" type="file" accept="image/jpeg,image/png,image/webp"></label>
      <p class="form-hint">${escapeHtml(t('imageHint'))}</p>
      <p data-product-status role="status"></p><button type="submit"${operationBusy?' disabled':''}>${escapeHtml(t('saveChanges'))}</button>
    </form>
  </article>`;
}

function offersPanel(products, organization, language, t) {
  if (!organization) return `<p class="notice">${escapeHtml(t('noOrganization'))}</p>`;
  const own=channelProducts(products,organization);
  const selectedOrigin=originFilters[originFilterKey()]||'';
  const shown=selectedRole==='importer'&&selectedOrigin
    ? own.filter(product=>String(product.origin_country||'').toUpperCase()===selectedOrigin)
    : own;
  return `<section class="admin-control-panel">
    <div class="admin-control-section-heading"><div><h2>${escapeHtml(t('offers'))}</h2><p>${escapeHtml(organization.name)}</p></div>
      <div><button type="button" class="secondary" data-new-lot>${escapeHtml(t('newLot'))}</button>
        <button type="button" class="secondary" data-refresh-products>${escapeHtml(t('refresh'))}</button></div></div>
    <div class="admin-control-excel"><p>${escapeHtml(t('importHelp'))}</p><div data-excel-import></div></div>
    ${selectedRole==='importer'?originFilterMarkup(own,language,t):''}
    ${shown.length?`<div class="admin-control-products">${shown.map(product=>renderProduct(product,language,t)).join('')}</div>`:`<p class="notice">${escapeHtml(selectedOrigin?t('noCountryOffers'):t('noOffers'))}</p>`}
    <details class="admin-control-new-lot"><summary>${escapeHtml(t('newLot'))}</summary>
      <form data-create-product>
        <label>${escapeHtml(t('sku'))}<input name="sku" maxlength="80" required></label>
        <label>${escapeHtml(t('nameEn'))}<input name="name_en" maxlength="200" required></label>
        <label>${escapeHtml(t('nameAr'))}<input name="name_ar" maxlength="200" dir="rtl" required></label>
        <label>${escapeHtml(t('origin'))}<input name="origin_country" maxlength="2" pattern="[A-Za-z]{2}" required dir="ltr"></label>
        <label>${escapeHtml(t('packaging'))}<input name="packaging" maxlength="120" required></label>
        <label>${escapeHtml(t('weight'))}<input name="net_weight_kg" type="number" min="0.001" step="0.001" required></label>
        <label>${escapeHtml(t('stock'))}<input name="stock_cartons" type="number" min="0" step="1" value="0" required></label>
        <label>${escapeHtml(t('price'))}<input name="price_per_carton" type="number" min="0" step="0.001" required></label>
        <label>${escapeHtml(t('currency'))}<select name="currency"><option>USD</option><option>KWD</option></select></label>
        <label>${escapeHtml(t('term'))}<select name="price_term"><option value="CIF">CIF</option><option value="FOB">FOB</option><option value="EXW">EXW</option></select></label>
        <label>${escapeHtml(t('destination'))}<input name="price_destination" maxlength="160"></label>
        <label>${escapeHtml(t('image'))}<input name="image" type="file" accept="image/jpeg,image/png,image/webp"></label>
        <p class="form-hint">${escapeHtml(t('imageHint'))}</p>
        <p data-create-status role="status"></p><button type="submit"${operationBusy?' disabled':''}>${escapeHtml(t('saveLot'))}</button>
      </form>
    </details>
  </section>`;
}

function decimalMills(value) {
  const match=/^(\d{1,11})(?:\.(\d{1,3}))?$/.exec(String(value));
  return match?BigInt(match[1])*1000n+BigInt((match[2]||'').padEnd(3,'0')):null;
}

function millsText(value) {
  return `${value/1000n}.${String(value%1000n).padStart(3,'0')}`;
}

function importerCartDraft(products, organization, language, selected, organizations = []) {
  const available=products.filter(product=>product.status==='published'&&product.organization_id!==organization.id&&
    Array.isArray(product.audience_roles)&&product.audience_roles.includes('importer'));
  const entries=Object.entries(selected).filter(([,quantity])=>Number(quantity)>0);
  if(!entries.length)return null;
  const lines=[];
  const totals=new Map();
  for(const [id,rawQuantity] of entries){
    const quantity=Number(rawQuantity);
    const product=available.find(row=>String(row.id)===id);
    if(!product||!Number.isSafeInteger(quantity)||quantity<1||
       !Number.isSafeInteger(Number(product.stock_cartons))||quantity>Number(product.stock_cartons)||
       !['USD','KWD'].includes(product.currency))return {key:JSON.stringify([organization.id,language,entries]),error:true};
    const price=decimalMills(product.price_per_carton);
    const weight=decimalMills(product.net_weight_kg);
    if(price===null||weight===null||weight<=0n)return {key:JSON.stringify([organization.id,language,entries]),error:true};
    const sellerOrganization=organizations.find(item=>String(item.id)===String(product.organization_id));
    const lineAmount=price*BigInt(quantity);
    totals.set(product.currency,(totals.get(product.currency)||0n)+lineAmount);
    lines.push({
      sku:String(product.sku||''),nameEn:String(product.name_en||''),nameAr:String(product.name_ar||''),
      sellerName:String(sellerOrganization?.name||'').trim(),
      origin:displayCountry(product.origin_country,language)||messages[language].countryMissing,
      packaging:String(product.packaging||''),cartons:quantity,
      netWeightKg:millsText(weight),totalWeightKg:millsText(weight*BigInt(quantity)),
      priceTerm:String(product.price_term||''),priceDestination:product.price_term==='CIF'?String(product.price_destination||''):'',
      currency:product.currency,unitPrice:formatMoney(millsText(price),product.currency),
      pricePerKg:formatPricePerKg(millsText(price),product.net_weight_kg,product.currency),
      lineTotal:formatMoney(millsText(lineAmount),product.currency)
    });
  }
  const key=JSON.stringify([organization.id,language,lines.map(line=>[
    line.sku,line.nameEn,line.nameAr,line.sellerName,line.origin,line.packaging,line.cartons,line.netWeightKg,
    line.priceTerm,line.priceDestination,line.currency,line.unitPrice,line.lineTotal
  ])]);
  const createdAt=new Date();
  return {
    key,
    order:{
      reference:`DRAFT-${createdAt.getTime()}`,
      date:createdAt.toLocaleString(language==='ar'?'ar':'en'),
      language,buyerName:organization.name,lines,
      sellerNames:[...new Set(lines.map(line=>line.sellerName).filter(Boolean))],
      totals:[...totals].map(([currency,value])=>({currency,amount:formatMoney(millsText(value),currency)}))
    }
  };
}

function marketOrderSummary(available, selected, language, t, organization) {
  const totals = new Map();
  let cartons = 0;
  let weight = 0n;
  let unknownWeight = false;
  for (const product of available) {
    const quantity = Number(selected[product.id]||0);
    if (!Number.isSafeInteger(quantity) || quantity<=0) continue;
    cartons += quantity;
    const price = decimalMills(product.price_per_carton);
    const kg = decimalMills(product.net_weight_kg);
    if (price !== null) totals.set(product.currency,(totals.get(product.currency)||0n)+price*BigInt(quantity));
    if (kg === null) unknownWeight = true; else weight += kg*BigInt(quantity);
  }
  const label = (en,ar) => escapeHtml(language==='ar'?ar:en);
  const selectedRows = available.filter(product=>Number(selected[product.id]||0)>0);
  const document = selectedRole==='horeca'?'':`<div class="gf-po-document"><header><strong>Fruidges</strong><span>${label('PURCHASE ORDER · DRAFT','أمر شراء · مسودة')}</span></header><dl><div><dt>${label('PO reference','رقم أمر الشراء')}</dt><dd>${label('Assigned after order submission','يعين بعد إرسال الطلب')}</dd></div><div><dt>${label('Buyer','المشتري')}</dt><dd>${escapeHtml(organization.name)}</dd></div></dl><div class="gf-sheet-scroll"><table class="gf-sheet"><thead><tr><th>${label('Item / SKU','المنتج / الرمز')}</th><th>${label('Boxes','الكراتين')}</th><th>${label('Price / box','سعر الكرتون')}</th></tr></thead><tbody>${selectedRows.length?selectedRows.map(product=>`<tr><td>${escapeHtml(language==='ar'?product.name_ar:product.name_en)}<small>${escapeHtml(product.sku)}</small></td><td>${Number(selected[product.id])}</td><td>${escapeHtml(formatMoney(product.price_per_carton,product.currency))}</td></tr>`).join(''):`<tr><td colspan="3">${label('No items selected','لم تحدد منتجات')}</td></tr>`}</tbody></table></div></div>`;
  return `<aside class="gf-order-desk"><section class="gf-delivery"><h3>${selectedRole==='horeca'?label('Chilled Delivery Slot','فترة التوصيل المبرد'):label('Commercial Purchase Order','أمر شراء تجاري')}</h3><p>${selectedRole==='horeca'?label('Delivery schedule not configured.','جدول التوصيل غير محدد.'):label('Draft based on your current selection.','مسودة من اختيارك الحالي.')}</p>${document}<div class="gf-summary-values"><p><span>${label('Total boxes','إجمالي الكراتين')}</span><strong>${cartons}</strong></p><p><span>${label('Total net weight','إجمالي الوزن الصافي')}</span><strong>${unknownWeight?'—':millsText(weight)} kg</strong></p>${[...totals].map(([currency,value])=>`<p><span>${label('Total','الإجمالي')} (${escapeHtml(currency)})</span><strong dir="ltr">${escapeHtml(formatMoney(millsText(value),currency))}</strong></p>`).join('')}</div><div class="admin-control-checkout"><button type="button" data-checkout ${operationBusy||!Object.values(selected).some(qty=>Number(qty)>0)?'disabled':''}>${escapeHtml(t('checkout'))}</button><p data-checkout-status role="status"></p></div></section></aside>`;
}
function horecaMarketSheet(available, selected, organization, language, t) {
  const label=(en,ar)=>escapeHtml(language==='ar'?ar:en);
  return `<div class="gf-commerce-grid gf-horeca-grid"><section class="admin-control-panel"><div class="admin-control-section-heading"><div><h2>${label('Daily HORECA Order Sheet','كشف الطلب اليومي لقطاع الضيافة')}</h2><p>${escapeHtml(organization.name)}</p></div><button type="button" class="secondary" data-refresh-products>${escapeHtml(t('refresh'))}</button></div><div class="gf-sheet-scroll"><table class="gf-sheet"><thead><tr><th>${label('Produce item','المنتج')}</th><th>${label('Price / box','سعر الكرتون')}</th><th>${label('Price / kg','سعر الكيلو')}</th><th>${label('Order boxes','عدد الكراتين')}</th><th>${label('Line total','إجمالي السطر')}</th></tr></thead><tbody>${available.length?available.map(product=>{
    const quantity=Number(selected[product.id]||0);
    const match=/^(\d{1,11})(?:\.(\d{1,3}))?$/.exec(String(product.price_per_carton));
    const line=match?(BigInt(match[1])*1000n+BigInt((match[2]||'').padEnd(3,'0')))*BigInt(quantity):null;
    const amount=line===null?'—':formatMoney(`${line/1000n}.${String(line%1000n).padStart(3,'0')}`,product.currency);
    return `<tr><td><div class="gf-sheet-product">${product.imageUrl?`<img src="${escapeHtml(product.imageUrl)}" alt="" loading="lazy">`:''}<div><strong>${escapeHtml(language==='ar'?product.name_ar:product.name_en)}</strong><small>${escapeHtml(product.sku)}</small></div></div></td><td>${escapeHtml(formatMoney(product.price_per_carton,product.currency))}</td><td>${escapeHtml(formatPricePerKg(product.price_per_carton,product.net_weight_kg,product.currency))}</td><td><div class="admin-control-quantity"><button type="button" class="secondary" data-quantity="-1" data-product="${escapeHtml(product.id)}" aria-label="${escapeHtml(t('removeCarton'))}" ${quantity<1?'disabled':''}>−</button><label><span class="gf-sr-only">${escapeHtml(t('cartQuantity'))}</span><input data-cart-quantity="${escapeHtml(product.id)}" type="number" inputmode="numeric" min="0" max="${escapeHtml(product.stock_cartons)}" step="1" value="${quantity}"></label><button type="button" data-quantity="1" data-product="${escapeHtml(product.id)}" aria-label="${escapeHtml(t('addCarton'))}" ${quantity>=Number(product.stock_cartons)?'disabled':''}>+</button></div></td><td><strong dir="ltr">${escapeHtml(amount)}</strong></td></tr>`;
  }).join(''):`<tr><td colspan="5">${escapeHtml(t('noMarketOffers'))}</td></tr>`}</tbody></table></div></section>${marketOrderSummary(available,selected,language,t,organization)}</div>`;
}

function marketPanel(products, organization, language, t, minimums = {rows:[]}) {
  if (!organization) return `<p class="notice">${escapeHtml(t('noOrganization'))}</p>`;
  const allAvailable=products.filter(product=>product.status==='published'&&product.organization_id!==organization.id&&
    Array.isArray(product.audience_roles)&&product.audience_roles.includes(selectedRole));
  const selectedOrigin=originFilters[originFilterKey()]||'';
  const available=selectedRole==='importer'&&selectedOrigin
    ? allAvailable.filter(product=>String(product.origin_country||'').toUpperCase()===selectedOrigin)
    : allAvailable;
  const cartKey=`${selectedRole}:${organization.id}`;
  const selected=cart[cartKey]||{};
  if (selectedRole==='horeca') return horecaMarketSheet(available,selected,organization,language,t);
  return `<div class="gf-commerce-grid"><section class="admin-control-panel">
    <div class="admin-control-section-heading"><div><h2>${escapeHtml(t('market'))}</h2><p>${escapeHtml(organization.name)}</p></div>
      <button type="button" class="secondary" data-refresh-products>${escapeHtml(t('refresh'))}</button></div>
    ${selectedRole==='importer'?originFilterMarkup(allAvailable,language,t,true):''}
    ${available.length?`<div class="admin-control-products">${available.map(product=>{
      const quantity=Number(selected[product.id]||0);
      return `<article class="admin-control-product">
        <div class="admin-control-product__top">
          ${product.imageUrl?`<img src="${escapeHtml(product.imageUrl)}" alt="${escapeHtml(language==='ar'?product.name_ar:product.name_en)}" loading="lazy">`:`<div class="admin-control-photo-missing">${escapeHtml(t(product.photo_path?'photoUnavailable':'photoMissing'))}</div>`}
          <div class="admin-control-product__name"><h3>${escapeHtml(language==='ar'?product.name_ar:product.name_en)}</h3>
            <p dir="ltr">${escapeHtml(product.sku)}</p><p>${escapeHtml(displayCountry(product.origin_country,language)||t('countryMissing'))} · ${escapeHtml(product.packaging)}</p>
            <p>${escapeHtml(String(product.net_weight_kg))} kg / ${escapeHtml(t('carton'))} · ${escapeHtml(String(product.stock_cartons))} ${escapeHtml(t('carton'))}</p>
            ${selectedRole==='importer'&&product.sales_channel==='source'?supplierMinimumsMarkup(product.organization_id,minimums,language,t):''}</div>
          <div class="admin-control-product__price"><strong dir="ltr">${escapeHtml(formatMoney(product.price_per_carton,product.currency))}</strong>
            <span>${escapeHtml(formatPricePerKg(product.price_per_carton,product.net_weight_kg,product.currency))}</span>
            <span>${escapeHtml(product.price_term)}${product.price_term==='CIF'?` · ${escapeHtml(product.price_destination||t('noDestination'))}`:''}</span></div>
        </div>
        ${Number(product.stock_cartons)>0?`<div class="admin-control-quantity">
          <button type="button" class="secondary" data-quantity="-1" data-product="${escapeHtml(product.id)}" aria-label="${escapeHtml(t('removeCarton'))}" ${quantity<1?'disabled':''}>−</button>
          <label>${escapeHtml(t('cartQuantity'))}<input data-cart-quantity="${escapeHtml(product.id)}" type="number" inputmode="numeric" min="0" max="${escapeHtml(product.stock_cartons)}" step="1" value="${quantity}"></label>
          <button type="button" data-quantity="1" data-product="${escapeHtml(product.id)}" aria-label="${escapeHtml(t('addCarton'))}" ${quantity>=Number(product.stock_cartons)?'disabled':''}>+</button>
        </div>`:`<p class="notice">${escapeHtml(t('noStock'))}</p>`}
      </article>`;
    }).join('')}</div>`:`<p class="notice">${escapeHtml(selectedOrigin?t('noCountryOffers'):t('noMarketOffers'))}</p>`}
  </section>${marketOrderSummary(allAvailable,selected,language,t,organization)}</div>`;
}

function cartPdfActionsMarkup(pdfState, t) {
  const ready=pdfState?.status==='ready';
  const status=pdfState?cartPdfStatusText(pdfState,t):t('cartPdfEmpty');
  const whatsappUrl=pdfState?.order
    ?`https://wa.me/?text=${encodeURIComponent(buyerWhatsAppText(pdfState.order))}`:'#';
  return `<section class="admin-control-cart-pdf" data-cart-pdf-actions>
    <div class="admin-control-cart-pdf__buttons">
      <button type="button" class="secondary" data-cart-pdf-download ${ready&&!pdfState.sharing?'':'disabled'}>${escapeHtml(t('cartPdfDownload'))}</button>
      <button type="button" data-cart-pdf-share ${ready&&!pdfState.sharing?'':'disabled'}>${escapeHtml(t('cartPdfWhatsApp'))}</button>
      <button type="button" class="secondary" data-cart-pdf-retry ${pdfState?.status==='error'?'':'hidden'}>${escapeHtml(t('cartPdfRetry'))}</button>
      <a class="secondary" data-cart-pdf-manual ${pdfState?.showManual?'':'hidden'} href="${escapeHtml(whatsappUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(t('cartPdfManual'))}</a>
    </div>
    <p data-cart-pdf-status role="status">${escapeHtml(status)}</p>
    ${pdfState?`<p>${escapeHtml(t('cartPdfDraftNote'))}</p>`:''}
  </section>`;
}

function cartPdfStatusText(state, t) {
  if(state.message)return state.message;
  if(state.status==='ready')return t('cartPdfReady');
  if(state.status==='invalid')return `${t('cartPdfError')} ${t('cartPdfInvalid')}`;
  if(state.status==='error')return `${t('cartPdfError')} ${state.errorText||''}`;
  return t('cartPdfPreparing');
}

function updateCartPdfActions(host, state, language) {
  const t=key=>messages[language][key]||key;
  const status=host.querySelector('[data-cart-pdf-status]');
  const download=host.querySelector('[data-cart-pdf-download]');
  const share=host.querySelector('[data-cart-pdf-share]');
  const retry=host.querySelector('[data-cart-pdf-retry]');
  const manual=host.querySelector('[data-cart-pdf-manual]');
  if(status)status.textContent=cartPdfStatusText(state,t);
  if(download)download.disabled=state.status!=='ready'||state.sharing;
  if(share)share.disabled=state.status!=='ready'||state.sharing;
  if(retry)retry.hidden=state.status!=='error';
  if(manual)manual.hidden=!state.showManual;
}

function importerCartPanel(products, organization, language, t, pdfState) {
  if (!organization) return `<p class="notice">${escapeHtml(t('noOrganization'))}</p>`;
  const available=products.filter(product=>product.status==='published'&&product.organization_id!==organization.id&&
    Array.isArray(product.audience_roles)&&product.audience_roles.includes('importer'));
  const selected=cart[`importer:${organization.id}`]||{};
  const selectedProducts=available.filter(product=>Number(selected[product.id]||0)>0);
  const rows=selectedProducts.map(product=>{
    const quantity=Number(selected[product.id]||0);
    const stock=Number(product.stock_cartons);
    return `<article class="admin-control-product">
      <div class="admin-control-product__top">
        ${product.imageUrl?`<img src="${escapeHtml(product.imageUrl)}" alt="${escapeHtml(language==='ar'?product.name_ar:product.name_en)}" loading="lazy">`:`<div class="admin-control-photo-missing">${escapeHtml(t(product.photo_path?'photoUnavailable':'photoMissing'))}</div>`}
        <div class="admin-control-product__name"><h3>${escapeHtml(language==='ar'?product.name_ar:product.name_en)}</h3>
          <p dir="ltr">${escapeHtml(product.sku)}</p><p>${escapeHtml(displayCountry(product.origin_country,language)||t('countryMissing'))} · ${escapeHtml(product.packaging)}</p>
          <p>${escapeHtml(String(product.net_weight_kg))} kg / ${escapeHtml(t('carton'))} · ${escapeHtml(String(stock))} ${escapeHtml(t('carton'))}</p></div>
        <div class="admin-control-product__price"><strong dir="ltr">${escapeHtml(formatMoney(product.price_per_carton,product.currency))}</strong>
          <span>${escapeHtml(formatPricePerKg(product.price_per_carton,product.net_weight_kg,product.currency))}</span>
          <span>${escapeHtml(product.price_term)}${product.price_term==='CIF'?` · ${escapeHtml(product.price_destination||t('noDestination'))}`:''}</span></div>
      </div>
      ${stock>0?`<div class="admin-control-quantity">
        <button type="button" class="secondary" data-quantity="-1" data-product="${escapeHtml(product.id)}" aria-label="${escapeHtml(t('removeCarton'))}" ${quantity<1?'disabled':''}>−</button>
        <label>${escapeHtml(t('cartQuantity'))}<input data-cart-quantity="${escapeHtml(product.id)}" type="number" inputmode="numeric" min="0" max="${escapeHtml(String(stock))}" step="1" value="${escapeHtml(String(quantity))}"></label>
        <button type="button" data-quantity="1" data-product="${escapeHtml(product.id)}" aria-label="${escapeHtml(t('addCarton'))}" ${quantity>=stock?'disabled':''}>+</button>
      </div>`:`<div class="admin-control-quantity"><span class="notice">${escapeHtml(t('noStock'))} · ${quantity} ${escapeHtml(t('carton'))}</span>
        <button type="button" class="secondary" data-quantity="-1" data-product="${escapeHtml(product.id)}" aria-label="${escapeHtml(t('removeCarton'))}">−</button></div>`}
    </article>`;
  }).join('');
  return `<div class="gf-commerce-grid"><section class="admin-control-panel">
    <div class="admin-control-section-heading"><div><h2>${escapeHtml(t('cart'))}</h2><p>${escapeHtml(organization.name)}</p></div>
      <button type="button" class="secondary" data-tab="market">${escapeHtml(t('browseOffers'))}</button></div>
    ${cartPdfActionsMarkup(pdfState,t)}
    ${rows?`<div class="admin-control-cart-items">${rows}</div>`:`<p class="notice">${escapeHtml(t('cartEmpty'))}</p>`}
  </section>${marketOrderSummary(available,selected,language,t,organization)}</div>`;
}

function orderActionButtons(order, role, organizationId, t) {
  if (order.status!=='in_progress') return '';
  const sellerRole={source:'supplier',resale:'importer',distribution:'distributor'}[order.seller_channel];
  if (order.seller_organization_id===organizationId&&sellerRole===role) {
    return `<div class="admin-control-order-actions">
      <button type="button" data-order-action="accept" data-order="${escapeHtml(order.id)}">${escapeHtml(t('accept'))}</button>
      <button type="button" class="secondary" data-order-action="reject" data-order="${escapeHtml(order.id)}">${escapeHtml(t('reject'))}</button></div>`;
  }
  if (order.buyer_organization_id===organizationId&&order.buyer_role===role) {
    return `<button type="button" class="secondary" data-order-action="cancel" data-order="${escapeHtml(order.id)}">${escapeHtml(t('cancel'))}</button>`;
  }
  return '';
}

function ordersPanel(organization, language, t) {
  if (!organization) return `<p class="notice">${escapeHtml(t('noOrganization'))}</p>`;
  if (ordersLoading) return `<p class="notice" role="status">${escapeHtml(t('orders'))}…</p>`;
  if (ordersError) return `<div class="error" role="alert">${escapeHtml(t('ordersUnavailable'))}<button type="button" class="secondary" data-refresh-orders>${escapeHtml(t('refresh'))}</button></div>`;
  const own=orders.filter(order=>order.buyer_organization_id===organization.id||order.seller_organization_id===organization.id);
  if (!own.length) return `<section class="admin-control-panel"><div class="admin-control-section-heading"><h2>${escapeHtml(t('orders'))}</h2><button type="button" class="secondary" data-refresh-orders>${escapeHtml(t('refresh'))}</button></div><p class="notice">${escapeHtml(t('noOrders'))}</p></section>`;
  return `<section class="admin-control-panel"><div class="admin-control-section-heading"><h2>${escapeHtml(t('orders'))}</h2><button type="button" class="secondary" data-refresh-orders>${escapeHtml(t('refresh'))}</button></div>
    <div class="admin-control-orders">${own.map(order=>{
      const items=order.items||[];
      return `<article class="admin-control-order"><header><strong dir="ltr">${escapeHtml(order.reference)}</strong><span>${escapeHtml(t(order.status==='in_progress'?'awaiting':order.status))}</span></header>
        <p>${escapeHtml(t('buyer'))}: ${escapeHtml(order.buyer_company_name)} · ${escapeHtml(t('seller'))}: ${escapeHtml(order.seller_company_name)}</p>
        <ul>${items.map(item=>`<li>${escapeHtml(language==='ar'?item.name_ar:item.name_en)} — ${escapeHtml(String(item.cartons))} ${escapeHtml(t('carton'))} × <bdi dir="ltr">${escapeHtml(formatMoney(item.unit_price,item.currency))}</bdi></li>`).join('')}</ul>
        ${orderActionButtons(order,selectedRole,organization.id,t)}
      </article>`;
    }).join('')}</div></section>`;
}

function renderMarkup(host, options, organizations, pdfState) {
  const language=options.language;
  const t=key=>messages[language][key]||key;
  const dataStatus=options.directoryLoading||!options.directoryLoaded||!options.productsLoaded
    ? 'loading'
    : options.directoryError||options.productsError?'error':'ready';
  const roleOrgs=selectedRole?activeOrganizations(organizations,selectedRole):[];
  const countryScopedRoles=['supplier','importer','distributor'];
  const countryScoped=countryScopedRoles.includes(selectedRole);
  const organizationCountries=[...new Set(roleOrgs.map(org=>org.country_code||'__missing__'))];
  const visibleRoleOrgs=countryScoped
    ? roleOrgs.filter(org=>selectedOrganizationCountry&&
      (org.country_code||'__missing__')===selectedOrganizationCountry)
    : roleOrgs;
  if (!visibleRoleOrgs.some(org=>org.id===selectedOrganizationId)) selectedOrganizationId='';
  const organization=selectedOrganization(organizations);
  const roleLabel=messages[language][selectedRole]||t('selectRole');
  const roleTabs=roles.map((role,index)=>{
    const count=activeOrganizations(organizations,role).length;
    const roleTitle=t(`tab${role[0].toUpperCase()}${role.slice(1)}`);
    return `<button type="button" class="admin-control-role${selectedRole===role?' is-active':''}" data-role="${role}" aria-label="${escapeHtml(`${roleTitle}, ${count} ${t(count===1?'activeOrganization':'activeOrganizations')}`)}" aria-pressed="${selectedRole===role}" ${count&&!operationBusy?'':'disabled'}>
      <span class="admin-control-role__top"><strong>${index+1}. ${escapeHtml(roleTitle)}</strong>
        <b>${count}<small>${escapeHtml(t(count===1?'organizationShort':'organizationsShort'))}</small></b></span>
      <span class="admin-control-role__subtitle">${escapeHtml(t(role))}</span>
    </button>`;
  }).join('');
  const countryMarkup=countryScoped?`<section class="admin-control-origin-picker">
    <h3>${escapeHtml(t('chooseOrganizationCountry'))}</h3>
    <div class="admin-control-origin-grid">${organizationCountries.map(code=>{
      const count=roleOrgs.filter(org=>(org.country_code||'__missing__')===code).length;
      const flag=code==='__missing__'?'🌐':countryFlag(code);
      const name=code==='__missing__'?t('countryMissing'):displayCountry(code,language).slice(flag.length).trim();
      return `<button type="button" class="admin-control-origin-card${selectedOrganizationCountry===code?' is-active':''}" data-organization-country="${escapeHtml(code)}" aria-pressed="${selectedOrganizationCountry===code}" ${operationBusy?'disabled':''}>
        <span class="admin-control-origin-flag" aria-hidden="true">${escapeHtml(flag)}</span><span><strong>${escapeHtml(name)}</strong><small>${count} ${escapeHtml(t(count===1?'activeOrganization':'activeOrganizations'))}</small></span><b>${count}</b>
      </button>`;
    }).join('')}</div>
  </section>`:'';
  const organizationsMarkup=!roleOrgs.length
    ?`<p class="notice">${escapeHtml(t('noOrganization'))}</p>`
    :countryScoped&&!selectedOrganizationCountry?''
    :visibleRoleOrgs.length?visibleRoleOrgs.map(org=>{
    const flag=countryFlag(org.country_code);
    return `<button type="button" class="admin-control-organization${org.id===selectedOrganizationId?' is-active':''}" data-organization="${escapeHtml(org.id)}" aria-pressed="${org.id===selectedOrganizationId}" ${operationBusy?'disabled':''}>
      ${flag?`<span aria-hidden="true">${flag}</span>`:''}<span>${escapeHtml(org.name)}</span></button>`;
  }).join(''):`<p class="notice">${escapeHtml(t('noOrganization'))}</p>`;
  const organizationSelection=`<section class="admin-control-account">
    <div class="admin-control-account__identity">
      <span class="admin-control-eyebrow">${escapeHtml(t('acting'))} · ${escapeHtml(roleLabel)}</span>
      <h2>${escapeHtml(t('selectOrganization'))}</h2><p>${escapeHtml(t('identity'))}</p>
    </div>
    <div class="admin-control-organizations" aria-label="${escapeHtml(t('selectOrganization'))}">
      ${countryMarkup}${countryScoped&&!selectedOrganizationCountry?`<p class="notice">${escapeHtml(t('chooseOrganizationCountry'))}</p>`:''}${organizationsMarkup}
    </div>
  </section>`;
  const notice=statusMessage?`<p role="${statusError?'alert':'status'}" class="${statusError?'error':'notice'}">${escapeHtml(statusMessage)}</p>`:'';
  if(!selectedRole){
    if(options.template)return adminTemplate({
      actorSelection:true,role:'',organization:null,organizations,products:[],available:[],selected:{},
      language,ui:templateUi,identity:options.identity,adminViews:options.adminViews,
      activeAdminView:options.activeAdminView,variant:options.variant,notice,
      status:dataStatus,statusLabel:t(dataStatus==='ready'?'databaseReady':dataStatus==='error'?'databaseUnavailable':'databaseLoading'),
      directoryLoading:options.directoryLoading,directoryError:options.directoryError
    });
    return `<section class="admin-control-shell" lang="${language}" dir="${language==='ar'?'rtl':'ltr'}"><nav class="admin-control-roles" aria-label="${escapeHtml(t('actorWorkspaces'))}">${roleTabs}</nav></section>`;
  }
  if(!organization){
    if(options.template)return adminTemplate({
      role:selectedRole,organization:null,organizations,products:options.products,available:[],selected:{},
      language,ui:templateUi,busy:operationBusy,status:dataStatus,statusLabel:t(dataStatus==='ready'?'databaseReady':dataStatus==='error'?'databaseUnavailable':'databaseLoading'),
      identity:options.identity,adminViews:options.adminViews,activeAdminView:options.activeAdminView,
      variant:options.variant,selectedOrganizationCountry,directoryLoading:options.directoryLoading,
      directoryError:options.directoryError,organizationSelection,notice
    });
    return `<section class="admin-control-shell" lang="${language}" dir="${language==='ar'?'rtl':'ltr'}">
      <nav class="admin-control-roles" aria-label="${escapeHtml(t('actorWorkspaces'))}">${roleTabs}</nav>
      ${organizationSelection}${notice}
    </section>`;
  }
  const tabs=selectedRole==='supplier'?['offers','orders']
    :selectedRole==='importer'?['offers','market','cart','orders']
    :selectedRole==='distributor'?['offers','market','orders']:['market','orders'];
  if (!tabs.includes(activeTab)) activeTab=tabs[0];
  const selectedCart=cart[`${selectedRole}:${selectedOrganizationId}`]||{};
  const cartCount=Object.values(selectedCart).filter(quantity=>Number(quantity)>0).length;
  const dataStatusLabel=t(dataStatus==='ready'?'databaseReady':dataStatus==='error'?'databaseUnavailable':'databaseLoading');
  let content='';
  if (activeTab==='offers') content=offersPanel(options.products,organization,language,t);
  else if (activeTab==='market') content=marketPanel(options.products,organization,language,t,{
    rows:options.supplierOrderMinimums,
    loaded:options.supplierOrderMinimumsLoaded,
    error:options.supplierOrderMinimumsError
  });
  else if (activeTab==='cart'&&selectedRole==='importer') content=importerCartPanel(options.products,organization,language,t,pdfState);
  else content=ordersPanel(organization,language,t);
  if(options.template) {
    return adminTemplate({
    role:selectedRole,organization,organizations,products:channelProducts(options.products,organization),
    available:organization?options.products.filter(p=>p.status==='published'&&p.organization_id!==organization.id&&Array.isArray(p.audience_roles)&&p.audience_roles.includes(selectedRole)):[],
    supplierOrderMinimums:options.supplierOrderMinimums,
    orders,
    tab:activeTab,
    supplierOrderMinimumsLoaded:options.supplierOrderMinimumsLoaded,
    supplierOrderMinimumsError:options.supplierOrderMinimumsError,
    selected:selectedCart,language,ui:templateUi,busy:operationBusy,status:dataStatus,statusLabel:dataStatusLabel,
    legacy:content,identity:options.identity,adminViews:options.adminViews,activeAdminView:options.activeAdminView,
    variant:options.variant,selectedOrganizationCountry,directoryLoading:options.directoryLoading,
    directoryError:options.directoryError,notice
    });
  }
  return `<section class="admin-control-shell" lang="${language}" dir="${language==='ar'?'rtl':'ltr'}">
    <header class="admin-control-overview">
      <div><span class="admin-control-eyebrow">${escapeHtml(t('workspaceEyebrow'))}</span>
        <h2>${escapeHtml(t('workspaceTitle'))}</h2><p>${escapeHtml(t('sub'))}</p></div>
      <div class="admin-control-data-status is-${dataStatus}" data-admin-control-status="${dataStatus}" role="status"><span aria-hidden="true"></span>${escapeHtml(dataStatusLabel)}</div>
    </header>
    <section class="admin-control-bar" aria-label="${escapeHtml(t('actorWorkspaces'))}">
      <div class="admin-control-bar__head">
        <div class="admin-control-bar__identity"><span class="admin-control-bar__dot" aria-hidden="true"></span>
          <div><strong>${escapeHtml(t('title'))}</strong><span>${escapeHtml(t('actorWorkspaces'))}</span></div>
        </div><span class="admin-control-bar__instruction">${escapeHtml(t('selectRole'))}</span>
      </div>
      <div class="gf-governance"><fieldset disabled><label>${language==='ar'?'سعر الصرف USD → KWD':'FX rate USD → KWD'}<input type="number" placeholder="—" disabled></label><label>${language==='ar'?'التخليص / كغ':'Clearance / kg'}<input type="number" placeholder="—" disabled></label></fieldset><div class="gf-cutoff"><strong>${language==='ar'?'إغلاق الطلبات المسبقة':'Distributor Pre-Order Cut-Off'}</strong><span>— : — : —</span><small>${language==='ar'?'لم يحدد موعد إغلاق أو سياسة حد أدنى':'No cut-off or MOQ policy configured'}</small></div></div>
      <nav class="admin-control-roles" aria-label="${escapeHtml(t('actorWorkspaces'))}">${roleTabs}</nav>
    </section>
    <section class="admin-control-account"><div class="admin-control-account__identity">
        <span class="admin-control-eyebrow">${escapeHtml(t('acting'))} · ${escapeHtml(roleLabel)}</span>
        <h2>${escapeHtml(organization?.name||t('selectOrganization'))}</h2>
        <p class="admin-control-account__country">${escapeHtml(organization?.country_code?displayCountry(organization.country_code,language):t('countryMissing'))}</p>
        <p>${escapeHtml(t('identity'))}</p></div>
      <div class="admin-control-organizations" aria-label="${escapeHtml(t('selectOrganization'))}">${organizationsMarkup}</div>
    </section>
    ${organization?`<nav class="admin-control-tabs" aria-label="${escapeHtml(roleLabel)}">${tabs.map(tab=>`<button type="button" data-tab="${tab}" aria-current="${activeTab===tab?'page':'false'}">${escapeHtml(tab==='cart'?`${t(tab)} (${cartCount})`:t(tab))}</button>`).join('')}</nav>`:''}
    ${statusMessage?`<p id="admin-control-notice" class="${statusError?'error':'notice'}" role="${statusError?'alert':'status'}">${escapeHtml(statusMessage)}</p>`:''}
    ${options.directoryLoading?`<p class="notice" role="status">${escapeHtml(t('directoryLoading'))}</p>`:options.directoryError?`<p class="error" role="alert">${escapeHtml(t('directoryError'))}</p>`:''}
    ${!options.productsLoaded?`<p class="notice" role="status">${escapeHtml(t('loading'))}</p>`:options.productsError?`<p class="error" role="alert">${escapeHtml(t('catalogError'))}</p>`:content}
  </section>`;
}

async function loadActorOrders(client, organizationId, role, isCurrent) {
  const key=`${role}:${organizationId}`;
  if(ordersKey===key&&ordersLoaded)return ordersPromise;
  if(ordersKey===key&&ordersLoading&&ordersPromise)return ordersPromise;
  ordersKey=key;
  ordersLoading=true;
  ordersLoaded=false;
  ordersError=false;
  orders=[];
  const requestId=++ordersRequestId;
  ordersPromise=(async()=>{
    try {
      const {data,error}=await client.from('fruidges_orders')
        .select('id,reference,buyer_organization_id,buyer_role,seller_organization_id,seller_channel,buyer_company_name,seller_company_name,status,created_at')
        .or(`buyer_organization_id.eq.${organizationId},seller_organization_id.eq.${organizationId}`)
        .order('created_at',{ascending:false});
      if(requestId!==ordersRequestId||!isCurrent())return;
      if(error||!Array.isArray(data))throw new Error('orders');
      let items=[];
      if(data.length){
        const result=await client.from('fruidges_order_items')
          .select('order_id,sku,name_en,name_ar,cartons,unit_price,currency')
          .in('order_id',data.map(order=>order.id))
          .order('created_at',{ascending:true});
        if(requestId!==ordersRequestId||!isCurrent())return;
        if(result.error||!Array.isArray(result.data))throw new Error('items');
        items=result.data;
      }
      if(requestId===ordersRequestId&&isCurrent()){
        orders=data.map(order=>({...order,items:items.filter(item=>item.order_id===order.id)}));
        ordersLoaded=true;
      }
    } catch {
      if(requestId===ordersRequestId&&isCurrent()){ordersError=true;ordersLoaded=true;}
    } finally {
      if(requestId===ordersRequestId){ordersLoading=false;ordersPromise=null;}
    }
  })();
  return ordersPromise;
}

function productValues(form, organizationId, role, photoPath) {
  const values={
    sku:String(form.get('sku')||'').trim(),
    name_en:String(form.get('name_en')||'').trim(),
    name_ar:String(form.get('name_ar')||'').trim(),
    category_en:String(form.get('category_en')||'').trim()||null,
    category_ar:String(form.get('category_ar')||'').trim()||null,
    origin_country:String(form.get('origin_country')||'').trim().toUpperCase(),
    packaging:String(form.get('packaging')||'').trim(),
    net_weight_kg:String(form.get('net_weight_kg')||''),
    stock_cartons:Number(form.get('stock_cartons')),
    price_per_carton:String(form.get('price_per_carton')||''),
    currency:String(form.get('currency')||''),
    price_term:String(form.get('price_term')||''),
    price_destination:String(form.get('price_destination')||'').trim()||null
  };
  if (photoPath) values.photo_path=photoPath;
  if(!organizationId||!channels[role]||!values.sku||!values.name_en||!values.name_ar||
    !/^[A-Z]{2}$/.test(values.origin_country)||!values.packaging||
    !Number.isFinite(Number(values.net_weight_kg))||Number(values.net_weight_kg)<=0||
    !Number.isSafeInteger(values.stock_cartons)||values.stock_cartons<0||
    !Number.isFinite(Number(values.price_per_carton))||Number(values.price_per_carton)<0||
    !['USD','KWD'].includes(values.currency)||!['CIF','FOB','EXW'].includes(values.price_term)){
    throw new Error('invalid_product');
  }
  return values;
}

async function uploadOptionalImage(client, form, organizationId, role) {
  const file=form.get('image');
  if(!file||(!file.size&&!file.name))return null;
  validateImage(file);
  return uploadImage(client,file,organizationId,role);
}

export function toImportRpcProducts(products) {
  return products.map(product=>({
    sku:product.sku,name_en:product.name_en,name_ar:product.name_ar,
    category_en:product.category_en,origin_country:product.origin_country,
    packaging:product.packaging,net_weight_kg:product.net_weight_kg,
    stock_cartons:product.stock_cartons,price_per_carton:product.price_per_carton,
    currency:product.currency,price_term:product.price_term,
    price_destination:product.price_destination,
    fx_usd:product.fx_usd,fx_kwd:product.fx_kwd,
    fx_date:product.fx_date,fx_source:product.fx_source
  }));
}

export function mountAdminControl(host, options) {
  if(!host||!options||!options.client||!options.isCurrent())return;
  const version=++mountVersion;
  const isAlive=()=>host.isConnected&&version===mountVersion&&options.isCurrent();
  const client=options.client;
  const language=options.language;
  const t=key=>messages[language][key]||key;
  const organizations=options.organizations||[];
  const rolesWithAccounts=roles.filter(role=>activeOrganizations(organizations,role).length);
  if(options.variant==='bis'&&!bisSelectionInitialized){
    selectedRole=rolesWithAccounts.includes('supplier')?'supplier':rolesWithAccounts[0]||'';
    selectedOrganizationId='';
    selectedOrganizationCountry='';
    activeTab='offers';
    bisSelectionInitialized=true;
  }else if(options.variant!=='bis'){
    bisSelectionInitialized=false;
  }
  if(selectedRole&&!rolesWithAccounts.includes(selectedRole))selectedRole='';
  const orgs=activeOrganizations(organizations,selectedRole);
  if(!orgs.some(org=>org.id===selectedOrganizationId))selectedOrganizationId='';
  const q=selector=>host.querySelector(selector);
  const openTemplateModal=html=>{
    const modal=q('[data-template-modal]');
    if(!modal)return;
    q('[data-template-modal-content]').innerHTML=html;
    modal.showModal();
  };
  const mountOfferExcelImport=()=>{
    if(activeTab!=='offers'||!channels[selectedRole])return;
    const excelHost=q('[data-excel-import]');
    const organization=selectedOrganization(organizations);
    if(!excelHost||!organization)return;
    const owner={id:organization.id,name:organization.name,channel:channels[selectedRole]};
    mountExcelImport(excelHost,client,language,[owner],isAlive,options.refreshProducts,[],{
      fixedOwner:true,
      stockAtImport:0,
      saveProducts:async productsToSave=>{
        const rows=toImportRpcProducts(productsToSave);
        const {data,error}=await client.rpc('fruidges_admin_control_import_products',{
          p_role:selectedRole,p_organization:organization.id,p_products:rows
        });
        if(error||!Number.isInteger(data?.inserted)||!Number.isInteger(data?.skipped))throw error||new Error('import');
        setNotice(`${t('importComplete')}${data.inserted}${data.skipped?`${t('importSkipped')}${data.skipped}`:''}`);
        return data;
      }
    });
  };
  const generateCartPdf=(draft,request)=>{
    const generate=options.createBuyerOrderPdf||createBuyerOrderPdf;
    Promise.resolve().then(()=>generate(draft.order)).then(blob=>{
      if(request!==cartPdfRequest||!isAlive()||cartPdfState?.key!==draft.key)return;
      if(typeof Blob==='undefined'||!(blob instanceof Blob)||blob.type!=='application/pdf'||!blob.size)
        throw new Error('PDF generation returned an invalid file.');
      cartPdfState={...cartPdfState,status:'ready',blob,sharing:false};
      updateCartPdfActions(host,cartPdfState,language);
    }).catch(error=>{
      if(request!==cartPdfRequest||!isAlive()||cartPdfState?.key!==draft.key)return;
      cartPdfState={
        ...cartPdfState,status:'error',blob:null,sharing:false,
        errorText:error instanceof Error?error.message.slice(0,160):''
      };
      updateCartPdfActions(host,cartPdfState,language);
    });
  };
  const startCartPdf=draft=>{
    const request=++cartPdfRequest;
    cartPdfState={key:draft.key,order:draft.order,blob:null,status:'preparing',sharing:false,showManual:false};
    render();
    generateCartPdf(draft,request);
  };
  const downloadCartPdf=()=>{
    if(!cartPdfState||cartPdfState.status!=='ready'||!cartPdfState.blob)return false;
    try {
      const filename=`${String(cartPdfState.order.reference||'fruidges-cart').replace(/[^A-Za-z0-9._-]/g,'-')}.pdf`;
      const url=URL.createObjectURL(cartPdfState.blob);
      const link=document.createElement('a');
      link.href=url;
      link.download=filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),1500);
      return true;
    } catch {
      cartPdfState.message=t('cartPdfDownloadError');
      updateCartPdfActions(host,cartPdfState,language);
      return false;
    }
  };
  const shareCartPdf=async()=>{
    const state=cartPdfState;
    if(!state||state.status!=='ready'||!state.blob)return;
    const filename=`${String(state.order.reference||'fruidges-cart').replace(/[^A-Za-z0-9._-]/g,'-')}.pdf`;
    const file=typeof File==='undefined'?null:new File([state.blob],filename,{type:'application/pdf'});
    let canShareFile=false;
    if(file&&typeof navigator!=='undefined'&&typeof navigator.share==='function'&&typeof navigator.canShare==='function'){
      try {canShareFile=navigator.canShare({files:[file]});}
      catch {canShareFile=false;}
    }
    if(!canShareFile){
      const manual=q('[data-cart-pdf-manual]');
      const popup=manual?window.open(manual.href,'_blank'):null;
      if(popup)popup.opener=null;
      state.showManual=true;
      state.message=downloadCartPdf()?t('cartPdfFallback'):`${t('cartPdfShareError')} ${t('cartPdfDownloadError')}`;
      updateCartPdfActions(host,state,language);
      return;
    }
    state.sharing=true;
    state.message=t('cartPdfReady');
    updateCartPdfActions(host,state,language);
    try {
      await navigator.share({files:[file],title:t('cartPdfWhatsApp'),text:buyerWhatsAppText(state.order)});
      if(cartPdfState!==state)return;
      state.sharing=false;
      state.message=t('cartPdfShareComplete');
    } catch(error) {
      if(cartPdfState!==state)return;
      state.sharing=false;
      if(error?.name==='AbortError')state.message=t('cartPdfShareCancelled');
      else {
        state.showManual=true;
        state.message=t('cartPdfShareError');
      }
    }
    updateCartPdfActions(host,state,language);
  };
  const render=()=>{
    let activeDraft=null;
    if(selectedRole==='importer'&&activeTab==='cart'){
      const organization=selectedOrganization(organizations);
      if(organization)activeDraft=importerCartDraft(options.products,organization,language,cart[`importer:${organization.id}`]||{},organizations);
    }
    let nextGeneration=null;
    if(activeDraft&&(!cartPdfState||cartPdfState.key!==activeDraft.key)){
      const request=++cartPdfRequest;
      cartPdfState=activeDraft.error
        ?{key:activeDraft.key,status:'invalid',order:null,blob:null,sharing:false}
        :{key:activeDraft.key,order:activeDraft.order,blob:null,status:'preparing',sharing:false,showManual:false};
      if(!activeDraft.error)nextGeneration={draft:activeDraft,request};
    }
    const visiblePdfState=activeDraft&&cartPdfState?.key===activeDraft.key?cartPdfState:null;
    host.innerHTML=renderMarkup(host,options,organizations,visiblePdfState);
    mountOfferExcelImport();
    if(nextGeneration)generateCartPdf(nextGeneration.draft,nextGeneration.request);
  };
  if(selectedOrganizationId)loadActorOrders(client,selectedOrganizationId,selectedRole,options.isCurrent).then(()=>{
    if(isAlive())render();
  });
  render();
  host.addEventListener('input',event=>{
    if(!isAlive()||!options.template||selectedRole!=='importer'||activeTab!=='market')return;
    const search=event.target.closest('[data-template-importer-search]');
    if(!search)return;
    const cursor=search.selectionStart;
    templateUi.importerSearch=search.value;
    render();
    const next=q('[data-template-importer-search]');
    if(next){
      next.focus?.();
      if(Number.isInteger(cursor))next.setSelectionRange?.(cursor,cursor);
    }
  });
  host.addEventListener('click',async event=>{
    const roleButton=event.target.closest('[data-role]');
    if(!isAlive())return;
    if(options.template){
      const target=event.target;
      const close=target.closest('[data-template-close]');
      if(close){q('[data-template-modal]')?.close();return;}
      const mode=target.closest('[data-template-mode]');
      const origin=target.closest('[data-template-origin]');
      const category=target.closest('[data-template-category]');
      const distributor=target.closest('[data-template-distributor]');
      const importerFilter=target.closest('[data-template-importer-filter]');
      if(mode||origin||category||distributor){
        if(mode)templateUi.mode=mode.dataset.templateMode;
        if(origin)templateUi.origin=origin.dataset.templateOrigin;
        if(category)templateUi.category=category.dataset.templateCategory;
        if(distributor)templateUi.distributor=distributor.dataset.templateDistributor;
        render();return;
      }
      if(importerFilter){
        templateUi.importerFilter=importerFilter.dataset.templateImporterFilter||'all';
        if(templateUi.importerFilter==='all')templateUi.importerSearch='';
        render();return;
      }
      const lang=target.closest('[data-template-language]');
      if(lang){templateUi.display=lang.dataset.templateLanguage;options.setLanguage?.(lang.dataset.templateLanguage==='ar'?'ar':'en');return;}
      if(target.closest('[data-bis-reset]')){
        selectedRole=rolesWithAccounts.includes('supplier')?'supplier':rolesWithAccounts[0]||'';
        selectedOrganizationId='';
        selectedOrganizationCountry='';
        activeTab='offers';
        templateUi={origin:'',category:'',search:'',supplierSearch:'',supplierIndicator:'',supplierStock:'',importerSearch:'',importerFilter:'all',importerSort:'sheet',mode:'compact',distributor:'pricing'};
        statusMessage='';
        mountAdminControl(host,options);
        return;
      }
      if(target.closest('[data-bis-back-organizations]')){
        selectedOrganizationId='';
        render();
        return;
      }
      if(target.closest('[data-bis-back-countries]')){
        selectedOrganizationId='';
        selectedOrganizationCountry='';
        render();
        return;
      }
      if(target.closest('[data-template-menu]')){q('[data-template-drawer]')?.showModal();return;}
      if(target.closest('[data-template-drawer-close]')){q('[data-template-drawer]')?.close();return;}
      if(target.closest('[data-template-admin-menu]')){options.openMenu?.();return;}
      const indicator=target.closest('[data-template-indicator]');
      if(indicator){
        const productId=indicator.dataset.templateProduct;
        const field=indicator.dataset.templateIndicator;
        const product=options.products.find(row=>row.id===productId&&row.organization_id===selectedOrganizationId);
        if(operationBusy||selectedRole!=='supplier'||!product||product.sales_channel!=='source'||
          !productIndicatorFields.includes(field))return;
        if(typeof options.saveProductIndicator!=='function'){
          setNotice(t('indicatorSaveError'),true);render();return;
        }
        operationBusy=true;render();
        try{
          const saved=await options.saveProductIndicator(product.id,field,product[field]!==true);
          if(!isAlive())return;
          if(!saved)throw new Error('product_indicator_update_failed');
          options.products=options.products.map(row=>row.id===saved.id?{...row,...saved}:row);
          setNotice(t('indicatorSaved'));
        }catch{
          if(isAlive())setNotice(t('indicatorSaveError'),true);
        }finally{
          operationBusy=false;
          if(host.isConnected&&options.isCurrent())mountAdminControl(host,options);
        }
        return;
      }
      const dialog=target.closest('[data-template-dialog]');
      if(dialog){
        if(dialog.dataset.templateDialog==='access'){
          q('[data-template-drawer]')?.close();
          const label=(en,ar)=>language==='ar'?ar:en;
          const input=(en,ar,type='text')=>`<label class="field">${label(en,ar)}<input class="input" type="${type}" disabled></label>`;
          openTemplateModal(`<span class="badge badge-mint">B2B Trade Onboarding</span><h2>${label('Request Platform Access','طلب انضمام')}</h2><p>${label('Public applications are not configured. Accounts are managed by the administrator.','طلبات الانضمام غير مهيأة. يدير المسؤول الحسابات.')}</p><fieldset disabled class="form-grid">${input('Company Name','اسم الشركة')}<div class="form-grid cols-2">${input('Contact Name','اسم المسؤول')}${input('Email','البريد الإلكتروني','email')}${input('WhatsApp Number','رقم واتساب')}<label>${label('Role / Portal Type','الدور')}<select class="select">${roles.map(r=>`<option>${escapeHtml(t(r))}</option>`).join('')}</select></label>${input('Country / Kuwait Governorate','البلد / المحافظة')}<label>${label('Est. Weekly Volume','الحجم الأسبوعي المتوقع')}<select class="select"><option>500–1,000 KG</option><option>1,000–3,000 KG</option><option>3,000+ KG</option></select></label></div><button disabled class="btn btn-primary">${label('Submit B2B Application','إرسال طلب الانضمام')}</button></fieldset>`);return;
        }
        if(dialog.dataset.templateDialog==='import'){
          openTemplateModal(`<h2>${language==='ar'?'تحديث أسعار CIF USD بالجملة':'Excel / CSV CIF USD Batch Price Updater'}</h2><p>${language==='ar'?'الأسعار للمورد المحدد فقط. لا تتغير العملة أو الكميات.':'Updates prices for the selected supplier only. Currency and stock remain unchanged.'}</p><form data-template-csv><div class="flex gap-2 mb-3"><button type="button" class="btn btn-mint" disabled>${language==='ar'?'بيانات تجريبية غير متاحة':'Sample data unavailable'}</button><button type="button" class="btn btn-outline" data-template-csv-download>${language==='ar'?'تنزيل نموذج CSV':'Download CSV Template'}</button><label class="btn btn-outline">${language==='ar'?'تحميل CSV':'Upload .CSV File'}<input type="file" accept=".csv,text/csv" data-template-csv-file></label></div><textarea class="textarea" name="csv" rows="6" required placeholder="SKU,CIF_USD" aria-label="CSV"></textarea><p data-template-csv-status role="status"></p><div class="flex justify-between"><button type="button" class="btn btn-outline" data-template-close>${language==='ar'?'إلغاء':'Cancel'}</button><button type="submit" class="btn btn-primary">${language==='ar'?'تطبيق تحديث الأسعار':'Apply Batch Price Update'}</button></div></form><h3 class="mt-3">${language==='ar'?'سجل تحديث الأسعار':'Batch Update Audit Log'}</h3><p>${language==='ar'?'العمليات المسجلة محفوظة على الخادم.':'Completed operations are audited on the server.'}</p>`);return;
        }
        openTemplateModal(`<h2>${language==='ar'?'جدولة طلب':'Schedule PO'}</h2><p>${language==='ar'?'جدولة الشحنات غير مهيأة.':'Shipment scheduling is not configured.'}</p><fieldset disabled><label>PO<input class="input"></label><label>ETA<input type="date" class="input"></label><label>${language==='ar'?'مرجع الرحلة':'Flight reference'}<input class="input"></label><button disabled>${language==='ar'?'حفظ':'Save'}</button></fieldset>`);return;
      }
      if(target.closest('[data-template-csv-download]')){
        const url=URL.createObjectURL(new Blob(['SKU,CIF_USD\r\n'],{type:'text/csv'}));const a=document.createElement('a');a.href=url;a.download='price-template.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return;
      }
      const sampleCsvButton=target.closest('[data-template-csv-sample]');
      if(sampleCsvButton){
        const rows=channelProducts(options.products,selectedOrganization(organizations))
          .filter(product=>product.sku&&/^[^",]+$/.test(String(product.sku))&&product.currency==='USD'&&product.price_term==='CIF')
          .slice(0,500)
          .map(product=>`${product.sku},${product.price_per_carton}`);
        if(!rows.length)return;
        const importButton=q('[data-template-dialog="import"]');
        if(!importButton){setNotice(language==='ar'?'تعذر فتح مستورد CSV.':'Could not open the CSV importer.',true);return;}
        importButton.click();
        const textarea=q('[name="csv"]');
        if(!textarea){setNotice(language==='ar'?'تعذر تحميل بيانات العينة.':'Could not load the sample data.',true);return;}
        textarea.value=['SKU,CIF_USD',...rows].join('\r\n');
        return;
      }
      if(target.closest('[data-template-restore-previous]')){
        const key=`importer:${selectedOrganizationId}`;
        const priorOrders=orders.filter(order=>order.buyer_organization_id===selectedOrganizationId&&order.seller_channel==='source')
          .slice().sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||'')));
        const priorByProduct=new Map();
        for(const order of priorOrders){
          for(const item of order.items||[]){
            const productKey=`${order.seller_organization_id}:${item.sku}`;
            if(!priorByProduct.has(productKey))priorByProduct.set(productKey,item);
          }
        }
        const restored={};
        for(const product of options.products.filter(item=>item.status==='published'&&item.organization_id!==selectedOrganizationId&&
          Array.isArray(item.audience_roles)&&item.audience_roles.includes('importer'))){
          const previous=priorByProduct.get(`${product.organization_id}:${product.sku}`);
          if(previous)restored[product.id]=Math.min(Number(product.stock_cartons)||0,Number(previous.cartons)||0);
        }
        if(!Object.values(restored).some(quantity=>quantity>0)){
          setNotice(language==='ar'?'لا توجد كميات سابقة متاحة للاستعادة.':'No previous order quantities are available to restore.',true);
        }else{
          cart[key]=restored;
          checkoutKeys[key]=crypto.randomUUID();
          setNotice(language==='ar'?'تمت استعادة كميات الطلب السابق.':'Previous order quantities restored.');
        }
        render();return;
      }
      const edit=target.closest('[data-template-edit]');
      if(edit){
        const product=options.products.find(p=>p.id===edit.dataset.templateEdit&&p.organization_id===selectedOrganizationId);
        if(product){openTemplateModal(renderProduct(product,language,t));const form=q('[data-template-modal-content] [data-edit-form]');if(form)form.hidden=false;}
        return;
      }
      const detail=target.closest('[data-template-detail]');
      if(detail){
        const p=options.products.find(p=>p.id===detail.dataset.templateDetail);if(!p)return;
        const selected=cart[`${selectedRole}:${selectedOrganizationId}`]||{};
        openTemplateModal(`<h2>${escapeHtml(p.name_en)}</h2><p lang="ar">${escapeHtml(p.name_ar)}</p><p>${escapeHtml(p.sku)} · ${escapeHtml(p.packaging)} · ${escapeHtml(p.net_weight_kg)} kg</p>${p.imageUrl?`<img class="ac-detail-photo" src="${escapeHtml(p.imageUrl)}" alt="${escapeHtml(p.name_en)}">`:''}<div class="ac-prices"><div>${escapeHtml(formatMoney(p.price_per_carton,p.currency))}</div><div>${escapeHtml(formatPricePerKg(p.price_per_carton,p.net_weight_kg,p.currency))}</div><div>${escapeHtml(p.price_term)}</div></div><p>${language==='ar'?'المخزون':'Available stock'}: ${escapeHtml(p.stock_cartons)}</p><div class="ac-formula">${language==='ar'?'السعر السابق والتكلفة النهائية: غير متاحين':'Old Price vs New Price · Landed cost: unavailable'}</div><label>${escapeHtml(t('cartQuantity'))}<input class="input" type="number" min="0" max="${escapeHtml(p.stock_cartons)}" step="1" data-cart-quantity="${escapeHtml(p.id)}" value="${Number(selected[p.id]||0)}"></label><label>${language==='ar'?'ملاحظة المشتري':'Buyer Note for PO'}<input class="input" disabled placeholder="${language==='ar'?'غير مهيأ':'Not configured'}"></label><button type="button" class="btn btn-primary mt-3" data-template-close>${language==='ar'?'تم':'Done'}</button>`);return;
      }
      if(target.closest('[data-template-clear]')){cart[`${selectedRole}:${selectedOrganizationId}`]={};checkoutKeys[`${selectedRole}:${selectedOrganizationId}`]=crypto.randomUUID();render();return;}
      const selected=cart[`${selectedRole}:${selectedOrganizationId}`]||{};
      const lines=options.products.filter(p=>Number(selected[p.id]||0)>0);
      const plain=lines.map(p=>`${p.sku} · ${p.name_en} / ${p.name_ar} · ${selected[p.id]} × ${formatMoney(p.price_per_carton,p.currency)}`).join('\n');
      if(target.closest('[data-template-copy]')){try{await navigator.clipboard.writeText(plain);setNotice(language==='ar'?'تم نسخ المسودة.':'Draft copied.');}catch{setNotice(language==='ar'?'تعذر النسخ.':'Could not copy.',true);}render();return;}
      if(target.closest('[data-template-email]')){window.location.href=`mailto:?subject=${encodeURIComponent('Fruidges · PO draft')}&body=${encodeURIComponent(plain)}`;return;}
      if(target.closest('[data-template-wa]')){window.open(`https://wa.me/?text=${encodeURIComponent(plain)}`,'_blank','noopener');return;}
      if(target.closest('[data-template-print]')){
        const area=q('#print-area');if(area)area.innerHTML=`<h1>Fruidges — ${escapeHtml(t('cart'))}</h1><p>${escapeHtml(selectedOrganization(organizations)?.name||'')}</p><table class="print-table"><thead><tr><th>SKU</th><th>${escapeHtml(t('name'))}</th><th>${escapeHtml(t('cartQuantity'))}</th><th>${escapeHtml(t('price'))}</th></tr></thead><tbody>${lines.map(p=>`<tr><td>${escapeHtml(p.sku)}</td><td>${escapeHtml(p.name_en)} / ${escapeHtml(p.name_ar)}</td><td>${selected[p.id]}</td><td>${escapeHtml(formatMoney(p.price_per_carton,p.currency))}</td></tr>`).join('')}</tbody></table>`;
        window.print();return;
      }
      if(target.closest('[data-template-export]')){
        const rows=channelProducts(options.products,selectedOrganization(organizations));
        const csvCell=value=>'"'+String(value??'').replace(/^[=+@-]/,"'$&").replace(/"/g,'""')+'"';
        const text=[['SKU','Name EN','Name AR','Price','Currency','Net KG','Stock'],...rows.map(p=>[p.sku,p.name_en,p.name_ar,p.price_per_carton,p.currency,p.net_weight_kg,p.stock_cartons])].map(r=>r.map(csvCell).join(',')).join('\r\n');
        const url=URL.createObjectURL(new Blob(['\uFEFF'+text],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='fruidges-price-list.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return;
      }
    }
    if(operationBusy&&(roleButton||event.target.closest('[data-organization]')))return;
    if(roleButton){
      selectedRole=roleButton.dataset.role;
      selectedOrganizationId='';
      selectedOrganizationCountry='';
      activeTab='offers';
      templateUi={origin:'',category:'',search:'',supplierSearch:'',supplierIndicator:'',supplierStock:'',importerSearch:'',importerFilter:'all',importerSort:'sheet',mode:'compact',distributor:'pricing'};
      statusMessage='';
      mountAdminControl(host,options);
      return;
    }
    const organizationCountryButton=event.target.closest('[data-organization-country]');
    if(organizationCountryButton){
      selectedOrganizationCountry=organizationCountryButton.dataset.organizationCountry;
      selectedOrganizationId='';
      render();
      return;
    }
    const organizationButton=event.target.closest('[data-organization]');
    if(organizationButton){
      selectedOrganizationId=organizationButton.dataset.organization;
      ordersKey='';
      ordersLoaded=false;
      statusMessage='';
      mountAdminControl(host,options);
      return;
    }
    const tab=event.target.closest('[data-tab]');
    if(tab){activeTab=tab.dataset.tab;render();return;}
    const origin=event.target.closest('[data-origin-filter]');
    if(origin&&selectedRole==='importer'){
      originFilters[originFilterKey()]=origin.dataset.originFilter;
      render();
      return;
    }
    const edit=event.target.closest('[data-edit]');
    if(edit){const form=q(`[data-edit-form="${CSS.escape(edit.dataset.edit)}"]`);if(form)form.hidden=!form.hidden;return;}
    const publish=event.target.closest('[data-publish]');
    if(publish){
      if(operationBusy)return;
      operationBusy=true;render();
      try{
        const {error}=await client.rpc('fruidges_admin_control_product_action',{
          p_action:'publish',p_role:selectedRole,p_organization:selectedOrganizationId,
          p_product:publish.dataset.publish,p_values:{}
        });
        if(!isAlive())return;
        if(error)throw error;
        setNotice(t('published'));
        await options.refreshProducts();
      }catch{if(isAlive())setNotice(t('publishError'),true);}
      finally{operationBusy=false;if(host.isConnected&&options.isCurrent())mountAdminControl(host,options);}
      return;
    }
    const quantity=event.target.closest('[data-quantity]');
    if(quantity){
      const key=`${selectedRole}:${selectedOrganizationId}`;
      const selected=cart[key]||{};
      const product=options.products.find(row=>row.id===quantity.dataset.product);
      if(!product)return;
      const next=Math.max(0,Math.min(Number(product.stock_cartons),Number(selected[product.id]||0)+Number(quantity.dataset.quantity)));
      selected[product.id]=next;cart[key]=selected;checkoutKeys[key]=crypto.randomUUID();
      render();return;
    }
    const checkout=event.target.closest('[data-checkout]');
    if(checkout){
      const key=`${selectedRole}:${selectedOrganizationId}`;
      const selected=cart[key]||{};
      const items=Object.entries(selected).filter(([,quantity])=>Number(quantity)>0)
        .map(([product_id,cartons])=>({product_id,cartons:Number(cartons)}));
      if(!items.length||operationBusy)return;
      checkoutKeys[key]||=crypto.randomUUID();
      operationBusy=true;checkout.disabled=true;
      const status=q('[data-checkout-status]');
      if(status)status.textContent=t('placing');
      try{
        const {data,error}=await client.rpc('fruidges_admin_control_create_orders',{
          p_buyer_organization:selectedOrganizationId,p_buyer_role:selectedRole,p_items:items,
          p_idempotency_key:checkoutKeys[key]
        });
        if(!isAlive())return;
        if(error||!Array.isArray(data)||!data.length)throw error||new Error('order');
        delete cart[key];
        delete checkoutKeys[key];
        ordersKey='';
        ordersLoaded=false;
        setNotice(t('orderCreated'));
        await options.refreshProducts();
        await loadActorOrders(client,selectedOrganizationId,selectedRole,options.isCurrent);
        activeTab='orders';
        render();
      }catch{if(isAlive())setNotice(t('orderError'),true);}
      finally{operationBusy=false;if(host.isConnected&&options.isCurrent())mountAdminControl(host,options);}
      return;
    }
    const refresh=event.target.closest('[data-refresh-products]');
    if(refresh){
      await options.refreshDirectory?.();
      await options.refreshProducts();
      return;
    }
    if(event.target.closest('[data-cart-pdf-download]')){
      downloadCartPdf();
      return;
    }
    if(event.target.closest('[data-cart-pdf-share]')){
      await shareCartPdf();
      return;
    }
    if(event.target.closest('[data-cart-pdf-retry]')){
      const organization=selectedOrganization(organizations);
      if(!organization)return;
      const draft=importerCartDraft(options.products,organization,language,cart[`importer:${organization.id}`]||{},organizations);
      if(draft&&!draft.error)startCartPdf(draft);
      else if(draft){
        cartPdfState={key:draft.key,status:'invalid',order:null,blob:null,sharing:false};
        updateCartPdfActions(host,cartPdfState,language);
      }
      return;
    }
    const refreshOrders=event.target.closest('[data-refresh-orders]');
    if(refreshOrders){ordersKey='';ordersLoaded=false;await loadActorOrders(client,selectedOrganizationId,selectedRole,options.isCurrent);if(isAlive())mountAdminControl(host,options);return;}
    const orderAction=event.target.closest('[data-order-action]');
    if(orderAction){
      const action=orderAction.dataset.orderAction;
      if(action==='cancel'&&!window.confirm(t('confirmCancel')))return;
      if(action==='reject'&&!window.confirm(t('confirmReject')))return;
      if(operationBusy)return;
      operationBusy=true;orderAction.disabled=true;
      try{
        const {error}=await client.rpc('fruidges_admin_control_respond_to_order',{
          p_role:selectedRole,p_organization:selectedOrganizationId,
          p_order:orderAction.dataset.order,p_action:action
        });
        if(!isAlive())return;
        if(error)throw error;
        ordersKey='';
        ordersLoaded=false;
        setNotice(t('orderUpdated'));
        await loadActorOrders(client,selectedOrganizationId,selectedRole,options.isCurrent);
        mountAdminControl(host,options);
      }catch{if(isAlive())setNotice(t('orderActionError'),true);}
      finally{operationBusy=false;if(host.isConnected&&options.isCurrent())mountAdminControl(host,options);}
    }
  });
  host.addEventListener('change',async event=>{
    if(!isAlive())return;
    if(options.template){
      const csvFile=event.target.closest('[data-template-csv-file]');
      if(csvFile){const file=csvFile.files?.[0];if(file&&file.size<=1000000){const text=await file.text();if(isAlive()&&q('[name="csv"]'))q('[name="csv"]').value=text;}return;}
      const country=event.target.closest('[data-organization-country]');
      if(country&&!operationBusy){selectedOrganizationCountry=country.value;selectedOrganizationId='';render();return;}
      const org=event.target.closest('[data-template-organization]');
      if(org&&!operationBusy){selectedOrganizationId=org.value;ordersKey='';ordersLoaded=false;mountAdminControl(host,options);return;}
      const supplierSearch=event.target.closest('[data-template-supplier-search]');
      const supplierIndicator=event.target.closest('[data-template-supplier-indicator]');
      const supplierStock=event.target.closest('[data-template-supplier-stock]');
      if(supplierSearch||supplierIndicator||supplierStock){
        if(supplierSearch)templateUi.supplierSearch=supplierSearch.value;
        if(supplierIndicator)templateUi.supplierIndicator=supplierIndicator.value;
        if(supplierStock)templateUi.supplierStock=supplierStock.value;
        render();return;
      }
      const importerSort=event.target.closest('[data-template-importer-sort]');
      if(importerSort&&selectedRole==='importer'&&activeTab==='market'){
        templateUi.importerSort=importerSort.value;
        render();return;
      }
      const search=event.target.closest('[data-template-search]');
      if(search){templateUi.search=search.value;render();return;}
      const priceInput=event.target.closest('[data-template-price]');
      if(priceInput){
        const product=options.products.find(row=>row.id===priceInput.dataset.templatePrice&&row.organization_id===selectedOrganizationId);
        const value=priceInput.value.trim();
        if(operationBusy)return;
        if(selectedRole!=='supplier'||!product||product.sales_channel!=='source'||product.currency!=='USD'||
          product.price_term!=='CIF'||!/^\d+(?:\.\d{1,3})?$/.test(value)){
          priceInput.value=String(product?.price_per_carton??'');
          setNotice(language==='ar'?'أدخل سعر CIF بالدولار صالحاً.':'Enter a valid CIF USD price.',true);
          return;
        }
        operationBusy=true;
        priceInput.disabled=true;
        try{
          const {error}=await client.rpc('fruidges_admin_control_product_action',{
            p_action:'update',p_role:selectedRole,p_organization:selectedOrganizationId,
            p_product:product.id,p_values:{price_per_carton:value}
          });
          if(error)throw new Error('The server could not update this price.');
          options.products=options.products.map(row=>row.id===product.id?{...row,price_per_carton:value}:row);
          if(typeof options.refreshProducts==='function')await options.refreshProducts();
          setNotice(language==='ar'?'تم تحديث السعر.':'Price updated.');
        }catch(error){
          if(isAlive())setNotice(language==='ar'?`تعذر تحديث السعر. ${error.message}`:`Could not update price. ${error.message}`,true);
        }finally{
          operationBusy=false;
          if(host.isConnected&&options.isCurrent())mountAdminControl(host,options);
        }
        return;
      }
    }
    const quantity=event.target.closest('[data-cart-quantity]');
    if(!quantity)return;
    const value=quantity.value.trim();
    const product=options.products.find(row=>row.id===quantity.dataset.cartQuantity);
    if(!product)return;
    const parsed=/^\d+$/.test(value)?Number(value):-1;
    if(!Number.isSafeInteger(parsed)||parsed<0||parsed>Number(product.stock_cartons)){
      quantity.value=String(cart[`${selectedRole}:${selectedOrganizationId}`]?.[product.id]||0);
      quantity.setAttribute('aria-invalid','true');
      return;
    }
    const key=`${selectedRole}:${selectedOrganizationId}`;
    const previous=Number(cart[key]?.[product.id]||0);
    cart[key]=cart[key]||{};
    cart[key][product.id]=parsed;
    if(parsed!==previous)checkoutKeys[key]=crypto.randomUUID();
    render();
  });
  host.addEventListener('submit',async event=>{
    if(!isAlive())return;
    const settingsForm=event.target.closest('[data-supplier-order-settings]');
    if(settingsForm){
      event.preventDefault();
      event.stopPropagation();
      if(operationBusy)return;
      const organizationId=settingsForm.dataset.organizationId;
      const status=settingsForm.querySelector('[data-supplier-order-settings-status]');
      const submit=settingsForm.querySelector('button[type="submit"]');
      const values=parseSupplierOrderSettings(new FormData(settingsForm));
      if(selectedRole!=='supplier'||organizationId!==selectedOrganizationId||!values){
        setNotice(selectedRole!=='supplier'||organizationId!==selectedOrganizationId
          ?t('minimumSaveError'):t('minimumInvalid'),true);
        return;
      }
      operationBusy=true;
      if(submit){submit.disabled=true;submit.textContent=t('minimumSaving');}
      if(status)status.textContent=t('minimumSaving');
      try{
        if(typeof options.saveSupplierOrderSettings!=='function')throw new Error('supplier_settings_save_unavailable');
        const saved=await options.saveSupplierOrderSettings(organizationId,values);
        if(!isAlive())return;
        options.supplierOrderMinimums=[
          ...(Array.isArray(options.supplierOrderMinimums)?options.supplierOrderMinimums:[]).filter(row=>row.organization_id!==organizationId),
          saved
        ];
        setNotice(t('minimumSaved'));
      }catch{
        if(isAlive())setNotice(t('minimumSaveError'),true);
      }finally{
        operationBusy=false;
        if(host.isConnected&&options.isCurrent())mountAdminControl(host,options);
      }
      return;
    }
    if(options.template&&event.target.closest('[data-template-csv]')){
      event.preventDefault();if(operationBusy)return;
      const form=event.target,notice=form.querySelector('[data-template-csv-status]'),submit=form.querySelector('[type="submit"]');
      let count=0;
      try{
        const rows=parsePriceCsv(new FormData(form).get('csv'),channelProducts(options.products,selectedOrganization(organizations)));
        operationBusy=true;submit.disabled=true;
        for(const row of rows){
          if(!isAlive())break;
          const {error}=await client.rpc('fruidges_admin_control_product_action',{p_action:'update',p_role:selectedRole,p_organization:selectedOrganizationId,p_product:row.product.id,p_values:{price_per_carton:row.price}});
          if(error)throw new Error('The server could not update this price.');count++;
        }
        setNotice(language==='ar'?`تم تحديث ${count} سعر.`:`Updated ${count} prices.`);
        await options.refreshProducts();
      }catch(error){if(notice)notice.textContent=language==='ar'?`تم تحديث ${count} صف. تحقق من الملف والصلاحيات قبل إعادة المحاولة.`:`${count} rows updated. ${error.message} Check the file before retrying.`;}
      finally{operationBusy=false;if(submit)submit.disabled=false;}
      return;
    }
    const create=event.target.closest('[data-create-product]');
    const edit=event.target.closest('[data-edit-form]');
    if(!create&&!edit)return;
    event.preventDefault();
    if(operationBusy)return;
    const form=new FormData(event.target);
    const organizationId=selectedOrganizationId;
    const role=selectedRole;
    const status=event.target.querySelector('[data-create-status],[data-product-status]');
    operationBusy=true;
    const submit=event.target.querySelector('button[type="submit"]');
    if(submit){submit.disabled=true;submit.textContent=t('saving');}
    if(status)status.textContent='';
    try{
      let photoPath=null;
      try{photoPath=await uploadOptionalImage(client,form,organizationId,role);}
      catch(error){throw new Error(error.message==='imageUploadError'?'image':'image');}
      if(!isAlive())return;
      if(create){
        const values=productValues(form,organizationId,role,photoPath);
        const {error}=await client.rpc('fruidges_admin_control_product_action',{
          p_action:'create',p_role:role,p_organization:organizationId,p_product:null,p_values:values
        });
        if(!isAlive())return;
        if(error)throw error;
        setNotice(t('saved'));
        await options.refreshProducts();
      }else{
        const price=String(form.get('price_per_carton')||'');
        const stock=String(form.get('stock_cartons')||'');
        const currency=String(form.get('currency')||'');
        const term=String(form.get('price_term')||'');
        const destination=String(form.get('price_destination')||'').trim();
        if(!/^\d+(\.\d{1,3})?$/.test(price)||!Number.isSafeInteger(Number(stock))||Number(stock)<0||
          !['USD','KWD'].includes(currency)||!['CIF','FOB','EXW'].includes(term))throw new Error('invalid_product');
        const values={price_per_carton:price,stock_cartons:Number(stock),currency,price_term:term,price_destination:destination||null};
        if(photoPath)values.photo_path=photoPath;
        const {error}=await client.rpc('fruidges_admin_control_product_action',{
          p_action:'update',p_role:role,p_organization:organizationId,
          p_product:event.target.dataset.editForm,p_values:values
        });
        if(!isAlive())return;
        if(error)throw error;
        setNotice(t('updated'));
        await options.refreshProducts();
      }
    }catch(error){
      if(isAlive()){
        const message=error.message==='image'?t('imageError'):create?t('createError'):t('updateError');
        if(status)status.textContent=message;
        setNotice(message,true);
      }
    }finally{
      operationBusy=false;
      if(host.isConnected&&options.isCurrent())mountAdminControl(host,options);
    }
  });
  function setNotice(message,isError=false) {
    statusMessage=message;
    statusError=isError;
    if(!isAlive())return;
    const status=host.querySelector('#admin-control-notice');
    if(status){status.textContent=message;status.className=isError?'error':'notice';}
  }
}
