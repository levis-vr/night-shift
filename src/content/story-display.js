// Present the signed story's day marker in ordinary language at the display boundary.
// The source text and timestamps remain the input to verification and puzzle calculations.
export function storyDisplay(value) {
  return String(value ?? '')
    .replace(/на D1 09:00\b/gu, 'на 9 утра')
    .replace(/([Вв]) D1 в (?=\d{2}:\d{2})/gu, '$1 ')
    .replace(/(Зарегистрирован|Сохранено) D1 (?=\d{2}:\d{2})/gu, '$1 в ')
    .replace(/\bD1\s+(?=\d{2}:\d{2})/gu, '')
    .replace(/\s+D1\b/gu, '');
}
