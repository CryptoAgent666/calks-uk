import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import { PETROL_P, DIESEL_P, FUEL_WEEK, EV_HOME_ELEC_P, EV_LOSS_PCT } from '@/data/fuel-prices'

type Ticket = 'day' | 'weekly' | 'flexi' | 'monthly' | 'annual'

const TRAIN_TICKETS: { v: Ticket; l: string }[] = [
  { v: 'day', l: 'Day return' }, { v: 'flexi', l: 'Flexi Season (8 days)' }, { v: 'weekly', l: 'Weekly' }, { v: 'monthly', l: 'Monthly' }, { v: 'annual', l: 'Annual' },
]
const BUS_TICKETS: { v: Ticket; l: string }[] = [
  { v: 'day', l: 'Day (both trips)' }, { v: 'weekly', l: 'Weekly' }, { v: 'monthly', l: 'Monthly' }, { v: 'annual', l: 'Annual' },
]

/** A year of tickets. A Flexi Season is 8 day passes that expire after 28 days, so count whole ones and at least one every four weeks. */
function ticketYear(price: number, ticket: Ticket, commuteDays: number, weeksPerYear: number) {
  if (ticket === 'day') return price * commuteDays
  if (ticket === 'flexi') return price * Math.max(Math.ceil(commuteDays / 8), Math.ceil(weeksPerYear / 4))
  if (ticket === 'weekly') return price * weeksPerYear
  return ticket === 'monthly' ? price * 12 : price
}

function calculate(distanceMiles: number, daysPerWeek: number, weeksPerYear: number, mode: string, energyPerMile: number, parkingPerDay: number, trainPrice: number, trainTicket: Ticket, busPrice: number, busTicket: Ticket, bikeYear: number, carOtherP: number) {
  const commuteDays = daysPerWeek * weeksPerYear
  const annualMiles = distanceMiles * 2 * commuteDays

  // Car cost
  const fuelCost = annualMiles * energyPerMile // petrol, diesel or electricity
  const carOther = annualMiles * (carOtherP / 100) // insurance, servicing, depreciation: the reader's own figure
  const parkingYear = parkingPerDay * commuteDays
  const carTotal = fuelCost + carOther + parkingYear

  // Train and bus tickets, bike upkeep
  const trainTotal = ticketYear(trainPrice, trainTicket, commuteDays, weeksPerYear)
  const busTotal = ticketYear(busPrice, busTicket, commuteDays, weeksPerYear)
  const cycleTotal = bikeYear

  const costs: Record<string, number> = { car: carTotal, train: trainTotal, bus: busTotal, cycle: cycleTotal }
  const activeCost = costs[mode] || 0

  return { annualMiles, commuteDays, fuelCost, carOther, parkingYear, carTotal, trainTotal, busTotal, cycleTotal, activeCost, dailyCost: commuteDays > 0 ? activeCost / commuteDays : 0, monthlyCost: activeCost / 12 }
}

