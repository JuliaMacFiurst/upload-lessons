import { GuidedNavigation, GuidedQueue, guidedCopy, type GuidedStep } from './GuidedWorkspace';
import { measureProjectCapacity } from '../../lib/creative-studio/cvc/capacity';
import { domMeasurement as measurement } from '../../lib/creative-studio/dom-measurement';
import {BulkTypography} from './BulkTypography';
import {selectTreeRows} from '../../lib/creative-studio/multi-selection';
import {acquireMedia,MissingSource,sourceLocations} from '../../lib/creative-studio/asset-session';
import {operationError,stageLabel,type OperationStage} from '../../lib/creative-studio/operation-diagnostics';
import {correctionCopy} from '../../lib/creative-studio/owner-corrections-copy';
import {inheritanceCopy} from '../../lib/creative-studio/inheritance-copy';
import {metadataErrors,suggestedTitles} from '../../lib/creative-studio/material-metadata';
import { useEffect, useMemo, useRef, useState, type DragEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { toBlob } from 'html-to-image';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { AdminTabs } from '../AdminTabs';
import { AdminLogout } from '../AdminLogout';
import { capabilities, authoredTypography, elementForLocale, isLayerVisible, projectWithHistory, createProject, applyCommand, dispatch, initialHistory, redo, resolveText, undo, uid, withLibraryDefaults, type Box, type Command, type CreativeProject, type SourceField, type Element, type History, type MediaSource, typographyFor } from '../../lib/creative-studio/core';
import { deleteProject, getAsset, listProjects, loadProject, putAsset, saveProject } from '../../lib/creative-studio/storage';
import { MAX_LOCAL_IMAGE_PIXELS, validateImageBytes } from '../../lib/creative-studio/media';
import { resolveTextLayout } from '../../spikes/creative-studio-typography/src/typography';
import type { DerivedLayoutResult, Locale, TextRegion, TypographyIntent } from '../../spikes/creative-studio-typography/src/contracts';
import { fixtureSearch } from '../../spikes/creative-studio-media/fixture.mjs';
import { normalizePage } from '../../spikes/creative-studio-media/contract.mjs';
import { createTransport } from '../../spikes/creative-studio-media/transport.mjs';
import { PublicationPage } from './PublicationPage';
import { projectPackage, importProjectPackage } from '../../lib/creative-studio/project-package';
import { dynamicPage, candidate, chooseCandidate, assertFinalFiles, type PublicationPlan } from '../../lib/creative-studio/publication-plan';
import { publicationMetadataSchema,draftMetadataSchema } from '../../lib/creative-studio/publication-request';
import { publishMinimal, PublicationFailure, type PublicationAttempt } from '../../lib/creative-studio/publication-client';
import { equivalentPublication } from '../../lib/creative-studio/publication-visual-check';
import type { PublicPage } from '../../lib/creative-studio/publication-contract';
import { apiJson,blobDataUrl } from '../../lib/creative-studio/server-client';
import { parseTextImport,parseContentImport,contentExample, textImportError } from '../../lib/creative-studio/import-text';
import { shouldOfferBackgroundResize } from '../../lib/creative-studio/background-sizing';
import { resizeBox, containRotation, type ResizeHandle } from '../../lib/creative-studio/transforms';
import { studioFonts, supportsLocale,resolveFont,setFontAvailability } from '../../lib/creative-studio/fonts';
import { WorkspacePanel } from './WorkspacePanel';
import { JsonContentEditor } from './JsonContentEditor';
import { contentJson, fieldPlacement, pageFields, placementStatus, publicationPlacementProblems, reconcileContent } from '../../lib/creative-studio/content-workflow';
import { localWorkflowCopy } from '../../lib/creative-studio/local-workflow-copy';
import { workflowCopy } from '../../lib/creative-studio/workflow-copy';
import { convertRaster, downloadBlob, rasterPdf } from '../../lib/creative-studio/export-files';
import JSZip from 'jszip';
import { decodeGif, loadVideo, seekVideo } from '../../lib/creative-studio/animated-source';
import { encodeGif, recordWebm, webmMime } from '../../lib/creative-studio/animation';
import { fitLasso, type Point } from '../../lib/creative-studio/lasso-geometry';
import { downloadName, visibleAnimation, newTypography, layerTree, textFitFailures } from '../../lib/creative-studio/owner-workflow';
import { ownerCopy } from '../../lib/creative-studio/owner-copy';
import { TextColor } from './TextColor';
import { typographyChanges, typographyDelta, type TypographyTarget } from '../../lib/creative-studio/multilingual-typography';
import { typographyCopy } from '../../lib/creative-studio/typography-copy';
import { StudioTooltips } from './StudioTooltips';
import { workspaceCopy } from '../../lib/creative-studio/workspace-copy';
import styles from '../../pages/admin/creative-studio/studio.module.css';

const copy = {
  ru: { fitImage:'Подстроить холст под размер изображения {size}? Изменение затронет все страницы проекта.',background:'Фон',setBackground:'Сделать фоном',clearBackground:'Преобразовать в обычный слой',replaceBackground:'Заменить текущий фон?',width:'Ширина, px',height:'Высота, px',ratios:'Пропорции',custom:'Пользовательский',apply:'Применить',importJson:'Импорт JSON',checkJson:'Проверить',confirmImport:'Импортировать',resizeWarning:'Изменение размера холста затронет все страницы проекта. Продолжить?',invalidSize:'Недопустимые размеры холста', title:'Творческая студия',publish:'Опубликовать',unpublish:'Снять с публикации',new:'Новый',save:'Сохранить',open:'Открыть',remove:'Удалить проект',page:'Добавить страницу',duplicatePage:'Дублировать страницу',deletePage:'Удалить страницу',image:'Загрузить изображение',text:'Текст',lasso:'Лассо',media:'Добавить медиа',undo:'Отменить',redo:'Повторить',preview:'Предпросмотр',export:'Экспорт PNG',layers:'Слои и страницы',properties:'Свойства',source:'Исходный текст',local:'Только здесь',overflow:'Текст не помещается: экспорт недоступен',saved:'Сохранено',dirty:'Не сохранено',duplicate:'Дублировать',delete:'Удалить',font:'Шрифт',size:'Макс. размер',rotation:'Поворот',flow:'Связанные области',addFlow:'Добавить область',removeFlow:'Удалить область',format:'Размер холста',search:'Поиск',select:'Выбрать',close:'Закрыть',upload:'Свой файл',blocked:'GIF добавляется как статичный кадр. Видео доступно для предпросмотра',empty:'Ничего не найдено',more:'Ещё',zoom:'Масштаб',fit:'Вписать',lock:'Блокировка',visible:'Видимость',binding:'Поле текста',imageError:'Изображение повреждено или превышает 5 МБ', loading:'Загрузка…', error:'Ошибка', all:'Все', images:'Изображения', gifs:'GIF', videos:'Видео', stickers:'Стикеры' },
  en: { fitImage:'Resize the canvas to the image dimensions {size}? This affects every page in the project.',background:'Background',setBackground:'Make background',clearBackground:'Convert to layer',replaceBackground:'Replace the current background?',width:'Width, px',height:'Height, px',ratios:'Presets',custom:'Custom',apply:'Apply',importJson:'Import JSON',checkJson:'Check',confirmImport:'Import',resizeWarning:'Canvas size changes affect every page. Continue?',invalidSize:'Invalid canvas dimensions', title:'Creative Studio',publish:'Publish',unpublish:'Unpublish',new:'New',save:'Save',open:'Open',remove:'Delete project',page:'Add page',duplicatePage:'Duplicate page',deletePage:'Delete page',image:'Upload image',text:'Text',lasso:'Lasso',media:'Add media',undo:'Undo',redo:'Redo',preview:'Preview',export:'Export PNG',layers:'Layers and pages',properties:'Properties',source:'Source text',local:'Only here',overflow:'Text does not fit: export unavailable',saved:'Saved',dirty:'Unsaved',duplicate:'Duplicate',delete:'Delete',font:'Font',size:'Max size',rotation:'Rotation',flow:'Linked areas',addFlow:'Add area',removeFlow:'Remove area',format:'Canvas size',search:'Search',select:'Select',close:'Close',upload:'Your file',blocked:'GIFs are added as still frames. Video is available for preview',empty:'No results',more:'More',zoom:'Zoom',fit:'Fit',lock:'Lock',visible:'Visible',binding:'Text field',imageError:'Image is broken or exceeds 5 MB', loading:'Loading…', error:'Error', all:'All', images:'Images', gifs:'GIF', videos:'Video', stickers:'Stickers' },
  he: { fitImage:'להתאים את המשטח למידות התמונה {size}? השינוי ישפיע על כל עמודי הפרויקט.',background:'רקע',setBackground:'הגדרה כרקע',clearBackground:'המרה לשכבה רגילה',replaceBackground:'להחליף את הרקע הנוכחי?',width:'רוחב, פיקסלים',height:'גובה, פיקסלים',ratios:'תבניות',custom:'מותאם אישית',apply:'החל',importJson:'ייבוא JSON',checkJson:'בדיקה',confirmImport:'ייבוא',resizeWarning:'שינוי גודל המשטח ישפיע על כל העמודים. להמשיך?',invalidSize:'מידות המשטח אינן תקינות', title:'סטודיו יצירה',publish:'פרסום',unpublish:'ביטול פרסום',new:'חדש',save:'שמירה',open:'פתיחה',remove:'מחיקת פרויקט',page:'הוספת עמוד',duplicatePage:'שכפול עמוד',deletePage:'מחיקת עמוד',image:'העלאת תמונה',text:'טקסט',lasso:'לאסו',media:'הוספת מדיה',undo:'ביטול',redo:'ביצוע חוזר',preview:'תצוגה מקדימה',export:'ייצוא PNG',layers:'שכבות ועמודים',properties:'מאפיינים',source:'טקסט מקור',local:'רק כאן',overflow:'הטקסט אינו מתאים: הייצוא חסום',saved:'נשמר',dirty:'לא נשמר',duplicate:'שכפול',delete:'מחיקה',font:'גופן',size:'גודל מרבי',rotation:'סיבוב',flow:'אזורים מקושרים',addFlow:'הוספת אזור',removeFlow:'הסרת אזור',format:'גודל משטח',search:'חיפוש',select:'בחירה',close:'סגירה',upload:'קובץ משלך',blocked:'GIF נוסף כתמונה קבועה. וידאו זמין לתצוגה מקדימה',empty:'לא נמצאו תוצאות',more:'עוד',zoom:'זום',fit:'התאמה',lock:'נעילה',visible:'גלוי',binding:'שדה טקסט',imageError:'התמונה פגומה או גדולה מ־5 MB', loading:'טוען…', error:'שגיאה', all:'הכול', images:'תמונות', gifs:'GIF', videos:'וידאו', stickers:'מדבקות' }
} as const;
const failureMessages={ru:{conflict:'Проект изменён в другой вкладке. Откройте сохранённую версию перед повторным сохранением.',invalid:'Недопустимое положение или форма элемента.',generic:'Не удалось выполнить действие. Повторите попытку.'},en:{conflict:'This project changed in another tab. Reopen the saved version before saving again.',invalid:'Element position or shape is invalid.',generic:'The action failed. Please try again.'},he:{conflict:'הפרויקט השתנה בלשונית אחרת. יש לפתוח מחדש את הגרסה השמורה לפני שמירה חוזרת.',invalid:'המיקום או הצורה של הרכיב אינם תקינים.',generic:'הפעולה נכשלה. יש לנסות שוב.'}} as const;
const toolCopy={"ru":{"group":"Группа","groupAction":"Сгруппировать","ungroup":"Разгруппировать","name":"Название","auto":"Автоподгонка","manual":"Вручную","direction":"Направление","fallback":"Для этого языка используется запасной шрифт","lineHeight":"Межстрочный интервал","color":"Цвет","italic":"Курсив","partial":"Некоторые источники недоступны","retry":"Повторить поиск"},"en":{"group":"Group","groupAction":"Group","ungroup":"Ungroup","name":"Name","auto":"Auto Fit","manual":"Manual","direction":"Direction","fallback":"Fallback font is used for this language","lineHeight":"Line height","color":"Color","italic":"Italic","partial":"Some sources are unavailable","retry":"Retry search"},"he":{"group":"קבוצה","groupAction":"קיבוץ","ungroup":"פירוק קבוצה","name":"שם","auto":"התאמה אוטומטית","manual":"ידני","direction":"כיוון","fallback":"גופן חלופי משמש לשפה זו","lineHeight":"מרווח שורות","color":"צבע","italic":"נטוי","partial":"חלק מהמקורות אינם זמינים","retry":"ניסיון נוסף"}} as const;
const libraryCopy={ru:{server:'Сервер',slug:'Адрес материала',category:'Категория',title:'Заголовок',description:'Описание',rights:'Права не подтверждены — только предпросмотр'},en:{server:'Server',slug:'Material address',category:'Category',title:'Title',description:'Description',rights:'Rights unverified — preview only'},he:{server:'שרת',slug:'כתובת הפרסום',category:'קטגוריה',title:'כותרת',description:'תיאור',rights:'הזכויות לא אומתו — תצוגה מקדימה בלבד'}} as const;
const typography: TypographyIntent = { fontFamily:'Arial, sans-serif',fontWeight:400,minFontPx:18,maxFontPx:42,lineHeight:1.24,letterSpacingPx:0,paddingPx:8,align:'start' };
const defaultRegion = (id:string, lasso:boolean):TextRegion => lasso ? {id,geometry:{kind:'lasso',polygon:[{x:0,y:0},{x:1,y:0},{x:1,y:1},{x:.6,y:1},{x:.6,y:.55},{x:.4,y:.55},{x:.4,y:1},{x:0,y:1}],flowBoxes:[{id:uid(),order:0,box:{x:.02,y:.02,width:.36,height:.96}},{id:uid(),order:1,box:{x:.62,y:.02,width:.36,height:.96}}]}} : {id,geometry:{kind:'rect',outline:{x:0,y:0,width:1,height:1},flowBoxes:[{id:uid(),order:0,box:{x:0,y:0,width:1,height:1}}]}};
// html-to-image 1.11 floors computed font sizes. Keep authored inline sizes so export and public text match preview.
const captureStyleProperties=()=>Array.from(getComputedStyle(document.documentElement)).filter(property=>property!=='font-size');
const limit = (n:number,min:number,max:number) => Math.min(max,Math.max(min,n));
type Fixture = { id:string; kind:'image'|'sticker'|'gif'|'video'; name:string; color:string; provider?:string; sourceUrl?:string; previewUrl?:string; author?:string; sourcePage?:string; rights?:'unknown'|'verified'|'restricted' };
type NormalizedFixturePage = { items:Array<{provider:string;providerId:string;mediaType:Fixture['kind'];sourceUrl?:string;previewUrl?:string;attribution?:{author?:string;sourcePage?:string};rights?:{verificationStatus:'unknown'|'verified'|'restricted'}}>;hasMore:boolean };
const fixtures:Fixture[] = [{id:'sun',kind:'image',name:'Sun / Солнце / שמש',color:'#ffc869'},{id:'star',kind:'sticker',name:'Star / Звезда / כוכב',color:'#f8a9bc'},{id:'motion',kind:'gif',name:'Animated GIF',color:'#afa'},{id:'clip',kind:'video',name:'Video preview',color:'#aaa'}];
const fixtureIdMap:Record<string,string>={'local-image':'sun','local-gif':'motion','local-video':'clip','local-sticker':'star'};
function fixtureBlob(item:Fixture):Promise<Blob>{return new Promise((resolve,reject)=>{const canvas=document.createElement('canvas');canvas.width=400;canvas.height=300;const ctx=canvas.getContext('2d');if(!ctx){reject(Error('Canvas unavailable'));return}ctx.fillStyle=item.color;ctx.fillRect(0,0,400,300);ctx.fillStyle='#225f55';ctx.font='bold 48px Arial';ctx.textAlign='center';ctx.fillText(item.id.toUpperCase(),200,165);canvas.toBlob(blob=>blob?resolve(blob):reject(Error('PNG unavailable')),'image/png')})}

export default function StudioEditor({ownerId,mediaMode='live',initialWorkspace='guided'}:{ownerId:string;mediaMode?:'live'|'fixture';initialWorkspace?:'guided'|'advanced'}){
  const [guided,setGuided]=useState(initialWorkspace==='guided');
  const [step,setStep]=useState<GuidedStep>('content');
  const [guideFormat,setGuideFormat]=useState(false);
  const [importChanges,setImportChanges]=useState<number>();
  const [saveConflict,setSaveConflict]=useState(false);
  const [capacityBusy,setCapacityBusy]=useState(false);
  const [capacityError,setCapacityError]=useState(false);
  const [capacity,setCapacity]=useState<{key:string;report:Awaited<ReturnType<typeof measureProjectCapacity>>}>();
  const backgroundInput=useRef<HTMLInputElement>(null);
  const guidedQueueScroll=useRef(new Map<string,number>());
  const [history,setHistory]=useState<History>(()=>initialHistory(createProject(ownerId)));
  const [interfaceLocale, setInterfaceLocale] = useState<Locale>('ru');
  const [styleSource, setStyleSource] = useState<Locale>('ru');
  const [styleOffer, setStyleOffer] = useState(false);
  const offeredProjects = useRef(new Set<string>());
  useEffect(() => {
    const saved = localStorage.getItem('creative-studio-interface-locale');
    if (saved === 'ru' || saved === 'en' || saved === 'he') setInterfaceLocale(saved);
  }, []);
  function changeInterfaceLocale(value: Locale) {
    setInterfaceLocale(value);
    localStorage.setItem('creative-studio-interface-locale', value);
  }
  const [locale,setLocale]=useState<Locale>('ru');
  const [activePage,setActivePage]=useState('');
  const [selected,setSelected]=useState('');
  const [selection,setSelection]=useState<string[]>([]);
  const [collapsed,setCollapsed]=useState<string[]>([]);
  const clipboard=useRef<{projectId:string;elements:Element[];fields:CreativeProject['sourceContent']['fields']}|null>(null);
  const [savedSnapshot,setSavedSnapshot]=useState('');
  const [baseRevision,setBaseRevision]=useState<number|null>(null);
  const [projects,setProjects]=useState<CreativeProject[]>([]);
  const [serverProjects,setServerProjects]=useState<Array<{id:string;storyId:string;title:string;status:string}>>([]);
  const [savingServer,setSavingServer]=useState(false);
  const [publishing,setPublishing]=useState(false);
  const [publishedSlug,setPublishedSlug]=useState('');
  const [assets,setAssets]=useState<Record<string,string>>({});
  const [error,setError]=useState('');
  const [missingAssets,setMissingAssets]=useState<string[]>([]);
  const operationStage=useRef<OperationStage>('sources');
  const [ready,setReady]=useState(false);
  const [canvasWidth,setCanvasWidth]=useState(390);
  const [zoom,setZoom]=useState(1);
  const [sizeWidth,setSizeWidth]=useState('900');
  const [sizeHeight,setSizeHeight]=useState('1350');
  const [fontSizeDraft,setFontSizeDraft]=useState('42');
  const [jsonOpen,setJsonOpen]=useState(false);
  const [jsonInput,setJsonInput]=useState('');
  const [jsonError,setJsonError]=useState('');
  const [jsonItems,setJsonItems]=useState<ReturnType<typeof parseTextImport>|null>(null);
  const [profile,setProfile]=useState<'library'|'pinterest'>('library');
  const [preview,setPreview]=useState(false);
  const [mediaOpen,setMediaOpen]=useState(false);
  const [scope,setScope]=useState<'source'|'local'>('source');
  const [theme,setTheme]=useState<'dark'|'light'>('dark');
  useEffect(()=>{const value=localStorage.getItem('creative-studio-theme');if(value==='light'||value==='dark')setTheme(value)},[]);
  function toggleTheme(){const next=theme==='dark'?'light':'dark';setTheme(next);localStorage.setItem('creative-studio-theme',next)}
  const canvasRef=useRef<HTMLDivElement>(null);
  const stageRef=useRef<HTMLElement>(null);
  const [fitWidth,setFitWidth]=useState(390);
  const urls=useRef<string[]>([]);
  const project=history.present;
  const guide=guidedCopy[interfaceLocale];
  const pageNumber=project.document.pages.findIndex(item=>item.id===activePage)+1 || 1;
  const capacityKey=useMemo(()=>JSON.stringify({
    projectId:project.id,source:project.sourceContent,semantics:project.cvcFoundation,defaults:project.typographyDefaults,
    pages:project.document.pages.map(({id,width,height,elements})=>({id,width,height,
      texts:elements.filter(item=>item.kind==='text').map(({id,fieldId,typography,localeTypography,styleInheritance,languageStyles})=>
        ({id,fieldId,typography,localeTypography,styleInheritance,languageStyles}))})),
  }),[project]);
  const rawPage=project.document.pages.find(p=>p.id===activePage)??project.document.pages[0];
  const page=useMemo(()=>({...rawPage,elements:rawPage.elements.map(e=>elementForLocale(e,locale))}),[rawPage,locale]);
  const rawElement=page.elements.find(e=>e.id===selected);
  const element=rawElement?.typography?{...rawElement,typography:typographyFor(rawElement,locale,resolveText(project,rawElement,locale))}:rawElement;
  const selectedGroup=page.groups?.find(g=>g.elementIds.includes(selected));
  const activeFontSize=element?.typography?(element.typography.mode==='manual'?element.typography.fontPx??element.typography.maxFontPx:element.typography.maxFontPx):null;
  useEffect(()=>{if(activeFontSize!==null)setFontSizeDraft(String(activeFontSize))},[selected,locale,activeFontSize]);
  const [mobilePanel,setMobilePanel]=useState<'layers'|'properties'|null>(null);
  const t=copy[interfaceLocale];
  const wc=workspaceCopy[interfaceLocale];
  const ic=inheritanceCopy[interfaceLocale];
  const cc=correctionCopy[interfaceLocale];
  function diagnose(e:unknown,stage:OperationStage=operationStage.current){if(e instanceof MissingSource){operationError('sources',e,interfaceLocale);setMissingAssets(ids=>[...new Set([...ids,e.assetId])]);return `${cc.missing}: ${e.project.assets[e.assetId]?.name??e.assetId} · ${sourceLocations(e.project,e.assetId).map(v=>`${cc.page} ${v.page} · ${cc.layer} ${v.layer}`).join('; ')}. ${cc.repairHelp}`}return operationError(stage,e,interfaceLocale)}
  function replaceAssetUrls(next:Record<string,string>){const previous=urls.current;urls.current=Object.values(next).filter(url=>url.startsWith('blob:'));setAssets(next);requestAnimationFrame(()=>previous.filter(url=>!Object.values(next).includes(url)).forEach(URL.revokeObjectURL))}
  async function refreshSources(){const next:Record<string,string>={};try{for(const id of Object.keys(project.assets)){const blob=await getAsset(id);if(!blob)throw new MissingSource(id,project);next[id]=URL.createObjectURL(blob)}flushSync(()=>replaceAssetUrls(next));setMissingAssets([])}catch(e){Object.values(next).forEach(URL.revokeObjectURL);throw e}}
  async function repairSource(id:string,file:File){try{const expected=project.assets[id];await validateImageBytes(new Blob([await file.arrayBuffer()],{type:file.type||expected.mime}));if(expected.mime!==file.type&&file.type)throw Error('Source format mismatch');const url=URL.createObjectURL(new Blob([await file.arrayBuffer()],{type:expected.mime}));try{if(expected.mediaType==='video'){const video=await loadVideo(url);if(!video.videoWidth||video.videoWidth*video.videoHeight>MAX_LOCAL_IMAGE_PIXELS)throw Error('Invalid media dimensions');video.removeAttribute('src');video.load()}else{const image=new Image();image.src=url;await image.decode();if(!image.naturalWidth||image.naturalWidth*image.naturalHeight>MAX_LOCAL_IMAGE_PIXELS)throw Error('Invalid media dimensions')}await putAsset(id,new Blob([await file.arrayBuffer()],{type:expected.mime}));replaceAssetUrls({...assets,[id]:url});setMissingAssets(ids=>ids.filter(value=>value!==id));setError('');setNotice(cc.repaired)}catch(e){URL.revokeObjectURL(url);throw e}}catch(e){setError(diagnose(e,'sources'))}}
  const dirty=savedSnapshot?JSON.stringify(project)!==savedSnapshot:project.revision>0;
  const hasPublishedReceipt=Boolean(project.publication&&['exported','published'].includes(project.publication.status));
  const hasAnimation=visibleAnimation(project,project.document.pages);
  const w=workflowCopy[interfaceLocale];
  const v31=localWorkflowCopy[interfaceLocale];
  const [dialog,setDialog]=useState<'new'|'save'|'publish'|'delete'|'export'|'queue'|'manage'|'removeLayers'|'languages'|'copyStyle'|null>(null);
  const [notice,setNotice]=useState('');
  const [placing,setPlacing]=useState(false),[fieldIndex,setFieldIndex]=useState(0);
  const [requestedField,setRequestedField]=useState<string>();
  const [drawBox,setDrawBox]=useState<Box|null>(null);
  const [drawPoints,setDrawPoints]=useState<Point[]>([]);
  const [placementBusy,setPlacementBusy]=useState(false);
  const placementContext=useRef({project,pageId:page.id,placing,locale});placementContext.current={project,pageId:page.id,placing,locale};
  const [groupId,setGroupId]=useState('');
  const o=ownerCopy[interfaceLocale];
  const [staticConfirmed,setStaticConfirmed]=useState(false);
  useEffect(()=>{const close=(event:Event)=>{const target=event.target as HTMLElement;document.querySelectorAll<HTMLDetailsElement>('details[name=studio-menu][open]').forEach(menu=>{if(event.type==='keydown'||!menu.contains(target))menu.open=false})};const key=(event:KeyboardEvent)=>{if(event.key==='Escape'&&document.querySelector('details[name=studio-menu][open]')){event.preventDefault();event.stopImmediatePropagation();close(event)}};document.addEventListener('pointerdown',close);document.addEventListener('keydown',key,true);return()=>{document.removeEventListener('pointerdown',close);document.removeEventListener('keydown',key,true)}},[]);
  const [publicationPlan,setPublicationPlan]=useState<PublicationPlan|null>(null),[preparing,setPreparing]=useState(false),[publicationFrame,setPublicationFrame]=useState(0);
  const [publicationProgress,setPublicationProgress]=useState('');
  const publicationAttempt=useRef<PublicationAttempt|undefined>(undefined);
  useEffect(()=>{publicationAttempt.current=project.publicationDraft},[project.id,project.publicationDraft]);
  useEffect(()=>setPublicationPlan(null),[project,publicationFrame]);
  const [captureReady,setCaptureReady]=useState(false);
  const [captureLayer,setCaptureLayer]=useState<string>();
  const [exportFormat,setExportFormat]=useState('png'),[exportAll,setExportAll]=useState(false),[exporting,setExporting]=useState(false);
  useEffect(()=>setStaticConfirmed(false),[exportFormat,exportAll,project,locale]);
  const [panels,setPanels]=useState({layers:true,properties:true}),[panelReset,setPanelReset]=useState(0);
  const [pendingOpen,setPendingOpen]=useState<(()=>void)|null>(null);
  function guardOpen(action:()=>void){if(dirty){setPendingOpen(()=>action);setDialog('new')}else action()}
  function resetPanels(){setPanels({layers:true,properties:true});setPanelReset(i=>i+1);setMobilePanel(null)}
  function togglePanel(id:'layers'|'properties'){const visible=!panels[id];setPanels(p=>({...p,[id]:visible}));setMobilePanel(id);try{const key=`creative-studio-panel-${id}`,saved=JSON.parse(localStorage.getItem(key)??'null');if(saved)localStorage.setItem(key,JSON.stringify({...saved,closed:!visible}))}catch{}}
  useEffect(()=>{
    if(!dialog&&!jsonOpen&&!mediaOpen)return;
    const previous=document.activeElement as HTMLElement|null,node=document.querySelector<HTMLElement>('[role=dialog]');
    node?.querySelector<HTMLElement>('input,textarea,select,button')?.focus();
    const keydown=(event:KeyboardEvent)=>{if(event.key!=='Tab'||!node)return;const controls=[...node.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),textarea,select,a[href]')].filter(el=>el.getClientRects().length);const first=controls[0],last=controls.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus()}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus()}};
    document.addEventListener('keydown',keydown);return()=>{document.removeEventListener('keydown',keydown);previous?.focus()};
  },[dialog,jsonOpen,mediaOpen]);
  const tc = {...typographyCopy[interfaceLocale],apply:project.inheritanceVersion?(interfaceLocale==='ru'?'Восстановить наследование RU':interfaceLocale==='he'?'שחזור ירושה מ־RU':'Restore RU inheritance'):typographyCopy[interfaceLocale].apply};
  const [styleScope, setStyleScope] = useState<'layer'|'group'|'page'|'project'>('page');
  const [workflowWarning, setWorkflowWarning] = useState('');
  const [styleAffected, setStyleAffected] = useState<string[]>([]);
  useEffect(() => { setStyleAffected([]); }, [project.id]);

  const [storageInfo,setStorageInfo]=useState<{bucket:string|null;dashboardUrl:string|null;publicSiteUrl?:string}>({bucket:null,dashboardUrl:null});
  useEffect(()=>{void apiJson<{bucket:string|null;dashboardUrl:string|null;publicSiteUrl?:string}>('/api/admin/creative-studio/storage-info').then(setStorageInfo).catch(()=>{})},[]);
  const [fontsReady,setFontsReady]=useState(false);const [fontEpoch,setFontEpoch]=useState(0);
  const fitIssues = useMemo(() => {
    void fontEpoch; // Availability changes require remeasurement even when the document is unchanged.
    if (!ready || !fontsReady) return [];
    return project.document.pages.flatMap((target, index) => target.elements.flatMap(element => {
      if (element.kind !== 'text' || !element.region || !element.typography) return [];
      const languages = textFitFailures(project, element, target, measurement);
      return languages.length ? [{ element, page: index + 1, languages, visible: isLayerVisible(target, element) }] : [];
    }));
  }, [project, ready, fontsReady, fontEpoch]);
  const failedElementIds = fitIssues.map(issue => issue.element.id);
  const capacityInput=capacityKey+':'+fontEpoch;
  const capacityCurrent=capacity?.key===capacityInput;
  async function checkGuidedCapacity(){
    if(capacityBusy||!project.sourceContent.fields.length)return;
    setCapacityBusy(true);setCapacityError(false);
    try{
      const report=await measureProjectCapacity(project);
      setCapacity({key:capacityInput,report});
    }catch{setCapacityError(true)}finally{setCapacityBusy(false)}
  }

  const fields=pageFields(project,page.id),currentField=fields[Math.min(fieldIndex,Math.max(0,fields.length-1))];

  const pending=fields.filter(f=>placementStatus(project,f,failedElementIds)!=='placed');
  const actionable=fields.filter(field=>!['placed','skipped'].includes(placementStatus(project,field,failedElementIds)));
  const activeField=placing?currentField?.id:rawElement?.fieldId;
  useEffect(()=>{setFieldIndex(0);setDrawBox(null)},[page.id]);
  useEffect(()=>{if(!requestedField)return;const index=pageFields(project,page.id).findIndex(f=>f.id===requestedField);if(index>=0){setFieldIndex(index);setRequestedField(undefined)}},[requestedField,project,page.id]);
  useEffect(()=>{if(!jsonOpen)return;try{setJsonItems(parseTextImport(jsonInput));setJsonError('')}catch(e){setJsonItems(null);setJsonError(textImportError(e,interfaceLocale))}},[jsonInput,jsonOpen,interfaceLocale]);
  useEffect(()=>{const handler=(event:BeforeUnloadEvent)=>{if(dirty){event.preventDefault();event.returnValue=''}};window.addEventListener('beforeunload',handler);return()=>window.removeEventListener('beforeunload',handler)},[dirty]);
  function editJson(){setJsonInput(project.sourceContent.fields.length?contentJson(project):'{"items":[{"type":"title","ru":"Заголовок","en":"Title","he":"כותרת"}]}');setJsonOpen(true)}
  function startPlacement(){setSelected('');setPlacing(true);setFieldIndex(Math.max(0,fields.findIndex(f=>placementStatus(project,f,failedElementIds)==='unplaced')))}
  function finishPlacement(){setPlacing(false);if(!guided&&pending.length){setWorkflowWarning(w.unfinished);if(!guided)setDialog('queue')}}
  function inheritedTypography(language: Locale, base: TypographyIntent) {
    if(!project.inheritanceVersion)return newTypography(project,language,base);
    return {...base,...project.typographyDefaults?.ru};
  }
  function drawPlacement(event:ReactPointerEvent){
    if(!placing||placementBusy||!currentField||!canvasRef.current||event.button!==0)return;event.preventDefault();event.stopPropagation();
    const canvas=canvasRef.current,pointerId=event.pointerId;canvas.setPointerCapture(pointerId);
    const point=(e:{clientX:number;clientY:number})=>{const rect=canvas.getBoundingClientRect();return {x:limit((e.clientX-rect.left)/rect.width,0,1),y:limit((e.clientY-rect.top)/rect.height,0,1)}};
    const points=[point(event)];setDrawPoints([...points]);
    const move=(e:PointerEvent)=>{if(e.pointerId!==pointerId)return;const p=point(e);if(Math.hypot((p.x-points.at(-1)!.x)*page.width,(p.y-points.at(-1)!.y)*page.height)>2){points.push(p);setDrawPoints([...points])}};
    const clean=()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',end);window.removeEventListener('pointercancel',cancel);if(canvas.hasPointerCapture(pointerId))canvas.releasePointerCapture(pointerId);setDrawPoints([]);setDrawBox(null)};
    const cancel=()=>clean();
    const end=async(e:PointerEvent)=>{if(e.pointerId!==pointerId)return;move(e);clean();setPlacementBusy(true);
      try{const placement=fitLasso(points,page.width,page.height),existing=page.elements.find(e=>e.fieldId===currentField.id),misplaced=fieldPlacement(project,currentField).misplaced,from=misplaced.length===1?misplaced[0]:undefined,id=existing?.id??from?.element.id??uid();if(existing?.locked||from?.element.locked)throw Error(o.locked);
        const el:Element={...existing,id,kind:'text',box:placement.box,rotation:placement.rotation,placementContour:placement.contour,visible:true,locked:false,z:existing?.z??Math.max(-1,...page.elements.map(e=>e.z))+1,fieldId:currentField.id,region:defaultRegion(id,false),typography:existing?.typography??inheritedTypography(locale,{...typography,maxFontPx:currentField.textType==='title'?120:64}),localeTypography:existing?.localeTypography??Object.fromEntries((['ru','en','he'] as Locale[]).map(l=>[l,inheritedTypography(l,{...typography,maxFontPx:currentField.textType==='title'?120:64})]))};
        const relocate:Command|undefined=from&&!existing?{type:'MoveTextToAssignedPage',pageId:from.page.id,elementId:id,placement:{box:placement.box,rotation:placement.rotation,placementContour:placement.contour}}:undefined;
        if(misplaced.length>1&&!existing)throw Error(o.invalid);
        const candidate=relocate?applyCommand(project,relocate):project;
        const target=candidate.document.pages.find(item=>item.id===page.id)!;
        const fitted=relocate?target.elements.find(item=>item.id===id)!:el;
        await loadTextFonts([fitted]);const context=placementContext.current;if(context.project!==project||context.pageId!==page.id||!context.placing||context.locale!==locale)return;const failed=relocate?textFitFailures(candidate,fitted,target,measurement):fitFailures(el);if(failed.length){setError(`${o.small} (${failed.join(', ')})`);return}
        setWorkflowWarning('');
        const placed=send(relocate??{type:'Batch',commands:[{type:'SetFieldSkipped',fieldId:currentField.id,skipped:false},existing?{type:'UpdateElement',pageId:page.id,elementId:id,patch:el}:{type:'AddElement',pageId:page.id,element:el}]});if(!placed)return;
        const next=guided?fields.findIndex((field,index)=>index>fieldIndex&&actionable.includes(field)):fieldIndex+1;
        if(next>=0&&next<fields.length)setFieldIndex(next);else{setPlacing(false);if(!guided)setDialog('queue')}
      }catch(e){setError(e instanceof Error&&e.message.startsWith('lasso-')?o.invalid:e instanceof Error?e.message:o.invalid)}finally{setPlacementBusy(false)}
    };window.addEventListener('pointermove',move);window.addEventListener('pointerup',end);window.addEventListener('pointercancel',cancel);
  }
  const labels=libraryCopy[interfaceLocale];
  const tools=toolCopy[interfaceLocale];
  const errorText=(value:unknown)=>{const message=value instanceof Error?value.message:'';if(/another tab|another session|changed|Conflict/i.test(message))return failureMessages[interfaceLocale].conflict;if(/Invalid|Missing|geometry|binding|Last page|Canvas size/.test(message))return failureMessages[interfaceLocale].invalid;return failureMessages[interfaceLocale].generic};

  useEffect(()=>{document.querySelector(`[data-layer="${selected}"]`)?.scrollIntoView({block:'nearest'});if(selectedGroup)setCollapsed(v=>v.filter(id=>id!==selectedGroup.id))},[selected,selectedGroup]);
  const renderWidth=profile==='library'?page.width:1000;
  const renderHeight=profile==='library'?page.height:1500;
  useEffect(()=>{let active=true;setFontsReady(false);void Promise.all(project.document.pages.flatMap(p=>p.elements).filter(e=>e.typography).flatMap(el=>(['ru','en','he'] as Locale[]).map(l=>{const intent=typographyFor(el,l,resolveText(project,el,l));return document.fonts.load(`${intent.italic?'italic ':''}${intent.fontWeight} ${intent.maxFontPx}px ${intent.fontFamily}`,resolveText(project,el,l)).then(faces=>{if(!faces.length&&!['Arial','Georgia'].includes(intent.fontFamily.split(',')[0])&&active&&setFontAvailability(intent.fontFamily,false))setFontEpoch(v=>v+1)}).catch(()=>{if(active&&setFontAvailability(intent.fontFamily,false))setFontEpoch(v=>v+1)})}))).then(()=>{if(active)setFontsReady(true)}).catch(()=>{if(active)setError(t.error)});return()=>{active=false}},[project,locale,page,t.error,fontEpoch]);
  useEffect(()=>{setSizeWidth(String(page.width));setSizeHeight(String(page.height))},[page.width,page.height]);

  function applySize(width:number,height:number){
    if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width>8192||height>8192||width*height>MAX_LOCAL_IMAGE_PIXELS){setError(t.invalidSize);return}
    if(project.document.pages.some(p=>p.elements.length)&&!window.confirm(t.resizeWarning))return;
    send({type:'ChangeCanvasFormat',width,height});setZoom(1);
  }
  function importTexts(){
    if(!jsonItems)return;
    try {const parsed=parseContentImport(jsonInput),incoming=parsed.metadata;
      if(incoming&&Object.keys(incoming).some(key=>{const before=project.library?.[key as keyof typeof incoming];return (typeof before==='string'?Boolean(before):before&&Object.values(before).some(Boolean))&&JSON.stringify(before)!==JSON.stringify(incoming[key as keyof typeof incoming])})&&!window.confirm(cc.replaceMetadata))return;
      if(incoming?.slug&&project.publication&&incoming.slug!==project.library?.slug)throw Error('metadata.slug: linked publication slug cannot change');
      const maxPage=Math.max(...jsonItems.map(item=>item.page??1));const commands:Command[]=[];
      if(incoming)commands.push({type:'UpdateLibrary',library:{...project.library!,...incoming}});
      for(let count=project.document.pages.length;count<maxPage;count++)commands.push({type:'AddPage'});
      const fields=reconcileContent(project,jsonItems);
      const placed=project.sourceContent.fields.filter(field=>fieldPlacement(project,field).links.length);
      commands.push({type:'ReplaceSourceContent',fields});
      if(send({type:'Batch',commands})){
        setImportChanges(placed.filter(field=>{
          const next=fields.find(item=>item.id===field.id);
          return !next||next.removed||next.textType!==field.textType||
            (['ru','en','he'] as const).some(language=>next.values[language]!==field.values[language])||
            fieldPlacement(project,field).pageIds.join()!==fieldPlacement(project,next).pageIds.join();
        }).length);
        setJsonOpen(false);setError('');
      }
    }catch(e){setJsonError(textImportError(e,interfaceLocale))}
  }

  useEffect(()=>{setReady(true);void listProjects(ownerId).then(setProjects).catch(()=>{});void apiJson<{projects:Array<{id:string;storyId:string;title:string;status:string}>}>('/api/admin/creative-studio/projects').then(data=>setServerProjects(data.projects)).catch(()=>{});return()=>{urls.current.splice(0).forEach(URL.revokeObjectURL)}},[ownerId]);
  useEffect(()=>{if(!canvasRef.current)return;const observer=new ResizeObserver(entries=>setCanvasWidth(entries[0].contentRect.width));observer.observe(canvasRef.current);return()=>observer.disconnect()},[page.id,zoom]);
  useEffect(()=>{const stage=stageRef.current;if(!stage)return;const fit=()=>setFitWidth(Math.max(80,Math.min(stage.clientWidth-48,(stage.clientHeight-48)*renderWidth/renderHeight)));const observer=new ResizeObserver(fit);observer.observe(stage);fit();return()=>observer.disconnect()},[renderWidth,renderHeight]);
  async function loadTextFonts(elements:Element[]){await Promise.all(elements.flatMap(el=>(['ru','en','he'] as Locale[]).map(l=>{const t=typographyFor(el,l,resolveText(project,el,l));return document.fonts.load(`${t.italic?'italic ':''}${t.fontWeight} ${t.maxFontPx}px ${t.fontFamily}`,resolveText(project,el,l))})));}
  function fitFailures(el:Element){return textFitFailures(project,el,page,measurement)}
  const layouts=ready&&(fontsReady||captureReady)?page.elements.filter(e=>(isLayerVisible(page,e)||e.id===captureLayer)&&e.kind==='text'&&e.region&&e.typography).map(e=>({id:e.id,result:resolveTextLayout(resolveText(project,e,locale),locale,e.region!,typographyFor(e,locale,resolveText(project,e,locale)),{id:profile,width:renderWidth*e.box.width,height:renderHeight*e.box.height,devicePixelRatio:1,engineVersion:'spike-dom-v1',requiredFonts:[typographyFor(e,locale,resolveText(project,e,locale)).fontFamily]},measurement)})):[];
  const overflow=layouts.some(x=>x.result.status!=='fits');
  function localizeGeometry(command:Command):Command {
    if(!project.inheritanceVersion||locale==='ru')return command;
    if(command.type==='Batch')return {...command,commands:command.commands.map(localizeGeometry)};
    if(command.type!=='UpdateElement'||!command.patch.box)return command;
    const target=page.elements.find(e=>e.id===command.elementId);
    if(target?.kind!=='text')return command;
    const patch:Partial<Box>&{rotation?:number}={};
    for(const key of ['x','y','width','height'] as const)if(target.box[key]!==command.patch.box[key])patch[key]=command.patch.box[key];
    if(command.patch.rotation!==undefined&&target.rotation!==command.patch.rotation)patch.rotation=command.patch.rotation;
    const rest={...command.patch};delete rest.box;delete rest.rotation;delete rest.languageGeometry;
    return {type:'Batch',commands:[{type:'LanguageGeometry',pageId:page.id,elementId:target.id,locale,patch},{...command,patch:rest}]};
  }
  function send(command:Command){command=localizeGeometry(command);
    if(command.type==='MoveGroup'&&project.inheritanceVersion&&locale!=='ru'){
      const id=command.groupId;const group=page.groups?.find(g=>g.id===id);
      if(!group)return false;
      const members=page.elements.filter(e=>group.elementIds.includes(e.id));
      if(members.some(e=>e.locked))return false;
      const {dx,dy}=command;
      return send({type:'Batch',commands:members.map(e=>e.kind==='text'?{type:'LanguageGeometry',pageId:page.id,elementId:e.id,locale,patch:{x:e.box.x+dx,y:e.box.y+dy}}:{type:'MoveElement',pageId:page.id,elementId:e.id,box:{...e.box,x:e.box.x+dx,y:e.box.y+dy}})});
    }
    if(project.inheritanceVersion&&locale!=='ru'&&['MoveElement','ResizeElement','RotateElement'].includes(command.type)&&'elementId' in command){
      const id=command.elementId;const target=page.elements.find(e=>e.id===id);
      if(target?.kind==='text'){
        const patch:Partial<Box>&{rotation?:number}={};
        if('box' in command)for(const key of ['x','y','width','height'] as const)if(command.box[key]!==target.box[key])patch[key]=command.box[key];
        if('rotation' in command)patch.rotation=command.rotation;
        command={type:'LanguageGeometry',pageId:page.id,elementId:target.id,locale,patch};
      }
    }
    if (command.type === 'UpdateTypography' && !command.locale) {
      if(command.forceProperties)return send({...command,locale});
      const target = project.document.pages.find(p => p.id === command.pageId)?.elements.find(e => e.id === command.elementId);
      if (!target?.typography || target.locked) return false;
      const patch = typographyDelta(typographyFor(target, locale,resolveText(project,target,locale)), command.typography);
      if (patch.mode === 'manual') patch.fontPx = command.typography.fontPx;
      if (patch.mode === 'auto') {
        patch.maxFontPx = command.typography.maxFontPx;
        patch.minFontPx = command.typography.minFontPx;
      }
      if (patch.fontFamily) {
        patch.fontWeight = command.typography.fontWeight;
        patch.italic = command.typography.italic;
      }
      return applyTypography([{ pageId: command.pageId, element: target }], false, patch);
    }
try{const next=dispatch(history,command);setHistory(next);setError('');if(['DuplicateElement','DuplicateGroup','Batch'].includes(command.type)){const oldIds=new Set(page.elements.map(e=>e.id));const copies=next.present.document.pages.find(p=>p.id===page.id)?.elements.filter(e=>!oldIds.has(e.id))??[];if(copies.length){setSelected(copies[0].id);setSelection(copies.map(e=>e.id))}}if(command.type==='AddPage'||command.type==='DuplicatePage'){setActivePage(next.present.document.pages.at(-1)!.id);setSelected('')}if(command.type==='RemovePage'){setActivePage(next.present.document.pages[0].id);setSelected('')}return true}catch(e){setError(errorText(e));return false}}
  function offerStyles(loaded: CreativeProject) {
    setStyleOffer(false);
    if (offeredProjects.current.has(loaded.id)) return;
    offeredProjects.current.add(loaded.id);
    setStyleOffer(!loaded.inheritanceVersion);
    setStyleSource(loaded.workspace?.locale ?? 'ru');
  }
  function uiFontWarning(font: string) {
    return supportsLocale(font, locale) ? '' : `${tc.fallback} ${locale.toUpperCase()} (${font.split(',')[0]})`;
  }
  function fresh(){setStyleOffer(false);const p=createProject(ownerId);setHistory(initialHistory(p));setSavedSnapshot('');setBaseRevision(null);setActivePage(p.document.pages[0].id);setSelected('');replaceAssetUrls({});setMissingAssets([]);setError('')}
  async function materializeSources(){for(const [id,asset] of Object.entries(project.assets)){if(await getAsset(id))continue;const url=assets[id];if(!url||url.startsWith('blob:'))throw new MissingSource(id,project);const response=await fetch(url,{credentials:'same-origin'});if(!response.ok)throw Error(`Missing source: ${asset.name}`);const blob=await response.blob();await validateImageBytes(blob);await putAsset(id,blob)}}
  async function save():Promise<CreativeProject|null>{
    if(savingServer)return null;setSavingServer(true);setSaveConflict(false);
    try{await materializeSources();const local=await saveProject({...projectWithHistory(history),workspace:{locale}},baseRevision);setBaseRevision(local.revision);setSavedSnapshot(JSON.stringify(local));setHistory(h=>({...h,present:local}));setProjects(await listProjects(ownerId));setError('');return local}
    catch(e){if(e instanceof Error&&/changed in another tab/i.test(e.message)){setSaveConflict(true);setError(guide.conflict)}else setError(diagnose(e,'sources'));return null}finally{setSavingServer(false)}
  }
  async function backup(){try{await materializeSources();downloadBlob(await projectPackage({...projectWithHistory(history),workspace:{locale}}),downloadName(project.title,'project.laplapla.zip'))}catch(e){setError(e instanceof Error?e.message:errorText(e))}}
  async function restoreFolder(files: File[]) {
    try {
      const zip = new JSZip();
      const manifest = files.find(file=>file.name==='project.json');
      if (!manifest) throw Error(wc.archive);
      const root = manifest.webkitRelativePath.slice(0,-'project.json'.length);
      for (const file of files) {
        const path = file.webkitRelativePath.slice(root.length);
        if (file.webkitRelativePath.startsWith(root) && (path==='project.json'||/^media\/[a-z0-9_-]+$/i.test(path))) zip.file(path, await file.arrayBuffer());
      }
      await importBackup(new File([await zip.generateAsync({type:'blob'})], 'restored.laplapla.zip', {type:'application/zip'}));
    } catch(e) { setError(e instanceof Error?e.message:t.error); }
  }
  async function importBackup(file:File){try{const saved=await importProjectPackage(await file.arrayBuffer(),ownerId);await open(saved.id);setProjects(await listProjects(ownerId));setNotice(v31.imported)}catch(e){setError(e instanceof Error?e.message:errorText(e))}}
  async function unpublish(){const id=project.publication?.id??project.library?.storyId;if(!id)return;try{await apiJson(`/api/admin/bedtime-stories/${id}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({story:{status:'archived'}})});if(project.publication){const receipt=await apiJson<{status:string;updatedAt:string}>(`/api/admin/creative-studio/publications/${id}`);setHistory(h=>({...h,present:{...h.present,publication:{...h.present.publication!,...receipt}}}));}setNotice(v31.archived);setDialog(null)}catch(e){setError(errorText(e))}}
  async function openServer(storyId:string){
    if(!storyId)return;
    try{
      const {project:loaded}=await apiJson<{project:CreativeProject}>(`/api/admin/creative-studio/projects/${storyId}`);
      const media:Record<string,string>={};
      for(const [assetId,asset] of Object.entries(loaded.assets)){
        if(asset.key&&asset.url)media[assetId]=`/api/admin/creative-studio/projects/${storyId}/asset?assetId=${encodeURIComponent(assetId)}`;
        else{const blob=await getAsset(assetId);if(blob){media[assetId]=URL.createObjectURL(blob);urls.current.push(media[assetId])}}
      }
      const local=await loadProject(loaded.id,ownerId).catch(()=>null);
      setBaseRevision(local?.revision??null);
      setLocale(loaded.workspace?.locale??'ru');setHistory(initialHistory(loaded));offerStyles(loaded);setSavedSnapshot(JSON.stringify(loaded));replaceAssetUrls(media);
      setActivePage(loaded.document.pages[0].id);setSelected('');setError('');if(loaded.sourceContent.fields.some(f=>placementStatus(loaded,f)!=='placed')){setWorkflowWarning(w.unfinished);if(!guided)setDialog('queue')}
    }catch(e){setError(errorText(e))}
  }
  async function open(id:string){if(!id)return;try{const p=withLibraryDefaults(await loadProject(id,ownerId));const loaded:Record<string,string>={},missing:string[]=[];for(const assetId of Object.keys(p.assets)){const blob=await getAsset(assetId);if(blob){loaded[assetId]=URL.createObjectURL(blob);urls.current.push(loaded[assetId])}else if(p.assets[assetId].key&&p.library?.storyId){loaded[assetId]=`/api/admin/creative-studio/projects/${p.library.storyId}/asset?assetId=${encodeURIComponent(assetId)}`}else missing.push(assetId)}replaceAssetUrls(loaded);setMissingAssets(missing);setLocale(p.workspace?.locale??'ru');setHistory(initialHistory(p));offerStyles(p);setSavedSnapshot(JSON.stringify(p));setBaseRevision(p.revision);setActivePage(p.document.pages[0].id);setSelected('');setError('');if(p.sourceContent.fields.some(f=>placementStatus(p,f)!=='placed')){setWorkflowWarning(w.unfinished);if(!guided)setDialog('queue')}}catch(e){setError(errorText(e))}}
  async function upload(file:Blob,name='image.png',kind:'image'|'sticker'|'video'='image',background=false,source?:MediaSource){let url='';try{if(background&&file.type.startsWith('video/'))throw Error(t.imageError);if(!capabilities[project.format].allowedElements.includes(kind))throw Error(t.blocked);await validateImageBytes(file);url=URL.createObjectURL(file);const video=file.type.startsWith('video/')?await loadVideo(url):null;const img=new Image();if(!video){img.src=url;await img.decode()}else{Object.defineProperties(img,{naturalWidth:{value:video.videoWidth},naturalHeight:{value:video.videoHeight}});kind='video'};if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>MAX_LOCAL_IMAGE_PIXELS)throw Error(t.imageError);const priorBackground=page.elements.find(e=>e.role==='background');if(background&&priorBackground&&!window.confirm(t.replaceBackground)){URL.revokeObjectURL(url);return false}const resize=shouldOfferBackgroundResize(background,page,{width:img.naturalWidth,height:img.naturalHeight},MAX_LOCAL_IMAGE_PIXELS)&&window.confirm(t.fitImage.replace('{size}',`${img.naturalWidth} × ${img.naturalHeight}`));const layerWidth=Math.min(.45,page.height*.3/page.width*img.naturalWidth/img.naturalHeight);const id=uid(),elementId=uid();await putAsset(id,file);let h=history;if(background&&priorBackground)h=dispatch(h,{type:'RemoveElement',pageId:page.id,elementId:priorBackground.id});if(resize)h=dispatch(h,{type:'ChangeCanvasFormat',width:img.naturalWidth,height:img.naturalHeight});h=dispatch(h,{type:'AddAssetElement',pageId:page.id,asset:{id,mime:file.type,name,source,mediaType:video?'video':file.type==='image/gif'?'gif':'image',originalMime:file.type,durationSeconds:video?.duration,width:img.naturalWidth,height:img.naturalHeight,sizeBytes:file.size},element:{id:elementId,kind,box:background?{x:0,y:0,width:1,height:1}:{x:.1,y:.1,width:layerWidth,height:layerWidth*page.width/img.naturalWidth*img.naturalHeight/page.height},rotation:0,visible:true,locked:background,z:h.present.document.pages.find(p=>p.id===page.id)!.elements.length,assetId:id,playback:video||file.type==='image/gif'?{startSeconds:0,loop:true}:undefined,role:background?'background':undefined}});setHistory({...h,past:[...history.past,history.present].slice(-50)});if(resize)setZoom(1);setAssets(old=>({...old,[id]:url}));urls.current.push(url);setSelected(elementId);setMediaOpen(false);setError('');return true}catch{if(url)URL.revokeObjectURL(url);setError(t.imageError);return false}}
  function addText(lasso=false){try{const id=uid(),fieldId=uid();let h=history;for(const [language,text] of Object.entries({ru:'Текст',en:'Text',he:'טקסט'}) as [Locale,string][])h=dispatch(h,{type:'UpdateText',fieldId,locale:language,text,scope:'source'});h=dispatch(h,{type:'AddElement',pageId:page.id,element:{id,kind:'text',box:{x:.12,y:.15,width:.72,height:.28},rotation:0,visible:true,locked:false,z:page.elements.length,fieldId,region:defaultRegion(id,lasso),typography:inheritedTypography(locale,typography),localeTypography:Object.fromEntries((['ru','en','he'] as Locale[]).map(l=>[l,inheritedTypography(l,typography)]))}});setHistory({...h,past:[...history.past,history.present].slice(-50)});setSelected(id);setError('')}catch(e){setError(errorText(e))}}
  function pointer(event:ReactPointerEvent,el:Element,mode:'move'|'rotate'|ResizeHandle){
    if(el.locked||preview||el.role==='background')return;
    event.preventDefault();event.stopPropagation();choose(el.id,event.shiftKey);
    const canvas=canvasRef.current;if(!canvas)return;
    const rect=canvas.getBoundingClientRect();const start={x:event.clientX,y:event.clientY,box:{...el.box},rotation:el.rotation};
    const group=mode==='move'?page.groups?.find(g=>g.elementIds.includes(el.id)):undefined;
    const members=group?page.elements.filter(e=>group.elementIds.includes(e.id)):[el];
    if(members.some(e=>e.locked))return;
    const cx=rect.left+(el.box.x+el.box.width/2)*rect.width,cy=rect.top+(el.box.y+el.box.height/2)*rect.height;
    const initialAngle=Math.atan2(event.clientY-cy,event.clientX-cx);
    let next=start.box,rotation=start.rotation,delta={dx:0,dy:0};
    const paint=(id:string,box:Box,angle:number)=>{const node=canvas.querySelector<HTMLElement>(`[data-element="${id}"]`);if(node){Object.assign(node.style,{left:`${box.x*100}%`,top:`${box.y*100}%`,width:`${box.width*100}%`,height:`${box.height*100}%`,transform:`rotate(${angle}deg)`})}};
    const move=(e:PointerEvent)=>{
      const dx=(e.clientX-start.x)/rect.width,dy=(e.clientY-start.y)/rect.height;
      if(mode==='rotate'){rotation=start.rotation+(Math.atan2(e.clientY-cy,e.clientX-cx)-initialAngle)*180/Math.PI;if(e.shiftKey)rotation=Math.round(rotation/15)*15;const contained=containRotation(start.box,rotation,page.width,page.height);if(contained)next=contained;else rotation=start.rotation}
      else if(mode==='move'){
        delta={dx:limit(dx,-Math.min(...members.map(m=>m.box.x)),1-Math.max(...members.map(m=>m.box.x+m.box.width))),dy:limit(dy,-Math.min(...members.map(m=>m.box.y)),1-Math.max(...members.map(m=>m.box.y+m.box.height)))};
        next={...start.box,x:start.box.x+delta.dx,y:start.box.y+delta.dy};
      }else next=resizeBox(start.box,mode,dx*page.width,dy*page.height,page.width,page.height,el.rotation,el.kind!=='text'&&!e.shiftKey);
      for(const member of members)paint(member.id,member.id===el.id?next:{...member.box,x:member.box.x+delta.dx,y:member.box.y+delta.dy},member.id===el.id?rotation:member.rotation);
      const overlay=canvas.querySelector<HTMLElement>('[data-selection]');
      if(overlay)Object.assign(overlay.style,{left:`${next.x*100}%`,top:`${next.y*100}%`,width:`${next.width*100}%`,height:`${next.height*100}%`,transform:`rotate(${rotation}deg)`});
    };
    const end=()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',end);window.removeEventListener('pointercancel',cancel);
      if(mode==='rotate'&&rotation!==start.rotation)send({type:'RotateElement',pageId:page.id,elementId:el.id,rotation});
      else if(mode==='move'&&group&&(delta.dx||delta.dy))send({type:'MoveGroup',pageId:page.id,groupId:group.id,...delta});
      else if(JSON.stringify(next)!==JSON.stringify(start.box))send({type:mode==='move'?'MoveElement':'ResizeElement',pageId:page.id,elementId:el.id,box:next});
    };
    const cancel=()=>{for(const member of members)paint(member.id,member.box,member.rotation);next=start.box;rotation=start.rotation;delta={dx:0,dy:0};end()};
    window.addEventListener('pointermove',move);window.addEventListener('pointerup',end,{once:true});window.addEventListener('pointercancel',cancel,{once:true});
  }
  function movePolygonPoint(event:ReactPointerEvent<HTMLButtonElement>,el:Element,index:number){if(el.locked||preview||el.region?.geometry.kind!=='lasso'||el.rotation!==0)return;event.preventDefault();event.stopPropagation();const handle=event.currentTarget;const parent=(handle.closest('[data-element]') as HTMLElement|null);if(!parent)return;const rect=parent.getBoundingClientRect();let point=el.region.geometry.polygon[index];const move=(e:PointerEvent)=>{point={x:limit((e.clientX-rect.left)/rect.width,0,1),y:limit((e.clientY-rect.top)/rect.height,0,1)};handle.style.left=`${point.x*100}%`;handle.style.top=`${point.y*100}%`};const end=()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',end);if(el.region?.geometry.kind!=='lasso')return;send({type:'UpdateFlowBox',pageId:page.id,elementId:el.id,region:{...el.region,geometry:{...el.region.geometry,polygon:el.region.geometry.polygon.map((p,i)=>i===index?point:p)}}})};window.addEventListener('pointermove',move);window.addEventListener('pointerup',end,{once:true})}
  async function capturePage(target=page,layerId?:string,excludeText=false,frameSeconds=0,language:Locale=locale):Promise<Blob>{
    const restore:Array<()=>void>=[],closeFrames:Array<()=>void>=[];
    const mediaLease=await acquireMedia(project,target.elements.filter(e=>(isLayerVisible(target,e)||e.id===layerId)&&e.assetId).map(e=>e.assetId!));
    try{
    target={...target,elements:target.elements.map(e=>elementForLocale(e,language))};
    await Promise.all(target.elements.filter(e=>(isLayerVisible(target,e)||e.id===layerId)&&e.typography).map(e=>{const intent=typographyFor(e,language);return document.fonts.load(`${intent.italic?'italic ':''}${intent.fontWeight} ${intent.maxFontPx}px ${intent.fontFamily}`,resolveText(project,e,language))}));
    for(const el of target.elements.filter(e=>(isLayerVisible(target,e)||e.id===layerId)&&e.kind==='text'&&(!layerId||e.id===layerId))){const result=resolveTextLayout(resolveText(project,el,language),language,el.region!,typographyFor(el,language,resolveText(project,el,language)),{id:'library',width:target.width*el.box.width,height:target.height*el.box.height,devicePixelRatio:1,engineVersion:'spike-dom-v1',requiredFonts:[]},measurement);if(result.status!=='fits')throw Error(t.overflow)}
    flushSync(()=>{setCaptureReady(true);setLocale(language);setActivePage(target.id);setProfile('library');setPreview(true);setCaptureLayer(layerId)});
    await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));await document.fonts.ready;
    const node=canvasRef.current;if(!node)throw Error('Canvas unavailable');
    for(const el of target.elements.filter(e=>e.assetId)){const media=node.querySelector<HTMLImageElement|HTMLVideoElement>(`[data-element="${el.id}"] img,[data-element="${el.id}"] video`),src=mediaLease.sources[el.assetId!];if(media&&src){const original=media.src;media.src=src;restore.push(()=>{media.src=original});if(media instanceof HTMLVideoElement)await new Promise<void>((resolve,reject)=>{if(media.readyState>=2)resolve();else{media.onloadeddata=()=>resolve();media.onerror=()=>reject(Error('Video decode failed'))}})}}
    await Promise.all([...node.querySelectorAll('img')].map(img=>img.decode()));
    for(const el of target.elements.filter(e=>(isLayerVisible(target,e)||e.id===layerId)&&e.assetId&&(e.kind==='video'||project.assets[e.assetId!]?.mediaType==='gif'))){
      const media=node.querySelector<HTMLElement>(`[data-element="${el.id}"]`)?.firstElementChild as HTMLImageElement|HTMLVideoElement|null;if(!media)continue;
      const canvas=document.createElement('canvas');let source:CanvasImageSource;
      if(media instanceof HTMLVideoElement){await seekVideo(media,(el.playback?.startSeconds??0)+frameSeconds);canvas.width=media.videoWidth;canvas.height=media.videoHeight;source=media}
      else{const blob=mediaLease.blobs.get(el.assetId!)!;const decoder=await decodeGif(blob);closeFrames.push(()=>decoder.close());source=decoder.at((el.playback?.startSeconds??0)+frameSeconds);canvas.width=(source as VideoFrame).displayWidth;canvas.height=(source as VideoFrame).displayHeight}
      canvas.getContext('2d')!.drawImage(source,0,0);const replacement=new Image();replacement.src=canvas.toDataURL();replacement.style.cssText=media.style.cssText;replacement.style.width='100%';replacement.style.height='100%';replacement.style.objectFit='contain';await replacement.decode();media.replaceWith(replacement);restore.push(()=>replacement.replaceWith(media));
    }
    const blob=await toBlob(node,{includeStyleProperties:captureStyleProperties(),width:node.getBoundingClientRect().width,height:node.getBoundingClientRect().height,canvasWidth:target.width,canvasHeight:target.height,pixelRatio:1,backgroundColor:layerId?'transparent':'#fff8e8',style:{background:layerId?'transparent':'#fff8e8',boxShadow:'none'},filter:dom=>{const id=(dom as HTMLElement).dataset?.element;if(layerId&&id&&id!==layerId)return false;if(excludeText&&id&&target.elements.find(e=>e.id===id)?.kind==='text')return false;return !dom.classList?.contains(styles.selection)&&!dom.classList?.contains(styles.handle)&&!dom.classList?.contains(styles.regionOverlay)&&!dom.classList?.contains(styles.vertexHandle)&&!dom.classList?.contains(styles.drawBox)&&!dom.classList?.contains(styles.freeLasso)&&!dom.classList?.contains(styles.overflowText)}});
    if(!blob)throw Error('Export failed');return blob;
    }finally{restore.reverse().forEach(action=>action());closeFrames.forEach(action=>action());mediaLease.release();setCaptureLayer(undefined);setCaptureReady(false)}
  }
  async function openPreview(){
    const view=window.open('about:blank','_blank');if(!view){setError(w.popup);return}view.opener=null;
    const original=page.id,wasPreview=preview,originalProfile=profile,language=locale,previewUrls:string[]=[];
    const doc=view.document;doc.title=project.title;doc.documentElement.lang=language;doc.body.style.cssText='margin:0;padding:16px;background:#242424;color:white;font:16px sans-serif';
    const status=doc.createElement('p');status.setAttribute('role','status');status.textContent=o.loading;doc.body.append(status);
    function showPreviewError(message: string) {
      status.setAttribute('role', 'alert');
      status.style.cssText = 'color:#ff9eaa;background:#3a2329;border-inline-start:3px solid #ff9eaa;padding:4px 8px';
      status.textContent = `⚠ ${message}`;
      if (!status.isConnected) doc.body.prepend(status);
    }
    let disposed=false;const dispose=()=>{if(disposed)return;disposed=true;previewUrls.forEach(URL.revokeObjectURL);previewUrls.length=0;clearInterval(watcher)};
    const watcher=window.setInterval(()=>{if(view.closed)dispose()},500);view.addEventListener('pagehide',dispose,{once:true});
    const mediaUrl=(blob:Blob)=>{if(view.closed||disposed)throw Error('Preview closed');const url=URL.createObjectURL(blob);previewUrls.push(url);return url};
    try{await refreshSources();
      if(visibleAnimation(project,project.document.pages)){const blob=await renderAnimated(project.document.pages,'webm'),url=mediaUrl(blob),video=doc.createElement('video');video.src=url;video.controls=true;video.autoplay=true;video.muted=true;video.loop=true;video.style.cssText='display:block;max-width:100%;height:auto;margin:auto';video.onerror=()=>showPreviewError(o.previewError);doc.body.append(video);await video.play();status.remove();return}
      const nav=doc.createElement('nav');nav.style.cssText='position:sticky;top:0;padding:12px;background:#242424';doc.body.append(nav);
      for(const [index,target] of project.document.pages.entries()){status.textContent=`${o.loading} ${index+1}/${project.document.pages.length}`;const blob=await capturePage(target,undefined,false,0,language),url=mediaUrl(blob),link=doc.createElement('a');link.textContent=`${index+1} `;link.href=`#page-${index+1}`;link.style.color='white';nav.append(link);const image=doc.createElement('img');image.id=`page-${index+1}`;image.src=url;image.alt=`${project.title} · ${index+1} · ${language.toUpperCase()}`;image.style.cssText='display:block;margin:12px auto;max-width:100%;height:auto;cursor:zoom-in';image.onclick=()=>{image.style.maxWidth=image.style.maxWidth==='100%'?'none':'100%'};doc.body.append(image);await image.decode()}
      status.remove();
    }catch(e){if(!view.closed&&!disposed){showPreviewError(`${o.previewError}: ${e instanceof Error?e.message:t.error}`);previewUrls.forEach(URL.revokeObjectURL);previewUrls.length=0;setError(e instanceof Error?e.message:errorText(e))}}finally{flushSync(()=>{setActivePage(original);setPreview(wasPreview);setProfile(originalProfile)})}
  }
  async function renderAnimated(targets:CreativeProject['document']['pages'],format:'gif'|'webm'){
    const fps=targets[0].fps??12,width=Math.max(...targets.map(p=>p.width)),height=Math.max(...targets.map(p=>p.height));
    const total=targets.reduce((sum,p)=>sum+(p.durationSeconds??3),0),count=Math.ceil(total*fps);
    if(format==='gif'&&width*height*count>80_000_000)throw Error(interfaceLocale==='ru'?'GIF превышает локальный бюджет памяти. Уменьшите разрешение, длительность или частоту кадров; либо выберите WebM.':w.unsupported);
    if(format==='webm'&&!webmMime())throw Error(w.unsupported);
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const context=canvas.getContext('2d')!;
    const cleanups:Array<()=>void>=[],scenes:Array<{page:typeof page;start:number;layers:Array<{el:Element;bitmap?:ImageBitmap;video?:HTMLVideoElement;gif?:Awaited<ReturnType<typeof decodeGif>>}>}>=[];
    const animationMedia=await acquireMedia(project,targets.flatMap(p=>p.elements.filter(e=>isLayerVisible(p,e)&&e.assetId).map(e=>e.assetId!)));cleanups.push(()=>animationMedia.release());
    try{let start=0;
      for(const rawTarget of targets){const target={...rawTarget,elements:rawTarget.elements.map(e=>elementForLocale(e,locale))};const layers:typeof scenes[number]['layers']=[];
        for(const el of [...target.elements].filter(e=>isLayerVisible(target,e)).sort((a,b)=>a.z-b.z)){
          const asset=el.assetId?project.assets[el.assetId]:undefined;
          if(asset?.mediaType==='gif'){const blob=animationMedia.blobs.get(el.assetId!)!;const gif=await decodeGif(blob);cleanups.push(()=>gif.close());layers.push({el,gif})}
          else if(el.kind==='video'){const video=await loadVideo(animationMedia.sources[el.assetId!]);cleanups.push(()=>{video.removeAttribute('src');video.load()});layers.push({el,video})}
          else{const bitmap=await createImageBitmap(await capturePage(target,el.id));cleanups.push(()=>bitmap.close());layers.push({el,bitmap})}
        }scenes.push({page:target,start,layers});start+=target.durationSeconds??3;
      }
      const draw=async(index:number)=>{const time=index/fps,scene=[...scenes].reverse().find(s=>s.start<=time)??scenes[0],local=time-scene.start;context.fillStyle='#fff8e8';context.fillRect(0,0,width,height);context.save();context.translate((width-scene.page.width)/2,(height-scene.page.height)/2);
        for(const layer of scene.layers){const {el}=layer;if(local<(el.playback?.pageStartSeconds??0))continue;
          if(layer.bitmap){context.drawImage(layer.bitmap,0,0);continue}
          let seconds=Math.max(0,local-(el.playback?.pageStartSeconds??0))+(el.playback?.startSeconds??0);let source:CanvasImageSource,sourceWidth:number,sourceHeight:number;
          if(layer.video){const video=layer.video,end=Math.min(el.playback?.endSeconds??video.duration,video.duration),begin=el.playback?.startSeconds??0;seconds=el.playback?.loop===false?Math.min(seconds,end-.001):begin+((seconds-begin)%Math.max(.001,end-begin));await seekVideo(video,seconds);source=video;sourceWidth=video.videoWidth;sourceHeight=video.videoHeight}
          else{const frame=layer.gif!.at(seconds,el.playback?.loop??true);source=frame;sourceWidth=frame.displayWidth;sourceHeight=frame.displayHeight}
          const box={x:el.box.x*scene.page.width,y:el.box.y*scene.page.height,width:el.box.width*scene.page.width,height:el.box.height*scene.page.height},scale=Math.min(box.width/sourceWidth,box.height/sourceHeight);context.save();context.translate(box.x+box.width/2,box.y+box.height/2);context.rotate(el.rotation*Math.PI/180);context.drawImage(source,-sourceWidth*scale/2,-sourceHeight*scale/2,sourceWidth*scale,sourceHeight*scale);context.restore();
        }context.restore();};
      if(format==='webm')return await recordWebm(canvas,fps,count,draw);
      const frames:ImageData[]=[];for(let index=0;index<count;index++){await draw(index);frames.push(context.getImageData(0,0,width,height))}const bytes=encodeGif(frames,fps);return new Blob([bytes.buffer as ArrayBuffer],{type:'image/gif'});
    }finally{cleanups.reverse().forEach(cleanup=>cleanup())}
  }
  async function exportFiles(){
    if(exporting)return;if(['png','jpg','webp','pdf'].includes(exportFormat)&&visibleAnimation(project,exportAll?project.document.pages:[page])&&!staticConfirmed)return;setExporting(true);const original=page.id,wasPreview=preview,originalProfile=profile;
    try{await refreshSources();const targets=exportAll?project.document.pages:[page];if(exportFormat==='gif'||exportFormat==='webm'){const blob=await renderAnimated(targets,exportFormat);downloadBlob(blob,downloadName(project.title,`${locale}.${exportFormat}`));setDialog(null);return}const zip=new JSZip();const pdfPages:Array<{jpeg:Uint8Array;width:number;height:number}>=[];
      for(const target of targets){
        const composition=await capturePage(target),folder=`slide-${String(project.document.pages.indexOf(target)+1).padStart(2,'0')}`;
        if(exportFormat==='layers'||exportFormat==='psd'){
          zip.file(`${folder}/composition.png`,composition);
          const psdLayers:Array<{name:string;canvas:HTMLCanvasElement;hidden:boolean}>=[];
          for(const el of [...target.elements].sort((a,b)=>a.z-b.z)){
            const layer=await capturePage(target,el.id);zip.file(`${folder}/${el.role==='background'?'background':el.kind}-${el.id}.png`,layer);
            if(exportFormat==='psd'){const bitmap=await createImageBitmap(layer),canvas=document.createElement('canvas');canvas.width=target.width;canvas.height=target.height;canvas.getContext('2d')!.drawImage(bitmap,0,0);bitmap.close();psdLayers.push({name:el.name??el.id,canvas,hidden:!isLayerVisible(target,el)})}
          }
          if(exportFormat==='psd'){const psdModule=await import('ag-psd/dist/bundle');const {writePsdUint8Array}=psdModule.default??(psdModule as unknown as typeof import('ag-psd'));const bitmap=await createImageBitmap(composition),canvas=document.createElement('canvas');canvas.width=target.width;canvas.height=target.height;canvas.getContext('2d')!.drawImage(bitmap,0,0);bitmap.close();zip.file(`${folder}/layers.psd`,writePsdUint8Array({width:target.width,height:target.height,canvas,children:psdLayers}))}
          for(const el of target.elements.filter(e=>e.assetId)){const asset=project.assets[el.assetId!];if(asset.mediaType==='gif'||asset.mediaType==='video'){const blob=await getAsset(el.assetId!);if(!blob)throw new MissingSource(el.assetId!,project);zip.file(`${folder}/originals/${el.assetId}.${asset.mime.split('/')[1]}`,blob)}}
          zip.file(`${folder}/manifest.json`,JSON.stringify({schemaVersion:1,page:target,locale,coordinateSpace:'normalized; PNG layers are full-canvas',sourceContent:project.sourceContent,assets:project.assets},null,2));
        }else if(exportFormat==='pdf'){const jpeg=await convertRaster(composition,'image/jpeg');pdfPages.push({jpeg:new Uint8Array(await jpeg.arrayBuffer()),width:target.width,height:target.height})}
        else {const blob=await convertRaster(composition,`image/${exportFormat==='jpg'?'jpeg':exportFormat}` as 'image/png'|'image/jpeg'|'image/webp');if(targets.length>1)zip.file(`${folder}.${exportFormat}`,blob);else downloadBlob(blob,downloadName(project.title,`${locale}-page-${project.document.pages.indexOf(target)+1}.${exportFormat}`))}
      }
      if(exportFormat==='pdf'){const bytes=rasterPdf(pdfPages);downloadBlob(new Blob([bytes.buffer as ArrayBuffer],{type:'application/pdf'}),downloadName(project.title,`${locale}.pdf`))}
      else if(exportFormat==='layers'||exportFormat==='psd'||targets.length>1){zip.file('README.txt','PSD is experimental: raster layers, no editable text. Owner iPad acceptance: PSD → Procreate → drag artwork into Dreams → Convert layers to tracks. No automatic presentation import is claimed. Full-canvas PNG layers preserve positions. Original animations are in originals/. Page timings and group IDs are in manifest.json.');zip.file('source-content.json',JSON.stringify(project.sourceContent,null,2));downloadBlob(await zip.generateAsync({type:'blob'}),downloadName(project.title,`${locale}-${exportFormat}.zip`))}
      setDialog(null);setError('');
    }catch(e){setError(e instanceof Error?e.message:errorText(e))}finally{flushSync(()=>{setActivePage(original);setPreview(wasPreview);setProfile(originalProfile)});setExporting(false)}
  }

  async function renderPublicCandidate(target:PublicPage,imageUrl:string,language:Locale){
    const host=document.createElement('div');host.style.cssText=`position:fixed;left:-20000px;top:0;width:${target.width}px;height:${target.height}px`;document.body.append(host);const root=createRoot(host);
    try{flushSync(()=>root.render(<PublicationPage page={target} imageUrl={imageUrl} locale={language} renderWidth={target.width}/>));await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));await Promise.all([...host.querySelectorAll('img')].map(img=>img.decode()));const blob=await toBlob(host.firstElementChild as HTMLElement,{includeStyleProperties:captureStyleProperties(),width:target.width,height:target.height,canvasWidth:target.width,canvasHeight:target.height,pixelRatio:1,style:{position:'relative',left:'0',top:'0'}});if(!blob)throw Error('Render failed');return blob}finally{root.unmount();host.remove()}
  }
  const [materialAction,setMaterialAction]=useState<'draft'|'publish'>('publish');
  const placementIssues=publicationPlacementProblems(project,materialAction==='draft');
  const placementCopy={
    ru:{move:'Перенести слой',redraw:'Разместить заново',issue:'Требуется проверить размещение',page:'Страница'},
    en:{move:'Move layer',redraw:'Place again',issue:'Check placement',page:'Page'},
    he:{move:'העברת שכבה',redraw:'מיקום מחדש',issue:'יש לבדוק את המיקום',page:'עמוד'},
  }[interfaceLocale];
  function goToField(field:SourceField) {
    const placement=fieldPlacement(project,field);
    const target=placement.expected?.id??placement.pageIds[0];
    if(!target)return;
    if(guided)setStep('placement');
    if(field.removed&&!send({type:'RestoreSourceField',fieldId:field.id}))return;
    setActivePage(target);setRequestedField(field.id);setPlacing(true);setDialog(null);
  }
  function chooseGuidedField(id:string){
    const field=fields.find(item=>item.id===id);
    if(!field)return;
    const link=fieldPlacement(project,field).links.find(item=>item.page.id===page.id&&isLayerVisible(item.page,item.element));
    if(link&&placementStatus(project,field,failedElementIds)==='placed'){setPlacing(false);setSelected(link.element.id);return}
    goToField(field);
  }
  function guidedNext(){
    if(step==='content')editJson();
    else if(step==='artwork')backgroundInput.current?.click();
    else if(step==='placement'&&actionable.length)goToField(actionable[0]);
    else if(step==='export')setDialog('export');
  }
  async function movePlacedLayer(field:SourceField,from:string,layerId:string) {
    const command:Command={type:'MoveTextToAssignedPage',pageId:from,elementId:layerId};
    const snapshot=project;
    try{
      const candidate=applyCommand(snapshot,command);
      const target=fieldPlacement(candidate,field).expected!;
      const layer=target.elements.find(item=>item.id===layerId)!;
      await loadTextFonts([layer]);
      if(placementContext.current.project!==snapshot)return;
      const failed=textFitFailures(candidate,layer,target,measurement);
      if(failed.length){setError(`${o.small} (${failed.join(', ')})`);return}
      if(send(command)){setActivePage(target.id);setSelected(layerId);setPlacing(false)}
    }catch(error){setError(errorText(error))}
  }
  const [receiptState,setReceiptState]=useState('');
  const receiptId=project.publication?.id,receiptUpdatedAt=project.publication?.updatedAt;
  useEffect(()=>{if(!receiptId){setReceiptState('');return}setReceiptState(ic.checking);let active=true;void apiJson<{updatedAt:string;status:string}>(`/api/admin/creative-studio/publications/${receiptId}`).then(remote=>{if(active)setReceiptState(remote.updatedAt===receiptUpdatedAt?remote.status:ic.conflict)}).catch(()=>{if(active)setReceiptState(ic.unavailable)});return()=>{active=false}},[receiptId,receiptUpdatedAt,project.id,ic.checking,ic.conflict,ic.unavailable]);
  const [invalidMetadata,setInvalidMetadata]=useState<string[]>([]);
  function openMaterial(action:'draft'|'publish') {
    setMaterialAction(action);setInvalidMetadata([]);setError('');
    const titles=suggestedTitles(project.sourceContent.fields);
    if(titles&&project.library)send({type:'UpdateLibrary',library:{...project.library,title:Object.fromEntries((['ru','en','he'] as Locale[]).map(l=>[l,!project.library!.title[l]||project.library!.title[l]==='Untitled'?titles[l]:project.library!.title[l]])) as Record<Locale,string>}});
    setDialog('publish');
  }
  function checkMetadata() {
    const errors=metadataErrors(project.library,materialAction==='publish');
    setInvalidMetadata(errors);
    if(errors.length)setError(interfaceLocale==='ru'?'Заполните отмеченные названия, описания и адрес материала.':interfaceLocale==='he'?'יש למלא את השדות המסומנים.':'Complete the highlighted titles, descriptions and address.');
    return !errors.length;
  }
  const materialError=(value:unknown)=>diagnose(value);
  async function encodePublicWebp(blob:Blob){operationStage.current='webp';return convertRaster(blob,'image/webp')}
  async function preparePublication(){
    if(preparing||!checkMetadata()||publicationPlacementProblems(project,materialAction==='draft').length)return;setPreparing(true);const originalPage=page.id,originalLocale=locale,originalProfile=profile,wasPreview=preview;
    try{operationStage.current='sources';await refreshSources();operationStage.current='composition';if(project.document.pages.length>10)throw Error('Library: maximum 10 pages');const prepared:PublicationPlan={frameSeconds:publicationFrame,pages:[],bytes:0,baselineBytes:0,savings:0,revision:JSON.stringify(project),comparisons:[]};
      for(const target of project.document.pages){
        const full:Partial<Record<Locale,Blob>>={},files:Array<{locale:Locale;blob:Blob}>=[];
        for(const language of ['ru','en','he'] as const){setPublicationProgress(`${target.id} · ${language.toUpperCase()}`);flushSync(()=>setLocale(language));operationStage.current='composition';const png=await capturePage(target,undefined,false,publicationFrame,language);full[language]=png;files.push({locale:language,blob:await encodePublicWebp(png)})}
        const b=candidate({kind:'creative-publication-v1',pageId:target.id,width:target.width,height:target.height,mode:'B',texts:[]},files);prepared.baselineBytes+=b.bytes;
        operationStage.current='comparison';const dynamic=dynamicPage(project,target,measurement);let a:ReturnType<typeof candidate>|null=null;
        if(dynamic){const background=await convertRaster(await capturePage(target,undefined,true,publicationFrame),'image/webp');const url=await blobDataUrl(background);{let equivalent=true;for(const language of ['ru','en','he'] as const){const rendered=await renderPublicCandidate(dynamic,url,language);if(!await equivalentPublication(full[language]!,rendered,dynamic)){equivalent=false;break}}if(equivalent)a=candidate(dynamic,[{locale:'shared',blob:background}])}}
        const selected=chooseCandidate(a,b);prepared.comparisons.push({pageId:target.id,aBytes:a?.bytes??null,bBytes:b.bytes,selected:selected.page.mode});prepared.pages.push(selected);prepared.bytes+=selected.bytes;
      }
      operationStage.current='metadata';assertFinalFiles(prepared);const metadata=(materialAction==='draft'?draftMetadataSchema:publicationMetadataSchema).parse({slug:project.library?.slug,title:project.library?.title,description:project.library?.description,category:project.library?.category,contentType:project.document.pages.length===1?'image':'slideshow',pages:prepared.pages.map(p=>p.page)});const commonBytes=new TextEncoder().encode(JSON.stringify(metadata)).length-prepared.pages.reduce((sum,p)=>sum+new TextEncoder().encode(JSON.stringify(p.page)).length,0);prepared.bytes+=commonBytes;prepared.baselineBytes+=commonBytes;prepared.savings=prepared.baselineBytes-prepared.bytes;setPublicationPlan(prepared);setError('');
    }catch(e){setError(materialError(e))}finally{flushSync(()=>{setActivePage(originalPage);setLocale(originalLocale);setProfile(originalProfile);setPreview(wasPreview)});setPreparing(false);setPublicationProgress('')}
  }
  async function publish(){
    if(materialAction==='draft'&&project.publication&&['published','exported'].includes(project.publication.status)){setError(ic.revision);return}if(!checkMetadata()||publishing||!publicationPlan||publicationPlan.revision!==JSON.stringify(project))return;setPublishing(true);operationStage.current='metadata';
    try{const metadata=(materialAction==='draft'?draftMetadataSchema:publicationMetadataSchema).parse({slug:project.library?.slug,title:project.library?.title,description:project.library?.description,category:project.library?.category,contentType:project.document.pages.length===1?'image':'slideshow',pages:publicationPlan.pages.map(p=>p.page)});
      const receipt=await publishMinimal(publicationPlan,metadata,{attempt:publicationAttempt.current,action:materialAction,receipt:project.publication,files:project.publication?.files,fingerprint:project.publication?.fingerprint,onStage:stage=>{operationStage.current=stage;setPublicationProgress(stageLabel(stage,interfaceLocale))},onProgress:attempt=>{publicationAttempt.current=attempt}});const updated={...project,publicationDraft:undefined,publication:{...receipt,localSignature:JSON.stringify({document:project.document,sourceContent:project.sourceContent,assets:project.assets,library:project.library})},workspace:{locale}};setHistory(h=>({...h,present:updated}));setPublishedSlug(materialAction==='publish'?receipt.slug:'');setNotice(`${materialAction==='draft'?ic.savedDraft:v31.published}: ${project.title} · ${publicationPlan.pages.length} ${v31.pages} · ${publicationPlan.pages.map((p,i)=>`${i+1}: ${p.page.mode}`).join(', ')} · ${o.files}: ${receipt.fileCount??publicationPlan.pages.reduce((n,p)=>n+p.files.length,0)} · ${receipt.fileBytes??publicationPlan.pages.reduce((n,p)=>n+p.files.reduce((s,f)=>s+f.blob.size,0),0)} ${o.bytes} · ${o.data}: ${receipt.dataBytes??new Blob([JSON.stringify(metadata)]).size} ${o.bytes} · R2 ${storageInfo.bucket??''} · ${o.path}: ${(receipt.paths??publicationAttempt.current?.files.map(f=>f.key)??[`bedtime_story/${receipt.slug}/creative-publication/${receipt.id}/`]).join(', ')}`);setDialog(null);publicationAttempt.current=undefined;
      try{const local=await saveProject(updated,baseRevision);setBaseRevision(local.revision);setHistory(h=>({...h,present:local}));setSavedSnapshot(JSON.stringify(local));setProjects(await listProjects(ownerId))}catch{setWorkflowWarning(v31.localSaveFailed)}
      setError('');
    }catch(e){if(e instanceof PublicationFailure){publicationAttempt.current=e.attempt;setHistory(h=>({...h,present:{...h.present,publicationDraft:e.attempt}}))}setError(materialError(e))}finally{setPublishing(false)}
  }
  const layerLabels = {
    ru: { all: 'Отметить все', clear: 'Снять выделение', checked: 'Отмечено', mark: 'Отметить группу', remove: 'Удалить слои', protected: 'Защищённые слои останутся', root: 'Вне группы', membership: 'Перетащить в группу или за её пределы', order: 'Изменить порядок отрисовки', groupMove: 'Принадлежность к группе' },
    en: { all: 'Check all', clear: 'Clear selection', checked: 'Checked', mark: 'Check group', remove: 'Delete layers', protected: 'Protected layers will remain', root: 'Outside groups', membership: 'Drag into or out of a group', order: 'Change drawing order', groupMove: 'Group membership' },
    he: { all: 'סימון הכול', clear: 'ניקוי בחירה', checked: 'מסומנות', mark: 'סימון קבוצה', remove: 'מחיקת שכבות', protected: 'שכבות מוגנות יישארו', root: 'מחוץ לקבוצות', membership: 'גרירה אל קבוצה או מחוצה לה', order: 'שינוי סדר התצוגה', groupMove: 'שיוך לקבוצה' },
  }[interfaceLocale];
  const [checked, setChecked] = useState<{ pageId: string; ids: string[] }>({ pageId: '', ids: [] });
  const rangeAnchor = useRef<{ pageId: string; id: string } | null>(null);
  const [removal, setRemoval] = useState<{ pageId: string; ids: string[] } | null>(null);
  const drag = useRef<{ pageId: string; id: string; mode: 'group' | 'order' } | null>(null);
  const [drop, setDrop] = useState<{ id: string; side: 'before' | 'after' | 'group' } | null>(null);
  const checkedLayers = checked.pageId === page.id ? page.elements.filter(e => checked.ids.includes(e.id)) : [];
  const tree = layerTree(page);
  const isProtected = (e: Element) => e.locked || e.role === 'background';
  useEffect(() => {
    setChecked({ pageId: '', ids: [] });
    rangeAnchor.current = null;
    setGroupId('');
    drag.current = null;
    setDrop(null);
  }, [page.id, project.id]);
  const setChecks = (ids: string[]) => {setChecked({pageId:page.id,ids});setSelection(ids);setSelected(current=>ids.includes(current)?current:ids.at(-1)??'');setGroupId('')};
  const checkedIds = checkedLayers.map(e => e.id);
  function checkLayer(id: string, enabled: boolean, shift: boolean) {
    const visible = tree.flatMap(node => node.group && collapsed.includes(node.group.id) ? [] : node.elements).map(e => e.id);
    const anchor = rangeAnchor.current;
    const from = anchor?.pageId === page.id ? visible.indexOf(anchor.id) : -1;
    const to = visible.indexOf(id);
    const range = shift && from >= 0 && to >= 0 ? visible.slice(Math.min(from, to), Math.max(from, to) + 1) : [id];
    setChecks(enabled ? [...new Set([...checkedIds, ...range])] : checkedIds.filter(item => !range.includes(item)));
    rangeAnchor.current = { pageId: page.id, id };
  }
  function askRemove(ids: string[]) {
    if (!page.elements.some(e => ids.includes(e.id) && !isProtected(e))) return;
    setRemoval({ pageId: page.id, ids });
    setDialog('removeLayers');
  }
  const removalLayers = removal?.pageId === page.id ? page.elements.filter(e => removal.ids.includes(e.id)) : [];
  const removable = removalLayers.filter(e => !isProtected(e));
  const protectedCount = removalLayers.length - removable.length;

  function startLayerDrag(event: DragEvent, el: Element, mode: 'group' | 'order') {
    if (isProtected(el)) { event.preventDefault(); return; }
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', el.id);
    drag.current = { pageId: page.id, id: el.id, mode };
  }
  function clearDrag() { drag.current = null; setDrop(null); }
  function layerDrop(event: DragEvent, id: string, mode: 'group' | 'order', commit = false) {
    const source = drag.current;
    if (!source || source.pageId !== page.id || source.mode !== mode || source.id === id) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const side = mode === 'group' ? 'group' : event.clientY < bounds.top + bounds.height / 2 ? 'before' : 'after';
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = 'move';
    if (!commit) { setDrop({ id, side }); return; }
    if (side === 'group') send({ type: 'AssignLayerGroup', pageId: page.id, elementId: source.id, groupId: id || undefined });
    else send({ type: 'InsertLayer', pageId: page.id, elementId: source.id, targetId: id, side });
    clearDrag();
  }
  function leaveDrop(event: DragEvent) {
    if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDrop(null);
  }
  const selectedIds=checkedIds.length?checkedIds:groupId?selection:element?[element.id]:[];
  function choose(id:string,modifiers:boolean|{shiftKey?:boolean;metaKey?:boolean;ctrlKey?:boolean}=false){
    const shift=typeof modifiers==='boolean'?false:Boolean(modifiers.shiftKey),toggle=typeof modifiers==='boolean'?modifiers:Boolean(modifiers.metaKey||modifiers.ctrlKey);
    const visible=tree.flatMap(node=>node.group&&collapsed.includes(node.group.id)?[]:node.elements).map(e=>e.id);
    const anchor=rangeAnchor.current?.pageId===page.id?rangeAnchor.current.id:null;
    const ids=selectTreeRows(visible,checkedIds,id,anchor,shift,toggle);
    setChecks(ids);if(ids.includes(id))setSelected(id);
    if(!shift)rangeAnchor.current={pageId:page.id,id};
    const group=page.groups?.find(g=>g.elementIds.includes(id));if(group)setCollapsed(v=>v.filter(x=>x!==group.id));
  }
  const canGroup = checkedLayers.length > 1 && checkedLayers.every(e => !isProtected(e) && !page.groups?.some(group => group.elementIds.includes(e.id)));
  function groupSelection(ids = checkedIds) {
    if (ids.length < 2) return;
    if (send({ type: 'GroupElements', pageId: page.id, elementIds: ids, name: tools.group })) setChecks([]);

  }
  function copySelection(cut=false){const elements=page.elements.filter(e=>selectedIds.includes(e.id)&&e.role!=='background');if(!elements.length)return;clipboard.current={projectId:project.id,elements:structuredClone(elements),fields:structuredClone(project.sourceContent.fields.filter(f=>elements.some(e=>e.fieldId===f.id)))};if(cut&&!elements.some(e=>e.locked))send({type:'Batch',commands:elements.map(e=>({type:'RemoveElement',pageId:page.id,elementId:e.id}))})}
  function pasteSelection(){const copied=clipboard.current;if(!copied||copied.projectId!==project.id)return;const commands:Command[]=[];const ids:string[]=[];
    for(const original of [...copied.elements].sort((a,b)=>a.z-b.z)){const el=structuredClone(original);el.id=uid();el.locked=false;delete el.role;ids.push(el.id);el.z=Math.max(-1,...page.elements.map(e=>e.z))+ids.length;
      if(el.fieldId){const field=copied.fields.find(f=>f.id===el.fieldId);if(!field)return;el.fieldId=uid();for(const language of ['ru','en','he'] as Locale[])commands.push({type:'UpdateText',fieldId:el.fieldId,locale:language,text:field.values[language],scope:'source'})}
      commands.push({type:'AddElement',pageId:page.id,element:el});
    }send({type:'Batch',commands});setSelected(ids[0]);setSelection(ids);
  }
  function changeFlow(el:Element,boxes:TextRegion['geometry']['flowBoxes']){if(!el.region)return;send({type:'UpdateFlowBox',pageId:page.id,elementId:el.id,region:{...el.region,geometry:{...el.region.geometry,flowBoxes:boxes} as TextRegion['geometry']}})}
  function changeBackground(el:Element){const existing=page.elements.find(item=>item.role==='background'&&item.id!==el.id);if(existing&&!window.confirm(t.replaceBackground))return;send({type:'SetBackground',pageId:page.id,elementId:el.id,enabled:el.role!=='background'})}
  const styleGroup = page.groups?.find(group => group.id === groupId) ?? selectedGroup;
  function styleTargets(scope: typeof styleScope): TypographyTarget[] {
    const pages = scope === 'project' ? project.document.pages : [page];
    return pages.flatMap(target => target.elements
      .filter(e => e.kind === 'text' && e.typography && !e.locked &&
        (scope !== 'layer' || e.id === selected) &&
        (scope !== 'group' || styleGroup?.elementIds.includes(e.id)))
      .map(element => ({ pageId: target.id, element })));
  }
  function applyTypography(targets: TypographyTarget[], synchronize: boolean, patch?: Partial<TypographyIntent>) {
    const { commands } = typographyChanges(targets, patch ? locale : styleSource, patch?false:synchronize, patch);
    if (commands.length && !send({ type: 'Batch', commands })) return false;
    setStyleAffected(commands.map(command => command.elementId));
    return true;
  }
  const bulkElements=checkedLayers.length>1&&!groupId?checkedLayers:[];
  function changeBulkTypography(patch:Partial<TypographyIntent>){
    const targets=bulkElements.filter(e=>e.kind==='text'&&!e.locked).map(element=>({pageId:page.id,element}));
    const commands=targets.flatMap(target=>{let update={...patch};if(update.fontPx!==undefined&&(authoredTypography(target.element,locale).mode??'auto')==='auto'){update={maxFontPx:update.fontPx};}
      return typographyChanges([target],locale,false,update).commands;
    });
    if(commands.length&&send({type:'Batch',commands}))setStyleAffected(commands.map(c=>c.elementId));
  }
  function changeGroupFont(fontFamily: string) {
    applyTypography(styleTargets('group'), false,
      { fontFamily });
  }
  const copyTargets = dialog === 'copyStyle' ? styleTargets(styleScope) : [];
  function renderLayer(e: Element) {
    const title = e.name || (e.kind === 'text' ? resolveText(project, e, locale) : project.assets[e.assetId ?? '']?.name) || e.kind;
    return <div className={styles.layer} key={e.id} data-layer={e.id} data-active={selected === e.id || checkedIds.includes(e.id)} data-selected={checkedIds.includes(e.id)} data-hidden={!isLayerVisible(page,e)}
      data-drop={drop?.id === e.id ? drop.side : undefined}
      onDragOver={event => { if (e.role !== 'background') layerDrop(event, e.id, 'order'); }}
      onDragLeave={leaveDrop}
      onDrop={event => { if (e.role !== 'background') layerDrop(event, e.id, 'order', true); }}>
      <input type="checkbox" aria-label={t.select} checked={checkedIds.includes(e.id)}
        onChange={event => checkLayer(e.id, event.target.checked, (event.nativeEvent as MouseEvent).shiftKey)} />
      <button aria-pressed={selected === e.id} onClick={event => choose(e.id, event)} title={isProtected(e) ? title : `${title} · ${layerLabels.membership}`}
        draggable={!isProtected(e)} onDragStart={event => startLayerDrag(event, e, 'group')} onDragEnd={clearDrag}>
        {e.kind !== 'text' && assets[e.assetId ?? ''] && <img src={assets[e.assetId ?? '']} alt="" draggable={false}/>}
        <span>{e.role === 'background' ? '▧ ' : e.kind === 'text' ? 'T ' : ''}{title}</span><small>z{e.z}</small>
      </button>
      <button aria-label={t.visible} aria-pressed={e.visible} onClick={() => send({ type: 'ToggleVisibility', pageId: page.id, elementId: e.id })}>{e.visible ? '◉' : '○'}</button>
      <button aria-label={t.lock} aria-pressed={e.locked} disabled={e.role === 'background'} onClick={() => send({ type: 'UpdateElement', pageId: page.id, elementId: e.id, patch: { locked: !e.locked } })}>{e.locked ? '▣' : '◇'}</button>
      <span data-reorder title={layerLabels.order} draggable={!isProtected(e)} onDragStart={event => startLayerDrag(event, e, 'order')} onDragEnd={clearDrag}>↕</span>
    </div>;
  }
  function renderGroup(group: NonNullable<typeof page.groups>[number]) {
    const count = group.elementIds.filter(id => checkedIds.includes(id)).length;
    const all = count === group.elementIds.length;
    return <div className={styles.group} data-group={group.id} data-active={groupId === group.id} data-hidden={group.visible === false}
      data-drop={drop?.id === group.id ? drop.side : undefined}
      onDragOver={event => layerDrop(event, group.id, 'group')} onDragLeave={leaveDrop}
      onDrop={event => layerDrop(event, group.id, 'group', true)}>
      <div className={styles.actions}>
        <button aria-label={group.name} aria-expanded={!collapsed.includes(group.id)}
          onClick={() => setCollapsed(current => current.includes(group.id) ? current.filter(id => id !== group.id) : [...current, group.id])}>
          {collapsed.includes(group.id) ? '▸' : '▾'}
        </button>
        <input type="checkbox" aria-label={`${layerLabels.mark} ${group.name}`} checked={all}
          ref={node => { if (node) node.indeterminate = count > 0 && !all; }}
          onChange={() => setChecks(all ? checkedIds.filter(id => !group.elementIds.includes(id)) : [...new Set([...checkedIds, ...group.elementIds])])} />
        <button aria-pressed={groupId === group.id} onClick={() => { setChecks([]);setGroupId(group.id); setSelected(''); setSelection(group.elementIds); }}>
          <span aria-hidden="true">📁 </span>{group.name} ({group.elementIds.length})
        </button>
        <input data-group-name aria-label={tools.group} value={group.name}
          onChange={event => send({ type: 'UpdateGroup', pageId: page.id, groupId: group.id, name: event.target.value, elementIds: group.elementIds })} />
      </div>
      <div className={styles.actions}>
        <button title={group.visible === false ? tc.show : tc.hide} aria-label={group.visible === false ? tc.show : tc.hide}
          aria-pressed={group.visible !== false} onClick={() => send({ type: 'ToggleGroupVisibility', pageId: page.id, groupId: group.id })}>
          {group.visible === false ? '○' : '◉'}
        </button>
        <button title={tools.ungroup} onClick={() => send({ type: 'UngroupElements', pageId: page.id, groupId: group.id })}>⇱</button>
        <button title={t.duplicate} onClick={() => send({ type: 'DuplicateGroup', pageId: page.id, groupId: group.id })}>⧉</button>
        <button title={t.delete} disabled={!page.elements.some(e => group.elementIds.includes(e.id) && !isProtected(e))} onClick={() => askRemove(group.elementIds)}>×</button>
      </div>
    </div>;
  }
  function renderText(el:Element,result?:DerivedLayoutResult){if(!el.region||!el.typography||!result)return null;const intent=typographyFor(el,locale,resolveText(project,el,locale));const renderScale=captureReady?1:canvasWidth/renderWidth;if(result.status!=='fits')return <div className={styles.overflowText} role="alert" style={{fontFamily:intent.fontFamily,fontSize:Math.max(18,intent.minFontPx)*renderScale,lineHeight:intent.lineHeight}} dir={locale==='he'?'rtl':'ltr'}><strong>{o.notFit}</strong><div>{resolveText(project,el,locale)}</div></div>;return <div className={styles.text} dir={result.metadata.direction}>{el.region.geometry.flowBoxes.map(flow=><div key={flow.id} className={styles.flowBox} style={{left:`${flow.box.x*100}%`,top:`${flow.box.y*100}%`,width:`${flow.box.width*100}%`,height:`${flow.box.height*100}%`,padding:intent.paddingPx*renderScale,unicodeBidi:'isolate',direction:result.metadata.direction,fontFamily:intent.fontFamily,fontWeight:intent.fontWeight,fontStyle:intent.italic?'italic':'normal',color:intent.color??'#202020',fontSize:(result.effectiveFontPx??intent.minFontPx)*renderScale,lineHeight:intent.lineHeight,letterSpacing:intent.letterSpacingPx*renderScale,textAlign:intent.align}}>{result.lines.filter(line=>line.flowBoxId===flow.id).map(line=><span className={styles.line} key={`${flow.id}-${line.lineIndex}`} style={{height:`${intent.lineHeight}em`}} dir={result.metadata.direction}>{line.text.replace(/\n$/,'')}</span>)}</div>)}{selected===el.id&&!preview&&<><svg className={styles.regionOverlay} viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-label={t.flow}>{el.region.geometry.kind==='lasso'&&<polygon points={el.region.geometry.polygon.map(p=>`${p.x*1000},${p.y*1000}`).join(' ')} fill="none" stroke="#225f55" strokeWidth="4" strokeDasharray="12 8"/>}{el.region.geometry.flowBoxes.map(flow=><rect key={flow.id} x={flow.box.x*1000} y={flow.box.y*1000} width={flow.box.width*1000} height={flow.box.height*1000} fill="none" stroke="#e05a67" strokeWidth="3" strokeDasharray="8 6"/>)}</svg>{el.region.geometry.kind==='lasso'&&el.region.geometry.polygon.map((point,index)=><button key={index} type="button" className={styles.vertexHandle} aria-label={`${t.lasso} ${index+1}`} style={{left:`${point.x*100}%`,top:`${point.y*100}%`}} onPointerDown={event=>movePolygonPoint(event,el,index)}>•</button>)}</>}</div>}
  return <div className={styles.root} data-theme={theme} data-workspace={guided?'guided':'advanced'} data-guided-format={String(guideFormat&&step==='artwork')} data-panel={mobilePanel??''} tabIndex={-1} dir={interfaceLocale==='he'?'rtl':'ltr'} onKeyDown={event=>{const target=event.target;if(target instanceof HTMLElement&&target.closest('input,textarea,select,[contenteditable=true],[role=dialog]'))return;if(mediaOpen||jsonOpen||dialog)return;const modifier=event.metaKey||event.ctrlKey;const code=event.code;if(modifier&&code==='KeyZ'){event.preventDefault();setHistory(event.shiftKey?redo:undo)}else if(modifier&&code==='KeyY'){event.preventDefault();setHistory(redo)}else if(modifier&&code==='KeyS'){event.preventDefault();setDialog('save')}else if(modifier&&code==='KeyC'){event.preventDefault();copySelection()}else if(modifier&&code==='KeyX'){event.preventDefault();copySelection(true)}else if(modifier&&code==='KeyV'){event.preventDefault();pasteSelection()}else if(modifier&&code==='KeyG'){event.preventDefault();if(event.shiftKey&&selectedGroup)send({type:'UngroupElements',pageId:page.id,groupId:selectedGroup.id});else groupSelection(checkedIds.length ? checkedIds : selectedIds)}else if(modifier&&code==='KeyD'&&element){event.preventDefault();if(selectedGroup)send({type:'DuplicateGroup',pageId:page.id,groupId:selectedGroup.id});else send({type:'Batch',commands:selectedIds.map(id=>({type:'DuplicateElement',pageId:page.id,elementId:id}))})}else if(code==='Escape'){setSelected('');setGroupId('');setSelection([]);setChecks([])}else if(modifier&&['Equal','Minus','Digit0'].includes(code)){event.preventDefault();setZoom(z=>code==='Digit0'?1:limit(z+(code==='Equal'?.1:-.1),.2,5))}else if(['Delete','Backspace'].includes(code)&&(checkedIds.length||selectedIds.length)){event.preventDefault();askRemove(checkedIds.length?checkedIds:selectedIds)}else if(code.startsWith('Arrow')&&element&&!element.locked&&element.role!=='background'){event.preventDefault();const step=event.shiftKey?10:1;const dx=(code==='ArrowRight'?step:code==='ArrowLeft'?-step:0)/page.width;const dy=(code==='ArrowDown'?step:code==='ArrowUp'?-step:0)/page.height;if(selectedGroup){const members=page.elements.filter(e=>selectedGroup.elementIds.includes(e.id));send({type:'MoveGroup',pageId:page.id,groupId:selectedGroup.id,dx:limit(dx,-Math.min(...members.map(e=>e.box.x)),1-Math.max(...members.map(e=>e.box.x+e.box.width))),dy:limit(dy,-Math.min(...members.map(e=>e.box.y)),1-Math.max(...members.map(e=>e.box.y+e.box.height)))})}else send({type:'MoveElement',pageId:page.id,elementId:element.id,box:{...element.box,x:limit(element.box.x+dx,0,1-element.box.width),y:limit(element.box.y+dy,0,1-element.box.height)}})}}}>
    <StudioTooltips/><header className={styles.header}><button type="button" onClick={toggleTheme} aria-label={interfaceLocale==='ru'?'Сменить тему':interfaceLocale==='he'?'החלפת ערכת נושא':'Switch theme'} title={interfaceLocale==='ru'?'Сменить тему':interfaceLocale==='he'?'החלפת ערכת נושא':'Switch theme'}>{theme==='dark'?'☀':'☾'}</button>
    <h1>{t.title}</h1>{guided&&<strong className={styles.guidedTitle}>{project.title==='Untitled'?(project.library?.title[locale]||t.new):project.title}</strong>}<button type="button" data-testid="workspace-toggle" onClick={()=>setGuided(value=>!value)}>{guided?guide.advanced:guide.guided}</button><details><summary>Library</summary><AdminTabs/></details><AdminLogout label={interfaceLocale==='ru'?'Выйти':interfaceLocale==='he'?'יציאה':'Exit'}/><span role="status">{dirty?t.dirty:t.saved}</span>{(['ru','en','he'] as Locale[]).map(l=><button key={l} onClick={()=>setLocale(l)} aria-pressed={locale===l}>{l.toUpperCase()}</button>)}</header>
    {guided&&<GuidedNavigation locale={interfaceLocale} step={step} onStep={setStep} onNext={guidedNext}
      nextDisabled={step==='placement'&&(!actionable.length||placementBusy)}/>}
    <input ref={backgroundInput} hidden type="file" aria-label={guide.art} accept="image/png,image/jpeg,image/webp,image/gif"
      onChange={event=>{const file=event.target.files?.[0];if(file)void upload(file,file.name,'image',true);event.target.value=''}}/>
    <p className={styles.localStorageHint} data-warning>{v31.localWarning}</p><div className={styles.toolbar} onChange={event=>{if((event.target as HTMLElement).matches('input[type=file],select'))(event.target as HTMLElement).closest('details')?.removeAttribute('open')}} onClick={event=>{if((event.target as HTMLElement).closest('button'))(event.target as HTMLElement).closest('details')?.removeAttribute('open')}}>
      <details name="studio-menu" className={styles.menu}><summary>{w.project}</summary><nav>
        <strong>{wc.work}</strong>
        <button data-tooltip={w.newWarning} onClick={()=>project.sourceContent.fields.length||project.document.pages.some(p=>p.elements.length)||project.document.pages.length>1||project.title!=='Untitled'||dirty?setDialog('new'):fresh()}>{t.new}</button>
        <select aria-label={wc.open} data-tooltip={o.open} value="" onChange={event=>{if(event.target.value)guardOpen(()=>void open(event.target.value))}}>
          <option value="">{wc.open}</option>
          {projects.map(p=><option key={p.id} value={p.id}>{p.title} · {new Date(p.updatedAt).toLocaleString(interfaceLocale)} · {p.document.pages.length} {wc.pages} · {wc.saved}</option>)}
        </select>
        {!projects.length&&<small>{wc.empty}</small>}
        <button data-tooltip={o.save} onClick={()=>setDialog('save')} disabled={savingServer}>{wc.save}</button>
        <strong>{wc.portable}</strong>
        <label className={styles.button} data-tooltip={wc.archive}>{wc.import}<input type="file" accept=".zip,.laplapla.zip" aria-label={wc.import} onChange={e=>{const file=e.target.files?.[0];if(file)guardOpen(()=>void importBackup(file));e.target.value=''}}/></label>
        <button data-tooltip={o.backup} onClick={()=>void backup()}>{wc.backup}</button>
        <label className={styles.button} data-tooltip={wc.archive}>{wc.restore}<input type="file" multiple {...{webkitdirectory:''}} onChange={e=>{const files=Array.from(e.target.files??[]);if(files.length)guardOpen(()=>void restoreFolder(files));e.target.value=''}}/></label>
        <strong>{wc.final}</strong>
        <button data-tooltip={o.export} onClick={()=>setDialog('export')} disabled={!fontsReady}>{wc.export}</button>
        <button onClick={()=>openMaterial('draft')}>{ic.draft}</button>
        <button data-tooltip={wc.publish} onClick={()=>openMaterial('publish')} disabled={savingServer||publishing||overflow}>{cc.publishAction}</button>
        <button data-tooltip={hasPublishedReceipt?wc.receipt:ic.openDraft} disabled={!project.publication} onClick={()=>setDialog('manage')}>{hasPublishedReceipt?wc.published:ic.openDraft}</button>
        <strong>{wc.extra}</strong>
        <select aria-label={v31.legacy} data-tooltip={v31.openHelp} value="" onChange={e=>{if(e.target.value)guardOpen(()=>void openServer(e.target.value))}}>
          <option value="">{v31.legacy}</option>{serverProjects.map(p=><option key={p.storyId} value={p.storyId}>{p.title} ({p.status})</option>)}
        </select>
        <button data-tooltip={v31.deleteWarning} onClick={()=>setDialog('delete')} disabled={!projects.some(p=>p.id===project.id)}>{v31.delete}</button>
      </nav></details>
      <details data-advanced-menu name="studio-menu" className={styles.menu}><summary>{w.text}</summary><nav><button onClick={()=>{setStyleSource(locale);setStyleScope('page');setDialog('copyStyle')}}>{tc.apply}</button><button onClick={editJson}>{t.importJson}</button><button onClick={()=>addText()}>{t.text}</button><button data-tooltip={o.lasso} onClick={startPlacement} disabled={!fields.length}>{w.place}</button><button onClick={()=>setDialog('queue')}>{w.queue}</button></nav></details>
      <details data-advanced-menu name="studio-menu" className={styles.menu}><summary>{cc.languages}</summary><nav><button onClick={()=>{setInvalidMetadata(metadataErrors(project.library,true));setDialog('languages')}}>{cc.languages} · RU / EN / HE</button></nav></details>
      <details data-advanced-menu name="studio-menu" className={styles.menu}><summary>{w.media}</summary><nav><label className={styles.button}>{t.image}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm" onChange={e=>{const file=e.target.files?.[0];if(file)void upload(file,file.name);e.target.value=''}}/></label><button onClick={()=>setMediaOpen(true)}>{t.media}</button><label className={styles.button}>{t.background}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm" onChange={e=>{const file=e.target.files?.[0];if(file)void upload(file,file.name,'image',true);e.target.value=''}}/></label></nav></details>
      <details data-advanced-menu name="studio-menu" className={styles.menu}><summary>{w.page}</summary><nav><button onClick={()=>send({type:'AddPage'})}>{t.page}</button><button onClick={()=>send({type:'DuplicatePage',pageId:page.id})}>{t.duplicatePage}</button><button onClick={()=>{setSelected('');setMobilePanel('properties')}}>{t.format}</button><button disabled={project.document.pages.length===1} onClick={()=>send({type:'RemovePage',pageId:page.id})}>{t.deletePage}</button></nav></details>
      <details data-advanced-menu name="studio-menu" className={styles.menu}><summary>{w.view}</summary><nav><label>{wc.ui}<select aria-label={wc.ui} value={interfaceLocale} onChange={event=>changeInterfaceLocale(event.target.value as Locale)}>
        {(['ru','en','he'] as Locale[]).map(l=><option key={l} value={l}>{l.toUpperCase()}</option>)}
      </select></label><button onClick={()=>void openPreview()}>{t.preview}</button><button onClick={()=>togglePanel('layers')}>{t.layers}</button><button onClick={()=>togglePanel('properties')}>{t.properties}</button><button onClick={()=>setZoom(1)}>{t.fit}</button><button onClick={toggleTheme}>{w.theme}</button><button onClick={resetPanels}>{w.reset}</button></nav></details>
      <button title={t.undo} aria-label={t.undo} onClick={()=>setHistory(undo)} disabled={!history.past.length}>↶</button><button title={t.redo} aria-label={t.redo} onClick={()=>setHistory(redo)} disabled={!history.future.length}>↷</button>
    </div>
    {missingAssets.length>0&&<section role="alert"><strong>{cc.missing}</strong><p>{cc.repairHelp}</p>{missingAssets.map(id=><div key={id}><b>{project.assets[id]?.name??id}</b><p>{sourceLocations(project,id).map(v=>`${cc.page} ${v.page} · ${cc.layer} ${v.layer}`).join('; ')}</p><label>{cc.repair}<input type="file" aria-label={`${cc.repair} ${project.assets[id]?.name??id}`} accept="image/*,video/*" onChange={e=>{const file=e.target.files?.[0];if(file)void repairSource(id,file);e.target.value=''}}/></label></div>)}</section>}
    {styleOffer&&<div className={styles.styleOffer}>
      <span>{ic.offer}</span>
      <button onClick={()=>{send({type:'MigrateInheritance',preserve:false});setStyleOffer(false)}}>{ic.inherit}</button>
      <button onClick={()=>{send({type:'MigrateInheritance',preserve:true});setStyleOffer(false)}}>{ic.preserve}</button>
    </div>}{workflowWarning&&<p role="alert">{workflowWarning} <button onClick={()=>setWorkflowWarning('')}>×</button></p>}{notice&&<p role="status">{notice}{project.publication?.status==='draft'&&<><a href={`/admin/bedtime-stories/${project.publication.id}`} target="_blank" rel="noreferrer">{wc.admin}</a><button onClick={()=>openMaterial('publish')}>{t.publish}</button></>}{storageInfo.dashboardUrl&&<a href={storageInfo.dashboardUrl} target="_blank" rel="noreferrer"> Cloudflare Dashboard · {w.login}</a>}<button onClick={()=>setNotice('')}>×</button></p>}
    {placing&&<div className={styles.placement}><strong>{w.place} · {pageNumber} · {locale.toUpperCase()} · {w.placed} {fields.length-pending.length}/{fields.length} · {w.remaining}: {pending.length}</strong><div className={styles.placementMeta}><b>{o.field} {fieldIndex+1} {o.of} {fields.length}</b><span>{currentField?.id}</span><span>{currentField?.textType} · {locale.toUpperCase()}</span></div><div className={styles.placementContent} dir={locale==='he'?'rtl':'ltr'} aria-label={o.full}>{currentField?.values[locale]}</div><small>{placementBusy?t.loading:o.shape}</small><div className={styles.actions}><button disabled={!fieldIndex} onClick={()=>setFieldIndex(i=>i-1)}>{w.previous}</button><button disabled={fieldIndex>=fields.length-1} onClick={()=>setFieldIndex(i=>i+1)}>{w.next}</button><button disabled={!currentField} onClick={()=>{send({type:'SetFieldSkipped',fieldId:currentField.id,skipped:true});setFieldIndex(i=>Math.min(fields.length-1,i+1))}}>{w.skip}</button><button onClick={()=>setSelected('')}>{w.replace}</button><button disabled={!history.past.length} onClick={()=>{setHistory(undo);setFieldIndex(i=>Math.max(0,i-1))}}>{t.undo}</button><button onClick={()=>setDialog('queue')}>{w.queue}</button><button onClick={finishPlacement}>{w.finish}</button></div></div>}

    {element?.typography&&!bulkElements.length&&<div data-advanced-controls className={styles.toolbar} aria-label={t.properties}>
      <label>{t.font}<select aria-label={t.font} value={authoredTypography(rawElement!,locale).fontFamily} onChange={e=>send({type:'UpdateTypography',pageId:page.id,elementId:element.id,forceProperties:['fontFamily'],typography:{...element.typography!,fontFamily:e.target.value}})}>{studioFonts.map(font=><option key={font.family} value={font.css} title={uiFontWarning(font.css)}>{font.family} · {font.locales.join('/').toUpperCase()}</option>)}</select></label>
      <select aria-label={t.size} value={element.typography.mode??'auto'} onChange={e=>send({type:'UpdateTypography',pageId:page.id,elementId:element.id,typography:{...element.typography!,mode:e.target.value as 'auto'|'manual',fontPx:element.typography!.fontPx??element.typography!.maxFontPx}})}><option value="auto">{tools.auto}</option><option value="manual">{tools.manual}</option></select><label>{t.size}<input type="number" min={element.typography.mode==='manual'?1:element.typography.minFontPx} max="500" value={fontSizeDraft} onBlur={()=>{const size=Number(fontSizeDraft),minimum=element.typography!.mode==='manual'?1:element.typography!.minFontPx;if(!fontSizeDraft||!Number.isFinite(size)||size<minimum||size>500)setFontSizeDraft(String(element.typography!.mode==='manual'?element.typography!.fontPx??element.typography!.maxFontPx:element.typography!.maxFontPx))}} onChange={e=>{setFontSizeDraft(e.target.value);const size=Number(e.target.value);if(!e.target.value||!Number.isFinite(size)||size<(element.typography!.mode==='manual'?1:element.typography!.minFontPx)||size>500)return;send({type:'UpdateTypography',pageId:page.id,elementId:element.id,typography:{...element.typography!,...(element.typography!.mode==='manual'?{fontPx:size}:{maxFontPx:size})}})}}/></label>{[-1,1].map(delta=><button key={delta} onClick={()=>{const size=limit((element.typography!.mode==='manual'?element.typography!.fontPx??element.typography!.maxFontPx:element.typography!.maxFontPx)+delta,element.typography!.mode==='manual'?1:element.typography!.minFontPx,500);send({type:'UpdateTypography',pageId:page.id,elementId:element.id,typography:{...element.typography!,...(element.typography!.mode==='manual'?{fontPx:size}:{maxFontPx:size})}})}}>{delta<0?'A−':'A+'}</button>)}<button title={tools.italic} disabled={!studioFonts.find(f=>f.css===element.typography!.fontFamily)?.italic} aria-pressed={element.typography.italic??false} onClick={()=>send({type:'UpdateTypography',pageId:page.id,elementId:element.id,typography:{...element.typography!,italic:!element.typography!.italic}})}>I</button><input aria-label={tools.color} type="color" value={element.typography.color??'#202020'} onChange={e=>send({type:'UpdateTypography',pageId:page.id,elementId:element.id,typography:{...element.typography!,color:e.target.value}})}/><select aria-label={tools.direction} value={element.typography.direction??'auto'} onChange={e=>send({type:'UpdateTypography',pageId:page.id,elementId:element.id,typography:{...element.typography!,direction:e.target.value as 'auto'|'ltr'|'rtl'}})}><option value="auto">{tools.auto}</option><option value="ltr">LTR</option><option value="rtl">RTL</option></select>{!supportsLocale(element.typography.fontFamily,locale)&&<small role="alert">{uiFontWarning(element.typography.fontFamily)}</small>}
      <button disabled={(studioFonts.find(f=>f.css===element.typography!.fontFamily)?.weights.length??2)<2} aria-pressed={element.typography.fontWeight>=700} onClick={()=>send({type:'UpdateTypography',pageId:page.id,elementId:element.id,typography:{...element.typography!,fontWeight:element.typography!.fontWeight>=700?400:700}})}>B</button>
      <label>↕<input aria-label={tools.lineHeight} type="number" min="1" max="3" step=".1" value={element.typography.lineHeight} onChange={e=>send({type:'UpdateTypography',pageId:page.id,elementId:element.id,typography:{...element.typography!,lineHeight:Number(e.target.value)}})}/></label>
      <label>{tc.spacing}<input type="number" step=".1" value={element.typography.letterSpacingPx}
        onChange={event => { if (event.target.value !== '') send({
          type: 'UpdateTypography', pageId: page.id, elementId: element.id,
          typography: { ...element.typography!, letterSpacingPx: Number(event.target.value) },
        }); }} /></label>
      {(['start','center','end'] as const).map((align,i)=><button key={align} aria-pressed={element.typography!.align===align} onClick={()=>send({type:'UpdateTypography',pageId:page.id,elementId:element.id,typography:{...element.typography!,align}})}>{['⇤','↔','⇥'][i]}</button>)}
    </div>}
    {error&&<p role="alert">{error}</p>}{publishedSlug&&<p role="status">{storageInfo.publicSiteUrl?<a href={`${storageInfo.publicSiteUrl}/library/${encodeURIComponent(publishedSlug)}`} target="_blank" rel="noreferrer">Library: {publishedSlug}</a>:`Library: /library/${publishedSlug}`}</p>}{overflow&&<p role="alert">{t.overflow}</p>}
    {fitIssues.some(issue => issue.visible || styleAffected.includes(issue.element.id)) && <div className={styles.fitWarnings}>
      {fitIssues.filter(issue => issue.visible || styleAffected.includes(issue.element.id)).map(({ element, page, languages }) =>
        <p role="alert" key={element.id}>{o.notFit} · {page} · {element.name || element.fieldId || element.id} · {languages.join(', ')}</p>)}
    </div>}
    <div className={styles.layout} data-layers={panels.layers} data-properties={panels.properties}>{guided&&<GuidedQueue locale={interfaceLocale} contentLocale={locale} activeId={activeField} onChoose={chooseGuidedField} scrollKey={project.id+':'+page.id} scrollPositions={guidedQueueScroll.current}
      items={fields.map(field=>{
        const {misplaced}=fieldPlacement(project,field);
        const problem=fitIssues.find(issue=>issue.element.fieldId===field.id&&issue.visible);
        const reports=new Map((capacityCurrent?capacity?.report.diagnostics:[])?.filter(issue=>
          issue.fieldId===field.id&&issue.severity==='blocking'&&issue.locale).map(issue=>
          [`${issue.locale}:${issue.code==='no-tested-capacity'}`,issue]));
        return {id:field.id,text:field.values[locale],status:placementStatus(project,field,failedElementIds),details:<>
          {problem&&<small>{problem.languages.join(' / ')} · {guide.states.overflow}</small>}
          {[...reports].map(([key,issue])=><small key={key}>{issue.locale?.toUpperCase()} · {issue.code==='no-tested-capacity'?guide.overflow:guide.unavailable}</small>)}
          {misplaced.map(({page:from,element:layer})=><button key={layer.id} disabled={layer.locked} onClick={()=>void movePlacedLayer(field,from.id,layer.id)}>{placementCopy.move} · {guide.page} {field.pageNumber}</button>)}
        </>};
      })}>
      <nav aria-label={guide.pages} className={styles.guidedPageNav}>{project.document.pages.map((item,index)=>
        <button key={item.id} aria-pressed={page.id===item.id} onClick={()=>{setActivePage(item.id);setSelected('');setPlacing(false)}}>{guide.page} {index+1}</button>)}</nav>
      {step==='content'&&<section className={styles.guidedContext}>
        <p>{guide.pages}: {project.document.pages.length} · {guide.fields}: {project.sourceContent.fields.filter(field=>!field.removed).length} · RU / EN / HE</p>
        {importChanges!==undefined&&<p>{guide.changed}: {importChanges}</p>}
        <button disabled={capacityBusy||!project.sourceContent.fields.length} onClick={()=>void checkGuidedCapacity()}>{capacityBusy?guide.measuring:guide.measure}</button>
        <p role="status" data-testid="guided-capacity">{capacityError?guide.unavailable:capacityCurrent
          ?`${guide.measured}: ${new Set(capacity?.report.pages.flatMap(item=>item.fields.filter(field=>field.profiles.some(row=>row.complete)).map(field=>field.fieldId))).size}`
          :capacity?guide.stale:guide.pending}</p>
        {capacity&&<details><summary>{guide.details}</summary><textarea readOnly value={JSON.stringify(capacity.report,null,2)}/></details>}
      </section>}
      {step==='artwork'&&<section className={styles.guidedContext}><p>{page.elements.some(item=>item.role==='background')?guide.art:guide.artMissing} · {page.width} × {page.height}</p><button onClick={()=>setMediaOpen(true)}>{guide.browse}</button><button onClick={()=>{setGuideFormat(value=>!value);setPanels(value=>({...value,properties:true}));setMobilePanel('properties')}}>{t.format}</button></section>}
      {step==='export'&&<section className={styles.guidedContext}><p>{w.current} · {locale.toUpperCase()} · PNG / PDF / ZIP</p>
        {publicationPlacementProblems(project,false).length>0&&<p>{guide.issue}</p>}
        <button onClick={()=>openMaterial('draft')}>{guide.draft}</button><button onClick={()=>openMaterial('publish')}>{guide.publish}</button></section>}
    </GuidedQueue>}<WorkspacePanel id="layers" title={t.layers} visible={panels.layers} onVisibility={value=>setPanels(p=>({...p,layers:value}))} reset={panelReset} dock={w.dock}><div className={styles.pages}>{project.document.pages.map((p,i)=><button key={p.id} aria-pressed={p.id===page.id} onClick={()=>{setActivePage(p.id);setSelected('')}}><span className={styles.pageThumb} style={{aspectRatio:`${p.width}/${p.height}`}}>{p.elements.filter(e=>isLayerVisible(p,e)&&e.assetId).sort((a,b)=>(a.role==='background'?-1:0)-(b.role==='background'?-1:0)||a.z-b.z).slice(0,3).map(e=><img key={e.id} src={assets[e.assetId??'']} alt="" style={{position:'absolute',left:`${e.box.x*100}%`,top:`${e.box.y*100}%`,width:`${e.box.width*100}%`,height:`${e.box.height*100}%`,objectFit:'contain',transform:`rotate(${e.rotation}deg)`}}/>)}<span>{i+1}</span></span></button>)}</div><div className={styles.actions}><button title={t.page} aria-label={t.page} onClick={()=>send({type:'AddPage'})}>＋</button><button title={t.duplicatePage} aria-label={t.duplicatePage} onClick={()=>send({type:'DuplicatePage',pageId:page.id})}>⧉</button><button title={t.deletePage} aria-label={t.deletePage} onClick={()=>send({type:'RemovePage',pageId:page.id})} disabled={project.document.pages.length===1}>×</button></div><div className={styles.actions}>
        <button disabled={!page.elements.length || checkedIds.length === page.elements.length} onClick={() => setChecks(page.elements.map(e => e.id))}>{layerLabels.all}</button>
        {checkedLayers.length > 0 && <div className={styles.actions} data-bulk-actions>
          <output>{layerLabels.checked} {checkedLayers.length}</output>
          <button data-tooltip={o.group} disabled={!canGroup} onClick={() => groupSelection()}>{tools.groupAction}</button>
          <button disabled={checkedLayers.every(isProtected)} onClick={() => askRemove(checkedIds)}>{t.delete}</button>
          <button onClick={() => setChecks([])}>{layerLabels.clear}</button>
        </div>}
      </div>
      {!!page.groups?.length && <div className={styles.ungroupDrop} data-group-root data-drop={drop?.id === '' ? drop.side : undefined}
        onDragOver={event => layerDrop(event, '', 'group')} onDragLeave={leaveDrop}
        onDrop={event => layerDrop(event, '', 'group', true)}>{layerLabels.root}</div>}
      {tree.map(node => node.group ? <div key={node.group.id}>{renderGroup(node.group)}
        {!collapsed.includes(node.group.id) && <div className={styles.groupChildren}>{node.elements.map(renderLayer)}</div>}
      </div> : node.elements.map(renderLayer))}</WorkspacePanel>
      <section ref={stageRef} className={styles.stage}><div ref={canvasRef} onPointerDownCapture={drawPlacement} onPointerDown={event=>{if(event.target===event.currentTarget){setSelected('');setSelection([])}}} className={styles.canvas} style={{touchAction:placing?'none':undefined,aspectRatio:`${renderWidth}/${renderHeight}`,width:`${captureReady?renderWidth:Math.round(fitWidth*zoom)}px`}}>{[...page.elements].sort((a,b)=>a.z-b.z).filter(e=>isLayerVisible(page,e)||e.id===captureLayer).map(e=><div key={e.id} data-element={e.id} className={styles.element} style={{left:`${e.box.x*100}%`,top:`${e.box.y*100}%`,width:`${e.box.width*100}%`,height:`${e.box.height*100}%`,transform:`rotate(${e.rotation}deg)`,zIndex:e.role==='background'?0:e.z+1}} onPointerDown={event=>{if(e.role==='background'){event.stopPropagation();setSelected('');setSelection([])}else pointer(event,e,'move')}}>{e.kind==='text'?renderText(e,layouts.find(x=>x.id===e.id)?.result):e.kind==='video'?<video src={assets[e.assetId??'']??''} autoPlay muted loop={e.playback?.loop??true} playsInline crossOrigin="anonymous" style={{width:'100%',height:'100%',objectFit:'contain',pointerEvents:'none'}}/>:<img src={assets[e.assetId??'']??''} alt=""/>}</div>)}{drawPoints.length>0&&<svg data-lasso-path className={styles.freeLasso} viewBox="0 0 1000 1000" preserveAspectRatio="none"><polygon points={drawPoints.map(p=>`${p.x*1000},${p.y*1000}`).join(' ')}/></svg>}{drawBox&&<div data-placement-box className={styles.drawBox} style={{left:`${drawBox.x*100}%`,top:`${drawBox.y*100}%`,width:`${drawBox.width*100}%`,height:`${drawBox.height*100}%`}}/>}{element&&isLayerVisible(page,element)&&!element.locked&&!preview&&!placing&&<div data-selection={element.id} className={styles.selection} style={{left:`${element.box.x*100}%`,top:`${element.box.y*100}%`,width:`${element.box.width*100}%`,height:`${element.box.height*100}%`,transform:`rotate(${element.rotation}deg)`}} onPointerDown={event=>pointer(event,element,'move')}>{(['nw','n','ne','e','se','s','sw','w'] as ResizeHandle[]).map(handle=><span key={handle} className={styles.handle} data-handle={handle} style={{left:handle.includes('w')?'0%':handle.includes('e')?'100%':'50%',top:handle.includes('n')?'0%':handle.includes('s')?'100%':'50%',cursor:`${handle}-resize`}} onPointerDown={event=>pointer(event,element,handle)}/>)}<button title={t.rotation} aria-label={t.rotation} className={styles.rotationHandle} onPointerDown={event=>pointer(event,element,'rotate')}>↻</button></div>}</div></section>
      <WorkspacePanel id="properties" title={t.properties} visible={panels.properties} onVisibility={value=>setPanels(p=>({...p,properties:value}))} reset={panelReset} dock={w.dock}>{bulkElements.length>0&&<BulkTypography elements={bulkElements} locale={locale} uiLocale={interfaceLocale} onChange={changeBulkTypography}/>}    {page.elements.filter(e=>e.kind==='text').flatMap(e=>(['ru','en','he'] as Locale[]).map(language=>{const requested=authoredTypography(e,language).fontFamily,result=resolveFont(requested,language,resolveText(project,e,language));if(!result.substituted&&!result.missing)return null;if(!result.unavailable&&!result.missing&&!selectedIds.includes(e.id))return null;const names=`${requested.split(',')[0]} → ${result.family.split(',')[0]}`;return <p data-font-fallback key={e.id+language} role={result.unavailable||result.missing?'alert':'status'}>{names} · {language.toUpperCase()} · {e.name??e.fieldId??e.id} · {result.unavailable?`${result.unavailableFamily?.split(',')[0]}: ${interfaceLocale==='ru'?'Шрифт недоступен':interfaceLocale==='he'?'הגופן אינו זמין':'Font unavailable'}`:result.missing?(interfaceLocale==='ru'?'Нет подходящего шрифта для всех символов':interfaceLocale==='he'?'אין גופן לכל התווים':'No font covers all characters'):(interfaceLocale==='ru'?'Выбранный шрифт не покрывает символы текста. Автоматически применён совместимый шрифт.':interfaceLocale==='he'?'הגופן שנבחר אינו מכסה את תווי הטקסט. הוחל גופן חלופי תואם.':'The requested font does not cover the text. A compatible font is applied automatically.')}</p>}))}

      {project.inheritanceVersion&&<p>RU → EN / HE</p>}
      {element?.styleInheritance&&locale!=='ru'&&<fieldset><legend>{locale.toUpperCase()} · RU</legend>
        {([...new Set([...Object.keys(authoredTypography(rawElement!,'ru')),'x','y','width','height','rotation',...Object.keys(element.languageGeometry?.[locale]??{})])]).filter(key=>key!=='direction').map(key=>{
          const overridden=Object.prototype.hasOwnProperty.call(element.languageStyles?.[locale]??{},key)||Object.prototype.hasOwnProperty.call(element.languageGeometry?.[locale]??{},key);
          return <div key={key}>{key} · {overridden?ic.custom:'RU'} {overridden&&<button disabled={element.locked} onClick={()=>send({type:'ResetInheritance',pageId:page.id,elementId:element.id,locale:locale as 'en'|'he',property:key})}>↩ RU</button>}</div>;
        })}
        <button disabled={element.locked} onClick={()=>send({type:'ResetInheritance',pageId:page.id,elementId:element.id,locale:locale as 'en'|'he'})}>↩ RU · {element.name??element.id}</button>
      </fieldset>}
      <button disabled={!project.document.pages.some(target => target.elements.some(e => e.kind === 'text' && !e.locked))}
        onClick={() => { setStyleSource(locale); setStyleScope((['layer','group','page','project'] as const).find(scope => styleTargets(scope).length) ?? 'project'); setDialog('copyStyle'); }}>{tc.apply}</button>
      {groupId&&page.groups?.some(g=>g.id===groupId)&&<fieldset><legend>{o.groupFont}</legend><small>{o.locked}</small><select aria-label={o.groupFont} value={(()=>{const fonts=[...new Set(page.elements.filter(e=>page.groups?.find(g=>g.id===groupId)?.elementIds.includes(e.id)&&e.kind==='text').map(e=>authoredTypography(e,locale).fontFamily))];return fonts.length===1?fonts[0]:''})()} onChange={e=>void changeGroupFont(e.target.value)}><option value="">{o.mixed}</option>{studioFonts.map(f=><option key={f.css} value={f.css} title={uiFontWarning(f.css)}>{f.family} · {f.locales.join('/').toUpperCase()}</option>)}</select></fieldset>}<details open={!element}><summary>{t.format} · Library</summary><label>{w.duration}<input type="number" min="0.1" max="120" step="0.1" value={page.durationSeconds??3} onChange={e=>send({type:'SetPageTiming',pageId:page.id,durationSeconds:Number(e.target.value),fps:page.fps??12})}/></label><label>{w.fps}<select value={page.fps??12} onChange={e=>send({type:'SetPageTiming',pageId:page.id,durationSeconds:page.durationSeconds??3,fps:Number(e.target.value)})}>{[10,12,15,24,25,30].map(fps=><option key={fps} value={fps}>{fps}</option>)}</select></label><div className={styles.propertyGrid}><label>{t.width}<input type="number" min="1" max="8192" value={sizeWidth} onChange={e=>setSizeWidth(e.target.value)}/></label><label>{t.height}<input type="number" min="1" max="8192" value={sizeHeight} onChange={e=>setSizeHeight(e.target.value)}/></label></div><select aria-label={t.ratios} defaultValue="" onChange={e=>{if(!e.target.value)return;const [w,h]=e.target.value.split("x");setSizeWidth(w);setSizeHeight(h)}}><option value="">{t.custom}</option><option value="900x1350">900 × 1350</option><option value="1000x1500">1000 × 1500</option><option value="1080x1920">9:16</option><option value="1080x1350">4:5</option><option value="1200x1600">3:4</option><option value="1200x1200">1:1</option><option value="2480x3508">A4 portrait (300 DPI)</option><option value="3508x2480">A4 landscape (300 DPI)</option></select><button onClick={()=>applySize(Number(sizeWidth),Number(sizeHeight))}>{t.apply}</button><label>{t.title}<input value={project.title} onChange={e=>send({type:'RenameProject',title:e.target.value})}/></label><label>{labels.slug}<input value={project.library?.slug||''} disabled={Boolean(project.library?.storyId)} onChange={e=>send({type:'UpdateLibrary',library:{...project.library!,slug:e.target.value}})}/></label><label>{labels.category}<select value={project.library?.category||'stories'} disabled={Boolean(project.library?.storyId)} onChange={e=>send({type:'UpdateLibrary',library:{...project.library!,category:e.target.value as 'stories'|'crafts'|'science'|'art'}})}><option value="stories">Stories</option><option value="crafts">Crafts</option><option value="science">Science</option><option value="art">Art</option></select></label>{(['ru','en','he'] as Locale[]).map(lang=><div key={lang}><label>{lang.toUpperCase()} · {labels.title}<input dir={lang==='he'?'rtl':'ltr'} value={project.library?.title[lang]||''} onChange={e=>send({type:'UpdateLibrary',library:{...project.library!,title:{...project.library!.title,[lang]:e.target.value}}})}/></label><label>{lang.toUpperCase()} · {labels.description}<textarea dir={lang==='he'?'rtl':'ltr'} value={project.library?.description[lang]||''} onChange={e=>send({type:'UpdateLibrary',library:{...project.library!,description:{...project.library!.description,[lang]:e.target.value}}})}/></label></div>)}</details>{element&&<><label>{tools.name}<input value={element.name??''} onChange={e=>send({type:'UpdateElement',pageId:page.id,elementId:element.id,patch:{name:e.target.value}})}/></label>{element.role !== 'background' && !!page.groups?.length && <label>{layerLabels.groupMove}
        <select aria-label={tools.group} value={selectedGroup?.id ?? ''} disabled={element.locked}
          onChange={event => send({ type: 'AssignLayerGroup', pageId: page.id, elementId: element.id, groupId: event.target.value || undefined })}>
          <option value="">{layerLabels.root}</option>
          {page.groups.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}
        </select>
      </label>}{element.kind==='image'&&<button onClick={()=>changeBackground(element)}>{element.role==='background'?t.clearBackground:t.setBackground}</button>}<div className={styles.actions}><button onClick={()=>send({type:'DuplicateElement',pageId:page.id,elementId:element.id})}>{t.duplicate}</button><button disabled={isProtected(element)} onClick={()=>askRemove([element.id])}>{t.delete}</button><button onClick={()=>send({type:'ReorderLayer',pageId:page.id,elementId:element.id,direction:1})}>↑</button><button onClick={()=>send({type:'ReorderLayer',pageId:page.id,elementId:element.id,direction:-1})}>↓</button></div><label className={styles.checkbox}>{t.lock}<input type="checkbox" checked={element.locked} onChange={e=>send({type:'UpdateElement',pageId:page.id,elementId:element.id,patch:{locked:e.target.checked}})}/></label><div className={styles.propertyGrid}>{(['x','y','width','height'] as (keyof Box)[]).map(key=><label key={key}>{key==='width'?t.width.split(',')[0]:key==='height'?t.height.split(',')[0]:key.toUpperCase()} (0–1)<input type="number" step="0.01" min="0" max="1" value={Number(element.box[key].toFixed(4))} onChange={e=>send({type:'ResizeElement',pageId:page.id,elementId:element.id,box:{...element.box,[key]:Number(e.target.value)}})}/></label>)}</div><label>{t.rotation}<input type="number" value={Number(element.rotation.toFixed(2))} onChange={e=>send({type:'RotateElement',pageId:page.id,elementId:element.id,rotation:Number(e.target.value)})}/></label>{!bulkElements.length&&element.kind==='text'&&element.region&&element.typography&&<><TextColor label={o.color} value={element.typography.color??'#202020'} recent={project.recentColors??[]} onChange={color=>send({type:'UpdateTypography',pageId:page.id,elementId:element.id,typography:{...element.typography!,color}})}/><label>{t.binding}<select value={element.fieldId} onChange={e=>send({type:'UpdateElement',pageId:page.id,elementId:element.id,patch:{fieldId:e.target.value}})}>{project.sourceContent.fields.map(f=><option key={f.id} value={f.id}>{f.values[locale]||f.id.slice(0,8)}</option>)}</select></label><div className={styles.actions}><button aria-pressed={scope==='source'} onClick={()=>setScope('source')}>{t.source}</button><button aria-pressed={scope==='local'} onClick={()=>setScope('local')}>{t.local}</button></div><textarea dir={locale==='he'?'rtl':'ltr'} value={resolveText(project,element,locale)} onChange={e=>send({type:'UpdateText',fieldId:element.fieldId!,locale,text:e.target.value,scope,pageId:page.id,elementId:element.id})}/><h3>{t.flow}</h3>{element.region.geometry.flowBoxes.map((flow,index)=><div className={styles.flowEditor} key={flow.id}><strong>{index+1}</strong>{(['x','y','width','height'] as (keyof Box)[]).map(key=><label key={key}>{key}<input type="number" step="0.01" min="0" max="1" value={Number(flow.box[key].toFixed(4))} onChange={e=>changeFlow(element,element.region!.geometry.flowBoxes.map(f=>f.id===flow.id?{...f,box:{...f.box,[key]:Number(e.target.value)}}:f))}/></label>)}<button disabled={element.region!.geometry.flowBoxes.length===1} onClick={()=>changeFlow(element,element.region!.geometry.flowBoxes.filter(f=>f.id!==flow.id).map((f,i)=>({...f,order:i})))}>{t.removeFlow}</button></div>)}<button disabled={element.region.geometry.flowBoxes.length>=4} onClick={()=>{const boxes=element.region!.geometry.flowBoxes;const largest=[...boxes].sort((a,b)=>b.box.width*b.box.height-a.box.width*a.box.height)[0];const split=largest.box.height>=largest.box.width?{...largest.box,height:largest.box.height/2}:{...largest.box,width:largest.box.width/2};const second=largest.box.height>=largest.box.width?{...split,y:largest.box.y+split.height}:{...split,x:largest.box.x+split.width};changeFlow(element,boxes.flatMap(f=>f.id===largest.id?[{...f,box:split},{id:uid(),order:0,box:second}]:[f]).map((f,i)=>({...f,order:i})))}}>{t.addFlow}</button><p role={fitFailures(element).length?'alert':'status'}>{fitFailures(element).length?`${o.notFit}: ${fitFailures(element).join(', ')}`:'RU / EN / HE ✓'}</p></>}</>}</WorkspacePanel></div>
    <footer className={styles.footer}><button className={styles.mobileToggle} aria-label={t.layers} title={t.layers} onClick={()=>setMobilePanel(mobilePanel==='layers'?null:'layers')}>☷</button><button className={styles.mobileToggle} aria-label={t.properties} title={t.properties} onClick={()=>setMobilePanel(mobilePanel==='properties'?null:'properties')}>⚙</button><label>{t.zoom} <input type="range" min="0.2" max="5" step="0.1" value={zoom} onChange={e=>setZoom(Number(e.target.value))}/></label><span>{Math.round(canvasWidth/renderWidth*100)}%</span><button onClick={()=>setZoom(1)}>{t.fit}</button><span>{page.width} × {page.height} px</span></footer>
    {dialog&&<div className={styles.modalBackdrop}><div className={styles.modal} role="dialog" aria-modal="true" aria-label={dialog==='languages'?cc.languages:dialog==='copyStyle'?tc.apply:dialog==='removeLayers'?layerLabels.remove:dialog==='manage'?v31.manage:dialog==='queue'?w.queue:dialog==='export'?w.export:dialog==='publish'?(materialAction==='draft'?cc.draftTitle:cc.publishTitle):dialog==='save'?v31.save:dialog==='delete'?v31.delete:t.new}>{error&&<p role="alert">{error}</p>}
      <h2>{dialog==='languages'?cc.languages:dialog==='copyStyle'?tc.apply:dialog==='removeLayers'?layerLabels.remove:dialog==='manage'?v31.manage:dialog==='queue'?w.queue:dialog==='export'?w.export:dialog==='publish'?(materialAction==='draft'?cc.draftTitle:cc.publishTitle):dialog==='save'?v31.save:dialog==='delete'?v31.delete:t.new}</h2>
      {dialog==='new'&&<><p data-warning>{w.newWarning}</p><p>{project.title}</p><p data-warning>{v31.localWarning}</p>{dirty&&<button disabled={savingServer} onClick={()=>void save().then(saved=>{if(saved){setDialog(null);if(pendingOpen)pendingOpen();else fresh();setPendingOpen(null)}})}>{w.saveNew}</button>}<button onClick={()=>{setDialog(null);if(pendingOpen)pendingOpen();else fresh();setPendingOpen(null)}}>{w.discard}</button></>}
      {dialog==='save'&&<><label>{tools.name}<input value={project.title} onChange={e=>send({type:'RenameProject',title:e.target.value})}/></label><p>{v31.saveInfo}</p><p data-warning>{v31.localWarning}</p><button disabled={savingServer} onClick={()=>void save().then(saved=>{if(saved){setDialog(null);setNotice(`${v31.saved}: ${saved.title}. ${w.project} → ${wc.open}`)}})}>{savingServer?w.busy:v31.save}</button></>}
      {(dialog==='publish'||dialog==='languages')&&<>
      <p>{dialog==='languages'?(metadataErrors(project.library,true).length?cc.incomplete:cc.ready):materialAction==='draft'?ic.draft:t.publish}</p>
      {(['ru','en','he'] as Locale[]).map(l=><fieldset className={styles.materialLocale} key={l} dir={l==='he'?'rtl':'ltr'}><legend>{l.toUpperCase()}</legend>
        {(['title','description'] as const).map(key=><label key={key}>{key==='title'?labels.title:labels.description} · {l.toUpperCase()}
          <textarea aria-invalid={(dialog==='languages'?metadataErrors(project.library,true):invalidMetadata).includes(key+'.'+l)} value={project.library?.[key][l]??''} maxLength={1000}
            onChange={e=>send({type:'UpdateLibrary',library:{...project.library!,[key]:{...project.library![key],[l]:e.target.value}}})}/>
          {(dialog==='languages'?metadataErrors(project.library,true):invalidMetadata).includes(key+'.'+l)&&<small role="alert">{interfaceLocale==='ru'?'Заполните поле':interfaceLocale==='he'?'יש למלא שדה זה':'Complete this field'} · {l.toUpperCase()}</small>}
        </label>)}
      </fieldset>)}
      <label>{labels.category}<select value={project.library?.category} onChange={e=>send({type:'UpdateLibrary',library:{...project.library!,category:e.target.value as 'stories'|'crafts'|'science'|'art'}})}>
      {['stories','crafts','science','art'].map(category=><option key={category}>{category}</option>)}</select></label>
{dialog==='publish'&&<p data-warning>{materialAction==='draft'?ic.publicFiles:w.publishWarning}</p>}<label>{labels.slug}<input value={project.library?.slug??''} disabled={preparing||publishing||Boolean(project.publication)} onChange={e=>send({type:'UpdateLibrary',library:{...project.library!,slug:e.target.value}})}/></label>{dialog==='publish'&&hasAnimation&&<><p data-warning>{v31.animationWarning}</p><label>{v31.frame}<input type="number" min="0" max="120" step="0.1" disabled={preparing||publishing} value={publicationFrame} onChange={e=>setPublicationFrame(Math.max(0,Number(e.target.value)))}/></label></>}
      {dialog==='publish'&&guided&&<p>{guide.pages}: {project.document.pages.length} · RU / EN / HE</p>}
      {dialog==='publish'&&<details open={!guided}><summary>{guide.details}</summary><p>{project.title} · RU / EN / HE · {project.document.pages.length} {v31.pages}</p><p>{v31.publicStorage} · R2 bucket: {storageInfo.bucket??'—'} · bedtime_story/{project.library?.slug}/creative-publication/</p></details>}
      {project.publication&&<p>{ic.updateDraft} · {project.publication.slug}</p>}{dialog==='publish'&&materialAction==='publish'&&project.publication?.status==='draft'&&project.publication.localSignature!==JSON.stringify({document:project.document,sourceContent:project.sourceContent,assets:project.assets,library:project.library})&&<div><p data-warning>{ic.localChanges}</p><button onClick={()=>openMaterial('draft')}>{ic.updateDraft}</button></div>}
      {dialog==='publish'&&materialAction==='publish'&&!project.publication&&<div><p data-warning>{cc.saveFirst}</p><button onClick={()=>openMaterial('draft')}>{ic.draft}</button></div>}
      {dialog==='publish'&&placementIssues.length>0&&<section role="alert" data-placement-issues><strong>{placementCopy.issue}</strong>{placementIssues.map(field=><p key={field.id}><button onClick={()=>goToField(field)}>{placementCopy.page} {field.pageNumber??1} · {field.values[locale]}</button></p>)}</section>}
      {dialog==='publish'&&(!publicationPlan?<button disabled={preparing||placementIssues.length>0} onClick={()=>void preparePublication()}>{preparing?w.busy:v31.prepare}</button>:<><details open={!guided}><summary>{guide.details}</summary><p>{publicationPlan.pages.map((p,i)=>`${i+1}: ${p.page.mode}`).join(' · ')} · {publicationPlan.pages.reduce((sum,p)=>sum+p.files.length,0)} {v31.files} · {publicationPlan.bytes} B · {v31.savings}: {publicationPlan.savings} B</p><ul>{publicationPlan.comparisons.map((comparison,i)=><li key={comparison.pageId}>{i+1} · A: {comparison.aBytes??'—'} B · B: {comparison.bBytes} B → {comparison.selected}</li>)}</ul></details><button disabled={publishing} onClick={()=>{if(materialAction==='draft'||window.confirm(cc.confirmPublish))void publish()}}>{publishing?w.busy:materialAction==='draft'?ic.saveDraft:t.publish}</button></>)}{publicationProgress&&<p role="status">{publicationProgress}</p>}</>}
      {dialog==='manage'&&<>{project.publication&&<div><p>{receiptState} · {project.publication.updatedAt}</p>{project.publication.localSignature!==JSON.stringify({document:project.document,sourceContent:project.sourceContent,assets:project.assets,library:project.library})&&<p role="alert">{ic.localChanges}</p>}<button onClick={()=>openMaterial('draft')}>{ic.updateDraft}</button><button onClick={()=>openMaterial('publish')}>{t.publish}</button>
      <h3>{wc.receipt} · {project.title}</h3>
      {['published','exported'].includes(project.publication.status)&&<a href={`${storageInfo.publicSiteUrl??'https://www.laplapla.com'}/library/${encodeURIComponent(project.publication.slug)}`} target="_blank" rel="noreferrer">{wc.published}</a>}
      <p><a href={`/admin/bedtime-stories/${project.publication.id}`} target="_blank" rel="noreferrer">{wc.admin}</a></p>
      <details><summary>{wc.paths}</summary><p>{storageInfo.bucket}</p>{project.publication.paths?.map(path=><p key={path}><code>{path}</code></p>)}</details>
      {storageInfo.dashboardUrl&&<a href={storageInfo.dashboardUrl} target="_blank" rel="noreferrer">Cloudflare Dashboard</a>}
      </div>}<p>{v31.management}</p>{(project.publication||project.library?.storyId)&&<button onClick={()=>void unpublish()}>{t.unpublish}</button>}<a href="/admin/bedtime-stories" target="_blank" rel="noreferrer">{v31.manage}</a></>}
      {dialog === 'copyStyle' && <>
        <label>{wc.source}<select aria-label={wc.source} value={styleSource} onChange={event=>setStyleSource(event.target.value as Locale)}>
          {(['ru','en','he'] as Locale[]).map(l=><option key={l} value={l}>{l.toUpperCase()}</option>)}
        </select></label>
        <label>{tc.scope}<select value={styleScope} onChange={event => setStyleScope(event.target.value as typeof styleScope)}>
          {(['layer','group','page','project'] as const).map(scope =>
            <option key={scope} value={scope} disabled={!styleTargets(scope).length}>{tc[scope]}</option>)}
        </select></label>
        <p role="alert">{tc.replace}</p>
        <p>{tc.count} {copyTargets.length} · {locale.toUpperCase()}</p>
        <button disabled={!copyTargets.length} onClick={() => {
          if(project.inheritanceVersion){
            send({type:'Batch',commands:copyTargets.flatMap(target=>(['en','he'] as const).map(language=>({type:'ResetInheritance' as const,pageId:target.pageId,elementId:target.element.id,locale:language})))});
            setDialog(null);
          }else if (applyTypography(copyTargets, true)) setDialog(null);
        }}>{t.apply}</button>
      </>}
      {dialog === 'removeLayers' && <>
        <p>{layerLabels.remove} ({removable.length})?</p>
        {protectedCount > 0 && <p data-warning>{layerLabels.protected} ({protectedCount})</p>}
        <button disabled={!removable.length} onClick={() => {
          const ids = removable.map(e => e.id);
          if (!send({ type: 'RemoveLayers', pageId: page.id, elementIds: ids })) return;
          setChecks(checkedIds.filter(id => !ids.includes(id)));
          setSelection(current => current.filter(id => !ids.includes(id)));
          if (ids.includes(selected)) setSelected('');
          setGroupId('');
          setDialog(null);
        }}>{t.delete}</button>
      </>}
      {dialog==='save'&&saveConflict&&<div className={styles.actions}>
        <button onClick={()=>{void open(project.id);setDialog(null);setSaveConflict(false)}}>{guide.latest}</button>
        <button onClick={()=>void backup()}>{guide.backup}</button>
      </div>}
      {dialog==='delete'&&<><p data-warning>{v31.deleteWarning}</p><p>{project.title}</p><button onClick={()=>void deleteProject(project.id,ownerId).then(async()=>{setProjects(await listProjects(ownerId));fresh();setDialog(null)}).catch(e=>setError(errorText(e)))}>{t.remove}</button></>}
      {dialog==='queue'&&project.sourceContent.fields.filter(field=>placementStatus(project,field,failedElementIds)!=='placed').map(field=>{
        const {misplaced}=fieldPlacement(project,field);
        const status=placementStatus(project,field,failedElementIds);
        return <div key={field.id} data-queue-field={field.id}>
          <p><button onClick={()=>goToField(field)}>{field.pageNumber??1} · {field.textType??'body'} · {field.id}</button> {field.values[locale]} · {status==='needs-review'?w.review:status==='skipped'?w.skipped:w.unplaced}</p>
          {misplaced.length===1&&<button disabled={misplaced[0].element.locked||field.removed} onClick={()=>goToField(field)}>{placementCopy.redraw}</button>}
          {misplaced.map(({page:from,element:layer})=><button key={layer.id} disabled={layer.locked||field.removed} onClick={()=>void movePlacedLayer(field,from.id,layer.id)}>{placementCopy.move} · {placementCopy.page} {field.pageNumber}</button>)}
        </div>;
      })}
      {dialog==='export'&&<>{visibleAnimation(project,exportAll?project.document.pages:[page])&&(['png','jpg','webp','pdf'].includes(exportFormat)?<div><p data-warning>{o.static} · {w.startFrame}</p><button aria-pressed={staticConfirmed} onClick={()=>setStaticConfirmed(true)}>{o.continue}</button><button onClick={()=>setDialog(null)}>{w.cancel}</button><button onClick={()=>setExportFormat(webmMime()?'webm':'gif')}>{o.animated}</button></div>:['psd','layers'].includes(exportFormat)?<p data-warning>{o.layers}</p>:null)}<select aria-label={w.export} value={exportFormat} onChange={e=>setExportFormat(e.target.value)}><option value="png">PNG</option><option value="jpg">JPEG</option><option value="webp">WebP</option><option value="pdf">PDF</option><option value="layers">ZIP · PNG layers + JSON</option><option value="psd">PSD (experimental)</option><option value="gif">GIF</option><option value="webm">WebM</option></select><label className={styles.checkbox}><input type="checkbox" checked={exportAll} onChange={e=>setExportAll(e.target.checked)}/>{w.all}</label><p>{exportAll?w.all:w.current} · {locale.toUpperCase()} · {page.width} × {page.height} px</p><button disabled={exporting||overflow||(['png','jpg','webp','pdf'].includes(exportFormat)&&visibleAnimation(project,exportAll?project.document.pages:[page])&&!staticConfirmed)} onClick={()=>void exportFiles()}>{exporting?w.busy:w.download}</button></>}
      <button disabled={savingServer||exporting||preparing||publishing} onClick={()=>{setDialog(null);setPendingOpen(null)}}>{w.cancel}</button>
    </div></div>}
    {jsonOpen&&<div className={styles.modalBackdrop}><div className={styles.modal} role="dialog" aria-modal="true" aria-label={t.importJson}><h2>{t.importJson}</h2><button onClick={()=>void navigator.clipboard.writeText(JSON.stringify(contentExample,null,2)).then(()=>setNotice(cc.copied)).catch(()=>setJsonError(cc.example))}>{cc.example}</button><JsonContentEditor value={jsonInput} onChange={setJsonInput} items={jsonItems}/><button onClick={()=>{try{setJsonItems(parseTextImport(jsonInput));setJsonError('')}catch(e){setJsonItems(null);setJsonError(textImportError(e,interfaceLocale))}}}>{t.checkJson}</button>{jsonError&&<p role="alert">{jsonError}</p>}<button disabled={!jsonItems} onClick={importTexts}>{t.confirmImport}</button><button onClick={()=>setJsonOpen(false)}>{t.close}</button></div></div>}{mediaOpen&&<MediaPicker mode={mediaMode} locale={interfaceLocale} onClose={()=>setMediaOpen(false)} onUpload={(file)=>void upload(file,file.name)} onFixture={async(item)=>{
      try{

        if(!item.sourceUrl&&mediaMode==='live')throw Error(t.error);
        if(item.sourceUrl){
          if(item.rights!=='verified')throw Error(libraryCopy[interfaceLocale].rights);
          const response=await fetch(item.sourceUrl,{mode:'cors',credentials:'omit',redirect:'error'});
          if(!response.ok)throw Error('Media download failed');
          const blob=await response.blob();if(blob.size>5_000_000)throw Error(t.imageError);
          if(!await upload(blob,`${item.provider||'media'}-${item.id}.${blob.type.split('/')[1]||'bin'}`,item.kind==='sticker'?'sticker':'image',false,{provider:item.provider??'external',sourceUrl:item.sourcePage,author:item.author,rights:item.provider==='pexels'||item.provider==='giphy'?'provider-terms':'owner-confirmed',licenseUrl:item.provider==='pexels'?'https://www.pexels.com/license/':item.provider==='giphy'?'https://support.giphy.com/hc/en-us/articles/360020027752-GIPHY-User-Terms-of-Service':undefined}))throw Error(t.imageError);
        }else await upload(await fixtureBlob(item),`${item.id}.png`,item.kind==='sticker'?'sticker':'image');
      }catch(e){setError(e instanceof Error?e.message:failureMessages[interfaceLocale].generic);throw e}
    }}/>}
  </div>;
}

