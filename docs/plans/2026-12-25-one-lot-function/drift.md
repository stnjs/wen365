---
pr: 44
path: full
---

## Contract

| AC   | Result    | Pattern |
| ---- | --------- | ------- |
| AC-1 | delivered |         |
| AC-2 | amended   |         |
| AC-3 | delivered |         |
| AC-4 | delivered |         |
| AC-5 | amended   |         |
| AC-6 | delivered |         |

## Added

None.

## Corrections

- @coderabbitai `self-check.md:10` AC-2 row said met without noting the amendment still awaits approval → `contract-misses-edge-case`

## Self-caught

- AC-2's expected dates in the contract were wrong about how a send splits across Lots → `contract-misses-edge-case`
- A comment and a doc paragraph still named the removed first replay and `squareWithBalance` → `inaccurate-comment`
- The pool shape was written three times and read through `ReturnType` → `needless-indirection`

## Friction

- The shell's default Node could not run the workflow scripts, so each needed a newer Node → `stale-guidance`
