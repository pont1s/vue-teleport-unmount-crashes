# Vue 3.5.31..3.5.34 Teleport unmount-path crash

`TypeError: Cannot read properties of null (reading 'type')` at
`unmountComponent` → `unmount` → `TeleportImpl.remove`.

Conditions required to trigger:

- `<Teleport>` is nested inside `<Suspense>`
- the parent `<Suspense>` is in `pendingBranch` state (its mount has not yet resolved)
- the teleport's children include a **component** vnode (not just a plain element)

```
TypeError: Cannot read properties of null (reading 'type')
    at unmountComponent  (runtime-core.cjs.js:6700)
    at unmount           (runtime-core.cjs.js:6603)
    at Object.remove     (runtime-core.cjs.js:1176)  ← TeleportImpl.remove
    at unmount
    at unmountChildren
    at unmount
    at unmountComponent
    at unmount
    at Object.resolve    (Suspense)
```

## Run

```bash
pnpm install
pnpm test       # vitest + happy-dom — runs the matrix of three tests
pnpm dev        # vite — open in browser, click "Unmount Suspense"
```

## Version matrix

Three tests in `tests/teleport-unmount.test.js`, each asserting *correct*
behaviour ("unmounts cleanly"). A failing test means the bug is present.
Sweep all versions with:

```bash
for v in 3.5.30 3.5.31 3.5.32 3.5.33 3.5.34; do
  pnpm add vue@$v --silent && pnpm test
done
```

| Vue    | component child | element child       | no pendingBranch |
| ------ | --------------- | ------------------- | ---------------- |
| 3.5.30 | ✅ clean        | ✅ clean            | ✅ clean         |
| 3.5.31 | ❌ crash        | ❌ crash            | ✅ clean         |
| 3.5.32 | ❌ crash        | ✅ (#14642 fix)     | ✅ clean         |
| 3.5.33 | ❌ crash        | ✅                  | ✅ clean         |
| 3.5.34 | ❌ crash        | ✅                  | ✅ clean         |

* 3.5.30 bug absent.
* 3.5.31 bug introduced ([PR #8619](https://github.com/vuejs/core/pull/8619));
  broad enough to also break element children.
* 3.5.32 [PR #14642](https://github.com/vuejs/core/pull/14642) narrowed it:
  element-child path fixed, component-child path still crashes (the gap
  demonstrated here).
* 3.5.33 [PR #14702](https://github.com/vuejs/core/pull/14702) patched
  `moveTeleport`, not `TeleportImpl.remove`; no change here.
* 3.5.34 same as 3.5.33.

Related issue: [vuejs/core#14699](https://github.com/vuejs/core/issues/14699).

When the underlying bug is finally fixed in a future Vue release, all
three tests should go green without any change to this repo.
