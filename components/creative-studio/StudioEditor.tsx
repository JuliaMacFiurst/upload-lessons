import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { toBlob } from 'html-to-image';
import { flushSync } from 'react-dom';
import { AdminTabs } from '../AdminTabs';
import { AdminLogout } from '../AdminLogout';
import { capabilities, createProject, dispatch, initialHistory, redo, resolveText, undo, uid, validateProject, withLibraryDefaults, type Box, type Command, type CreativeProject, type Element, type History } from '../../lib/creative-studio/core';
import { deleteProject, getAsset, listProjects, loadProject, putAsset, saveProject } from '../../lib/creative-studio/storage';
import { MAX_LOCAL_IMAGE_PIXELS, validateImageBytes } from '../../lib/creative-studio/media';
import { resolveTextLayout } from '../../spikes/creative-studio-typography/src/typography';
import type { DerivedLayoutResult, Locale, MeasurementAdapter, TextRegion, TypographyIntent } from '../../spikes/creative-studio-typography/src/contracts';
import { fixtureSearch } from '../../spikes/creative-studio-media/fixture.mjs';
import { normalizePage } from '../../spikes/creative-studio-media/contract.mjs';
import { createTransport } from '../../spikes/creative-studio-media/transport.mjs';
import { assertPublishable, type ExportedPage } from '../../lib/creative-studio/library-adapter';
import { apiJson, blobDataUrl, saveServerProject } from '../../lib/creative-studio/server-client';
import styles from '../../pages/admin/creative-studio/studio.module.css';

