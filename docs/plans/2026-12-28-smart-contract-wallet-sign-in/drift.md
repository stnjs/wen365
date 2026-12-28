---
pr: 66
path: small
---

## Added

## Corrections

- @coderabbitai `server/api/auth/verify.post.ts:79` a hook read each RPC answer whole before viem's size limit applied to it → `read-before-limit`
- @coderabbitai `test/AGENTS.md:315` the route-test plugin was said to refuse every outside host but Alchemy, though it also answers for WalletConnect's RPC → `stale-guidance`

## Self-caught

## Friction
