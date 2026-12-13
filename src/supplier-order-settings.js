const KUWAIT_TIME_ZONE = 'Asia/Kuwait';
const KUWAIT_UTC_OFFSET = '+03:00';

function kuwaitDateTimeParts(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone:KUWAIT_TIME_ZONE,
    year:'numeric',
    month:'2-digit',
    day:'2-digit',
    hour:'2-digit',
    minute:'2-digit',
    hourCycle:'h23'
  }).formatToParts(date);
  return Object.fromEntries(parts.filter(part => part.type !== 'literal').map(part => [part.type,part.value]));
}

export function toKuwaitDateTimeInput(value) {
  if (!value) return '';
  const parts = kuwaitDateTimeParts(value);
  return parts ? `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}` : '';
}

function parseKuwaitDateTimeInput(value) {
  const raw = String(value || '').trim();
  if (!raw) return {valid:true,value:null};
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)) return {valid:false,value:null};
  const date = new Date(`${raw}:00${KUWAIT_UTC_OFFSET}`);
  if (!Number.isFinite(date.getTime()) || toKuwaitDateTimeInput(date) !== raw) {
    return {valid:false,value:null};
  }
  return {valid:true,value:date.toISOString()};
}

export function formatKuwaitDateTime(value, language='en') {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  return new Intl.DateTimeFormat(language === 'ar' ? 'ar' : 'en-GB', {
    timeZone:KUWAIT_TIME_ZONE,
    dateStyle:'medium',
    timeStyle:'short'
  }).format(date);
}

export function parseSupplierOrderSettings(values) {
  const parseInteger = name => {
    const raw = String(values.get(name) || '').trim();
    if (!raw) return null;
    if (!/^[1-9]\d*$/.test(raw)) return NaN;
    const number = Number(raw);
    return Number.isSafeInteger(number) && number <= 2147483647 ? number : NaN;
  };
  const cutoff = parseKuwaitDateTimeInput(values.get('pre_order_cutoff_at'));
  const arrival = parseKuwaitDateTimeInput(values.get('kuwait_arrival_eta'));
  const reference = String(values.get('cold_chain_flight_uld_reference') || '').trim();
  const quantity = parseInteger('minimum_order_quantity_cartons');
  const pallets = parseInteger('minimum_order_pallets');
  if (!cutoff.valid || !arrival.valid || Number.isNaN(quantity) || Number.isNaN(pallets) ||
      reference.length > 160) return null;
  return {
    minimum_order_quantity_cartons:quantity,
    minimum_order_pallets:pallets,
    pre_order_cutoff_at:cutoff.value,
    kuwait_arrival_eta:arrival.value,
    cold_chain_flight_uld_reference:reference || null
  };
}
