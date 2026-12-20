import {icon as i} from './icons.js'
import {subjects,pad,stamp,shift,dateAt,timeOf,format,brief,displayTime,duration,progress,uid,due,alarmAt,upcoming,ready,getTimer,starter,calendarFile} from './core.js'
const $=selector=>document.querySelector(selector)
const esc=x=>String(x??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))
const key='jeeflow-planner-v1'
const modal=$('#modal'),menu=$('#menu'),main=$('main')
let storage=true,s
try{s=JSON.parse(localStorage.getItem(key))}catch{storage=false}
function save(){try{localStorage.setItem(key,JSON.stringify(s))}catch{storage=false;warnStorage()}}
function warnStorage(){if(!$('#warning')) document.body.insertAdjacentHTML('afterbegin','<div id="warning">Browser storage unavailable. Changes will last only in this tab.</div>')}
if(!s){s=starter();save()}
if(!storage)warnStorage()
const pages={planner:'Planner',calendar:'Calendar',progress:'Progress'}
const current=()=>Object.hasOwn(pages,location.hash.slice(1))?location.hash.slice(1):'planner'
let today=stamp(),selected=today,month=today.slice(0,7),subject='All tasks',order='time',only='All',expanded=true,showOld=false
let toastTimeout,toastAction,activeView='',returnButton=null,timerText='',lastMinute=0
const activeAlerts=new Map()
const byId=id=>s.tasks.find(t=>t.id===id)
const btn=(a,icon,label,id='',cls='',size=20)=>`<button type="button" class="ico ${cls}" aria-label="${esc(label)}" title="${esc(label)}" data-act="${a}" data-id="${id}">${i(icon,size)}</button>`
const rowButton=(a,icon,label,id='',cls='')=>`<button class="rowbtn ${cls}" data-act="${a}" data-id="${id}" type="button">${i(icon,18)}${label}</button>`
const taskDay=()=>current()==='calendar'?selected:today
const tasksFor=day=>s.tasks.filter(t=>t.day===day)
const tabs=['All tasks',...subjects]
function toast(text,action,label='Undo'){
  clearTimeout(toastTimeout);toastAction=action
  $('#toast').innerHTML=`<span>${esc(text)}</span>${action?`<button data-act="undo">${label}</button>`:''}`
  $('#toast').hidden=false
  toastTimeout=setTimeout(()=>{$('#toast').hidden=true;toastAction=null},action?5600:3200)
}
function renderTop(){
  $('#nav').innerHTML=Object.entries(pages).map(([id,name])=>`<a href="#${id}" ${current()===id?'aria-current="page"':''}>${i(id,19)}${name}</a>`).join('')
  $('#account').innerHTML=`${btn('notifications','bell','Reminders and notifications','',s.log.some(n=>!n.seen)||upcoming(s.tasks).length?'notified':'',22)}
  <span class="divider"></span><button type="button" class="profile" data-act="profile" aria-label="Profile settings"><img src="assets/portrait.webp" width="40" height="40" alt=""><span class="profile-text">${esc(s.name)}<small>JEE ${s.year}</small></span>${i('down',16)}</button>`
}
function hero(){
  const tasks=tasksFor(today),done=tasks.filter(t=>t.done).length,pct=progress(done,tasks.length)
  const hours=new Date().getHours(),greeting=hours<12?'morning':hours<17?'afternoon':'evening'
  return `<section class="hero">
    <div class="hero-content">
    <div class="date">${i('calendar',18)}${format(today)}</div>
    <h1>Good ${greeting}, <span>${esc(s.name.split(' ')[0])}!</span></h1>
    <div class="daily"><div class="daily-label"><span><b>${done} of ${tasks.length}</b> tasks completed</span><b>${pct}%</b></div>
      <div class="track" role="progressbar" aria-label="Daily progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><span style="width:${pct}%"></span></div>
    </div></div>
  </section>`
}
function taskRow(t){
  const reminder=t.lead!==null&&!t.done
  return `<article class="task ${t.done?'done':''} ${t.subject}" data-task="${t.id}">
    <button type="button" class="tick" role="checkbox" aria-label="${esc(t.title)}" aria-checked="${t.done}" data-act="toggle" data-id="${t.id}"><span>${i('check',16)}</span></button>
    <button type="button" class="task-body" data-act="edit" data-id="${t.id}" aria-label="Edit ${esc(t.title)}">
      <span class="subject-icon">${i(t.subject,25)}</span>
      <span class="task-info"><strong>${esc(t.title)}</strong><span class="metadata"><span class="subject-name">${t.subject}</span><span class="sep"></span><span class="time">${i('clock',15)}${displayTime(t.time)}</span><span class="sep"></span><span>${duration(t.minutes)}</span></span></span>
    </button>
    <div class="task-actions">${t.done?'':btn('alarm','bell',(reminder?'Change':'Set')+' reminder for '+t.title,t.id,reminder?'has-alarm':'',19)}
    ${btn('more','more','Options for '+t.title,t.id,'',21)}</div>
  </article>`
}
function taskList(){
  const day=taskDay(),all=tasksFor(day),isToday=day===today
  let list=all.filter(t=>subject===tabs[0]||t.subject===subject)
  if(only==='Reminders') list=list.filter(t=>t.lead!==null&&!t.done)
  if(only==='Pending')list=list.filter(t=>!t.done)
  if(only==='Completed')list=list.filter(t=>t.done)
  list.sort((a,b)=>order==='time'?due(a)-due(b):order==='duration'?b.minutes-a.minutes:a.subject.localeCompare(b.subject))
  const todo=list.filter(t=>!t.done),done=list.filter(t=>t.done)
  const old=s.tasks.filter(t=>t.day<today&&!t.done).sort((a,b)=>due(a)-due(b))
  return `<section class="panel tasks">
    <div class="panel-head"><h2>${isToday?'Today’s tasks':format(day,{weekday:'short',day:'numeric',month:'short'})}</h2>
    <div class="tools">${btn('filter','sliders','Filter and sort tasks','','outline '+(only!=='All'||order!=='time'?'filtered':''),19)}
    <button class="primary" data-act="add">${i('plus',19)}Add task</button></div></div>
    <div class="tabs" aria-label="Filter by subject">${tabs.map(v=>`<button data-act="subject" data-id="${v}" class="${v===subject?'chosen ':''}${v}" aria-pressed="${v===subject}">${subjects.includes(v)?'<span class="dot"></span>':''}${v}</button>`).join('')}</div>
    ${only!=='All'?`<button class="active-filter" data-act="clearFilter">${only} ${i('close',16)}</button>`:''}
    <div id="list">${todo.map(taskRow).join('')}
    ${done.length?`<button class="done-toggle" data-act="expand" aria-expanded="${expanded||only==='Completed'}" ${only==='Completed'?'disabled':''}>${i(expanded||only==='Completed'?'down':'right',16)} Completed (${done.length})</button>${expanded||only==='Completed'?done.map(taskRow).join(''):''}`:''}
    ${!list.length?`<div class="empty">${i('book',32)}<h3>${all.length?'No matching tasks':'Your day is open'}</h3><button class="link" data-act="${all.length?'clearFilter':'add'}">${all.length?'Show all tasks':'Add a study task'}</button></div>`:''}</div>
    ${isToday&&old.length?`<button class="done-toggle carry" data-act="old" aria-expanded="${showOld}">${i(showOld?'down':'right',16)} Unfinished from earlier days (${old.length})</button>${showOld?old.map(t=>`<div class="old-day">${format(t.day)}</div>${taskRow(t)}`).join(''):''}`:''}
  </section>`
}
function focusBox(){
  return `<section class="focus panel">
    <div class="heading"><h2>${i('timer',22)}Focus timer</h2>${btn('timerSettings','settings','Focus timer settings','','',19)}</div>
    <div class="digits" role="timer" id="digits"></div>
    <div class="controls"><button class="primary" id="start" data-act="start"></button>${btn('reset','reset','Reset timer','','reset',19)}</div></section>`
}
function reminderItem(t){
  const dt=new Date(alarmAt(t))
  return `<button type="button" data-act="alarm" data-id="${t.id}" class="reminder ${t.subject}">
    <span class="line"></span><span class="reminder-info"><b>${esc(t.title)}</b><small>${brief(stamp(dt))} · ${t.subject}</small></span><span class="when">${displayTime(timeOf(dt))}</span>
  </button>`
}
function remindersBox(){
  const list=upcoming(s.tasks).slice(0,3)
  return `<section class="panel reminders"><div class="heading"><h2>${i('bell',20)}Reminders</h2><button class="link" data-act="notifications">View all</button></div>
  ${list.map(reminderItem).join('')||`<div class="empty small">No upcoming reminders<button class="link" data-act="add">Schedule a task</button></div>`}
  </section>`
}
function calendar(){
  const first=month+'-01',start=shift(first,-((dateAt(first).getDay()+6)%7))
  const dates=Array.from({length:42},(_,idx)=>shift(start,idx))
  if(dates[35].slice(0,7)!==month) dates.length=35
  return `<div class="page-title"><h1>Calendar</h1><button class="outline today" data-act="today">Today</button></div>
    <div class="columns calendar-page">
    <section class="panel month"><div class="heading"><h2>${format(first,{month:'long',year:'numeric'})}</h2><div>${btn('prev','left','Previous month')}${btn('next','right','Next month')}</div></div>
    <div class="cal-grid">${['Mo','Tu','We','Th','Fr','Sa','Su'].map(d=>`<b>${d}</b>`).join('')}
    ${dates.map(d=>{
      const tasks=tasksFor(d),dots=[...new Set(tasks.map(t=>t.subject))]
      return `<button data-act="day" data-id="${d}" class="${d===selected?'selected':''} ${d===today?'current':''} ${d.slice(0,7)!==month?'muted':''}" aria-label="${format(d)}, ${tasks.length} tasks" aria-pressed="${d===selected}">${Number(d.slice(-2))}<span>${dots.map(v=>`<span class="dot ${v}"></span>`).join('')}</span></button>`
    }).join('')}</div></section>${taskList()}</div>`
}
function report(){
  const days=Array.from({length:7},(_,idx)=>shift(today,idx-6)),tasks=s.tasks.filter(t=>days.includes(t.day))
  const count=tasks.filter(t=>t.done).length,total=tasks.length
  const focus=s.sessions.filter(x=>days.includes(x.day)).reduce((a,b)=>a+b.minutes,0)
  const max=Math.max(1,...days.map(d=>tasksFor(d).length))
  return `<div class="page-title"><h1>Progress</h1><span>Last 7 days</span></div>
    <div class="summary">${[['check','Tasks completed',count+' / '+total],['target','Completion rate',progress(count,total)+'%'],['timer','Focus time',duration(focus)]].map(([ic,title,value])=>`<section class="panel metric"><h3>${i(ic,21)}${title}</h3><strong>${value}</strong></section>`).join('')}</div>
    <div class="columns stats"><section class="panel"><h2>Daily tasks</h2><div class="legend"><span>Completed</span><span>Pending</span></div>
    <div class="bars">${days.map(d=>{const ts=tasksFor(d),n=ts.filter(t=>t.done).length;return `<div class="bar-container" aria-label="${format(d)}, ${n} of ${ts.length} completed"><div class="bar" style="height:${progress(ts.length,max)}%"><small>${n}/${ts.length}</small><span style="height:${progress(n,ts.length)}%"></span></div><button data-act="reportDay" data-id="${d}">${format(d,{weekday:'short'})}</button></div>`}).join('')}</div>
    </section><section class="panel breakdown"><h2>By subject</h2>
    ${subjects.map(sub=>{const ts=tasks.filter(t=>t.subject===sub),n=ts.filter(t=>t.done).length;return `<div class="${sub}"><div class="heading"><b>${i(sub)}${sub}</b><span>${n} / ${ts.length}</span></div><div class="track"><span style="width:${progress(n,ts.length)}%"></span></div></div>`}).join('')}</section></div>`
}
function render(){
  renderTop()
  const p=current(),oldPct=$('.daily .track span')?.style.width
  main.innerHTML=p==='planner'?`${hero()}<div class="columns">${taskList()}<aside>${focusBox()}${remindersBox()}</aside></div>`:p==='calendar'?calendar():report()
  if(activeView!==p){main.classList.remove('enter');requestAnimationFrame(()=>main.classList.add('enter'));activeView=p}
  const bar=$('.daily .track span')
  if(bar&&oldPct&&oldPct!==bar.style.width&&!matchMedia('(prefers-reduced-motion: reduce)').matches)bar.animate([{width:oldPct},{width:bar.style.width}],{duration:480,easing:'ease-out'})
  updateTimer()
}
function refreshList(){
  const old=$('.tasks')
  if(!old)return
  old.outerHTML=taskList()
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches) $('#list').animate([{opacity:.35,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:210})
}
function chooseDay(day){selected=day;month=day.slice(0,7);subject=tabs[0];only='All';render()}
function route(){
  closeMenu();modal.close();subject=tabs[0];only='All';render()
  window.scrollTo({top:0,behavior:'instant'})
}
window.addEventListener('hashchange',route)


