export interface Settlement {
  /** Код КАТОТТГ. Людям не показуємо. */
  id: string;
  name: string;
  type: 'city' | 'village' | 'settlement';
  region_name: string | null;
  district_name: string | null;
  community_name: string | null;
  /** Чи можна обрати: чинний у довіднику й не тимчасово окупований. */
  is_active: boolean;
  /** Чи працює тут сервіс; сервер перевіряє це сам. */
  is_launched: boolean;
}

/** Пілотне місто: типовий вибір каталогу. Той самий запис є в міграції settlements. */
export const PILOT: Settlement = {
  id: 'UA56060470010041018',
  name: 'Рівне',
  type: 'city',
  region_name: 'Рівненська область',
  district_name: 'Рівненський район',
  community_name: 'Рівненська громада',
  is_active: true,
  is_launched: true,
};

export const isSettlementId = (id: string) => /^UA\d{17}$/.test(id);

export const typeNames = { city: 'Місто', village: 'Село', settlement: 'Селище' } as const;

/** «Село · Волинська область · Ковельський район»; громаду додаємо, лише щоб розрізнити двійників. */
export const describeSettlement = (s: Settlement, withCommunity = false) =>
  [typeNames[s.type], s.region_name, s.district_name, withCommunity && s.community_name].filter(Boolean).join(' · ');
