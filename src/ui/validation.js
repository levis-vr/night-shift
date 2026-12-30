// Keep constraint checks in the browser, but render errors in the game's language.
const FIELD_NAMES={callsign:'Позывной',phrase:'Код из пяти цифр',key:'Сдвиг',cipher:'Рабочая запись',path:'Путь внутри портала',token:'Резервный токен',formula:'Формула',command:'Команда'};
export function fieldError(field){
 const v=field.validity;if(!field.willValidate)return '';
 const name=FIELD_NAMES[field.name]||field.getAttribute('aria-label')||'Поле';
 const value=field.value;
 if(v.badInput)return 'В поле «'+name+'» нужно число.';
 if(v.valueMissing&&field.dataset.requiredMessage)return field.dataset.requiredMessage;
 if(v.patternMismatch&&field.dataset.formatMessage)return field.dataset.formatMessage;
 if(v.valueMissing)return field.type==='checkbox'?'Отметь поле «'+name+'».':field.tagName==='SELECT'?'Выбери значение в поле «'+name+'».':'Заполни поле «'+name+'».';
 if(v.typeMismatch)return 'Проверь формат поля «'+name+'».';
 if(v.rangeUnderflow)return 'В поле «'+name+'» нужно число не меньше '+field.min+'.';
 if(v.rangeOverflow)return 'В поле «'+name+'» нужно число не больше '+field.max+'.';
 if(v.stepMismatch)return field.step==='1'?'В поле «'+name+'» нужно целое число.':'Проверь шаг числа в поле «'+name+'».';
 if(v.tooLong||field.maxLength>=0&&value.length>field.maxLength)return 'В поле «'+name+'» должно быть не больше '+field.maxLength+' символов.';
 if(v.tooShort||value&&field.minLength>0&&value.length<field.minLength)return 'В поле «'+name+'» должно быть не меньше '+field.minLength+' символов.';
 if(v.patternMismatch||v.customError||!v.valid)return 'Проверь значение поля «'+name+'».';
 return '';
}
export function installFormValidation(root){
 const errors=new WeakMap();let serial=0;
 function prepare(){for(const form of root.querySelectorAll('form'))form.noValidate=true;}
 function clear(field){
  const error=errors.get(field);if(!error)return;
  field.removeAttribute('aria-invalid');
  const ids=(field.getAttribute('aria-describedby')||'').split(/\s+/).filter(id=>id&&id!==error.id);
  if(ids.length)field.setAttribute('aria-describedby',ids.join(' '));else field.removeAttribute('aria-describedby');
  error.remove();errors.delete(field);
 }
 function show(field,text){
  clear(field);const error=document.createElement('p');error.id='field-error-'+(++serial);error.className='field-error';error.setAttribute('role','alert');error.textContent=text;
  field.setAttribute('aria-invalid','true');field.setAttribute('aria-describedby',[field.getAttribute('aria-describedby'),error.id].filter(Boolean).join(' '));
  const label=field.closest('.field,.choice');if(label)label.append(error);else field.insertAdjacentElement('afterend',error);
  errors.set(field,error);
 }
 document.addEventListener('submit',event=>{
  const form=event.target;if(!(form instanceof HTMLFormElement)||!root.contains(form))return;
  const fields=[...form.elements].filter(field=>field.willValidate);
  let first=null;
  for(const field of fields){clear(field);if(!first){const message=fieldError(field);if(message)first={field,message};}}
  if(!first)return;
  event.preventDefault();event.stopImmediatePropagation();show(first.field,first.message);first.field.focus({preventScroll:true});first.field.scrollIntoView({block:'nearest',behavior:'instant'});
 },true);
 root.addEventListener('invalid',event=>{event.preventDefault();show(event.target,fieldError(event.target));},true);
 for(const type of ['input','change'])root.addEventListener(type,event=>{
  const field=event.target;if(!field.form)return;
  clear(field);
  if(field.type==='radio')for(const other of field.form.elements)if(other.name===field.name)clear(other);
 });
 return {prepare};
}
