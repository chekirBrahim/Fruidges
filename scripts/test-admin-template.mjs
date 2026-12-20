import assert from 'node:assert/strict';
import {adminTemplate,parsePriceCsv} from '../src/admin-template.js';
import {mountAdminControl,resetAdminControl} from '../src/admin-control.js';
const roles=['supplier','importer','distributor','horeca'];
const organizations=roles.map(role=>({id:role,name:`Test ${role}`,country_code:'KW',membership_counts:{[role]:{active:1}}}));
const product={id:'p1',organization_id:'supplier',sku:'SKU-1',name_en:'<script>unsafe</script>',name_ar:'تفاح',origin_country:'TN',packaging:'box',net_weight_kg:'1.125',price_per_carton:'0.105',currency:'KWD',price_term:'CIF',stock_cartons:20,sales_channel:'source',status:'published',audience_roles:['importer','horeca'],is_best_price:true,is_new_item:false,is_price_down:true};
const usd={...product,id:'p2',sku:'SKU-2',currency:'USD',price_per_carton:'4.50'};
const outOfStock={...usd,id:'p3',sku:'SKU-3',name_en:'Zucchini',name_ar:'كوسة',stock_cartons:0,is_best_price:false,is_new_item:true,is_price_down:false};
const unknownStock={...usd,id:'p4',sku:'SKU-4',name_en:'Pears',name_ar:'كمثرى',stock_cartons:null,is_best_price:false,is_new_item:false,is_price_down:false};
const supplierOrderMinimums=[{
  organization_id:'supplier',minimum_order_quantity_cartons:24,minimum_order_pallets:2,
  pre_order_cutoff_at:'2026-12-10T07:30:00Z',kuwait_arrival_eta:'2026-12-11T09:00:00Z',
  cold_chain_flight_uld_reference:'QR-ULD-42'
}];
const base={organization:organizations[1],organizations,products:[product,usd],available:[product,usd],selected:{p1:3,p2:2},language:'en',ui:{origin:'',category:'',search:'',mode:'compact',distributor:'pricing'},busy:false,status:'ready',statusLabel:'Database data loaded',tab:'offers',identity:'Test Administrator',supplierOrderMinimums,supplierOrderMinimumsLoaded:true,supplierOrderMinimumsError:false};
for(const role of roles){
  const html=adminTemplate({...base,role});
  assert.match(html,/portal-switcher/);
  assert.doesNotMatch(html,/<script>|0\.308|SQ-456|PO-26-AU|Four Seasons|gulf-hero|Partner Onboarding/);
  assert.match(html,/Not configured/);
  assert.match(adminTemplate({...base,role,language:'ar'}),/dir="rtl"/);
}
const importer=adminTemplate({...base,role:'importer'});
const supplier=adminTemplate({...base,role:'supplier',organization:organizations[0]});
assert.match(importer,/compact-product-title-en/,'the compact importer list shows the English product name');
assert.match(importer,/compact-product-title-ar[^>]*lang="ar"[^>]*dir="rtl"/,'the compact importer list preserves Arabic direction');
assert.match(importer,/&lt;script&gt;unsafe&lt;\/script&gt;/,'the compact importer list escapes product names');
assert.match(importer,/Test supplier/,'the compact importer list identifies the supplying organization');
assert.match(importer,/Tunisia/,'the compact importer list shows the named country of origin');
assert.match(importer,/Price \/ carton/,'the compact importer list labels carton prices');
assert.match(importer,/Price \/ kg/,'the compact importer list shows calculated per-kilogram prices');
assert.match(importer,/KWD 0\.105/,'the compact importer list retains the original carton currency and price');
assert.match(importer,/CIF destination: Not specified/,'the compact importer list does not invent a CIF destination');
assert.match(importer,/20 cartons available/,'the compact importer list expresses stock in cartons');
assert.match(importer,/No photo/,'the compact importer list explicitly marks products without a photo');
const importerArabic=adminTemplate({...base,role:'importer',language:'ar'});
assert.match(importerArabic,/السعر \/ كرتون/,'catalogue prices are localized in Arabic');
assert.match(importerArabic,/المخزون غير محدد|كراتين متوفرة/,'catalogue stock labels are localized in Arabic');
const importerCards=adminTemplate({...base,role:'importer',available:[product,outOfStock,unknownStock],
  ui:{...base.ui,mode:'cards'}});
