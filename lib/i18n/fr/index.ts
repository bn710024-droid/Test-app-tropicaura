/**
 * Dictionnaire français de l'application : la RÉFÉRENCE. Chaque autre langue a exactement la même forme
 * (mêmes clés, mêmes fonctions) : TypeScript refuse un dictionnaire incomplet.
 */
import { common } from './common';
import { auth } from './auth';
import { home } from './home';
import { product } from './product';
import { cart } from './cart';
import { checkout } from './checkout';
import { orders } from './orders';
import { videos } from './videos';
import { profile } from './profile';
import { pro } from './pro';
import { misc } from './misc';
import { shared } from './shared';

export const fr = { common, auth, home, product, cart, checkout, orders, videos, profile, pro, misc, shared };

type Widen<T> = T extends (...args: infer A) => string ? (...args: A) => string : T extends string ? string : { [K in keyof T]: Widen<T[K]> };
export type Dict = Widen<typeof fr>;
