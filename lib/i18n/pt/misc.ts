import type { Dict } from '../fr';

export const misc: Dict['misc'] = {
  inMonth: (month: string) => `em ${month}`,
  fromMonth: (month: string) => `a partir de ${month}`,
  dateTime: (day: number, month: string, hh: string, mm: string) => `${day} de ${month} · ${hh}:${mm}`,
  day: (day: number, month: string, year: number) => `${day} de ${month} de ${year}`,
  perKg: 'o kg',
  priceToConfirm: 'Preço a confirmar',
  containers: (n: number) => `${n} contentor${n === 1 ? '' : 'es'}`,
  rulesStandard: (min: string) => `Mínimo de ${min} por produto`,
  rulesModes: (air: string, sea: string) => `Avião a partir de ${air} · navio a partir de ${sea}`,
  inRequest: 'Pedido de cotação',
  inCart: 'No cesto',
  lines: (n: number) => `${n} linhas`,
  store: {
    noAccount: 'Nenhuma conta corresponde neste dispositivo. Verifique os dados introduzidos ou crie a sua conta.',
    noSession: 'Nenhuma conta aberta.',
    clash: 'Este e-mail ou este número já é utilizado por outra conta.',
    countryChanged: 'O seu país mudou: o cesto foi esvaziado e os preços são agora os da sua nova zona.',
  },
};