assert.match(importerCards,/ac-product-meta/,'the alternate importer cards expose product metadata');
assert.match(importerCards,/Distributor|Supplier/,'the alternate importer cards identify the seller');
assert.match(importerCards,/Out of stock/,'the alternate importer cards distinguish zero stock');
assert.match(importerCards,/Stock not specified/,'the alternate importer cards preserve unknown stock');
assert.match(importerCards,/data-quantity="10" data-product="p3" disabled/,
  'an out-of-stock product cannot be added from the alternate importer cards');
assert.match(supplier,/data-template-origin="TN"/,'supplier catalog keeps product-origin filters');
assert.match(supplier,/data-template-supplier-search/,'supplier catalog exposes a product-name and SKU search');
assert.match(supplier,/data-template-supplier-indicator/,'supplier catalog exposes an indicator filter');
assert.match(supplier,/data-template-supplier-stock/,'supplier catalog exposes a stock filter');
assert.match(supplier,/data-create-product/,'Admin Control can add a product while representing a supplier');
assert.doesNotMatch(supplier,/data-publish=/,'published supplier products do not show a publish action');
assert.doesNotMatch(supplier,/data-template-organization/,'supplier selection is not duplicated inside the supplier catalog');
assert.match(supplier,/data-template-dialog="import"/,'removing the duplicate supplier selector preserves CSV import');
assert.match(supplier,/data-template-export/,'removing the duplicate supplier selector preserves CSV export');
assert.match(supplier,/name="minimum_order_quantity_cartons"[^>]*value="24"/,'supplier settings load the saved carton minimum');
assert.match(supplier,/name="minimum_order_pallets"[^>]*value="2"/,'supplier settings load the saved pallet minimum');
assert.match(supplier,/name="pre_order_cutoff_at"[^>]*value="2026-12-10T10:30"/,'supplier settings load the saved Kuwait-local cut-off');
assert.match(supplier,/name="kuwait_arrival_eta"[^>]*value="2026-12-11T12:00"/,'supplier settings load the saved Kuwait-local ETA');
assert.match(supplier,/name="cold_chain_flight_uld_reference"[^>]*value="QR-ULD-42"/,'supplier settings load the saved flight reference');
const supplierFilterView={...base,role:'supplier',organization:organizations[0],
  products:[product,outOfStock,unknownStock],ui:{...base.ui,search:'',supplierSearch:'SKU-3'}};
let filteredSupplier=adminTemplate(supplierFilterView);
assert.match(filteredSupplier,/data-template-product="p3"/,'supplier search matches product SKU');
assert.doesNotMatch(filteredSupplier,/data-template-product="p1"/,'supplier search excludes non-matching rows');
filteredSupplier=adminTemplate({...supplierFilterView,ui:{...supplierFilterView.ui,supplierSearch:'كمثرى'}});
assert.match(filteredSupplier,/data-template-product="p4"/,'supplier search matches Arabic product names');
filteredSupplier=adminTemplate({...supplierFilterView,ui:{...supplierFilterView.ui,supplierSearch:'',supplierIndicator:'is_best_price'}});
assert.match(filteredSupplier,/data-template-product="p1"/,'indicator filter keeps products with that active highlight');
assert.doesNotMatch(filteredSupplier,/data-template-product="p3"/,'indicator filter excludes products without that highlight');
filteredSupplier=adminTemplate({...supplierFilterView,ui:{...supplierFilterView.ui,supplierSearch:'',supplierIndicator:'',supplierStock:'in_stock'}});
assert.match(filteredSupplier,/data-template-product="p1"/,'in-stock filter keeps products with available cartons');
assert.doesNotMatch(filteredSupplier,/data-template-product="p3"/,'in-stock filter excludes zero-stock products');
filteredSupplier=adminTemplate({...supplierFilterView,ui:{...supplierFilterView.ui,supplierSearch:'',supplierIndicator:'',supplierStock:'out_of_stock'}});
assert.match(filteredSupplier,/data-template-product="p3"/,'out-of-stock filter matches zero cartons');
assert.doesNotMatch(filteredSupplier,/data-template-product="p4"/,'missing stock is not misclassified as zero stock');
filteredSupplier=adminTemplate({...supplierFilterView,ui:{...supplierFilterView.ui,supplierSearch:'',supplierIndicator:'',supplierStock:'unknown'}});
assert.match(filteredSupplier,/data-template-product="p4"/,'unknown-stock filter finds products without a stock value');
filteredSupplier=adminTemplate({...supplierFilterView,ui:{...supplierFilterView.ui,supplierSearch:'',supplierStock:'',origin:'FR'}});
assert.doesNotMatch(filteredSupplier,/data-template-product="p1"/,'supplier origin filtering remains active alongside the new filters');
const supplierArabic=adminTemplate({...supplierFilterView,language:'ar',ui:{...supplierFilterView.ui,supplierSearch:'',supplierStock:''}});
assert.match(supplierArabic,/dir="rtl"/,'supplier product filters follow Arabic right-to-left layout');
assert.match(supplierArabic,/ابحث باسم المنتج أو الرمز/,'supplier product filters are translated into Arabic');
assert.match(importer,/Supplier order minimums/,'the importer sees supplier order minimums');
assert.match(importer,/24 cartons/);
assert.match(importer,/2 pallets/);
assert.match(importer,/10 Dec 2026/,'the importer sees the supplier cut-off date');
assert.match(importer,/11 Dec 2026/,'the importer sees the Kuwait arrival ETA');
assert.match(importer,/QR-ULD-42/,'the importer sees the cold-chain reference');
assert.match(importer,/Kuwait time/,'the schedule explicitly identifies its timezone');
assert.match(importer,/Best price/,'importers see active product highlights');
assert.match(importer,/Price reduced/,'importers see the price-reduced highlight');
assert.doesNotMatch(importer,/data-create-product/,'product creation is limited to the represented supplier workspace');
assert.doesNotMatch(importer,/data-publish=/,'publish actions are not exposed in importer workspaces');
assert.doesNotMatch(importer,/data-template-indicator=/,'buyers cannot change supplier highlights');
const supplierDraft=adminTemplate({...base,role:'supplier',organization:organizations[0],
  products:[{...product,id:'draft-product',sku:'SKU-DRAFT',status:'draft'}]});
