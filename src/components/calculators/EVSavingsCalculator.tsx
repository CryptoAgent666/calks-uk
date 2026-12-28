import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import { PETROL_P, EV_HOME_ELEC_P, EV_PUBLIC_AVG_P, EV_LOSS_PCT, EV_SERVICING_SAVING, EVED_PPM, EVED_YEARS_TO_2031 } from '@/data/fuel-prices'

// Standard rate 2026/27, the same for petrol and electric (gov.uk/vehicle-tax-rate-tables)
const CAR_TAX = 200

function calculate(annualMiles: number, petrolMpg: number, petrolPriceP: number, evEfficiency: number, homeElecP: number, publicElecP: number, homePct: number, lossPct: number, servicingSaving: number, petrolTax: number, evTax: number) {
  // Petrol costs
  const petrolGallons = annualMiles / petrolMpg
  const petrolLitres = petrolGallons * 4.54609
  const petrolCost = petrolLitres * (petrolPriceP / 100)

  // EV costs: electricity paid for, which is more than reaches the battery
  const evKwh = annualMiles / evEfficiency / (1 - lossPct / 100)
  const homeKwh = evKwh * (homePct / 100)
  const publicKwh = evKwh * (1 - homePct / 100)
  const evCost = homeKwh * (homeElecP / 100) + publicKwh * (publicElecP / 100)

  // Both cars open at the £200 standard rate. The £440 supplement and the pre-2017 bands can make them differ.
  const taxSaving = petrolTax - evTax
  const fuelSaving = petrolCost - evCost
  const totalAnnualSaving = fuelSaving + servicingSaving + taxSaving

  // eVED, 3p a mile for a battery electric car from 1 April 2028 (before any CPI rise from 2029-30)
  const eved = annualMiles * (EVED_PPM / 100)
  const savingFrom2028 = totalAnnualSaving - eved
  const fiveYearSaving = totalAnnualSaving * 5 - eved * EVED_YEARS_TO_2031

  // CO2: DESNZ 2026 conversion factors, 2.075 kg a litre of pump petrol, 0.144 kg a kWh of UK electricity delivered
  const petrolCO2 = petrolLitres * 2.075
  const evCO2 = evKwh * 0.144

  return { petrolCost, evCost, fuelSaving, servicingSaving, taxSaving, totalAnnualSaving, eved, savingFrom2028, fiveYearSaving, petrolCO2: petrolCO2/1000, evCO2: evCO2/1000, co2Saving: (petrolCO2-evCO2)/1000 }
}