function closeMenu(){menu.hidden=true;menu.innerHTML=''}
function pop(button,html){
  returnButton=button
  menu.innerHTML=html;menu.hidden=false
  const b=button.getBoundingClientRect(),height=menu.offsetHeight
  menu.style.left=Math.max(10,Math.min(innerWidth-10-menu.offsetWidth,b.right-menu.offsetWidth))+'px'
  menu.style.top=Math.max(8,b.bottom+height+12>innerHeight?b.top-height-6:b.bottom+6)+'px'
  menu.querySelector('button')?.focus({preventScroll:true})
}
function openDialog(title,html,onSubmit){
  closeMenu()
  modal.innerHTML=`<div class="modal-head"><h2 id="modalTitle">${esc(title)}</h2>${btn('close','close','Close')}</div><form>${html}</form>`
  const form=modal.querySelector('form')
  form.onsubmit=e=>{e.preventDefault();onSubmit?.(Object.fromEntries(new FormData(form)),form)}
  if(!modal.open)modal.showModal()
  modal.scrollTop=0
  return form
}
const footer=(label='Save changes',danger='')=>`<div class="footer"><button type="button" class="outline" data-act="close">Cancel</button><button class="primary ${danger}" type="submit">${label}</button></div>`
const opts=(arr,selected)=>arr.map(([k,v])=>`<option value="${k}" ${String(k)===String(selected)?'selected':''}>${v}</option>`).join('')
const reminderSelect=t=>`<label>Reminder<select name="lead">${opts([['off','Off'],[0,'At start time'],[5,'5 minutes before'],[10,'10 minutes before'],[15,'15 minutes before'],[30,'30 minutes before'],[60,'1 hour before']],t.lead??'off')}</select></label>`
const note=()=>`<p class="hint">Alerts appear here while the planner is open. For phone reminders when it’s closed, export to your calendar.</p>`
function taskDialog(t,mode){
  const editing=t&&mode!=='copy'
  const later=new Date(Math.ceil((Date.now()+15*60000)/900000)*900000)
  const init=t?{...t,day:editing?t.day:shift(t.day,1)}:{title:'',subject:subjects.includes(subject)?subject:subjects[0],day:taskDay()===today?stamp(later):taskDay(),time:taskDay()===today?timeOf(later):'09:00',minutes:45,lead:0,notes:''}
  if(init.day<today&&!editing)init.lead=null
  const form=openDialog(editing?'Edit task':t?'Duplicate task':'Add task',`
    <label>Task name<input name="title" required maxlength="120" placeholder="e.g. Solve 20 kinematics PYQs" value="${esc(init.title)}" autocomplete="off"></label>
    <fieldset><legend>Subject</legend><div class="choice">${subjects.map(v=>`<label class="${v}"><input type="radio" name="subject" value="${v}" ${init.subject===v?'checked':''}><span>${i(v,19)}${v}</span></label>`).join('')}</div></fieldset>
    <div class="pair"><label>Date<input type="date" name="day" required min="2000-01-01" max="2100-12-31" value="${init.day}"></label><label>Start time<input type="time" name="time" required value="${init.time}"></label></div>
    <div class="pair"><label>Duration (min)<input name="minutes" type="number" required min="1" max="720" value="${init.minutes}"></label>${reminderSelect(init)}</div>
    <label>Notes (optional)<textarea name="notes" maxlength="1200" rows="2" placeholder="Chapter, exercise or resources">${esc(init.notes)}</textarea></label>
    ${note()}<div class="error" role="alert"></div>${footer(editing?'Save changes':'Add task')}`,(data,form)=>{
      const err=form.querySelector('.error')
      if(!data.title.trim()){err.textContent='Enter a task name.';return}
      const task={...(editing?t:{id:uid(),done:false}),...data,title:data.title.trim(),minutes:Number(data.minutes),lead:data.lead==='off'?null:Number(data.lead),sample:false}
      const newAlarm=!editing||task.day!==t.day||task.time!==t.time||task.lead!==t.lead
      if(newAlarm){task.fired=false;task.snooze=0}
      if(newAlarm&&alarmAt(task)!==null&&alarmAt(task)<=Date.now()){
        err.textContent='That reminder time has passed. Pick a later time or turn the reminder off.';return
      }
      if(editing){Object.assign(t,task);if(newAlarm)clearAlert(t.id)}
      else s.tasks.push(task)
      save();modal.close()
      chooseDay(task.day)
      if(current()==='planner'&&task.day!==today) location.hash='calendar'
      if(alarmAt(task)>Date.now()&&!s.notify)toast(editing?'Task saved with reminder':'Task added with reminder',notifications,'Alert settings')
      else toast(editing?'Changes saved':'Task added')
    })
  if(!editing&&innerWidth>650)form.elements.title.focus()
}
function alarmDialog(t){
  const dt=alarmAt(t)
  const message=dt?`<p class="hint">${t.fired?'Last reminder':t.snooze?'Snoozed until':'Reminder'} · ${brief(stamp(new Date(dt)))} at ${displayTime(timeOf(new Date(dt)))}</p>`:''
  openDialog('Task reminder',`<div class="details ${t.subject}"><span class="subject-icon">${i(t.subject,23)}</span><span><b>${esc(t.title)}</b><small>${brief(t.day)} · ${displayTime(t.time)}</small></span></div>
    ${reminderSelect(t)}${message}
    <div class="group">${rowButton('edit','edit','Change date or time',t.id)}${dt>Date.now()?rowButton('exportOne','download','Export to calendar (.ics)',t.id):''}</div>
    ${note()}<div class="error" role="alert"></div>${footer('Save reminder')}`,(data,form)=>{
      const lead=data.lead==='off'?null:Number(data.lead)
      if(lead!==null&&due(t)-lead*60000<=Date.now()){
        form.querySelector('.error').textContent='Choose a future date or time, or switch this reminder off.';return
      }
      Object.assign(t,{lead,fired:false,snooze:0,sample:false})
      clearAlert(t.id);modal.close();save();render()
      toast(lead===null?'Reminder off':'Reminder saved',lead!==null&&!s.notify?notifications:null,'Alert settings')
    })
}
function confirmAction(title,detail,label,run){
  openDialog(title,`<p>${esc(detail)}</p>${footer(label,'danger')}`,()=>{modal.close();run();save();render()})
}
function profile(){
  const samples=s.tasks.filter(t=>t.sample).length
  openDialog('Profile settings',`<div class="details"><img src="assets/portrait.webp" alt="" width="52" height="52"><span><b>JEE Main & Advanced</b><small>This study plan is saved in this browser.</small></span></div>
    <label>Display name<input name="name" value="${esc(s.name)}" maxlength="24" required pattern=".*\\S.*"></label>
    <label>Target year<input type="number" name="year" value="${s.year}" min="2025" max="2100" required></label>
    <div class="group">${rowButton('notifications','bell','Reminder settings')}
    ${samples?rowButton('clearSamples','trash','Clear starter tasks ('+samples+')','','red'):''}</div>
    ${footer()}`,data=>{s.name=data.name.trim();s.year=Number(data.year);modal.close();save();render();toast('Profile saved')})
}
const supports=()=>window.isSecureContext&&'Notification'in window
const canAlert=()=>supports()&&Notification.permission==='granted'&&s.notify
function notifications(){
  const items=upcoming(s.tasks)
  s.log.forEach(n=>n.seen=true);save();renderTop()
  const possible=supports()&&Notification.permission!=='denied'
  const message=canAlert()?'Browser alerts are on.':!supports()?'Browser alerts aren’t available here.':!possible?'Allow notifications in browser settings to turn on alerts.':'Turn on browser notifications for study reminders and focus sessions.'
  openDialog('Reminders',`<div class="alert-settings"><b>${message}</b><p class="hint">Keep this tab open for alerts. A sleeping device can delay them.</p>
    ${possible?`<div class="buttons"><button class="primary" type="button" data-act="enable">${canAlert()?'Turn off alerts':'Enable notifications'}</button>${canAlert()?'<button type="button" class="outline" data-act="test">Test alert</button>':''}</div>`:''}
    <div id="alert-status" role="status" class="hint"></div></div>
    <h3>Upcoming (${items.length})</h3>
    <div class="alarm-list">${items.length?items.map(reminderItem).join(''):'<p class="hint">Use the bell on a task to schedule an alert.</p>'}</div>
    ${items.length?`<div class="group">${rowButton('export','download','Export reminders (.ics)')}<p class="hint">For alerts when JEEFlow is closed, import this file into your calendar and allow calendar notifications. Check the alert time after import. Later edits won’t sync.</p></div>`:''}
    ${s.log.length?`<h3>Recent alerts</h3>${s.log.slice(0,10).map(n=>`<div class="recent">${esc(n.title)}<small>${brief(stamp(new Date(n.at)))} · ${displayTime(timeOf(new Date(n.at)))}</small></div>`).join('')}`:''}`)
}
function download(tasks){
  if(!tasks.length)return
  const blob=new Blob([calendarFile(tasks)],{type:'text/calendar;charset=utf-8'})
  const url=URL.createObjectURL(blob),a=document.createElement('a')
  a.href=url;a.download='JEEFlow-reminders.ics';document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),15000)
}
let sw
if('serviceWorker'in navigator&&isSecureContext)navigator.serviceWorker.register('./reminders.js').then(reg=>{sw=reg}).catch(()=>{})
async function browserNotice(title,body,tag){
  if(!canAlert())return false
  const options={body,tag,icon:new URL('assets/mark.svg',location.href).href}
  try{if(sw?.active){await sw.showNotification(title,options);return true}}catch{}
  try{const n=new Notification(title,options);n.onclick=()=>{window.focus();n.close()};return true}catch{return false}
}
async function enable(){
  if(canAlert())s.notify=false
  else try{
    const permission=await Notification.requestPermission()
    s.notify=permission==='granted'
    if(permission==='default'){if($('#alert-status'))$('#alert-status').textContent='Permission was not granted. In-app reminders are still active.';return}
  }catch{if($('#alert-status'))$('#alert-status').textContent='Open the site in your browser to allow notifications.';return}
  save();if(modal.open&&$('#alert-status'))notifications()
}
async function testAlert(){
  const delivered=await browserNotice('JEEFlow · Test reminder','Your browser alerts are ready.','test')
  if($('#alert-status'))$('#alert-status').textContent=delivered?'Test sent. Check your device notifications.':'Could not show an alert. Check your browser settings.'
}
let audio
function unlockAudio(){
  if(!s.notify)return
  try{audio??=new AudioContext();if(audio.state==='suspended')audio.resume().catch(()=>{})}catch{}
}
function chime(){
  if(!s.notify||audio?.state!=='running')return
  for(const [index,hz] of [659,880].entries()){
    const osc=audio.createOscillator(),gain=audio.createGain(),at=audio.currentTime+index*.17
    osc.frequency.value=hz;gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(.12,at+.02);gain.gain.exponentialRampToValueAtTime(.0001,at+.6)
    osc.connect(gain).connect(audio.destination);osc.start(at);osc.stop(at+.65)
  }
}
function clearAlert(id){activeAlerts.delete(id);paintAlerts()}
function paintAlerts(){
  $('#alerts').innerHTML=Array.from(activeAlerts,([id,n])=>`<article class="notice"><div class="heading"><b>${i('bell',18)}${esc(n.title)}</b>${btn('dismiss','close','Dismiss',id)}</div>
    <p>${esc(n.body)}</p>${id==='timer'?'':`<div class="buttons"><button data-act="toggle" data-id="${id}" class="primary">Mark done</button><button data-act="snooze" data-id="${id}" class="outline">Snooze 5 min</button></div>`}</article>`).join('')
}
function announce(id,title,body){
  activeAlerts.set(id,{title,body});paintAlerts()
  s.log.unshift({title:id==='timer'?title:body,at:Date.now(),seen:false});s.log.length=Math.min(s.log.length,30)
  chime();browserNotice(title,body,id)
}
function remaining(){return s.timer.end?Math.max(0,Math.ceil((s.timer.end-Date.now())/1000)):s.timer.remaining}
function updateTimer(){
  const n=remaining(),next=pad(Math.floor(n/60))+':'+pad(n%60)
  if(next!==timerText){timerText=next;document.title=(s.timer.end?next+' · ':'')+'JEEFlow · Study Planner'}
  if(!$('#digits'))return
  if($('#digits').textContent!==next)$('#digits').textContent=next
  const mode=s.timer.end?'Pause':n===s.timer.minutes*60?'Start focus':'Resume'
  if($('#start').textContent!==mode)$('#start').innerHTML=i(s.timer.end?'pause':'play',17)+mode
}
function setTimer(timer){s.timer=timer;timerText='';save();updateTimer()}
function start(){
  const timer=s.timer
  if(timer.end)setTimer({...timer,end:0,remaining:remaining()})
  else setTimer({...timer,end:Date.now()+1000*(timer.remaining||timer.minutes*60)})
}
function timerSettings(){
  openDialog('Focus timer',`<label>Session length (minutes)<input type="number" name="minutes" value="${s.timer.minutes}" required min="1" max="180"></label>
  <div class="presets">${[15,25,45,60].map(n=>`<button type="button" class="outline" data-act="preset" data-id="${n}">${n} min</button>`).join('')}</div>
  <p class="hint">Completed sessions count toward your focus time. Saving resets the current timer.</p>${footer('Set timer')}`,
  data=>{setTimer(getTimer(Number(data.minutes)));modal.close();toast('Focus timer updated')})
}
function processDue(){
  const now=Date.now(),tasks=ready(s.tasks,now)
  let changed=false,missed=0
  for(const t of tasks){
    t.fired=true;changed=true
    if(now-alarmAt(t)<3600000)announce(t.id,t.subject+' reminder',t.title+' · '+displayTime(t.time))
    else {missed++;s.log.unshift({title:'Missed · '+t.title,at:alarmAt(t),seen:false});s.log=s.log.slice(0,30)}
  }
  if(missed)toast(missed+' missed reminder'+(missed===1?'':'s'),notifications,'View')
  if(s.timer.end&&s.timer.end<=now){
    s.sessions.push({day:stamp(new Date(s.timer.end)),minutes:s.timer.minutes})
    announce('timer','Focus complete',duration(s.timer.minutes)+' logged. Take a short break.')
    s.timer=getTimer(s.timer.minutes);timerText='';changed=true
  }
  if(changed){
    save();renderTop();if(current()==='progress')render()
    if($('.reminders'))$('.reminders').outerHTML=remindersBox()
    if(modal.open&&$('#alert-status'))notifications()
  }
}
let checking=false
function tick(){
  const day=stamp()
  if(day!==today){if(selected===today){selected=day;month=day.slice(0,7)}today=day;render()}
  const minute=Math.floor(Date.now()/60000)
  if(lastMinute!==minute){lastMinute=minute;if($('.hero')&&new Date().getMinutes()===0)$('.hero').outerHTML=hero()}
  if(!checking&&((s.timer.end&&remaining()===0)||ready(s.tasks).length)){
    if(navigator.locks&&storage){
      checking=true
      navigator.locks.request('jeeflow-reminder',()=>{
        const latest=localStorage.getItem(key)
        if(latest)s=JSON.parse(latest)
        processDue()
      }).catch(processDue).finally(()=>{checking=false})
    }else processDue()
  }
  updateTimer()
}


