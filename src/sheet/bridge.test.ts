import { Storage } from "happy-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { defaultSheetData } from "@/lib/default-sheet-data"
import { useSheetStore } from "@/lib/sheet-store"
import { addCharacterToMetadataList, setActiveCharacterId } from "@/lib/multi-character-storage"
import { loadCharacterSheet, saveCharacterSheet } from "@/character/storage/character-save-storage"
import { deskSaveChanged, handleDeskRequest } from "./bridge"
import { applyDeskPatch, deskWeapons } from "./desk-resources"

const gun = { name: "测试枪械", trait: "双手/远", damage: "敏捷: 2 生命点", feature: "测试", modifierContributions: [] }
const runtime = () => useSheetStore.getState().sheetData
let a: string, b: string

beforeEach(async () => {
  vi.stubGlobal("localStorage", new Storage())
  a = addCharacterToMetadataList("一号")!.id
  b = addCharacterToMetadataList("二号")!.id
  const sheet = { ...structuredClone(defaultSheetData), name: "同名角色", characterBackground: "旧角色背景" }
  await saveCharacterSheet(a, sheet)
  await saveCharacterSheet(b, sheet)
  useSheetStore.getState().replaceSheetData(sheet)
  deskSaveChanged(a, false)
  setActiveCharacterId(b) // 模拟另一个标签页切到同名存档
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe("DLHT 存档联动", () => {
  it("按绑定 ID 只读取掷骰用的属性与经历", async () => {
    useSheetStore.getState().setSheetData({ experience: ["追踪"], experienceValues: ["+3"] })
    const result = await handleDeskRequest({ type: "dlht:modifiers", id: a })
    expect(result).toEqual({ id: a, traits: Array(6).fill(""), experiences: [["追踪", "+3"]] })
    expect(await handleDeskRequest({ type: "dlht:modifiers", id: b })).not.toEqual(result)
  })

  it("读取本页正在编辑的角色并按存档 ID 区分同名角色", async () => {
    await expect(handleDeskRequest({ type: "dlht:list" })).resolves.toMatchObject({
      activeId: a, saves: [{ id: a, saveName: "一号", name: "同名角色" }, { id: b, saveName: "二号", name: "同名角色" }],
    })
    useSheetStore.getState().setSheetData({ name: "新名字" })
    await expect(handleDeskRequest({ type: "dlht:read" })).resolves.toMatchObject({ id: a, player: { name: "新名字" } })
    await expect(handleDeskRequest({ type: "dlht:read", id: b })).resolves.toMatchObject({ id: b, player: { name: "同名角色" } })
  })

  it("把剩余生命和护甲换算为已标记格，且上限在加载和自动计算后仍然有效", async () => {
    await handleDeskRequest({ type: "dlht:sync", id: a, values: [[4, 7], [1, 3], [4, 8], [3, 5]], weapons: { secondary: gun } })
    for (const sheet of [runtime(), (await loadCharacterSheet(a))!]) {
      useSheetStore.getState().replaceSheetData(sheet)
      expect(runtime()).toMatchObject({
        name: "同名角色", characterBackground: "旧角色背景", hpMax: 7, armorMax: 3, stressMax: 8, hopeMax: 5, hope: 3,
      })
      expect(runtime().hp!.filter(Boolean)).toHaveLength(3)
      expect(runtime().armorBoxes!.filter(Boolean)).toHaveLength(2)
      expect(runtime().stress!.filter(Boolean)).toHaveLength(4)
      expect(deskWeapons(runtime()).secondary).toEqual(gun)
    }
  })

  it("对非当前存档顺序应用单项补丁，保留其余武器槽和当前编辑", async () => {
    const untouched = runtime()
    await Promise.all([
      handleDeskRequest({ type: "dlht:sync", id: b, values: [null, null, [2, 6], [1, 6]], weapons: { primary: gun } }),
      handleDeskRequest({ type: "dlht:sync", id: b, values: [null, null, null, [4, 6]], weapons: { inventory1: gun } }),
    ])
    expect(runtime()).toBe(untouched)
    const stored = (await loadCharacterSheet(b))!
    expect(stored.hope).toBe(4)
    expect(stored.stress!.filter(Boolean)).toHaveLength(2)
    expect(deskWeapons(stored)).toMatchObject({ primary: gun, inventory1: gun, secondary: { name: "" } })
    await handleDeskRequest({ type: "dlht:sync", id: b, weapons: { inventory1: deskWeapons(untouched).inventory1 } })
    const reverted = (await loadCharacterSheet(b))!
    expect(deskWeapons(reverted)).toMatchObject({ primary: gun, inventory1: { name: "" } })
    expect(reverted.hope).toBe(4)
  })

  it("拒绝缺失的存档、非法资源或武器，失败后可继续写入", async () => {
    const before = runtime()
    await expect(handleDeskRequest({ type: "dlht:sync", id: "missing", weapons: { primary: gun } })).rejects.toThrow("不存在")
    await expect(handleDeskRequest({ type: "dlht:sync", id: a, values: [[8, 7], null, null, null] })).rejects.toThrow("范围")
    expect(() => applyDeskPatch(before, { weapons: { primary: { ...gun, name: null! } } })).toThrow("不完整")
    expect(runtime()).toBe(before)
    await handleDeskRequest({ type: "dlht:sync", id: a, values: [null, [0, 0], null, [1, 6]] })
    expect(runtime().hope).toBe(1)
    expect(runtime().armorBoxes!.some(Boolean)).toBe(false)
  })

  it("存档元数据写入失败时，车卡器回滚存档内容，界面仍保持原值", async () => {
    const before = runtime()
    const previous = await loadCharacterSheet(a)
    const disk = localStorage
    vi.spyOn(console, "error").mockImplementation(() => {})
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => disk.getItem(key),
      setItem(key: string, value: string) {
        if (key === "dh_character_list") throw new Error("quota")
        disk.setItem(key, value)
      },
    })
    await expect(handleDeskRequest({ type: "dlht:sync", id: a, weapons: { primary: gun } })).rejects.toThrow("quota")
    expect(runtime()).toBe(before)
    expect(await loadCharacterSheet(a)).toEqual(previous)
  })
})
