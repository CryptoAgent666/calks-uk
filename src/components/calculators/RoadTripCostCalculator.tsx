import { useState } from 'react'
import { formatCurrency } from '@/utils'
import { DIESEL_P, EV_LOSS_PCT, EV_PUBLIC_RAPID_P, EV_PUBLIC_STANDARD_P, PETROL_P } from '@/data/fuel-prices'

type Fuel = 'petrol' | 'diesel' | 'electric'
// Average prices the tool opens with: DESNZ pump prices, and Zapmap's average for rapid chargers
const DEFAULT_PRICE: Record<Fuel, number> = { petrol: PETROL_P, diesel: DIESEL_P, electric: EV_PUBLIC_RAPID_P }

// efficiency: MPG, or miles per kWh for an electric car
function calculate(distanceMiles: number, fuel: Fuel, efficiency: number, priceP: number, passengers: number, tolls: number, parking: number) {
  // Litres, or kWh paid for at the charger, where some of the electricity never reaches the battery
  const amount = fuel === 'electric' ? distanceMiles / efficiency / (1 - EV_LOSS_PCT / 100) : (distanceMiles / efficiency) * 4.54609
  const fuelCost = amount * (priceP / 100)
  const totalCost = fuelCost + tolls + parking
  const costPerPerson = passengers > 0 ? totalCost / passengers : totalCost
  const costPerMile = distanceMiles > 0 ? fuelCost / distanceMiles : 0

  // Driving time estimate (average 50 mph, no stops added)
  const drivingMinutes = Math.round((distanceMiles / 50) * 60)
  const hours = Math.floor(drivingMinutes / 60)
  const mins = drivingMinutes % 60

  return { fuelCost, totalCost, costPerPerson, costPerMile, amount, hours, mins }
}

// Blank or text that is not a number is NaN, so it gets a message and not a silent default
const num = (v: string) => (v.trim() === '' ? NaN : Number(v))

export default function RoadTripCostCalculator() {
  const [distance, setDistance] = useState('300')
  const [fuelType, setFuelType] = useState<Fuel>('petrol')
  const [mpg, setMpg] = useState('40')
  const [miPerKwh, setMiPerKwh] = useState('3.5')
  const [fuel, setFuel] = useState(String(PETROL_P)) // UK average petrol
  const [passengers, setPassengers] = useState('2')
  const [tolls, setTolls] = useState('0')
  const [parking, setParking] = useState('10')

  const electric = fuelType === 'electric'
  const d = num(distance)
  const m = num(electric ? miPerKwh : mpg)
  const f = num(fuel)
  const p = num(passengers)
  const t = tolls.trim() === '' ? 0 : num(tolls)
  const pk = parking.trim() === '' ? 0 : num(parking)
  const problem = !(d > 0) ? 'Enter the distance in miles.'
    : !(m > 0) ? (electric ? 'Enter the miles your car does per kWh.' : 'Enter your MPG.')
    : !(f >= 0) ? 'Enter the price in pence.'
    : !(p >= 1) || !Number.isInteger(p) ? 'Enter how many people are in the car, 1 or more.'
    : !(t >= 0 && pk >= 0) ? 'Enter tolls and parking in pounds, or 0.' : ''
  const result = calculate(d, fuelType, m, f, p, t, pk)
  const changeFuel = (next: Fuel) => { setFuelType(next); setFuel(String(DEFAULT_PRICE[next])) }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div><label className="block text-sm font-medium mb-2">Distance (miles)</label><input type="number" min="1" max="2000" value={distance} onChange={(e) => setDistance(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Distance (miles)" /></div>
        <div><label className="block text-sm font-medium mb-2">Fuel</label><select value={fuelType} onChange={(e) => changeFuel(e.target.value as Fuel)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Fuel"><option value="petrol">Petrol</option><option value="diesel">Diesel</option><option value="electric">Electric</option></select></div>
        {electric
          ? <div><label className="block text-sm font-medium mb-2">Miles per kWh</label><input type="number" min="1" max="7" step="0.1" value={miPerKwh} onChange={(e) => setMiPerKwh(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Miles per kWh" /></div>
          : <div><label className="block text-sm font-medium mb-2">Your MPG</label><input type="number" min="10" max="70" value={mpg} onChange={(e) => setMpg(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Your MPG" /></div>}
        <div><label className="block text-sm font-medium mb-2">{electric ? 'Price (p/kWh)' : 'Fuel Price (p/litre)'}</label><input type="number" min="0" max="300" step="0.1" value={fuel} onChange={(e) => setFuel(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label={electric ? 'Price (p/kWh)' : 'Fuel Price (p/litre)'} /></div>
        <div><label className="block text-sm font-medium mb-2">People in Car</label><input type="number" min="1" max="8" value={passengers} onChange={(e) => setPassengers(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="People in Car" /></div>
        <div><label className="block text-sm font-medium mb-2">Tolls (£)</label><input type="number" min="0" value={tolls} onChange={(e) => setTolls(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Tolls (£)" /></div>
        <div><label className="block text-sm font-medium mb-2">Parking (£)</label><input type="number" min="0" value={parking} onChange={(e) => setParking(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Parking (£)" /></div>
      </div>

      <p className="text-xs text-muted-foreground">{electric
        ? `Starts at the average rapid charger price, ${EV_PUBLIC_RAPID_P}p in November 2026 (Zapmap). Chargers of 3 to 49 kW averaged ${EV_PUBLIC_STANDARD_P}p. If you charge at home first, enter a mix. The cost allows for ${EV_LOSS_PCT}% of the electricity being lost in charging, so use the miles per kWh on the car's display. An official (WLTP) figure already includes the losses.`
        : 'Starts at the UK average pump price for the fuel you choose.'}</p>

      {problem && <p className="text-sm text-destructive" role="alert">{problem}</p>}

      {!problem && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl bg-primary/10 p-6 text-center">
            <p className="text-sm text-muted-foreground">{p > 1 ? 'Cost Per Person' : 'Total Trip Cost'}</p>
            <p className="text-3xl font-bold text-primary mt-1">{formatCurrency(result.costPerPerson)}</p>
            {p > 1 && <p className="text-sm text-muted-foreground mt-1">Total: {formatCurrency(result.totalCost)} split {p} ways</p>}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">{electric ? 'Charging Cost' : 'Fuel Cost'}</p><p className="text-lg font-bold">{formatCurrency(result.fuelCost)}</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">{electric ? 'Electricity' : 'Fuel Needed'}</p><p className="text-lg font-bold">{result.amount.toFixed(1)}{electric ? ' kWh' : 'L'}</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Cost/Mile</p><p className="text-lg font-bold">{(result.costPerMile * 100).toFixed(1)}p</p></div>
            <div className="rounded-xl bg-muted/50 p-3 text-center"><p className="text-xs text-muted-foreground">Drive Time at 50 mph</p><p className="text-lg font-bold">{result.hours}h {result.mins}m</p></div>
          </div>
        </div>
      )}
    </div>
  )
}
