# LIFE OS Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict Multi-Tenant Isolation:** Every document lives under `/users/{userId}/...` and carries `uid == userId`. No user can read, list, create, update, or delete another user's documents.
2. **Verified Email Identity:** All writes require `request.auth != null && request.auth.uid == userId && request.auth.token.email_verified == true`.
3. **Immutable Ownership & Creation Timestamps:** `uid` and `createdAt` cannot be modified after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
4. **Integer Paise & Positive Bounds:** Financial `amountPaise` must be an integer `> 0` and `<= 100000000000` (₹100 Cr ceiling). Study/workout durations must be positive integers.
5. **No Shadow Fields:** Every collection enforces `keys().hasAll(...)` and `keys().hasOnly(...)` on create and explicit `affectedKeys().hasOnly(...)` on update.

## 2. Adversarial Payloads Blocked (Dirty Dozen)
1. Unauthenticated read/write to `/users/uid1/tasks/t1`.
2. Cross-user read/write by `uid2` targeting `/users/uid1/tasks/t1`.
3. Spoofed `uid` field in payload (`uid: "uid1"` written by `uid2`).
4. Unverified email token (`email_verified: false`) attempting write.
5. Oversized document ID (`taskId` > 128 chars or invalid characters).
6. Shadow field injection (`{ ..., isAdmin: true }`).
7. Negative or floating-point `amountPaise` (`amountPaise: -500` or `12.34`).
8. Oversized avatar payload (`dataUrl.size() > 200000`).
9. Client-forged `createdAt` timestamp not equal to `request.time`.
10. Modifying `createdAt` or `uid` during an update.
11. Unbounded array injection (`milestones.size() > 50`).
12. Invalid status/priority enum strings (`status: "hacked"`).
