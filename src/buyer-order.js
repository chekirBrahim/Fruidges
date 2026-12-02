import { strToU8, zipSync } from 'fflate';

const translations = {
  en: {
    title: 'Purchase order draft',
    ref: 'Draft reference',
    date: 'Prepared',
    buyer: 'Buyer',
    buyerMissing: 'Buyer organization name unavailable',
    seller: 'Seller',
    sellerMissing: 'Seller organization name unavailable',
    status: 'DRAFT — NOT SUBMITTED — NON-CONTRACTUAL',
    product: 'Product',
    origin: 'Origin',
    packaging: 'Packaging',
    quantity: 'Quantity',
    weight: 'Net weight',
    term: 'Price term / destination',
    unitPrice: 'Price / carton',
    pricePerKg: 'Price / kg',
    lineTotal: 'Line total',
    totals: 'Totals by currency',
    conditions: 'CIF is not a final landed cost. Taxes and local delivery are not included unless separately agreed.',
    draftNote: 'This document is a local draft only. It has not been submitted to Fruidges or any supplier. Prices and stock may change.',
    moreLines: 'More details are in the document you can download separately.',
    shareTitle: 'Fruidges purchase draft',
    cartons: 'cartons',
    kgPerCarton: 'kg / carton',
    kgTotal: 'kg total',
    noConversion: 'Not available'
  },
  ar: {
    title: 'مسودة طلب شراء',
    ref: 'مرجع المسودة',
    date: 'تاريخ الإعداد',
    buyer: 'المشتري',
    buyerMissing: 'اسم شركة المشتري غير متاح',
    seller: 'البائع',
    sellerMissing: 'اسم مؤسسة البائع غير متاح',
    status: 'مسودة — غير مرسلة — غير ملزمة',
    product: 'المنتج',
    origin: 'المنشأ',
    packaging: 'التعبئة',
    quantity: 'الكمية',
    weight: 'الوزن الصافي',
    term: 'شرط السعر / الوجهة',
    unitPrice: 'السعر / كرتون',
    pricePerKg: 'السعر / كغ',
    lineTotal: 'إجمالي السطر',
    totals: 'الإجماليات حسب العملة',
    conditions: 'سعر CIF لا يمثل التكلفة النهائية الواصلة. الضرائب والتوصيل المحلي غير مشمولين ما لم يتم الاتفاق عليهما منفصلين.',
    draftNote: 'هذه مسودة محلية فقط. لم تُرسل إلى Fruidges أو أي مورد. قد تتغير الأسعار والمخزونات.',
    moreLines: 'تظهر بقية التفاصيل في المستند الذي يمكنك تنزيله بشكل منفصل.',
    shareTitle: 'مسودة شراء من Fruidges',
    cartons: 'كراتين',
    kgPerCarton: 'كغ / كرتون',
    kgTotal: 'كغ إجمالي',
    noConversion: 'غير متاح'
  }
};

function labels(order) {
  return translations[order.language === 'ar' ? 'ar' : 'en'];
}

