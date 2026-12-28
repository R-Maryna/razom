/** Довідники з тими самими slug, що й у supabase/migrations. Етап 4 читатиме їх із БД. */
export const categories = [
  { id: 'sport', name: 'Спорт', icon: '🏃' },
  { id: 'walk', name: 'Прогулянки', icon: '🌿' },
  { id: 'games', name: 'Ігри', icon: '♟' },
  { id: 'coffee', name: 'Кава', icon: '☕' },
  { id: 'culture', name: 'Культура', icon: '📚' },
  { id: 'creative', name: 'Творчість', icon: '🎨' },
  { id: 'pets', name: 'З тваринами', icon: '🐾' },
  { id: 'other', name: 'Інше', icon: '✨' },
] as const;

/** Щоб відкрити нове місто, увімкніть active (і в таблиці cities). */
export const cities = [
  { id: 'rivne', name: 'Рівне', active: true },
  { id: 'kyiv', name: 'Київ', active: false },
  { id: 'lviv', name: 'Львів', active: false },
  { id: 'lutsk', name: 'Луцьк', active: false },
] as const;

export const activeCities = cities.filter((city) => city.active);
export const defaultCity = activeCities[0]!;
export const findCategory = (id: string) => categories.find((c) => c.id === id);
export const cityName = (id: string) => cities.find((c) => c.id === id)?.name ?? '';
