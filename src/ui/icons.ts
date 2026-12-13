const strokes = {
  arrow: '<path d="M3 12h17m-7-7 7 7-7 7"/>',
  external: '<path d="M5 19 19 5M6 5h13v13"/>',
  close: '<path d="m5 5 14 14m0-14L5 19"/>',
  plus: '<path d="M4 12h16M12 4v16"/>',
  menu: '<path d="M2 9h20M2 15h20"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v10a1 1 0 0 0 1 1h1"/>',
  check: '<path d="m3.5 12 5.5 5.5L21 5.5"/>',
  pause: '<path d="M9 5v14m6-14v14"/>',
  play: '<path d="M7 4v16l12-8z"/>',
  list: '<path d="M3 5h18M3 12h18M3 19h12"/>',
  pin: '<path d="M19.5 10c0 5-7.5 12-7.5 12s-7.5-7-7.5-12a7.5 7.5 0 1 1 15 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  book: '<path d="M12 6q-5-3-10-1v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>',
  sound: '<path d="M2 10v4m4-8v12M10 3v18m4-14v10m4-12v14m4-9v4"/>',
};
export function icon(name: keyof typeof strokes) {
  return `<svg aria-hidden="true" focusable="false" class="icon icon-${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${strokes[name]}</svg>`;
}

export const mark = `<svg class="monogram" fill="currentColor" aria-hidden="true" viewBox="0 0 65 50">
  <path d="M35 2.8v12h-1C32.5 7.2 28.5 3.5 21.3 3.5 12 3.5 7.5 12 7.5 21.7c0 10 4.8 17.2 13.8 17.2 3.2 0 6-.6 8.2-2.1v-10c0-3-.9-3.8-5.3-4.1v-1h15.2v1c-3.6.3-4.3 1-4.3 4v10.8c-4.3 2-9.2 3.2-14 3.2C8.7 40.7 1 32.9 1 21.9 1 9.2 10.1 1.8 21.2 1.8c6.9 0 9.4 2.4 11.1 2.4.8 0 1.3-.5 1.6-1.4Z"/>
  <path d="M34.8 10.6h14.9v1.1c-3.9.4-4.6 1-4.6 4.5v17.1c0 8.8 3.2 12.5 9.1 12.5 6.3 0 9.4-4.8 9.4-12.5V18c0-5.2-.8-5.8-5.3-6.3v-1.1h12.5v1.1c-4.2.5-4.9 1.1-4.9 6.3v15.3c0 9.6-4.4 14.7-13.2 14.7-8.6 0-13.2-4.1-13.2-13.8v-18c0-3.6-.6-4.2-4.7-4.5Z" transform="translate(-7 0)"/>
</svg>`;
export const star = `<svg viewBox="0 0 40 40" aria-hidden="true" class="star" fill="currentColor">
  <path d="m20 0 2.6 16.8 15.9 3.2-15.9 2.7L20 40l-2.6-17.3-15.9-2.7 15.9-3.2Z"/>
  <path d="m9 9 11 8 11-8-8 11 8 11-11-8-11 8 8-11Z" opacity=".8"/>
  <circle cx="20" cy="20" r="11.5" stroke="currentColor" fill="none" stroke-width=".75"/>
</svg>`;
export const ornament = `<div class="ornament" aria-hidden="true">${star}</div>`;
export const scrollArrow = `<svg class="scroll-arrow" aria-hidden="true" viewBox="0 0 28 44" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.25"><path d="M14 1v40m-9-9 9 9 9-9"/></svg>`;
