# KPSI Adventure Firestore Security Specification

## Data Invariants
1. **Zero Script / HTML Injection**: Every `displayName` must match `^[A-Za-z0-9 _\-\*]{2,20}$`, every `summaryMetric` must match `^[A-Za-z0-9 _\-\.\,\·\+]{1,64}$`, and every chat message `text` must match `^[A-Za-z0-9 _\-\*\.\,\!\?\:\;\'\(\)\+\&\/]{1,200}$`. No angle brackets, quotes, backticks, or script characters can ever enter Firestore.
2. **No Point Tampering or Point Subtraction**: `players/{playerId}` starts at `totalKuhhPoints == 0`, `gamesPlayed == 0`, and `best* == 0`. Points can only increase via an atomic batched write that simultaneously creates a valid immutable `scores/{scoreId}` document matching `lastScoreId`, or an immutable `missionClaims/{claimId}` document matching `lastMissionClaimId`.
3. **Non-Negative Integer Scores**: `kuhhPoints`, `rawScore`, `totalKuhhPoints`, and `best*` must be non-negative integers (`is int && >= 0`).
4. **Immutable Ledgers & Chat**: `scores/{scoreId}`, `missionClaims/{claimId}`, and `chatMessages/{messageId}` cannot be updated or deleted after creation.
5. **Global Consistency**: Every `scores/{scoreId}`, `missionClaims/{claimId}`, and `chatMessages/{messageId}` entry requires an existing parent `players/{playerId}` document.
6. **Zero PII**: No emails, phone numbers, addresses, or authentication credentials are stored anywhere.

## Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **XSS Script in Display Name**: `{ displayName: "<script>alert(1)</script>", ... }` -> Rejected by strict regex.
2. **Shadow Field Injection on Player/Chat Create**: Adding `isAdmin: true` or `isMod: true` -> Rejected by `hasOnly(...)`.
3. **Pre-Inflated Points on Player Create**: Creating a new player with `totalKuhhPoints: 500000` -> Rejected (`totalKuhhPoints == 0` required on create).
4. **Unbacked Point Injection on Player Update**: Incrementing `totalKuhhPoints` without creating a matching atomic `scores/{lastScoreId}` document -> Rejected by `existsAfter` / `getAfter` atomic verification.
5. **Point Subtraction Sabotage**: Lowering another player's `totalKuhhPoints` or `bestKelu` -> Rejected by strict equality with `existing + scoreDoc.kuhhPoints` and monotonic `best*` checks.
6. **Negative or Non-Integer Score Tampering**: Submitting `scores/{scoreId}` with `kuhhPoints: -500` or `"999"` -> Rejected by `is int && >= 0` check.
7. **Orphan Score or Chat Creation**: Creating `scores/{scoreId}` or `chatMessages/{messageId}` referencing a non-existent `playerId` -> Rejected by `exists(/players/$(playerId))`.
8. **Score / Chat Tampering / Overwrite**: Updating or deleting an existing `scores/{scoreId}` or `chatMessages/{messageId}` document -> Rejected (`allow update: if false; allow delete: if false;`).
9. **XSS / Oversized Chat Payload**: Sending `<img src=x onerror=alert(1)>` or a 2,000-character message to `/chatMessages/{messageId}` -> Rejected by `isValidChatText()` length `1..200` and strict regex.
10. **ID Poisoning**: Writing a document with a 500-character or invalid-symbol ID -> Rejected by `isValidId()`.
11. **Timestamp Forgery**: Providing a backdated or future `createdAt` / `updatedAt` instead of `request.time` -> Rejected by `== request.time`.
12. **Profile Rename Smuggling Points**: Modifying `totalKuhhPoints` alongside `displayName` in a profile rename action -> Rejected by `affectedKeys().hasOnly(['displayName', 'emblem', 'updatedAt'])`.
13. **Duplicate Daily Mission Claim Replay**: Attempting to re-claim the same `missionId` on the same `dateKey` -> Rejected by deterministic `claimId` and `!exists(claimPath)`.
14. **Inflated Daily Mission Bonus**: Submitting `bonusKuhh > 500` or mismatched `totalKuhhPoints` delta -> Rejected by `bonusKuhh <= 500` and atomic `getAfter(claimPath)` equality check.