const copy = {
  ru: { title:'Творческая студия',publish:'Опубликовать',unpublish:'Снять с публикации',new:'Новый',save:'Сохранить',open:'Открыть',remove:'Удалить проект',page:'Добавить страницу',duplicatePage:'Дублировать страницу',deletePage:'Удалить страницу',image:'Загрузить изображение',text:'Текст',lasso:'Лассо',media:'Добавить медиа',undo:'Отменить',redo:'Повторить',preview:'Предпросмотр',export:'Экспорт PNG',layers:'Слои и страницы',properties:'Свойства',source:'Исходный текст',local:'Только здесь',overflow:'Текст не помещается: экспорт недоступен',saved:'Сохранено',dirty:'Не сохранено',duplicate:'Дублировать',delete:'Удалить',font:'Шрифт',size:'Макс. размер',rotation:'Поворот',flow:'Связанные области',addFlow:'Добавить область',removeFlow:'Удалить область',format:'Размер холста',search:'Поиск',select:'Выбрать',close:'Закрыть',upload:'Свой файл',blocked:'Только локальные статические изображения можно добавить на холст',empty:'Ничего не найдено',more:'Ещё',zoom:'Масштаб',fit:'Вписать',lock:'Блокировка',visible:'Видимость',binding:'Поле текста',imageError:'Изображение повреждено или превышает 5 МБ', loading:'Загрузка…', error:'Ошибка', all:'Все', images:'Изображения', gifs:'GIF', videos:'Видео', stickers:'Стикеры' },
  en: { title:'Creative Studio',publish:'Publish',unpublish:'Unpublish',new:'New',save:'Save',open:'Open',remove:'Delete project',page:'Add page',duplicatePage:'Duplicate page',deletePage:'Delete page',image:'Upload image',text:'Text',lasso:'Lasso',media:'Add media',undo:'Undo',redo:'Redo',preview:'Preview',export:'Export PNG',layers:'Layers and pages',properties:'Properties',source:'Source text',local:'Only here',overflow:'Text does not fit: export unavailable',saved:'Saved',dirty:'Unsaved',duplicate:'Duplicate',delete:'Delete',font:'Font',size:'Max size',rotation:'Rotation',flow:'Linked areas',addFlow:'Add area',removeFlow:'Remove area',format:'Canvas size',search:'Search',select:'Select',close:'Close',upload:'Your file',blocked:'Only local static images can be placed on the canvas',empty:'No results',more:'More',zoom:'Zoom',fit:'Fit',lock:'Lock',visible:'Visible',binding:'Text field',imageError:'Image is broken or exceeds 5 MB', loading:'Loading…', error:'Error', all:'All', images:'Images', gifs:'GIF', videos:'Video', stickers:'Stickers' },
  he: { title:'סטודיו יצירה',publish:'פרסום',unpublish:'ביטול פרסום',new:'חדש',save:'שמירה',open:'פתיחה',remove:'מחיקת פרויקט',page:'הוספת עמוד',duplicatePage:'שכפול עמוד',deletePage:'מחיקת עמוד',image:'העלאת תמונה',text:'טקסט',lasso:'לאסו',media:'הוספת מדיה',undo:'ביטול',redo:'ביצוע חוזר',preview:'תצוגה מקדימה',export:'ייצוא PNG',layers:'שכבות ועמודים',properties:'מאפיינים',source:'טקסט מקור',local:'רק כאן',overflow:'הטקסט אינו מתאים: הייצוא חסום',saved:'נשמר',dirty:'לא נשמר',duplicate:'שכפול',delete:'מחיקה',font:'גופן',size:'גודל מרבי',rotation:'סיבוב',flow:'אזורים מקושרים',addFlow:'הוספת אזור',removeFlow:'הסרת אזור',format:'גודל משטח',search:'חיפוש',select:'בחירה',close:'סגירה',upload:'קובץ משלך',blocked:'אפשר להוסיף למשטח רק תמונות סטטיות מקומיות',empty:'לא נמצאו תוצאות',more:'עוד',zoom:'זום',fit:'התאמה',lock:'נעילה',visible:'גלוי',binding:'שדה טקסט',imageError:'התמונה פגומה או גדולה מ־5 MB', loading:'טוען…', error:'שגיאה', all:'הכול', images:'תמונות', gifs:'GIF', videos:'וידאו', stickers:'מדבקות' }
} as const;
const failureMessages={ru:{conflict:'Проект изменён в другой вкладке. Откройте сохранённую версию перед повторным сохранением.',invalid:'Недопустимое положение или форма элемента.',generic:'Не удалось выполнить действие. Повторите попытку.'},en:{conflict:'This project changed in another tab. Reopen the saved version before saving again.',invalid:'Element position or shape is invalid.',generic:'The action failed. Please try again.'},he:{conflict:'הפרויקט השתנה בלשונית אחרת. יש לפתוח מחדש את הגרסה השמורה לפני שמירה חוזרת.',invalid:'המיקום או הצורה של הרכיב אינם תקינים.',generic:'הפעולה נכשלה. יש לנסות שוב.'}} as const;
const libraryCopy={ru:{server:'Сервер',slug:'Адрес материала',category:'Категория',title:'Заголовок',description:'Описание',rights:'Права не подтверждены — только предпросмотр'},en:{server:'Server',slug:'Material address',category:'Category',title:'Title',description:'Description',rights:'Rights unverified — preview only'},he:{server:'שרת',slug:'כתובת הפרסום',category:'קטגוריה',title:'כותרת',description:'תיאור',rights:'הזכויות לא אומתו — תצוגה מקדימה בלבד'}} as const;
const typography: TypographyIntent = { fontFamily:'Arial, sans-serif',fontWeight:700,minFontPx:18,maxFontPx:42,lineHeight:1.24,letterSpacingPx:0,paddingPx:8,align:'start' };
const defaultRegion = (id:string, lasso:boolean):TextRegion => lasso ? {id,geometry:{kind:'lasso',polygon:[{x:0,y:0},{x:1,y:0},{x:1,y:1},{x:.6,y:1},{x:.6,y:.55},{x:.4,y:.55},{x:.4,y:1},{x:0,y:1}],flowBoxes:[{id:uid(),order:0,box:{x:.02,y:.02,width:.36,height:.96}},{id:uid(),order:1,box:{x:.62,y:.02,width:.36,height:.96}}]}} : {id,geometry:{kind:'rect',outline:{x:0,y:0,width:1,height:1},flowBoxes:[{id:uid(),order:0,box:{x:0,y:0,width:1,height:1}}]}};
const limit = (n:number,min:number,max:number) => Math.min(max,Math.max(min,n));
type Fixture = { id:string; kind:'image'|'sticker'|'gif'|'video'; name:string; color:string; provider?:string; sourceUrl?:string; previewUrl?:string; rights?:'unknown'|'verified'|'restricted' };
type NormalizedFixturePage = { items:Array<{provider:string;providerId:string;mediaType:Fixture['kind'];sourceUrl?:string;previewUrl?:string;rights?:{verificationStatus:'unknown'|'verified'|'restricted'}}>;hasMore:boolean };
const fixtures:Fixture[] = [{id:'sun',kind:'image',name:'Sun / Солнце / שמש',color:'#ffc869'},{id:'star',kind:'sticker',name:'Star / Звезда / כוכב',color:'#f8a9bc'},{id:'motion',kind:'gif',name:'Animated GIF',color:'#afa'},{id:'clip',kind:'video',name:'Video preview',color:'#aaa'}];
const fixtureIdMap:Record<string,string>={'local-image':'sun','local-gif':'motion','local-video':'clip','local-sticker':'star'};
function fixtureBlob(item:Fixture):Promise<Blob>{return new Promise((resolve,reject)=>{const canvas=document.createElement('canvas');canvas.width=400;canvas.height=300;const ctx=canvas.getContext('2d');if(!ctx){reject(Error('Canvas unavailable'));return}ctx.fillStyle=item.color;ctx.fillRect(0,0,400,300);ctx.fillStyle='#225f55';ctx.font='bold 48px Arial';ctx.textAlign='center';ctx.fillText(item.id.toUpperCase(),200,165);canvas.toBlob(blob=>blob?resolve(blob):reject(Error('PNG unavailable')),'image/png')})}

