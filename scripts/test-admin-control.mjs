import assert from 'node:assert/strict';
import {mountAdminControl,resetAdminControl,toImportRpcProducts} from '../src/admin-control.js';

const roles=['supplier','importer','distributor','horeca','admin'];
const organization=(id,role)=>({
  id,name:`${role} ${id}`,country_code:'KW',
  membership_counts:Object.fromEntries(roles.map(item=>[item,{
    total:item===role?1:0,active:item===role?1:0,pending:0,suspended:0
  }]))
});
const organizations=[
  organization('supplier-a','supplier'),
  organization('importer-a','importer'),
  organization('importer-b','importer')
];
const product={
  id:'offer-a',organization_id:'supplier-a',sales_channel:'source',sku:'TEST-1',
  name_en:'Apples',name_ar:'تفاح',origin_country:'TN',packaging:'Carton',
  net_weight_kg:10,stock_cartons:3,price_per_carton:12,currency:'USD',
  price_term:'CIF',price_destination:null,status:'published',
  audience_roles:['importer'],photo_path:null
};
const pearOffer={...product,id:'offer-fr',organization_id:'supplier-b',sku:'TEST-2',
  name_en:'Pears',name_ar:'كمثرى',origin_country:'FR'};
const importerLot={...product,id:'lot-fr',organization_id:'importer-a',sales_channel:'resale',
  sku:'LOT-FR',name_en:'French lot',origin_country:'FR'};
const importerLot2={...importerLot,id:'lot-tn',sku:'LOT-TN',name_en:'Tunisian lot',origin_country:'TN'};
const importPayload=toImportRpcProducts([{
  sku:'XL-1',name_en:'Product',name_ar:'منتج',origin_country:'AU',
  packaging:'Box',net_weight_kg:'8',stock_cartons:3,price_per_carton:'12.50',
  currency:'USD',price_term:'CIF',price_destination:'KWI',
  fx_usd:'1',fx_kwd:'0.3075',fx_date:'2026-11-20',fx_source:'verified supplier quote'
}])[0];
assert.equal(importPayload.origin_country,'AU','the import RPC receives the selected origin');
assert.equal(importPayload.price_destination,'KWI','the import RPC retains the workbook CIF destination');
assert.equal(importPayload.fx_usd,'1','the import RPC retains the USD conversion rate');
assert.equal(importPayload.fx_kwd,'0.3075','the import RPC retains the KWD conversion rate');
assert.equal(importPayload.fx_date,'2026-11-20','the import RPC retains the conversion date');
assert.equal(importPayload.fx_source,'verified supplier quote','the import RPC retains the conversion source');
const rpcCalls=[];
let failNextOrder=true;
const client={
  from(){
    return {select(){return this;},or(){return this;},order:async()=>({data:[],error:null})};
  },
  async rpc(name,args){
    rpcCalls.push({name,args});
    return failNextOrder
      ? (failNextOrder=false,{data:null,error:new Error('temporary network failure')})
      : {data:[{id:'order-a'}],error:null};
  }
};
const excelDetails={open:false};
const excelElements=new Map();
const excelHost={
  isConnected:true,_innerHTML:'',
  addEventListener(){},
  querySelector(selector){
    if(selector==='details')return excelDetails;
    if(!excelElements.has(selector))excelElements.set(selector,{addEventListener(){},hidden:false});
    return excelElements.get(selector);
  },
  get innerHTML(){return this._innerHTML;},
  set innerHTML(value){this._innerHTML=value;excelDetails.open=false;}
};
const pdfElements=new Map();
const host={
  isConnected:true,innerHTML:'',listeners:{},
  addEventListener(name,handler){this.listeners[name]=handler;},
  querySelector(selector){
    if(selector==='[data-excel-import]')return excelHost;
    if(!pdfElements.has(selector))pdfElements.set(selector,{disabled:false,hidden:false,textContent:'',href:'https://wa.me/?text=draft'});
    return pdfElements.get(selector);
  }
};
const pdfOrders=[];
const options={
  client,language:'en',organizations,products:[product,pearOffer,importerLot,importerLot2],productsLoaded:true,productsError:'',
  directoryLoaded:true,directoryLoading:false,directoryError:'',isCurrent:()=>true,
  refreshProducts:async()=>{},
  createBuyerOrderPdf:async order=>{pdfOrders.push(order);return new Blob(['%PDF-1.3 test'],{type:'application/pdf'});}
};
const click=async attributes=>{
  const target={closest(selector){
    return attributes[selector]||null;
  }};
  await host.listeners.click({target});
};

resetAdminControl();
mountAdminControl(host,options);
assert.match(host.innerHTML,/data-role="supplier"/,'the initial view exposes the supplier actor');
assert.match(host.innerHTML,/data-role="horeca"/,'all four actor choices are available initially');
assert.doesNotMatch(host.innerHTML,/data-excel-import|admin-control-products/,
  'the initial view contains no actor workspace before an actor is selected');
