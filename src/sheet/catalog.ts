import type { WeaponSlot } from "@/automation/equipment/types"
import type { StandardCard } from "@/card/card-types"

export interface GunCard {
  id: string
  group: string
  title: string
  model: string
  slot: WeaponSlot
}

export interface DomainCard {
  id: string
  tier: number
  rank: string
  title: string
  kind: string
  description: string
  effects: string
}

export type Catalog = { guns: GunCard[]; domains: DomainCard[] }

export function embedded() {
  // Cloudflare Pages 会去掉 .html，本地离线入口仍带后缀。
  return typeof window !== "undefined" && window.parent !== window &&
    /\/车卡器入口(?:\.html)?$/.test(decodeURIComponent(location.pathname))
}

export function inDeck(card?: StandardCard) {
  return embedded() && card?.type === "domain" && card.id?.startsWith("dlht_p_")
}

export function domainTemplate(card: DomainCard): StandardCard {
  return {
    standarized: true,
    id: card.id, name: card.title, type: "domain", class: "异锁",
    description: card.description, hint: card.effects,
    cardSelectDisplay: { item1: "异锁", item2: card.kind, item3: card.rank }
  }
}

// file:// 下不同文档的来源可为 null，以一次性的端口接收指定父窗口的答复。
function request<T>(key: "face" | "catalog", id?: string, full?: boolean): Promise<T> {
  return new Promise((resolve, reject) => {
    const { port1, port2 } = new MessageChannel()
    const timer = window.setTimeout(() => {
      port1.close()
      reject(Error("卡牌工坊未响应"))
    }, 15000)
    port1.onmessage = ({data}) => {
      clearTimeout(timer)
      port1.close()
      if (data?.[key]) resolve(data[key])
      else reject(Error(data?.error || "无法读取卡牌"))
    }
    window.parent.postMessage({ type: "dlht:cards", id, full },
      location.protocol === "file:" ? "*" : location.origin, [port2])
  })
}

let cards: Promise<Catalog> | undefined

export function readCatalog() {
  if (!cards) cards = request<Catalog>("catalog").catch(error => {
    cards = undefined
    throw error
  })
  return cards
}

// 保留小图和最近查看的五张原图。组件卸载时由各自的 effect 释放临时 URL。
const thumbs = new Map<string, Promise<Blob>>()
const originals = new Map<string, Promise<Blob>>()

export function readFace(id: string, full: boolean) {
  const cache = full ? originals : thumbs
  const result = cache.get(id) ?? request<Blob>("face", id, full).catch(error => {
    cache.delete(id)
    throw error
  })
  cache.delete(id)
  cache.set(id, result)
  if (full && cache.size > 5) cache.delete(cache.keys().next().value!)
  return result
}
