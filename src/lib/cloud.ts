// Firestore reads/writes. Layout (everything under the signed-in user):
//   users/{uid}                    { version, settings }
//   users/{uid}/groups/{id}        category groups
//   users/{uid}/categories/{id}
//   users/{uid}/bills/{id}
//   users/{uid}/transactions/{id}
//   users/{uid}/goals/{id}
//   users/{uid}/needs/{id}         需求
//   users/{uid}/box/{id}           需求物資箱
//   users/{uid}/photos/{id}        compressed JPEG data URLs, read one at a time (not part of Data)
import { collection, deleteDoc, doc, getDoc, getDocs, onSnapshot, setDoc, writeBatch, type Firestore, type WriteBatch } from 'firebase/firestore'
import type { Data, Settings } from './types'

export const LISTS = ['groups', 'categories', 'bills', 'transactions', 'goals', 'needs', 'box'] as const
export type ListKey = (typeof LISTS)[number]
type Item = { id: string }

const withoutId = <T extends Item>({ id: _id, ...rest }: T) => rest

/**
 * Live view of all my data. Calls onData(null) when the account has no data yet (first sign-in).
 * Firestore answers from the offline cache first, then from the server, then on every change.
 */
export function listenAll(db: Firestore, uid: string, onData: (d: Data | null) => void, onError: (err: Error) => void): () => void {
  const lists: Partial<Record<ListKey, Item[]>> = {}
  let settings: Settings | null = null
  let missing = false

  const emit = () => {
    if (missing) return onData(null)
    if (!settings || LISTS.some((k) => !lists[k])) return
    onData({
      version: 1,
      settings,
      groups: lists.groups as Data['groups'],
      categories: lists.categories as Data['categories'],
      bills: lists.bills as Data['bills'],
      transactions: lists.transactions as Data['transactions'],
      goals: lists.goals as Data['goals'],
      needs: lists.needs as Data['needs'],
      box: lists.box as Data['box'],
    })
  }

  const unsubs = [
    onSnapshot(
      doc(db, 'users', uid),
      { includeMetadataChanges: true },
      (snap) => {
        if (!snap.exists()) {
          // An empty cache on a new device does not mean the account is empty; wait for the server
          if (snap.metadata.fromCache) return
          missing = true
        } else {
          missing = false
          settings = (snap.data() as { settings: Settings }).settings
        }
        emit()
      },
      onError,
    ),
    ...LISTS.map((k) =>
      onSnapshot(
        collection(db, 'users', uid, k),
        (snap) => {
          lists[k] = snap.docs.map((d) => ({ ...d.data(), id: d.id }) as Item)
          emit()
        },
        onError,
      ),
    ),
  ]
  return () => unsubs.forEach((u) => u())
}

/** Writes resolve once the server has them; offline they wait in the queue and upload later. */
export function cloudOps(db: Firestore, uid: string) {
  const userRef = doc(db, 'users', uid)
  const ref = (k: ListKey, id: string) => doc(db, 'users', uid, k, id)

  return {
    put: (k: ListKey, item: Item) => setDoc(ref(k, item.id), withoutId(item)),
    del: (k: ListKey, id: string) => deleteDoc(ref(k, id)),
    putSettings: (settings: Settings) => setDoc(userRef, { version: 1, settings }, { merge: true }),
    putPhoto: (id: string, photo: { data: string; w: number; h: number }) =>
      setDoc(doc(db, 'users', uid, 'photos', id), { ...photo, createdAt: new Date().toISOString() }),
    getPhoto: async (id: string) => {
      const s = await getDoc(doc(db, 'users', uid, 'photos', id))
      return s.exists() ? ((s.data() as { data: string }).data ?? '') : ''
    },
    delPhoto: (id: string) => deleteDoc(doc(db, 'users', uid, 'photos', id)),

    /** Replace everything (first upload, restore from backup). Written in batches of up to 450. */
    async replaceAll(d: Data) {
      const steps: ((b: WriteBatch) => void)[] = []
      for (const k of LISTS) {
        const existing = await getDocs(collection(db, 'users', uid, k))
        existing.docs.forEach((x) => steps.push((b) => b.delete(x.ref)))
      }
      for (const k of LISTS) (d[k] as Item[]).forEach((item) => steps.push((b) => b.set(ref(k, item.id), withoutId(item))))
      // The user document goes last, so other devices only see the account as ready once everything is there
      steps.push((b) => b.set(userRef, { version: 1, settings: d.settings }))
      for (let i = 0; i < steps.length; i += 450) {
        const batch = writeBatch(db)
        steps.slice(i, i + 450).forEach((s) => s(batch))
        await batch.commit()
      }
    },
  }
}

export type CloudOps = ReturnType<typeof cloudOps>