await click({'[data-role]':{dataset:{role:'supplier'}}});
assert.match(host.innerHTML,/data-organization-country="KW"/,'supplier countries appear before the organization list');
assert.doesNotMatch(host.innerHTML,/data-organization="supplier-a"/,'supplier organizations wait for a country selection');
await click({'[data-organization-country]':{dataset:{organizationCountry:'KW'}}});
assert.match(host.innerHTML,/data-organization="supplier-a"/);
assert.doesNotMatch(host.innerHTML,/data-excel-import/,'supplier workspace waits for an organization selection');
await click({'[data-organization]':{dataset:{organization:'supplier-a'}}});
assert.match(host.innerHTML,/data-admin-control-status="ready"/,'the header confirms when database-backed data has loaded');
assert.match(host.innerHTML,/data-excel-import/,'the supplier workspace exposes its Excel upload');
assert.ok(host.innerHTML.indexOf('data-excel-import')<host.innerHTML.indexOf('admin-control-products'),
  'the Excel upload is placed before the supplier product list');
assert.match(excelHost.innerHTML,/^<details class="excel-import"><summary>Upload Excel<\/summary>/,
  'the Supplier workspace uses the same upload toggle as the importer');
assert.match(excelHost.innerHTML,/name="file" type="file"/);
await new Promise(resolve=>setImmediate(resolve));
assert.match(excelHost.innerHTML,/^<details class="excel-import"><summary>Upload Excel<\/summary>/,
  'the asynchronous orders refresh keeps the upload toggle mounted');
assert.match(host.innerHTML,/<b>1<small>org<\/small><\/b>/,'actor counts come from the organization directory');
assert.match(host.innerHTML,/<b>2<small>orgs<\/small><\/b>/,'role cards display each active organization count');
await click({'[data-role]':{dataset:{role:'importer'}}});
assert.match(host.innerHTML,/data-organization-country="KW"/,'importer countries appear before the organization list');
assert.doesNotMatch(host.innerHTML,/data-organization="importer-a"/);
await click({'[data-organization-country]':{dataset:{organizationCountry:'KW'}}});
assert.match(host.innerHTML,/data-organization="importer-a"/);
await click({'[data-organization]':{dataset:{organization:'importer-a'}}});
assert.match(host.innerHTML,/data-excel-import/,'other seller workspaces retain their existing Excel upload');
assert.match(excelHost.innerHTML,/^<details class="excel-import">/,
  'other seller workspaces retain their existing collapsed import panel');
await click({'[data-tab]':{dataset:{tab:'cart'}}});
assert.match(host.innerHTML,/data-cart-pdf-share disabled>Send PDF via WhatsApp<\/button>/,
  'the WhatsApp action remains visible but disabled while the cart is empty');
assert.match(host.innerHTML,/Add at least one carton from Purchase offers/);
await click({'[data-tab]':{dataset:{tab:'offers'}}});
assert.match(host.innerHTML,/data-origin-filter="FR"/,'importer offers show available origin countries');
assert.match(host.innerHTML,/data-origin-filter="TN"/,'importer offers show each country as a filter');
await click({'[data-origin-filter]':{dataset:{originFilter:'TN'}}});
assert.match(host.innerHTML,/Tunisian lot/);
assert.doesNotMatch(host.innerHTML,/French lot/,'origin selection filters the importer lots');
await click({'[data-origin-filter]':{dataset:{originFilter:''}}});
await click({'[data-tab]':{dataset:{tab:'market'}}});
assert.match(host.innerHTML,/data-origin-filter="FR"/,'purchase offers show origin countries too');
await click({'[data-origin-filter]':{dataset:{originFilter:'FR'}}});
assert.match(host.innerHTML,/Pears/);
assert.doesNotMatch(host.innerHTML,/Apples/,'origin selection filters purchase offers');
await click({'[data-origin-filter]':{dataset:{originFilter:''}}});
await click({'[data-quantity]':{dataset:{quantity:'1',product:'offer-a'}}});
assert.match(host.innerHTML,/data-cart-quantity="offer-a"[^>]*value="1"/);

await click({'[data-organization]':{dataset:{organization:'importer-b'}}});
assert.match(host.innerHTML,/data-cart-quantity="offer-a"[^>]*value="0"/,
  'each represented organization has its own cart');
await click({'[data-organization]':{dataset:{organization:'importer-a'}}});
assert.match(host.innerHTML,/data-cart-quantity="offer-a"[^>]*value="1"/,
  'switching organizations preserves the previous organization cart');
