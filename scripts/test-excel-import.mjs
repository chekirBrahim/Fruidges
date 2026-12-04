import assert from 'node:assert/strict';
import {DOMParser} from '@xmldom/xmldom';
import {zipSync,strToU8} from 'fflate';
import {readOrderWorkbook,prepareProducts,mountExcelImport} from '../src/excel-import.js';
import {formatMoney,formatConverted,fxFields} from '../src/catalog-format.js';
globalThis.DOMParser=DOMParser;
const headers={C:'Category',D:'Photos',E:'Product',F:'Arabic desgnation',G:'Size/pack',H:'Net box Weight (Kg)',I:'Price CIF KWI (USD/BOX)',J:'Landed Cost (KD/Box)',K:'Landed Cost (KD/Kg)',L:'Order Box',M:'Order weight',N:'Amount (USD)'};
const cell=(col,row,text)=>`<c r="${col}${row}" t="inlineStr"><is><t>${text}</t></is></c>`;
const sheet=`<worksheet><sheetData><row r="5">${Object.entries(headers).map(([c,v])=>cell(c,5,v)).join('')}</row><row r="6">${Object.entries({C:'Fruit',E:'Apple',F:'تفاح',G:'Box',H:'5',I:'85',J:'999999',K:'999999',L:'99999',M:'admin',N:'danger'}).map(([c,v])=>cell(c,6,v)).join('')}</row></sheetData></worksheet>`;
const rows=readOrderWorkbook(zipSync({'xl/worksheets/sheet1.xml':strToU8(sheet)}));
assert.equal(rows.length,1);assert.equal(rows[0].currency,'USD');assert.equal(rows[0].price_destination,'KWI');
assert.doesNotMatch(JSON.stringify(rows[0]),/999999|99999|admin|danger/);
const prefixedSheet=sheet.replace(/<(\/?)(worksheet|sheetData|row|c|is|t)\b/g,'<$1x:$2')
 .replace('<x:worksheet>','<x:worksheet xmlns:x="http://schemas.openxmlformats.org/spreadsheetml/2006/main">');
assert.equal(readOrderWorkbook(zipSync({'xl/worksheets/sheet1.xml':strToU8(prefixedSheet)})).length,1,
 'Excel XML namespaces with a prefix are parsed, while excluded headers remain unmapped');
const owner={id:'organization-a',channel:'source'};
const mountImport=(audience=[],language='en',options={})=>{
 const elements=new Map();
 const host={innerHTML:'',isConnected:true,querySelector(selector){
  if(!elements.has(selector))elements.set(selector,{addEventListener(){},hidden:false});
  return elements.get(selector);
 }};
 mountExcelImport(host,{},language,[owner],()=>true,()=>{},audience,options);
 return host;
};
const englishUpload=mountImport().innerHTML;
const countryCodes=[...englishUpload.matchAll(/<option value="([A-Z]{2})">/g)].map(match=>match[1]);
assert.equal(countryCodes.length,249,'the origin selector lists every ISO 3166-1 alpha-2 country code');
assert.equal(new Set(countryCodes).size,249,'the country selector has no duplicate codes');
assert.match(englishUpload,/<option value="FR">🇫🇷 France \(FR\)<\/option>/,
 'the selector shows a flag, localized country name and stored code');
assert.match(mountImport([],'ar').innerHTML,/<option value="TN">🇹🇳 تونس \(TN\)<\/option>/,
 'the country selector localizes its options in Arabic');
assert.match(englishUpload,/<select name="origin" required>/,
 'origin is selected from a required country list');
assert.doesNotMatch(englishUpload,/<input name="origin"/,
 'origin is no longer entered as free text');
assert.match(mountImport(['importer','horeca']).innerHTML,/name="audience" value="horeca"/,
 'admin Excel imports expose audience choices');
assert.match(mountImport().innerHTML,/<summary>Upload Excel<\/summary>/,
 'the upload action is explicit in the seller workspace');
