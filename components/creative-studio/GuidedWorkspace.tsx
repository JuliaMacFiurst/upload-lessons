import { useLayoutEffect, useRef, type ReactNode } from 'react';
import type { Locale } from '../../spikes/creative-studio-typography/src/contracts';
import type { PlacementStatus } from '../../lib/creative-studio/content-workflow';
import styles from '../../pages/admin/creative-studio/studio.module.css';

export const guidedSteps = ['content','artwork','placement','export'] as const;
export type GuidedStep = typeof guidedSteps[number];

export const guidedCopy = {
  ru: {
    steps:['Содержание','Художественное оформление','Размещение и проверка','Экспорт и публикация'],
    advanced:'Расширенный редактор', guided:'Рабочее пространство', next:['Импортировать JSON','Загрузить фон','Разместить следующий текст','Экспортировать композицию'],
    queue:'Тексты страницы', states:{ unplaced:'Осталось разместить', placed:'Готово', skipped:'Пропущено', 'needs-review':'Требует внимания', overflow:'Текст не помещается' },
    measure:'Проверить размеры текста', measuring:'Проверяем размеры…', pending:'Размеры ещё не проверены', stale:'Содержание или параметры изменились. Пересчитайте размеры.',
    measured:'Проверено текстов', unavailable:'Часть размеров не подтверждена. Проверьте текст и доступность шрифта.',
    overflow:'Текст не помещается в исследованные области', details:'Диагностика', empty:'На этой странице нет исходных текстов.',
    page:'Страница', pages:'Страниц', fields:'Текстов', changed:'Ранее размещённые тексты с изменениями', art:'Фон', artMissing:'Фон ещё не загружен',
    local:'Скачать файл', publish:'Подготовить публикацию', draft:'Сохранить черновик в Library', browse:'Выбрать медиа', issue:'Проверьте обязательные поля в очереди.',
    locked:'Слой заблокирован', conflict:'Проект был сохранён в другой вкладке. Откройте сохранённую версию или скачайте копию текущей работы.',
    latest:'Открыть сохранённую версию', backup:'Скачать копию',
  },
  en: {
    steps:['Content','Artwork','Placement and review','Export and publish'],
    advanced:'Advanced editor', guided:'Guided workspace', next:['Import JSON','Upload background','Place next text','Export composition'],
    queue:'Page text', states:{ unplaced:'To place', placed:'Ready', skipped:'Skipped', 'needs-review':'Needs attention', overflow:'Text does not fit' },
    measure:'Check text sizes', measuring:'Checking text sizes…', pending:'Text sizes have not been checked', stale:'Content or settings changed. Recheck text sizes.',
    measured:'Texts checked', unavailable:'Some measurements could not be verified. Check the text and font availability.',
    overflow:'Text does not fit the tested areas', details:'Diagnostics', empty:'This page has no source text.',
    page:'Page', pages:'Pages', fields:'Texts', changed:'Previously placed texts changed', art:'Background', artMissing:'No background uploaded',
    local:'Download file', publish:'Prepare publication', draft:'Save Library draft', browse:'Browse media', issue:'Check the required fields in the queue.',
    locked:'Layer locked', conflict:'The project was saved in another tab. Open the saved version or download a copy of your current work.',
    latest:'Open saved version', backup:'Download a copy',
  },
  he: {
    steps:['תוכן','עיצוב','מיקום ובדיקה','ייצוא ופרסום'],
    advanced:'עורך מתקדם', guided:'סביבת עבודה מודרכת', next:['ייבוא JSON','העלאת רקע','מיקום הטקסט הבא','ייצוא היצירה'],
    queue:'טקסטים בעמוד', states:{ unplaced:'ממתין למיקום', placed:'מוכן', skipped:'דולג', 'needs-review':'דורש בדיקה', overflow:'הטקסט אינו נכנס' },
    measure:'בדיקת מידות הטקסט', measuring:'בודק מידות…', pending:'המידות טרם נבדקו', stale:'התוכן או ההגדרות השתנו. יש לבדוק את המידות שוב.',
    measured:'טקסטים שנבדקו', unavailable:'חלק מהמדידות לא אומתו. יש לבדוק את הטקסט ואת זמינות הגופן.',
    overflow:'הטקסט אינו נכנס לאזורים שנבדקו', details:'אבחון', empty:'אין טקסט מקור בעמוד זה.',
    page:'עמוד', pages:'עמודים', fields:'טקסטים', changed:'טקסטים שכבר מוקמו והשתנו', art:'רקע', artMissing:'טרם הועלה רקע',
    local:'הורדת קובץ', publish:'הכנת פרסום', draft:'שמירת טיוטה בספרייה', browse:'בחירת מדיה', issue:'יש לבדוק את שדות החובה בתור.',
    locked:'השכבה נעולה', conflict:'הפרויקט נשמר בלשונית אחרת. אפשר לפתוח את הגרסה השמורה או להוריד עותק של העבודה הנוכחית.',
    latest:'פתיחת הגרסה השמורה', backup:'הורדת עותק',
  },
} as const;

export function GuidedNavigation({locale,step,onStep,onNext,nextDisabled}:{
  locale:Locale;step:GuidedStep;onStep:(step:GuidedStep)=>void;onNext:()=>void;nextDisabled:boolean;
}) {
  const copy=guidedCopy[locale];
  return <div className={styles.guidedNavigation}>
    <nav aria-label={copy.guided}>
      {guidedSteps.map((item,index)=><button key={item} type="button" aria-current={step===item?'step':undefined}
        onClick={()=>onStep(item)}>{copy.steps[index]}</button>)}
    </nav>
    <button type="button" data-testid="guided-next" className={styles.guidedPrimary} disabled={nextDisabled}
      onClick={onNext}>{copy.next[guidedSteps.indexOf(step)]}</button>
  </div>;
}

export function GuidedQueue({locale,contentLocale,items,activeId,onChoose,children,scrollKey,scrollPositions}:{
  locale:Locale;contentLocale:Locale;activeId?:string;
  items:Array<{id:string;text:string;status:PlacementStatus;details?:ReactNode}>;
  onChoose:(id:string)=>void;children:ReactNode;scrollKey:string;scrollPositions:Map<string,number>;
}) {
  const copy=guidedCopy[locale];
  const queue=useRef<HTMLElement>(null);
  useLayoutEffect(()=>{
    if(queue.current) queue.current.scrollTop=scrollPositions.get(scrollKey)??0;
  },[scrollKey,scrollPositions]);
  return <aside ref={queue} onScroll={event=>scrollPositions.set(scrollKey,event.currentTarget.scrollTop)} className={styles.guidedQueue} data-testid="guided-queue" aria-label={copy.queue}>
    {children}
    <h2>{copy.queue}</h2>
    {items.length===0&&<p>{copy.empty}</p>}
    <ol>
      {items.map(item=><li key={item.id} data-guided-field={item.id} data-status={item.status}>
        <button type="button" aria-current={item.id===activeId?'true':undefined} onClick={()=>onChoose(item.id)}>
          <span dir={contentLocale==='he'?'rtl':'ltr'}>{item.text}</span>
          <small>{copy.states[item.status]}</small>
        </button>
        {item.details}
      </li>)}
    </ol>
  </aside>;
}
