"use client"

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { ChevronUp, ChevronDown, ChevronRight, Expand } from "lucide-react"
import type { WeaponSlot } from "@/automation/equipment/types"
import { embedded, type GunCard } from "@/app/catalog"
import { CardFace, FaceDialog, useCatalog, usePreview } from "@/app/faces"
import { dragCard, flipDirection, followCard, poseCard } from "@/app/card3d"

export function WeaponName({name, choose}: {name: string; choose: () => void}) {
  const {catalog} = useCatalog(Boolean(name))
  const card = catalog?.guns.find(c => c.title === name)
  const {events, preview} = usePreview(card, "更换武器", choose)
  return <>
    <button type="button" onClick={choose} {...events} data-arm={card?.id}
      className="flex-1 text-sm text-left px-2 py-0.5 hover:bg-gray-50 focus:outline-none">
      {name || <span className="print:hidden">选择武器</span>}
    </button>
    {preview}
  </>
}

type Select = (slot: WeaponSlot) => void

const shortNames: Record<string,string> = {
  "手枪与左轮": "手枪", "全尺寸长管枪械": "长枪", "全自动": "全自动",
  "玄冥军火": "玄冥", "特工装备与实验火器": "特工"
}
const wrap = (step: number, count: number) => ((step % count) + count) % count
const reduced = () => matchMedia("(prefers-reduced-motion:reduce)").matches

function arc(distance: number, count: number): CSSProperties {
  // 中心段先上下错开，再向远处收拢，保持前后两张的搭叠。
  const t = Math.abs(distance)
  const side = Math.sign(distance)
  const near = Math.min(t, 1), far = Math.max(0, t-1)
  const depth = .72*near*near + .66*far
  return {
    "--offset": side * (near * (1.19 - .51*near) + .36*far),
    "--depth": -depth,
    "--angle": -side * (22*near + 12*far) + "deg",
    "--shade-depth": Math.min(.84, .48*near*near + .28*far),
    opacity: Math.max(0,Math.min(1, ((count <= 3 ? 1.53 : 2.42)-t) * 2)),
    zIndex: Math.round(100 - t*36)
  } as CSSProperties
}

type Drag = {
  id: number; x: number; y: number; at: number; pitch: number
  axis?: "x" | "y"; face: HTMLElement | null; dx: number; dy: number
}

