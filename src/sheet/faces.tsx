"use client"

import { memo, useCallback, useEffect, useRef, useState, type MouseEvent, type PointerEvent, type FocusEvent } from "react"
import { createPortal } from "react-dom"
import { AnimatePresence, usePresence } from "framer-motion"
import { embedded, readCatalog, readFace, type Catalog } from "@/app/catalog"

export function useCatalog(active = true) {
  const [catalog, setCatalog] = useState<Catalog>()
  const [error, setError] = useState("")
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    if (!active || !embedded()) return
    let alive = true
    setError("")
    readCatalog().then(data => { if (alive) setCatalog(data) },
      reason => { if (alive) setError(reason.message) })
    return () => { alive = false }
  }, [active, retry])
  return {catalog, error, retry: () => setRetry(i => i + 1)}
}

type Face = { id: string; title: string }

export const CardFace = memo(function CardFace({id, title, full = false, onReady}: Face & {full?: boolean; onReady?: () => void}) {
  const ref = useRef<HTMLSpanElement>(null)
  const [src, setSrc] = useState("")
  const [error, setError] = useState("")
  useEffect(() => {
    let alive = true, url = ""
    setSrc("")
    setError("")
    const load = () => readFace(id, full).then(blob => {
      if (alive) setSrc(url = URL.createObjectURL(blob))
    }, reason => {
      if (alive) {
        setError(reason.message)
        onReady?.()
      }
    })
    const watch = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return
      watch.disconnect()
      load()
    }, { rootMargin: "72px" })
    if (full) load()
    else watch.observe(ref.current!)
    return () => {
      alive = false
      watch.disconnect()
      if (url) URL.revokeObjectURL(url)
    }
  }, [id, full, onReady])
  return <span className="dlh-face" ref={ref} data-face={id} aria-busy={!src && !error}>
    {src ? <img src={src} alt={title} draggable={false} onLoad={onReady}
      onError={() => { setError("卡面加载失败"); setSrc(""); onReady?.() }} /> : <span>{error || title}</span>}
  </span>
})

type Detail = Face & { label: string; action: () => void; close: () => void }

export function FaceDialog({id, title, label, action, close}: Detail) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = dialog.current!
    node.showModal()
    // Escape 只关顶层预览，保留底层选择器及其筛选条件。
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation()
        event.preventDefault()
        close()
      }
    }
    window.addEventListener("keydown", escape, true)
    return () => {
      window.removeEventListener("keydown", escape, true)
      node.close()
    }
  }, [])
  return createPortal(
    <dialog ref={dialog} aria-label={title} className="dlh-detail" data-wide={id.startsWith("gun_")}
      onCancel={close} onClick={e => {
        e.stopPropagation()
        if (e.target === e.currentTarget) close()
      }}>
      <CardFace id={id} title={title} full />
      <div>
        <button type="button" onClick={close}>返回</button>
        <button type="button" className="dlh-accept" onClick={() => { close(); action() }}>{label}</button>
      </div>
    </dialog>, document.body)
}

function previewLayout(anchor: DOMRect, wide: boolean) {
  const ratio = wide ? 7 / 5 : 5 / 7
  const gap = 14
  const edge = 16
  const limit = document.documentElement.clientWidth - edge
  const ceiling = innerWidth <= 1050 ? 54 : edge
  const floor = innerHeight - (innerHeight > 540 ? 82 : edge)
  const target = Math.min(wide ? 552 : 368, innerHeight * (wide ? .46 : .59) * ratio)
  const leftRoom = anchor.left - gap - edge
  const rightRoom = limit - anchor.right - gap
  const above = anchor.top - gap - ceiling
  const below = floor - anchor.bottom - gap
  const sideWidth = Math.min(target, Math.max(leftRoom, rightRoom), (floor - ceiling) * ratio)
  const verticalWidth = Math.min(target, limit - edge, Math.max(above, below) * ratio)
  const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

  // 窄窗优先利用卡位上方或下方的空白，避免压住卡位、返回徽记和工具栏。
  if (sideWidth < target * .84 && verticalWidth > sideWidth) {
    const width = verticalWidth
    const left = clamp(anchor.left + (anchor.width - width) / 2, edge, limit - width)
    const top = above > below ? anchor.top - gap - width / ratio : anchor.bottom + gap
    return {left, top, width}
  }
  const width = sideWidth
  const left = leftRoom > rightRoom ? anchor.left - gap - width : anchor.right + gap
  const minTop = left < 72 && innerWidth > 1050 ? 78 : ceiling
  const top = clamp(anchor.top + (anchor.height - width / ratio) / 2, minTop, floor - width / ratio)
  return {left, top, width}
}

function HoverFace({face, anchor}: {face: Face; anchor: DOMRect}) {
  const [ready, setReady] = useState(false)
  const reveal = useCallback(() => setReady(true), [])
  const node = useRef<HTMLDivElement>(null)
  const [present, remove] = usePresence()
  useEffect(() => {
    if (present) return
    let cancelled = false
    const transitions = node.current?.getAnimations() ?? []
    Promise.allSettled(transitions.map(t => t.finished)).then(() => {
      if (!cancelled) remove?.()
    })
    return () => { cancelled = true }
  }, [present, remove])
  const layout = previewLayout(anchor, face.id.startsWith("gun_"))
  if (layout.width <= 0) return null
  return <div className="dlh-hover" ref={node} style={layout} data-visible={ready && present}>
    <CardFace id={face.id} title={face.title} full onReady={reveal} />
  </div>
}

export function usePreview(face: Face | undefined, label: string, action: () => void, hover = true) {
  const [target, setTarget] = useState<HTMLElement>()
  const [anchor, setAnchor] = useState<DOMRect>()
  const [open, setOpen] = useState(false)
  const hide = () => setTarget(undefined)
  useEffect(() => {
    if (!target || !face) return
    const delay = window.setTimeout(() => setAnchor(target.getBoundingClientRect()), 110)
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") hide() }
    window.addEventListener("keydown", escape)
    window.addEventListener("blur", hide)
    window.addEventListener("scroll", hide, true)
    window.addEventListener("resize", hide)
    return () => {
      clearTimeout(delay)
      setAnchor(undefined)
      window.removeEventListener("keydown", escape)
      window.removeEventListener("blur", hide)
      window.removeEventListener("scroll", hide, true)
      window.removeEventListener("resize", hide)
    }
  }, [target, face?.id])
  if (!face) return {events: {}, preview: null}
  const show = (node: HTMLElement) => { if (hover && !open) setTarget(node) }
  const events = {
    onPointerEnter(e: PointerEvent<HTMLElement>) { if (e.pointerType === "mouse") show(e.currentTarget) },
    onPointerDownCapture: hide,
    onPointerLeave: hide,
    onPointerCancel: hide,
    onFocus(e: FocusEvent<HTMLElement>) { if (e.currentTarget.matches(":focus-visible")) show(e.currentTarget) },
    onBlur: hide,
    onClick(e: MouseEvent<HTMLElement>) {
      e.stopPropagation()
      hide()
      if (window.matchMedia("(hover: none), (pointer: coarse)").matches) setOpen(true)
      else action()
    }
  }
  if (open) return {events, preview: <FaceDialog {...face} label={label} action={action} close={() => setOpen(false)} />}
  if (!hover) return {events, preview: null}
  return {events, preview: createPortal(
    <AnimatePresence>
      {target && anchor && <HoverFace key={face.id} face={face} anchor={anchor} />}
    </AnimatePresence>, document.body)}
}
