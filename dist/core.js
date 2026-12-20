export const subjects=['Physics','Chemistry','Maths']
export const pad=n=>String(n).padStart(2,'0')
export const stamp=(day=new Date())=>`${day.getFullYear()}-${pad(day.getMonth()+1)}-${pad(day.getDate())}`
export const dateAt=(day,time='12:00')=>new Date(day+'T'+time+':00')
export const shift=(day,n)=>{const dt=dateAt(day);dt.setDate(dt.getDate()+n);return stamp(dt)}
export const format=(day,opts={weekday:'long',day:'numeric',month:'long',year:'numeric'})=>dateAt(day).toLocaleDateString('en-GB',opts)
export const brief=day=>day===stamp()?'Today':day===shift(stamp(),1)?'Tomorrow':format(day,{day:'numeric',month:'short',year:day.slice(0,4)!==stamp().slice(0,4)?'numeric':undefined})
export const timeOf=dt=>pad(dt.getHours())+':'+pad(dt.getMinutes())
export const displayTime=time=>{const [h,m]=time.split(':').map(Number);return `${h%12||12}:${pad(m)} ${h<12?'AM':'PM'}`}
export const duration=n=>n<60?n+' min':Math.floor(n/60)+' hr'+(n%60?' '+n%60+' min':'')
export const progress=(part,total)=>total?Math.round(100*part/total):0
export const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2)
export const due=t=>dateAt(t.day,t.time).getTime()
export const alarmAt=t=>!t.done && t.lead!==null ? (t.snooze || due(t)-t.lead*60000) : null
export const upcoming=(tasks,now=Date.now())=>tasks.filter(t=>alarmAt(t)>now&&!t.fired).sort((a,b)=>alarmAt(a)-alarmAt(b))
export const ready=(tasks,now=Date.now())=>tasks.filter(t=>!t.fired&&alarmAt(t)!==null&&alarmAt(t)<=now).sort((a,b)=>alarmAt(a)-alarmAt(b))
export const getTimer=(minutes=25)=>({minutes,remaining:minutes*60,end:0})
export function starter(now=new Date()){
  const day=stamp(now)
  const start=Math.min(1245,Math.max(540,Math.ceil((now.getHours()*60+now.getMinutes()+60)/30)*30))
  const gap=Math.min(150,Math.floor((1410-start)/45)*15)
  const tasks=[
    ['Electrostatics – Solve 30 PYQs',0,60,start,0],
    ['Revise chemical bonding',1,45,start+gap,0],
    ['Practice definite integrals',2,90,start+2*gap,0],
    ['Ray optics – Watch lecture',0,60,start+3*gap,null],
    ['Revise quadratic equations',2,30,390,null,true],
    ['Organic chemistry – GOC notes',1,45,435,null,true]
  ].map(([title,subject,minutes,m,lead,done=false])=>{
    const time=pad(Math.floor(m/60))+':'+pad(m%60)
    return {id:uid(),title,subject:subjects[subject],minutes,day,time,lead:dateAt(day,time)<=now?null:lead,done,notes:'',sample:true,finished:done?day:null}
  })
  return {name:'Nilesh',year:2028,tasks,notify:false,sessions:[],timer:getTimer(),log:[]}
}
const dateICS=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')
const valueICS=s=>s.replace(/\\/g,'\\\\').replace(/(\r\n|\r|\n)/g,'\\n').replace(/[,;]/g,m=>'\\'+m)
function fold(line) {
  let out='',length=0
  for (const char of line) {
    const bytes=new TextEncoder().encode(char).length
    if(length+bytes>75){out+='\r\n ';length=1}
    out+=char;length+=bytes
  }
  return out
}
export function calendarFile(tasks,now=Date.now()){
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//JEEFlow//JEE Planner//EN','CALSCALE:GREGORIAN']
  for(const t of tasks){
    const when=due(t),label=valueICS(t.subject+' · '+t.title)
    lines.push('BEGIN:VEVENT','UID:'+t.id+'@jeeflow','DTSTAMP:'+dateICS(new Date(now)),'SEQUENCE:'+Math.floor(now/1000),
      'SUMMARY:'+label,'DTSTART:'+dateICS(new Date(when)),'DTEND:'+dateICS(new Date(when+t.minutes*60000)),
      'DESCRIPTION:'+valueICS(t.notes||'JEEFlow study session'))
    if(alarmAt(t)!==null) lines.push('BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+label,
      t.snooze?'TRIGGER;VALUE=DATE-TIME:'+dateICS(new Date(t.snooze)):'TRIGGER:'+(t.lead?'-':'')+'PT'+t.lead+'M','END:VALARM')
    lines.push('END:VEVENT')
  }
  return [...lines,'END:VCALENDAR',''].map(fold).join('\r\n')
}
