import { it, expect, describe } from 'vitest'
import { h, ref, nextTick, Suspense, Teleport, createApp, defineComponent } from 'vue'

// Tests for vuejs/core Teleport unmount-path crash (regression in 3.5.31,
// only partially fixed by #14642 in 3.5.32 — component-children path still crashes in 3.5.32..3.5.34).

const InnerComp = defineComponent({
  name: 'InnerComp',
  render: () => h('span', 'inner'),
})

const NeverResolvingAsync = defineComponent({
  name: 'NeverResolvingAsync',
  async setup() {
    // intentionally never resolves — keeps Suspense in pendingBranch state
    await new Promise(() => {})
    return () => null
  },
})

function buildScene({ includeAsync, teleportChild }) {
  const show = ref(true)
  const errors = []

  const Sibling = defineComponent({
    name: 'Sibling',
    render: () => h(Teleport, { to: document.body }, teleportChild),
  })

  const children = includeAsync
    ? [h(Sibling), h(NeverResolvingAsync)]
    : [h(Sibling)]

  const App = {
    render: () =>
      show.value
        ? h(Suspense, null, {
            fallback: () => h('div', 'fb'),
            default: () => h('div', children),
          })
        : h('div', 'gone'),
  }

  const el = document.createElement('div')
  document.body.appendChild(el)
  const app = createApp(App)
  app.config.errorHandler = (err) => errors.push(err)
  // Silence the "[Vue warn]: Unhandled error…" stderr line.
  app.config.warnHandler = () => {}
  app.mount(el)

  return { show, errors }
}

describe('teleport unmount-path safety (vuejs/core#14699 follow-up)', () => {
  it('unmounts cleanly: pending mount + component child', async () => {
    const { show, errors } = buildScene({ includeAsync: true, teleportChild: h(InnerComp) })
    await nextTick()
    show.value = false
    await nextTick()

    expect(errors).toEqual([])
  })

  it('unmounts cleanly: pending mount + element child (control: PR #14642 scope)', async () => {
    const { show, errors } = buildScene({ includeAsync: true, teleportChild: h('span', 'inner') })
    await nextTick()
    show.value = false
    await nextTick()

    expect(errors).toEqual([])
  })

  it('unmounts cleanly: no pendingBranch (control: bug requires pendingBranch)', async () => {
    const { show, errors } = buildScene({ includeAsync: false, teleportChild: h(InnerComp) })
    await nextTick()
    show.value = false
    await nextTick()

    expect(errors).toEqual([])
  })
})
