import assert from 'node:assert/strict';
import { DOMParser } from '@xmldom/xmldom';
import { strFromU8, unzipSync } from 'fflate';
import { buyerOrderPrintHtml, buyerWhatsAppText, createBuyerOrderDocx, createBuyerOrderPdf } from '../src/buyer-order.js';

const order = {
  reference:'DRAFT-123',
  date:'20 Nov 2026',
  language:'en',
  lines:[{
    sku:'FR-1',
    nameEn:'Apples & <pears>',
    nameAr:'تفاح',
    origin:'🇹🇳 Tunisia',
    packaging:'Carton',
    cartons:2,
    netWeightKg:'10.000',
    totalWeightKg:'20.000',
    priceTerm:'CIF',
    priceDestination:'Kuwait',
    currency:'USD',
    unitPrice:'USD 12.50',
    pricePerKg:'USD 1.25 / kg',
    lineTotal:'USD 25.00'
  }],
  totals:[{currency:'USD',amount:'USD 25.00'}]
};

const docx = createBuyerOrderDocx(order);
const files = unzipSync(docx);
assert.ok(files['[Content_Types].xml']);
assert.ok(files['_rels/.rels']);
assert.ok(files['word/document.xml']);
const xml = strFromU8(files['word/document.xml']);
const parsed = new DOMParser({onError(level,message){if(level==='error'||level==='fatalError')throw Error(message);}})
  .parseFromString(xml,'application/xml');
assert.equal(parsed.getElementsByTagName('parsererror').length,0,'Word document XML must parse');
assert.match(xml,/Purchase order draft/);
assert.match(xml,/Apples &amp; &lt;pears&gt;/);
assert.match(xml,/USD 25\.00/);
assert.match(xml,/DRAFT — NOT SUBMITTED — NON-CONTRACTUAL/);
assert.match(xml,/Taxes and local delivery are not included/);

const html = buyerOrderPrintHtml(order);
assert.match(html,/lang="en" dir="ltr"/);
assert.match(html,/CIF · Kuwait/);
assert.match(html,/USD 25\.00/);
assert.match(html,/USD 1\.25 \/ kg/,'the order table shows the calculated price per kilogram');
const namedBuyerHtml=buyerOrderPrintHtml({...order,buyerName:'Importer & Co'});
assert.match(namedBuyerHtml,/Importer &amp; Co/,'the PDF source identifies the selected buyer organization safely');
const namedBuyerDocx=strFromU8(unzipSync(createBuyerOrderDocx({...order,buyerName:'Importer & Co'}))['word/document.xml']);
assert.match(namedBuyerDocx,/Importer &amp; Co/,'the Word draft identifies the selected buyer organization safely');

const multiSellerOrder={
  ...order,
  buyerName:'Importer & Co',
  lines:[
    {...order.lines[0],sellerName:'Seller & One'},
    {...order.lines[0],sku:'FR-2',nameEn:'Pears',sellerName:'Seller Two'}
  ],
  sellerNames:['Seller & One','Seller Two']
};
const multiSellerHtml=buyerOrderPrintHtml(multiSellerOrder);
assert.match(multiSellerHtml,/order-brand-mark[^>]*><svg/,'the printable order embeds the Fruidges mark without an external asset');
assert.match(multiSellerHtml,/Importer &amp; Co/,'the printable order names its buyer safely');
assert.match(multiSellerHtml,/Seller &amp; One/,'the printable order names its first seller safely');
assert.match(multiSellerHtml,/Seller Two/,'the printable order names every seller in a multi-supplier cart');
assert.match(multiSellerHtml,/class="order-table has-seller"/,'seller names appear as a dedicated table column');
assert.match(multiSellerHtml,/Price \/ kg/,'the multi-seller table retains the price-per-kilogram column');
const multiSellerXml=strFromU8(unzipSync(createBuyerOrderDocx(multiSellerOrder))['word/document.xml']);
assert.match(multiSellerXml,/Seller &amp; One/,'the Word order also identifies each seller');
assert.match(multiSellerXml,/Seller Two/);

const shareText = buyerWhatsAppText(order);
assert.match(shareText,/DRAFT-123/);
assert.match(shareText,/USD 25\.00/);
assert.match(shareText,/NOT SUBMITTED/);

const arabic = buyerOrderPrintHtml({...order,language:'ar'});
assert.match(arabic,/lang="ar" dir="rtl"/);
assert.match(arabic,/مسودة/);
assert.match(arabic,/السعر \/ كغ/,'Arabic purchase drafts translate the price-per-kilogram header');

assert.throws(()=>createBuyerOrderDocx({...order,lines:[]}),/complete buyer order draft/i);
assert.equal(typeof createBuyerOrderPdf,'function');
if(typeof document==='undefined')
  await assert.rejects(()=>createBuyerOrderPdf(order),/requires a browser document/i);
console.log('PASS: buyer draft Word/PDF hooks, printable output, WhatsApp share payload and Arabic RTL.');