await click({'[data-tab]':{dataset:{tab:'cart'}}});
assert.match(host.innerHTML,/data-tab="cart" aria-current="page">Cart \(1\)<\/button>/,
  'the importer has a clearly named cart tab with the selected item count');
assert.match(host.innerHTML,/<h2>Cart<\/h2>/);
assert.match(host.innerHTML,/Apples/,'the selected offer is visible on the dedicated cart screen');
assert.match(host.innerHTML,/data-checkout/,'the importer can place the order from the cart screen');
assert.match(host.innerHTML,/data-cart-pdf-download/);
assert.match(host.innerHTML,/data-cart-pdf-share[^>]*>Send PDF via WhatsApp<\/button>/);
assert.match(host.innerHTML,/non-contractual draft/i);
await new Promise(resolve=>setImmediate(resolve));
assert.equal(pdfOrders.length,1,'the cart PDF is prepared before the share action is clicked');
assert.equal(pdfOrders[0].buyerName,'importer importer-a');
assert.equal(pdfOrders[0].sellerNames[0],'supplier supplier-a','the cart PDF resolves the seller organization name');
assert.equal(pdfOrders[0].lines[0].sellerName,'supplier supplier-a','each PDF line retains its seller name');
assert.equal(pdfOrders[0].lines[0].lineTotal,'USD 12.00');
assert.equal(pdfElements.get('[data-cart-pdf-download]').disabled,false);
assert.match(pdfElements.get('[data-cart-pdf-status]').textContent,/PDF ready/);
const originalDocument=Object.getOwnPropertyDescriptor(globalThis,'document');
const downloadedFiles=[];
Object.defineProperty(globalThis,'document',{configurable:true,value:{
  body:{appendChild(){}},
  createElement(){return {click(){downloadedFiles.push(this.download);},remove(){}};}
}});
await click({'[data-cart-pdf-download]':{}});
assert.match(downloadedFiles[0],/\.pdf$/,'the cart PDF download action creates a named PDF download');
if(originalDocument)Object.defineProperty(globalThis,'document',originalDocument);
else delete globalThis.document;
const originalNavigator=Object.getOwnPropertyDescriptor(globalThis,'navigator');
const sharedPayloads=[];
Object.defineProperty(globalThis,'navigator',{configurable:true,value:{
  canShare:()=>true,share:async payload=>{sharedPayloads.push(payload);}
}});
await click({'[data-cart-pdf-share]':{}});
assert.equal(sharedPayloads.length,1);
assert.equal(sharedPayloads[0].files[0].type,'application/pdf');
assert.match(sharedPayloads[0].files[0].name,/\.pdf$/);
assert.match(sharedPayloads[0].text,/NOT SUBMITTED/);
assert.match(pdfElements.get('[data-cart-pdf-status]').textContent,/cannot confirm WhatsApp delivery/i);
Object.defineProperty(globalThis,'navigator',originalNavigator);
const originalWindow=Object.getOwnPropertyDescriptor(globalThis,'window');
const fallbackWindows=[];
Object.defineProperty(globalThis,'navigator',{configurable:true,value:{canShare:()=>false}});
Object.defineProperty(globalThis,'window',{configurable:true,value:{
  open(url){fallbackWindows.push(url);return {opener:null};}
}});
Object.defineProperty(globalThis,'document',{configurable:true,value:{
  body:{appendChild(){}},
  createElement(){return {click(){downloadedFiles.push(this.download);},remove(){}};}
}});
pdfElements.get('[data-cart-pdf-manual]').hidden=true;
await click({'[data-cart-pdf-share]':{}});
assert.equal(fallbackWindows.length,1,'unsupported file sharing opens the manual WhatsApp fallback');
assert.equal(downloadedFiles.length,2,'the unsupported-file fallback starts a PDF download');
assert.equal(pdfElements.get('[data-cart-pdf-manual]').hidden,false);
assert.match(pdfElements.get('[data-cart-pdf-status]').textContent,/download was started/i);
Object.defineProperty(globalThis,'navigator',originalNavigator);
if(originalWindow)Object.defineProperty(globalThis,'window',originalWindow);
else delete globalThis.window;
if(originalDocument)Object.defineProperty(globalThis,'document',originalDocument);
else delete globalThis.document;

await click({'[data-checkout]':{}});
assert.equal(rpcCalls.length,1);
const firstIdempotencyKey=rpcCalls[0].args.p_idempotency_key;
await click({'[data-checkout]':{}});
assert.equal(rpcCalls.length,2);
assert.equal(rpcCalls[1].args.p_idempotency_key,firstIdempotencyKey,
  'retrying an unchanged cart reuses its idempotency key');
assert.match(host.innerHTML,/data-tab="orders" aria-current="page"/,
  'a confirmed order opens the represented organization orders');

