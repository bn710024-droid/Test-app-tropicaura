import type { Dict } from '../fr';

export const misc: Dict['misc'] = {
  inMonth: (month: string) => `en ${month}`,
  fromMonth: (month: string) => `desde ${month}`,
  dateTime: (day: number, month: string, hh: string, mm: string) => `${day} de ${month} · ${hh}:${mm}`,
  day: (day: number, month: string, year: number) => `${day} de ${month} de ${year}`,
  perKg: 'el kg',
  priceToConfirm: 'Precio por confirmar',
  containers: (n: number) => `${n} contenedor${n === 1 ? '' : 'es'}`,
  rulesStandard: (min: string) => `Mínimo ${min} por producto`,
  rulesModes: (air: string, sea: string) => `Avión desde ${air} · barco desde ${sea}`,
  inRequest: 'Solicitud',
  inCart: 'En la cesta',
  lines: (n: number) => `${n} líneas`,
  store: {
    noAccount: 'Ninguna cuenta coincide en este dispositivo. Compruebe los datos o cree su cuenta.',
    noSession: 'No hay ninguna cuenta abierta.',
    clash: 'Este correo electrónico o este número ya lo utiliza otra cuenta.',
    countryChanged: 'Su país ha cambiado: se ha vaciado la cesta y los precios son ahora los de su nueva zona.',
  },
};
