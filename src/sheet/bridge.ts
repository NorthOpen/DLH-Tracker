"use client"

import { useSheetStore } from "@/lib/sheet-store"
import type { SheetData } from "@/lib/sheet-data"
import { CHARACTER_DATA_PREFIX, loadCharacterList } from "@/lib/multi-character-storage"
import { loadCharacterSheet, saveCharacterSheet } from "@/character/storage/character-save-storage"
import { prepareSheetForExport } from "@/character/storage/sheet-image-projection"
import { applyAutoCalculationForTargets } from "@/automation/core/target-sync"
import { applyDeskPatch, deskWeapons, DeskError, type DeskPatch } from "./desk-resources"

type Request =
  | { type: "dlht:list" }
  | { type: "dlht:read"; id?: string }
  | { type: "dlht:modifiers"; id: string }
  | ({ type: "dlht:sync"; id: string } & DeskPatch)

// 仅跟踪本页实际加载的存档。浏览器共享的 activeCharacterId 可能属于另一个标签页。
let activeId: string | null = null
let ready: () => void
const initialized = new Promise<void>(resolve => { ready = resolve })
let lastSaved: SheetData | undefined
const runtime = () => useSheetStore.getState().sheetData

export function deskSaveChanged(id: string | null, loading: boolean) {
  if (loading) return
  activeId = id
  lastSaved = undefined
  ready()
}

// 串行化车卡器原有的 300 ms 延迟保存与桌面请求，避免旧快照覆盖最新一次战斗操作。
let pending = Promise.resolve()
function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const result = pending.then(job)
  pending = result.then(() => undefined, () => undefined)
  return result
}

export async function autosaveDeskSheet(id: string, data: SheetData) {
  if (window === window.parent) return saveCharacterSheet(id, data)
  return enqueue(async () => {
    if (id !== activeId || data !== runtime() || data === lastSaved) return
    requireSave(id)
    await saveCharacterSheet(id, data)
    if (id === activeId) lastSaved = data
  })
}

function requireSave(id: string | null) {
  const save = loadCharacterList().characters.find(item => item.id === id)
  if (!save || !id || !localStorage.getItem(CHARACTER_DATA_PREFIX + id))
    throw new DeskError("车卡存档不存在，请重新选择存档或解除关联")
  return save
}

function listSaves() {
  const saves = loadCharacterList().characters.map(({ id, saveName }) => {
    // 列表只预览姓名，不加载或迁移每个候选人的立绘，也不修改它们的时间戳。
    let name = ""
    try {
      const value = id === activeId ? runtime() : JSON.parse(localStorage.getItem(CHARACTER_DATA_PREFIX + id) || "null")
      if (typeof value?.name === "string") name = value.name
    } catch { /* 损坏存档保留在列表，选中后由标准加载流程报错。 */ }
    return { id, saveName, name }
  })
  return { activeId, saves }
}

async function getSheet(id: string) {
  if (id === activeId) return runtime()
  const sheet = await loadCharacterSheet(id)
  if (!sheet) throw new DeskError("无法读取车卡存档")
  return id === activeId ? runtime() : applyAutoCalculationForTargets(sheet)
}

async function readPlayer(sheet: SheetData) {
  const { schemaVersion, name, characterImage, hp, hpMax, armorBoxes, armorMax, stress, stressMax, hope, hopeMax } =
    await prepareSheetForExport(sheet)
  return {
    schemaVersion, name, characterImage, hp, hpMax, armorBoxes, armorMax,
    stress, stressMax, hope, hopeMax, weapons: deskWeapons(sheet),
  }
}

export async function handleDeskRequest(request: Request) {
  await initialized
  return enqueue(async () => {
    if (request.type === "dlht:list") return listSaves()
    const { id, saveName } = requireSave(request.type === "dlht:read" && request.id === undefined ? activeId : request.id ?? null)
    const before = await getSheet(id)
    if (request.type === "dlht:read") return { id, saveName, player: await readPlayer(before) }
    if (request.type === "dlht:modifiers") {
      const traits = ["agility", "strength", "finesse", "instinct", "presence", "knowledge"] as const
      return {
        id, traits: traits.map(key => before[key]?.value),
        experiences: before.experience?.map((name, index) => [name, before.experienceValues?.[index]]) ?? [],
      }
    }

    const next = applyDeskPatch(before, request)
    requireSave(id)
    // 保存成功才更新运行时并确认。调用车卡器自己的投影、立绘和写入回滚机制。
    const persisted = await saveCharacterSheet(id, next)
    if (id === activeId) {
      lastSaved = persisted
      // 立绘写入期间若用户继续编辑，将本次补丁叠加到最新状态，保留编辑并允许自动保存。
      const current = runtime()
      const sheetData = current === before ? persisted : applyDeskPatch(current, request)
      // 补丁已经完成自动计算。普通 setSheetData 在护甲上限改变时会额外清空护甲槽。
      useSheetStore.setState({ sheetData })
    }
    return { ok: true, id }
  })
}

export function installDeskBridge() {
  const local = location.protocol === "file:"
  const receive = (event: MessageEvent) => {
    if (event.source !== window.parent) return
    if (local ? !["file://", "null"].includes(event.origin) : event.origin !== location.origin) return
    const port = event.ports[0]
    if (!port) return
    const request = event.data === "dlht:read-player" ? { type: "dlht:read" } : event.data
    if (!["dlht:read", "dlht:list", "dlht:sync", "dlht:modifiers"].includes(request?.type)) return
    void handleDeskRequest(request).then(
      reply => port.postMessage(reply),
      error => {
        if (!(error instanceof DeskError)) console.error("[DLHT] 车卡存档操作失败", error)
        port.postMessage({ error: error instanceof DeskError ? error.message : "车卡存档读写失败，请检查存档与本地空间" })
      },
    ).finally(() => port.close())
  }
  window.addEventListener("message", receive)
  return () => window.removeEventListener("message", receive)
}
