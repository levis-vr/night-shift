export const OLD_RULE = '(P ∧ S) ∨ R';
export const intendedAccess = ({P,S,R}) => Boolean(P && (S || R));
export const combinations = () => Array.from({length:8},(_,i)=>({P:Boolean(i&4),S:Boolean(i&2),R:Boolean(i&1)}));

// A bounded expression grammar. Input never becomes JavaScript.
export function parseFormula(value) {
  if(typeof value!=='string'||!value.trim())throw new Error('Запиши условие входа');
  if(value.length>512)throw new Error('Выражение длиннее 512 символов.');
  const text=value.normalize('NFKC').toUpperCase(),tokens=[];
  const words={P:'P',S:'S',R:'R',И:'AND',ИЛИ:'OR',НЕ:'NOT',AND:'AND',OR:'OR',NOT:'NOT'};
  for(let at=0;at<text.length;){
    if(/\s/.test(text[at])){at++;continue;}
    const ch=text[at],symbol={'∧':'AND','&':'AND','∨':'OR','|':'OR','¬':'NOT','!':'NOT','(':'(',')':')','0':'0','1':'1'}[ch];
    if(symbol){tokens.push(symbol);at++;}
    else {const match=/^[A-ZА-ЯЁ]+/.exec(text.slice(at));if(!match||!Object.hasOwn(words,match[0]))throw new Error('Здесь нужны P, S, R, знаки И/ИЛИ или скобки');tokens.push(words[match[0]]);at+=match[0].length;}
    if(tokens.length>96)throw new Error('Слишком много элементов: максимум 96.');
  }
  let at=0,depth=0;
  function atom(){
    if(++depth>16)throw new Error('Слишком глубокое выражение: максимум 16 уровней.');
    let result,token=tokens[at++];
    if(token==='NOT')result={kind:'not',value:atom()};
    else if(token==='('){result=or();if(tokens[at++]!==')')throw new Error('Закрой скобку.');}
    else if(['P','S','R'].includes(token))result={kind:'variable',name:token};
    else if(['0','1'].includes(token))result={kind:'constant',value:token==='1'};
    else {const previous=tokens[at-2];throw new Error(previous==='AND'?'После знака И нужно условие':previous==='OR'?'После знака ИЛИ нужно условие':'Здесь нужны P, S, R, знаки И/ИЛИ или скобки');}
    depth--;return result;
  }
  function and(){let left=atom();while(tokens[at]==='AND'){at++;left={kind:'and',left,right:atom()};}return left;}
  function or(){let left=and();while(tokens[at]==='OR'){at++;left={kind:'or',left,right:and()};}return left;}
  const ast=or();if(at!==tokens.length)throw new Error('Между условиями нужен знак И или ИЛИ');return ast;
}
export function evaluateFormula(ast,values) {
  switch(ast.kind){
    case 'variable':return Boolean(values[ast.name]);
    case 'constant':return ast.value;
    case 'not':return !evaluateFormula(ast.value,values);
    case 'and':return evaluateFormula(ast.left,values)&&evaluateFormula(ast.right,values);
    case 'or':return evaluateFormula(ast.left,values)||evaluateFormula(ast.right,values);
    default:throw new Error('Неизвестный элемент выражения.');
  }
}
export function checkPolicy(formula) {
  const ast=parseFormula(formula),old=parseFormula(OLD_RULE);
  const rows=combinations().map(values=>({...values,old:evaluateFormula(old,values),proposed:evaluateFormula(ast,values),required:intendedAccess(values)}));
  return {ok:rows.every(row=>row.proposed===row.required),rows};
}
export function isCounterexample(values) {
  return Boolean(values&&Object.keys(values).length===3&&['P','S','R'].every(key=>typeof values[key]==='boolean')&&!values.P&&values.R);
}
