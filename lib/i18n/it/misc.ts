import type { Dict } from '../fr';

export const misc: Dict['misc'] = {
  inMonth: (month: string) => `a ${month}`,
  fromMonth: (month: string) => `da ${month}`,
  dateTime: (day: number, month: string, hh: string, mm: string) => `${day} ${month} · ${hh}:${mm}`,
  day: (day: number, month: string, year: number) => `${day} ${month} ${year}`,
  perKg: 'al kg',
  priceToConfirm: 'Prezzo da confermare',
  containers: (n: number) => `${n} container`,
  rulesStandard: (min: string) => `Minimo ${min} per prodotto`,
  rulesModes: (air: string, sea: string) => `Aereo da ${air} · nave da ${sea}`,
  inRequest: 'Richiesta',
  inCart: 'Nel carrello',
  lines: (n: number) => `${n} righe`,
  store: {
    noAccount: 'Nessun account corrisponde su questo dispositivo. Verifichi i dati inseriti o crei il Suo account.',
    noSession: 'Nessun account aperto.',
    clash: 'Questo indirizzo e-mail o questo numero è già utilizzato da un altro account.',
    countryChanged: 'Il Suo paese è cambiato: il carrello è stato svuotato e i prezzi ora sono quelli della Sua nuova zona.',
  },
};
