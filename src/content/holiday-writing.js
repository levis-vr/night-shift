// Generated from docs/NEW_YEAR_ADDITIONS_RU.md. Do not edit wording here.
export const NY_HANDOFF_SHA256="861286f3c53901edc44ffb8f3501ad659a3dbdb3d1ea82703863a38e8c145054";
export const NY_TEXTS={
  "NY.COMMON.CLOSE": "К столу",
  "NY.COMMON.REREAD": "Перечитать приписку",
  "NY.S3.WINDOW.OPEN": "Посмотреть в окно",
  "NY.S3.WINDOW.01": "От окна тянет. Я придвинул твой стул сюда — здесь теплее",
  "NY.S3.WINDOW.02": "Чай рядом. Бумаги подождут, пока согреешь руки",
  "NY.C3.BRANCH.OPEN": "Прочитать записку у ветки",
  "NY.C3.BRANCH.01": "Одну ветку. Видишь, я умею вовремя остановиться",
  "NY.C3.BRANCH.02": "Остальные я оставил за дверью",
  "NY.C3.BRANCH.03": "Там тоже можно украсить",
  "NY.LIGHTS.BULB.OFF": "Погасить лампочку {n}",
  "NY.LIGHTS.BULB.ON": "Зажечь лампочку {n}",
  "NY.C4.LIGHTS.OPEN": "Прочитать записку о гирлянде",
  "NY.C4.LIGHTS.01": "Я три раза перевешивал этот конец. Всё время казалось, что криво",
  "NY.C4.LIGHTS.02": "Теперь оставлю. По-моему, здесь стало уютнее",
  "NY.C5.SECOND_GLASS.OPEN": "Посидеть за чаем",
  "NY.C5.SECOND_GLASS.01": "Я всё собирался налить себе и каждый раз находил ещё один лист",
  "NY.C5.SECOND_GLASS.02": "Теперь у меня тоже есть чай. Давай немного посидим",
  "NY.MUG.USE": "Взять кружку",
  "NY.MUG.LEVI.01": "Чай пей. Кружку на документы не ставь",
  "NY.BOX.PLAY": "Послушать шкатулку",
  "NY.BOX.ARMIN.01": "Я поставил её у окна, чтобы освободить тебе место. Хочешь послушать?",
  "NY.BOX.STOP": "Остановить шкатулку",
  "NY.BOX.MUTED": "Звук выключен в настройках",
  "NY.BOX.UNAVAILABLE": "Мелодия пока недоступна",
  "NY.F.PARCEL.01": "Теперь здесь всё готово. Устраивайся поудобнее",
  "NY.F.PARCEL.OPEN": "Развернуть свёрток",
  "NY.F.PARCEL.SKIP": "Сразу к конверту"
};
export const NY=(id,n)=>{const text=NY_TEXTS[id];if(text===undefined)throw Error("Unknown seasonal text: "+id);return n===undefined?text:text.replace("{n}",String(n));};
