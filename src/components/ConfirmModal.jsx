import React from 'react';
import Modal from './Modal'

export default function ConfirmModal({
  open,
  title,
  text,
  confirmLabel = 'تأیید',
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
}) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onCancel}
      footer={
        <>
          <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm} disabled={busy}>
            {busy ? 'لطفاً صبر کنید...' : confirmLabel}
          </button>
          <button className="btn btn-ghost" onClick={onCancel} disabled={busy}>
            انصراف
          </button>
        </>
      }
    >
      <p className="confirm-text">{text}</p>
    </Modal>
  )
}