export default function EVSavingsCalculator() {
  const [miles, setMiles] = useState('10000')
  const [mpg, setMpg] = useState('40')
  const [petrolP, setPetrolP] = useState(String(PETROL_P)) // UK average petrol
  const [evEff, setEvEff] = useState('3.5')
  const [homeElec, setHomeElec] = useState(String(EV_HOME_ELEC_P))
  const [publicElec, setPublicElec] = useState(String(EV_PUBLIC_AVG_P))
  const [homePct, setHomePct] = useState('80')
  const [loss, setLoss] = useState(String(EV_LOSS_PCT))
  const [servicing, setServicing] = useState(String(EV_SERVICING_SAVING))
  const [petrolTax, setPetrolTax] = useState(String(CAR_TAX))
  const [evTax, setEvTax] = useState(String(CAR_TAX))

  // A typed 0 is a real answer (free workplace or solar charging), so only a blank falls back to the default.
  const orDefault = (s: string, fallback: number) => (Number.isNaN(parseFloat(s)) ? fallback : Math.max(0, parseFloat(s)))
  const aboveZero = (s: string) => Math.max(0, parseFloat(s) || 0)
  const result = useMemo(
    () => calculate(
      Math.max(0, parseFloat(miles) || 0), aboveZero(mpg) || 40, orDefault(petrolP, PETROL_P), aboveZero(evEff) || 3.5,
      orDefault(homeElec, EV_HOME_ELEC_P), orDefault(publicElec, EV_PUBLIC_AVG_P), Math.min(100, orDefault(homePct, 80)),
      Math.min(50, orDefault(loss, EV_LOSS_PCT)), orDefault(servicing.replace(/[£,\s]/g, ''), EV_SERVICING_SAVING),
      orDefault(petrolTax.replace(/[£,\s]/g, ''), CAR_TAX), orDefault(evTax.replace(/[£,\s]/g, ''), CAR_TAX),
    ),
    [miles, mpg, petrolP, evEff, homeElec, publicElec, homePct, loss, servicing, petrolTax, evTax],
  )
  const saves = result.totalAnnualSaving >= 0
  const evCheaper = result.evCost <= result.petrolCost
  // Empty boxes that fell back to a starting figure, named beside the result
  const assumed = [
    [aboveZero(mpg) ? mpg : '', '40 mpg'], [petrolP, `petrol at ${PETROL_P}p`], [aboveZero(evEff) ? evEff : '', '3.5 miles per kWh'],
    [homeElec, `home electricity at ${EV_HOME_ELEC_P}p`], [publicElec, `public charging at ${EV_PUBLIC_AVG_P}p`], [homePct, '80% home charging'],
    [loss, `${EV_LOSS_PCT}% charging losses`], [servicing, `£${EV_SERVICING_SAVING} lower servicing`],
    [petrolTax, `£${CAR_TAX} tax for the petrol car`], [evTax, `£${CAR_TAX} tax for the electric car`],
  ].filter(([text]) => !/\d/.test(text)).map(([, name]) => name)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div><label className="block text-sm font-medium mb-2">Annual Miles</label><input type="number" min="1000" max="40000" step="1000" value={miles} onChange={(e) => setMiles(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Annual Miles" /></div>
        <div><label className="block text-sm font-medium mb-2">Current MPG</label><input type="number" min="15" max="70" value={mpg} onChange={(e) => setMpg(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Current MPG" /></div>
        <div><label className="block text-sm font-medium mb-2">Petrol (p/litre)</label><input type="number" min="100" max="300" value={petrolP} onChange={(e) => setPetrolP(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Petrol (p/litre)" /></div>
        <div><label className="block text-sm font-medium mb-2">EV Efficiency (mi/kWh)</label><input type="number" min="2" max="5" step="0.1" value={evEff} onChange={(e) => setEvEff(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="EV Efficiency (mi/kWh)" /></div>
        <div><label className="block text-sm font-medium mb-2">Home Elec (p/kWh)</label><input type="number" min="0" step="0.1" value={homeElec} onChange={(e) => setHomeElec(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Home Elec (p/kWh)" /></div>
        <div><label className="block text-sm font-medium mb-2">Public (p/kWh)</label><input type="number" min="0" step="1" value={publicElec} onChange={(e) => setPublicElec(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Public (p/kWh)" /></div>
        <div><label className="block text-sm font-medium mb-2">Home Charging (%)</label><input type="number" min="0" max="100" value={homePct} onChange={(e) => setHomePct(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Home Charging (%)" /></div>
        <div><label className="block text-sm font-medium mb-2">Charging Losses (%)</label><input type="number" min="0" max="50" value={loss} onChange={(e) => setLoss(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Charging Losses (%)" /></div>
        <div><label className="block text-sm font-medium mb-2">Lower Servicing (£/yr)</label><input type="text" inputMode="decimal" value={servicing} onChange={(e) => setServicing(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring"  aria-label="Lower servicing cost a year (£)" /></div>
        <div><label className="block text-sm font-medium mb-2">Petrol Car Tax (£/yr)</label><input type="text" inputMode="decimal" value={petrolTax} onChange={(e) => setPetrolTax(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="Petrol car tax a year (£)" /></div>
        <div><label className="block text-sm font-medium mb-2">EV Car Tax (£/yr)</label><input type="text" inputMode="decimal" value={evTax} onChange={(e) => setEvTax(e.target.value)} className="w-full rounded-xl border border-input bg-background px-4 py-3 font-medium focus:outline-none focus:ring-2 focus:ring-ring" aria-label="EV car tax a year (£)" /></div>
      </div>

      {!(parseFloat(miles) > 0) && <p className="text-sm text-muted-foreground">Enter your annual miles to see the saving.</p>}
      {parseFloat(miles) > 0 && <div className="space-y-4 animate-fade-in-up">
        {assumed.length > 0 && <p className="text-xs text-muted-foreground">Empty boxes are counted as {assumed.join(', ')}.</p>}
        <div className={`rounded-2xl p-6 text-center ${saves ? 'bg-green-100 dark:bg-green-950' : 'bg-destructive/10'}`}>
          <p className="text-sm text-muted-foreground">{saves ? 'EV Saves a Year, Until April 2028' : 'EV Costs More a Year, Until April 2028'}</p>
          <p className={`text-3xl font-bold mt-1 ${saves ? 'text-green-700 dark:text-green-400' : 'text-destructive'}`}>{formatCurrency(Math.abs(result.totalAnnualSaving))}</p>
          <p className="text-sm text-muted-foreground mt-1">From April 2028, after eVED at {EVED_PPM}p a mile: {formatCurrency(Math.abs(result.savingFrom2028))} a year {result.savingFrom2028 >= 0 ? 'saved' : 'more'}</p>
          <p className="text-sm text-muted-foreground mt-1">Five years, 2027 to 2031: {formatCurrency(Math.abs(result.fiveYearSaving))} {result.fiveYearSaving >= 0 ? 'saved' : 'more'}</p>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className={`rounded-xl p-4 text-center ${evCheaper ? 'bg-destructive/10' : 'bg-green-100 dark:bg-green-950'}`}><p className="text-sm font-medium">Petrol Fuel</p><p className={`text-2xl font-bold ${evCheaper ? 'text-destructive' : 'text-green-700 dark:text-green-400'}`}>{formatCurrency(result.petrolCost)}/yr</p><p className="text-xs text-muted-foreground">{result.petrolCO2.toFixed(1)} tonnes CO2</p></div>
          <div className={`rounded-xl p-4 text-center ${evCheaper ? 'bg-green-100 dark:bg-green-950' : 'bg-destructive/10'}`}><p className="text-sm font-medium">EV Charging</p><p className={`text-2xl font-bold ${evCheaper ? 'text-green-700 dark:text-green-400' : 'text-destructive'}`}>{formatCurrency(result.evCost)}/yr</p><p className="text-xs text-muted-foreground">{result.evCO2.toFixed(1)} tonnes CO2</p></div>
        </div>
        <table className="w-full text-sm">
          <tbody>
            <tr className="border-b border-border/50"><td className="py-2">Fuel saving</td><td className="text-right tabular-nums">{formatCurrency(result.fuelSaving)}</td></tr>
            <tr className="border-b border-border/50"><td className="py-2">Servicing saving</td><td className="text-right tabular-nums">{formatCurrency(result.servicingSaving)}</td></tr>
            <tr className="border-b border-border/50"><td className="py-2">Car tax saving</td><td className="text-right tabular-nums">{formatCurrency(result.taxSaving)}</td></tr>
            <tr className="font-semibold"><td className="py-2">Total a year, until April 2028</td><td className="text-right tabular-nums">{formatCurrency(result.totalAnnualSaving)}</td></tr>
            <tr className="border-b border-border/50"><td className="py-2">eVED from April 2028</td><td className="text-right tabular-nums">-{formatCurrency(result.eved)}</td></tr>
            <tr className="border-t border-border"><td className="py-2 text-muted-foreground">CO2 Saving</td><td className="text-right tabular-nums">{result.co2Saving.toFixed(1)} tonnes/yr</td></tr>
          </tbody>
        </table>
        <p className="text-xs text-muted-foreground">Purchase price, insurance and finance are not included. Use the miles per kWh on the car's display. An official (WLTP) figure already includes charging losses, so set the losses to 0 if you use one. Car tax opens at £200 for both, the standard rate for cars registered since April 2017. Change it if yours differs: a petrol car from before then pays by its CO2 band and an electric one of that age £20, and a list price over £40,000 (petrol) or £50,000 (electric, registered from April 2025) adds £440 a year for five years. The five-year total counts what you type in every year, so if the £440 ends sooner, type the average over the five years. A new car's first-year tax, £560 for petrol at 131 to 150g/km against £10 for electric, is usually part of the on-the-road price. eVED is planned and not yet law. It is counted at {EVED_PPM}p a mile from April 2028, before the yearly inflation rises that start in 2029/30.</p>
      </div>}
    </div>
  )
}
