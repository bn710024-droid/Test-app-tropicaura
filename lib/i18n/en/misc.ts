import type { Dict } from '../fr';

export const misc: Dict['misc'] = {
  inMonth: (month: string) => `in ${month}`,
  fromMonth: (month: string) => `from ${month}`,
  dateTime: (day: number, month: string, hh: string, mm: string) => `${day} ${month} · ${hh}:${mm}`,
  day: (day: number, month: string, year: number) => `${day} ${month} ${year}`,
  perKg: 'per kg',
  priceToConfirm: 'Price to be confirmed',
  containers: (n: number) => `${n} container${n === 1 ? '' : 's'}`,
  rulesStandard: (min: string) => `Minimum ${min} per product`,
  rulesModes: (air: string, sea: string) => `Air freight from ${air} · sea freight from ${sea}`,
  inRequest: 'Request',
  inCart: 'In basket',
  lines: (n: number) => `${n} lines`,
  store: {
    noAccount: 'No account matches on this device. Check what you entered, or create your account.',
    noSession: 'No account is signed in.',
    clash: 'This email address or number is already used by another account.',
    countryChanged: 'Your country has changed: your basket has been emptied and prices now reflect your new region.',
  },
};
