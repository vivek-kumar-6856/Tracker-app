import assert from 'node:assert/strict'
import {test} from 'node:test'
import {starter,calendarFile,shift,alarmAt,due,ready,upcoming,dateAt,displayTime,progress} from '../dist/core.js'
const sample=starter(dateAt('2026-12-20','07:00'))
const task={...sample.tasks[0],lead:15,day:'2026-12-21',time:'00:05'}
test('Daily tasks are editable, ordered and time-bound',()=>{
  assert.equal(sample.tasks.length,6)
  assert.equal(progress(sample.tasks.filter(t=>t.done).length,6),33)
  assert.equal(upcoming(sample.tasks,dateAt('2026-12-20','07:00')).length,3)
  assert.equal(displayTime('00:05'),'12:05 AM')
  assert.equal(displayTime('12:05'),'12:05 PM')
  assert.equal(shift('2028-02-28',1),'2028-02-29')
  assert.equal(shift('2026-12-31',1),'2027-01-01')
})
test('Lead times cross midnight, fire once, honour snooze and suppress completed tasks',()=>{
  const when=alarmAt(task)
  assert.equal(when,dateAt('2026-12-20','23:50').getTime())
  assert.equal(when,due(task)-900000)
  assert.equal(ready([task],when-1).length,0)
  assert.equal(ready([task],when).length,1)
  assert.equal(ready([{...task,fired:true},{...task,done:true},{...task,lead:null}],when+1).length,0)
  const delayed={...task,snooze:when+300000}
  assert.equal(ready([delayed],when+299999).length,0)
  assert.equal(ready([delayed],when+300000).length,1)
  assert.deepEqual(upcoming([delayed,task],when-1),[task,delayed])
})
test('Calendar reminders include accurate UTC dates and alarms with escaped and folded text',()=>{
  const data=calendarFile([{...task,notes:'5 questions, 10 min\n'+'अभ्यास '.repeat(120)}, {...sample.tasks[2],time:'09:00'}])
  assert.equal((data.match(/BEGIN:VALARM/g)||[]).length,2)
  assert.ok(data.includes('TRIGGER:-PT15M'))
  assert.ok(data.includes('TRIGGER:PT0M'))
  assert.ok(data.includes('DESCRIPTION:5 questions\\, 10 min\\n'))
  assert.ok(data.split('\r\n').every(l=>Buffer.byteLength(l)<=75))
  if(process.env.TZ==='Asia/Kolkata'){
    assert.ok(data.includes('DTSTART:20261220T183500Z'))
    assert.ok(data.includes('DTEND:20261220T193500Z'))
  }
})
