import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADMIN_SECTION_PATHS,
  CUSTOMER_TAB_PATHS,
  PUBLIC_PAGE_PATHS,
  buildPath,
  normalizePathname,
  parseRoute,
} from './router.ts';

test('normalizePathname strips trailing slashes, query, and hash', () => {
  assert.equal(normalizePathname('/suites/'), '/suites');
  assert.equal(normalizePathname('/admin/rooms?tab=1#top'), '/admin/rooms');
  assert.equal(normalizePathname('/'), '/');
  assert.equal(normalizePathname(''), '/');
});

test('public pages each resolve to distinct routes', () => {
  assert.deepEqual(parseRoute(PUBLIC_PAGE_PATHS.home), { kind: 'public', page: 'home' });
  assert.deepEqual(parseRoute(PUBLIC_PAGE_PATHS.suites), { kind: 'public', page: 'suites' });
  assert.deepEqual(parseRoute(PUBLIC_PAGE_PATHS.dining), { kind: 'public', page: 'dining' });
  assert.deepEqual(parseRoute(PUBLIC_PAGE_PATHS.experiences), { kind: 'public', page: 'experiences' });
  assert.deepEqual(parseRoute(PUBLIC_PAGE_PATHS.reviews), { kind: 'public', page: 'reviews' });
  assert.deepEqual(parseRoute(PUBLIC_PAGE_PATHS.contact), { kind: 'public', page: 'contact' });
});

test('customer and admin authentication pages are strictly separated', () => {
  assert.deepEqual(parseRoute('/login'), { kind: 'customer_login' });
  assert.deepEqual(parseRoute('/customer/login'), { kind: 'customer_login' });
  assert.deepEqual(parseRoute('/register'), { kind: 'customer_register' });
  assert.deepEqual(parseRoute('/admin/login'), { kind: 'admin_login' });
  assert.deepEqual(parseRoute('/staff/login'), { kind: 'admin_login' });
});

test('customer portal tabs each resolve to their own page URL', () => {
  assert.deepEqual(parseRoute(CUSTOMER_TAB_PATHS.bookings), { kind: 'customer_portal', tab: 'bookings' });
  assert.deepEqual(parseRoute(CUSTOMER_TAB_PATHS.invoices), { kind: 'customer_portal', tab: 'invoices' });
  assert.deepEqual(parseRoute(CUSTOMER_TAB_PATHS.profile), { kind: 'customer_portal', tab: 'profile' });
  assert.deepEqual(parseRoute('/customer'), { kind: 'customer_portal', tab: 'bookings' });
});

test('every admin portal section resolves to its own URL', () => {
  for (const [section, path] of Object.entries(ADMIN_SECTION_PATHS)) {
    assert.deepEqual(parseRoute(path), { kind: 'admin_portal', section });
  }
  assert.equal(buildPath('customer_portal'), '/customer/bookings');
  assert.equal(buildPath('billing'), '/admin/billing');
  assert.deepEqual(parseRoute('/unknown/page'), { kind: 'public', page: 'home' });
});
