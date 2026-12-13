const samples={
  ru:['Лесная мастерская','Подготовьте бумагу, ножницы и клей.'],
  en:['Forest workshop','Prepare paper, scissors and glue.'],
  he:['סדנת יער','הכינו נייר, מספריים ודבק.'],
};
function locale(code){
  document.querySelectorAll('[data-locale]').forEach(button=>button.classList.toggle('active',button.dataset.locale===code));
  const sheet=document.querySelector('.sheet');
  sheet.dir=code==='he'?'rtl':'ltr';
  document.querySelector('[data-sheet-title]').textContent=samples[code][0];
  document.querySelector('[data-sheet-copy]').textContent=samples[code][1];
}
document.querySelectorAll('[data-locale]').forEach(button=>button.addEventListener('click',()=>locale(button.dataset.locale)));
document.querySelector('.dark').onclick=()=>document.body.dataset.theme=document.body.dataset.theme==='dark'?'light':'dark';
document.querySelector('[data-advanced]')?.addEventListener('click',()=>document.querySelector('[data-tools]').classList.toggle('hidden'));
document.querySelector('[data-problem]')?.addEventListener('click',()=>locale('he'));
document.querySelector('[data-compare]')?.addEventListener('click',()=>{
  const next={ru:'en',en:'he',he:'ru'}[document.querySelector('[data-locale].active').dataset.locale];
  locale(next);
});
const cards=[...document.querySelectorAll('[data-card]')];
cards.forEach((card,index)=>card.addEventListener('click',()=>{
  cards.forEach(item=>item.setAttribute('aria-pressed',String(item===card)));
  document.querySelector('[data-selected]').textContent=card.dataset.card;
  document.querySelector('[data-summary]').textContent=[
    'Страница 1. Все три локали готовы к просмотру.',
    'Страница 2. Остаётся разместить два текста.',
    'Страница 3. Изображение добавлено. Один текст требует проверки.',
  ][index];
  document.querySelector('[data-diagnostic]').textContent=[
    'Откройте страницу, чтобы проверить публикацию.',
    'Продолжите размещение с поля «Подготовка».',
    'На иврите подпись к диаграмме не помещается.',
  ][index];
}));
document.querySelector('[data-next]').onclick=()=>{
  if(cards.length) location.href='guided.html';
  else {
    const fields=[...document.querySelectorAll('.list button')];
    const current=fields.findIndex(button=>button.classList.contains('selected'));
    fields[current]?.classList.remove('selected');
    fields[Math.min(current+1,fields.length-1)].classList.add('selected');
  }
};
