import { createRouter, createWebHashHistory, type RouterHistory } from 'vue-router'

const legacyScreen = { render: () => null }
const objectSections = ['info', 'photos', 'notes', 'estimates'] as const
export type ObjectSection = typeof objectSections[number]

export interface ScreenRoute {
  page: string
  objectId?: string
  section?: string
  estimateId?: string
}

export function createScreenRouter(onNavigate: (route: ScreenRoute) => void, history: RouterHistory = createWebHashHistory()) {
  const router = createRouter({
    history,
    routes: [
      { path: '/', name: 'home', component: legacyScreen },
      { path: '/objects', name: 'objects', component: legacyScreen },
      { path: '/objects/:objectId', name: 'object', component: legacyScreen },
      { path: '/objects/:objectId/:section(info|photos|notes|estimates)', name: 'object-section', component: legacyScreen },
      { path: '/objects/:objectId/estimates/:estimateId', name: 'object-estimate', component: legacyScreen },
      { path: '/estimates/:estimateId?', name: 'estimates', component: legacyScreen },
      { path: '/catalog', name: 'catalog', component: legacyScreen },
      { path: '/settings', name: 'settings', component: legacyScreen },
    ],
  })
  const read = (path: string): ScreenRoute => {
    const route = router.resolve(path)
    const { objectId, section, estimateId } = route.params
    if (typeof objectId === 'string') {
      return { page: 'objects', objectId, section: typeof section === 'string' ? section : 'home',
        estimateId: typeof estimateId === 'string' ? estimateId : undefined }
    }
    return { page: typeof route.name === 'string' ? route.name : 'home',
      estimateId: typeof estimateId === 'string' ? estimateId : undefined }
  }
  let desiredPath = history.location
  let requestedPath: string | undefined
  router.afterEach((to, _from, failure) => {
    if (!failure && (to.fullPath !== desiredPath || to.fullPath === requestedPath)) {
      requestedPath = undefined
      desiredPath = to.fullPath
      onNavigate(read(to.fullPath))
    }
  })
  async function sync(route: ScreenRoute, back = false, notify = false) {
      const { objectId, section, estimateId } = route
      const target = objectId
        ? estimateId ? { name: 'object-estimate', params: { objectId, estimateId } }
          : section && section !== 'home' ? { name: 'object-section', params: { objectId, section } }
            : { name: 'object', params: { objectId } }
        : estimateId && route.page === 'estimates' ? { name: 'estimates', params: { estimateId } }
          : { name: route.page }
      const path = router.resolve(target).fullPath
      if (router.currentRoute.value.fullPath === path && history.location === path) return
      requestedPath = notify ? path : undefined
      desiredPath = path
      if (back && history.state.back === path) {
        router.back()
      } else if (back || router.currentRoute.value.matched.length === 0) {
        await router.replace(path)
      } else {
        await router.push(path)
      }
  }
  return { initial: read(history.location), sync, navigate: (route:ScreenRoute, back=false) => sync(route,back,true) }
}
