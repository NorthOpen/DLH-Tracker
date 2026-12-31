import type { SheetData } from "@/lib/sheet-data"
import type { WeaponSlot } from "@/automation/equipment/types"
import { sanitizeEquipmentModifierContributions } from "@/automation/equipment/contribution-utils"
import { reconcileFinalInput } from "@/automation/core/final-input-reconciliation"
import { writeTargetValue } from "@/automation/core/target-accessors"
import { applyAutoCalculationForTargets, isTargetAutoCalculationEnabled } from "@/automation/core/target-sync"

export function deskWeapons(sheet: SheetData) {
  const { primary, secondary, inventory } = sheet.equipment.weaponSlots
  return { primary, secondary, inventory0: inventory[0], inventory1: inventory[1] }
}

export type DeskPatch = {
  values?: ([number, number] | null)[]
  weapons?: Partial<ReturnType<typeof deskWeapons>>
}

export class DeskError extends Error {}

// 和车卡器自己的装备迁移一样，仅接受武器栏字段，保留撤销时随原武器恢复的修正。
function weapon(slot: WeaponSlot): WeaponSlot {
  if (!slot || ![slot.name, slot.trait, slot.damage, slot.feature].every(value => typeof value === "string"))
    throw new DeskError("武器信息不完整")
  const { name, trait, damage, feature } = slot
  const modifierContributions = sanitizeEquipmentModifierContributions(slot.modifierContributions)
  if (!Array.isArray(slot.modifierContributions) || modifierContributions.length !== slot.modifierContributions.length ||
      modifierContributions.some(item => !Number.isFinite(item.editable.value)))
    throw new DeskError("武器修正无效")
  return { name, trait, damage, feature, modifierContributions }
}

const targets = ["hpMax", "armorMax", "stressMax", "hopeMax"] as const
const tracks = ["hp", "armorBoxes", "stress"] as const
const limits = [18, 12, 18, 12] // 希望的 JSON 导入范围大于角色表加号的可选范围

// 在运行时和非当前存档上使用相同的规则。先算装备，再按一次手动终值编辑处理明确修改的上限。
export function applyDeskPatch(sheet: SheetData, { values, weapons }: DeskPatch): SheetData {
  let next = sheet
  if (weapons !== undefined) {
    if (!weapons || typeof weapons !== "object" || Array.isArray(weapons)) throw new DeskError("武器栏无效")
    const slots = deskWeapons(next)
    for (const [key, value] of Object.entries(weapons)) {
      if (!Object.hasOwn(slots, key)) throw new DeskError("武器栏无效")
      slots[key as keyof typeof slots] = weapon(value)
    }
    next = applyAutoCalculationForTargets({
      ...next,
      equipment: {
        ...next.equipment,
        weaponSlots: { primary: slots.primary, secondary: slots.secondary, inventory: [slots.inventory0, slots.inventory1] },
      },
    })
  }
  if (values === undefined) return next
  if (!Array.isArray(values) || values.length !== 4) throw new DeskError("角色数值不完整")
  for (const [i, pair] of values.entries()) {
    if (pair === null) continue
    if (!Array.isArray(pair) || pair.length !== 2 || !pair.every(Number.isInteger)) throw new DeskError("角色数值无效")
    const [current, max] = pair
    if (max < (i === 1 ? 0 : 1) || max > limits[i] || current < 0 || current > max)
      throw new DeskError("资源数值超过车卡器可用范围")
    const target = targets[i]
    if (target === "hopeMax") {
      next = { ...next, hope: current, hopeMax: max }
      continue
    }
    if (Number(next[target]) !== max) {
      const auto = isTargetAutoCalculationEnabled(next.modifierState?.targetStates?.[target])
      next = auto ? reconcileFinalInput(next, target, max) : writeTargetValue(next, target, max)
      next = applyAutoCalculationForTargets(next)
      // 没有基础来源时，首次提交会创建手动基础值。现有加值也应计入目标终值。
      if (auto && Number(next[target]) !== max) next = applyAutoCalculationForTargets(reconcileFinalInput(next, target, max))
      if (Number(next[target]) !== max) throw new DeskError("上限与自动修正冲突，请检查角色表")
    }
    const marked = i === 2 ? current : max - current
    next = { ...next, [tracks[i]]: Array.from({ length: limits[i] }, (_, index) => index < marked) }
  }
  return applyAutoCalculationForTargets(next)
}
