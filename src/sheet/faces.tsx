"use client"

import { useEffect, useRef, useState, type MouseEvent, type PointerEvent, type FocusEvent } from "react"
import { createPortal } from "react-dom"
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

export function CardFace({id, title, full = false}: Face & {full?: boolean}) {
  const ref = useRef<HTMLSpanElement>(null)
  const [src, setSrc] = useState("")
  const [error, setError] = useState("")
  useEffect(() => {
    let alive = true, url = ""
    setSrc("")
    setError("")
    const load = () => readFace(id, full).then(blob => {
      if (alive) setSrc(url = URL.createObjectURL(blob))
    }, reason => { if (alive) setError(reason.message) })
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
  }, [id, full])
  return <span className="dlh-face" ref={ref} data-face={id} aria-busy={!src && !error}>
    {src ? <img src={src} alt={title} draggable={false} /> : <span>{error || title}</span>}
  </span>
}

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

// 预览通过 portal 绘制，越过卡组的滚动容器，并始终留出原来的点击区域。
export function usePreview(face: Face | undefined, label: string, action: () => void, hover = true) {
  const [anchor, setAnchor] = useState<DOMRect>()
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!anchor) return
    const hide = () => setAnchor(undefined)
    window.addEventListener("scroll", hide, true)
    window.addEventListener("resize", hide)
    return () => {
      window.removeEventListener("scroll", hide, true)
      window.removeEventListener("resize", hide)
    }
  }, [anchor])
  if (!face) return {events: {}, preview: null}
  const show = (node: HTMLElement) => { if (hover) setAnchor(node.getBoundingClientRect()) }
  const hide = () => setAnchor(undefined)
  const events = {
    onPointerEnter(e: PointerEvent<HTMLElement>) { if (e.pointerType === "mouse") show(e.currentTarget) },
    onPointerLeave: hide,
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
  if (!anchor) return {events, preview: null}
  const ratio = face.id.startsWith("gun_") ? 1.4 : 1 / 1.4
  const room = Math.max(anchor.left, innerWidth - anchor.right) - 22
  const width = Math.min(ratio > 1 ? 720 : 496, (innerHeight - 32) * ratio, innerWidth - 24,
    Math.max(room, Math.min(340, innerWidth - 24)))
  const left = anchor.left > innerWidth - anchor.right ? Math.max(12, anchor.left - width - 10)
    : Math.min(innerWidth - width - 12, anchor.right + 10)
  const top = Math.max(16, Math.min(innerHeight - width / ratio - 16, anchor.top + (anchor.height - width / ratio) / 2))
  return {events, preview: createPortal(
    <div className="dlh-hover" style={{left, top, width}}><CardFace {...face} full /></div>, document.body)}
}
