import { useState } from 'react'
import { formatCurrency } from '@/utils'

const toAmount = (value: string) => Math.max(0, parseFloat(value.replace(/[£,\s%]/g, '')) || 0)

type Person = { id: number; name: string }
/** `out` lists the people who are not sharing the item */
type Item = { name: string; amount: string; out: number[] }

const sharers = (item: Item, people: Person[]) => {
  const inOn = people.filter((p) => !item.out.includes(p.id))
  return inOn.length > 0 ? inOn : people
}

// Each item is split between the people sharing it, and the tip follows what each person had. Works in whole
// pence, so the shares always add up to the total exactly: left-over pennies go to the largest fractions of a
// penny, and to the first people on the list where those are equal.
function calculate(items: Item[], tipPercent: string, people: Person[]) {
  const pence = items.map((item) => Math.round(toAmount(item.amount) * 100))
  const billPence = pence.reduce((sum, x) => sum + x, 0)
  const tipPence = Math.round((billPence * toAmount(tipPercent)) / 100)
  const totalPence = billPence + tipPence
  const raw = people.map((p) => items.reduce((sum, item, i) => {
    const who = sharers(item, people)
    return who.includes(p) ? sum + pence[i] / who.length : sum
  }, 0) * (billPence > 0 ? totalPence / billPence : 0))
  const sharesPence = raw.map((x) => Math.floor(x + 1e-6))
  let left = totalPence - sharesPence.reduce((sum, x) => sum + x, 0)
  const order = raw.map((x, i) => ({ i, rest: Math.round((x - sharesPence[i]) * 1e6) })).sort((a, b) => b.rest - a.rest || a.i - b.i)
  const extra: number[] = []
  for (const { i } of order) { if (left <= 0) break; sharesPence[i] += 1; extra.push(i); left -= 1 }
  const equal = items.every((item) => sharers(item, people).length === people.length)

  return { billPence, tipPence, totalPence, sharesPence, equal, basePence: Math.min(...sharesPence), pennyPayers: extra.sort((a, b) => a - b) }
}

function nextPersonName(people: Person[]) {
  let n = people.length + 1
  while (people.some((p) => p.name === `Person ${n}`)) n++
  return `Person ${n}`
}

const displayName = (name: string, i: number) => name.trim() || `Person ${i + 1}`

