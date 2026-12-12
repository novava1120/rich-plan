// Photo thumbnails, full-size viewer, and the picker used by the 記一筆 / 需求 forms.
import { useEffect, useRef, useState } from 'react'
import { getPhoto, savePhoto } from '../lib/store'
import { compressPhoto, type Photo } from '../lib/photo'
import { Icon, Sheet } from './ui'

export const MAX_PHOTOS = 3

/** Loads a saved photo by id (cached after the first load). */
function usePhotoData(id: string | undefined) {
  const [data, setData] = useState('')
  const [missing, setMissing] = useState(false)
  useEffect(() => {
    if (!id) return
    let alive = true
    getPhoto(id).then((d) => {
      if (!alive) return
      setData(d)
      setMissing(!d)
    })
    return () => {
      alive = false
    }
  }, [id])
  return { data, missing }
}

function Img({ id, src, className }: { id?: string; src?: string; className: string }) {
  const { data, missing } = usePhotoData(src ? undefined : id)
  const url = src || data
  if (missing) return <span className={`${className} grid place-items-center text-[11px] text-muted`}>讀不到</span>
  return url ? <img src={url} alt="" className={className} /> : <span className={`${className} bg-wash`} />
}

/** Read-only thumbnails; tap one to see it full size. */
export function Thumbs({ ids }: { ids?: string[] }) {
  const [open, setOpen] = useState<string | null>(null)
  if (!ids?.length) return null
  return (
    <>
      <div className="flex gap-1.5">
        {ids.map((id) => (
          <button
            key={id}
            type="button"
            aria-label="查看照片"
            onClick={(e) => {
              e.stopPropagation()
              setOpen(id)
            }}
            className="border border-hair"
          >
            <Img id={id} className="block w-14 h-14 object-cover" />
          </button>
        ))}
      </div>
      {open && (
        <Sheet title="照片" onClose={() => setOpen(null)}>
          <Img id={open} className="block w-full h-auto" />
        </Sheet>
      )}
    </>
  )
}

type Item = { id: string } | Photo

/** Photos picked in a form stay in memory until it is saved, so cancelling uploads nothing. */
export function usePhotoPicker(initialIds: string[] = []) {
  const [items, setItems] = useState<Item[]>(() => initialIds.map((id) => ({ id })))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function add(files: File[]) {
    const room = MAX_PHOTOS - items.length
    const picked = files.slice(0, room)
    if (!picked.length) return
    setBusy(true)
    setError('')
    for (const f of picked) {
      try {
        const p = await compressPhoto(f)
        setItems((list) => [...list, p])
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err))
      }
    }
    setBusy(false)
  }

  return {
    items,
    busy,
    error,
    add,
    remove: (i: number) => setItems((list) => list.filter((_, j) => j !== i)),
    reset: () => setItems([]),
    /** Saves the new photos and returns every id to keep on the record. */
    async commit(): Promise<string[]> {
      const ids: string[] = []
      for (const it of items) ids.push('id' in it ? it.id : await savePhoto(it))
      return ids
    },
  }
}

export type PhotoPicker = ReturnType<typeof usePhotoPicker>

export function PhotoField({ picker }: { picker: PhotoPicker }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <div className="flex flex-col gap-1.5">
      <span className="lbl">照片（選填，最多 {MAX_PHOTOS} 張）</span>
      <div className="flex gap-1.5 flex-wrap">
        {picker.items.map((it, i) => (
          <span key={'id' in it ? it.id : i} className="relative border border-hair">
            {'id' in it ? <Img id={it.id} className="block w-16 h-16 object-cover" /> : <Img src={it.data} className="block w-16 h-16 object-cover" />}
            <button
              type="button"
              aria-label="移除這張照片"
              onClick={() => picker.remove(i)}
              className="absolute -top-2 -right-2 w-6 h-6 grid place-items-center bg-paper border border-ink text-ink"
            >
              <Icon name="x" size={12} />
            </button>
          </span>
        ))}
        {picker.items.length < MAX_PHOTOS && (
          <button type="button" disabled={picker.busy} onClick={() => input.current?.click()} className="w-16 h-16 border border-dashed border-line text-muted text-xs">
            {picker.busy ? '處理中…' : '＋ 照片'}
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          const files = [...(e.target.files ?? [])]
          e.target.value = ''
          void picker.add(files)
        }}
      />
      {picker.error && <span className="text-sm text-over">{picker.error}</span>}
    </div>
  )
}

/** Photos shown full width (detail pages); tap one to see it on its own. */
export function Gallery({ ids }: { ids?: string[] }) {
  const [open, setOpen] = useState<string | null>(null)
  if (!ids?.length) return null
  return (
    <>
      <div className="flex flex-col gap-2">
        {ids.map((id) => (
          <button key={id} type="button" aria-label="放大照片" onClick={() => setOpen(id)} className="border border-hair">
            <Img id={id} className="block w-full h-auto min-h-24" />
          </button>
        ))}
      </div>
      {open && (
        <Sheet title="照片" onClose={() => setOpen(null)}>
          <Img id={open} className="block w-full h-auto" />
        </Sheet>
      )}
    </>
  )
}
