# Published worked examples against our calculators (29 December 2026)

Round 50 compared the calculators with worked examples from outside the site. This file lists where each figure comes from. The examples that can be typed into a calculator are in `scripts/published-examples.json` (457 of them in 235 calculators: 420 published examples in 208 calculators, and 37 marked "own sum", worked out by hand because no published example was found). `npm run check:examples` runs them on a built site.

"Ours" is what the calculator showed before the round 50 fixes. Every row marked "no" with a finding number was fixed in that round, unless the row says why it differs.

## Tax

| Tool | Published example | Inputs | Published | Ours | Same |
|---|---|---|---|---|---|
| stamp-duty | https://www.gov.uk/stamp-duty-land-tax/residential-property-rates | £295,000 standard | £4,750 | £4,750 | yes |
| stamp-duty | same page | £500,000 first-time buyer | £10,000 | £10,000 | yes |
| stamp-duty | https://www.gov.uk/stamp-duty-land-tax/shared-ownership-property | £280,000; £260,000 standard | £4,000; £3,000 | £4,000; £3,000 | yes (rent on a new lease is not covered: I4) |
| stamp-duty | https://www.gov.uk/guidance/rates-of-stamp-duty-land-tax-for-non-uk-residents | £700,000, first home, non-UK resident | £39,000 | £39,000 | yes |
| stamp-duty-first-time-buyer | the two pages above | £500,000; £700,000 non-UK resident | £10,000; £39,000 | same | yes |
| stamp-duty-additional-property | https://www.gov.uk/guidance/stamp-duty-land-tax-buying-an-additional-residential-property | £300,000 | £20,000 | £20,000 | yes |
| stamp-duty-additional-property | non-UK residents page | £700,000, replacing a main home, non-UK resident | £39,000 | £39,000 | yes |
| lbtt-ltt (Wales) | https://www.gov.wales/land-transaction-tax-rates-and-bands | £280,000; £260,000 higher rates | £3,300; £15,950 | same | yes |
| lbtt-ltt (Scotland) | no worked example could be opened; rates from tables 2.03 and 2.04 of the Scottish Budget 2026-27 on gov.scot, sums by hand | £400,000; with ADS; £1,000,000; first-time buyer £400,000; non-residential £300,000 | £13,350; £45,350; £78,350; £12,750; £3,500 | same | yes, rates only |
| capital-gains-tax | https://www.gov.uk/capital-gains-tax/rates | income £32,570, gain £12,600 (£52,600) | £1,728 (£10,842) | same | yes |
| capital-gains-tax | HS275 example 7 | gain £1,325,000 with the relief, 2026/27 rate 18% | £257,280 (today's rates) | £257,280 | yes |
| crypto-tax | capital gains rates page | the same two gains | £1,728; £10,842 | same | yes |
| property-cgt | capital gains rates page | gain £52,600, income £32,570 | £10,842 | £10,842 | yes |
| property-cgt | HS283 examples 4 and 5 | 192 months, 183 covered; 516 months, 165 covered | relief 183/192; 165/516 | £183,000 of £192,000; £165,000 of £516,000 | yes |
| annual-tax-summary | capital gains rates page; https://www.gov.uk/tax-on-dividends | salary £32,570, gains £52,600; wages £29,570, dividends £3,000 | £10,842; £268.75 | same | yes |
| annual-tax-summary | HMRC NIM24182, today's rates | salary £37,570, profit £30,000 | Class 4 £523.27 | £523.27 | yes |
| dividend-tax | https://www.gov.uk/tax-on-dividends | £3,000 with £29,570 of wages | £268.75 | £268.75 | yes |
| dividend-tax | https://www.gov.uk/government/publications/dividend-allowance-factsheet/dividend-allowance-factsheet, examples 3, 4 and 5, today's rates | £12,000 on £6,500; £6,000 on £20,000; £22,000 on £18,000 | £583.73; £591.25; £2,311.25 | same | yes |
| dividend-tax | same factsheet, example 6, today's rates | £5,000 on £49,770 | £1,530 | £1,608.75 | **no: I3** |
| income-tax | https://www.gov.uk/tax-on-dividends (the wages part) | £29,570 | £3,400 | £3,400 | yes |
| income-tax, tax-bracket-visualizer | gov.scot factsheet table 2 (rest of UK side) | £130,000 | £44,703 | £44,703 | yes |
| scottish-income-tax | https://www.gov.scot/publications/scottish-income-tax-technical-factsheet/ table 2 | 9 incomes, £15,000 to £800,000 | position against the rest of the UK, each row | same to the pound | yes |
| scottish-income-tax | https://www.gov.scot/publications/scottish-income-tax-2027-to-2028-technical-factsheet/ table 3 | 6 incomes, 2027/28 | each row | same to the pound | yes |
| tax-year-comparison | same gov.scot factsheet | £45,000 in Scotland | £32 less tax than 2025/26 | £31.75 | yes |
| tax-year-comparison | none for England, Wales and NI; bands are frozen, change £0 | | | | checked against the rates |
| marriage-allowance | https://www.gov.uk/marriage-allowance/how-it-works | £11,500 and £20,000 | £214 (£252 less £38) | £214 | yes |
| second-job | GOV.UK guidance on tax codes with more than one job | £8,000 + £7,000; £22,000 + £1,800 | £486; £360 on the second job | same | yes |
| side-hustle | same guidance (tax on the second income at 20%); NIM24182, today's rates | £3,500 on £22,000; £31,000 of takings on £37,570 | £500 after the £1,000 allowance; Class 4 capped | £500; capped, with the uncapped £1,045.80 shown | yes |
| sixty-percent-tax-trap | https://www.gov.uk/guidance/adjusted-net-income | £115,000, £10,000 into a pension | allowance £10,070 | £10,070 | yes |
| self-assessment-tax | https://www.gov.uk/tax-on-dividends | wages £29,570, dividends £3,000 | £268.75 | £268.75 | yes |
| self-assessment-tax | NIM24182, today's rates | salary £37,570, profit £30,000 | £523.27 | £1,045.80 with a note that the annual maximum can lower it and HMRC refunds the rest | mentioned on the page, no finding |
| self-assessment-penalty | GOV.UK's own calculator tests (alphagov/smart-answers, self_assessment_penalties_test.rb) | 2022-23, filed 1 Aug 2024, £5,000; filed 1 Feb 2025, £10,000 | £1,300; £2,000 | same | yes |
| self-assessment-penalty | same tests, late payment | £5,000 paid 3 Aug 2024; 30 Aug 2025 | penalties £500; £750; interest £195.34; about £606 | penalties same; interest £196.40; £610.55 | ours is right: GOV.UK's tool counts a day less and falls back to 3.25% on some days, FA 2009 s101 runs to the day of payment |
| payments-on-account | https://www.gov.uk/understand-self-assessment-bill/payments-on-account | bill £3,000, £1,800 paid; nothing paid | £2,700; £4,500 due in January | same | yes |
| inheritance-tax | https://www.gov.uk/guidance/inheritance-tax-residence-nil-rate-band and IHTM46026 | 7 estates: £490,000 with a £300,000 home; £1,000,000 with £500,000 to the spouse; £2,100,000 taper; 60% and 100% transfers; gifts of £100,000 and £700,000 | £0; £30,000; £660,000 (band £125,000); £478,000; £590,000; £20,000; £230,000 | same | yes |
| inheritance-tax | https://www.gov.uk/inheritance-tax/gifts; IHTM45031 | £400,000 and £425,000 of gifts; £800,000 with £49,200 to charity | £160,000; £153,288 at 36% | same | yes |
| inheritance-tax-pension | no official sum with a pension; the £2,100,000 taper case above with £450,000 of it as a pension, and the £490,000 case with no pension | | £660,000; £0 | same | yes, by the residence band examples |
| corporation-tax | https://www.gov.uk/hmrc-internal-manuals/company-taxation-manual/ctm03935 | 3 associated companies | limits £12,500 and £62,500 | same | yes |
| corporation-tax | CTM03930 | £55,000 over 9 months | £11,762.50 by months; strictly by days | £11,759.93 with 274 days | yes, ours is by days |
| corporation-tax | CTM03925 | £90,000 profit, £8,000 exempt dividends | £20,406 | £20,100 | **no: I1** |
| landlord-tax | https://www.gov.uk/guidance/changes-to-tax-relief-for-residential-landlords-how-its-worked-out-including-case-studies, today's rates | Sophia; John; Brian year 1 | £2,086; £1,746; £2,000 carried forward | same | yes |
| landlord-tax | same page, Brian year 2, today's rates | rent £24,000, interest £15,000 and £2,000 from the year before | credit on £17,000, tax £2,546 | credit on £15,000, tax £2,946 | **no: I2** |
| national-insurance | rates on GOV.UK, by hand | £52,000 employed; £50,000 self-employed | £3,050.60; £2,245.80 | same | yes, formula check |
| employer-ni | rates on GOV.UK, by hand | £35,000 | £4,499.40 | £4,499.40 | yes, formula check |
| employer-ni-rise | Autumn Budget 2024: £10,500 covers four full-time staff on the National Living Wage | 4 at £22,222 | nothing left to pay | £10,333.20, under £10,500 | yes |
| ni-salary-sacrifice-2029 | policy: NI on the part over £2,000 | £5,000 out of £40,000 | £240 (8% of £3,000), by hand | £240 | yes, formula check |
| vat | https://www.gov.uk/vat-flat-rate-scheme/how-much-you-pay | £1,000 plus VAT | £1,200 | £1,200 | yes |
| vat-flat-rate | same page, photographer; VAT Notice 733 rates | £1,000; £10,000 at 16.5% and 15.5% | £132; £1,980; £1,860 | same | yes |
| council-tax | MHCLG Council Tax levels 2026-27; Age UK factsheet 21 (May 2026) | England and London Band D; single person | £2,392; £2,068; 25% off | same | yes |
| council-tax-reduction | Age UK factsheet 21 | Wendy £1,200 alone; Dawn, Band D cut to a £1,000 Band C, alone | £900; £750 | same | yes |
| council-tax-reduction | taper in SI 2012/2885 Sch 1, by hand | £2,000 bill, alone, £20 a week over | £1,291.43 | £1,291.43 | yes, formula check |
| high-council-tax | https://www.gov.uk/government/publications/high-value-council-tax-surcharge/high-value-council-tax-surcharge | £1,999,999; £2,499,999; £2,500,000; £3,500,000; £5,000,000 | none; £2,500; £3,500; £5,000; £7,500 | same | yes |
| company-car-tax | EIM44071 examples 1, 1A and 2 (car through salary sacrifice). Today's rates: 21% at 76 g/km in place of 17%, list price set so that the car's own benefit stays at £3,400 as in the example; the tool's function run on its own | £3,600 given up, £1,500 contribution; half a year; £5,000 given up, £500 contribution | £3,345; £1,672; £4,915 at 17%, which is £3,285; £1,642.50; £4,895 at 21% | £3,285; £1,642.50; £4,895 | yes |
| company-car-tax | EIM24450 (price with extras less contribution), EIM25150 (30 days without the car), EIM25615 (fuel, 187 days without) | £18,590 + £250 + £450 + £95 less £450; £3,000 benefit; today's £29,200 × 21% | £18,935; £2,754 in a year of 366 days, £2,753.42 in 365; 178/365 of the year | £18,935; £2,753.42; £2,990.40 of £6,132 | yes |
| tax-code-checker | https://www.gov.uk/tax-codes/what-your-tax-code-means and the K code page | 1100L; SD0; K475 | £11,000; 21%; £4,750 added | same | yes |
| making-tax-digital | https://www.gov.uk/guidance/work-out-your-qualifying-income-for-making-tax-digital-for-income-tax | £27,000 + £25,000; £15,000 in 6 months | £52,000; £30,000 | same | yes |
| blind-persons-allowance | allowance on GOV.UK, by hand | £20,000 | £650 (20% of £3,250) | £650 | yes, formula check |
| non-dom | GOV.UK foreign income and gains guidance | resident from May 2022 | 2025/26 is the last of the 4 years | year 5 is refused, £7,486 on £30,000 + £20,000 | yes |
| tax-refund | https://www.gov.uk/tax-on-dividends (the wages part) | £29,570 taxed £4,000 | tax due £3,400, so £600 back | £600 | yes |
| budget-2026 | same page and NI rates | £29,570 + £3,000 dividends; £52,000 | £268.75; £3,050.60 | same | yes; no published example of the 2027 side |

### Not verified

- LBTT worked examples: revenue.scot answered 429 to every request and I did not work around it. Rates checked against gov.scot, sums by hand.
- LITRG and MoneyHelper answered 403, so none of their examples are used.
- Inheritance Tax with a pension from April 2027: the consultation response and the guidance I found have no worked sum.
- The interest part of the penalty tool differs from GOV.UK's own tool by £1 to £4.50. Ours follows the law; I did not find an HMRC statement of account to confirm it to the penny.
- No published worked example for national-insurance, employer-ni, blind-persons-allowance, ni-salary-sacrifice-2029 and the 2027 side of budget-2026: checked by formula and published rates only.

## Pay and pensions

| Tool | Source | Inputs | Published | Ours | Same? |
|---|---|---|---|---|---|
| redundancy-pay | GOV.UK calculator, https://www.gov.uk/calculate-your-redundancy-pay | 12 cases, GB and NI, e.g. age 45, 14 years, £500; age 60, 25 years, £900 in NI | £8,000; £23,098.50 | £8,000; £23,098.50 (all 12) | same |
| state-pension-age | GOV.UK tool, https://www.gov.uk/state-pension-age | 22 birth dates, e.g. 31 Dec 1960, 29 Feb 1964, 31 Dec 1977 | 30 Sep 2027, 1 Mar 2031, 6 Sep 2045 | same dates (all 22) | same |
| holiday-entitlement | GOV.UK holiday pay guidance and https://www.gov.uk/calculate-your-holiday-entitlement | 4 days and 30 hours; 68 irregular hours in a month; start 20 July 2026, 3 days | 22.4 days, 168 h; 8 h; 13 days | 22.4, 168 h; 8 h; 11.74 | same; the starter is GOV.UK's rounding up, and our page says GOV.UK gives 13 |
| sick-pay | GOV.UK SSP manual calculation guide and https://www.gov.uk/calculate-statutory-sick-pay | £145, 3 of 5 days; £185, 4 of 6 days; £120, 20 days | £69.60; £82.16; £384 | £69.60; £82.17; £384 | same (1p is HMRC rounding the daily rate) |
| maternity-pay | https://www.gov.uk/maternity-paternity-calculator | £461.54 a week | £415.39 x 6, then £194.32 | the same | same |
| paternity-pay | same GOV.UK tool | £866.67 a month, due 10 Feb 2027 | £360; claim by 31 Oct 2026; finish by 9 Feb 2028 | the same | same |
| adoption-pay | same GOV.UK tool | £2,600 a month, leave from 6 Jan 2027 | £540 x 6, then £194.32; ends 4 Jan 2028 | the same to 5 April 2027 | same; from April 2027 ours uses the proposed £201.11 and says so |
| shared-parental-leave, shared-parental-pay | GOV.UK rules (52 weeks less leave taken, 39 less pay taken, 90% or £194.32) | 14 weeks at £300; 22 weeks used | £3,174.56 by hand; 30 and 17 weeks | the same | same (hand check, no full published example with 2026/27 rates) |
| notice-period | https://www.acas.org.uk/notice-periods and redundancy pay page | 8 years 11 months; 15 years; resigning | 8 weeks; 12 weeks; 1 week | the same | same |
| settlement-agreement | EIM14000 and EIM13888 example 4 | £2,500 a week, 6 weeks, £5,000 in lieu, £45,000; £36,000, 14 days, £10,000 | £10,000; £1,380 | £10,000 only by a workaround; £1,384.62 | J1; the second is HMRC's 30.42-day month |
| employer-cost | HMRC NI Guidance for Software Developers 2026-27, examples 2, 4, 8, https://assets.publishing.service.gov.uk/media/6a3bc1fe4c7605ab567238ff/NI-Guidance-2026-27_v1.1.odt | £1,000 a week; £1,004 a week under 21; £5,000 a month Freeport | £135.60 a week; £5.55 a week; £437.55 a month | £7,050; £290.70; £5,250 a year | same (HMRC rounds the weekly and monthly limits: £7,051, £289, £5,251) |
| overtime, zero-hours | same guidance, example 2 (£58.66), and https://www.gov.uk/national-insurance-rates-letters/contribution-rates | £800 + £200 a week; £1,000 a week | £14.02 extra; £58.66 a week | £14.02; £3,050.32 a year | same |
| bonus-tax | https://salarytax.uk/tax-on-bonus/5000 and /bonus-tax-calculator/90000/5000 | £36,000 + £6,000; £90,000 + £5,000 | £4,608.66; £2,900 | the same | same |
| pay-rise | https://salarytax.uk/salary-calculator/35000 | £30,000 to £35,000 | £28,719.60 a year, £2,393.30 a month at £35,000 | the same | same (other calculator site, not official) |
| freelance-tax | https://www.taxfly.co.uk/60000-self-employed-tax | profit £60,000 | £11,432 tax, £2,456.60 Class 4 | the same | same (other calculator site) |
| agency-worker | https://www.gov.uk/guidance/check-your-payslip-if-you-work-through-an-umbrella-company | £25 x 37 h, £15 margin | £18.89 an hour, £605.03 net | the same | same |
| umbrella-company | the same HMRC payslip | £185 a day, 260 days, £15 | £605.03 a week | £610.66 a week | differs by design: ours takes the pension by salary sacrifice and says so |
| mileage-allowance, business-mileage | https://www.gov.uk/simpler-income-tax-simplified-expenses/vehicles- and EIM31360 | 11,000 miles; 8,000 miles in 2025/26 with £3,640 paid | £5,750; £3,600 approved, £40 taxed | the same | same |
| work-from-home-tax-relief | GOV.UK, £6 a week at 20% | 1 week in 2025/26 | £1.20 | £1.20 | same |
| minimum-wage | Acas and GOV.UK examples | £440 for 40 h; £1,831.50 for 150 h | £11.00; £12.21 | the same | same |
| minimum-wage-2027 | https://www.cipp.org.uk/resources/news/nmw-rates-to-be-increased-by-3-9-percent.html | full-time worker | £910 a year more | £910 at 35 hours | same |
| hourly-to-salary | NHS Employers, Band 2 £25,272 | 52.143 weeks | £12.92 | £12.92 | same |
| night-shift | NHS Employers, Band 5 £32,073 | hourly rate | £16.40 | £16.45 | 52 weeks against 52.143, 0.3%; the 8-hour average over 17 weeks on the page matches GOV.UK |
| pro-rata-salary | NJC Part 4.12 circular, https://education.southwark.gov.uk/assets/attach/9733/Circ-NJC-Part-4.12-TTO-updated-13Mar24.pdf | £20,000, 39 weeks; 43 weeks; 15 h | £17,355.60; £19,135.60; £7,036.06 | £17,363.97; £19,144.88; £7,039.45 | 0.05% apart: 52 against 52.143 weeks. The page says divisors vary |
| nhs-pay | https://www.nhsemployers.org/articles/pay-scales-202627 | all 93 band, point and zone values | table | within £1 | same |
| teacher-pay | pay document 2026 (link in J3) | 200 values for England, 2026 and 2027, all areas | table | all 200 in the document | same; see J3 |
| ev-salary-sacrifice | https://electriccarscheme.com/blog/electric-car-salary-sacrifice-examples | £35,000; £65,000; £105,000; £140,000 | £320.17; £457.69; £614.94; £491.41 | £320.17; £457.69; £614.95; £491.41 | same |
| pension-calculator | https://www.standardlife.co.uk/about/press-releases/pes-young-savers | £25,000, 46 years, 5% + 3%, 5% growth, 0.75% charge | about £210,000 in today's money; 8%: £289,000 | £207,767; £285,680 | 1% apart, timing of payments |
| pension-calculator, sipp | Vanguard table in https://www.which.co.uk/news/article/do-your-pension-fees-matter-aHV1i1b8zgIr | £250 a month, 41 years, 5.5%, 0.5% and 1.5% charge | £392,000; £305,000 | £389,481; £298,780 | 0.6% and 2% apart, charge compounding |
| pension-vs-isa | https://www.fidelity.co.uk/markets-insights/personal-finance/saving-for-retirement/isa-or-pension-scenarios-for-age-30-40-and-50 | basic/basic, higher/basic, higher/higher | +6%, +42%, +17% | +6.25%, +41.7%, +16.7% | same |
| pension-tax-relief, sipp | https://www.gov.uk/tax-on-your-private-pension/pension-tax-relief | £60,270 pay, £15,000 gross | £2,000 extra relief | £2,000 | same |
| pension-annual-allowance | PTM057200, PTM055100, PTM056540 | £27,979 over the limit; Jon; Dwayne; Bruce; Sybille | £13,989 off; £45,750; £4,641; nil; £27,000, £20,000, £15,000 | the same | same; Sam needs a fourth year and the tool says to enter the total |
| pension-lump-sum | https://www.gov.uk/tax-on-pension/tax-free, PTM056530, Royal London | £60,000; £8,000; £100,000 all at once | £15,000 and £45,000; £2,000 and £6,000; £17,432 tax | the same | same |
| pension-emergency-tax | Royal London adviser page | £100,000 | £32,128.87 taken, £17,432 due | £32,128.20, £17,432 | same (67p: free pay in the 1257L table) |
| pension-drawdown | https://moneyweek.com/personal-finance/pensions/pension-withdrawals-run-out-of-money and Which? | £100,000, £8,000 a year, 2% and 5%, 0.75% charge; £250,000, 4% | 13 and 17 years; £74,297 | 13 years 8 months, 17 years 9 months; £77,463 | same; Which? takes the year's money on day one, ours monthly |
| annuity | HL best rates 24 Dec 2026 | £150,000 at 65 level; £100,000 joint 3% at 70 | £12,129; £6,199 | the same | same |
| pension-pot | Which?, £100,000 gives £4,000 | £12,452.40 a year gap | £311,310 | £311,310 | same |
| employer-pension-contribution | https://www.gov.uk/workplace-pensions | £40 + £30 + £10 | £80 | £80, £40, £30, £10 | same |
| pension-consolidation | https://www.pensionbee.com/uk/blog/are-high-charges-eroding-the-value-of-your-pension | £100,000, 5% growth, 1% charge, 1 year | £103,950 | £104,000 | 0.05% apart: charge on the grown pot against off the growth rate, as our page says |
| pension-sharing-divorce | Firefighters' scheme (Wales) guidance, section 9, examples 1 and 2 | £54,500 at 40%; £22,400 at 25% | £21,800; £5,600 | the same | same |
| voluntary-ni | https://www.gov.uk/government/calls-for-evidence/voluntary-national-insurance-contributions-call-for-evidence | 1 year of Class 3 | £956.80, £358.50 a year | £956.80, £358.50, 2.7 years | same |
| state scheme pensions: nhs-pension | NHSBSA early retirement factsheet 7 Dec 2026, GAD workbooks NHS_EW, NHS_S 2026-04, HSCPS 2026-04 | 0 to 13 years early, 3 nations; £18,000 / 54 | 42 factors; £333 | the same | same |
| lgps-pension | lgpsmember.org and GAD workbooks LGPS_EW, LGPS_S, LGPS_NI 2026-03 | 0 to 13 years early, 3 nations; £24,500 / 49 | 42 reductions; £500 | the same | same |
| teachers-pension | teacherspensions.co.uk; GAD guidance examples E and F, workbooks | £30,000 / 57; £2,000 x 0.97 x ER7 (0.801 in 2019) | £526.32; £1,553.94 | £526.32; £1,553.94 with the 2019 factor | same for England and Wales; J2 for the other two |

### Not verified

- pay-rise, freelance-tax, bonus-tax: I found no official worked example for 2026/27. They are checked against other calculator sites, which could share a mistake, and against the HMRC NI examples.
- shared-parental-leave and shared-parental-pay: checked by hand from the GOV.UK rules, not against a full published case.
- umbrella-company: HMRC's payslip takes the pension from net pay, ours by salary sacrifice, so the end figures cannot be compared one to one.
- The Northern Ireland teachers' factors are from 2023. They are in the newest workbook on the GAD site (issued 29 May 2026), but I could not tell if a 2026 set is on its way.
- Pages from LITRG, MoneyHelper, NEU, AJ Bell and the Scottish Public Pensions Agency did not open for a script.

## Benefits, legal, immigration, loans, mortgages and education

| Tool | Source | Inputs | Published | Ours | Same? |
|---|---|---|---|---|---|
| offset-mortgage | https://www.coventrybuildingsociety.co.uk/member/help/mortgages/offset.html | £100,000, 4.40%, 25 years, £20,000 offset | £550.17, then £476.84 | £550.17, then £440.14 | **No, K1** |
| offset-mortgage | https://confused.com/mortgages/offset-mortgages | £200,000, 3%, 25 years, £20,000 offset | saves £14,540 | £8,452.68 | **No, K1** (£14,487 after the fix) |
| offset-mortgage | Coventry, as above | same, keeping the full payment | 19 years 10 months | 20 years 5 months | No, not explained: see K1 |
| care-cost | https://www.ageuk.org.uk/globalassets/age-uk/documents/factsheets/fs10_paying_for_permanent_residential_care_fcs.pdf Example 1 | fee £700, savings £5,000, income £238 | £206.20 | £206.20 | Yes |
| care-cost | same, Example 2 | fee £650, savings £14,400, income £225.95 | £187.85 | £195.15 | **No, K2** |
| care-cost (Wales) | https://www.agecymru.wales/siteassets/documents/information-guides-and-factsheets/fs10w.pdf Example 1 | fee £850, savings £7,000, income £238 | £191.65 | £191.65 | Yes |
| care-cost (Wales) | same, Example 2 | fee £900, savings £18,000, income £330.40 | £278.30 | £284.05 | **No, found in the second look (P2)** |
| care-cost (Wales) | same, Example 3 | fee £1,100, savings £35,000, income £370.75 | £318.65 | £324.40 | **No, found in the second look (P2)** |
| care-cost | Care and support statutory guidance Annex B, https://www.gov.uk/guidance/care-and-support-statutory-guidance | capital £18,100 | tariff £16 | £16 | Yes |
| care-cost | https://www.ageuk.org.uk/globalassets/age-uk/documents/factsheets/fs46_paying_for_care_and_support_at_home_fcs.pdf | at home, income £400.75, mortgage £37, disability costs £20 | £102.30 | £159.30 | **No, K3** |
| child-maintenance | https://www.gov.uk/government/publications/how-we-work-out-child-maintenance/how-we-work-out-child-maintenance | £600, 2 children; £1,000, 2; £173, 2 and 1 other; £517.81, 2 and 1 other | £96; £152; £22.48; £73.74 | same | Yes |
| child-maintenance | same page, Stephen and Mark | nights for one of two children | £63.21; £20.89 | £52.67 for Stephen | **No, K4** |
| pension-credit | https://www.gov.uk/government/publications/pension-credit-technical-guidance/a-detailed-guide-to-pension-credit-for-advisers-and-others | Examples 1, 2 | £29.79; £139.15 | same | Yes |
| pension-credit | same, Example 4 | couple, £327.74, savings £35,000 | £14.31 | £14.30 | **No, K5** |
| housing-benefit | https://www.ageuk.org.uk/globalassets/age-uk/documents/factsheets/fs17_housing_benefit_fcs.pdf | rent £91, income £274.90 | £67.02 | £67.02 | Yes |
| universal-credit | DWP guidance https://assets.publishing.service.gov.uk/media/6a0474b6ee62840dba48a1eb/adme2.pdf (E2), https://assets.publishing.service.gov.uk/media/6a2a631ec39255c595b5068c/adm-chapter-e5.pdf (E5), https://assets.publishing.service.gov.uk/media/69dfa35553469bbcdf408f00/admf3.pdf (F3) | Roy, Ben, Bella, Ivan, Leonard and Penny, John | £1,052.76; £1,150.91; £232.40; £1,867.58; £2,238.38; £430 | same | Yes |
| benefit-cap | ADM chapter E5, as above | Kevin and Tanya; Ivan and Bridget; Raj; Leonard | £397.65 off; £1,034.02 off; £218.6 off; no reduction | same | Yes |
| child-benefit | DWP and HMRC case in ADM E5 | 10 children | £188.15 a week | same | Yes |
| high-income-child-benefit | https://www.gov.uk/hmrc-internal-manuals/paye-manual/paye14015 | £54,000, £1,752 (2023/24) | £700 | method matches | Yes. Its 2024/25 line "£453" is HMRC's own slip: the sum it sets out makes £532 |
| childcare-cost | GOV.UK Tax-Free Childcare | £250 bill | you pay £200 | £200 | Yes |
| carer-allowance | GOV.UK Carer's Allowance | earn £100, care £60 | £50 counts | £50 | Yes |
| winter-fuel-payment | https://www.gov.uk/winter-fuel-payment/how-much-youll-get | five birth dates on each side of the limits | £200, none, £300, £200, £150 | same | Yes |
| tax-credits | https://www.litrg.org.uk/tax-guides/tax-credits-and-benefits/tax-credits/how-do-i-calculate-tax-credits (search result only) | income £22,000 | £822.05 off | same | Yes |
| employment-tribunal | https://assets.publishing.service.gov.uk/media/58fdd130ed915d06ac000218/Mrs_V_Joseph_v_New_Century_Care_Ltd_2301108-2016_Schedule.pdf | £301.88, age 49, 7 years | 10.5 weeks' pay | £3,169.74 | Yes |
| employment-tribunal | https://assets.publishing.service.gov.uk/media/651d79f8e4e658001459d968/Mrs_Prodger_vs_ATN_Marketing_Ltd-1306313.20_Judgment.pdf | £432.85, age 65, 15 years | £9,739.20 | same | Yes |
| personal-injury | https://www.legislation.gov.uk/uksi/2021/642/regulation/2 | whiplash 15 to 18 months with minor psychological injury; older table 18 to 24 months | £3,550; £4,215 | same | Yes |
| court-fee | https://www.gov.uk/make-court-claim-for-money/court-fees | £100,000; £5,000.01 | £5,000; £455 | same | Yes |
| probate-fee | https://www.gov.uk/applying-for-probate/fees | £5,000; £5,001 with 3 copies | none; £526 plus £6 | same | Yes |
| spouse-visa | https://assets.publishing.service.gov.uk/media/6511a4dc2f404b0014c3d89e/1.7%2B-%2BFinancial%2Brequirement.pdf | £88,500 savings alone; £25,000 with £26,000 and with £25,999 | meets; meets; does not | same | Yes |
| ilr | https://www.gov.uk/government/publications/continuous-residence/continuous-residence-guidance-accessible-version | 180 and 181 days away | not broken; broken | same | Yes |
| uk-citizenship | https://www.gov.uk/government/publications/form-an-guidance/form-an-guidance-accessible | apply 5 January, present 6 January five years before | 5 January 2027 for a 6 January 2022 start | same | Yes |
| visa-fee | https://www.gov.uk/government/publications/visa-regulations-revised-table/home-office-immigration-and-nationality-fees-8-october-2026 and https://www.gov.uk/healthcare-immigration-application/how-much-pay | fee rows; health charge for 2 and 3 years | £819 to £3,226; £1,552; £3,105 | same | Yes |
| student-loan-repayment, postgraduate-loan | https://www.gov.uk/repaying-your-student-loan/what-you-pay | five examples | £45; £16; £86; £49; £1,359 a year | same | Yes |
| student-maintenance-loan, student-allowance | https://www.gov.uk/guidance/understanding-student-living-costs | £45,000 away and at home; £62,410 | £7,739; £6,060; £5,048 | same | Yes |
| personal-loan, apr | https://www.which.co.uk/money/credit-cards-and-loans/loans/personal-loans | £10,000, 60 months, 6.1%; £5,000, 36 months, 7.9% | £193.03; £155.82 | same | Yes |
| overdraft-cost | https://nationwide.co.uk/current-accounts/overdrafts/adult-account-arranged-overdrafts | £500, £50 free, 39.9%, 30 and 60 days | £12.59; £25.54 | same | Yes |
| overdraft-cost | https://www.santander.co.uk/personal/support/current-accounts/overdrafts | £500, 39.94%, 30 days | £14.01 | £14.00 | 1p: the bank rounds each day |
| car-finance | https://www.theaa.com/cars/finance/pcp/used-cars | £19,000, 48 payments, 11.9%, £8,150 at the end | £359.86 | £358.71 | **No, K6** |
| credit-card-repayment | Bank of Scotland, minimum payments page (search result only) | £3,000, 24%, £84 a month | 4 years 10 months, £1,866 | same to the pound | Yes |
| buy-to-let-mortgage | https://landbay.co.uk/how-buy-to-let-affordability-rules-shape-lending/ | rent £12,000 a year, 5.5%, 145% | loan of about £150,000 | £150,470 | Yes |
| mortgage-repayment | NerdWallet (search result only) | £200,000, 3%, 25 years | £948 | £948.42 | Yes |
| equity-release | NerdWallet (search result only) | £50,000, 6%, 5 and 10 years | £66,911; £89,544 | £66,911; £89,542 | Yes, rounding |
| lease-extension | https://assets.publishing.service.gov.uk/media/610abc9cd3bf7f044974c70a/27_July_2021_1_Crowton_Court_final.pdf | 65.22 years, 5%, 7.5%, relativity 80.96% | £16,386 | about £30 less | Rising ground rent, which the tool says it leaves out |
| right-to-buy | https://www.gov.uk/right-to-buy-buying-your-council-home/discounts | 3 years, £200,000, North West; house and flat at 7 years | £26,000; 37%; 54% | same | Yes |
| shared-ownership, shared-ownership-affordability | https://www.gov.uk/guidance/capital-funding-guide/1-shared-ownership | £200,000, 30% share, 3% rent | £350 a month | same | Yes |
| moving-cost, home-buying-total-cost, first-home-buyer | https://www.gov.uk/stamp-duty-land-tax/residential-property-rates | £295,000; first-time buyer at £500,000 | £4,750; £10,000 | same | Yes |
| progress-8, gcse-grade | https://www.gov.uk/government/publications/progress-8-school-performance-measure/secondary-accountability-measures-2025-guidance-for-maintained-secondary-schools-academies-and-free-schools | Pupil B | 40.5; 0.32 | same | Yes |
| ks2-sats | https://www.gov.uk/government/publications/key-stage-2-tests-2026-scaled-scores/2026-key-stage-2-scaled-score-conversion-tables | whole reading table; spot checks in maths and grammar | table | same | Yes |
| degree-classification | https://www.gold.ac.uk/students/assessments/undergraduate-final-result-calculation/ | 64.57 and 63.14 at 3 to 5 | 63.68, 2:1 | 63.68%, 2:1 | Yes |
| ucas-points | UCAS tariff table | A*A*A* | 168 | 168 | Yes |

### Checked by formula or price only

- ltv, debt-to-income: plain division, right.
- gpa: the scale matches the one the University of Birmingham publishes (search result only); no worked example.
- a-level-grade: AAA gives 144, as the UCAS table does. weighted-grade: 60, 62 and 50 at equal weights gives 57.33, by hand.
- mortgage-early-repayment, mortgage-interest-rate, remortgage: the starting payments match the £948.42 and £550.17 rows above.
- mortgage-affordability: £50,000 at 4.5 times gives £225,000, by hand.
- bnpl: £100 in 4 gives £25, by hand.
- ground-rent: the April 1987 and October 2026 RPI figures show on the page; I did not check them against the ONS again.
- visa-points, working-hours-benefits, childcare-entitlement, free-school-meals: rules read in the code and the screen text only.
- university-cost, student-budget, postgraduate-loan-cost, rent-vs-buy, buy-to-let-yield, debt-free, debt-consolidation, divorce-settlement, spousal-maintenance, solicitor-fee, service-charge, house-price-sqft, first-homes-scheme: no published worked example found. These were not tested beyond opening them.

### Not verified

- The savings disregard in Wales and Northern Ireland for 2026/27, so K2 leaves both alone.
- Coventry's 19 years 10 months (see K1).
- Nationwide shows £2.08 a month on £100 at 24.9% APR, which is 24.9 / 12. Our credit card tool treats the APR as a yearly effective rate, which is how an APR is defined, and matches the Bank of Scotland example.
- MoneyHelper, MoneySavingExpert, Save the Student, CPAG, LITRG, LEASE and Advance HE refused my requests. The Duxbury tables behind spousal maintenance are not free to read.

## Business, investment, insurance, motoring, energy and farming

| Tool | Source | Inputs | Published | Ours | Same |
|---|---|---|---|---|---|
| cis | CIS 340 Appendix D, https://www.gov.uk/government/publications/construction-industry-scheme-cis-340/construction-industry-scheme-a-guide-for-contractors-and-subcontractors-cis-340 | £600, materials £240, 20% | £72, pays £528 | £72, £528 | yes |
| cis | same | £600, materials £200, plus £120 VAT | £80, pays £640 with VAT | £80, £520 without VAT; the page says the figure leaves VAT out | yes |
| cis | same | £200, 30% | £60, £140 | £60, £140 | yes |
| rd-tax-credit | HMRC CIRD122000, Company A | £100,000, loss £50,000 | £19,720 | £19,720 | yes |
| rd-tax-credit | HMRC CIRD122000, Company B | the same plus £100,000 rent profits | £5,220 | £19,720 | **no, L1** |
| apprenticeship-levy | HMRC ALM09200 | pay bill £3.6m; £12m; £3m with £7,500 allowance | £3,000 (£250 a month); £45,000; £7,500 | the same | yes |
| payroll (student loans) | https://www.gov.uk/repaying-your-student-loan/what-you-pay | Plan 1 £33,000 and £38,400; Plan 4 £36,000; Plan 2 plus postgraduate £30,000 | £45, £86, £16, £45 and £4 | the same | yes |
| capital-allowances | HMRC CA23222 | £10,000 car, year to 31 Dec 2026 | 14.99% | 14.99%, £1,499 | yes |
| capital-allowances | HMRC CA23085, Icarus Airways | £4m long-life asset, June 2023 | £1m AIA plus £1.5m first-year allowance, so £2,500,000 claimed and £1.5m left for the pool | £2,500,000 | yes |
| capital-allowances | HMRC CA23225 | £1,100 pool | £154, £946 left | £154, £946 | yes |
| annual-investment-allowance | HMRC CA23085 | 6-month period | £500,000 | £500,000 | yes |
| late-payment-interest | https://www.gov.uk/make-court-claim-for-money/interest | £1,000, 8%, 50 days | about £11 (22p a day) | £10.96 (£0.219 a day) | yes, rounding |
| late-payment-interest | https://www.gov.uk/late-commercial-payments-interest-debt-recovery/charging-interest-commercial-debt | debt due January 2021 | 8% plus the Bank Rate on 31 December | 8.1% | yes, method only |
| ir35 | HMRC ESM8225 | salary £3,000, deemed payment £26,348 | employer NI £3,652 | take-home £24,650.03 from the same split | yes |
| ir35, contractor-day-rate, employee-vs-contractor, dividend-vs-salary, sole-trader-vs-ltd | Goforma 2026/27 table, https://www.goforma.com/calculators/salary-and-dividend-calculator | company profit £50,000; £60,000; £100,000; £150,000 | £38,861.95; £46,091.20; £65,209.63; £85,109.90 | the same, one a penny lower | yes |
| sole-trader-tax | https://norman.finance/uk/blog/sole-trader-tax | profit £25,000; £60,000; £60,000 in Scotland; £110,000 | tax £2,486, £11,432, £13,182.05, £33,432; Class 4 £745.80, £2,456.60, £2,456.60, £3,456.60 | the same | yes |
| profit-and-loss (Corporation Tax) | HMRC CTM03925 | profit £50,000 and £250,000 | £9,500 and £62,500 | the same | yes |
| business-rates, England | https://www.gov.uk/calculate-your-business-rates, https://www.gov.uk/apply-for-business-rate-relief/small-business-rate-relief, 2026 Supporting Small Business Relief guidance para 15 | RV £60,000; £110,000; £13,500; £14,000; £3,000 to £14,000 | £28,800; £47,300; 50%; 33.3%; £1,048 then £800 | the same (£1,047.90) | yes |
| business-rates, Scotland | Finance Circular 7/2026 annexes C to E, https://www.gov.scot/publications/local-government-finance-circular-7-2026-non-domestic-rates-relief-guidance/ | 14 examples | in `cases.json` | the same | yes |
| business-rates, Wales | https://businesswales.gov.wales/non-domestic-rates-transitional-rates-relief-2026-revaluation, annex 1 | 4 examples | daily figures, rounded | the same | yes |
| vat-return | VAT Notice 706 para 4.11, https://www.gov.uk/guidance/partial-exemption-vat-notice-706 | taxable £115,000, exempt £55,000, residual VAT £15,000 | 68%, £10,200 | 68%, £10,200 | yes |
| vat-threshold | https://www.gov.uk/register-for-vat/when-to-register-for-vat | £100,000 in 12 months | must register; first day of the second month | the same rule | yes |
| business-mileage-record | HMRC EIM31240 rates | 11,500 miles in 2026/27 | 55p then 25p, so £5,875 | £5,875 | yes |
| break-even | OpenStax, https://openstax.org/books/principles-managerial-accounting/pages/3-2-calculate-a-break-even-point-in-units-and-dollars | £18,000, £100, £20; target £16,000 | 225 and 425 units | 225 and 425 | yes |
| depreciation, invoice-profit, freelance-quote, cash-flow, mtd-readiness | no example looked for beyond the standard formulas | default figures | by hand | the same | formula only |
| compound-interest | https://www.nsandi.com/get-to-know-us/compound-interest-explained | £10,000, 5%, 10 years, yearly | £16,288.95 | £16,288.95 | yes |
| help-to-save | https://www.gov.uk/get-help-savings-low-income/what-youll-get | £25 a month, then £200 more | £300 and £100 | the same | yes |
| cgt-on-shares | https://www.gov.uk/capital-gains-tax/rates | examples 1 and 2 | £1,728 and £10,842 | the same | yes |
| savings-interest-tax | https://www.gov.uk/apply-tax-free-interest-on-savings | wages £16,000, interest £200 | £1,570 band, no tax | the same | yes |
| dividend-income | https://www.gov.uk/tax-on-dividends | dividends £3,000, wages £29,570 | £268.75 | £268.75 | yes |
| regular-savings | First Direct, figure quoted in our code; page not opened | £300 a month at 7% | £136.50 | £136.50 | yes |
| ns-i-savings | NS&I rates, held in our code; not read again | gross 3.93%, 5.15%, 5.09% | AER 4.00%, 5.27%, 5.21% | the same | yes |
| premium-bonds | NS&I press release, 18 August 2026 | 4.35%, 21,000 to 1 | rates only | the same rates | rates only |
| isa, investment-return, junior-isa, wealth-growth, stocks-shares-isa, cost-of-delay, real-return, rule-of-72 | no published example with the same convention (yearly rate, payments at month end) | default figures | my own month by month sum | equal to the penny (rule-of-72 and real-return by formula) | formula only |
| car-tax | https://www.gov.uk/vehicle-tax-rate-tables | every band; run at 150 g/km petrol and non-RDE2 diesel | £560 and £1,410 | the same | yes |
| speed-fine | https://sentencingcouncil.org.uk/guidelines/speeding-revised-2017/ | all six limits read; run at 41 in a 30, 55 in a 40, 101 in a 70 | bands B, A, C; 100%, 50%, 150% | the same | yes |
| mot-date | https://www.gov.uk/getting-an-mot/when-to-get-an-mot | runs out 15 May | 16 April | 16 April | yes |
| congestion-charge | https://tfl.gov.uk/modes/driving/congestion-charge/paying-the-congestion-charge | normal, late, electric car on Auto Pay | £18, £21, £13.50 | the same | yes |
| ulez | https://tfl.gov.uk/modes/driving/ultra-low-emission-zone/ways-to-meet-the-standard | petrol standard | Euro 4 | Euro 4 | standard only; the £12.50 was not on the pages I could read |
| car-import-duty | https://shipmycar.co.uk/how-much-import-duty-will-i-pay and https://www.gov.uk/importing-vehicles-into-the-uk/paying-vat-and-duty | US car, £20,000 plus £1,500 | 10% then 20%, no worked sum | £2,150 and £4,730 | rates only |
| pay-per-mile | eVED consultation, https://www.gov.uk/government/consultations/consultation-on-the-introduction-of-electric-vehicle-excise-duty-eved | 5,000 miles | £150 | £150 | yes |
| car-lease-vs-buy (finance part) | Lloyds and Confused.com examples (summary) | £13,000, 48 months, 5.9%; £10,000, 60 months, 19.9% | £303.80; £255.50 | £303 and £255 and pence | yes |
| train-season-ticket | TfL 2026 figures held in our code; not read again | £81.60 a week | £3,264 a year | £3,264 | yes |
| driving-test-cost | https://www.gov.uk/driving-test-cost, https://www.gov.uk/driving-licence-fees, https://www.nidirect.gov.uk/articles/driving-test-fees | fees | £34, £23, £62; NI £62.50, £23, £65 | the same | yes |
| mpg, road-trip-cost, car-depreciation | no example; unit conversion by hand | 10 litres per 100 km | 28.2 mpg | 28.2 | formula only |
| energy-bill, standing-charge-savings | Ofgem typical bill, 1 October to 31 December 2026, as stated on our page | 2,500 and 9,500 kWh | £1,723, £1,678, £1,861 | £1,723, £1,677.96, £1,860.63 | yes |
| energy-bill | https://www.gov.uk/guidance/gas-meter-readings-and-bill-calculation | gas in cubic metres | conversion to kWh | no box, not mentioned | **no, L2** |
| gas-cost (outside my group) | same | 100 cubic metres; 100 imperial units | 1,122 and 3,175 kWh | the same | yes |
| heat-pump | Heatable (summary) | 12,000 kWh of heat, COP 3, 24.67p | about £987 | £986.80 | yes |
| epc | RdSAP 10 specification, 7 June 2026, https://bregroup.com/documents/d/bre-group/rdsap-10-specification-2026-06-07; rating formula in the February 2024 draft | Table 32 prices, 0.42, 117 and 121, 100 and 13.95 | the same | the same | method only; no published home to compare |
| water-bill, Scotland | https://www.edinburgh.gov.uk/council-tax/council-tax-bands | band D | £301.95 and £350.37 | the same | yes |
| electricity-cost, smart-meter, led-savings, boiler-replacement, double-glazing, epc-rating-comparison | no example; sums by hand | default figures | by hand | the same | formula only |
| stock-unit, Scotland | https://www.ruralpayments.org/topics/all-schemes/agri-environment-climate-scheme/agri-environment-management-diaries/agri-environment-management-diaries.pdf | 23 ha, 50 ewes, 10 cows, 6 heifers, 10 calves of 8 months | 1.28 | 1.28 | yes |
| stock-unit, England | https://www.gov.uk/find-funding-for-land-or-farms/upl3-limited-livestock-grazing-on-moorland | table of units | all values | the same | yes |
| stock-unit, Wales | Universal Layer guidance 2027, table 4, December 2026, gov.wales | table of units | all 12 values | the same | yes |
| elm-payment | 13 SFI26 action pages, https://www.gov.uk/find-funding-for-land-or-farms | rate of each action | all 13 rates | the same | yes |
| agricultural-worker-wage | Scotland guide, 30th edition, https://www.gov.scot/publications/agricultural-wages-scotland-thirtieth-edition-guide-workers-employers/ | 5 days a week | £12.71, premium £1.91, apprentice £8, dog £11.18 | the same | rates; no worked pay example |
| farm-inheritance-tax | HMRC IHTM25536 | £5.1m business, late wife's allowance | £5m at 100%, £100,000 at 50% | the same | yes |
| farm-inheritance-tax | HMRC IHTM25520 example 1 | £1.5m gift in 7 years, £2m estate | £1m at 100%, £500,000 chargeable | the same | yes |
| land-rent-per-acre, farm-tenancy | https://www.gov.uk/government/statistics/farm-rents/farm-rents-in-england-202425-statistics-notice | FBT; dairy | £230 and £285 a hectare | the same | yes |
| fertiliser, farm-operating-cost | no example; sums by hand | default figures | by hand | the same | formula only |
| home-insurance | https://www.howdengroup.com/uk-en/guides/underinsurance/what-is-underinsurance | insured £350,000 of £500,000, claim £100,000 | £70,000 | £70,000 | yes |
| pet-insurance | Co-op and John Lewis (summary) | £1,000 bill, 20%, excess £100 and £150 | insurer pays £720 and £680 | the same | yes |
| employers-liability | https://archdesk.com/glossary/employers-liability-insurance | £610,000 at £1.80; £90,000 at £4.50 | £10,980 and £4,050 | the same before tax | yes |
| critical-illness | https://iaminsured.co.uk/life-insurance/guides/average-cost-of-critical-illness-cover-uk/ | £50,000, age 35 | £15.79 | £15.79 | yes |
| travel-insurance | https://www.confused.com/travel-insurance | age 35 to 44 | £28.41 | £28.41 | yes |
| life-insurance, income-protection, car-insurance-estimate | no example | default figures | by hand (life insurance £720,000) | the same | formula only; the car model was not checked |

### Not verified

- No published worked example found: premium bond odds by holding (only the 21,000 to 1 odds and the rate), Northern Ireland business rates, an EPC score for a described home, Scottish farm overtime pay.
- Pages that refused me or did not hold the figures in readable text: LITRG, Energy Saving Trust, Heatable, Confused.com car finance, Lloyds, ABI home insurance averages, Water UK company bills, MoneySuperMarket pet prices, Drewberry quotes, Swoop premiums. The figures from the last five and the Energy Saving Trust savings are as our code quotes them, not checked again in this pass.
- The Ofgem typical bills are compared with the amounts on our own page. I did not re-read them on ofgem.gov.uk; the standing charges there do match.
- HMRC interest on late tax (£70.51 on £1,000 from 31 January to 28 December 2026) has no published example to compare with.

## Health, maths, general tools, building and gardening

| Tool | Source | Inputs | Published | Ours | Same | How |
|---|---|---|---|---|---|---|
| calorie (Mifflin-St Jeor) | https://www.omnicalculator.com/health/bmr | woman 31, 168 cm, 65 kg | 1,384 | 1,384 | yes | site |
| calorie | same | man 60, 162.56 cm, 68.04 kg | 1,401.4 | 1,401 | yes | site |
| body-fat (US Navy) | https://www.omnicalculator.com/health/navy-body-fat | man 182.88 cm, waist 102.1, neck 38.6 | 26.8% | 26.9% | yes, 0.1 from the form of the equation | site |
| ideal-weight | Devine, Robinson, Miller, Hamwi formulas, worked by hand | man 177.8 cm | 73.0, 71.0, 70.3, 75.0 | same | yes | site |
| bmi, waist-hip-ratio | https://www.nice.org.uk/guidance/ng246/chapter/Identifying-and-assessing-overweight-obesity-and-central-adiposity | waist 96.5, height 170 | 0.57 | 0.56 | **no, M2** | site |
| heart-rate-zone (Karvonen) | https://www.austincc.edu/shopland/worksheet_4.htm | age 20, resting 75 | 60% 150, 80% 175 | same | yes | site |
| pace (Riegel) | https://www.omnicalculator.com/sports/race-predictor | 22 km in 1:57:26, to 30 km | 2:43:08 | 2:43:09 | yes | function |
| pace | https://www.marathons.com/en/calculators/predict-your-marathon-time-from-your-10k-or-half-marathon_ege6 | 10K in 50:00 | about 1h50 and 3h50 | 1:50:19, 3:50:01 | yes | site |
| pregnancy-due-date | https://www.gov.uk/government/publications/statutory-maternity-pay-table-of-dates-for-employee-entitlement/statutory-maternity-pay-tables-2026 | last period 5 April 2026 | due 10 Jan 2027, leave from 25 Oct 2026, qualifying week 27 Sept 2026 | same | yes | function |
| ovulation | https://www.omnicalculator.com/health/ovulation | 20 Sept, 28 days; 26 May, 30 days | 4 Oct; 11 June | same | yes | function |
| alcohol-units | https://www.nhs.uk/live-well/alcohol-advice/calculating-alcohol-units/ | 750 ml at 13.5%; pint at 5.2% | 10; 3 | 10.1; 3.0 | yes | site |
| calorie, macro, weight-loss | SACN 2011, above | activity levels | 1.49, 1.63, 1.78 | same | yes | text and code |
| standard-deviation | https://www.mathsisfun.com/data/standard-deviation.html | 600, 470, 170, 430, 300 | variance 21,704, SD 147, sample 27,130 and 165 | 21,704, 147.32, 27,130, 164.71 | yes | function |
| mean-median-mode | https://www.mathsisfun.com/median.html | 15 values | median 23 | 23 | yes | function |
| mean-median-mode | https://www.mathsisfun.com/numbers/geometric-mean.html | 1, 3, 9, 27, 81 | 9 | 9 | yes | function |
| fraction | https://www.mathsisfun.com/least-common-denominator.html | 3/8 + 5/12 | 19/24 | 19/24 | yes | site |
| probability | https://www.mathsisfun.com/combinatorics/combinations-permutations.html | 16 choose 3 | 560 and 3,360 | same | yes | site |
| roman-numeral | https://www.mathsisfun.com/roman-numerals.html | 1984 | MCMLXXXIV | same | yes | site |
| prime-number | Euler's factor of the fifth Fermat number | 4294967297 | 641 x 6700417 | same | yes | site |
| exponent, logarithm, square-root, trigonometry, binary | standard tables | 2^64, log 2, ln 2, root 2, cube root 2, 30 degrees, -5 | table values | same | yes | site |
| date | https://www.justice.gov.uk/courts/procedure-rules/civil/rules/part02 | 2 Oct plus 14 days | 16 Oct | 16 Oct | yes, but the page text is wrong, **M1** | function |
| birthday (lunar new year) | https://www.hko.gov.hk/en/gts/time/calendar/text/files/T2027e.txt | 1954, 2027, 2030 | 3 Feb, 6 Feb, 3 Feb | same | yes | function |
| inflation | ONS series D7BT, L522, CHAW (mm23) | all annual CPI, CPIH and RPI values; £100 from 1990 to 2025, RPI | ONS index | same; £319.35 | yes | function, site |
| weight, length, area, volume, temperature, kg and stone | NPL and BIPM factors | 70 kg, 10 st, 170 lb, 98.6 F, 1 litre, 1 m² | 11 st 0.3 lb, 63.5 kg, 12 st 2.0 lb, 37 C, 35.195 fl oz, 10.764 ft² | same | yes | site |
| length | marathon, 26 miles 385 yards | 26.21875 miles | 42.195 km | 42.195 km | yes | site |
| cooking | density of milk, 1.03 | 1 US cup | 243.7 g | 244 g, and 240 g on weight-converter | **M4** | text |
| wallpaper | https://www.farrow-ball.com/how-to-guide/wallpaper/calculating-wallpaper-quantities | 2.5 m wall, 2.4 m high, 10 m roll | 5 drops, 2 rolls | same | yes | site |
| wallpaper | https://www.johnlewis.com/buying-guides/wallpaper-buying-guide | 12 m round, 2.4 m and 2.5 m high | 6 and 6 | 6 and 8 | **M3** | site |
| paint | https://www.homebuilding.co.uk/advice/how-much-paint-do-I-need | 12 m², 12 m² a litre, 2 coats | 2 litres | 2.0 litres | yes | site |
| concrete | https://pavingexpert.com/concmix1 | 1 m³ of ST4 (C20) concrete | 330 kg of cement, 13.2 bags of 25 kg | 14 bags general, 12 foundations, 16 paving | close, the mixes differ | site, code |
| plaster | British Gypsum Thistle selector guide, figures seen in search results | 10 m² | 4 bags of bonding, 1 of finish | same | yes | site |
| bricks | 60 bricks per m², the usual UK figure | 10 m² | about 600 | 593 | yes, exact sizes | site |
| roof-tiles | https://www.roofingsuperstore.co.uk/help-and-advice/project-guides/pitched-roofing/calculate-the-roof-area | 57.76 m² at 60 a m² | 3,465.6 | 3,465 | yes | site |
| roof-tiles | https://www.marley.co.uk/blog/roof-tile-sizes-how-many-roof-tiles-per-square-metre | Acme, Lincoln, Modern | 60, 14.9 to 16.2, 9.7 to 10.5 | 60, inside, 10 to 10.7 | yes | text |
| radiator-btu | https://www.viessmann.co.uk/en/heating-advice/boilers/how-many-btu-to-heat-a-room.html | living room 4.8 x 4.8 x 2.4 m | 7,465.5 | 7,547 | yes, 1% apart | site |
| staircase | Approved Document K limits | rise 200, going 225; rise 220, going 220 | fits; too steep (45 degrees) | same | yes | site |
| fencing | https://walfordtimber.co.uk/knowledge-base/how-many-fence-panels-do-i-need | 80 ft run (24.38 m), 1.83 m panels, 100 mm posts | 12 panels and an infill, 14 posts | 13 panels, 14 posts | yes, the infill is cut from the 13th | site |
| pond-volume | https://www.omnicalculator.com/construction/pond | 2 m round, 0.6 m deep | 1.884 m³ | 1,885 litres | yes | site |
| pond-volume (liner) | https://support.allpondsolutions.co.uk/support/solutions/articles/44001694696-how-to-calculate-for-a-pond-liner | 4 x 3 x 1 m | 6 x 5 m before overlap | 6.6 x 5.6 m with 30 cm each side | yes | site |
| topsoil | https://www.rolawn.co.uk/calculating-topsoil-requirements/ | 15 x 10 m, 150 mm | 22.5 m³ | 22.5 m³ | yes | site |
| gravel | https://mkm.com/product/20mm-angular-gravel-bulk-bag-b013177 | 800 kg bulk bag | about 10 m² at 50 mm | 10 m² takes 1 bag | yes | site |
| tile (adhesive in the text) | https://www.homebuilding.co.uk/advice/how-much-tile-adhesive-do-i-need | walls; floors | 2 to 3; 4 to 6 kg a m² | 2 to 3; 3 to 5 | close, sources differ | text |
| timber, paving, tile | geometry | 8 board feet; 200 x 100 blocks; 300 x 600 tiles | 8; 50 a m²; 5.6 a m² | 8.0; 50; 6 | yes | site |

### Not verified

- Checkatrade prices for kitchen, bathroom, loft, extension and underfloor heating: the site refused my requests (403).
- The child BMI cut-offs (Cole 2000) were compared from memory only.
- The Clarks shoe chart, the BBC Good Food gas mark table and the US Navy's own report would not open. The body fat equation was checked against Omni instead.
- `ConcreteCalculator.tsx` takes its bag counts (35, 30 and 40 bags for 2.5 m³) from Tarmac's cement calculator, which would not open for me. I could only compare them with the Paving Expert mix in the table. The `cases.json` entry for concrete (35 bags) therefore guards our own figure, not a published example.
- Next's wallpaper chart was seen in a search result only.
- standard-deviation and mean-median-mode use a text area, which `typed.cjs` does not wait for, so they are not in `cases.json`. The maternity case is left out because its dates pass.

## Added in round 51

Seventeen more examples, so `scripts/published-examples.json` has 474.

| Tool | Published example | Inputs | Published | Same |
|---|---|---|---|---|
| pension-credit | https://www.gov.uk/government/publications/pension-credit-technical-guidance/a-detailed-guide-to-pension-credit-for-advisers-and-others, example 3 | State Pension £218.03, ground rent and service charge £16.35, savings £11,500, State Pension age before April 2016 | £41.10 | yes, with the new box |
| heart-rate-zone | https://support.google.com/fitbit/answer/14237938 | age 45, resting 74 | moderate zone 114 to 134 | yes |
| critical-illness | https://iaminsured.co.uk/life-insurance/guides/average-cost-of-critical-illness-cover-uk/ | life and critical illness, £100,000, age 40 | £49.89 | yes |
| cooking-converter | https://fdc.nal.usda.gov | one US cup of plain flour | 125 g | yes |
| work-from-home-tax-relief | https://www.gov.uk/hmrc-internal-manuals/employment-income-manual/eim32830 | 2025/26, one week, employer paid £5 | relief on £1 | yes (20p of tax) |

Our own sums: Self Assessment with a plan 2 loan (£10,000 profit beside £40,000 of pay) and with one child; the Child Benefit charge for 2025/26; how much critical illness cover; whiplash with a wrist injury; APR from 2% a month (26.82%) and the monthly rate of a 24.9% APR (1.870%); overtime at £17 an hour; moving a one-bedroom home; the pay that keeps up with 3.6% inflation on £35,600; a £1,000 dividend beside £49,770 of other income; the loft tool at 24%.