function MediaPicker({mode,locale,onClose,onUpload,onFixture}:{mode:'live'|'fixture';locale:Locale;onClose:()=>void;onUpload:(file:File)=>void;onFixture:(item:Fixture)=>Promise<void>}){
  const t=copy[locale];
  const [tab,setTab]=useState<'all'|'image'|'gif'|'video'|'sticker'|'upload'>('all');
  const [query,setQuery]=useState('');
  const [count,setCount]=useState(12);
  const [warnings,setWarnings]=useState<string[]>([]);
  const [permission,setPermission]=useState(false);
  const [importing,setImporting]=useState(false);
  const [importError,setImportError]=useState('');
  const [chosen,setChosen]=useState<Fixture>();
  const [ownFile,setOwnFile]=useState<File>();
  const [results,setResults]=useState<Fixture[]>([]);
  const [status,setStatus]=useState<'loading'|'ready'|'error'>('loading');
  const [retry,setRetry]=useState(0);
  const live=mode==='live';
  useEffect(()=>{
    const controller=new AbortController();
    setStatus('loading');setResults([]);setWarnings([]);
    if(live&&!query.trim()){setStatus('ready');return()=>controller.abort()}
    const timer=setTimeout(()=>{
      void (async()=>{
        const found:Fixture[]=[];let offset=0;
        for(let page=0;page<Math.ceil(count/12);page++){
          const raw=live?await createTransport('live')({query,tab,offset,signal:controller.signal,lang:locale}):await fixtureSearch({query,offset,signal:controller.signal});
          if(live&&Array.isArray(raw.unavailableSources))setWarnings(raw.unavailableSources);
          const normalized=normalizePage(raw,'all') as NormalizedFixturePage;
          for(const item of normalized.items){
            const match=live?{id:item.providerId,kind:item.mediaType,name:item.providerId,color:'#cfe9ff',provider:item.provider,sourceUrl:item.sourceUrl,previewUrl:item.previewUrl,rights:item.rights?.verificationStatus,author:item.attribution?.author,sourcePage:item.attribution?.sourcePage}:fixtures.find(f=>f.id===fixtureIdMap[item.providerId]);
            if(match&&!found.some(f=>f.id===match.id))found.push(match);
          }
          if(!normalized.hasMore)break;
          offset+=live?12:2;
        }
        if(live&&(tab==='all'||tab==='sticker')){try{const response=await fetch(`/api/admin/media/sticker-assets?limit=200&q=${encodeURIComponent(query)}`,{signal:controller.signal,credentials:'same-origin'});if(!response.ok)throw Error('Catalog unavailable');const data=await response.json() as {stickers:Array<{id:string;title:string;tags?:string[];public_url:string}>};for(const item of data.stickers??[]){if(typeof item.public_url!=='string'||!item.public_url.startsWith('https://'))continue;found.unshift({id:item.id,name:item.title,kind:'sticker',color:'transparent',provider:'laplapla',sourceUrl:item.public_url,previewUrl:item.public_url,sourcePage:item.public_url,rights:'unknown'})} }catch{setWarnings(v=>[...v,'laplapla'])}}
        if(!controller.signal.aborted){setResults(found);setStatus('ready')}
      })().catch(error=>{if(!controller.signal.aborted&&error?.name!=='AbortError')setStatus('error')});
    },live?300:0);
    return()=>{clearTimeout(timer);controller.abort()};
  },[query,retry,live,locale,tab,count]);
  const matches=results.filter(item=>(tab==='all'||item.kind===tab)&& (live||`${item.id} ${item.name}`.toLowerCase().includes(query.toLowerCase())));
  return <div className={styles.modalBackdrop}><div className={styles.modal} role="dialog" aria-modal="true" aria-label={t.media} dir={locale==='he'?'rtl':'ltr'}><button className={styles.modalClose} aria-label={t.close} onClick={onClose}>×</button><h2>{t.media}</h2><p><a href="https://www.pexels.com/license/" target="_blank" rel="noreferrer">Pexels · License</a> · <a href="https://giphy.com/" target="_blank" rel="noreferrer">Powered by GIPHY</a> · <a href="https://support.giphy.com/hc/en-us/articles/360020027752-GIPHY-User-Terms-of-Service" target="_blank" rel="noreferrer">GIPHY Terms</a></p><div className={styles.actions}>{(['all','image','gif','video','sticker','upload'] as const).map((key,i)=><button key={key} aria-pressed={tab===key} onClick={()=>{setTab(key);setCount(12);setChosen(undefined)}}>{[t.all,t.images,t.gifs,t.videos,t.stickers,t.upload][i]}</button>)}</div>{tab==='upload'?<div><label className={styles.button}>{t.upload}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm" onChange={e=>{const file=e.target.files?.[0];if(file){setChosen({id:'upload',name:file.name,kind:'image',color:''});setOwnFile(file)}}}/></label>{ownFile&&<><label><input type="checkbox" checked={permission} onChange={e=>setPermission(e.target.checked)}/>{locale==='ru'?'Подтверждаю право использовать файл':locale==='he'?'אני מאשר זכויות שימוש בקובץ':'I confirm permission to use this file'}</label><button disabled={!permission} onClick={()=>onUpload(ownFile)}>{t.select}</button></>}</div>:<><input maxLength={160} aria-label={t.search} placeholder={t.search} value={query} onChange={e=>{setQuery(e.target.value);setCount(12)}}/>{status==='loading'&&<p role="status">{t.loading}</p>}{warnings.length>0&&<p role="alert">{toolCopy[locale].partial}: {warnings.join(', ')}</p>}{status==='error'&&<p role="alert">{toolCopy[locale].retry} <button onClick={()=>setRetry(value=>value+1)}>{t.search}</button></p>}<div className={styles.mediaGrid}>{matches.slice(0,count).map(item=><button key={`${item.provider||'fixture'}:${item.id}`} aria-pressed={chosen?.id===item.id} onClick={()=>{setChosen(item);setPermission(false);setImportError('');if((item.provider==='pexels'||item.provider==='giphy')&&item.rights!=='restricted'){setImporting(true);void onFixture({...item,rights:'verified'}).catch(error=>setImportError(error instanceof Error?error.message:t.error)).finally(()=>setImporting(false))}}}><span className={styles.mediaPreview} style={{background:item.color}}>{item.previewUrl?<img src={item.previewUrl} alt=""/>:item.id}</span><span>{item.name}</span><small>{item.provider||'LapLapLa'} · {item.kind} · {item.author}</small><span className={styles.mediaChoose}>{t.select}</span></button>)}</div>{status==='ready'&&!matches.length&&<p>{t.empty}</p>}{(count<=matches.length||live&&matches.length>=count)&&<button onClick={()=>setCount(count+12)}>{t.more}</button>}{importError&&<p role="alert">{importError}</p>}{chosen&&<div className={styles.actions}><span>{chosen.name}</span>{chosen.sourcePage&&<a href={chosen.sourcePage} target="_blank" rel="noreferrer">{chosen.author||chosen.provider}</a>}{chosen.kind==='video'&&chosen.sourceUrl&&<video controls preload="metadata" src={chosen.sourceUrl} style={{maxWidth:'100%',maxHeight:200}}/>}{live&&chosen.provider!=='pexels'&&chosen.provider!=='giphy'&&<label><input type="checkbox" checked={permission} onChange={e=>setPermission(e.target.checked)}/>{locale==='ru'?'Подтверждаю право использовать изображение':locale==='he'?'אני מאשר זכויות שימוש בתמונה':'I confirm permission to use this image'}</label>}<button disabled={importing||(live&&!permission&&chosen.provider!=='pexels'&&chosen.provider!=='giphy')} onClick={()=>{setImporting(true);setImportError('');void onFixture({...chosen,rights:'verified'}).catch(error=>setImportError(error instanceof Error?error.message:t.error)).finally(()=>setImporting(false))}}>{t.select}</button>{live&&!permission&&chosen.provider!=='pexels'&&chosen.provider!=='giphy'&&<span role="alert">{libraryCopy[locale].rights}</span>}</div>}</>}</div></div>
}
