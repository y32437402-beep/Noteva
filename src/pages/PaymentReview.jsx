import React from 'react';
import { useCallback,useEffect,useState } from 'react'
import { CheckCircle2, ExternalLink, XCircle } from 'lucide-react'
import { db,toPersianError } from '../services/supabase'
import { getReceiptUrl } from '../services/studentPortal'
import { useToast } from '../context/ToastContext'
import { faDigits,formatDate,formatToman,fullName } from '../utils/format'
import Loading from '../components/Loading'
import Notice from '../components/Notice'
export default function PaymentReview(){
 const toast=useToast();const [rows,setRows]=useState(null);const [busy,setBusy]=useState('');const [loadError,setLoadError]=useState('')
 const load=useCallback(async()=>{const {data,error}=await db().from('payment_submissions').select('*,students(first_name,last_name,phone),terms(term_number,title,class_enrollments(instruments(name)))').order('created_at',{ascending:false});if(error)throw error;setRows(data)},[])
 const retry=()=>load().then(()=>setLoadError('')).catch(e=>setLoadError(toPersianError(e)))
 useEffect(()=>{retry()},[load])
 async function review(row,approve){let reason=null;if(!approve){reason=window.prompt('دلیل رد رسید را بنویسید:');if(!reason?.trim())return}setBusy(row.id);try{const {error}=await db().rpc('review_payment_submission',{p_submission_id:row.id,p_approve:approve,p_reason:reason});if(error)throw error;toast.show(approve?'پرداخت تأیید و تسویه ثبت شد.':'رسید رد شد.');await load()}catch(e){toast.show(toPersianError(e),'error')}finally{setBusy('')}}
 async function openReceipt(path){try{const url=await getReceiptUrl(path);window.open(url,'_blank','noopener,noreferrer')}catch(e){toast.show(toPersianError(e),'error')}}
 if(loadError)return <Notice message={loadError} onRetry={retry}/>
 if(!rows)return <Loading/>
 return <><div className="page-head"><div><h1>رسیدهای پرداخت</h1><p>بررسی و تأیید پرداخت‌های اعلام‌شده توسط هنرجویان</p></div></div>{rows.length===0?<div className="empty">رسیدی برای بررسی وجود ندارد.</div>:<div className="list">{rows.map(r=><article className="row request-row" key={r.id}><div className="row-main"><strong>{r.students?fullName(r.students):'هنرجو'}</strong><span className="meta">{r.terms?.class_enrollments?.instruments?.name ? `${r.terms.class_enrollments.instruments.name} · ` : ''}{r.terms?.title||`ترم ${faDigits(r.terms?.term_number)}`} · {formatDate(r.created_at.slice(0,10))} · {r.students?.phone}</span><strong className="amount">{formatToman(r.amount)}</strong><p>{r.note||'بدون توضیحات'} · کانال: {r.external_channel||'—'}</p>{r.receipt_path&&<button className="btn btn-ghost btn-sm" onClick={()=>openReceipt(r.receipt_path)}><ExternalLink size={14}/> مشاهده رسید</button>}{r.rejection_reason&&<small>دلیل رد: {r.rejection_reason}</small>}</div><span className={`badge ${r.status==='approved'?'badge-active':r.status==='rejected'?'badge-inactive':'badge-pending'}`}>{r.status==='pending'?'در انتظار بررسی':r.status==='approved'?'تأیید شده':'رد شده'}</span>{r.status==='pending'&&<div className="head-actions"><button className="btn btn-primary btn-sm" disabled={!!busy} onClick={()=>review(r,true)}><CheckCircle2 size={15}/> تأیید</button><button className="btn btn-ghost btn-sm" disabled={!!busy} onClick={()=>review(r,false)}><XCircle size={15}/> رد</button></div>}</article>)}</div>}</>
}
