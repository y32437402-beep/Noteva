import React from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronRight, Plus } from 'lucide-react'
import { fetchEnrollment } from '../services/students'
import { toPersianError } from '../services/supabase'
import { fullName, faDigits } from '../utils/format'
import { currentTerm } from '../utils/terms'
import TermCard from '../components/TermCard'
import TermForm from '../components/TermForm'
import Loading from '../components/Loading'
import Notice from '../components/Notice'
import EmptyState from '../components/EmptyState'

export default function ClassDetails() {
  const { id, enrollmentId } = useParams()
  const [enrollment, setEnrollment] = useState(undefined)
  const [error, setError] = useState('')
  const [termOpen, setTermOpen] = useState(false)
  const [editingTerm, setEditingTerm] = useState(null)

  const load = useCallback(async () => {
    try { setEnrollment(await fetchEnrollment(enrollmentId)); setError('') }
    catch (e) { setError(toPersianError(e)) }
  }, [enrollmentId])
  useEffect(() => { load() }, [load])

  const terms = useMemo(() => [...(enrollment?.terms || [])].sort((a,b) => b.term_number-a.term_number), [enrollment])
  if (error) return <Notice message={error} onRetry={load} />
  if (enrollment === undefined) return <Loading />
  if (!enrollment || enrollment.student_id !== id) return <EmptyState title="پرونده کلاس پیدا نشد" text="ممکن است این کلاس حذف شده باشد." action={<Link to={`/students/${id}`} className="btn btn-ghost">بازگشت به هنرجو</Link>} />

  const student = enrollment.students
  const current = currentTerm(terms)
  const history = terms.filter((t) => t !== current).reverse()
  const nextNumber = terms.reduce((max,t) => Math.max(max,t.term_number),0)+1
  const openNew = () => { setEditingTerm(null); setTermOpen(true) }
  const openEdit = (term) => { setEditingTerm(term); setTermOpen(true) }

  return <>
    <Link to={`/students/${id}`} className="back-link"><ChevronRight size={16}/> بازگشت به {student ? fullName(student) : 'پرونده هنرجو'}</Link>
    <div className="page-head">
      <div>
        <span className="meta">پرونده مستقل کلاس</span>
        <h1>{enrollment.instruments?.name || 'ساز ثبت‌نشده'}</h1>
        <p>{student ? fullName(student) : 'هنرجو'} · مدرس: {enrollment.teacher_name || 'ثبت نشده'}</p>
      </div>
      <div className="head-actions"><span className="badge badge-active">{faDigits(terms.length)} ترم</span><button className="btn btn-primary btn-sm" onClick={openNew}><Plus size={16}/> ترم جدید</button></div>
    </div>
    <section className="section">
      <h2 className="section-title">ترم جاری</h2>
      {current ? <TermCard term={current} onChanged={load} onEdit={openEdit}/> : <EmptyState title="ترم جاری وجود ندارد" text="برای شروع آموزش این ساز، یک ترم جدید ثبت کنید."/>}
    </section>
    {history.length > 0 && <section className="section"><h2 className="section-title">سوابق آموزشی این کلاس</h2>{history.map((term)=><TermCard key={term.id} term={term} onChanged={load} onEdit={openEdit}/>)}</section>}
    <TermForm open={termOpen} studentId={id} enrollmentId={enrollment.id} term={editingTerm} nextNumber={nextNumber} onClose={()=>setTermOpen(false)} onSaved={load}/>
  </>
}