function htmlEscape(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

function xmlEscape(value) {
  return htmlEscape(value);
}

function orderRows(order, t) {
  return order.lines.map(line => ({
    product: `${line.nameEn} / ${line.nameAr}`,
    seller: line.sellerName || t.sellerMissing,
    origin: line.origin,
    packaging: line.packaging,
    quantity: `${line.cartons} ${t.cartons}`,
    weight: `${line.netWeightKg} ${t.kgPerCarton} · ${line.totalWeightKg} ${t.kgTotal}`,
    term: line.priceDestination ? `${line.priceTerm} · ${line.priceDestination}` : line.priceTerm,
    unitPrice: line.unitPrice,
    pricePerKg: line.pricePerKg || t.noConversion,
    lineTotal: line.lineTotal
  }));
}

function sellerNames(order, t) {
  const names=Array.isArray(order.sellerNames)?order.sellerNames.filter(name=>String(name||'').trim()):[];
  if(names.length)return [...new Set(names)].join(' · ');
  const lineNames=order.lines.map(line=>String(line.sellerName||'').trim()).filter(Boolean);
  return lineNames.length?[...new Set(lineNames)].join(' · '):t.sellerMissing;
}

function requireOrder(order) {
  if (!order || !Array.isArray(order.lines) || !order.lines.length ||
      !Array.isArray(order.totals) || !order.reference || !order.date) {
    throw new TypeError('A complete buyer order draft is required.');
  }
}

export function buyerOrderPrintHtml(order) {
  requireOrder(order);
  const t = labels(order);
  const hasSeller=order.lines.some(line=>String(line.sellerName||'').trim());
  const headers=hasSeller
    ?[t.product,t.seller,t.origin,t.packaging,t.quantity,t.weight,t.term,t.unitPrice,t.pricePerKg,t.lineTotal]
    :[t.product,t.origin,t.packaging,t.quantity,t.weight,t.term,t.unitPrice,t.pricePerKg,t.lineTotal];
  const rows = orderRows(order, t);
  const table = `<table class="order-table${hasSeller?' has-seller':''}"><thead><tr>${headers.map(value => `<th>${htmlEscape(value)}</th>`).join('')}</tr></thead><tbody>${rows.map((row, index) => {
    const line = order.lines[index];
    const product=`<td class="order-product"><strong>${htmlEscape(line.nameEn)}</strong><span class="order-arabic" lang="ar" dir="rtl">${htmlEscape(line.nameAr)}</span><small dir="ltr">${htmlEscape(line.sku)}</small></td>`;
    const cells=[...(hasSeller?[row.seller]:[]),row.origin,row.packaging,row.quantity,row.weight,row.term,row.unitPrice,row.pricePerKg,row.lineTotal]
      .map((value,index)=>`<td${index>=headers.length-4?' class="order-money"':''}>${htmlEscape(value)}</td>`).join('');
    return `<tr>${product}${cells}</tr>`;
  }).join('')}</tbody></table>`;
  const dir = order.language === 'ar' ? 'rtl' : 'ltr';
  const buyerName=order.buyerName||t.buyerMissing;
  const totals=order.totals.map(item=>`<div class="order-total"><strong>${htmlEscape(item.amount)}</strong></div>`).join('');
  const logo=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"></path><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"></path></svg>`;
  return `<!doctype html><html lang="${order.language==='ar'?'ar':'en'}" dir="${dir}"><head><meta charset="utf-8"><title>${htmlEscape(t.title)} ${htmlEscape(order.reference)}</title><style>body{margin:0;background:#fff}${orderDocumentStyles()}</style></head><body><main class="buyer-order-document" lang="${order.language==='ar'?'ar':'en'}" dir="${dir}">
    <header class="order-header"><div class="order-brand"><span class="order-brand-mark">${logo}</span><div><strong class="order-brand-name">Fruidges</strong><span class="order-brand-subtitle">B2B PRODUCE EXCHANGE</span></div></div>
      <div class="order-title"><h1>${htmlEscape(t.title)}</h1></div>
      <div class="order-status">${htmlEscape(t.status)}</div></header>
    <section class="order-meta"><div class="order-meta-card"><span>${htmlEscape(t.ref)}</span><strong dir="ltr">${htmlEscape(order.reference)}</strong></div>
      <div class="order-meta-card"><span>${htmlEscape(t.date)}</span><strong>${htmlEscape(order.date)}</strong></div></section>
    <section class="order-parties"><div class="order-party"><span>${htmlEscape(t.buyer)}</span><strong>${htmlEscape(buyerName)}</strong></div>
      <div class="order-party"><span>${htmlEscape(t.seller)}</span><strong>${htmlEscape(sellerNames(order,t))}</strong></div></section>
    ${table}<section class="order-bottom"><div class="order-notes"><p>${htmlEscape(t.conditions)}</p><p>${htmlEscape(t.draftNote)}</p></div>
      <div class="order-totals"><h2>${htmlEscape(t.totals)}</h2>${totals}</div></section>
  </main></body></html>`;
}

function orderDocumentStyles() {
  return `
    .buyer-order-document,.buyer-order-document *{all:revert;box-sizing:border-box}
    .buyer-order-document{color:#18382a;font:10px/1.45 Arial,"Noto Sans Arabic",sans-serif}
    main.buyer-order-document:not(.wide){display:block;width:100%;max-width:281mm;margin:0 auto;padding:8mm;background:#fff}
    .buyer-order-document .order-header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:0 0 12px;border-bottom:2px solid #0b6623}
    .buyer-order-document .order-brand{display:flex;align-items:center;gap:10px;min-width:0}
    .buyer-order-document .order-brand-mark{display:grid;place-items:center;width:42px;height:42px;flex:none;border-radius:12px;background:#0b6623;color:#fde68a}
    .buyer-order-document .order-brand-mark svg{width:26px;height:26px}
    .buyer-order-document .order-brand-name{display:block;color:#0b6623;font-size:19px;font-weight:800;letter-spacing:-.3px}
    .buyer-order-document .order-brand-subtitle{display:block;margin-top:2px;color:#687b6d;font-size:8px;font-weight:700;letter-spacing:.8px}
    .buyer-order-document .order-title{text-align:center}
    .buyer-order-document .order-title h1{margin:0;color:#173b2d;font-size:18px}
    .buyer-order-document .order-status{max-width:175px;padding:7px 9px;border:1px solid #e8cf81;border-radius:8px;background:#fff8df;color:#604c12;font-size:8px;font-weight:800;text-align:center}
    .buyer-order-document .order-meta{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:10px 0}
    .buyer-order-document .order-meta-card,.buyer-order-document .order-party{min-width:0;padding:8px 10px;border:1px solid #dfe9e1;border-radius:8px;background:#fbfdfb}
    .buyer-order-document .order-meta-card span,.buyer-order-document .order-party span{display:block;margin-bottom:3px;color:#66786b;font-size:8px;font-weight:700;letter-spacing:.4px;text-transform:uppercase}
    .buyer-order-document .order-meta-card strong,.buyer-order-document .order-party strong{display:block;color:#18382a;font-size:10px;overflow-wrap:anywhere}
    .buyer-order-document .order-parties{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 12px}
    .buyer-order-document .order-party{border-inline-start:3px solid #168044;background:#f6fbf7}
    .buyer-order-document .order-table{width:100%;border-collapse:collapse;table-layout:fixed}
    .buyer-order-document .order-table th{padding:7px 5px;background:#eaf4ed;color:#365745;font-size:8px;font-weight:800;text-align:start;vertical-align:middle;border:1px solid #d4e2d7;overflow-wrap:anywhere}
    .buyer-order-document .order-table td{padding:7px 5px;color:#273d30;font-size:8.5px;text-align:start;vertical-align:top;border:1px solid #dfe8e1;overflow-wrap:anywhere}
    .buyer-order-document .order-table tbody tr:nth-child(even){background:#f8fbf8}
    .buyer-order-document .order-table tr{break-inside:avoid;page-break-inside:avoid}
    .buyer-order-document .order-table:not(.has-seller) th:nth-child(1){width:22%}
    .buyer-order-document .order-table:not(.has-seller) th:nth-child(2){width:8%}
    .buyer-order-document .order-table:not(.has-seller) th:nth-child(3){width:10%}
    .buyer-order-document .order-table:not(.has-seller) th:nth-child(4){width:7%}
    .buyer-order-document .order-table:not(.has-seller) th:nth-child(5){width:12%}
    .buyer-order-document .order-table:not(.has-seller) th:nth-child(6){width:13%}
    .buyer-order-document .order-table:not(.has-seller) th:nth-child(7){width:10%}
    .buyer-order-document .order-table:not(.has-seller) th:nth-child(8){width:9%}
    .buyer-order-document .order-table:not(.has-seller) th:nth-child(9){width:9%}
    .buyer-order-document .order-table.has-seller th:nth-child(1){width:19%}
    .buyer-order-document .order-table.has-seller th:nth-child(2){width:11%}
    .buyer-order-document .order-table.has-seller th:nth-child(3){width:7%}
    .buyer-order-document .order-table.has-seller th:nth-child(4){width:7%}
    .buyer-order-document .order-table.has-seller th:nth-child(5){width:6%}
    .buyer-order-document .order-table.has-seller th:nth-child(6){width:9%}
    .buyer-order-document .order-table.has-seller th:nth-child(7){width:12%}
    .buyer-order-document .order-table.has-seller th:nth-child(8){width:9%}
    .buyer-order-document .order-table.has-seller th:nth-child(9){width:9%}
    .buyer-order-document .order-table.has-seller th:nth-child(10){width:11%}
    .buyer-order-document .order-product strong{display:block;font-size:9px}
    .buyer-order-document .order-product .order-arabic{display:block;margin-top:2px;font-size:9px}
    .buyer-order-document .order-product small{display:block;margin-top:3px;color:#66786b;font-size:7.5px}
    .buyer-order-document .order-money{white-space:nowrap;direction:ltr}
    .buyer-order-document .order-bottom{display:grid;grid-template-columns:1fr auto;gap:12px;align-items:start;margin-top:12px}
    .buyer-order-document .order-notes{color:#5d6e62;font-size:8px;line-height:1.55}
    .buyer-order-document .order-notes p{margin:4px 0}
    .buyer-order-document .order-totals{min-width:155px;padding:9px 11px;border:1px solid #cfe2d4;border-radius:8px;background:#f2f8f3}
    .buyer-order-document .order-totals h2{margin:0 0 5px;color:#365745;font-size:9px}
    .buyer-order-document .order-total{display:flex;justify-content:flex-end;gap:18px;padding:3px 0;border-top:1px solid #dce9df;font-size:9px}
    .buyer-order-document .order-total strong{white-space:nowrap;direction:ltr;color:#0b6623}
    @media print{.buyer-order-document{width:100%;margin:0 auto}}
  `;
}

export async function createBuyerOrderPdf(order) {
    requireOrder(order);
    if (typeof document === 'undefined' || typeof DOMParser === 'undefined') {
      throw new Error('PDF generation requires a browser document.');
    }
    const module = await import('html2pdf.js');
    const html2pdf = module.default || module;
    const parsed = new DOMParser().parseFromString(buyerOrderPrintHtml(order),'text/html');
    const capture = document.createElement('div');
    capture.className = 'buyer-pdf-capture';
    capture.setAttribute('lang',order.language==='ar'?'ar':'en');
    capture.setAttribute('dir',order.language==='ar'?'rtl':'ltr');
    capture.innerHTML = parsed.body.innerHTML;
    const style = document.createElement('style');
    style.textContent = `${orderDocumentStyles()}.buyer-pdf-capture{box-sizing:border-box;width:281mm;margin:0;padding:0;background:#fff}.buyer-pdf-capture .buyer-order-document{width:100%;margin:0;padding:8mm}`;
    document.head.appendChild(style);
    document.body.appendChild(capture);
    try {
      const blob = await html2pdf().set({
        margin:8,
        image:{type:'jpeg',quality:0.98},
        html2canvas:{scale:2,backgroundColor:'#fff',useCORS:false,scrollY:0},
        jsPDF:{unit:'mm',format:'a4',orientation:'landscape'},
        pagebreak:{mode:['css','legacy'],avoid:['tr']}
      }).from(capture).outputPdf('blob');
      if (!(blob instanceof Blob) || blob.type !== 'application/pdf' || blob.size === 0) {
        throw new Error('PDF generation returned an invalid file.');
      }
      return blob;
    } finally {
      capture.remove();
      style.remove();
    }
}

function wordParagraph(value, { bold = false, rtl = false, size = 22 } = {}) {
  const runProperties = `<w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>${bold ? '<w:b/>' : ''}<w:sz w:val="${size}"/><w:szCs w:val="${size}"/></w:rPr>`;
  const text = String(value ?? '').split('\n').map((part, index) =>
    `${index ? '<w:br/>' : ''}<w:t xml:space="preserve">${xmlEscape(part)}</w:t>`).join('');
  return `<w:p><w:pPr>${rtl ? '<w:bidi/>' : ''}</w:pPr><w:r>${runProperties}${text}</w:r></w:p>`;
}

function wordCell(value, { header = false, rtl = false } = {}) {
  return `<w:tc><w:tcPr><w:tcW w:w="1350" w:type="dxa"/></w:tcPr>${wordParagraph(value,{bold:header,rtl,size:header?18:16})}</w:tc>`;
}

function wordTable(headers, rows, { rtl = false } = {}) {
  const borders = '<w:tblBorders><w:top w:val="single" w:sz="4" w:color="9DB4A4"/><w:left w:val="single" w:sz="4" w:color="9DB4A4"/><w:bottom w:val="single" w:sz="4" w:color="9DB4A4"/><w:right w:val="single" w:sz="4" w:color="9DB4A4"/><w:insideH w:val="single" w:sz="4" w:color="9DB4A4"/><w:insideV w:val="single" w:sz="4" w:color="9DB4A4"/></w:tblBorders>';
  const row = (values, header = false) => `<w:tr>${values.map(value => wordCell(value,{header,rtl})).join('')}</w:tr>`;
  return `<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/>${rtl?'<w:bidiVisual/>':''}${borders}</w:tblPr><w:tblGrid>${headers.map(() => '<w:gridCol w:w="1350"/>').join('')}</w:tblGrid>${row(headers,true)}${rows.map(values => row(values)).join('')}</w:tbl>`;
}

export function createBuyerOrderDocx(order) {
  requireOrder(order);
  const t = labels(order);
  const rtl = order.language === 'ar';
  const hasSeller=order.lines.some(line=>String(line.sellerName||'').trim());
  const headers=hasSeller
    ?[t.product,t.seller,t.origin,t.packaging,t.quantity,t.weight,t.term,t.unitPrice,t.pricePerKg,t.lineTotal]
    :[t.product,t.origin,t.packaging,t.quantity,t.weight,t.term,t.unitPrice,t.pricePerKg,t.lineTotal];
  const rows = orderRows(order,t).map((row,index) => {
    const line = order.lines[index];
    return [`${line.nameEn} / ${line.nameAr}\n${line.sku}`,...(hasSeller?[row.seller]:[]),row.origin,row.packaging,row.quantity,row.weight,row.term,row.unitPrice,row.pricePerKg,row.lineTotal];
  });
  const totals = order.totals.map(item => `${item.amount}`);
  const body = [
    wordParagraph('Fruidges',{bold:true,size:32}),
    wordParagraph(t.title,{bold:true,size:28,rtl}),
    wordParagraph(`${t.ref}: ${order.reference}`),
    wordParagraph(`${t.date}: ${order.date}`),
    wordParagraph(`${t.buyer}: ${order.buyerName||t.buyerMissing}`),
    wordParagraph(`${t.seller}: ${sellerNames(order,t)}`),
    wordParagraph(t.status,{bold:true,rtl}),
    wordTable(headers,rows,{rtl}),
    wordParagraph(t.totals,{bold:true,rtl}),
    ...totals.map(total => wordParagraph(total)),
    wordParagraph(t.conditions,{rtl}),
    wordParagraph(t.draftNote,{rtl}),
    '<w:sectPr><w:pgSz w:w="15840" w:h="12240" w:orient="landscape"/><w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720"/></w:sectPr>'
  ].join('');
  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`;
  const contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>';
  const relationships = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>';
  return zipSync({
    '[Content_Types].xml': strToU8(contentTypes),
    '_rels/.rels': strToU8(relationships),
    'word/document.xml': strToU8(documentXml)
  },{level:6});
}

export function buyerWhatsAppText(order) {
  requireOrder(order);
  const t = labels(order);
  const shownLines = order.lines.slice(0,20).map(line =>
    `${line.nameEn} / ${line.nameAr} — ${line.cartons} ${t.cartons} — ${line.lineTotal}`);
  const remaining = order.lines.length - shownLines.length;
  return [
    `${t.shareTitle} — ${order.reference}`,
    order.date,
    ...shownLines,
    ...(remaining > 0 ? [`${remaining} additional line(s). ${t.moreLines}`] : []),
    `${t.totals}: ${order.totals.map(item => item.amount).join(' · ')}`,
    t.status,
    t.draftNote
  ].join('\n');
}
