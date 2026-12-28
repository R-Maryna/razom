/** Категорії з тими самими slug, що й у supabase/migrations. */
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

export const findCategory = (id: string) => categories.find((c) => c.id === id);
