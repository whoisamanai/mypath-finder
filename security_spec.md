# Security Spec — Community Route & Diversion Reports

## 1. Data Invariants
1. Every document in `/route_reports/{reportId}` must use an alphanumeric/underscore/hyphen ID (`<= 128` chars) and contain strictly the 8 blueprint fields (`cityKey`, `type`, `targetRef`, `details`, `reporterId`, `status`, `createdAt`, `updatedAt`)—no shadow fields.
2. Only verified signed-in users (`request.auth != null && request.auth.token.email_verified == true`) can create reports, and `reporterId` must equal `request.auth.uid`.
3. `status` must always start as `'pending'` on creation; only the verified admin (`mrgwaliorhacker@gmail.com` with `email_verified == true`) may transition `status` to `'approved'` or `'rejected'`.
4. `createdAt` and `updatedAt` must equal `request.time` on creation, and `createdAt` + `reporterId` are immutable on updates.
5. Terminal statuses (`'approved'`, `'rejected'`) are locked from non-admin edits.
6. Optional contact info (PII) is strictly isolated inside `/route_reports/{reportId}/private/{contactId}` and readable only by the report owner or verified admin. The parent report must exist and belong to `request.auth.uid` (Master Gate).
7. Public `list` queries on `/route_reports` must explicitly match `resource.data.status == 'approved'`, `resource.data.reporterId == request.auth.uid`, or `isAdmin()`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated Create**: Create report with `request.auth == null` → `PERMISSION_DENIED`.
2. **Unverified Email Create**: Create report with `email_verified: false` → `PERMISSION_DENIED`.
3. **Identity Spoofing**: Create report with `reporterId: "someone-else"` → `PERMISSION_DENIED`.
4. **Status Shortcutting**: Create report with `status: "approved"` → `PERMISSION_DENIED`.
5. **Shadow Field Injection**: Create report adding `"isVerified": true` or `"contact": "9999999999"` → `PERMISSION_DENIED`.
6. **Invalid City Enum**: Create report with `cityKey: "mars"` → `PERMISSION_DENIED`.
7. **ID Poisoning**: Create report at `/route_reports/${"a".repeat(200)}` or `/route_reports/bad id$` → `PERMISSION_DENIED`.
8. **Payload Bloat (DoW)**: Create report with `details` > 600 chars → `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Create report with `createdAt` set to a past/future client timestamp → `PERMISSION_DENIED`.
10. **Email Spoofing Admin**: Attempt to approve a report using `email: "mrgwaliorhacker@gmail.com"` with `email_verified: false` → `PERMISSION_DENIED`.
11. **Non-Owner Edit / Terminal Unlock**: Non-owner or owner attempting to modify an `'approved'` report → `PERMISSION_DENIED`.
12. **PII Leak Attempt**: Another signed-in user calling `get` or `list` on `/route_reports/{id}/private/contact` → `PERMISSION_DENIED`.
