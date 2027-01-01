"use client"

import { useEffect, type ReactNode } from "react"
import { installDeskBridge } from "./bridge"
import { embedded } from "./catalog"
import { getPageDefinition, registerPage } from "@/lib/page-registry"

export default function DeskTemplate({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (window.parent === window) return
    const local = location.protocol === "file:"
    const main = embedded()
    document.documentElement.dataset.dlht = main ? "sheet" : "other"
    const applyPatron = (event: MessageEvent) => {
      if (event.source !== window.parent || (!local && event.origin !== location.origin)) return
      const { type, patron } = event.data ?? {}
      if (type !== "dlht:patron" || (patron !== "hiddenking" && patron !== "archmother")) return
      document.documentElement.dataset.patron = patron
    }
    // 筛选菜单已处理的 Esc 不再传给装备窗口。
    const keepPickerOpen = (event: KeyboardEvent) => {
      if (event.key === "Escape" && event.defaultPrevented &&
          event.target instanceof Element && event.target.closest('[role="menu"]')) {
        event.stopPropagation()
      }
    }
    if (main) {
      window.addEventListener("message", applyPatron)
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
      window.removeEventListener("message", applyPatron)
      document.body.removeEventListener("keydown", keepPickerOpen)
      dispose?.()
      window.removeEventListener("pageshow", notify)
    }
  }, [])
  return <>{children}</>
}
