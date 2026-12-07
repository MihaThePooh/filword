import {accountDetails,logout,deleteGameProfile} from './cloud.js';
import {show,hide} from './sheets.js';
const make=(tag,text,cls)=>{const el=document.createElement(tag);if(text)el.textContent=text;if(cls)el.className=cls;return el};
export function setupAccount(){
 const item=make('button','Аккаунт');item.id='accountItem';item.type='button';const summary=make('small','Почта, синхронизация и выход');item.append(summary);
 document.querySelector('#menu .menu-sheet').prepend(item);
 const wrap=make('div',null,'shopwrap');wrap.id='accountwrap';wrap.hidden=true;const panel=make('div',null,'shoppanel');const content=make('div');panel.append(content);wrap.append(panel);document.body.append(wrap);
 wrap.onclick=e=>{if(e.target===wrap)hide(wrap)};
 function confirmDeletion(){
  const dialog=make('dialog',null,'profile-confirm');dialog.setAttribute('aria-labelledby','delete-profile-title');
  const title=make('h2','Удалить профиль филвордов?');title.id='delete-profile-title';
  const description=make('p','Будут удалены прогресс взрослого и детского режимов, монеты, коллекция, ник и место в рейтинге. Это нельзя отменить. Общий аккаунт и данные других приложений останутся.');
  const label=make('label','Для подтверждения введи УДАЛИТЬ');const input=make('input');input.autocomplete='off';input.spellcheck=false;label.append(input);
  const error=make('p');error.setAttribute('role','status');
  const cancel=make('button','Отмена');cancel.type='button';cancel.onclick=()=>{dialog.close();dialog.remove()};
  const remove=make('button','Удалить навсегда','account-delete');remove.type='button';remove.disabled=true;
  input.oninput=()=>{remove.disabled=input.value!=='УДАЛИТЬ'};
  let busy=false;dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();else dialog.remove()});
  remove.onclick=async()=>{
   if(busy||input.value!=='УДАЛИТЬ')return;busy=true;remove.disabled=true;cancel.disabled=true;input.disabled=true;
   try{await deleteGameProfile();dialog.close();dialog.remove();hide(wrap)}
   catch{error.textContent='Не удалось удалить профиль. Проверь подключение. Если запрос уже прошёл, при повторном входе появится подтверждение удаления.';busy=false;remove.disabled=false;cancel.disabled=false;input.disabled=false;}
  };
  dialog.append(title,description,label,error,cancel,remove);document.body.append(dialog);dialog.showModal();input.focus();
 }
 let fetching;
 const refresh=()=>{
  if(fetching)return fetching;
  summary.textContent='Проверяем аккаунт…';
  fetching=accountDetails().then(info=>{
   const labels={synced:'Данные синхронизированы',pending:'Есть изменения на устройстве — синхронизация ещё не завершена',newer:'На сервере есть более свежее сохранение',changed:'Аккаунт изменился. Загрузи его сохранение',offline:'Без интернета: показан последний аккаунт этого устройства',unavailable:'Не удалось подтвердить вход. Показаны последние известные данные', 'signed-out':'Нужно войти повторно'};
   const confirmed=['synced','pending','newer','changed'].includes(info.state);
   summary.textContent=info.email?(confirmed?info.email:'Последний: '+info.email):labels[info.state];
   content.replaceChildren(make('h2','Аккаунт'),make('p',confirmed?'Ты вошёл под этой почтой:':info.email?'Последний подтверждённый аккаунт на устройстве:':'Вход сейчас не подтверждён','sub'),make('p',info.email||'Почта пока не подтверждена','account-email'),make('p',labels[info.state],'sub'));
   const update=make('button',info.state==='newer'||info.state==='changed'?'Загрузить сохранение':'Обновить данные','account-refresh');update.type='button';update.onclick=()=>info.state==='newer'||info.state==='changed'?location.reload():refresh();content.append(update);
   const remove=make('button','Удалить профиль филвордов','account-delete');remove.type='button';remove.disabled=!confirmed;remove.onclick=confirmDeletion;content.append(remove);
   const exit=make('button','Выйти из аккаунта','account-refresh');exit.type='button';exit.onclick=()=>logout();content.append(exit);
  }).finally(()=>{fetching=null});return fetching;
 };
 window.addEventListener('filword-account-ready',refresh);
 document.querySelector('#burger').addEventListener('click',()=>{if(document.querySelector('#menu').hidden===false)refresh()});
 item.onclick=()=>{hide(document.querySelector('#menu'));content.replaceChildren(make('h2','Аккаунт'),make('p','Проверяем вход…','sub'));show(wrap);refresh()};
}
