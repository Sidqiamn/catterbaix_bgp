import { loadBranchesFromExcel } from './branches'
import { store } from './store'

export async function loadExcel(source, label) {
  try {
    const { branches, skipped } = await loadBranchesFromExcel(source)
    store.set({ branches, skipped, source: label, selectedId: null, error: '' })
  } catch (e) {
    store.set({ error: e.message || String(e) })
  }
}
