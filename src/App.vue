<!--
  In-browser reproduction of the unmount-path crash in
  TeleportImpl.remove (Vue 3.5.31..3.5.34).

  - <Suspense> wraps two siblings:
    1. NeverResolvingAsync async setup() that never resolves, so the
       Suspense stays in pendingBranch state forever.
    2. SiblingWithTeleport  synchronous render of <Teleport> whose
       child is a COMPONENT (h(InnerComp)), not a plain element.

  - Because parentSuspense.pendingBranch is truthy when the teleport is
    patched, TeleportImpl.process queues a pendingMount (added in 3.5.31
    via PR #8619) instead of mounting children. The job is queued on the
    parent suspense and never fires.

  - When the user clicks "Unmount Suspense", v-if flips to false.
    TeleportImpl.remove finds the pending mount, sets shouldRemove=false
    (added by PR #14642 in 3.5.32), but still iterates vnode.children and
    calls unmount on each. The children are component vnodes whose
    .component === null (mountChildren never ran), so:
       unmount(child)
         → child.shapeFlag & 6 → unmountComponent(child.component, …)
         → instance.type.__hmrId → "Cannot read properties of null".
-->
<script setup>
import { h, ref, Teleport, defineComponent } from 'vue'

const InnerComp = defineComponent({
  name: 'InnerComp',
  render: () => h('div', { style: 'padding:4px;border:1px solid #ccc' }, 'inner component'),
})

const SiblingWithTeleport = defineComponent({
  name: 'SiblingWithTeleport',
  render() {
    return h('div', [
      'sibling visible:',
      h(Teleport, { to: 'body' }, h(InnerComp)),
    ])
  },
})

const NeverResolvingAsync = defineComponent({
  name: 'NeverResolvingAsync',
  async setup() {
    await new Promise(() => {})
    return () => null
  },
})

const mounted = ref(true)
</script>

<template>
  <div>
    <h2>Vue 3.5.34 Teleport unmount-path crash</h2>
    <p>Steps:</p>
    <ol>
      <li>Open DevTools console.</li>
      <li>Click "Unmount Suspense" below.</li>
      <li>Observe <code>TypeError: Cannot read properties of null (reading 'type')</code>.</li>
    </ol>

    <button @click="mounted = !mounted">
      {{ mounted ? 'Unmount Suspense' : 'Mount Suspense' }}
    </button>

    <Suspense v-if="mounted">
      <div>
        <SiblingWithTeleport />
        <NeverResolvingAsync />
      </div>

      <template #fallback>
        <div>Suspense is in pendingBranch (async never resolves)…</div>
      </template>
    </Suspense>
    <div v-else>
      Suspense unmounted.
    </div>
  </div>
</template>
