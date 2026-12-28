import { useState, useMemo } from 'react'
import { formatCurrency } from '@/utils'
import { PETROL_P, EV_HOME_ELEC_P, EV_PUBLIC_AVG_P, EV_LOSS_PCT, EV_SERVICING_SAVING, EVED_PPM, EVED_YEARS_TO_2031 } from '@/data/fuel-prices'

function calculate(annualMiles: number, petrolMpg: number, petrolPriceP: number, evEfficiency: number, homeElecP: number, publicElecP: number, homePct: number, lossPct: number, servicingSaving: number) {
  // Petrol costs
  const petrolGallons = annualMiles / petrolMpg
  const petrolLitres = petrolGallons * 4.54609
  const petrolCost = petrolLitres * (petrolPriceP / 100)

  // EV costs: electricity paid for, which is more than reaches the battery
  const evKwh = annualMiles / evEfficiency / (1 - lossPct / 100)
  const homeKwh = evKwh * (homePct / 100)
  const publicKwh = evKwh * (1 - homePct / 100)
  const evCost = homeKwh * (homeElecP / 100) + publicKwh * (publicElecP / 100)

  // Car tax is left out: since April 2025 most electric cars pay the same £200 standard rate as petrol.
  const fuelSaving = petrolCost - evCost
  const totalAnnualSaving = fuelSaving + servicingSaving

  // eVED, 3p a mile for a battery electric car from 1 April 2028 (before any CPI rise from 2029-30)
  const eved = annualMiles * (EVED_PPM / 100)
  const savingFrom2028 = totalAnnualSaving - eved
  const fiveYearSaving = totalAnnualSaving * 5 - eved * EVED_YEARS_TO_2031

  // CO2: DESNZ 2026 conversion factors, 2.075 kg a litre of pump petrol, 0.144 kg a kWh of UK electricity delivered
  const petrolCO2 = petrolLitres * 2.075
  const evCO2 = evKwh * 0.144

  return { petrolCost, evCost, fuelSaving, servicingSaving, totalAnnualSaving, eved, savingFrom2028, fiveYearSaving, petrolCO2: petrolCO2/1000, evCO2: evCO2/1000, co2Saving: (petrolCO2-evCO2)/1000 }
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

  // A typed 0 is a real answer (free workplace or solar charging), so only a blank falls back to the default.
  const orDefault = (s: string, fallback: number) => (Number.isNaN(parseFloat(s)) ? fallback : Math.max(0, parseFloat(s)))
  const result = useMemo(
    () => calculate(
      Math.max(0, parseFloat(miles) || 0), parseFloat(mpg) || 40, orDefault(petrolP, PETROL_P), parseFloat(evEff) || 3.5,
      orDefault(homeElec, EV_HOME_ELEC_P), orDefault(publicElec, EV_PUBLIC_AVG_P), Math.min(100, orDefault(homePct, 80)),
      Math.min(50, orDefault(loss, EV_LOSS_PCT)), orDefault(servicing.replace(/[£,\s]/g, ''), EV_SERVICING_SAVING),
    ),
    [miles, mpg, petrolP, evEff, homeElec, publicElec, homePct, loss, servicing],
  )
  const saves = result.totalAnnualSaving >= 0
  // Empty boxes that fell back to a starting figure, named beside the result
  const assumed = [
    [parseFloat(mpg) ? mpg : '', '40 mpg'], [petrolP, `petrol at ${PETROL_P}p`], [parseFloat(evEff) ? evEff : '', '3.5 miles per kWh'],
    [homeElec, `home electricity at ${EV_HOME_ELEC_P}p`], [publicElec, `public charging at ${EV_PUBLIC_AVG_P}p`], [homePct, '80% home charging'],
    [loss, `${EV_LOSS_PCT}% charging losses`], [servicing, `£${EV_SERVICING_SAVING} lower servicing`],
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
          <div className="rounded-xl bg-destructive/10 p-4 text-center"><p className="text-sm font-medium">Petrol Cost</p><p className="text-2xl font-bold text-destructive">{formatCurrency(result.petrolCost)}/yr</p><p className="text-xs text-muted-foreground">{result.petrolCO2.toFixed(1)} tonnes CO2</p></div>
          <div className="rounded-xl bg-green-100 dark:bg-green-950 p-4 text-center"><p className="text-sm font-medium">EV Cost</p><p className="text-2xl font-bold text-green-700 dark:text-green-400">{formatCurrency(result.evCost)}/yr</p><p className="text-xs text-muted-foreground">{result.evCO2.toFixed(1)} tonnes CO2</p></div>
        </div>
        <table className="w-full text-sm">
          <tbody>
            <tr className="border-b border-border/50"><td className="py-2">Fuel saving</td><td className="text-right tabular-nums">{formatCurrency(result.fuelSaving)}</td></tr>
            <tr className="border-b border-border/50"><td className="py-2">Servicing saving</td><td className="text-right tabular-nums">{formatCurrency(result.servicingSaving)}</td></tr>
            <tr className="border-b border-border/50"><td className="py-2">Car tax</td><td className="text-right">same £200 standard rate</td></tr>
            <tr className="font-semibold"><td className="py-2">Total a year, until April 2028</td><td className="text-right tabular-nums">{formatCurrency(result.totalAnnualSaving)}</td></tr>
            <tr className="border-b border-border/50"><td className="py-2">eVED from April 2028</td><td className="text-right tabular-nums">-{formatCurrency(result.eved)}</td></tr>
            <tr className="border-t border-border"><td className="py-2 text-muted-foreground">CO2 Saving</td><td className="text-right tabular-nums">{result.co2Saving.toFixed(1)} tonnes/yr</td></tr>
          </tbody>
        </table>
        <p className="text-xs text-muted-foreground">Purchase price, insurance and finance are not included. A petrol car first registered before 1 April 2017 pays car tax by its CO2 band instead of £200, and an electric one of that age pays £20. eVED is counted at {EVED_PPM}p a mile from April 2028, before the yearly inflation rises that start in 2029/30.</p>
      </div>}
    </div>
  )
}
