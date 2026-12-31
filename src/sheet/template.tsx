"use client"

import { useEffect, useState, type ReactNode } from "react"
import { installDeskBridge } from "./bridge"
import { getPageDefinition, registerPage } from "@/lib/page-registry"

const themes = { hiddenking: "隐王", archmother: "源母" } as const
type Patron = keyof typeof themes
const themeKey = "dlht.sheet.patron"

function PatronPicker() {
  const [patron, setPatron] = useState<Patron | null>(null)
  useEffect(() => {
    let saved: Patron = "hiddenking"
    try {
      if (localStorage.getItem(themeKey) === "archmother") saved = "archmother"
    } catch { /* 当前页面仍可切换。 */ }
    setPatron(saved)
  }, [])

  useEffect(() => {
    if (!patron) return
    document.documentElement.dataset.patron = patron
    window.parent.postMessage("dlht:" + patron, location.protocol === "file:" ? "*" : location.origin)
  }, [patron])

  if (!patron) return null
  return (
    <div className="patron-picker print:hidden" role="group" aria-label="守护神配色">
      {(Object.keys(themes) as Patron[]).map(key => (
        <button key={key} type="button" data-theme={key} aria-pressed={patron === key}
          title={themes[key]} aria-label={themes[key]} onClick={() => {
            setPatron(key)
            try { localStorage.setItem(themeKey, key) } catch { /* 本次有效。 */ }
          }}>
          <span>{themes[key]}</span>
        </button>
      ))}
    </div>
  )
}

export default function DeskTemplate({ children }: { children: ReactNode }) {
  const [embedded, setEmbedded] = useState(false)
  useEffect(() => {
    if (window.parent === window) return
    const local = location.protocol === "file:"
    const main = decodeURIComponent(location.pathname).endsWith("/车卡器入口.html")
    document.documentElement.dataset.dlht = main ? "sheet" : "other"
    // 筛选菜单已处理的 Esc 不再传给装备窗口。
    const keepPickerOpen = (event: KeyboardEvent) => {
      if (event.key === "Escape" && event.defaultPrevented &&
          event.target instanceof Element && event.target.closest('[role="menu"]')) {
        event.stopPropagation()
      }
    }
    if (main) {
      setEmbedded(true)
      document.body.addEventListener("keydown", keepPickerOpen)
      for (const [id, label] of [["page1", "人物档案"], ["page2", "卡组与成长"]]) {
        const page = getPageDefinition(id)
        if (page) registerPage({ ...page, label })
      }
    }
    const dispose = main ? installDeskBridge() : undefined
    const notify = () => window.parent.postMessage(main ? "dlht:sheet" : "dlht:other", local ? "*" : location.origin)
    notify()
    window.addEventListener("pageshow", notify)
    return () => {
      document.body.removeEventListener("keydown", keepPickerOpen)
      dispose?.()
      window.removeEventListener("pageshow", notify)
    }
  }, [])
  return <>{embedded && <PatronPicker />}{children}</>
}
