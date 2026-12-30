"use client"

import { useEffect, type ReactNode } from "react"
import { useSheetStore } from "@/lib/sheet-store"
import { prepareSheetForExport } from "@/character/storage/sheet-image-projection"
import { getPageDefinition, registerPage } from "@/lib/page-registry"

async function readPlayer() {
  const sheet = await prepareSheetForExport(useSheetStore.getState().sheetData)
  const { schemaVersion, name, characterImage, hp, hpMax, armorBoxes, armorMax,
    stress, stressMax, hope, hopeMax } = sheet
  return { schemaVersion, name, characterImage, hp, hpMax, armorBoxes, armorMax,
    stress, stressMax, hope, hopeMax }
}

export default function DeskTemplate({ children }: { children: ReactNode }) {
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
      document.body.addEventListener("keydown", keepPickerOpen)
      for (const [id, label] of [["page1", "人物档案"], ["page2", "卡组与成长"]]) {
        const page = getPageDefinition(id)
        if (page) registerPage({ ...page, label })
      }
    }
    const receive = async (event: MessageEvent) => {
      if (!main || event.source !== window.parent || event.data !== "dlht:read-player") return
      if (local ? !["file://", "null"].includes(event.origin) : event.origin !== location.origin) return
      const port = event.ports[0]
      if (!port) return
      try {
        port.postMessage({ player: await readPlayer() })
      } catch {
        port.postMessage({ error: "无法读取角色，请检查存档与立绘" })
      } finally {
        port.close()
      }
    }
    window.addEventListener("message", receive)
    const notify = () => window.parent.postMessage(main ? "dlht:sheet" : "dlht:other", local ? "*" : location.origin)
    notify()
    window.addEventListener("pageshow", notify)
    return () => {
      document.body.removeEventListener("keydown", keepPickerOpen)
      window.removeEventListener("message", receive)
      window.removeEventListener("pageshow", notify)
    }
  }, [])
  return children
}
