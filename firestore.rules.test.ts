/**
 * TDD Security Rules Verification Spec for NONGKRONG ZONE
 * Ensures deny-by-default, ownership checks, immutable fields, and valid prices.
 */
export const SECURITY_RULES_CASES = [
  {
    name: 'Unauthenticated read on playersPublic must be denied',
    path: '/playersPublic/user_1',
    auth: null,
    op: 'get',
    expected: 'deny',
  },
  {
    name: 'Authenticated user can read playersPublic',
    path: '/playersPublic/user_1',
    auth: { uid: 'user_2' },
    op: 'get',
    expected: 'allow',
  },
  {
    name: 'User cannot overwrite another user playersPublic doc',
    path: '/playersPublic/user_1',
    auth: { uid: 'user_2' },
    op: 'update',
    expected: 'deny',
  },
  {
    name: 'Seller can list username in usernameMarket with priceIdr >= 1000',
    path: '/usernameMarket/item_1',
    auth: { uid: 'user_1' },
    op: 'create',
    data: { username: 'keren', sellerUid: 'user_1', priceIdr: 50000, isListed: true },
    expected: 'allow',
  },
  {
    name: 'Non-seller cannot delete someone else usernameMarket listing',
    path: '/usernameMarket/item_1',
    auth: { uid: 'user_2' },
    op: 'delete',
    expected: 'deny',
  },
];
