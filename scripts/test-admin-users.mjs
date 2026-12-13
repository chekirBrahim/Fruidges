import assert from 'node:assert/strict';
import { AdminUserError, assignableRoles, createUserWithSetupLink } from '../src/admin-users.js';
import { canManageUsers, parseCreateUserRequest } from '../supabase/functions/_shared/admin-users.js';

let calls = 0;
const setupLink = 'https://otaodwohbksacvbheshd.supabase.co/auth/v1/verify?token=single-use&type=invite';
const client = {
  functions: {
    async invoke(name, options) {
      calls++;
      assert.equal(name, 'admin-create-user');
      assert.deepEqual(options.body, { email: 'person@example.com', role: 'supplier', organizationName: 'Company', organizationId: null, countryCode:'TN' });
      return { data: { ok: true, actionLink: setupLink }, error: null };
    }
  }
};

assert.deepEqual(assignableRoles, ['supplier', 'importer', 'distributor', 'horeca', 'admin']);
assert.equal(await createUserWithSetupLink(client, ' Person@Example.com ', 'supplier', {organizationName:'Company',countryCode:'tn'}), setupLink);
assert.equal(calls, 1);
await assert.rejects(() => createUserWithSetupLink(client, 'not-an-email', 'supplier'),
  error => error instanceof AdminUserError && error.code === 'invalidAccount');
await assert.rejects(() => createUserWithSetupLink(client, 'person@example.com', 'owner'),
  error => error instanceof AdminUserError && error.code === 'invalidAccount');
await assert.rejects(() => createUserWithSetupLink(client, 'person@example.com', 'wholesaler'),
  error => error instanceof AdminUserError && error.code === 'invalidAccount');
await assert.rejects(() => createUserWithSetupLink(client, 'person@example.com', 'supplier', {organizationName:'Company'}),
  error => error instanceof AdminUserError && error.code === 'invalidCountry');
await assert.rejects(() => createUserWithSetupLink(client, 'person@example.com', 'supplier', {
  organizationId:'00000000-0000-0000-0000-000000000001',countryCode:'TN'
}), error => error instanceof AdminUserError && error.code === 'invalidAccount');
assert.equal(calls, 1);
let existingOrganizationPayload;
const existingOrganizationClient={
  functions:{async invoke(_name,{body}){existingOrganizationPayload=body;return {data:{ok:true,actionLink:setupLink},error:null};}}
};
await createUserWithSetupLink(existingOrganizationClient,'existing@example.com','importer',{
  organizationId:'00000000-0000-0000-0000-000000000001'
});
assert.equal(existingOrganizationPayload.countryCode,null,
  'assigning a user to an existing organization never overwrites its country');

assert.deepEqual(parseCreateUserRequest({
  email: ' Person@Example.com ',
  role: 'importer',
  organizationName: 'Company',
  countryCode:'TN',
  user_metadata: { role: 'admin' }
}), { email: 'person@example.com', role: 'importer', organizationName:'Company', organizationId:null, countryCode:'TN' });
assert.throws(() => parseCreateUserRequest({ email: 'person@example.com', role: 'owner' }));
assert.throws(() => parseCreateUserRequest({ email: 'person@example.com', role: 'wholesaler', organizationName:'Company' }));
assert.deepEqual(parseCreateUserRequest({
  email: 'person@example.com',
  role: 'admin',
  organizationName: 'Company',
  countryCode:'KW'
}), { email: 'person@example.com', role: 'admin', organizationName:'Company', organizationId:null, countryCode:'KW' });
assert.deepEqual(parseCreateUserRequest({
  email:'person@example.com',role:'supplier',organizationId:'00000000-0000-0000-0000-000000000001'
}), {email:'person@example.com',role:'supplier',organizationName:null,organizationId:'00000000-0000-0000-0000-000000000001',countryCode:null});
assert.throws(() => parseCreateUserRequest({
  email:'person@example.com',role:'supplier',organizationName:'Company'
}),/invalid_country/);
assert.throws(() => parseCreateUserRequest({
  email:'person@example.com',role:'supplier',organizationId:'00000000-0000-0000-0000-000000000001',countryCode:'TN'
}),/invalid_country/);

assert.equal(canManageUsers({
  user_id: 'admin-a', organization_id: 'org-a', role: 'admin', status: 'active'
}, 'admin-a'), true);
assert.equal(canManageUsers({
  user_id: 'supplier-a', organization_id: 'org-a', role: 'supplier', status: 'active'
}, 'supplier-a'), false);
assert.equal(canManageUsers({
  user_id: 'admin-a', organization_id: 'org-a', role: 'admin', status: 'pending'
}, 'admin-a'), false);
assert.equal(canManageUsers({
  user_id: 'admin-a', organization_id: 'org-a', role: 'admin', status: 'active'
}, 'admin-b'), false);

console.log('PASS: account setup-link payloads, role allowlist and server authorization rules.');

assert.throws(()=>parseCreateUserRequest({email:'a@example.com',role:'supplier'}));