export default function StudioEditor({ownerId}:{ownerId:string}){
  const [history,setHistory]=useState<History>(()=>initialHistory(createProject(ownerId)));
  const [locale,setLocale]=useState<Locale>('ru');
  const [activePage,setActivePage]=useState('');
  const [selected,setSelected]=useState('');
  const [savedSnapshot,setSavedSnapshot]=useState('');
  const [baseRevision,setBaseRevision]=useState<number|null>(null);
  const [projects,setProjects]=useState<CreativeProject[]>([]);
  const [serverProjects,setServerProjects]=useState<Array<{id:string;storyId:string;title:string;status:string}>>([]);
  const [savingServer,setSavingServer]=useState(false);
  const [publishing,setPublishing]=useState(false);
  const [publishedSlug,setPublishedSlug]=useState('');
  const [assets,setAssets]=useState<Record<string,string>>({});
  const [error,setError]=useState('');
  const [ready,setReady]=useState(false);
  const [canvasWidth,setCanvasWidth]=useState(390);
  const [zoom,setZoom]=useState(1);
  const [profile,setProfile]=useState<'library'|'pinterest'>('library');
  const [preview,setPreview]=useState(false);
  const [mediaOpen,setMediaOpen]=useState(false);
  const [scope,setScope]=useState<'source'|'local'>('source');
  const canvasRef=useRef<HTMLDivElement>(null);
  const urls=useRef<string[]>([]);
  const project=history.present;
  const page=project.document.pages.find(p=>p.id===activePage)??project.document.pages[0];
  const element=page.elements.find(e=>e.id===selected);
  const t=copy[locale];
  const labels=libraryCopy[locale];
  const errorText=(value:unknown)=>{const message=value instanceof Error?value.message:'';if(/another tab|another session|changed|Conflict/i.test(message))return failureMessages[locale].conflict;if(/Invalid|Missing|geometry|binding|Last page|Canvas size/.test(message))return failureMessages[locale].invalid;return failureMessages[locale].generic};
  const dirty=JSON.stringify(project)!==savedSnapshot;
  const renderWidth=profile==='library'?page.width:1000;
  const renderHeight=profile==='library'?page.height:1500;

  useEffect(()=>{setReady(true);void listProjects(ownerId).then(setProjects).catch(()=>{});void apiJson<{projects:Array<{id:string;storyId:string;title:string;status:string}>}>('/api/admin/creative-studio/projects').then(data=>setServerProjects(data.projects)).catch(()=>{});const objectUrls=urls.current;return()=>{objectUrls.forEach(URL.revokeObjectURL)}},[ownerId]);
  useEffect(()=>{if(!canvasRef.current)return;const observer=new ResizeObserver(entries=>setCanvasWidth(entries[0].contentRect.width));observer.observe(canvasRef.current);return()=>observer.disconnect()},[page.id,zoom]);
  const measurement:MeasurementAdapter=useMemo(()=>({measure(text,{fontPx,intent,direction}){const span=document.createElement('span');span.textContent=text;Object.assign(span.style,{position:'fixed',visibility:'hidden',whiteSpace:'pre',fontFamily:intent.fontFamily,fontWeight:String(intent.fontWeight),fontSize:`${fontPx}px`,letterSpacing:`${intent.letterSpacingPx}px`,direction});document.body.append(span);const result=span.getBoundingClientRect().width;span.remove();return result}}),[]);
  const layouts=ready?page.elements.filter(e=>e.kind==='text'&&e.region&&e.typography).map(e=>({id:e.id,result:resolveTextLayout(resolveText(project,e,locale),locale,e.region!,e.typography!,{id:profile,width:renderWidth*e.box.width,height:renderHeight*e.box.height,devicePixelRatio:1,engineVersion:'spike-dom-v1',requiredFonts:['Arial']},measurement)})):[];
  const overflow=layouts.some(x=>x.result.status!=='fits');
  function send(command:Command){try{const next=dispatch(history,command);setHistory(next);setError('');if(command.type==='AddPage'||command.type==='DuplicatePage'){setActivePage(next.present.document.pages.at(-1)!.id);setSelected('')}if(command.type==='RemovePage'){setActivePage(next.present.document.pages[0].id);setSelected('')}}catch(e){setError(errorText(e))}}
  function fresh(){const p=createProject(ownerId);setHistory(initialHistory(p));setSavedSnapshot('');setBaseRevision(null);setActivePage(p.document.pages[0].id);setSelected('');setAssets({});setError('')}
  async function refreshServer(){try{const response=await apiJson<{projects:Array<{id:string;storyId:string;title:string;status:string}>}>('/api/admin/creative-studio/projects');setServerProjects(response.projects)}catch{setServerProjects([])}}
  async function save():Promise<CreativeProject|null>{
    if(savingServer)return null;
    setSavingServer(true);
    let expected=baseRevision;
    let createdPersisted=false;
    try{
      const saved=await saveServerProject(project,async created=>{
        const local=await saveProject(created,expected);
        expected=local.revision;
        createdPersisted=true;
        setBaseRevision(local.revision);
        setHistory(h=>({...h,present:local}));
      });
      const local=await saveProject(saved,expected);
      setBaseRevision(local.revision);
      setSavedSnapshot(JSON.stringify(local));
      setHistory(h=>({...h,present:local}));
      setProjects(await listProjects(ownerId));
      await refreshServer();
      setError('');
      return local;
    }catch(e){
      if(!createdPersisted)try{const local=await saveProject(project,expected);setBaseRevision(local.revision);setHistory(h=>({...h,present:local}));setProjects(await listProjects(ownerId))}catch{/* preserve the in-memory document */}
      setError(errorText(e));
      return null;
    }finally{setSavingServer(false)}
  }
  async function unpublish(){
    const storyId=project.library?.storyId;if(!storyId)return;
    try{await apiJson(`/api/admin/bedtime-stories/${storyId}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({story:{status:'archived'}})});await openServer(storyId);await refreshServer();setPublishedSlug('')}
    catch(e){setError(e instanceof Error?e.message:failureMessages[locale].generic)}
  }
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
      setHistory(initialHistory(loaded));setSavedSnapshot(JSON.stringify(loaded));setAssets(media);
      setActivePage(loaded.document.pages[0].id);setSelected('');setError('');
    }catch(e){setError(errorText(e))}
  }
  async function open(id:string){if(!id)return;try{const p=withLibraryDefaults(await loadProject(id,ownerId));const loaded:Record<string,string>={};for(const assetId of Object.keys(p.assets)){const blob=await getAsset(assetId);if(blob){loaded[assetId]=URL.createObjectURL(blob);urls.current.push(loaded[assetId])}else if(p.assets[assetId].key&&p.library?.storyId){loaded[assetId]=`/api/admin/creative-studio/projects/${p.library.storyId}/asset?assetId=${encodeURIComponent(assetId)}`}else throw Error(`Missing local media: ${assetId}`)}setAssets(loaded);setHistory(initialHistory(p));setSavedSnapshot(JSON.stringify(p));setBaseRevision(p.revision);setActivePage(p.document.pages[0].id);setSelected('');setError('')}catch(e){setError(errorText(e))}}
  async function upload(file:Blob,name='image.png',kind:'image'|'sticker'='image'){let url='';try{if(!capabilities[project.format].allowedElements.includes(kind))throw Error(t.blocked);await validateImageBytes(file);url=URL.createObjectURL(file);const img=new Image();img.src=url;await img.decode();if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>MAX_LOCAL_IMAGE_PIXELS)throw Error(t.imageError);const id=uid(),elementId=uid();await putAsset(id,file);send({type:'AddAssetElement',pageId:page.id,asset:{id,mime:file.type,name},element:{id:elementId,kind,box:{x:.1,y:.1,width:.45,height:.3},rotation:0,visible:true,locked:false,z:page.elements.length,assetId:id}});setAssets(old=>({...old,[id]:url}));urls.current.push(url);setSelected(elementId);setMediaOpen(false)}catch{if(url)URL.revokeObjectURL(url);setError(t.imageError)}}
  function addText(lasso=false){try{const id=uid(),fieldId=uid();let h=history;for(const [language,text] of Object.entries({ru:'Текст',en:'Text',he:'טקסט'}) as [Locale,string][])h=dispatch(h,{type:'UpdateText',fieldId,locale:language,text,scope:'source'});h=dispatch(h,{type:'AddElement',pageId:page.id,element:{id,kind:'text',box:{x:.12,y:.15,width:.72,height:.28},rotation:0,visible:true,locked:false,z:page.elements.length,fieldId,region:defaultRegion(id,lasso),typography}});setHistory({...h,past:[...history.past,history.present].slice(-50)});setSelected(id);setError('')}catch(e){setError(errorText(e))}}
  function pointer(event:ReactPointerEvent,el:Element,mode:'move'|'resize'){if(el.locked||preview)return;event.preventDefault();event.stopPropagation();setSelected(el.id);const canvas=canvasRef.current;if(!canvas)return;const rect=canvas.getBoundingClientRect();const start={x:event.clientX,y:event.clientY,box:{...el.box}};let next=start.box;const move=(e:PointerEvent)=>{const dx=(e.clientX-start.x)/rect.width,dy=(e.clientY-start.y)/rect.height;next=mode==='move'?{...start.box,x:limit(start.box.x+dx,0,1-start.box.width),y:limit(start.box.y+dy,0,1-start.box.height)}:{...start.box,width:limit(start.box.width+dx,.03,1-start.box.x),height:limit(start.box.height+dy,.03,1-start.box.y)};const node=canvas.querySelector<HTMLElement>(`[data-element="${el.id}"]`);if(node){node.style.left=`${next.x*100}%`;node.style.top=`${next.y*100}%`;node.style.width=`${next.width*100}%`;node.style.height=`${next.height*100}%`}};const end=()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',end);send({type:mode==='move'?'MoveElement':'ResizeElement',pageId:page.id,elementId:el.id,box:next})};window.addEventListener('pointermove',move);window.addEventListener('pointerup',end,{once:true})}
  function movePolygonPoint(event:ReactPointerEvent<HTMLButtonElement>,el:Element,index:number){if(el.locked||preview||el.region?.geometry.kind!=='lasso'||el.rotation!==0)return;event.preventDefault();event.stopPropagation();const handle=event.currentTarget;const parent=(handle.closest('[data-element]') as HTMLElement|null);if(!parent)return;const rect=parent.getBoundingClientRect();let point=el.region.geometry.polygon[index];const move=(e:PointerEvent)=>{point={x:limit((e.clientX-rect.left)/rect.width,0,1),y:limit((e.clientY-rect.top)/rect.height,0,1)};handle.style.left=`${point.x*100}%`;handle.style.top=`${point.y*100}%`};const end=()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',end);if(el.region?.geometry.kind!=='lasso')return;send({type:'UpdateFlowBox',pageId:page.id,elementId:el.id,region:{...el.region,geometry:{...el.region.geometry,polygon:el.region.geometry.polygon.map((p,i)=>i===index?point:p)}}})};window.addEventListener('pointermove',move);window.addEventListener('pointerup',end,{once:true})}
  async function exportPng(){if(capabilities[project.format].export!=='png'||overflow||validateProject(project).length){setError(t.overflow);return}try{await document.fonts.ready;const node=canvasRef.current;if(!node)throw Error('Canvas unavailable');await Promise.all([...node.querySelectorAll('img')].map(img=>img.decode()));const blob=await toBlob(node,{width:node.clientWidth,height:node.clientHeight,canvasWidth:renderWidth,canvasHeight:renderHeight,pixelRatio:1,backgroundColor:'#fff8e8',filter:dom=>!dom.classList?.contains(styles.handle)&&!dom.classList?.contains(styles.regionOverlay)&&!dom.classList?.contains(styles.vertexHandle)});if(!blob||blob.size<100)throw Error('PNG export failed');const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=`${project.id}-${profile}-${locale}.png`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setError('')}catch(e){setError(errorText(e))}}
  async function publish(){
    if(publishing)return;
    setPublishing(true);
    try{
      const saved=await save();
      if(!saved?.library?.storyId)throw Error('Save the project before publishing');
      if(saved.document.pages.length>10||saved.format==='video')throw Error('This format cannot be published from Creative Studio');
      await document.fonts.ready;
      const exports:ExportedPage[]=[];
      for(const [index,target] of saved.document.pages.entries())for(const language of ['ru','en','he'] as Locale[]){
        for(const el of target.elements.filter(e=>e.visible&&e.kind==='text')){
          const layout=resolveTextLayout(resolveText(saved,el,language),language,el.region!,el.typography!,{id:'library',width:target.width*el.box.width,height:target.height*el.box.height,devicePixelRatio:1,engineVersion:'spike-dom-v1',requiredFonts:['Arial']},measurement);
          if(layout.status!=='fits')throw Error(`${language.toUpperCase()}: text does not fit page ${index+1}`);
        }
        flushSync(()=>{setLocale(language);setActivePage(target.id);setProfile('library');setSelected('');setPreview(true)});
        await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
        const node=canvasRef.current;
        if(!node)throw Error('Canvas unavailable');
        await Promise.all([...node.querySelectorAll('img')].map(image=>image.decode()));
        const blob=await toBlob(node,{width:node.clientWidth,height:node.clientHeight,canvasWidth:target.width,canvasHeight:target.height,pixelRatio:1,backgroundColor:'#fff8e8',filter:dom=>!dom.classList?.contains(styles.handle)&&!dom.classList?.contains(styles.regionOverlay)&&!dom.classList?.contains(styles.vertexHandle)});
        if(!blob||blob.size<100)throw Error('Page export failed');
        const bitmap=await createImageBitmap(blob);
        if(bitmap.width!==target.width||bitmap.height!==target.height)throw Error('Export dimensions do not match');
        bitmap.close();
        const uploaded=await apiJson<{key:string;url:string}>(`/api/admin/creative-studio/projects/${saved.library.storyId}/media`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:'export',locale:language,pageNumber:index+1,imageBase64:await blobDataUrl(blob)})});
        exports.push({pageId:target.id,locale:language,key:uploaded.key,url:uploaded.url});
      }
      assertPublishable(saved,exports);
      const response=await apiJson<{project:CreativeProject;slug:string}>(`/api/admin/creative-studio/projects/${saved.library.storyId}/publish`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({exports,expectedUpdatedAt:saved.library.serverUpdatedAt})});
      const local=await saveProject(response.project,saved.revision);
      setBaseRevision(local.revision);setHistory(initialHistory(local));setSavedSnapshot(JSON.stringify(local));
      setProjects(await listProjects(ownerId));await refreshServer();setError('');
      setPublishedSlug(response.slug);
    }catch(e){setError(e instanceof Error?e.message:failureMessages[locale].generic)}finally{setPublishing(false)}
  }
  function changeFlow(el:Element,boxes:TextRegion['geometry']['flowBoxes']){if(!el.region)return;send({type:'UpdateFlowBox',pageId:page.id,elementId:el.id,region:{...el.region,geometry:{...el.region.geometry,flowBoxes:boxes} as TextRegion['geometry']}})}
  function renderText(el:Element,result?:DerivedLayoutResult){if(!el.region||!el.typography||!result)return null;const renderScale=canvasWidth/renderWidth;return <div className={styles.text} dir={locale==='he'?'rtl':'ltr'}>{el.region.geometry.flowBoxes.map(flow=><div key={flow.id} className={styles.flowBox} style={{left:`${flow.box.x*100}%`,top:`${flow.box.y*100}%`,width:`${flow.box.width*100}%`,height:`${flow.box.height*100}%`,padding:el.typography!.paddingPx*renderScale,fontFamily:el.typography!.fontFamily,fontWeight:el.typography!.fontWeight,fontSize:(result.effectiveFontPx??el.typography!.minFontPx)*renderScale,lineHeight:el.typography!.lineHeight,letterSpacing:el.typography!.letterSpacingPx*renderScale,textAlign:el.typography!.align}}>{result.lines.filter(line=>line.flowBoxId===flow.id).map(line=><span className={styles.line} key={`${flow.id}-${line.lineIndex}`} dir={locale==='he'?'rtl':'ltr'}>{line.text}</span>)}</div>)}{selected===el.id&&!preview&&<><svg className={styles.regionOverlay} viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-label={t.flow}>{el.region.geometry.kind==='lasso'&&<polygon points={el.region.geometry.polygon.map(p=>`${p.x*1000},${p.y*1000}`).join(' ')} fill="none" stroke="#225f55" strokeWidth="4" strokeDasharray="12 8"/>}{el.region.geometry.flowBoxes.map(flow=><rect key={flow.id} x={flow.box.x*1000} y={flow.box.y*1000} width={flow.box.width*1000} height={flow.box.height*1000} fill="none" stroke="#e05a67" strokeWidth="3" strokeDasharray="8 6"/>)}</svg>{el.region.geometry.kind==='lasso'&&el.region.geometry.polygon.map((point,index)=><button key={index} type="button" className={styles.vertexHandle} aria-label={`${t.lasso} ${index+1}`} style={{left:`${point.x*100}%`,top:`${point.y*100}%`}} onPointerDown={event=>movePolygonPoint(event,el,index)}>•</button>)}</>}</div>}
  return <div className={styles.root} dir={locale==='he'?'rtl':'ltr'} onKeyDown={event=>{if(event.target instanceof HTMLInputElement||event.target instanceof HTMLTextAreaElement)return;if((event.metaKey||event.ctrlKey)&&event.key==='z'){event.preventDefault();setHistory(event.shiftKey?redo:undo)}else if(event.key==='Delete'&&element){send({type:'RemoveElement',pageId:page.id,elementId:element.id});setSelected('')}}}>
    <header className={styles.header}><h1>{t.title}</h1><AdminTabs/><AdminLogout/><span role="status">{dirty?t.dirty:t.saved}</span>{(['ru','en','he'] as Locale[]).map(l=><button key={l} onClick={()=>setLocale(l)} aria-pressed={locale===l}>{l.toUpperCase()}</button>)}</header>
    <div className={styles.toolbar}><button onClick={fresh}>{t.new}</button><button onClick={()=>void save()} disabled={savingServer}>{savingServer?t.loading:t.save}</button><button onClick={()=>void publish()} disabled={savingServer||publishing||overflow}>{publishing?t.loading:t.publish}</button>{project.library?.storyId&&serverProjects.find(p=>p.storyId===project.library?.storyId)?.status==='exported'&&<button onClick={()=>void unpublish()}>{t.unpublish}</button>}<select aria-label={t.open} value="" onChange={e=>void open(e.target.value)}><option value="">{t.open}</option>{projects.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select><select aria-label={labels.server} value="" onChange={e=>void openServer(e.target.value)}><option value="">{t.open} · {labels.server}</option>{serverProjects.map(p=><option key={p.storyId} value={p.storyId}>{p.title} ({p.status})</option>)}</select><button onClick={()=>void deleteProject(project.id,ownerId).then(async()=>{setProjects(await listProjects(ownerId));fresh()}).catch(e=>setError(errorText(e)))} disabled={!projects.some(p=>p.id===project.id)}>{t.remove}</button><button onClick={()=>setHistory(undo)} disabled={!history.past.length}>{t.undo}</button><button onClick={()=>setHistory(redo)} disabled={!history.future.length}>{t.redo}</button><button onClick={()=>send({type:'AddPage'})}>{t.page}</button><button onClick={()=>addText()}>{t.text}</button><button onClick={()=>addText(true)}>{t.lasso}</button><label className={styles.button}>{t.image}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const file=e.target.files?.[0];if(file)void upload(file,file.name);e.target.value=''}}/></label><button onClick={()=>setMediaOpen(true)}>{t.media}</button><select aria-label={t.export} value={profile} onChange={e=>setProfile(e.target.value as 'library'|'pinterest')}><option value="library">Library</option><option value="pinterest">Pinterest</option></select><button onClick={()=>setPreview(!preview)} aria-pressed={preview}>{t.preview}</button><button onClick={()=>void exportPng()} disabled={overflow}>{t.export}</button></div>
    {error&&<p role="alert">{error}</p>}{publishedSlug&&<p role="status">Library: /library/{publishedSlug}</p>}{overflow&&<p role="alert">{t.overflow}</p>}
    <div className={styles.layout}><aside><h2>{t.layers}</h2><div className={styles.pages}>{project.document.pages.map((p,i)=><button key={p.id} aria-pressed={p.id===page.id} onClick={()=>{setActivePage(p.id);setSelected('')}}>{i+1}</button>)}</div><button onClick={()=>send({type:'DuplicatePage',pageId:page.id})}>{t.duplicatePage}</button><button onClick={()=>send({type:'RemovePage',pageId:page.id})} disabled={project.document.pages.length===1}>{t.deletePage}</button>{[...page.elements].sort((a,b)=>b.z-a.z).map(e=><div className={styles.layer} key={e.id}><button aria-pressed={selected===e.id} onClick={()=>setSelected(e.id)}>{e.kind} {e.id.slice(0,4)}</button><button aria-label={t.visible} onClick={()=>send({type:'ToggleVisibility',pageId:page.id,elementId:e.id})}>{e.visible?'◉':'○'}</button></div>)}</aside>
      <section className={styles.stage}><div ref={canvasRef} className={styles.canvas} style={{aspectRatio:`${renderWidth}/${renderHeight}`,width:`min(100%, ${Math.round(390*zoom)}px)`}}>{[...page.elements].sort((a,b)=>a.z-b.z).filter(e=>e.visible).map(e=><div key={e.id} data-element={e.id} className={styles.element} style={{left:`${e.box.x*100}%`,top:`${e.box.y*100}%`,width:`${e.box.width*100}%`,height:`${e.box.height*100}%`,transform:`rotate(${e.rotation}deg)`,zIndex:e.z}} onPointerDown={event=>pointer(event,e,'move')}>{e.kind==='text'?renderText(e,layouts.find(x=>x.id===e.id)?.result):<img src={assets[e.assetId??'']??''} alt=""/>}{!preview&&selected===e.id&&<span className={styles.handle} onPointerDown={event=>pointer(event,e,'resize')}>↘</span>}</div>)}</div><label>{t.zoom} <input type="range" min="0.5" max="1.5" step="0.1" value={zoom} onChange={e=>setZoom(Number(e.target.value))}/></label><button onClick={()=>setZoom(1)}>{t.fit}</button></section>
      <aside><h2>{t.properties}</h2><label>{t.format}<select value={`${page.width}x${page.height}`} onChange={e=>{const [width,height]=e.target.value.split('x').map(Number);send({type:'ChangeCanvasFormat',width,height})}}><option value="900x1350">900 × 1350</option><option value="1000x1500">1000 × 1500</option><option value="1200x1200">1200 × 1200</option><option value="1080x1920">1080 × 1920</option></select></label><label>{t.title}<input value={project.title} onChange={e=>send({type:'RenameProject',title:e.target.value})}/></label><label>{labels.slug}<input value={project.library?.slug||''} disabled={Boolean(project.library?.storyId)} onChange={e=>send({type:'UpdateLibrary',library:{...project.library!,slug:e.target.value}})}/></label><label>{labels.category}<select value={project.library?.category||'stories'} disabled={Boolean(project.library?.storyId)} onChange={e=>send({type:'UpdateLibrary',library:{...project.library!,category:e.target.value as 'stories'|'crafts'|'science'|'art'}})}><option value="stories">Stories</option><option value="crafts">Crafts</option><option value="science">Science</option><option value="art">Art</option></select></label>{(['ru','en','he'] as Locale[]).map(lang=><div key={lang}><label>{lang.toUpperCase()} · {labels.title}<input dir={lang==='he'?'rtl':'ltr'} value={project.library?.title[lang]||''} onChange={e=>send({type:'UpdateLibrary',library:{...project.library!,title:{...project.library!.title,[lang]:e.target.value}}})}/></label><label>{lang.toUpperCase()} · {labels.description}<textarea dir={lang==='he'?'rtl':'ltr'} value={project.library?.description[lang]||''} onChange={e=>send({type:'UpdateLibrary',library:{...project.library!,description:{...project.library!.description,[lang]:e.target.value}}})}/></label></div>)}{element&&<><div className={styles.actions}><button onClick={()=>send({type:'DuplicateElement',pageId:page.id,elementId:element.id})}>{t.duplicate}</button><button onClick={()=>{send({type:'RemoveElement',pageId:page.id,elementId:element.id});setSelected('')}}>{t.delete}</button><button onClick={()=>send({type:'ReorderLayer',pageId:page.id,elementId:element.id,direction:1})}>↑</button><button onClick={()=>send({type:'ReorderLayer',pageId:page.id,elementId:element.id,direction:-1})}>↓</button></div><label>{t.lock}<input type="checkbox" checked={element.locked} onChange={e=>send({type:'UpdateElement',pageId:page.id,elementId:element.id,patch:{locked:e.target.checked}})}/></label>{(['x','y','width','height'] as (keyof Box)[]).map(key=><label key={key}>{key}<input type="number" step="0.01" min="0" max="1" value={element.box[key]} onChange={e=>send({type:'ResizeElement',pageId:page.id,elementId:element.id,box:{...element.box,[key]:Number(e.target.value)}})}/></label>)}<label>{t.rotation}<input type="number" value={element.rotation} onChange={e=>send({type:'RotateElement',pageId:page.id,elementId:element.id,rotation:Number(e.target.value)})}/></label>{element.kind==='text'&&element.region&&element.typography&&<><label>{t.binding}<select value={element.fieldId} onChange={e=>send({type:'UpdateElement',pageId:page.id,elementId:element.id,patch:{fieldId:e.target.value}})}>{project.sourceContent.fields.map(f=><option key={f.id} value={f.id}>{f.values[locale]||f.id.slice(0,8)}</option>)}</select></label><div className={styles.actions}><button aria-pressed={scope==='source'} onClick={()=>setScope('source')}>{t.source}</button><button aria-pressed={scope==='local'} onClick={()=>setScope('local')}>{t.local}</button></div><textarea dir={locale==='he'?'rtl':'ltr'} value={resolveText(project,element,locale)} onChange={e=>send({type:'UpdateText',fieldId:element.fieldId!,locale,text:e.target.value,scope,pageId:page.id,elementId:element.id})}/><label>{t.font}<select value={element.typography.fontFamily} onChange={e=>send({type:'UpdateTypography',pageId:page.id,elementId:element.id,typography:{...element.typography!,fontFamily:e.target.value}})}><option>Arial, sans-serif</option><option>Georgia, serif</option></select></label><label>{t.size}<input type="number" min="18" max="100" value={element.typography.maxFontPx} onChange={e=>send({type:'UpdateTypography',pageId:page.id,elementId:element.id,typography:{...element.typography!,maxFontPx:Number(e.target.value)}})}/></label><h3>{t.flow}</h3>{element.region.geometry.flowBoxes.map((flow,index)=><div className={styles.flowEditor} key={flow.id}><strong>{index+1}</strong>{(['x','y','width','height'] as (keyof Box)[]).map(key=><label key={key}>{key}<input type="number" step="0.01" min="0" max="1" value={flow.box[key]} onChange={e=>changeFlow(element,element.region!.geometry.flowBoxes.map(f=>f.id===flow.id?{...f,box:{...f.box,[key]:Number(e.target.value)}}:f))}/></label>)}<button disabled={element.region!.geometry.flowBoxes.length===1} onClick={()=>changeFlow(element,element.region!.geometry.flowBoxes.filter(f=>f.id!==flow.id).map((f,i)=>({...f,order:i})))}>{t.removeFlow}</button></div>)}<button disabled={element.region.geometry.flowBoxes.length>=4} onClick={()=>{const boxes=element.region!.geometry.flowBoxes;const largest=[...boxes].sort((a,b)=>b.box.width*b.box.height-a.box.width*a.box.height)[0];const split=largest.box.height>=largest.box.width?{...largest.box,height:largest.box.height/2}:{...largest.box,width:largest.box.width/2};const second=largest.box.height>=largest.box.width?{...split,y:largest.box.y+split.height}:{...split,x:largest.box.x+split.width};changeFlow(element,boxes.flatMap(f=>f.id===largest.id?[{...f,box:split},{id:uid(),order:0,box:second}]:[f]).map((f,i)=>({...f,order:i})))}}>{t.addFlow}</button><p>{layouts.find(x=>x.id===element.id)?.result.status}</p></>}</>}</aside></div>
    {mediaOpen&&<MediaPicker locale={locale} onClose={()=>setMediaOpen(false)} onUpload={(file)=>void upload(file,file.name)} onFixture={(item)=>void (async()=>{
      try{
        if(item.sourceUrl){
          if(item.rights!=='verified')throw Error(libraryCopy[locale].rights);
          const response=await fetch(item.sourceUrl,{mode:'cors',credentials:'omit',redirect:'error'});
          if(!response.ok)throw Error('Media download failed');
          const blob=await response.blob();
          await upload(blob,`${item.provider||'media'}-${item.id}.png`,item.kind==='sticker'?'sticker':'image');
        }else await upload(await fixtureBlob(item),`${item.id}.png`,item.kind==='sticker'?'sticker':'image');
      }catch(e){setError(e instanceof Error?e.message:failureMessages[locale].generic)}
    })()}/>}
  </div>;
}

function MediaPicker({locale,onClose,onUpload,onFixture}:{locale:Locale;onClose:()=>void;onUpload:(file:File)=>void;onFixture:(item:Fixture)=>void}){
  const t=copy[locale];
  const [tab,setTab]=useState<'all'|'image'|'gif'|'video'|'sticker'|'upload'>('all');
  const [query,setQuery]=useState('');
  const [count,setCount]=useState(2);
  const [chosen,setChosen]=useState<Fixture>();
  const [results,setResults]=useState<Fixture[]>([]);
  const [status,setStatus]=useState<'loading'|'ready'|'error'>('loading');
  const [retry,setRetry]=useState(0);
  const live=typeof window!=='undefined'&&window.location.port!=='4271';
  useEffect(()=>{
    const controller=new AbortController();
    setStatus('loading');setResults([]);
    if(live&&!query.trim()){setStatus('ready');return()=>controller.abort()}
    const timer=setTimeout(()=>{
      void (async()=>{
        const found:Fixture[]=[];let offset=0;
        for(let page=0;page<10;page++){
          const raw=live?await createTransport('live')({query,tab,offset,signal:controller.signal,lang:locale}):await fixtureSearch({query,offset,signal:controller.signal});
          const normalized=normalizePage(raw,'all') as NormalizedFixturePage;
          for(const item of normalized.items){
            const match=live?{id:item.providerId,kind:item.mediaType,name:item.providerId,color:'#cfe9ff',provider:item.provider,sourceUrl:item.sourceUrl,previewUrl:item.previewUrl,rights:item.rights?.verificationStatus}:fixtures.find(f=>f.id===fixtureIdMap[item.providerId]);
            if(match&&!found.some(f=>f.id===match.id))found.push(match);
          }
          if(!normalized.hasMore)break;
          offset+=live?12:2;
        }
        if(!controller.signal.aborted){setResults(found);setStatus('ready')}
      })().catch(error=>{if(!controller.signal.aborted&&error?.name!=='AbortError')setStatus('error')});
    },live?300:0);
    return()=>{clearTimeout(timer);controller.abort()};
  },[query,retry,live,locale,tab]);
  const matches=results.filter(item=>(tab==='all'||item.kind===tab)&&`${item.id} ${item.name}`.toLowerCase().includes(query.toLowerCase()));
  return <div className={styles.modalBackdrop}><div className={styles.modal} role="dialog" aria-modal="true" aria-label={t.media} dir={locale==='he'?'rtl':'ltr'}><div className={styles.actions}><h2>{t.media}</h2><button onClick={onClose}>{t.close}</button></div><div className={styles.actions}>{(['all','image','gif','video','sticker','upload'] as const).map((key,i)=><button key={key} aria-pressed={tab===key} onClick={()=>{setTab(key);setCount(2);setChosen(undefined)}}>{[t.all,t.images,t.gifs,t.videos,t.stickers,t.upload][i]}</button>)}</div>{tab==='upload'?<label className={styles.button}>{t.upload}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const file=e.target.files?.[0];if(file)onUpload(file)}}/></label>:<><input aria-label={t.search} placeholder={t.search} value={query} onChange={e=>{setQuery(e.target.value);setCount(2)}}/>{status==='loading'&&<p role="status">{t.loading}</p>}{status==='error'&&<p role="alert">{t.error} <button onClick={()=>setRetry(value=>value+1)}>{t.search}</button></p>}<div className={styles.mediaGrid}>{matches.slice(0,count).map(item=><button key={`${item.provider||'fixture'}:${item.id}`} aria-pressed={chosen?.id===item.id} onClick={()=>setChosen(item)}><span className={styles.mediaPreview} style={{background:item.color}}>{item.previewUrl?<img src={item.previewUrl} alt=""/>:item.id}</span><span>{item.name}</span><small>{item.provider||'LapLapLa'} · {item.kind}</small></button>)}</div>{status==='ready'&&!matches.length&&<p>{t.empty}</p>}{count<matches.length&&<button onClick={()=>setCount(count+2)}>{t.more}</button>}{chosen&&<div className={styles.actions}><span>{chosen.name}</span><button disabled={chosen.kind==='gif'||chosen.kind==='video'||(live&&chosen.rights!=='verified')} onClick={()=>onFixture(chosen)}>{t.select}</button>{(chosen.kind==='gif'||chosen.kind==='video'||(live&&chosen.rights!=='verified'))&&<span>{live?libraryCopy[locale].rights:t.blocked}</span>}</div>}</>}</div></div>
}