assert.match(supplierDraft,/class="badge badge-amber">Draft/,'draft products are visibly identified to the administrator');
assert.match(supplierDraft,/data-publish="draft-product"/,'draft products expose a direct publish action in the supplier list');
assert.match(adminTemplate({...base,role:'importer',language:'ar'}),/الحدود الدنيا لطلبات المورد/,
  'supplier minimums are displayed in Arabic for the importer');
const adminPages=[{id:'overview',label:'Overview'},{id:'admin-control',label:'Admin Control'},{id:'admin-control-bis',label:'Admin Control Bis'},{id:'accounts',label:'Accounts & roles'}];
const adminMenu=adminTemplate({...base,role:'supplier',adminViews:adminPages,activeAdminView:'admin-control'});
const adminDrawer=adminMenu.match(/<dialog class="ac-drawer"[\s\S]*?<\/dialog>/)?.[0]||'';
assert.match(adminDrawer,/aria-label="Administrator navigation"/);
assert.match(adminDrawer,/data-admin-view="admin-control" aria-current="page"/,
  'the administrator drawer highlights the current admin page');
assert.doesNotMatch(adminDrawer,/PORTALS|Live FX Rate|Request B2B Access/,
  'the live administrator drawer replaces portal/demo controls with the admin menu');
const bisPage=adminTemplate({...base,role:'importer',organization:null,variant:'bis',selectedOrganizationCountry:'',
  adminViews:adminPages,activeAdminView:'admin-control-bis',directoryLoading:false,directoryError:''});
const bisCountryPage=adminTemplate({...base,role:'importer',organization:null,variant:'bis',selectedOrganizationCountry:'KW',
  adminViews:adminPages,activeAdminView:'admin-control-bis',directoryLoading:false,directoryError:''});
const bisMissingCountryOrg={...organizations[0],id:'supplier-missing-country',country_code:null};
const bisMissingCountryPage=adminTemplate({...base,role:'supplier',organization:null,
  organizations:[bisMissingCountryOrg],products:[],variant:'bis',
  selectedOrganizationCountry:'__missing__',adminViews:adminPages,activeAdminView:'admin-control-bis'});
const bisSupplierWorkspace=adminTemplate({...base,role:'supplier',organization:organizations[0],
  products:[usd],variant:'bis',selectedOrganizationCountry:'KW',adminViews:adminPages,
  activeAdminView:'admin-control-bis'});
const bisImporterStatus=adminTemplate({...base,role:'importer',organization:organizations[1],
  products:[product,usd],available:[product,usd],variant:'bis',selectedOrganizationCountry:'KW',
  adminViews:adminPages,activeAdminView:'admin-control-bis',orders:[],tab:'offers'});