function toggle(t){
  const previous={...t}
  t.done=!t.done;t.finished=t.done?today:null;t.sample=false
  if(t.done)clearAlert(t.id)
  if(!t.done&&alarmAt(t)!==null&&alarmAt(t)<=Date.now()){t.lead=null;t.snooze=0}
  if(t.done)expanded=true
  save();render()
  toast(t.done?'Task completed':'Task reopened',()=>{
    const target=byId(t.id)
    if(target){Object.assign(target,previous);save();render()}
  })
}
function options(b,t){
  pop(b,rowButton('edit','edit','Edit task',t.id)+rowButton('copy','copy','Duplicate',t.id)+
      (t.done?'':rowButton('alarm','bell','Reminder',t.id))+
      rowButton('delete','trash','Delete',t.id,'red'))
}
function filters(b){
  const items=(options,value,act)=>options.map(([k,v])=>`<button data-act="${act}" data-id="${k}" class="rowbtn ${value===k?'active':''}">${v}${value===k?i('check',17):''}</button>`).join('')
  pop(b,`<div class="menu-label">Show</div>${items(['All','Pending','Completed','Reminders'].map(k=>[k,k==='Reminders'?'With reminders':k]),only,'only')}
    <div class="menu-label">Sort by</div>${items([['time','Start time'],['duration','Longest first'],['subject','Subject']],order,'sort')}`)
}
function navigateMonth(by){
  const d=dateAt(month+'-01');d.setMonth(d.getMonth()+by)
  if(d.getFullYear()<2000||d.getFullYear()>2100)return
  chooseDay(stamp(d))
}
function act(a,id,b){
  const t=byId(id)
  switch(a){
    case 'add':taskDialog();break
    case 'edit':case 'copy':if(t)taskDialog(t,a);break
    case 'toggle':if(t)toggle(t);break
    case 'alarm':if(t)alarmDialog(t);break
    case 'more':if(t)options(b,t);break
    case 'delete':if(t)confirmAction('Delete task?',t.title,'Delete task',()=>{s.tasks=s.tasks.filter(x=>x.id!==id);clearAlert(id);toast('Task deleted')});break
    case 'expand':expanded=!expanded;refreshList();break
    case 'old':showOld=!showOld;refreshList();break
    case 'subject':subject=id;refreshList();break
    case 'filter':filters(b);break
    case 'sort':order=id;refreshList();break
    case 'only':only=id;refreshList();break
    case 'clearFilter':only='All';subject=tabs[0];refreshList();break
    case 'profile':profile();break
    case 'clearSamples':confirmAction('Clear starter tasks?','This removes the example tasks, including completed examples. Your own tasks and any examples you edited will stay.','Clear tasks',()=>{s.tasks=s.tasks.filter(t=>{if(t.sample)clearAlert(t.id);return !t.sample});toast('Starter tasks cleared')});break
    case 'notifications':notifications();break
    case 'enable':enable();break
    case 'test':testAlert();break
    case 'export':download(upcoming(s.tasks));break
    case 'exportOne':if(t)download([t]);break
    case 'close':modal.close();break
    case 'undo':$('#toast').hidden=true;toastAction?.();break
    case 'dismiss':clearAlert(id);break
    case 'snooze':if(t){
      t.fired=false;t.snooze=Date.now()+300000;t.sample=false;save();render()
      toast('Snoozed for 5 minutes')
    }clearAlert(id);break
    case 'start':start();break
    case 'timerSettings':timerSettings();break
    case 'preset':modal.querySelector('[name=minutes]').value=id;break
    case 'reset':setTimer(getTimer(s.timer.minutes));break
    case 'reportDay':chooseDay(id);location.hash='calendar';break
    case 'day':chooseDay(id);break
    case 'today':chooseDay(today);break
    case 'prev':navigateMonth(-1);break
    case 'next':navigateMonth(1);break
  }
}
document.addEventListener('click',e=>{
  unlockAudio()
  const b=e.target.closest('[data-act]')
  if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}
  const same=!menu.hidden&&b===returnButton
  if(!menu.hidden&&(!menu.contains(e.target)||b))closeMenu()
  if(!b||same)return
  const keyboard=e.detail===0
  act(b.dataset.act,b.dataset.id,b)
  if(keyboard&&!modal.open&&menu.hidden&&!b.isConnected){
    const candidates=document.querySelectorAll('[data-act]')
    Array.from(candidates).find(x=>x.dataset.act===b.dataset.act&&x.dataset.id===b.dataset.id)?.focus({preventScroll:true})
  }
})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!menu.hidden){closeMenu();returnButton?.focus()}
  if(e.key==='Tab'&&!menu.hidden){
    const buttons=menu.querySelectorAll('button')
    if(e.target===buttons[e.shiftKey?0:buttons.length-1]){closeMenu();returnButton?.focus()}
  }
})
window.addEventListener('resize',closeMenu)
window.addEventListener('scroll',closeMenu,{passive:true})
window.addEventListener('storage',ev=>{
  if(ev.key===key&&ev.newValue){
    s=JSON.parse(ev.newValue)
    for(const id of activeAlerts.keys()){const t=byId(id);if(id!=='timer'&&(!t||t.done||!t.fired))clearAlert(id)}
    render();tick()
  }
})
document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()})
window.addEventListener('pageshow',tick)
render();tick();setInterval(tick,1000)

