import { useEffect, useRef, useState, type ReactNode } from 'react'
import { IconX } from '@tabler/icons-react'

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal() }, [])
  return (
    <dialog ref={ref} aria-label={title} onClose={onClose} className="print-area m-auto max-h-[90dvh] rounded-2xl bg-white p-5 text-n-900 backdrop:bg-n-900/40" style={{ width: `min(${wide ? 760 : 480}px, calc(100vw - 24px))` }}>
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 className="text-2xl">{title}</h2>
        <button type="button" className="no-print grid size-11 place-items-center rounded-full text-n-500 hover:bg-n-100" aria-label="Fechar" onClick={onClose}><IconX size={20} /></button>
      </div>
      {children}
    </dialog>
  )
}

/** Botão com painel flutuante; fecha com Esc ou clique fora. */
export function Popover({ button, label, className = 'btn', children, align = 'left' }: { button: ReactNode; label: string; className?: string; align?: 'left' | 'right'; children: (close: () => void) => ReactNode }) {
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLButtonElement>(null)
  const close = () => { setPos(null); btn.current?.focus() }
  useEffect(() => {
    if (!pos) return
    const out = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setPos(null) }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    const move = () => setPos(null)
    document.addEventListener('pointerdown', out)
    document.addEventListener('keydown', key)
    window.addEventListener('resize', move)
    return () => { document.removeEventListener('pointerdown', out); document.removeEventListener('keydown', key); window.removeEventListener('resize', move) }
  }, [pos])
  const toggle = () => {
    if (pos) return setPos(null)
    const r = btn.current!.getBoundingClientRect()
    const left = Math.max(8, Math.min(align === 'right' ? r.right - 260 : r.left, window.innerWidth - 268))
    setPos({ left, top: Math.max(8, Math.min(r.bottom + 4, window.innerHeight - 320)) })
  }
  return (
    <div ref={ref} className="inline-block">
      <button ref={btn} type="button" className={className} aria-label={label} aria-expanded={!!pos} onClick={toggle}>{button}</button>
      {pos && <div className="fixed z-40 max-h-[310px] w-[260px] overflow-auto rounded-lg border border-n-200 bg-white p-2 text-left" style={pos}>{children(close)}</div>}
    </div>
  )
}

export const MenuItem = ({ icon, children, onClick }: { icon: ReactNode; children: ReactNode; onClick: () => void }) => (
  <button type="button" className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-n-600 hover:bg-n-100" onClick={onClick}>{icon}{children}</button>
)