const bisImporterOrder=adminTemplate({...base,role:'importer',organization:organizations[1],
  products:[product,usd],available:[product,usd],selected:{p1:3},variant:'bis',
  selectedOrganizationCountry:'KW',adminViews:adminPages,activeAdminView:'admin-control-bis',
  supplierOrderMinimums,orders:[{id:'order-1',reference:'PO-1',buyer_organization_id:'importer',
    seller_organization_id:'supplier',seller_channel:'source',status:'confirmed',created_at:'2026-12-01',
    items:[{sku:'SKU-1',unit_price:'0.100',currency:'KWD',cartons:2}]}],tab:'market'});
const diversityshop={...organizations[0],id:'diversityshoptn',name:'diversityshoptn',country_code:'FR'};
const diversityshopProduct={...product,id:'diversityshop-lot',organization_id:diversityshop.id,
  origin_country:'AR',sales_channel:'source'};
const diversityshopFrancePage=adminTemplate({...base,role:'supplier',organization:null,
  organizations:[diversityshop],products:[diversityshopProduct],variant:'bis',
  selectedOrganizationCountry:'FR',adminViews:adminPages,activeAdminView:'admin-control-bis'});
const diversityshopArgentinaPage=adminTemplate({...base,role:'supplier',organization:null,
  organizations:[diversityshop],products:[diversityshopProduct],variant:'bis',
  selectedOrganizationCountry:'AR',adminViews:adminPages,activeAdminView:'admin-control-bis'});
