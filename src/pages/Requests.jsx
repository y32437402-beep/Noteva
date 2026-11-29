import React from 'react';
import { useCallback, useEffect, useState } from 'react'
import { Check, X } from 'lucide-react'
import { db, toPersianError } from '../services/supabase'
import { useToast } from '../context/ToastContext'
import { formatDate, fullName } from '../utils/format'
import Loading from '../components/Loading'
import Notice from '../components/Notice'

export default function Requests() {
 const toast=useToast(); const [rows,setRows]=useState(null); const [busy,setBusy]=useState(''); const [loadError,setLoadError]=useState('')
 const load=useCallback(async()=>{const {data,error}=await db().from('lesson_requests').select('*,students(first_name,last_name,phone),terms(title,term_number,class_enrollments(instruments(name)))').order('created_at',{ascending:false});if(error)throw error;setRows(data)},[])
 const retry=()=>load().then(()=>setLoadError('')).catch(e=>setLoadError(toPersianError(e)))
 useEffect(()=>{retry()},[load])
 async function review(row,status){const reply=window.prompt(status==='approved'?'توضیح تأیید (اختیاری):':'دلیل رد درخواست:') ?? '';if(status==='rejected'&&!reply.trim())return;setBusy(row.id);try{const {error}=await db().from('lesson_requests').update({status,manager_reply:reply,reviewed_at:new Date().toISOString()}).eq('id',row.id);if(error)throw error;toast.show('وضعیت درخواست به‌روزرسانی شد.');await load()}catch(e){toast.show(toPersianError(e),'error')}finally{setBusy('')}}
 if(loadError)return <Notice message={loadError} onRetry={retry}/>
 if(!rows)return <Loading/>
 return <><div className="page-head"><div><h1>درخواست‌های هنرجویان</h1><p>درخواست‌های تغییر زمان و هماهنگی برای بررسی مدیر</p></div></div>{rows.length===0?<div className="empty">درخواستی ثبت نشده است.</div>:<div className="list">{rows.map(r=><article className="row request-row" key={r.id}><div className="row-main"><strong>{r.students?fullName(r.students):'هنرجو'}</strong><span className="meta">{r.terms?.class_enrollments?.instruments?.name ? `${r.terms.class_enrollments.instruments.name} · ` : ''}{r.terms?.title || (r.terms?.term_number ? `ترم ${r.terms.term_number}` : 'بدون ترم')} · {r.request_type} · {formatDate(r.created_at.slice(0,10))}{r.preferred_date?` · تاریخ پیشنهادی: ${formatDate(r.preferred_date)}`:''}</span><p>{r.message}</p>{r.manager_reply&&<small>پاسخ مدیر: {r.manager_reply}</small>}</div><span className={`badge ${r.status==='approved'?'badge-active':r.status==='rejected'?'badge-inactive':'badge-pending'}`}>{r.status==='pending'?'در انتظار':r.status==='approved'?'تأیید شده':'رد شده'}</span>{r.status==='pending'&&<div className="head-actions"><button className="btn btn-primary btn-sm" disabled={!!busy} onClick={()=>review(r,'approved')}><Check size={15}/> تأیید</button><button className="btn btn-ghost btn-sm" disabled={!!busy} onClick={()=>review(r,'rejected')}><X size={15}/> رد</button></div>}</article>)}</div>}</>
}
