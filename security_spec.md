# Security Specification — Barbearia IMPERADOR

## 1. Data Invariants
1. **Strict Identity Ownership**: Verified Google Admin/Staff emails (`jackson.tcrx@gmail.com` or `staffEmails`) may list/manage salon records. Clients using phone/email accounts receive deterministic IDs (`cli_p_<digits>` / `cli_e_<hash>`) and may only create/update their own `/clients/{clientId}` (preserving non-empty passwords unless reset by Admin) and read/create their own `/clients/{clientId}/my_appointments/{id}` records. Blanket `list` on `/clients`, `/appointments`, `/notifications`, `/vip_subscribers`, and `/client_lookups` remains denied for non-staff callers.
2. **No Self-Assigned VIP or Free Points**: During `/clients/{uid}` creation, non-admin callers MUST start with `tier == 'Cliente Cadastrado'` and `points == 0`. Self-updates cannot alter `tier` or `ownerUid`.
3. **Immutable Audit & Ownership Fields**: `ownerUid` and `serverCreatedAt` are strictly immutable after creation across all entities.
4. **Manual Approval Gate & Terminal State Locking**: New client appointments are created with `status == 'pending_approval'` (locking the chosen slot until approved or cancelled by staff/owner). Cancelled appointments (`status == 'cancelled'`) cannot be reopened or modified by non-admin clients.
5. **Bounded Arrays & Strict String Sizes**: Every string property enforces an explicit `.size()` ceiling, `resultPhotos` is capped at 6 compressed items, `staffEmails` is capped at 25 emails, and `bookedSlotKeys` is capped at 1000 keys.
6. **Public Non-PII Isolation**: `/public_storefront/{docId}` only permits `get` on `'catalog'`, `'services'`, `'gallery'`, `'courses'`, `'pix'`, and `'schedule'` (zero `list`, zero client emails/phones/PINs). Schedule slot locks accept at most ±1 key per update without altering catalog data.
7. **Server Timestamps**: `serverCreatedAt` and `serverUpdatedAt` must strictly equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Write**: Writing `/appointments/appt-1` without `request.auth`.
2. **Unverified Email Spoof**: Writing `/admins/spoof` with `email: 'jackson.tcrx@gmail.com'` when `email_verified == false`.
3. **Self-Assigned VIP Tier on Signup**: Creating `/clients/{uid}` with `tier: 'Clube Black Imperial'`.
4. **Free Welcome Points Injection**: Creating `/clients/{uid}` with `points: 500`.
5. **Shadow Ghost Field Injection**: Creating `/appointments/appt-2` with an unknown field `isVerified: true`.
6. **Owner UID Spoofing**: Creating `/appointments/appt-3` with `ownerUid` different from `request.auth.uid`.
7. **Oversized Document ID Poisoning**: Creating `/appointments/` with a 200-char ID or invalid characters (`../bad`).
8. **Cross-Client PII Scrape**: Calling `list` on `/clients` as a normal client without filtering to `ownerUid == request.auth.uid`.
9. **Reopening Cancelled Appointment**: Non-admin client trying to update `status` from `'cancelled'` back to `'confirmed'`.
10. **Tampering with Storefront Prices**: Non-admin client trying to update `/public_storefront/catalog` `servicesJson`.
11. **Client Timestamp Forgery**: Creating `/appointments/appt-4` with a backdated `serverCreatedAt` instead of `request.time`.
12. **Unbounded Array Bomb**: Updating `bookedSlotKeys` on `/public_storefront/schedule` with >1000 entries or non-string elements.
