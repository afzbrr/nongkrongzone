# Security Specification — NONGKRONG ZONE Firestore Rules

1. **Deny by Default**: Root catch-all `match /{document=**}` strictly denies all reads and writes.
2. **Authentication**: Authenticated writes require `request.auth != null && request.auth.uid != null`.
3. **Public Health Check (`appHealth/{docId}`)**: Read-only (`get`) for connection diagnostics; client writes denied.
4. **User-Owned Profiles (`playersPublic/{userId}`)**:
   - Read: signed-in users (`isSignedIn()`).
   - Create/Update: only `isOwner(userId)` with strict key allowlist (`hasOnly`), immutable `ownerUid` and `createdAt == request.time` on create.
   - Delete: only `isOwner(userId)`.
5. **Username Market (`usernameMarket/{listingId}`)**:
   - Read: signed-in users (`isSignedIn()`).
   - Create: `isSignedIn()` and `request.resource.data.sellerUid == request.auth.uid`, valid `priceIdr` (`1000..1000000000`) and `username` string `3..30` lowercase alphanumeric/underscore chars.
   - Update: `isOwner(resource.data.sellerUid)` with immutable `sellerUid`, `username`, and `createdAt`.
   - Delete: `isOwner(resource.data.sellerUid)`.
