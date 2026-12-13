import { createProject } from '../../lib/creative-studio/core';
import { reconcileContent } from '../../lib/creative-studio/content-workflow';
import { contentExample, parseContentImport } from '../../lib/creative-studio/import-text';

const action = {
  ru: 'Сложите полоску бумаги, сравните края и закрепите форму.',
  en: 'Fold the strip of paper, compare the edges, then secure the shape.',
  he: 'קַפְּלוּ את רצועת הנייר, השוו את הקצוות וקבעו את הצורה.',
};

export const syntheticWorkshop = {
  schemaVersion: 2,
  items: [
    {id:'title', type:'title', ru:'Мастерская бумаги', en:'Paper workshop', he:'סדנת נייר'},
    {id:'subtitle', type:'subtitle', ru:'От листа к форме', en:'From sheet to shape', he:'מִדַּף לצורה'},
    {id:'materials', type:'subtitle', ru:'Материалы', en:'Materials', he:'חומרים'},
    {id:'list', type:'list', ru:'Бумага\nКлей\nНожницы', en:'Paper\nGlue\nScissors', he:'נייר\nדבק\nמספריים'},
    ...Array.from({length:9}, (_, index) => {
      const step = index + 1;
      return [
        {id:`heading-${step}`, type:'subtitle', ru:`Шаг ${step}`, en:`Step ${step}`, he:`שלב ${step}`},
        {id:`body-${step}`, type:'body', ru:action.ru.repeat(1 + index % 3), en:action.en.repeat(1 + index % 3),
          he:`${action.he.repeat(1 + index % 3)} (A-${step})`},
      ];
    }).flat(),
  ],
};

export function fixtureProject(complex = false) {
  const project = createProject('browser-test-admin');
  project.id = complex ? 'synthetic-workshop' : 'forest-workshop';
  project.title = complex ? 'Synthetic paper workshop' : 'Лесная мастерская';
  project.sourceContent.fields = reconcileContent(project, parseContentImport(JSON.stringify(complex ? syntheticWorkshop : contentExample)).items);
  if (complex) project.cvcFoundation = {version:1,semantics:Array.from({length:9}, (_, index) => ({
    kind:'group', provenance:'owner-confirmed', keepTogether:true, fieldIds:[`heading-${index+1}`, `body-${index+1}`],
  }))};
  return project;
}
