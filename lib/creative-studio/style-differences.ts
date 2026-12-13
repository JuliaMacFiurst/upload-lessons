import { typographyFor, type CreativeProject } from './core';
export function hasLanguageStyleDifferences(project: CreativeProject) {
  return project.document.pages.some(page => page.elements.some(element => {
    if (element.kind !== 'text' || !element.typography || element.locked) return false;
    const signature = (locale: 'ru'|'en'|'he') => {
      const t = typographyFor(element, locale);
      return JSON.stringify([t.fontFamily,t.fontWeight,t.mode??'auto',t.fontPx,t.maxFontPx,t.minFontPx,t.color??'#202020',t.italic??false,t.lineHeight,t.letterSpacingPx,t.paddingPx,t.align]);
    };
    return signature('ru') !== signature('en') || signature('ru') !== signature('he');
  }));
}