function Drum({guns, stops, equip}: {guns: GunCard[]; stops: Map<string,number>; equip: Select}) {
  const group = guns[0].group
  const count = guns.length
  const stage = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState(stops.get(group) ?? 0)
  const [zoom, setZoom] = useState(false)
  const current = useRef(position)
  const target = useRef(position)
  const speed = useRef(0)
  const frame = useRef(0)
  const drag = useRef<Drag | null>(null)
  const flip = useRef(0)
  const activeTurn = useRef<HTMLSpanElement>(null)
  const center = Math.round(position)
  const index = wrap(center, count)
  const focus = guns[index]

  const showSide = (delta: number) => {
    const node = activeTurn.current
    if (!node) return
    flip.current += delta * 180
    node.classList.remove("dragging")
    node.style.setProperty("--turn", flip.current+"deg")
    node.dataset.reversed = String(!!(flip.current % 360))
  }

  const turn = useCallback((to: number) => {
    cancelAnimationFrame(frame.current)
    target.current = to
    stops.set(group, wrap(to,count))
    const from = current.current
    const start = performance.now()
    const duration = reduced() || to === from ? 0 : Math.min(540, 230 + Math.abs(to-from)*190)
    // 连续滚动时保留同向速度，收尾仍准确停在卡位上。
    const distance = to - from
    const slope = duration ? Math.max(0, Math.min(3, speed.current * duration / distance)) : 0
    const spin = (now: number) => {
      const t = duration ? Math.min(1,Math.max(0,(now-start)/duration)) : 1
      current.current = to - distance * (1+(3-slope)*t) * (1-t)**3
      speed.current = duration ? distance * (slope + 4*(3-slope)*t) * (1-t)**2 / duration : 0
      setPosition(current.current)
      if (t < 1) frame.current = requestAnimationFrame(spin)
    }
    spin(start)
  },[stops,group,count])

  useEffect(() => {
    const node = activeTurn.current!
    const pose = node.parentElement!
    flip.current = 0
    return () => {
      poseCard(pose,-.32,-.25)
      node.classList.remove("dragging")
      node.style.removeProperty("--turn")
      delete node.dataset.reversed
    }
  },[center])

  useEffect(() => {
    const node = stage.current!
    let delta = 0, last = 0, previous = 0
    const wheel = (e: WheelEvent) => {
      if (drag.current || e.ctrlKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
      e.preventDefault()
      const now = performance.now()
      if (now-previous > 150 || Math.sign(delta) !== Math.sign(e.deltaY)) delta = 0
      previous = now
      delta += e.deltaY * (e.deltaMode === 0 ? 1 : 40)
      if (Math.abs(delta) < 44 || now-last < 105) return
      last = now
      turn(target.current + Math.sign(delta))
      delta = 0
    }
    node.addEventListener("wheel",wheel,{passive:false})
    return () => {
      node.removeEventListener("wheel",wheel)
      cancelAnimationFrame(frame.current)
    }
  },[turn])

  const finish = (id: number, cancelled = false) => {
    const d = drag.current
    if (!d || d.id !== id) return
    drag.current = null
    if (!d.axis) return
    if (d.axis === "x") {
      showSide(cancelled ? 0 : flipDirection(d.dx,d.dy,d.pitch*1.4))
      return
    }
    const distance = current.current - d.at
    const bump = !cancelled && Math.abs(distance) > .16 ? Math.sign(distance)*.35 : 0
    turn(Math.round(current.current + bump))
  }
  const seek = (i: number) => {
    const delta = wrap(i - center,count)
    turn(center + (delta > count/2 ? delta-count : delta))
  }
  const pick = (step: number) => {
    turn(step)
    if (step === center) {
      if (flip.current % 360) showSide(-Math.sign(flip.current))
      else setZoom(true)
    }
  }
  return <>
    <div className="dlh-stage" ref={stage} tabIndex={0} role="group" aria-label="枪械卡滚筒"
      aria-roledescription="轮播" aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight Enter" onKeyDown={e => {
        if (e.key.startsWith("Arrow")) e.stopPropagation()
        if (drag.current) return
        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          e.preventDefault()
          turn(target.current + (e.key === "ArrowDown" ? 1 : -1))
        } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault()
          showSide(e.key === "ArrowRight" ? 1 : -1)
        } else if (e.target === e.currentTarget && e.key === "Enter") pick(center)
      }}
      onPointerDown={e => {
        if (e.button !== 0 || !e.isPrimary || (e.target as Element).closest(".dlh-step")) return
        const pitch = e.currentTarget.querySelector<HTMLElement>("[data-active=true]")!.offsetHeight
        const face = (e.target as Element).closest("[data-active=true]") ? activeTurn.current : null
        drag.current = {id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0,at:current.current,pitch,face}
      }}
      onPointerMove={e => {
        const d = drag.current
        if (!d || d.id !== e.pointerId || !e.buttons) return
        d.dx = e.clientX-d.x
        d.dy = e.clientY-d.y
        if (!d.axis) {
          if (Math.max(Math.abs(d.dx), Math.abs(d.dy)) < 7) return
          d.axis = d.face && d.face === activeTurn.current && Math.abs(d.dx) > Math.abs(d.dy) ? "x" : "y"
          d.at = current.current
          if (d.axis === "y") {
            cancelAnimationFrame(frame.current)
            speed.current = 0
          } else turn(center)
          e.currentTarget.setPointerCapture(d.id)
        }
        if (d.axis === "x") {
          if (!reduced()) dragCard(d.face,flip.current,d.dx,d.pitch*1.4)
          return
        }
        current.current = d.at - d.dy / (.94*d.pitch)
        setPosition(current.current)
      }}
      onPointerUp={e => finish(e.pointerId)}
      onPointerLeave={e => { if (!drag.current?.axis) finish(e.pointerId,true) }}
      onPointerCancel={e => finish(e.pointerId,true)}
      onLostPointerCapture={e => {
        // 触屏从卡面移交捕获时，卡面自己的失捕事件也会冒泡。
        if (e.target === e.currentTarget) finish(e.pointerId,true)
      }}>
      {/* 按转过的格数连续编号，两张卡的类别也能首尾相接。 */}
      <div className="dlh-orbit is-3d" data-rolling={position !== center}>
        {[-2,-1,0,1,2].map(offset => {
          const step = center + offset
          const card = guns[wrap(step,count)]
          const distance = step - position
          const active = offset === 0
          return <button type="button" className="dlh-plate" key={step} tabIndex={-1}
            style={arc(distance,count)}
            data-active={active} aria-hidden={Math.abs(offset)>1}
            aria-label={(active ? "放大" : "转到") + card.title}
            onPointerMove={e => {
              if (active && !drag.current && e.pointerType === "mouse" && !reduced()) {
                followCard(activeTurn.current!.parentElement!,e)
              }
            }}
            onPointerLeave={e => poseCard(e.currentTarget.firstElementChild,-.32,-.25)}
            onPointerUp={e => {
              // 滑动后的轻点不一定产生 click。拖动时指针已被滚筒捕获。
              if (e.pointerType === "touch" && drag.current?.id === e.pointerId && !drag.current.axis) pick(step)
            }}
            onClick={e => {
              if (e.nativeEvent instanceof PointerEvent && e.nativeEvent.pointerType === "touch") return
              pick(step)
            }}>
            <span className="card-pose sideways">
              <span className="card-turn" ref={active ? activeTurn : null}>
                <CardFace id={card.id} title={card.title} />
                <span className="preview-back" aria-hidden><CardFace id="gun_back" title="卡背" /></span>
                {active && <Expand size={16} aria-hidden />}
              </span>
            </span>
          </button>
        })}
      </div>
      <button type="button" className="dlh-step" aria-label="上一张枪械卡" onClick={() => turn(target.current-1)}>
        <ChevronUp aria-hidden />
      </button>
      <button type="button" className="dlh-step" aria-label="下一张枪械卡" onClick={() => turn(target.current+1)}>
        <ChevronDown aria-hidden />
      </button>
    </div>
    <div className="dlh-quick" role="group" aria-label="快速选卡">
      {guns.map((card,i) => <button type="button" key={card.id} title={card.title} aria-label={card.title}
        aria-pressed={index === i} onClick={() => seek(i)}>{String(i+1).padStart(2,"0")}</button>)}
    </div>
    <div className="dlh-equip">
      <div aria-live="polite">
        <strong>{focus.title}</strong>
        <span>{focus.slot.trait} · {focus.slot.damage}</span>
      </div>
      <button type="button" className="dlh-accept" onClick={() => equip(focus.slot)}>装入武器栏</button>
    </div>
    {zoom && <FaceDialog id={focus.id} title={focus.title} action={() => equip(focus.slot)}
      close={() => setZoom(false)} label="装入武器栏" />}
  </>
}

