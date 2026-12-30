// Authorial handoff of 28 October. Incoming text is never loaded from a save.
import {T} from './scenario-rework.js';
import {W} from './warm-moments.js';
export const SPEAKERS={
 armin:{name:'Армин',short:'Армин',role:'Разведкорпус',portrait:'armin'},
 hange:{name:'Ханджи Зоэ',short:'Ханджи',role:'Из записной книжки',portrait:'notebook'},
 moblit:{name:'Моблит Бернер',short:'Моблит',role:'Сохранённая приписка',portrait:'notebook'},
 levi:{name:'Леви',short:'Леви',role:'Переданная записка'},
 eren:{name:'Эрен Йегер',short:'Эрен',role:'Пути'},
 player:{name:'Ты',short:'Ты',role:'Ответ'},
 organizer:{name:'Организатор',short:'Организатор',role:'Личное письмо'},
 archive:{name:'Найденная запись',short:'Запись',role:'Архив'}
};
export const say=(text,speakerId='armin',sourceType='conversation')=>({text,speakerId,sourceType});
const line=(id,speaker='armin',source='conversation')=>say(T(id),speaker,source);
const warm=(id,speaker='armin',source='conversation')=>({...say(W(id),speaker,source),textId:id});
export const OPENING={
 greeting:warm('OPEN.S3.SETTLE.01'),question:warm('OPEN.S3.SETTLE.02','player'),settle:warm('OPEN.S3.SETTLE.03'),reason:line('S3.reason'),
 noteFound:line('S3.noteFound'),noteKept:line('S3.noteKept'),
 independenceQuestion:line('C1.question','player'),independence:line('C1.independence')
};
export const PROLOGUE=[OPENING.greeting,OPENING.question,OPENING.settle,OPENING.reason,OPENING.noteFound,OPENING.noteKept];
const scene=(id,sceneId,intro,attachments,success)=>({id,sceneId,intro,attachments,success});
export const DIALOGUES=[
 scene(1,'orders',[line('C1.intro')],['orders-workspace'],[line('C1.success')]),
 scene(2,'courtyard',[line('C2.intro'),line('C2.moblit','moblit','annotation'),line('C2.rule'),line('C2.remainder')],['courtyard','map'],[line('C2.success')]),
 scene(3,'notebook',[line('C3.hange','hange','notebook'),line('C3.moblit','moblit','annotation'),line('C3.intro')],['cipher-lab','hange-note'],[line('C3.success')]),
 scene(4,'archive',[line('C4.intro')],['comparison','archive-manifest'],[line('C4.success')]),
 scene(5,'audit',[line('C5.intro'),line('C5.levi','levi','forwarded'),line('C5.action')],['audit-log','levi-order'],[line('C5.success')]),
 scene(6,'supply',[line('C6.intro'),line('C6.search')],['portal-workspace'],[line('C6.success')]),
 scene(7,'recovery',[line('C7.intro'),line('C7.levi','levi','forwarded')],['recovery-plan'],[line('C7.success'),line('C7.successLevi','levi','forwarded')]),
 scene(8,'warning',[line('C8.intro')],['n17'],[line('C8.checked')])
];
DIALOGUES[3].event=say('');
DIALOGUES[5].observation=[];
export const EVENT_DIALOGUE={
 'C1.revealed':[],'C1.rejected':[line('C1.reference')],
 'C2.metadata':[line('C2.reference')],
 'C3.folder-open':[line('C3.folder')],
 'C4.manifest':[line('C4.manifest')],
 'C4.signatures':[line('C4.signatures')],
 'C4.timeline':[line('C4.reference')],
 'C5.compared':[],
 'C6.backup':[line('C6.moblit','moblit','annotation')],
 'C6.linked':[line('C6.linked'),line('C6.experimentIntro')],
 'C6.experiment':[line('C6.experimentHange','hange','notebook'),line('C6.experimentMoblit','moblit','annotation')],
 'C6.project':[line('C6.project')],
 'C7.execution':[],'C7.saved':[],'C7.closed':[],
 'C8.checked':[line('C8.checked')]
};
export const PATHS_DIALOGUE=[line('C8.eren','eren','paths'),line('C8.question','player','reply'),line('C8.erenReply','eren','paths'),line('C8.armin')];
export const EPILOGUE_MESSAGES=[line('C8.loop','eren','paths'),line('C8.return'),line('F.envelope')];
export const COURTYARD_NOTE='Изображение для разработки';
export const CIPHER_ANNOTATION='Моблит · на полях: '+T('C3.moblit');
export const NOTEBOOK_ASIDE=T('C3.moblit');
export const ARCHIVE_NOTES={
 'warm-two':{title:'На полях конверта',speakerId:'hange',openId:'WARM.C2.ENVELOPE.OPEN',lines:[['Ханджи · приписка на конверте',W('WARM.C2.ENVELOPE.01'),'WARM.C2.ENVELOPE.01'],['Моблит · приписка ниже',W('WARM.C2.ENVELOPE.02'),'WARM.C2.ENVELOPE.02']]},
 'hange-note':{title:'Пометки Ханджи',speakerId:'hange',art:'notebook',lines:[['Ханджи',T('C3.hange')],['Моблит',T('C3.moblit')]]},
 'warm-four':{title:'Приписка Ханджи и Леви',speakerId:'hange',openId:'WARM.C4.NOTE.OPEN',lines:[['Ханджи · архивная приписка',W('WARM.C4.NOTE.01'),'WARM.C4.NOTE.01'],['Леви · ответ на полях',W('WARM.C4.NOTE.02'),'WARM.C4.NOTE.02'],['Ханджи · ниже',W('WARM.C4.NOTE.03'),'WARM.C4.NOTE.03']]},
 'warm-seven':{title:'Можно выдохнуть',speakerId:'armin',openId:'WARM.C7.BREATH.OPEN',lines:[['Армин',W('WARM.C7.BREATH.01'),'WARM.C7.BREATH.01'],['Леви · приписка к ответу',W('WARM.C7.BREATH.02'),'WARM.C7.BREATH.02'],['Армин',W('WARM.C7.BREATH.03'),'WARM.C7.BREATH.03']]},
 'levi-order':{title:'Записка Леви',speakerId:'levi',lines:[['Леви',T('C5.levi')]]},
 'judge-memory':{title:'На полях дела',speakerId:'armin',lines:[['Армин',T('C5.reference')]]},
 'hange-experiments':{title:'Сохранённые опыты',speakerId:'hange',art:'notebook',lines:[['Ханджи',T('C6.warmHange')],['Моблит',T('C6.warmMoblit')]],note:'Сони и Бин · лист из старой папки наблюдений'},
 'levi-memory':{title:'Лист на память',speakerId:'archive',lines:[['Воспоминание',T('C7.memory')],['Моблит · на полях',T('C3.moblit')]],note:'Авторская зарисовка; к текущему делу не относится'}
};
export const MEMORY_FRAGMENTS=[
 {id:1,kind:'sketch',title:'Книга у окна',speakerId:'eren',text:'Эрен держит страницу раскрытой, пока Армин ищет нужную строчку. «Если перевернёшь сейчас, начну сначала». «Я уже не двигаюсь». Край страницы всё-таки колышется: у окна сквозняк. Эрен молча придвигается ближе.'},
 {id:2,kind:'note',title:'Вторая кружка',speakerId:'moblit',text:'Ханджи тянется через весь стол. Моблит, не поднимая глаз от записей, переставляет кружку ей под руку. «Ты откуда знал?» — «На этой строке вы всегда вспоминаете про чай». Она смотрит на лист: «Тогда приготовь ещё. Здесь только начало».'},
 {id:3,kind:'fold',title:'После коронации',speakerId:'levi',text:'Хистория ударила его и на мгновение застыла, ожидая ответа. Леви улыбнулся. На этом листе нет продолжения — только этот неожиданный миг, который хотелось сохранить.'},
 {id:4,kind:'file',title:'Папка C-04',speakerId:'armin',text:'Между двумя копиями лежит опись. На сгибе след скрепки. Армин расправляет угол: «Хорошо, что никто не убрал лишний экземпляр».'},
 {id:5,kind:'sketch',title:'Выше подземного города',speakerId:'archive',text:'Лист с тремя силуэтами у выхода на свет: Леви, Фарлан, Изабель. Подпись автора: «Здесь они ещё вместе».'},
 {id:6,kind:'fold',title:'Шарф на спинке стула',speakerId:'eren',text:'Эрен собирается выйти, Микаса указывает на забытый шарф. «Я видел». «Тогда возьми». Он возвращается, но вместо двери задерживается у окна. На этот раз ей не приходится идти следом.'}
];
const armin=id=>'Армин: '+T(id);
export const ANSWER_REACTIONS={
 1:{wrong:'Вывод пока не подтверждён выбранными путями.',issuer:'Проверь независимость, время и права приложенных путей.',root:'Отпечаток не совпал с письмом этого комплекта.',missing:'Осталось приложить результаты исследования обоих приказов.'},
 2:{wrong:'Маршрут пока не сошёлся с записями времени и контрольной отметкой.',missing:'Открой сведения исходного PNG и проверь его по паспорту.'},
 3:{wrong:armin('C3.wrong'),missing:T('C3.missing')},
 4:{wrong:armin('C4.wrong'),hash:T('C4.missing'),name:T('C4.missing'),missing:T('C4.missing')},
 5:{wrong:armin('C5.readOnly'),routine:armin('C5.routine'),blame:'Леви: '+T('C5.blame'),missing:'Сверь выбранные события и проверь источники на этом столе.'},
 6:{wrong:'Сравниваем поле «Номер доступа», а не значение токена.',missing:'Заверши текущий этап; недостающая проверка указана рядом с действием.',logic:'Нужны сохранённый контрпример и проверка проекта на восьми сочетаниях.'},
 7:{wrong:'Проверка результата ещё не завершена. Удачные шаги сохранены.',missing:'Выполни оставшиеся операции принятого плана.'},
 8:{wrong:'Сначала проверим источник этой записи.',missing:'Проверь подпись записки и журнал на этом листе.'}
};
export function answerReaction(chapter,key='wrong'){return ANSWER_REACTIONS[chapter]?.[key]||ANSWER_REACTIONS[chapter]?.wrong||'Проверка ещё не завершена.';}
