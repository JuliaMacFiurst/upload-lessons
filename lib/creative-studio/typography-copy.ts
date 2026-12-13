export const typographyCopy = {
  ru: {
    sync: 'Применять изменения ко всем языкам', apply: 'Применить оформление текущего языка ко всем языкам',
    scope: 'Область применения', layer: 'Выбранный текстовый слой', group: 'Выбранная группа',
    page: 'Текстовые слои текущей страницы', project: 'Текстовые слои всего проекта',
    replace: 'Индивидуальные языковые настройки оформления будут заменены. Тексты и направление письма сохранятся.',
    count: 'Слоёв к обновлению', spacing: 'Межбуквенный интервал', fallback: 'Вместо выбранного шрифта используется Arial для',
    hide: 'Скрыть группу', show: 'Показать группу',
  },
  en: {
    sync: 'Apply changes to all languages', apply: 'Apply current language styling to all languages',
    scope: 'Apply to', layer: 'Selected text layer', group: 'Selected group',
    page: 'Text layers on this page', project: 'Text layers in the project',
    replace: 'Individual language styling will be replaced. Text and writing direction will be preserved.',
    count: 'Layers to update', spacing: 'Letter spacing', fallback: 'Arial replaces the selected font for',
    hide: 'Hide group', show: 'Show group',
  },
  he: {
    sync: 'החלת שינויים בכל השפות', apply: 'החלת עיצוב השפה הנוכחית בכל השפות',
    scope: 'החלה על', layer: 'שכבת הטקסט שנבחרה', group: 'הקבוצה שנבחרה',
    page: 'שכבות הטקסט בעמוד הנוכחי', project: 'שכבות הטקסט בכל הפרויקט',
    replace: 'הגדרות העיצוב הייחודיות לכל שפה יוחלפו. הטקסט וכיוון הכתיבה יישמרו.',
    count: 'שכבות לעדכון', spacing: 'ריווח אותיות', fallback: 'גופן Arial מחליף את הגופן שנבחר בשפות',
    hide: 'הסתרת קבוצה', show: 'הצגת קבוצה',
  },
} as const;