function Shelf({all, name, equip}: {all: GunCard[]; name: string; equip: Select}) {
  const groups = Array.from(new Set(all.map(c => c.group)))
  const [group, select] = useState(() => all.find(c => c.title === name)?.group ?? groups[0])
  const guns = all.filter(c => c.group === group)
  const [stops] = useState(() => new Map([[group,Math.max(0,guns.findIndex(c => c.title === name))]]))
  return <>
    <div className="dlh-groups" role="group" aria-label="枪械类别">
      {groups.map(label => <button type="button" key={label} title={label} aria-label={label}
        onClick={() => select(label)} aria-pressed={group === label}>{shortNames[label] ?? label}</button>)}
    </div>
    <Drum key={group} guns={guns} stops={stops} equip={equip} />
  </>
}

export function WeaponLibrary({children, customMode, slot}: {
  children: ReactNode; customMode: boolean; slot?: {name: string; equip: Select}
}) {
  const [open, show] = useState(false)
  const tab = useRef<HTMLButtonElement>(null)
  const back = useRef<HTMLButtonElement>(null)
  const {catalog, error, retry} = useCatalog()
  useEffect(() => {
    if (!open) return
    const narrow = matchMedia("(max-width:1019px)")
    const close = () => show(false)
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || document.querySelector("dialog[open]")) return
      event.stopPropagation()
      event.preventDefault()
      close()
    }
    const opener = tab.current!
    const list = opener.previousElementSibling as HTMLElement
    list.inert = true
    back.current?.focus()
    narrow.addEventListener("change",close)
    window.addEventListener("keydown",escape,true)
    return () => {
      window.removeEventListener("keydown",escape,true)
      narrow.removeEventListener("change",close)
      list.inert = false
      opener.focus()
    }
  },[open])
  if (!embedded() || customMode || !slot) return <>{children}</>
  return <>
    {children}
    <button type="button" className="dlh-open" ref={tab} aria-expanded={open} aria-controls="gunShelf"
      onClick={() => show(true)}>枪械卡</button>
    {open && <div className="dlh-curtain" onClick={() => show(false)} />}
    <aside id="gunShelf" className="dlh-shelf" aria-label="枪械卡" data-open={open}>
      <header>
        <h3>枪械卡</h3>
        <button type="button" ref={back} aria-label="返回武器列表" onClick={() => show(false)}><ChevronRight /></button>
      </header>
      {catalog ? <Shelf all={catalog.guns} name={slot.name} equip={slot.equip} /> :
        error ? <button type="button" onClick={retry}>{error} · 重试</button> : "正在装填…"}
    </aside>
  </>
}
