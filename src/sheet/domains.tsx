"use client"

import { useState } from "react"
import type { StandardCard } from "@/card/card-types"
import { embedded, domainTemplate, type DomainCard } from "@/app/catalog"
import { CardFace, useCatalog, usePreview } from "@/app/faces"

type PickCard = (card: StandardCard) => void

export function DomainNav({tier, change}: {tier: number | null; change: (tier: number | null) => void}) {
  if (!embedded()) return null
  return <div className="dlh-domain-nav">
    <button type="button" aria-expanded={tier !== null} onClick={() => change(tier === null ? 0 : null)}>
      异锁领域卡 <span aria-hidden>▶</span>
    </button>
    {tier !== null && <div>
      {["全部位阶", "Tier 1", "Tier 2", "Tier 3", "Tier 4", "Legendary"].map((label, i) =>
        <button type="button" key={label} onClick={() => change(i)} aria-pressed={tier === i}>{label}</button>)}
    </div>}
  </div>
}

function DomainOption({card, select}: {card: DomainCard; select: PickCard}) {
  const {events, preview} = usePreview(card, "加入卡组", () => select(domainTemplate(card)), false)
  return <>
    <button type="button" className="dlh-domain-option" aria-label={card.title} {...events}>
      <CardFace id={card.id} title={card.title} />
    </button>
    {preview}
  </>
}

export function DomainPanel({tier, select}: {tier: number; select: PickCard}) {
  const {catalog, error, retry} = useCatalog()
  const [query, search] = useState("")
  if (!catalog) return error ? <button type="button" onClick={retry}>{error} · 重试</button> : <>正在翻阅…</>
  const cards = catalog.domains.filter(card =>
    (!tier || tier === card.tier) && [card.title, card.description, card.effects, card.kind, card.rank]
      .some(text => text.toLowerCase().includes(query.trim().toLowerCase())))
  return <div className="dlh-domains">
    <div>
      <input type="search" aria-label="搜索异锁领域卡" placeholder="搜索卡名、类别或效果"
        value={query} onChange={e => search(e.target.value)} />
      <span>{cards.length} 张</span>
    </div>
    <section key={tier} aria-label="异锁领域卡">
      {cards.map(card => <DomainOption key={card.id} card={card} select={select} />)}
      {!cards.length && <p>未找到匹配的异锁领域卡</p>}
    </section>
  </div>
}
