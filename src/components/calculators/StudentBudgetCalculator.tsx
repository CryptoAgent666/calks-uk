import { useState } from 'react'
import { formatCurrency } from '@/utils'
import { NMW_RATES } from '@/data/minimum-wage'

const DEFAULT_INCOME = [
  { id: 'loan', label: 'Maintenance Loan', amount: 10830 }, // 2026/27 England, away from home outside London (maximum)
  { id: 'grant', label: 'Grant / Bursary', amount: 0 },
  { id: 'parents', label: 'Family Support', amount: 0 },
  { id: 'job', label: 'Part-Time Job', amount: 0 },
  { id: 'savings', label: 'Savings', amount: 0 },
]

// UK averages from Save the Student's National Student Money Survey 2026 (1,419 students, published 15 September 2026).
// Phone and gym are examples: the survey figures we have do not list them.
const DEFAULT_EXPENSES = [
  { id: 'rent', label: 'Rent', amount: 551 },
  { id: 'food', label: 'Food & Groceries', amount: 155 },
  { id: 'bills', label: 'Bills (if not included)', amount: 68 },
  { id: 'transport', label: 'Transport', amount: 73 },
  { id: 'phone', label: 'Phone', amount: 20 },
  { id: 'social', label: 'Social / Going Out', amount: 105 }, // going out £60 + takeaways and eating out £45
  { id: 'clothes', label: 'Clothes', amount: 33 },
  { id: 'course', label: 'Course Materials', amount: 16 },
  { id: 'gym', label: 'Gym / Subscriptions', amount: 25 },
  { id: 'other', label: 'Other', amount: 0 },
]

const NLW_21_PLUS = NMW_RATES['21plus'].rate
const NMW_18_20 = NMW_RATES['18to20'].rate
const NI_WEEKLY_PT = 242 // Employee NI primary threshold, weekly (8% above it)
const WEEKS_PER_MONTH = 52 / 12

const DEFAULT_RENT_WEEKS = 51
const DEFAULT_TERM_WEEKS = 39

// Weeks in [min, 52]; a blank or non-numeric entry falls back to the default
function clampWeeks(raw: string, min: number, fallback: number) {
  const n = parseFloat(raw)
  return Number.isFinite(n) ? Math.min(52, Math.max(min, n)) : fallback
}

function calculate(totalIncome: number, monthlyRent: number, monthlyOther: number, rentWeeks: number, termWeeks: number) {
  // Monthly amounts become weekly at 12 months / 52 weeks, then run for the weeks each cost is actually paid
  const rentCost = (monthlyRent / WEEKS_PER_MONTH) * rentWeeks
  const otherCost = (monthlyOther / WEEKS_PER_MONTH) * termWeeks
  const annualExpenses = rentCost + otherCost
  const surplus = totalIncome - annualExpenses
  const weeklyBudget = surplus > 0 ? surplus / termWeeks : 0
  // Part-time earnings needed in term to close a shortfall
  const shortfall = surplus < 0 ? -surplus : 0
  const weeklyEarningsNeeded = shortfall / termWeeks
  return {
    rentCost, otherCost, annualExpenses, surplus, weeklyBudget, shortfall, weeklyEarningsNeeded,
    hours21: weeklyEarningsNeeded / NLW_21_PLUS,
    hours18: weeklyEarningsNeeded / NMW_18_20,
  }
}

