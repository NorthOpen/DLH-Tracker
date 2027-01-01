"""嵌入车卡器时接入桌面卡包。只改动已验证的锚点，构建后逐字节恢复 fork。"""
from contextlib import contextmanager
from pathlib import Path

SOURCE = Path(__file__).resolve().parents[1] / "src/sheet"


def sources(sheet):
    """在写入前完成所有检查。也可用此映射进行内存中的类型检查。"""
    files = {}
    for name in ["catalog.ts", "faces.tsx", "arsenal.tsx", "domains.tsx", "../card3d.js"]:
        path = sheet / "app" / Path(name).name
        if path.exists():
            raise FileExistsError(path)
        files[path] = (None, (SOURCE / name).read_bytes())

    def patch(component, imports, changes):
        path = sheet / "components" / (component + ".tsx")
        original = path.read_bytes()
        text = original.decode("utf-8").replace("\r\n", "\n")
        for before, after in [('"use client"', '"use client"\n' + imports), *changes]:
            if text.count(before) != 1:
                raise ValueError(f"请检查车卡器版本及 {path.name} 的接入点 {before[:64]!r}")
            text = text.replace(before, after)
        files[path] = (original, text.encode("utf-8"))

    # 沿用 fork 自己的武器更新操作，触发修正值重算，并保留备用与主副手交换行为。
    patch("character-sheet", "", [
        ("weaponSlotType={currentWeaponSlot.slotType}", """weaponSlotType={currentWeaponSlot.slotType}
        deskWeapon={{
          name: currentWeaponSlot.slotType === "inventory"
            ? safeFormData.equipment.weaponSlots.inventory[currentWeaponSlot.index].name
            : safeFormData.equipment.weaponSlots[currentWeaponSlot.slotType].name,
          equip: slot => {
            const store = useSheetStore.getState()
            if (currentWeaponSlot.slotType === "inventory") store.updateInventoryWeaponSlot(currentWeaponSlot.index, slot)
            else store.updateActiveWeaponSlot(currentWeaponSlot.slotType, slot)
            setWeaponModalOpen(false)
          }
        }}""")
    ])
    patch("modals/weapon-selection-modal",
          'import { WeaponLibrary } from "@/app/arsenal"\nimport type { WeaponSlot } from "@/automation/equipment/types"', [
        ("interface WeaponModalProps {", """interface WeaponModalProps {
  deskWeapon?: {name: string; equip: (slot: WeaponSlot) => void}"""),
        ("title, weaponSlotType }: WeaponModalProps", "title, weaponSlotType, deskWeapon }: WeaponModalProps"),
        ('<div className="relative flex max-h-[95vh] w-full max-w-6xl',
         """<WeaponLibrary customMode={customMode} slot={deskWeapon}>
      <div className="relative flex max-h-[95vh] w-full max-w-6xl"""),
        ("      </div>\n    </div>\n  )",
         "      </div>\n      </WeaponLibrary>\n    </div>\n  )")
    ])
    for section in ("weapon-section", "inventory-weapon-section"):
        patch("character-sheet-sections/" + section, 'import { WeaponName } from "@/app/arsenal"', [
            ("""<button
                type="button"
                onClick={openWeaponModal}
                className="flex-1 text-sm text-left px-2 py-0.5 hover:bg-gray-50 focus:outline-none"
              >
                {slot.name || <span className="print:hidden">选择武器</span>}
              </button>""", "<WeaponName name={slot.name} choose={openWeaponModal} />")
        ])

    # 小屏沿用同一份卡种分组和筛选状态，把侧栏收进下拉框。
    patch("modals/card-selection/CardTypeSidebar", 'import { embedded } from "@/app/catalog"', [
        ('<div className="flex flex-col p-2">', """<div className="flex flex-col p-2">
      {embedded() && <select className="dlh-kind hidden" aria-label="卡牌类型"
        value={activeTab} onChange={e => onTabChange(e.target.value)}>
        {!activeTab && <option value="" disabled>选择卡牌类型</option>}
        {([["standard","标准卡牌"], ["extended","扩展卡牌"]] as const).map(([key,label]) =>
          <optgroup key={key} label={label}>
            {cardTypesByCategory[key].map(type =>
              <option key={type} value={type}>{ALL_CARD_TYPES.get(type) || getCardTypeName(type)}</option>)}
          </optgroup>)}
      </select>}""")
    ])
    patch("modals/filters/MultiSelectFilter", "", [
        ('<span className="truncate">{label}: {displayText}</span>',
         """<span className="truncate" data-compact={selected.length ? label + " " + selected.length : label}>
            {label}: {displayText}
          </span>""")
    ])

    # 领域卡走原有的 handleCardClick → selectCardForSlot。保留普通和扩展卡的筛选状态。
    patch("modals/card-selection-modal", 'import { DomainNav, DomainPanel } from "@/app/domains"', [
        ("const [searchTerm, setSearchTerm]", """const [deskTier, changeDeskTier] = useState<number | null>(null)
  const [searchTerm, setSearchTerm]"""),
        ("actions.setActiveTab(tab)", "changeDeskTier(null)\n    actions.setActiveTab(tab)"),
        ("""<CardTypeSidebar
          activeTab={state.activeTab}
          onTabChange={handleTabChange}
        />""", """<div className="dlh-sections">
          <CardTypeSidebar activeTab={deskTier === null ? state.activeTab : ""} onTabChange={handleTabChange} />
          <DomainNav tier={deskTier} change={changeDeskTier} />
        </div>"""),
        ("<ModalFilterBar>", """{deskTier !== null ? <DomainPanel tier={deskTier} select={handleCardClick} /> : <>
      <ModalFilterBar>"""),
        ("    </BaseCardModal>", "      </>}\n    </BaseCardModal>")
    ])
    patch("character-sheet-page-two-sections/card-deck-section",
          'import { inDeck } from "@/app/catalog"\nimport { usePreview } from "@/app/faces"', [
        ("  // Enhanced card type name display", """  const official = inDeck(standardCard)
  const detail = usePreview(official ? {id: standardCard.id, title: standardCard.name} : undefined,
    "更换卡牌", () => onCardClick(index))
  // Enhanced card type name display"""),
        ("const displayTypeName = (() => {", 'const displayTypeName = (() => {\n    if (official) return "异锁领域卡"'),
        ("onClick={() => onCardClick(index)}", """onClick={() => onCardClick(index)}
      data-domain={official ? standardCard.id : undefined}
      {...detail.events}"""),
        ("if (card?.name) {\n          onHover(index);", "if (card?.name && !official) {\n          onHover(index);"),
        ("{hoveredCard === index && card?.name && (", "{detail.preview}\n      {!official && hoveredCard === index && card?.name && ("),
    ])
    for name, path, full in (("ImageCard", "image-card", "true"), ("SimpleImageCard", "simple-image-card", "false")):
        patch("ui/" + path, 'import { inDeck } from "@/app/catalog"\nimport { CardFace } from "@/app/faces"', [
            (f"export function {name}(", f"""export function {name}(props: {name}Props) {{
    if (!inDeck(props.card)) return <Standard{name} {{...props}} />
    return <div className="group relative flex w-full max-w-sm flex-col overflow-hidden rounded-xl dlh-mini"
      onClick={{() => props.onClick(props.card.id)}}>
      <CardFace id={{props.card.id}} title={{props.card.name}} full={{{full}}} />
    </div>
}}

function Standard{name}(""")
        ])
    return files


@contextmanager
def inject(sheet):
    files = sources(sheet)
    written = []
    try:
        for path, (original, content) in files.items():
            if original is not None and path.read_bytes() != original:
                raise RuntimeError(f"构建期间文件有变动，请重试：{path}")
            with path.open("xb" if original is None else "wb") as stream:
                stream.write(content)
            written.append(path)
        yield
    finally:
        changed = []
        for path in reversed(written):
            original, content = files[path]
            if not path.is_file() or path.read_bytes() != content:
                changed.append(path)
            elif original is None:
                path.unlink()
            else:
                path.write_bytes(original)
        if changed:
            raise RuntimeError(f"构建期间检测到外部编辑，请核对这些文件：{changed}")
