import React, { useMemo, useRef, useState } from 'react'

const LOCATIONS = ['الغرب','الشرق','الوسط','الجنوب','الشمال','ساندي','بوليتو']

// الأكواد المعرّفة مسبقًا لتحسين استخراج OCR
const KNOWN_CODES = new Set([
  'A1','V1','V2','V3',
  'DS1','DS2','DS3','DS4','DS5','DS6','DS7','DS8','DS9','DS10','DS11',
  'D1','D2','D3','D4','D5','D6','D7','D8','D9','D10','D11',
  'DA1','DA2','DA3','DA4','DA-5',
  'N-1','N-2','N-3','N-4','N-5','N-6','N-7','N-8','N-9','N-10','N-11',
  'T-1','T-2','T-3','T-4','T-5','T-6','T-7',
  'C-1','C-2','C-3','C-4','C-5','C-6','C-7','C-8','C-9','C-10','C-11','C-12','C-13','C-14','C-15','C-16','C-17','C-18','C-19','C-20','C-21','C-22'
])

function normalizeKnown(token){
  if(!token) return ''
  let t = String(token).trim().toUpperCase()
  t = t.replace(/I/g,'1').replace(/l/g,'1').replace(/O/g,'0')
  if(t==='DA1') return 'DA1'
  if(t==='DA-1') return 'DA-1'
  return t
}

function fixCodeToken(tok){
  if(!tok) return ''
  let t = String(tok).trim().toUpperCase()
  t = t.replace(/[Oo]/g,'0').replace(/[Il]/g,'1')
  const tKnown = normalizeKnown(t)
  if(KNOWN_CODES.has(tKnown)) return tKnown
  t = t.replace(/\s+/g,'').replace(/[^A-Z0-9\-]/g,'')
  const mapping = {'DAT':'DA1','D4T':'DA1','D41':'DA1','D.A.T':'DA1'}
  if(mapping[t]) return mapping[t]
  const m = t.match(/^([A-Z]{1,3})[-]?(\d{1,4})$/)
  if(m) return m[1] + '-' + m[2]
  return t
}

function cleanLine(s){
  return String(s||'').replace(/[\u200f\u200e]/g,'').replace(/\s+/g,' ').trim()
}

function parseNameCode(line){
  const t = cleanLine(line)
  if(!t) return {name:'', code:''}
  let m = t.match(/^(.+?)\s*\|\s*([A-Za-z0-9\-\s]+)$/)
  if(m){ return {name:m[1].trim(), code:fixCodeToken(m[2])} }
  const tokens = t.split(/\s+/)
  for(let i=tokens.length-1; i>=0; i--){
    const cand = fixCodeToken(tokens[i])
    if(KNOWN_CODES.has(cand)){
      const name = tokens.slice(0,i).join(' ').trim()
      return { name: name || t, code: cand }
    }
  }
  m = t.match(/^(.+?)\s+([A-Za-z]{0,3}-?\d{1,4})$/)
  if(m) return {name:m[1].trim(), code:fixCodeToken(m[2])}
  m = t.match(/^([A-Za-z]{0,3}-?\d{1,4})\s+(.+)$/)
  if(m) return {name:m[2].trim(), code:fixCodeToken(m[1])}
  const parts = t.split(' ')
  const last = parts[parts.length-1]
  if(/^[A-Za-z0-9\-]{1,6}$/.test(last) && parts.length>1){
    return {name:parts.slice(0,-1).join(' ').trim(), code:fixCodeToken(last)}
  }
  return {name:t.trim(), code:''}
}

