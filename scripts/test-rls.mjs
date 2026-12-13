import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
const db=new PGlite();
const id=n=>`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`;
try {
await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;
create schema storage; create table storage.buckets(id text primary key);
insert into storage.buckets values ('fruidges-product-images');
create table storage.objects(bucket_id text not null,name text not null);
alter table storage.objects enable row level security;
grant usage on schema storage to authenticated;
grant select,insert,delete on storage.objects to authenticated;`);
for(const file of ['01-access.sql','02-catalog.sql','03-isolation-DRAFT.sql','04-service-membership-read.sql'])
  await db.exec(await readFile(new URL('../supabase/'+file,import.meta.url),'utf8'));

await db.query('insert into auth.users values ($1)',[id(5)]);
await db.query('insert into public.fruidges_organizations(id,name) values ($1,$2)',[id(5),'Legacy wholesaler']);
await db.query("insert into public.fruidges_memberships(user_id,organization_id,role,status) values ($1,$1,'wholesaler','active')",[id(5)]);
await db.exec(await readFile(new URL('../supabase/06-buyer-wholesaler-role.sql',import.meta.url),'utf8'));
assert.equal((await db.query('select role from public.fruidges_memberships where user_id=$1',[id(5)])).rows[0].role,'buyer');
await db.exec(await readFile(new URL('../supabase/07-admin-organization-directory.sql',import.meta.url),'utf8'));
const currencyMigration=await readFile(new URL('../supabase/11-product-currencies.sql',import.meta.url),'utf8');
await db.exec(currencyMigration);
await db.exec(currencyMigration);

for(const [n,role] of [[1,'admin'],[2,'supplier'],[3,'supplier'],[4,'buyer'],[6,'restaurant']]) {
  await db.query('insert into auth.users values ($1)',[id(n)]);
  await db.query('insert into public.fruidges_organizations(id,name) values ($1,$2)',[id(n),'Company '+n]);
  await db.query("insert into public.fruidges_memberships(user_id,organization_id,role,status) values ($1,$1,$2,'active')",[id(n),role]);
}
const insert=`insert into public.fruidges_products(organization_id,sku,name_en,name_ar,origin_country,packaging,net_weight_kg,price_per_carton,currency,price_term,status,sales_channel) values ($1,$2,'Apple','تفاح','TN','Carton',10,20,'USD','FOB',$3,$4)`;
for(const [org,sku,status,channel] of [
  [2,'source','published','source'],[2,'source-draft','draft','source'],
  [3,'other','draft','source'],[5,'resale','published','resale'],
  [5,'resale-draft','draft','resale'],[4,'buyer-resale','published','resale'],
  [2,'legacy','published',null]
])
  await db.query(insert,[id(org),sku,status,channel]);
await assert.rejects(()=>db.query(
  `insert into public.fruidges_products(organization_id,sku,name_en,name_ar,origin_country,packaging,net_weight_kg,stock_cartons,price_per_carton,currency,price_term,status,sales_channel) values ($1,$2,'Apple','تفاح','TN','Carton',10,0,20,$3,'FOB','draft','source')`,
  [id(2),'unsupported-aud','AUD']
),'USD/KWD source-currency constraint must remain active');
await db.query("update public.fruidges_products set fx_usd=1,fx_kwd=0.31,fx_date='2026-11-20',fx_source='verified source' where sku='source'");
assert.match((await db.query("select fx_usd,fx_kwd,fx_source from public.fruidges_products where sku='source'")).rows[0].fx_kwd,/^0\.31(?:0+)?$/);
await assert.rejects(()=>db.query("update public.fruidges_products set fx_usd=0.9 where sku='source'"),'USD products must store a unit USD rate');
await db.query("update public.fruidges_products set photo_path=$1,photo_status='available' where sku='resale'",[id(5)+'/resale.jpg']);

async function as(n){
  await db.exec('reset role');
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id(n)]);
  await db.exec('set role authenticated');
}
async function skus(){
  return (await db.query('select sku from public.fruidges_products order by sku')).rows.map(x=>x.sku);
}

await as(4);
assert.deepEqual(await skus(),['buyer-resale','source']);
await assert.rejects(()=>db.query(insert,[id(4),'attack','published','source']));
assert.equal((await db.query("update public.fruidges_products set status='published' where sku='source-draft' returning id")).rows.length,0);
await db.query(insert,[id(4),'buyer-resale-draft','draft','resale']);
assert.equal((await db.query("update public.fruidges_products set status='published' where sku='buyer-resale-draft' and status='draft' returning status")).rows.length,1);
await assert.rejects(()=>db.query("update public.fruidges_products set sales_channel='source' where sku='buyer-resale-draft'"));
await db.query("insert into storage.objects(bucket_id,name) values ('fruidges-product-images',$1)",[id(4)+'/buyer.jpg']);
await assert.rejects(()=>db.query("insert into storage.objects(bucket_id,name) values ('fruidges-product-images',$1)",[id(5)+'/forbidden.jpg']));

await as(6);
assert.deepEqual(await skus(),['buyer-resale','buyer-resale-draft','resale']);
assert.deepEqual((await db.query('select name from storage.objects')).rows,[]);

await as(5);
assert.deepEqual(await skus(),['resale','resale-draft','source']);
await db.query(insert,[id(5),'buyer5-resale-draft','draft','resale']);
await assert.rejects(()=>db.query(insert,[id(5),'forged-source','draft','source']));
assert.equal((await db.query("update public.fruidges_products set status='published' where sku='buyer-resale-draft' and status='draft' returning status")).rows.length,0);
assert.equal((await db.query("update public.fruidges_products set status='published' where sku='buyer5-resale-draft' and status='draft' returning status")).rows.length,1);
assert.equal((await db.query("update public.fruidges_products set status='published' where sku='resale-draft' and status='draft' returning status")).rows.length,1);
await db.query("insert into storage.objects(bucket_id,name) values ('fruidges-product-images',$1)",[id(5)+'/resale.jpg']);

await as(6);
assert.deepEqual(await skus(),['buyer-resale','buyer-resale-draft','buyer5-resale-draft','resale','resale-draft']);
assert.deepEqual((await db.query('select name from storage.objects order by name')).rows,[{name:id(5)+'/resale.jpg'}]);

await as(2);
assert.deepEqual(await skus(),['legacy','source','source-draft']);
assert.equal((await db.query("update public.fruidges_products set status='published' where sku='source-draft' and status='draft' returning status")).rows.length,1);
assert.equal((await db.query("update public.fruidges_products set status='published' where sku='other' and status='draft' returning id")).rows.length,0);
assert.equal((await db.query("update public.fruidges_products set sku='stolen' where sku='other' returning id")).rows.length,0);
await assert.rejects(()=>db.query("update public.fruidges_products set organization_id=$1 where sku='source'",[id(3)]));
await assert.rejects(()=>db.query("update public.fruidges_products set sales_channel='resale' where sku='source'"));
await db.query("update public.fruidges_products set stock_cartons=5 where sku='source'");

await as(1);
assert.equal((await skus()).length,9);
await assert.rejects(()=>db.query('select public.fruidges_provision_membership($1,$2,$3,$4,null)',[id(1),id(7),'supplier','New']));
await db.exec('reset role');
await db.exec('set role service_role');
assert.equal((await db.query('select count(*)::int as count from public.fruidges_organizations')).rows[0].count,6,'Admin directory service can read organizations');
assert.equal((await db.query('select count(*)::int as count from public.fruidges_memberships')).rows[0].count,6,'Admin directory service can read memberships');
await db.query('select public.fruidges_set_organization_country($1,$2,$3)',[id(1),id(2),'TN']);
await db.exec('reset role');
assert.equal((await db.query('select country_code from public.fruidges_organizations where id=$1',[id(2)])).rows[0].country_code,'TN');
await db.exec('set role service_role');
await assert.rejects(()=>db.query('select public.fruidges_set_organization_country($1,$2,$3)',[id(2),id(3),'US']));
await assert.rejects(()=>db.query('select public.fruidges_set_organization_country($1,$2,$3)',[id(1),id(3),'TUN']));
await db.exec('reset role');
await as(1);
await assert.rejects(()=>db.query("update public.fruidges_organizations set country_code='US' where id=$1",[id(3)]),'Authenticated administrators must use the guarded country RPC');
await assert.rejects(()=>db.query('select public.fruidges_set_organization_country($1,$2,$3)',[id(1),id(3),'US']),'Authenticated administrators cannot invoke the service-only country RPC');
await db.exec('reset role');
await db.query("update public.fruidges_memberships set status='suspended' where user_id=$1",[id(2)]);
await as(2);
assert.deepEqual(await skus(),[]);
await db.exec('reset role');
for(const n of [7,8,9]) await db.query('insert into auth.users values ($1)',[id(n)]);
await db.exec('set role service_role');
assert.equal((await db.query('select role from public.fruidges_memberships where user_id=$1',[id(1)])).rows[0].role,'admin','Provisioning server can read the administrator membership');
await assert.rejects(()=>db.query("update public.fruidges_memberships set role='admin' where user_id=$1",[id(3)]),'Server lookup grant must not grant direct membership writes');
await assert.rejects(()=>db.query('select public.fruidges_provision_membership($1,$2,$3,$4,null)',[id(3),id(7),'supplier','Invalid']));
await assert.rejects(()=>db.query('select public.fruidges_provision_membership($1,$2,$3,$4,null)',[id(1),id(9),'wholesaler','Invalid']));
const provision=n=>db.query('select public.fruidges_provision_membership($1,$2,$3,$4,null) as organization',[id(1),id(n),'supplier','Business '+n]);
const a=(await provision(7)).rows[0].organization;
const b=(await provision(8)).rows[0].organization;
assert.notEqual(a,b);assert.notEqual(a,id(1));
await assert.rejects(()=>provision(7));
await db.exec('reset role');
assert.equal((await db.query('select count(*)::int as count from public.fruidges_organizations')).rows[0].count,8);
await db.exec(await readFile(new URL('../supabase/10-product-business-owner.sql',import.meta.url),'utf8'));
await as(1);
await assert.rejects(()=>db.query(insert,[id(1),'admin-owned','draft','source']));
await assert.rejects(()=>db.query(insert,[id(4),'wrong-owner-role','draft','source']));
await db.query(insert,[id(3),'supplier-linked','draft','source']);
await db.query(insert,[id(4),'buyer-linked','draft','resale']);
await assert.rejects(()=>db.query(insert,[id(2),'suspended-owner','draft','source']));
await db.query("insert into storage.objects values ('fruidges-product-images',$1)",[id(3)+'/admin-added.png']);
await assert.rejects(()=>db.query("insert into storage.objects values ('fruidges-product-images',$1)",[id(6)+'/restaurant.png']));
await db.exec('reset role;set role anon');
await assert.rejects(()=>skus());
await db.exec('reset role');
await db.exec(await readFile(new URL('../supabase/13-market-roles-and-visibility.sql',import.meta.url),'utf8'));
assert.equal((await db.query('select role from public.fruidges_memberships where user_id=$1',[id(4)])).rows[0].role,'importer');
assert.equal((await db.query('select role from public.fruidges_memberships where user_id=$1',[id(6)])).rows[0].role,'horeca');
await db.query('insert into public.fruidges_organizations(id,name) values($1,$2)',[id(9),'Distributor']);
await db.query("insert into public.fruidges_memberships(user_id,organization_id,role,status) values($1,$1,'distributor','active')",[id(9)]);
await db.query('insert into auth.users values($1)',[id(10)]);
await db.query('insert into public.fruidges_organizations(id,name) values($1,$2)',[id(10),'Other distributor']);
await db.query("insert into public.fruidges_memberships(user_id,organization_id,role,status) values($1,$1,'distributor','active')",[id(10)]);
await db.query(insert,[id(9),'distribution-offer','published','distribution']);
await as(6);assert.deepEqual(await skus(),['distribution-offer']);
await as(9);assert((await skus()).includes('resale'));assert(!(await skus()).includes('source'));
await as(4);assert((await skus()).includes('source'));assert(!(await skus()).includes('distribution-offer'));
await assert.rejects(()=>db.query("update public.fruidges_products set audience_roles=array['horeca'] where organization_id=$1",[id(4)]));
await assert.rejects(()=>db.query("select public.fruidges_admin_set_product_audience((select id from public.fruidges_products where sku='source'),array['horeca'])"));
await as(4);
await assert.rejects(()=>db.query(`insert into public.fruidges_products
 (organization_id,sku,name_en,name_ar,origin_country,packaging,net_weight_kg,stock_cartons,price_per_carton,currency,price_term,status,sales_channel,audience_roles,audience_override)
 values($1,'forged-audience','Apple','تفاح','TN','Carton',10,0,20,'USD','FOB','draft','resale',array['horeca'],true)`,[id(4)]));
await as(1);
await db.query(`insert into public.fruidges_products
 (organization_id,sku,name_en,name_ar,origin_country,packaging,net_weight_kg,stock_cartons,price_per_carton,currency,price_term,status,sales_channel,audience_roles,audience_override)
 values($1,'admin-multi-audience','Apple','تفاح','TN','Carton',10,0,20,'USD','FOB','published','distribution',array['importer','horeca'],true)`,[id(9)]);
await as(6);assert((await skus()).includes('admin-multi-audience'));
await as(4);assert((await skus()).includes('admin-multi-audience'));
await as(9);assert((await skus()).includes('admin-multi-audience'),'the selected owner retains access to its own product');
await as(10);assert(!(await skus()).includes('admin-multi-audience'),'other distributors are excluded unless selected as a recipient');
await as(1);await db.query("select public.fruidges_admin_set_product_audience((select id from public.fruidges_products where sku='source'),array['importer','horeca'])");
await as(6);assert((await skus()).includes('source'));
await as(9);assert(!(await skus()).includes('source'));
await as(1);await db.query("select public.fruidges_admin_set_product_audience((select id from public.fruidges_products where sku='source'),null)");
await as(6);assert(!(await skus()).includes('source'));

await db.exec('reset role');
await db.exec(await readFile(new URL('../supabase/14-order-workflow.sql',import.meta.url),'utf8'));
await db.exec(await readFile(new URL('../supabase/15-order-reservation-overlap-fix.sql',import.meta.url),'utf8'));
await db.exec(await readFile(new URL('../supabase/16-admin-control.sql',import.meta.url),'utf8'));
await db.exec(await readFile(new URL('../supabase/17-admin-created-organization-country.sql',import.meta.url),'utf8'));
await db.exec(await readFile(new URL('../supabase/18-supplier-order-minimums.sql',import.meta.url),'utf8'));
await db.exec(await readFile(new URL('../supabase/19-supplier-order-schedule.sql',import.meta.url),'utf8'));
await db.exec(await readFile(new URL('../supabase/20-product-indicators.sql',import.meta.url),'utf8'));
await db.exec('reset role');
await db.query("update public.fruidges_memberships set status='active' where user_id=$1",[id(2)]);
await as(2);
const savedIndicators=await db.query(
  `update public.fruidges_products
   set is_best_price=true,is_new_item=true
   where sku='source'
   returning is_best_price,is_new_item,is_price_down`
);
assert.deepEqual(savedIndicators.rows,[{is_best_price:true,is_new_item:true,is_price_down:false}],
  'the supplier can persist its own product indicators');
await as(4);
assert.deepEqual((await db.query(
  `select is_best_price,is_new_item,is_price_down
   from public.fruidges_products where sku='source'`
)).rows,[{is_best_price:true,is_new_item:true,is_price_down:false}],
'an importer can read persisted supplier indicators on a visible offer');
await assert.rejects(()=>db.query(
  `update public.fruidges_products set is_price_down=true where sku='buyer-resale'`
),/product_indicator_forbidden/,'an importer cannot change indicators even on its own products');
await db.exec('reset role');
await db.query("update public.fruidges_memberships set status='suspended' where user_id=$1",[id(2)]);
await as(1);
await db.query(
  `update public.fruidges_products set is_price_down=true where sku='source'`
);
assert.equal((await db.query(
  'select is_price_down from public.fruidges_products where sku=$1',['source']
)).rows[0].is_price_down,true,'an active administrator can update supplier indicators');
await db.exec('reset role');
await db.query('insert into auth.users values ($1),($2)',[id(30),id(31)]);
await db.exec('set role service_role');
const newActorOrganization=(await db.query(
  'select public.fruidges_provision_membership_with_country($1,$2,$3,$4,null,$5) as organization',
  [id(1),id(30),'supplier','New actor company','TN']
)).rows[0].organization;
assert.equal((await db.query('select country_code from public.fruidges_organizations where id=$1',[newActorOrganization])).rows[0].country_code,'TN',
  'the admin provisioning transaction saves the selected company country');
await assert.rejects(()=>db.query(
  'select public.fruidges_provision_membership_with_country($1,$2,$3,$4,null,$5)',
  [id(2),id(31),'supplier','Unauthorized company','KW']
),/admin_required/);
await assert.rejects(()=>db.query(
  'select public.fruidges_provision_membership_with_country($1,$2,$3,$4,null,$5)',
  [id(1),id(31),'supplier','Invalid country company','TUN']
),/invalid_country/);
await db.query(
  'select public.fruidges_provision_membership_with_country($1,$2,$3,null,$4,null)',
  [id(1),id(31),'importer',newActorOrganization]
);
assert.equal((await db.query('select country_code from public.fruidges_organizations where id=$1',[newActorOrganization])).rows[0].country_code,'TN',
  'assigning an actor to an existing organization preserves its country');
await assert.rejects(()=>db.query(
  'select public.fruidges_provision_membership_with_country($1,$2,$3,null,$4,$5)',
  [id(1),id(7),'importer',newActorOrganization,'KW']
),/invalid_country/);
await db.exec('reset role');
await db.query('insert into auth.users values ($1)',[id(20)]);
await db.query('insert into public.fruidges_organizations(id,name) values ($1,$2)',[id(20),'Admin Control supplier']);
await db.query("insert into public.fruidges_memberships(user_id,organization_id,role,status) values ($1,$1,'supplier','active')",[id(20)]);
await db.query('insert into auth.users values ($1)',[id(21)]);
await db.query('insert into public.fruidges_organizations(id,name) values ($1,$2)',[id(21),'Admin Control importer']);
await db.query("insert into public.fruidges_memberships(user_id,organization_id,role,status) values ($1,$1,'importer','active')",[id(21)]);
assert.equal((await db.query('select name from public.fruidges_organizations where id=$1',[id(21)])).rows[0].name,'Admin Control importer');
const legacyPhoto=`${id(20)}/unreferenced-existing.jpg`;
await db.query("insert into storage.objects values ('fruidges-product-images',$1)",[legacyPhoto]);
await as(1);
const controlPhoto=`${id(20)}/admin-control/supplier/${id(51)}.jpg`;
const importerPhoto=`${id(21)}/admin-control/importer/${id(52)}.jpg`;
await db.query("insert into storage.objects values ('fruidges-product-images',$1)",[controlPhoto]);
await db.query("insert into storage.objects values ('fruidges-product-images',$1)",[importerPhoto]);
await assert.rejects(()=>db.query("insert into storage.objects values ('fruidges-product-images',$1)",[`${id(20)}/admin-control/importer/${id(53)}.jpg`]));
assert.equal((await db.query('select name from storage.objects where name=$1',[controlPhoto])).rows.length,1,
  'an admin can read an image for an active represented supplier');
assert.equal((await db.query('select name from storage.objects where name=$1',[importerPhoto])).rows.length,1,
  'an admin can read an image for an active represented importer');
assert.equal((await db.query('select name from storage.objects where name=$1',[legacyPhoto])).rows.length,0,
  'the former broad admin image-read policy cannot expose unrelated legacy uploads');
await as(20);
await db.query("insert into storage.objects values ('fruidges-product-images',$1)",[`${id(20)}/supplier-upload.jpg`]);
await as(1);
const controlProductValues={
  sku:'ADMIN-CONTROL-SOURCE',name_en:'Control Apples',name_ar:'تفاح الإدارة',
  origin_country:'TN',packaging:'Carton',net_weight_kg:10,stock_cartons:3,
  price_per_carton:12,currency:'USD',price_term:'CIF',price_destination:'Kuwait',
  photo_path:controlPhoto,fx_usd:1,fx_kwd:0.31,fx_date:'2026-11-20',
  fx_source:'verified integration-test source'
};
const createdControlProduct=(await db.query(
  'select public.fruidges_admin_control_product_action($1,$2,$3,$4,$5::jsonb) as product',
  ['create','supplier',id(20),null,JSON.stringify(controlProductValues)]
)).rows[0].product;
const controlProduct=typeof createdControlProduct==='string'?JSON.parse(createdControlProduct):createdControlProduct;
assert.equal(controlProduct.status,'draft');
assert.equal(controlProduct.sales_channel,'source');
assert.deepEqual(controlProduct.audience_roles,['importer'],'admin-as-supplier cannot change the default recipient audience');
assert.equal(controlProduct.fx_usd,1,'Admin Control product creation stores the base-currency rate');
assert.equal(Number(controlProduct.fx_kwd),0.31,'Admin Control product creation stores the validated KWD rate');
assert.equal(controlProduct.fx_date,'2026-11-20','Admin Control product creation stores the conversion date');
assert.equal(controlProduct.fx_source,'verified integration-test source','Admin Control product creation stores the conversion source');
await db.query('select public.fruidges_admin_control_product_action($1,$2,$3,$4,$5::jsonb)',
  ['update','supplier',id(20),controlProduct.id,JSON.stringify({price_per_carton:13,stock_cartons:4})]);
await db.query('select public.fruidges_admin_control_product_action($1,$2,$3,$4,$5::jsonb)',
  ['publish','supplier',id(20),controlProduct.id,'{}']);
await db.query(
  'insert into public.fruidges_supplier_order_minimums(organization_id,minimum_order_quantity_cartons,minimum_order_pallets) values($1,$2,$3)',
  [id(20),24,2]
);
await db.query(
  'insert into public.fruidges_supplier_order_minimums(organization_id,minimum_order_quantity_cartons,minimum_order_pallets) values($1,$2,$3)',
  [id(3),null,4]
);
await as(20);
await db.query(
  `update public.fruidges_supplier_order_minimums
   set minimum_order_quantity_cartons=$1,pre_order_cutoff_at=$2,kuwait_arrival_eta=$3,
       cold_chain_flight_uld_reference=$4 where organization_id=$5`,
  [36,'2026-12-10 07:30:00+00','2026-12-11 09:00:00+00','QR-ULD-42',id(20)]
);
assert.equal((await db.query(
  'select minimum_order_quantity_cartons from public.fruidges_supplier_order_minimums where organization_id=$1',
  [id(20)]
)).rows[0].minimum_order_quantity_cartons,36,'a supplier can edit its own organization minimums');
assert.equal((await db.query(
  'update public.fruidges_supplier_order_minimums set minimum_order_pallets=9 where organization_id=$1 returning organization_id',
  [id(3)]
)).rows.length,0,'a supplier cannot edit another supplier organization');
await as(21);
assert.deepEqual((await db.query(
  `select organization_id,minimum_order_quantity_cartons,minimum_order_pallets,
          to_char(pre_order_cutoff_at at time zone 'UTC','YYYY-MM-DD HH24:MI') as cutoff_utc,
          to_char(kuwait_arrival_eta at time zone 'UTC','YYYY-MM-DD HH24:MI') as arrival_utc,
          cold_chain_flight_uld_reference
   from public.fruidges_supplier_order_minimums order by organization_id`
)).rows,[{
  organization_id:id(20),minimum_order_quantity_cartons:36,minimum_order_pallets:2,
  cutoff_utc:'2026-12-10 07:30',arrival_utc:'2026-12-11 09:00',
  cold_chain_flight_uld_reference:'QR-ULD-42'
}],'an importer sees supplier settings only for published offers visible to its role');
await assert.rejects(()=>db.query(
  'insert into public.fruidges_supplier_order_minimums(organization_id,minimum_order_quantity_cartons) values($1,$2)',
  [id(20),1]
),'an importer cannot create or change supplier minimums');
await as(6);
assert.equal((await db.query('select organization_id from public.fruidges_supplier_order_minimums')).rows.length,0,
  'HORECA cannot read minimums when the supplier offer excludes its role');
await as(1);
assert.equal((await db.query('select organization_id from public.fruidges_supplier_order_minimums')).rows.length,2,
  'an active administrator can read supplier settings');
await assert.rejects(()=>db.query(
  'update public.fruidges_supplier_order_minimums set minimum_order_pallets=0 where organization_id=$1',
  [id(20)]
),'minimum values must be positive whole numbers');
await assert.rejects(()=>db.query(
  "update public.fruidges_supplier_order_minimums set cold_chain_flight_uld_reference=repeat('x',161) where organization_id=$1",
  [id(20)]
),'flight and ULD references are limited to 160 characters');
await assert.rejects(()=>db.query(
  'select public.fruidges_admin_control_product_action($1,$2,$3,$4,$5::jsonb)',
  ['create','supplier',id(4),null,JSON.stringify(controlProductValues)]
),/admin_control_actor_unavailable/);
await as(2);
await assert.rejects(()=>db.query(
  'select public.fruidges_admin_control_product_action($1,$2,$3,$4,$5::jsonb)',
  ['create','supplier',id(20),null,JSON.stringify({...controlProductValues,sku:'NOT-ADMIN'})]
),/admin_required/);
await as(1);
const controlOrderItems=JSON.stringify([{product_id:controlProduct.id,cartons:1}]);
const controlOrder=(await db.query(
  'select public.fruidges_admin_control_create_orders($1,$2,$3::jsonb,$4) as orders',
  [id(21),'importer',controlOrderItems,id(151)]
)).rows[0].orders[0];
assert(controlOrder,'an admin can submit an order in an active importer organization');
assert.equal((await db.query('select admin_control_actor from public.fruidges_orders where id=$1',[controlOrder.id])).rows[0].admin_control_actor,id(1));
const repeatedControlOrder=(await db.query(
  'select public.fruidges_admin_control_create_orders($1,$2,$3::jsonb,$4) as orders',
  [id(21),'importer',controlOrderItems,id(151)]
)).rows[0].orders[0];
assert.equal(repeatedControlOrder.id,controlOrder.id,'admin retries do not duplicate orders or reservations');
await assert.rejects(()=>db.query(
  'select public.fruidges_admin_control_create_orders($1,$2,$3::jsonb,$4)',
  [id(3),'supplier',controlOrderItems,id(152)]
),/admin_control_buyer_required/);
await db.query('select public.fruidges_admin_control_respond_to_order($1,$2,$3,$4)',
  ['importer',id(21),controlOrder.id,'cancel']);
assert.equal((await db.query("select stock_cartons from public.fruidges_products where sku='ADMIN-CONTROL-SOURCE'")).rows[0].stock_cartons,4);
const controlAudit=(await db.query(
  "select action,admin_user_id,represented_role,represented_organization_id from public.fruidges_admin_control_audit where entity_id=$1 order by id",
  [controlProduct.id]
)).rows;
assert.deepEqual(controlAudit.map(row=>row.action),['product.create','product.update','product.publish']);
assert(controlAudit.every(row=>row.admin_user_id===id(1)&&row.represented_role==='supplier'&&row.represented_organization_id===id(20)));
await as(4);
assert.equal((await db.query('select id from public.fruidges_admin_control_audit')).rows.length,0,'non-admin actors cannot read admin audit history');
await as(1);
await db.query(`insert into public.fruidges_products
 (organization_id,sku,name_en,name_ar,origin_country,packaging,net_weight_kg,stock_cartons,price_per_carton,currency,price_term,price_destination,status,sales_channel)
 values($1,'order-source','Apples','تفاح','TN','Carton',10,5,12,'USD','CIF','Kuwait','published','source')`,[id(3)]);
await db.query(`insert into public.fruidges_products
 (organization_id,sku,name_en,name_ar,origin_country,packaging,net_weight_kg,stock_cartons,price_per_carton,currency,price_term,status,sales_channel,audience_roles,audience_override)
 values($1,'order-resale','Pears','كمثرى','FR','Carton',8,5,18,'KWD','FOB','published','resale',array['importer'],true)`,[id(5)]);
await db.query(`insert into public.fruidges_products
 (organization_id,sku,name_en,name_ar,origin_country,packaging,net_weight_kg,stock_cartons,price_per_carton,currency,price_term,status,sales_channel,audience_roles,audience_override)
 values($1,'order-distribution','Dates','تمر','TN','Carton',6,5,9,'USD','CIF','published','distribution',array['importer'],true)`,[id(9)]);
await db.query(`insert into public.fruidges_products
 (organization_id,sku,name_en,name_ar,origin_country,packaging,net_weight_kg,stock_cartons,price_per_carton,currency,price_term,status,sales_channel)
 values($1,'order-low-stock','Plums','برقوق','TN','Carton',5,1,7,'USD','FOB','published','source')`,[id(3)]);
const orderProductId=async sku=>(await db.query('select id from public.fruidges_products where sku=$1',[sku])).rows[0].id;
const sourceOrderProduct=await orderProductId('order-source');
const resaleOrderProduct=await orderProductId('order-resale');
const distributionOrderProduct=await orderProductId('order-distribution');
const lowStockOrderProduct=await orderProductId('order-low-stock');
const orderKey=id(101);
const submittedItems=[
  {product_id:sourceOrderProduct,cartons:2},
  {product_id:resaleOrderProduct,cartons:1},
  {product_id:distributionOrderProduct,cartons:1}
];
await as(4);
const createOrders=`select public.fruidges_create_orders($1,$2,$3::jsonb,$4) as orders`;
const createdOrders=(await db.query(createOrders,[id(4),'importer',JSON.stringify(submittedItems),orderKey])).rows[0].orders;
assert.equal(createdOrders.length,3,'checkout creates one order per seller');
assert(createdOrders.every(order=>order.status==='in_progress'),'new orders await seller confirmation');
const repeatedOrders=(await db.query(createOrders,[id(4),'importer',JSON.stringify(submittedItems),orderKey])).rows[0].orders;
assert.deepEqual(repeatedOrders,createdOrders,'a retry with the same idempotency key does not duplicate orders or reservations');
await assert.rejects(()=>db.query(createOrders,[id(4),'importer',JSON.stringify([{product_id:sourceOrderProduct,cartons:1}]),orderKey]),/idempotency_conflict/);
const orderForSeller=organization=>createdOrders.find(order=>order.seller_organization_id===organization);
const sourceOrder=orderForSeller(id(3));
const resaleOrder=orderForSeller(id(5));
const distributionOrder=orderForSeller(id(9));
assert(sourceOrder&&resaleOrder&&distributionOrder);
assert.equal((await db.query("select stock_cartons from public.fruidges_products where sku='order-source'")).rows[0].stock_cartons,3);
await assert.rejects(()=>db.query('insert into public.fruidges_orders(reference,buyer_organization_id,buyer_role,seller_organization_id,seller_channel,buyer_company_name,seller_company_name,idempotency_key,request_fingerprint) values($1,$2,$3,$4,$5,$6,$7,$8,$9)',
  ['FORGED',id(4),'importer',id(3),'source','Buyer','Supplier',id(102),'forged']),/permission denied/);
assert.equal((await db.query('select id from public.fruidges_orders')).rows.length,3,'buyer sees all split orders');
assert.equal((await db.query('select id from public.fruidges_order_items')).rows.length,3,'buyer sees all of their order lines');

await as(3);
assert.deepEqual((await db.query('select reference from public.fruidges_orders')).rows.map(row=>row.reference),[sourceOrder.reference]);
assert.equal((await db.query('select id from public.fruidges_order_items')).rows.length,1,'supplier sees only its order lines');
await as(5);
assert.deepEqual((await db.query('select reference from public.fruidges_orders')).rows.map(row=>row.reference),[resaleOrder.reference]);
await as(9);
assert.deepEqual((await db.query('select reference from public.fruidges_orders')).rows.map(row=>row.reference),[distributionOrder.reference]);
await as(10);
assert.equal((await db.query('select id from public.fruidges_orders')).rows.length,0,'a different distributor cannot see these orders');
await as(1);
assert.equal((await db.query('select id from public.fruidges_orders')).rows.length,4,'admin can see the three regular orders and the Admin Control order');

await as(3);
await assert.rejects(
  ()=>db.query("update public.fruidges_products set stock_cartons=8 where sku='order-source'"),
  /product_has_pending_order/,
  'a seller cannot overwrite stock reserved by a pending order'
);
await as(4);
await db.query('select public.fruidges_respond_to_order($1,$2)',[sourceOrder.id,'cancel']);
await assert.rejects(()=>db.query('select public.fruidges_respond_to_order($1,$2)',[sourceOrder.id,'cancel']),/order_not_pending/);
assert.equal((await db.query("select stock_cartons from public.fruidges_products where sku='order-source'")).rows[0].stock_cartons,5,
  'buyer cancellation releases the reserved cartons exactly once');
await as(3);
await db.query("update public.fruidges_products set stock_cartons=6 where sku='order-source'");
assert.equal((await db.query("select stock_cartons from public.fruidges_products where sku='order-source'")).rows[0].stock_cartons,6,
  'seller stock updates resume after the pending order is cancelled');
await db.query("update public.fruidges_products set stock_cartons=5 where sku='order-source'");
await as(5);
await db.query('select public.fruidges_respond_to_order($1,$2)',[resaleOrder.id,'reject']);
assert.equal((await db.query("select stock_cartons from public.fruidges_products where sku='order-resale'")).rows[0].stock_cartons,5,
  'seller rejection releases the reserved cartons');
await as(9);
await db.query('select public.fruidges_respond_to_order($1,$2)',[distributionOrder.id,'accept']);
assert.equal((await db.query("select stock_cartons from public.fruidges_products where sku='order-distribution'")).rows[0].stock_cartons,4,
  'seller acceptance keeps the reserved cartons deducted');
await assert.rejects(()=>db.query('select public.fruidges_respond_to_order($1,$2)',[distributionOrder.id,'accept']),/order_not_pending/);
await as(10);
await assert.rejects(()=>db.query('select public.fruidges_respond_to_order($1,$2)',[distributionOrder.id,'cancel']),/buyer_required/);
await as(4);
await assert.rejects(()=>db.query('select public.fruidges_respond_to_order($1,$2)',[distributionOrder.id,'cancel']),/order_not_pending/);

const insufficientItems=[
  {product_id:sourceOrderProduct,cartons:1},
  {product_id:lowStockOrderProduct,cartons:2}
];
await assert.rejects(()=>db.query(createOrders,[id(4),'importer',JSON.stringify(insufficientItems),id(103)]),/stock_changed/);
assert.equal((await db.query("select stock_cartons from public.fruidges_products where sku='order-source'")).rows[0].stock_cartons,5,
  'a failed multi-seller checkout rolls back earlier stock reservations');
assert.equal((await db.query("select stock_cartons from public.fruidges_products where sku='order-low-stock'")).rows[0].stock_cartons,1);
assert.equal((await db.query('select id from public.fruidges_orders')).rows.length,3,
  'a failed checkout leaves no partial order headers');

const oneSourceCart=JSON.stringify([{product_id:sourceOrderProduct,cartons:1}]);
const firstPending=(await db.query(createOrders,[id(4),'importer',oneSourceCart,id(104)])).rows[0].orders[0];
const secondPending=(await db.query(createOrders,[id(4),'importer',oneSourceCart,id(105)])).rows[0].orders[0];
assert(firstPending&&secondPending,'a second checkout can reserve the same product while an earlier order is pending');
assert.equal((await db.query("select stock_cartons from public.fruidges_products where sku='order-source'")).rows[0].stock_cartons,3,
  'each pending order reserves one carton');
await db.query('select public.fruidges_respond_to_order($1,$2)',[firstPending.id,'cancel']);
assert.equal((await db.query("select stock_cartons from public.fruidges_products where sku='order-source'")).rows[0].stock_cartons,4,
  'cancelling one order restores its stock even while another order remains pending');
await db.query('select public.fruidges_respond_to_order($1,$2)',[secondPending.id,'cancel']);
assert.equal((await db.query("select stock_cartons from public.fruidges_products where sku='order-source'")).rows[0].stock_cartons,5,
  'cancelling the remaining order restores its reservation exactly once');

console.log('PASS: five-role migration, three-stage audience routing, admin multi-audience override/reset and seller denial.');
console.log('PASS: seller-split orders, repeat reservations, idempotency, stock release/protection, participant-only RLS and atomic rollback.');
console.log('PASS: four-role migration, buyer resale ownership/publication, source and restaurant visibility, Storage isolation, cross-company denial, suspension, service-only provisioning and admin country updates.');
} finally {await db.close();}