assert.match(mountImport().innerHTML,/^<details class="excel-import"><summary>Upload Excel<\/summary>/,
 'the supplier upload matches the importer button-and-form interaction');
assert.match(mountImport().innerHTML,/name="file" type="file"/,
 'the file chooser is available after opening the upload panel');
assert.doesNotMatch(mountImport([],'en',{stockAtImport:0}).innerHTML,/data-stock=/,
 'Admin Control direct imports do not ask for per-row stock');
assert.match(mountImport([],'en',{stockAtImport:0}).innerHTML,/Direct import creates drafts with 0 cartons available/,
 'the direct-import stock default is disclosed before upload');
assert.match(mountImport([],'ar',{stockAtImport:0}).innerHTML,/مخزون 0 كرتون/,
 'the direct-import stock default is disclosed in Arabic');
assert.match(mountImport([],'ar').innerHTML,/<summary>رفع ملف Excel<\/summary>/,
 'the upload action is localized in Arabic');
assert.doesNotMatch(mountImport().innerHTML,/name="audience"/,'non-admin Excel imports retain default routing');
const readyRows=rows.map(row=>({...row,stock_cartons:'7'}));
const products=await prepareProducts(readyRows,owner,'AU');
assert.equal(products[0].stock_cartons,7);assert.equal(products[0].price_per_carton,'85');assert.equal(products[0].status,'draft');
assert.equal(products[0].price_destination,'KWI');
assert.equal(products[0].photo_status,'missing');
const zeroStockProducts=await prepareProducts(readyRows.map(row=>({...row,stock_cartons:'0'})),owner,'AU');
assert.equal(zeroStockProducts[0].stock_cartons,0,'direct Admin Control drafts can be safely created with no available stock');
const directedProducts=await prepareProducts(readyRows,owner,'AU',['horeca','importer','horeca']);
assert.deepEqual(directedProducts[0].audience_roles,['importer','horeca']);
assert.equal(directedProducts[0].audience_override,true,'admin imports can carry an explicit audience override');
await assert.rejects(()=>prepareProducts(readyRows,owner,'AU',[]),/invalid_audience/);
await assert.rejects(()=>prepareProducts(readyRows,owner,'AU',['admin']),/invalid_audience/);
await assert.rejects(()=>prepareProducts(readyRows.map(row=>({...row,currency:'AUD'})),owner,'AU'),/currency:AUD/);
assert.equal((await prepareProducts(readyRows,owner,'AU'))[0].sku,products[0].sku);
await assert.rejects(()=>prepareProducts([...readyRows,...readyRows],owner,'AU'),/duplicate/);
await assert.rejects(()=>prepareProducts(readyRows,null,'AU'),/settings/);
await assert.rejects(()=>prepareProducts([{...readyRows[0],stock_cartons:''}],owner,'AU'),/row:6/);
await assert.rejects(()=>prepareProducts([{...readyRows[0],stock_cartons:'1.5'}],owner,'AU'),/row:6/);
await assert.rejects(()=>prepareProducts([{...readyRows[0],stock_cartons:'-1'}],owner,'AU'),/row:6/);
assert.equal(formatMoney('85','AUD'),'AUD 85.00');
assert.equal(formatMoney('85','JPY'),'JPY 85');
assert.equal(formatConverted('85','0.65','USD'),'USD 55.25');
assert.equal(formatConverted('85','0.2','KWD'),'KWD 17.000');
assert.equal(formatConverted('1.0001','1','USD'),'USD 1.00');
assert.throws(()=>fxFields({get:k=>({fx_usd:'0.5',fx_kwd:'0.3',fx_date:'2026-11-20',fx_source:'test'})[k]},'USD'));
console.log('PASS: XLSX mapping, excluded order columns, USD/KWD validation, stable SKU, duplicate/owner/per-row stock validation and exact FX.');