export default function App(){
  const [recipient, setRecipient] = useState('')
  const [deputy, setDeputy] = useState('')
  const [rows, setRows] = useState([{name:'', code:'', status:'', location: LOCATIONS[0]}])
  const [toast, setToast] = useState(false)

  const imgFile = useRef(null)

  const outputText = useMemo(()=>{
    const lines = [
      `المستلم: ${recipient || '—'}`,
      `النائب: ${deputy || '—'}`,
      `العناصر:`,
      ...rows.map((r,i)=>`${i+1}- الاسم: ${r.name||'—'} | الكود: ${fixCodeToken(r.code)||'—'} | الحالة: ${r.status||'—'} | الموقع: ${r.location}`)
    ]
    return lines.join('\n')
  },[recipient,deputy,rows])

  const addRow = () => setRows(r => [...r, {name:'', code:'', status:'', location: LOCATIONS[0]}])
  const delRow = (i) => setRows(r => r.filter((_,idx)=> idx!==i))
  const updateRow = (i, patch) => setRows(r => r.map((row,idx)=> idx===i ? {...row, ...patch} : row))

  const onCopy = async()=>{
    await navigator.clipboard.writeText(outputText)
    setToast(true)
    setTimeout(()=>setToast(false), 1200)
  }

  const pickImage = ()=> imgFile.current?.click()
  const onImageChange = async (e)=>{
    const file = e.target.files?.[0]; if(!file) return
    try{
      if(!window.Tesseract){ alert('Tesseract غير متاح حالياً'); return }
      const { data } = await window.Tesseract.recognize(file, 'ara+eng', { tessedit_pageseg_mode: 6 })
      const raw = (data.text||'').trim()
      const { name, code } = parseNameCode(raw.split(/\n/)[0]||raw)
      setRows(r => [...r, {name, code, status:'', location: LOCATIONS[0]}])
    }catch(err){
      console.error(err); alert('تعذر قراءة النص من الصورة')
    }finally{
      e.target.value = ''
    }
  }

  return (
    <div className="page">
      <header className="fixed-header">
        <img className="logo left" src="./logo-left.png" alt="شعار يسار" />
        <h1 className="title">تحديث مركز العمليات للصحة</h1>
        <img className="logo right" src="./logo-right.png" alt="شعار يمين" />
      </header>

      <main className="container">
        <section className="row">
          <div className="field"><label>المستلم</label><input className="input" value={recipient} onChange={e=>setRecipient(e.target.value)} placeholder="اكتب اسم المستلم" /></div>
          <div className="field"><label>النائب</label><input className="input" value={deputy} onChange={e=>setDeputy(e.target.value)} placeholder="اكتب اسم النائب" /></div>
        </section>

        <section className="actions">
          <button className="btn" onClick={addRow}>إضافة سطر جديد</button>
          <button className="btn primary" onClick={pickImage}>رفع / لصق صورة (OCR)</button>
          <input ref={imgFile} type="file" hidden accept="image/*" onChange={onImageChange} />
        </section>

        <section className="table-section">
          <table className="items">
            <thead>
              <tr>
                <th>الاسم</th><th>الكود</th><th>الحالة</th><th>الموقع</th><th>حذف</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r,i)=>(
                <tr key={i}>
                  <td><input className="input" value={r.name} onChange={e=>updateRow(i,{name:e.target.value})} /></td>
                  <td><input className="input" value={r.code} onChange={e=>updateRow(i,{code:e.target.value})} /></td>
                  <td><input className="input" value={r.status} onChange={e=>updateRow(i,{status:e.target.value})} /></td>
                  <td>
                    <select className="select" value={r.location} onChange={e=>updateRow(i,{location:e.target.value})}>
                      {LOCATIONS.map(loc => <option key={loc} value={loc}>{loc}</option>)}
                    </select>
                  </td>
                  <td><button className="btn danger" onClick={()=>delRow(i)}>حذف</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="output">
          <div className="row">
            <button className="btn" onClick={onCopy}>نسخ النتيجة</button>
            <span className={'toast'+(toast?' show':'')}>تم النسخ</span>
          </div>
          <label>النتيجة النهائية</label>
          <textarea readOnly className="textarea" rows={8} value={outputText} />
        </section>
      </main>
    </div>
  )
}
