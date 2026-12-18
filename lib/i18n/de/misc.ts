import type { Dict } from '../fr';

export const misc: Dict['misc'] = {
  inMonth: (month: string) => `im ${month}`,
  fromMonth: (month: string) => `ab ${month}`,
  dateTime: (day: number, month: string, hh: string, mm: string) => `${day}. ${month} · ${hh}:${mm}`,
  day: (day: number, month: string, year: number) => `${day}. ${month} ${year}`,
  perKg: 'pro kg',
  priceToConfirm: 'Preis noch offen',
  containers: (n: number) => `${n} Container`,
  rulesStandard: (min: string) => `Mindestens ${min} pro Produkt`,
  rulesModes: (air: string, sea: string) => `Luftfracht ab ${air} · Seefracht ab ${sea}`,
  inRequest: 'Anfrage',
  inCart: 'Im Warenkorb',
  lines: (n: number) => `${n} Positionen`,
  store: {
    noAccount: 'Auf diesem Gerät passt kein Konto zu Ihrer Eingabe. Prüfen Sie die Angaben oder erstellen Sie Ihr Konto.',
    noSession: 'Kein Konto geöffnet.',
    clash: 'Diese E-Mail-Adresse oder Nummer wird bereits von einem anderen Konto verwendet.',
    countryChanged: 'Ihr Land hat sich geändert: Ihr Warenkorb wurde geleert, es gelten jetzt die Preise Ihrer neuen Region.',
  },
};
