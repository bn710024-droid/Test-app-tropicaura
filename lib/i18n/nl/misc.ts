import type { Dict } from '../fr';

export const misc: Dict['misc'] = {
  inMonth: (month: string) => `in ${month}`,
  fromMonth: (month: string) => `vanaf ${month}`,
  dateTime: (day: number, month: string, hh: string, mm: string) => `${day} ${month} · ${hh}:${mm}`,
  day: (day: number, month: string, year: number) => `${day} ${month} ${year}`,
  perKg: 'per kg',
  priceToConfirm: 'Prijs nog te bevestigen',
  containers: (n: number) => `${n} container${n === 1 ? '' : 's'}`,
  rulesStandard: (min: string) => `Minimaal ${min} per product`,
  rulesModes: (air: string, sea: string) => `Luchtvracht vanaf ${air} · zeevracht vanaf ${sea}`,
  inRequest: 'Aanvraag',
  inCart: 'In winkelmand',
  lines: (n: number) => `${n} regels`,
  store: {
    noAccount: 'Er komt geen account overeen op dit apparaat. Controleer uw invoer of maak uw account aan.',
    noSession: 'Er is geen account geopend.',
    clash: 'Dit e-mailadres of nummer wordt al door een ander account gebruikt.',
    countryChanged: 'Uw land is gewijzigd: uw winkelmand is geleegd en de prijzen zijn nu die van uw nieuwe regio.',
  },
};