export default function StudentBudgetCalculator() {
  // `raw` is the text as typed, `amount` the number read from it
  const [income, setIncome] = useState(DEFAULT_INCOME.map(i => ({ ...i, raw: i.amount ? String(i.amount) : '' })))
  const [expenses, setExpenses] = useState(DEFAULT_EXPENSES.map(e => ({ ...e, raw: e.amount ? String(e.amount) : '' })))
  const [rentWeeksInput, setRentWeeksInput] = useState(String(DEFAULT_RENT_WEEKS))
  const [termWeeksInput, setTermWeeksInput] = useState(String(DEFAULT_TERM_WEEKS))

  const rentWeeks = clampWeeks(rentWeeksInput, 0, DEFAULT_RENT_WEEKS)
  const termWeeks = clampWeeks(termWeeksInput, 1, DEFAULT_TERM_WEEKS)
  const rentWeeksAdjusted = parseFloat(rentWeeksInput) !== rentWeeks
  const termWeeksAdjusted = parseFloat(termWeeksInput) !== termWeeks

  const totalIncome = income.reduce((s, i) => s + i.amount, 0)
  const monthlyRent = expenses.find(e => e.id === 'rent')?.amount ?? 0
  const monthlyExpenses = expenses.reduce((s, e) => s + e.amount, 0)
  const monthlyOther = monthlyExpenses - monthlyRent
  const { rentCost, otherCost, annualExpenses, surplus, weeklyBudget, shortfall, weeklyEarningsNeeded, hours21, hours18 } =
    calculate(totalIncome, monthlyRent, monthlyOther, rentWeeks, termWeeks)

  // Amounts cannot go below zero
  const toAmount = (v: string) => Math.max(0, parseFloat(v.replace(/[£,\s]/g, '')) || 0)
  const updateIncome = (idx: number, raw: string) => setIncome(prev => prev.map((i, j) => j === idx ? { ...i, raw, amount: toAmount(raw) } : i))
  const updateExpense = (idx: number, raw: string) => setExpenses(prev => prev.map((e, j) => j === idx ? { ...e, raw, amount: toAmount(raw) } : e))

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <div>
          <h3 className="text-sm font-semibold mb-3 text-green-700 dark:text-green-400">Income for the academic year</h3>
          <div className="space-y-2">
            {income.map((item, i) => (
              <div key={item.id} className="flex items-center gap-2">
                <label htmlFor={`sb-in-${item.id}`} className="text-sm text-muted-foreground w-32 shrink-0">{item.label}</label>
                <div className="relative flex-1"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">£</span>
                  <input id={`sb-in-${item.id}`} type="text" inputMode="decimal" value={item.raw} onChange={(e) => updateIncome(i, e.target.value)} className="w-full rounded-lg border border-input bg-background px-7 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div>
              </div>
            ))}
            <div className="flex items-center justify-between pt-2 border-t border-border font-semibold text-sm">
              <span>Total income</span><span className="text-green-700 dark:text-green-400">{formatCurrency(totalIncome)}</span>
            </div>
            <p className="text-xs text-muted-foreground">£10,830 is the most that most students from England can borrow in 2026/27 living away from home outside London, and only with household income of £25,000 or less. At £47,000 it is £7,430. Care leavers can have the full loan whatever the income, and students entitled to benefits can borrow up to £12,345. Put in your own figure: the <a href="/calculator/student-maintenance-loan-calculator/" className="text-primary underline">maintenance loan calculator</a> works it out for England. Scotland, Wales and Northern Ireland have their own loans and grants.</p>
          </div>
        </div>

        <div>
          <h3 className="text-sm font-semibold mb-3 text-destructive">Monthly costs</h3>
          <div className="space-y-2">
            {expenses.map((item, i) => (
              <div key={item.id} className="flex items-center gap-2">
                <label htmlFor={`sb-ex-${item.id}`} className="text-sm text-muted-foreground w-32 shrink-0">{item.label}</label>
                <div className="relative flex-1"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">£</span>
                  <input id={`sb-ex-${item.id}`} type="text" inputMode="decimal" value={item.raw} onChange={(e) => updateExpense(i, e.target.value)} className="w-full rounded-lg border border-input bg-background px-7 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-ring" /></div>
              </div>
            ))}
            <div className="flex items-center justify-between pt-2 border-t border-border font-semibold text-sm">
              <span>Monthly total</span><span className="text-destructive">{formatCurrency(monthlyExpenses)}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="sb-rent-weeks" className="block text-sm font-medium mb-1">Rent paid for (weeks)</label>
          <input id="sb-rent-weeks" type="number" inputMode="decimal" min={0} max={52} step={1} value={rentWeeksInput} onChange={(e) => setRentWeeksInput(e.target.value)} className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
          <p className="text-xs text-muted-foreground mt-1">{rentWeeksAdjusted ? `Using ${rentWeeks} weeks (0 to 52). ` : ''}Halls contracts often run 40 to 51 weeks. A private let in England rolls on until your two months' notice ends, so count the weeks up to then, or use 52 if you keep the room all year. In a joint tenancy, one person's notice ends it for everyone.</p>
        </div>
        <div>
          <label htmlFor="sb-term-weeks" className="block text-sm font-medium mb-1">Weeks at university (all other costs)</label>
          <input id="sb-term-weeks" type="number" inputMode="decimal" min={1} max={52} step={1} value={termWeeksInput} onChange={(e) => setTermWeeksInput(e.target.value)} className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-ring" />
          <p className="text-xs text-muted-foreground mt-1">{termWeeksAdjusted ? `Using ${termWeeks} ${termWeeks === 1 ? 'week' : 'weeks'} (1 to 52). ` : ''}Food, bills and other costs are counted for these weeks. Use 52 if you stay all year.</p>
        </div>
      </div>

      <div className={`rounded-2xl p-6 text-center ${surplus >= 0 ? 'bg-green-100 dark:bg-green-950' : 'bg-destructive/10'}`} aria-live="polite">
        <p className="text-sm text-muted-foreground">{surplus >= 0 ? 'Surplus' : 'Shortfall'} for the year</p>
        <p className={`text-3xl font-bold mt-1 ${surplus >= 0 ? 'text-green-700 dark:text-green-400' : 'text-destructive'}`}>{formatCurrency(Math.abs(surplus))}</p>
        <p className="text-sm text-muted-foreground mt-1">Left over per week at university: {formatCurrency(Math.max(0, weeklyBudget))}</p>
        {shortfall > 0 && <p className="text-sm text-muted-foreground mt-1">To close the gap from part-time work: {formatCurrency(weeklyEarningsNeeded)} a week over {termWeeks} {termWeeks === 1 ? 'week' : 'weeks'}, about {hours21.toFixed(1)} hours a week at the £{NLW_21_PLUS.toFixed(2)} National Living Wage (21 and over) or {hours18.toFixed(1)} hours at the £{NMW_18_20.toFixed(2)} rate for 18 to 20 year olds. These are gross pay; employee National Insurance of 8% applies to pay above £{NI_WEEKLY_PT} a week.{hours18 > 20 ? ' Over 20 hours a week in term time is more than most universities advise and more than a Student visa allows.' : ''}</p>}
      </div>

      <div className="rounded-xl border border-border overflow-hidden">
        <table className="w-full text-sm">
          <tbody>
            <tr className="border-b border-border/50"><td className="p-3">Rent: {formatCurrency(monthlyRent)} a month for {rentWeeks} {rentWeeks === 1 ? 'week' : 'weeks'}</td><td className="p-3 text-right tabular-nums font-medium">{formatCurrency(rentCost)}</td></tr>
            <tr className="border-b border-border/50"><td className="p-3">Other costs: {formatCurrency(monthlyOther)} a month for {termWeeks} {termWeeks === 1 ? 'week' : 'weeks'}</td><td className="p-3 text-right tabular-nums font-medium">{formatCurrency(otherCost)}</td></tr>
            <tr className="bg-muted/30"><td className="p-3 font-semibold">Total costs for the year</td><td className="p-3 text-right tabular-nums font-bold">{formatCurrency(annualExpenses)}</td></tr>
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">Monthly amounts are turned into weekly ones at 12 months to 52 weeks, so 52 weeks is exactly 12 months of rent. The starting costs are UK averages from Save the Student's 2026 survey, except phone and gym, which are examples. Everything together averaged £1,146 a month in that survey, or £1,326 in London.</p>
    </div>
  )
}