resetAdminControl();
mountAdminControl(host,{...options,template:true,variant:'bis',adminViews:[],activeAdminView:'admin-control-bis'});
await click({'[data-role]':{dataset:{role:'importer'}}});
await click({'[data-organization-country]':{dataset:{organizationCountry:'KW'}}});
await click({'[data-organization]':{dataset:{organization:'importer-a'}}});
await click({'[data-tab]':{dataset:{tab:'market'}}});
assert.match(host.innerHTML,/data-template-importer-search/,
  'the BIS importer order screen mounts its searchable live catalog');
assert.match(host.innerHTML,/data-template-importer-filter="in-po"/,
  'the BIS importer exposes live PO filters');
await host.listeners.input({target:{value:'Pears',selectionStart:5,closest(selector){
  return selector==='[data-template-importer-search]'?this:null;
}}});
assert.match(host.innerHTML,/value="Pears"/,
  'typing in the BIS importer catalog preserves search state while rerendering');
assert.match(host.innerHTML,/Pears/);
await click({'[data-template-importer-filter]':{dataset:{templateImporterFilter:'in-po'}}});
assert.match(host.innerHTML,/class="filter-tab-btn font-mono-tabular is-active" data-template-importer-filter="in-po"/);
console.log('PASS: BIS importer Order & PO live catalog search and filters.');

resetAdminControl();
mountAdminControl(host,{...options,language:'ar'});
assert.match(host.innerHTML,/<section class="admin-control-shell" lang="ar" dir="rtl">/);
assert.equal((host.innerHTML.match(/data-role="/g)||[]).length,4,
  'the Arabic initial view contains only the four actor choices');
assert.doesNotMatch(host.innerHTML,/تم تحميل بيانات قاعدة البيانات|admin-control-account/,
  'the Arabic initial view hides organization details and workspace status');
resetAdminControl();
mountAdminControl(host,{...options,language:'ar',organizations:[organization('importer-a','importer')]});
await click({'[data-role]':{dataset:{role:'importer'}}});
await click({'[data-organization-country]':{dataset:{organizationCountry:'KW'}}});
await click({'[data-organization]':{dataset:{organization:'importer-a'}}});
await click({'[data-tab]':{dataset:{tab:'market'}}});
await click({'[data-quantity]':{dataset:{quantity:'1',product:'offer-a'}}});
await click({'[data-tab]':{dataset:{tab:'cart'}}});
assert.match(host.innerHTML,/<h2>سلة المشتريات<\/h2>/,'the cart is clearly named in Arabic');
assert.match(host.innerHTML,/data-tab="cart" aria-current="page">سلة المشتريات \(1\)<\/button>/);
assert.match(host.innerHTML,/lang="ar" dir="rtl"/);
await new Promise(resolve=>setImmediate(resolve));
assert.equal(pdfOrders.at(-1).language,'ar');
assert.equal(pdfOrders.at(-1).buyerName,'importer importer-a');
resetAdminControl();
mountAdminControl(host,{...options,directoryLoaded:false,directoryLoading:true});
await click({'[data-role]':{dataset:{role:'supplier'}}});
await click({'[data-organization-country]':{dataset:{organizationCountry:'KW'}}});
await click({'[data-organization]':{dataset:{organization:'supplier-a'}}});
assert.match(host.innerHTML,/data-admin-control-status="loading"/,'database loading is explicit');
resetAdminControl();
mountAdminControl(host,{...options,directoryError:'directoryError'});
await click({'[data-role]':{dataset:{role:'supplier'}}});
await click({'[data-organization-country]':{dataset:{organizationCountry:'KW'}}});
await click({'[data-organization]':{dataset:{organization:'supplier-a'}}});
assert.match(host.innerHTML,/data-admin-control-status="error"/,'database failures never appear as live data');
console.log('PASS: Admin Control role/org routing, organization-scoped cart retention, retry idempotency and Arabic RTL.');

resetAdminControl();
mountAdminControl(host,{...options,organizations:[organization('horeca-a','horeca')],products:[{...product,audience_roles:['horeca']}]});
await click({'[data-role]':{dataset:{role:'horeca'}}});
await click({'[data-organization]':{dataset:{organization:'horeca-a'}}});
assert.match(host.innerHTML,/Daily HORECA Order Sheet/);
assert.match(host.innerHTML,/<table class="gf-sheet">/);
assert.match(host.innerHTML,/Delivery schedule not configured/);
await click({'[data-quantity]':{dataset:{quantity:'1',product:'offer-a'}}});
assert.match(host.innerHTML,/USD 12\.00/);
assert.match(host.innerHTML,/10\.000 kg/,'weight summary follows the selected live quantity');
assert.doesNotMatch(host.innerHTML,/0\.308|0\.150|PO-2026-KW-1048/);
console.log('PASS: HORECA order sheet, existing quantity binding and precise live weight summary.');