export default function CommuteCostCalculator() {
  const [distance, setDistance] = useState('15')
  const [days, setDays] = useState('5')
  const [weeks, setWeeks] = useState('48')
  const [mode, setMode] = useState('car')
  const [fuel, setFuel] = useState(String(PETROL_P)) // UK average petrol
  const [mpg, setMpg] = useState('40')
  const [electric, setElectric] = useState(false)
  const [elec, setElec] = useState(String(EV_HOME_ELEC_P))
  const [miKwh, setMiKwh] = useState('3.5')
  const [train, setTrain] = useState('200')
  const [bus, setBus] = useState('70')
  const [trainTicket, setTrainTicket] = useState<Ticket>('monthly')
  const [busTicket, setBusTicket] = useState<Ticket>('monthly')
  const [parking, setParking] = useState('0')
  const [carOther, setCarOther] = useState('15') // example to overwrite, not an average
  const [bike, setBike] = useState('200')

  const num = (s: string) => Math.max(0, parseFloat(s.replace(/[£,\s]/g, '')) || 0)
  const noTrain = train.trim() === '' // blank is not a free ticket, a typed 0 is
  const noBus = bus.trim() === ''
  // A typed 0 for electricity is a real answer (free charging at work), a blank is not.
  const hasEnergy = electric ? elec.trim() !== '' && num(miKwh) > 0 : num(fuel) > 0 && num(mpg) > 0
  // Pounds a mile. Electricity includes what is lost between the charger and the battery.
  const energyPerMile = !hasEnergy ? 0 : electric ? num(elec) / 100 / num(miKwh) / (1 - EV_LOSS_PCT / 100) : (num(fuel) / 100 / num(mpg)) * 4.54609
  const ready = num(days) > 0 && num(weeks) > 0 && (mode !== 'car' || (num(distance) > 0 && hasEnergy)) && !(mode === 'train' && noTrain) && !(mode === 'bus' && noBus)
  const result = useMemo(
    () => calculate(num(distance), Math.min(7, num(days)), Math.min(52, num(weeks)), mode, energyPerMile, num(parking), num(train), trainTicket, num(bus), busTicket, num(bike), num(carOther)),
    [distance, days, weeks, mode, energyPerMile, parking, train, trainTicket, bus, busTicket, bike, carOther],
  )
  const ticketName = (t: Ticket) => ({ day: 'a day', flexi: 'per 8 days', weekly: 'a week', monthly: 'a month', annual: 'a year' })[t]

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[{v:'car',l:'Car'},{v:'train',l:'Train'},{v:'bus',l:'Bus'},{v:'cycle',l:'Cycle/Walk'}].map(o => (
          <button aria-pressed={mode === o.v} key={o.v} onClick={() => setMode(o.v)} className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-colors border ${mode === o.v ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{o.l}</button>
        ))}
      </div>

      {mode === 'car' && <div className="grid grid-cols-3 gap-2">
        {[{ l: `Petrol ${PETROL_P}p`, ev: false, p: PETROL_P }, { l: `Diesel ${DIESEL_P}p`, ev: false, p: DIESEL_P }, { l: 'Electric', ev: true, p: 0 }].map(o => {
          const on = o.ev ? electric : !electric && num(fuel) === o.p
          return <button type="button" aria-pressed={on} key={o.l} onClick={() => { setElectric(o.ev); if (!o.ev) setFuel(String(o.p)) }} className={`px-2 py-2.5 rounded-xl text-sm font-medium transition-colors border ${on ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted border-border hover:bg-accent'}`}>{o.l}</button>
        })}
      </div>}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div><label className="block text-sm font-medium mb-2">Distance (miles, one way)</label><input type="number" min="0" step="0.1" value={distance} onChange={(e) => setDistance(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Distance (miles, one way)" /></div>
        <div><label className="block text-sm font-medium mb-2">Days/Week</label><input type="number" min="0.5" max="7" step="0.5" value={days} onChange={(e) => setDays(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Days/Week" /></div>
        <div><label className="block text-sm font-medium mb-2">Weeks/Year</label><input type="number" min="1" max="52" value={weeks} onChange={(e) => setWeeks(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Weeks/Year" /></div>
        {mode === 'car' && electric && <div><label className="block text-sm font-medium mb-2">Electricity (p/kWh)</label><input type="number" min="0" step="0.1" value={elec} onChange={(e) => setElec(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Electricity (p/kWh)" /></div>}
        {mode === 'car' && electric && <div><label className="block text-sm font-medium mb-2">Miles per kWh</label><input type="number" min="1" max="6" step="0.1" value={miKwh} onChange={(e) => setMiKwh(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Miles per kWh" /></div>}
        {mode === 'car' && !electric && <div><label className="block text-sm font-medium mb-2">Fuel (p/litre)</label><input type="number" min="0" value={fuel} onChange={(e) => setFuel(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Fuel (p/litre)" /></div>}
        {mode === 'car' && !electric && <div><label className="block text-sm font-medium mb-2">MPG</label><input type="number" min="10" max="100" value={mpg} onChange={(e) => setMpg(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="MPG" /></div>}
        {mode === 'car' && <div><label className="block text-sm font-medium mb-2">Parking, Tolls (£/day)</label><input type="text" inputMode="decimal" value={parking} onChange={(e) => setParking(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Parking, tolls and charges a day (£)" /></div>}
        {mode === 'car' && <div><label className="block text-sm font-medium mb-2">Other Costs (p/mile)</label><input type="text" inputMode="decimal" value={carOther} onChange={(e) => setCarOther(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Insurance, servicing and depreciation (pence a mile)" /></div>}
        {mode === 'train' && <div><label className="block text-sm font-medium mb-2">Ticket</label><select value={trainTicket} onChange={(e) => setTrainTicket(e.target.value as Ticket)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Train ticket type">{TRAIN_TICKETS.map(o => <option key={o.v} value={o.v}>{o.l}</option>)}</select></div>}
        {mode === 'train' && <div><label className="block text-sm font-medium mb-2">Ticket Price (£)</label><input type="text" inputMode="decimal" value={train} onChange={(e) => setTrain(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Train ticket price (£)" /></div>}
        {mode === 'bus' && <div><label className="block text-sm font-medium mb-2">Ticket</label><select value={busTicket} onChange={(e) => setBusTicket(e.target.value as Ticket)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Bus ticket type">{BUS_TICKETS.map(o => <option key={o.v} value={o.v}>{o.l}</option>)}</select></div>}
        {mode === 'bus' && <div><label className="block text-sm font-medium mb-2">Ticket Price (£)</label><input type="text" inputMode="decimal" value={bus} onChange={(e) => setBus(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Bus ticket price (£)" /></div>}
        {mode === 'cycle' && <div><label className="block text-sm font-medium mb-2">Bike Upkeep (£/year)</label><input type="text" inputMode="decimal" value={bike} onChange={(e) => setBike(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Bike upkeep a year (£)" /></div>}
      </div>

      {mode === 'car' && <p className="text-xs text-muted-foreground">{electric ? `${EV_HOME_ELEC_P}p is the standard capped rate: type your overnight or public price instead if you use one. The sum allows for ${EV_LOSS_PCT}% being lost in charging, so use the miles per kWh on the car's display. An official (WLTP) figure already includes the losses.` : `Pump prices are UK averages, week commencing ${FUEL_WEEK} (DESNZ).`} Other costs are insurance, servicing and depreciation. 15p a mile is an example to change, not an average. Enter 0 to count {electric ? 'electricity' : 'fuel'} and parking only.</p>}

      {mode === 'cycle' && <p className="text-xs text-muted-foreground">£200 a year for the bike is an example to change, not an average. Enter 0 if you walk.</p>}

      {!ready && <p className="text-sm text-muted-foreground">Enter your {mode === 'car' ? `distance, days a week, weeks a year, ${electric ? 'electricity price and miles per kWh' : 'fuel price and mpg'}` : mode === 'cycle' ? 'days a week and weeks a year' : 'days a week, weeks a year and ticket price'} to see a cost.</p>}

      {ready && <div className="space-y-4 animate-fade-in-up">
        <div className="rounded-2xl bg-primary/10 p-6 text-center">
          <p className="text-sm text-muted-foreground">Annual Commute Cost ({mode === 'cycle' ? 'cycle or walk' : mode})</p>
          <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.activeCost)}</p>
          <p className="text-sm text-muted-foreground mt-1">{formatCurrency(result.monthlyCost)}/month &middot; {formatCurrency(result.dailyCost)}/day over {result.commuteDays.toLocaleString('en-GB', { maximumFractionDigits: 1 })} {result.commuteDays === 1 ? 'day' : 'days'}</p>
          {mode === 'car' && <p className="text-xs text-muted-foreground mt-1">{electric ? 'Electricity' : 'Fuel'} {formatCurrency(result.fuelCost)}, insurance, servicing and depreciation at {num(carOther)}p a mile {formatCurrency(result.carOther)}, parking and tolls {formatCurrency(result.parkingYear)}</p>}
        </div>

        <h3 className="text-sm font-semibold">Compare All Modes</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className={`rounded-xl p-4 text-center ${mode === 'car' ? 'bg-primary/10 border-2 border-primary' : 'border border-border'}`}><p className="text-xs text-muted-foreground">Car</p><p className="text-lg font-bold">{num(distance) <= 0 ? 'Enter distance' : hasEnergy ? `${formatCurrency(result.carTotal)}/yr` : electric ? 'Enter price and mi/kWh' : 'Enter fuel and mpg'}</p></div>
          <div className={`rounded-xl p-4 text-center ${mode === 'train' ? 'bg-primary/10 border-2 border-primary' : 'border border-border'}`}><p className="text-xs text-muted-foreground">Train</p><p className="text-lg font-bold">{noTrain ? 'Enter price' : `${formatCurrency(result.trainTotal)}/yr`}</p></div>
          <div className={`rounded-xl p-4 text-center ${mode === 'bus' ? 'bg-primary/10 border-2 border-primary' : 'border border-border'}`}><p className="text-xs text-muted-foreground">Bus</p><p className="text-lg font-bold">{noBus ? 'Enter price' : `${formatCurrency(result.busTotal)}/yr`}</p></div>
          <div className={`rounded-xl p-4 text-center ${mode === 'cycle' ? 'bg-primary/10 border-2 border-primary' : 'border border-border'}`}><p className="text-xs text-muted-foreground">Cycle/Walk</p><p className="text-lg font-bold">{formatCurrency(result.cycleTotal)}/yr</p></div>
        </div>
        <p className="text-xs text-muted-foreground">Train and bus use the prices on their own tabs{!noTrain && !noBus && `, now ${formatCurrency(num(train))} ${ticketName(trainTicket)} and ${formatCurrency(num(bus))} ${ticketName(busTicket)}`}. Change them to what you would pay.{mode !== 'car' && ` The car figure includes ${num(carOther)}p a mile for insurance, servicing and depreciation. Set your own on the Car tab.`}</p>
        {mode === 'train' && <p className="text-xs text-muted-foreground">A Flexi Season covers any 8 days in 28 between two named stations, but not journeys wholly inside London Zones 1 to 6.</p>}
        {mode === 'bus' && <p className="text-xs text-muted-foreground">Single bus fares on participating services in England outside London are capped at £3 to 31 December 2026 and at £2 from 1 January to 31 December 2027 (Department for Transport, 22 July 2026). Scotland caps them at £2 in the Highlands and Islands and Strathclyde, and in the North East from April 2027. Wales has a £1 single fare for ages 5 to 21 with a mytravelpass, until 31 March 2027.</p>}
      </div>}
    </div>
  )
}