assert.match(bisPage,/class="ac-template ac-template-bis/,'Admin Control Bis uses its isolated standalone-inspired visual skin');
assert.match(bisPage,/FRUIDGE SG/,'Admin Control Bis uses the standalone reference brand');
assert.match(bisPage,/class="portal-switcher-bar no-print"/,'Admin Control Bis uses the reference portal navigation');
assert.match(bisPage,/class="surface-interactive country-tile"/,'Admin Control Bis renders the reference country-card grid');
assert.match(bisPage,/data-template-menu aria-label="Menu" aria-haspopup="dialog" aria-controls="admin-bis-menu"/,
  'the Bis burger menu is available at every viewport size');
assert.match(bisPage,/id="admin-bis-menu" class="ac-drawer" aria-labelledby="admin-bis-menu-title" data-template-drawer/,
  'the Bis burger menu controls its labeled administrator drawer');
assert.match(bisPage,/data-admin-control-status="ready"/,'the Bis view retains the live data status');
assert.match(bisPage,/data-organization-country="KW"/,'the Bis view keeps country selection');
assert.match(bisCountryPage,/data-organization="importer"/,'the Bis view keeps live organization selection');
assert.match(bisPage,/data-role="importer" aria-pressed="true"/,'the Bis view keeps the selected live actor');
assert.match(bisMissingCountryPage,/data-organization="supplier-missing-country"/,
  'supplier organizations without a country code remain reachable from the Bis country flow');
assert.match(diversityshopFrancePage,/data-organization="diversityshoptn"/,
  'supplier country selection follows the organization country code');
assert.match(diversityshopFrancePage,/data-organization="diversityshoptn"[\s\S]*?France/,
  'the supplier card displays its organization country rather than product origin');
assert.doesNotMatch(diversityshopArgentinaPage,/data-organization="diversityshoptn"/,
  'product origin does not move a supplier into another country');
assert.match(bisPage,/data-admin-view="admin-control-bis"[^>]*aria-current="page"/,
  'the administrator drawer identifies Admin Control Bis as the active page');
assert.match(bisSupplierWorkspace,/Batch CSV CIF Price Sheet/,
  'the Bis supplier workspace presents the live CSV price sheet');
assert.match(bisImporterStatus,/Test importer — Status Report/,
  'the Bis importer status report renders without an undefined countryFlag error');
assert.match(bisImporterStatus,/Pending Invoices &amp; Days to Pay/,
  'the Bis importer status report includes its pending-orders section');
assert.match(bisImporterStatus,/PO Shipment Tracking Status/,
  'the Bis importer status report includes shipment tracking');
assert.match(bisImporterStatus,/data-tab="market"/,
  'the importer can switch from status report to purchase order');
assert.match(bisImporterOrder,/pinned-summary-box/,
  'the Bis importer order tab pins a live order summary');
assert.match(bisImporterOrder,/data-template-importer-search/,
  'the Bis importer order tab supports product search');
assert.match(bisImporterOrder,/data-template-importer-sort/,
  'the Bis importer order tab supports product sorting');
assert.match(bisImporterOrder,/data-template-importer-filter="repeated"/,
  'the Bis importer order tab filters products repeated in saved orders');
assert.match(bisImporterOrder,/Price changed since last order/,
  'the Bis importer order tab compares live prices with recorded purchase prices');
assert.match(bisImporterOrder,/Supplier MOQ Progress/,
  'the Bis importer order tab uses configured supplier carton minimums');
assert.match(bisImporterOrder,/KWD 0\.315/,
  'the Bis importer PO summary totals items in their original currency');
assert.match(bisImporterOrder,/data-checkout/,
  'the Bis importer PO draft can be submitted through the live checkout');
assert.match(bisSupplierWorkspace,/data-template-csv-sample/,
  'the Bis supplier workspace offers a sample CIF CSV batch');
assert.match(bisSupplierWorkspace,/data-template-price="p2"/,
  'the Bis supplier workspace exposes editable live CIF USD prices');
assert.match(bisSupplierWorkspace,/Exporter Price List \(CIF USD\)/,
  'the Bis supplier workspace uses the exporter price-list layout');
assert.doesNotMatch(bisSupplierWorkspace,/data-template-supplier-search|data-template-supplier-indicator|data-template-supplier-stock|data-origin-filter=/,
  'the Bis supplier workspace omits the supplier filters');
assert.match(bisSupplierWorkspace,/data-tab="orders"/,
  'supplier orders remain reachable from the hamburger menu');
assert.doesNotMatch(bisSupplierWorkspace,/<nav class="row-wrap"/,
  'the offers and orders tab strip is hidden from the reference supplier workspace');
assert.match(bisSupplierWorkspace,/<span class="btn btn-sm (?:btn-emerald-soft|btn-rose-outline)" role="status">(?:OPEN · Lock|LOCKED · Open)<\/span>/,
  'the booking lock state is informative rather than a clickable toggle');
const bisPanelStart=bisSupplierWorkspace.indexOf('<div class="grid-2 supplier-workspace-panels">');
const bisPriceListStart=bisSupplierWorkspace.indexOf('<section class="surface-card exporter-price-list">');
assert.doesNotMatch(bisSupplierWorkspace.slice(bisPanelStart,bisPriceListStart),/supplier-settings-details/,
  'supplier settings do not increase the height of the reference panels');
assert.match(bisSupplierWorkspace,/Exporter Price List[\s\S]*?Edit supplier settings/,
  'supplier settings remain available below the reference panels');
assert.match(adminTemplate({...base,role:'supplier',variant:'bis',language:'ar',organization:organizations[0]}),/dir="rtl"/,
  'the Bis layout retains Arabic right-to-left direction');
const arabicAdminMenu=adminTemplate({...base,role:'supplier',language:'ar',
  adminViews:adminPages.map((item,index)=>({...item,label:['نظرة عامة','تحكم المدير','الحسابات والأدوار'][index]})),
  activeAdminView:'admin-control'});
assert.match(arabicAdminMenu,/aria-label="قائمة المسؤول"/);
assert.match(arabicAdminMenu,/dir="rtl"/);
assert.match(importer,/KWD 0\.315/);
assert.match(importer,/USD 9\.00/);
assert.match(importer,/5 boxes · 5\.625 KG/);
assert.match(importer,/&lt;script&gt;/);
assert.match(adminTemplate({...base,role:'horeca'}),/data-checkout/);
assert.equal(parsePriceCsv('SKU,CIF_USD\nSKU-2,12.345',[usd])[0].price,'12.345');
for(const csv of ['SKU,CIF_USD\nSKU-1,2','SKU,CIF_USD\nunknown,2','SKU,CIF_USD\nSKU-2,2\nSKU-2,3','SKU,CIF_USD\nSKU-2,-1'])assert.throws(()=>parsePriceCsv(csv,[product,usd]));
const host={innerHTML:'',isConnected:true,listeners:{},addEventListener(type,fn){this.listeners[type]=fn;},querySelector(){return null;}};
const savedMinimumUpdates=[];
const savedIndicatorUpdates=[];
const adminProductActions=[];
const opts={template:true,client:{rpc:async(name,parameters)=>{adminProductActions.push({name,parameters});return {error:null};},from(){return {select(){return this;},or(){return this;},order:async()=>({data:[],error:null})};}},language:'en',organizations,products:[usd],productsLoaded:true,supplierOrderMinimums,supplierOrderMinimumsLoaded:true,supplierOrderMinimumsError:false,directoryLoaded:true,adminViews:adminPages,activeAdminView:'admin-control',isCurrent:()=>true,refreshProducts:async()=>{},saveSupplierOrderSettings:async(organizationId,values)=>{savedMinimumUpdates.push({organizationId,values});return {organization_id:organizationId,...values};},saveProductIndicator:async(productId,field,enabled)=>{savedIndicatorUpdates.push({productId,field,enabled});return {...usd,[field]:enabled};}};
const sampleTextarea={value:''};
let sampleImporterOpened=false;
const bisHost={innerHTML:'',isConnected:true,listeners:{},addEventListener(type,fn){this.listeners[type]=fn;},querySelector(selector){
  if(selector==='[data-template-dialog="import"]')return {click(){sampleImporterOpened=true;}};
  if(selector==='[name="csv"]')return sampleTextarea;
  return null;
}};
resetAdminControl();
mountAdminControl(bisHost,{...opts,variant:'bis',activeAdminView:'admin-control-bis'});
assert.match(bisHost.innerHTML,/class="ac-template ac-template-bis/);
assert.match(bisHost.innerHTML,/class="portal-tab is-active" data-role="supplier"/,
  'Admin Control Bis opens on the supplier portal shown in the standalone reference');
await bisHost.listeners.click({target:{closest(selector){
  return selector==='[data-role]'?{dataset:{role:'supplier'}}:null;
}}});
assert.match(bisHost.innerHTML,/data-organization-country="KW"/);
assert.doesNotMatch(bisHost.innerHTML,/data-organization-country="TN"/,
  'supplier country tiles use the organization country, not product origin');
assert.doesNotMatch(bisHost.innerHTML,/data-organization="supplier"/,
  'supplier organizations stay unavailable until a country is selected');
await bisHost.listeners.click({target:{closest(selector){
  return selector==='[data-organization-country]'?{dataset:{organizationCountry:'TN'}}:null;
}}});
assert.doesNotMatch(bisHost.innerHTML,/data-organization="supplier"/,
  'selecting the product origin does not display a supplier from another country');
await bisHost.listeners.click({target:{closest(selector){
  return selector==='[data-organization-country]'?{dataset:{organizationCountry:'KW'}}:null;
}}});
assert.match(bisHost.innerHTML,/data-organization="supplier"/,
  'choosing a country reveals only its live organizations in the Bis view');
await bisHost.listeners.click({target:{closest(selector){
  return selector==='[data-organization]'?{dataset:{organization:'supplier'}}:null;
}}});
assert.match(bisHost.innerHTML,/Batch CSV CIF Price Sheet/,
  'selecting the supplier opens the live Bis workspace');
await bisHost.listeners.click({target:{closest(selector){
  return selector==='[data-template-csv-sample]'?{}:null;
}}});
assert.equal(sampleImporterOpened,true,'loading a sample opens the live CSV importer');
assert.equal(sampleTextarea.value,'SKU,CIF_USD\r\nSKU-2,4.50',
  'the sample CSV is populated from the selected supplier CIF USD products');
await bisHost.listeners.change({target:{closest(selector){
  return selector==='[data-template-price]'?{dataset:{templatePrice:'p2'},value:'11.25'}:null;
}}});
assert.ok(adminProductActions.some(action=>action.parameters.p_product==='p2'&&
  action.parameters.p_values.price_per_carton==='11.25'),
  'inline supplier prices use the live product update RPC');
await bisHost.listeners.click({target:{closest(selector){
  return selector==='[data-bis-back-countries]'?{}:null;
}}});
assert.match(bisHost.innerHTML,/data-organization-country="KW"/,
  'the supplier breadcrumb returns to the country selection');
adminProductActions.length=0;
const click=attrs=>host.listeners.click({target:{closest:s=>attrs[s]||null}});
resetAdminControl();mountAdminControl(host,opts);
assert.match(host.innerHTML,/data-template-menu/,'the initial actor-selection page keeps the template burger button');
assert.match(host.innerHTML,/data-admin-view="admin-control" aria-current="page"/,
  'the administrator menu is available before selecting an actor');
assert.doesNotMatch(host.innerHTML,/PORTALS|Live FX Rate/,
  'the initial actor-selection drawer shows admin pages instead of demo portals');
assert.match(host.innerHTML,/data-role="supplier"/);
assert.match(host.innerHTML,/data-role="horeca"/);
assert.doesNotMatch(host.innerHTML,/Pre-Order Cut-Off Schedule/,'the initial view contains only the actor selector');
opts.language='ar';
mountAdminControl(host,opts);
assert.match(host.innerHTML,/aria-label="قائمة المسؤول"/,
  'the administrator menu is available in Arabic before selecting an actor');
opts.language='en';
mountAdminControl(host,opts);
await click({'[data-role]':{dataset:{role:'supplier'}}});
assert.match(host.innerHTML,/data-organization-country="KW"/,'supplier flags appear before its organization list');
assert.doesNotMatch(host.innerHTML,/Pre-Order Cut-Off Schedule/,'the supplier cut-off panel waits for an organization selection');
await click({'[data-organization-country]':{dataset:{organizationCountry:'KW'}}});
assert.match(host.innerHTML,/data-organization="supplier"/);
await click({'[data-organization]':{dataset:{organization:'supplier'}}});
assert.match(host.innerHTML,/Pre-Order Cut-Off Schedule &amp; Kuwait Airfreight ETA/,'the supplier cut-off panel appears after selecting a supplier');
assert.match(host.innerHTML,/class="card ac-supplier-settings"/,'the supplier settings card has a scoped compact layout');
assert.match(host.innerHTML,/data-supplier-order-settings/,'admin can manage supplier order settings');
assert.match(host.innerHTML,/data-template-indicator="is_best_price"/,'supplier highlight buttons are interactive');
assert.match(host.innerHTML,/data-template-indicator="is_best_price" data-template-product="p2"[\s\S]*?aria-pressed="true"/,
  'supplier highlights show their saved active state');
assert.doesNotMatch(host.innerHTML,/class="icon-toggle-btn[^"]*" disabled/,
  'supplier highlight controls are enabled');
assert.match(host.innerHTML,/name="minimum_order_quantity_cartons"[^>]*value="24"/);
assert.match(host.innerHTML,/name="pre_order_cutoff_at"[^>]*value="2026-12-10T10:30"/);
assert.match(host.innerHTML,/data-admin-view="admin-control" aria-current="page"/,
  'the live Admin Control drawer receives the shared administrator menu');
const originalFormData=globalThis.FormData;
globalThis.FormData=class{constructor(){this.values={
  minimum_order_quantity_cartons:'36',minimum_order_pallets:'3',
  pre_order_cutoff_at:'2026-12-12T10:00',kuwait_arrival_eta:'2026-12-13T14:30',
  cold_chain_flight_uld_reference:'QR-ULD-88'
};}get(name){return this.values[name]??null;}};
const minimumForm={dataset:{organizationId:'supplier'},querySelector(selector){return selector==='button[type="submit"]'?{disabled:false,textContent:''}:{textContent:''};}};
const minimumSubmitEvent={target:{closest(selector){return selector==='[data-supplier-order-settings]'?minimumForm:null;}},preventDefault(){},stopPropagation(){}};
await host.listeners.submit(minimumSubmitEvent);
assert.deepEqual(savedMinimumUpdates,[{organizationId:'supplier',values:{
  minimum_order_quantity_cartons:36,minimum_order_pallets:3,
  pre_order_cutoff_at:'2026-12-12T07:00:00.000Z',
  kuwait_arrival_eta:'2026-12-13T11:30:00.000Z',
  cold_chain_flight_uld_reference:'QR-ULD-88'
}}],'the admin form persists minimums and schedule against the selected supplier organization');
assert.match(host.innerHTML,/name="minimum_order_pallets"[^>]*value="3"/);
await click({'[data-template-indicator]':{dataset:{templateIndicator:'is_best_price',templateProduct:'p2'}}});
assert.deepEqual(savedIndicatorUpdates,[{productId:'p2',field:'is_best_price',enabled:false}],
  'admin can deactivate and persist an indicator on the selected supplier product');
assert.match(host.innerHTML,/data-template-indicator="is_best_price" data-template-product="p2"[\s\S]*?aria-pressed="false"/,
  'the saved inactive state is immediately reflected in the controls');
const changeSupplierFilter=(selector,value)=>host.listeners.change({target:{closest:query=>query===selector?{value}:null}});
await changeSupplierFilter('[data-template-supplier-search]','SKU-2');
assert.match(host.innerHTML,/data-template-product="p2"/,'the supplier search input updates the displayed catalogue');
await changeSupplierFilter('[data-template-supplier-search]','');
await changeSupplierFilter('[data-template-supplier-indicator]','is_price_down');
assert.match(host.innerHTML,/data-template-product="p2"/,
  'the indicator filter is applied without changing the saved product highlight');
await changeSupplierFilter('[data-template-supplier-indicator]','');
await changeSupplierFilter('[data-template-supplier-stock]','in_stock');
assert.match(host.innerHTML,/data-template-product="p2"/,'the in-stock filter keeps available products');
await changeSupplierFilter('[data-template-supplier-stock]','out_of_stock');
assert.match(host.innerHTML,/No matching products/,'the out-of-stock filter returns an explicit empty state when appropriate');
await changeSupplierFilter('[data-template-supplier-stock]','');
const draftSupplierProduct={...usd,id:'draft-supplier',sku:'SKU-DRAFT',status:'draft'};
opts.products=[usd,draftSupplierProduct];
mountAdminControl(host,opts);
assert.match(host.innerHTML,/data-publish="draft-supplier"/,'Admin Control exposes publishing beside supplier drafts');
await click({'[data-publish]':{dataset:{publish:'draft-supplier'}}});
assert.deepEqual(adminProductActions,[{name:'fruidges_admin_control_product_action',parameters:{
  p_action:'publish',p_role:'supplier',p_organization:'supplier',p_product:'draft-supplier',p_values:{}
}}],'Admin Control publishes a supplier product through the guarded server RPC');
assert.match(host.innerHTML,/Offer published\./,'successful publishing is confirmed');
adminProductActions.length=0;
opts.products=[usd];
mountAdminControl(host,opts);
globalThis.FormData=class{get(name){return ({
  sku:'NEW-SKU',name_en:'Fresh apples',name_ar:'تفاح طازج',origin_country:'tn',
  packaging:'Carton',net_weight_kg:'12.500',stock_cartons:'24',
  price_per_carton:'18.250',currency:'USD',price_term:'CIF',
  price_destination:'Kuwait',image:null
})[name]??null;}};
const createStatus={textContent:''},createSubmit={disabled:false,textContent:''};
const createProductForm={
  closest(selector){return selector==='[data-create-product]'?this:null;},
  querySelector(selector){
    if(selector==='[data-create-status],[data-product-status]')return createStatus;
    if(selector==='button[type="submit"]')return createSubmit;
    return null;
  }
};
await host.listeners.submit({target:createProductForm,preventDefault(){}});
assert.deepEqual(adminProductActions,[{name:'fruidges_admin_control_product_action',parameters:{
  p_action:'create',p_role:'supplier',p_organization:'supplier',p_product:null,
  p_values:{
    sku:'NEW-SKU',name_en:'Fresh apples',name_ar:'تفاح طازج',category_en:null,category_ar:null,
    origin_country:'TN',packaging:'Carton',net_weight_kg:'12.500',stock_cartons:24,
    price_per_carton:'18.250',currency:'USD',price_term:'CIF',price_destination:'Kuwait'
  }
}}],'Admin Control creates a supplier-owned product through the guarded server RPC');
assert.match(host.innerHTML,/Lot saved as a draft\./,'successful product creation is confirmed as a draft');
if(originalFormData)globalThis.FormData=originalFormData;else delete globalThis.FormData;
await click({'[data-role]':{dataset:{role:'importer'}}});
assert.match(host.innerHTML,/data-organization-country="KW"/,'importer flags appear before its organization list');
await click({'[data-organization-country]':{dataset:{organizationCountry:'KW'}}});
await click({'[data-organization]':{dataset:{organization:'importer'}}});
assert.match(host.innerHTML,/Live CIF USD to KD Landed Cost Engine/);
assert.match(host.innerHTML,/Cut-off:/,'Admin Control displays the cut-off to the importer');
assert.match(host.innerHTML,/12 Dec 2026/,'Admin Control displays the saved cut-off date');
assert.match(host.innerHTML,/13 Dec 2026/,'Admin Control displays the saved arrival ETA');
assert.match(host.innerHTML,/QR-ULD-88/,'Admin Control displays the saved cold-chain reference');
assert.match(host.innerHTML,/Kuwait time/,'Admin Control identifies the schedule timezone');
await click({'[data-quantity]':{dataset:{quantity:'50',product:'p2'}}});
assert.match(host.innerHTML,/20 boxes/,'stock bound survives template controls');
await click({'[data-template-origin]':{dataset:{templateOrigin:'FR'}}});
assert.match(host.innerHTML,/No matching products/);
assert.match(host.innerHTML,/20 boxes/,'filter changes retain the purchase draft');
await click({'[data-role]':{dataset:{role:'horeca'}}});
await click({'[data-organization]':{dataset:{organization:'horeca'}}});
assert.match(host.innerHTML,/0 boxes/,'drafts remain isolated by role and organization');
console.log('PASS: admin template four portals, real currency totals, escaped data, CSV ownership validation and live cart bindings.');