function joinNames(names: string[]) {
  if (names.length < 2) return names.join('')
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

export default function SplitBillCalculator() {
  const [items, setItems] = useState<Item[]>([
    { name: 'Shared item', amount: '50', out: [] },
  ])
  const [people, setPeople] = useState<Person[]>([{ id: 1, name: 'Alice' }, { id: 2, name: 'Bob' }, { id: 3, name: 'Charlie' }])
  const [tipPercent, setTipPercent] = useState('0')

  const addItem = () => setItems([...items, { name: '', amount: '', out: [] }])
  const toggleShare = (i: number, id: number) => setItems(items.map((item, idx) => {
    if (idx !== i) return item
    const on = sharers(item, people).map((p) => p.id)
    const next = on.includes(id) ? on.filter((x) => x !== id) : [...on, id]
    return { ...item, out: next.length === 0 ? [] : people.map((p) => p.id).filter((x) => !next.includes(x)) }
  }))
  const removeItem = (i: number) => setItems(items.filter((_, idx) => idx !== i))
  const updateItem = (i: number, field: 'name' | 'amount', value: string) => setItems(items.map((item, idx) => idx === i ? { ...item, [field]: value } : item))
  const addPerson = () => setPeople([...people, { id: Math.max(...people.map((p) => p.id)) + 1, name: nextPersonName(people) }])
  const removePerson = (i: number) => {
    const rest = people.filter((_, idx) => idx !== i)
    setPeople(rest)
    // Ids are reused, so forget the person who left. An item that only they had goes back to everyone.
    setItems(items.map((item) => ({ ...item, out: rest.every((p) => item.out.includes(p.id)) ? [] : item.out.filter((x) => x !== people[i].id) })))
  }

  const result = calculate(items, tipPercent, people)
  const pennyPayers = result.pennyPayers.map((i) => displayName(people[i].name, i))

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center justify-between mb-2"><h3 className="text-sm font-semibold">People</h3><button type="button" aria-label="Add a person" onClick={addPerson} className="px-3 py-1 rounded-lg bg-muted text-sm font-medium hover:bg-accent">+ Add</button></div>
        <div className="flex flex-wrap gap-2">
          {people.map((p, i) => (
            <div key={p.id} className="flex items-center gap-1">
              <input type="text" aria-label={`Name of person ${i + 1}`} value={p.name} onChange={(e) => setPeople(people.map((pp, idx) => idx === i ? { ...pp, name: e.target.value } : pp))} className="w-24 rounded-lg border border-input bg-background px-2 py-1.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
              {people.length > 2 && <button type="button" aria-label={`Remove ${displayName(p.name, i)}`} onClick={() => removePerson(i)} className="min-h-8 min-w-8 rounded-lg bg-muted hover:bg-destructive/10 text-xs">x</button>}
            </div>
          ))}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2"><h3 className="text-sm font-semibold">Items</h3><button type="button" onClick={addItem} className="px-3 py-1 rounded-lg bg-primary text-primary-foreground text-sm font-medium">+ Add Item</button></div>
        <div className="space-y-2">
          {items.map((item, i) => (
            <div key={i} className="space-y-2">
            <div className="flex items-center gap-2">
              <input type="text" aria-label={`Name of item ${i + 1}`} value={item.name} onChange={(e) => updateItem(i, 'name', e.target.value)} placeholder="Item" className="flex-1 min-w-0 rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
              <div className="relative w-28 shrink-0"><span className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">£</span><input type="text" inputMode="decimal" aria-label={`Price of ${item.name || `item ${i + 1}`} in pounds`} value={item.amount} onChange={(e) => updateItem(i, 'amount', e.target.value)} className="w-full rounded-lg border border-input bg-background pl-6 pr-2 py-2 text-sm text-right font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div>
              <button type="button" aria-label={`Remove ${item.name || `item ${i + 1}`}`} onClick={() => removeItem(i)} className="min-h-8 min-w-8 rounded-lg bg-muted hover:bg-destructive/10 text-xs">x</button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-muted-foreground">Shared by</span>
              {people.map((p, pi) => {
                const on = sharers(item, people).includes(p)
                return <button key={p.id} type="button" aria-pressed={on} onClick={() => toggleShare(i, p.id)} className={`min-h-8 px-2.5 rounded-lg border text-xs font-medium ${on ? 'bg-primary/10 border-primary text-primary' : 'bg-muted border-border text-muted-foreground line-through'}`}>{displayName(p.name, pi)}</button>
              })}
            </div>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground mt-2">Tap a name to leave that person out of an item, such as wine they did not drink. The tip follows what each person had.</p>
        {items.some((item) => /^\s*£?\s*[-−–]/.test(item.amount)) && <p className="text-sm text-destructive mt-2">A minus amount counts as £0. Take a voucher or a discount off the price of the item it applies to.</p>}
      </div>

      <div>
        <label className="block text-sm font-semibold mb-2">Tip or service charge to add (%)</label>
        <input type="text" inputMode="decimal" value={tipPercent} onChange={(e) => setTipPercent(e.target.value)} className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Tip or service charge to add, per cent" />
        <div className="flex flex-wrap gap-2 mt-2">
          {['0', '10', '12.5', '15'].map(v => <button key={v} type="button" onClick={() => setTipPercent(v)} className="px-3 py-1 rounded-lg bg-muted text-xs font-medium hover:bg-accent">{v}%</button>)}
        </div>
        <p className="text-xs text-muted-foreground mt-2">Leave at 0% if a service charge is already included in the items above.</p>
      </div>

      <div className="rounded-2xl bg-primary/10 p-6 text-center animate-fade-in-up">
        <p className="text-sm text-muted-foreground">Total to pay</p>
        <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.totalPence / 100)}</p>
        {result.tipPence > 0 && <p className="text-sm text-muted-foreground mt-1">Bill {formatCurrency(result.billPence / 100)} + tip {formatCurrency(result.tipPence / 100)}</p>}
        {result.equal
          ? <p className="text-sm text-muted-foreground mt-1">Split {people.length} ways: <span className="font-bold">{formatCurrency(result.basePence / 100)}</span> each{pennyPayers.length > 0 && `, plus 1p from ${joinNames(pennyPayers)}`}</p>
          : <p className="text-sm text-muted-foreground mt-1">Each person pays for what they shared, as below.</p>}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {people.map((p, i) => (
          <div key={p.id} className="rounded-xl border border-border p-3 text-center">
            <p className="text-sm font-medium">{displayName(p.name, i)}</p>
            <p className="text-lg font-bold text-primary">{formatCurrency(result.sharesPence[i] / 100)}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
