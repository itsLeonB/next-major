export function isNonTextControl(character: string) {
  const code = character.charCodeAt(0);
  return (code < 32 && code !== 9 && code !== 10 && code !== 13) || code === 127;
}

export function cleanText(value: string) {
  return Array.from(value)
    .filter((character) => !isNonTextControl(character))
    .join('')
    .trim();
}
