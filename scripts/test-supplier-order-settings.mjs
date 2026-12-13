import assert from 'node:assert/strict';
import {
  formatKuwaitDateTime,
  parseSupplierOrderSettings,
  toKuwaitDateTimeInput
} from '../src/supplier-order-settings.js';

const settings=parseSupplierOrderSettings(new Map([
  ['minimum_order_quantity_cartons','24'],
  ['minimum_order_pallets','2'],
  ['pre_order_cutoff_at','2026-12-10T10:30'],
  ['kuwait_arrival_eta','2026-12-11T12:00'],
  ['cold_chain_flight_uld_reference','QR-ULD-42']
]));
assert.deepEqual(settings,{
  minimum_order_quantity_cartons:24,
  minimum_order_pallets:2,
  pre_order_cutoff_at:'2026-12-10T07:30:00.000Z',
  kuwait_arrival_eta:'2026-12-11T09:00:00.000Z',
  cold_chain_flight_uld_reference:'QR-ULD-42'
});
assert.equal(toKuwaitDateTimeInput(settings.pre_order_cutoff_at),'2026-12-10T10:30',
  'saved UTC timestamps are restored to the Kuwait local-time form value');
assert.match(formatKuwaitDateTime(settings.kuwait_arrival_eta,'en'),/11.*2026.*12:00/,
  'importer display formats arrival time in Kuwait time');
assert.equal(parseSupplierOrderSettings(new Map([
  ['minimum_order_quantity_cartons','1.5'],
  ['minimum_order_pallets',''],
  ['pre_order_cutoff_at',''],
  ['kuwait_arrival_eta',''],
  ['cold_chain_flight_uld_reference','']
])),null,'fractional minimum cartons are rejected');
assert.equal(parseSupplierOrderSettings(new Map([
  ['minimum_order_quantity_cartons',''],
  ['minimum_order_pallets',''],
  ['pre_order_cutoff_at','2026-02-31T12:00'],
  ['kuwait_arrival_eta',''],
  ['cold_chain_flight_uld_reference','']
])),null,'nonexistent calendar dates are rejected');
assert.equal(parseSupplierOrderSettings(new Map([
  ['minimum_order_quantity_cartons',''],
  ['minimum_order_pallets',''],
  ['pre_order_cutoff_at',''],
  ['kuwait_arrival_eta',''],
  ['cold_chain_flight_uld_reference','x'.repeat(161)]
])),null,'flight references longer than the database limit are rejected');
console.log('PASS: supplier settings validation and Kuwait-local schedule round-trip.');
