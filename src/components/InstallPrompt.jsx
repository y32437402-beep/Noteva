import React, { useEffect, useState } from 'react'
import { Download, X, Share } from 'lucide-react'
import './InstallPrompt.css'

const DISMISS_KEY = 'noteva-install-prompt-dismissed-v1'

export default function InstallPrompt() {
  const [visible, setVisible] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [deferredPrompt, setDeferredPrompt] = useState(null)
  const [isIOS, setIsIOS] = useState(false)

  useEffect(() => {
    const isStandalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      window.navigator.standalone === true

    if (isStandalone) return

    const ios = /iphone|ipad|ipod/i.test(window.navigator.userAgent)
    setIsIOS(ios)

    let dismissed = false
    try {
      dismissed = window.localStorage.getItem(DISMISS_KEY) === '1'
    } catch {
      // The prompt still works when browser storage is unavailable.
    }

    if (!dismissed) setVisible(true)

    function handleBeforeInstallPrompt(event) {
      event.preventDefault()
      setDeferredPrompt(event)
      if (!dismissed) setVisible(true)
    }

    function handleInstalled() {
      setVisible(false)
      setHelpOpen(false)
      setDeferredPrompt(null)
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    window.addEventListener('appinstalled', handleInstalled)

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
      window.removeEventListener('appinstalled', handleInstalled)
    }
  }, [])

  function dismiss() {
    setVisible(false)
    try {
      window.localStorage.setItem(DISMISS_KEY, '1')
    } catch {
      // Dismiss for this view even if storage is unavailable.
    }
  }

  async function install() {
    if (!deferredPrompt) {
      setHelpOpen(true)
      return
    }

    try {
      await deferredPrompt.prompt()
      const choice = await deferredPrompt.userChoice
      if (choice?.outcome === 'accepted') setVisible(false)
    } finally {
      setDeferredPrompt(null)
    }
  }

  if (!visible) return null

  return (
    <>
      <aside className="gcm-install-prompt" dir="rtl" aria-live="polite">
        <div className="gcm-install-icon noteva-install-logo">
          <img src="/icons/favicon-32.png" alt="" width="34" height="34" />
        </div>

        <div className="gcm-install-copy">
          <strong>نصب اپلیکیشن Noteva</strong>
          <span>Noteva را نصب کنید و سریع‌تر به پنل آموزشگاه دسترسی داشته باشید.</span>
        </div>

        <button className="gcm-install-action" type="button" onClick={install}>
          <Download size={17} />
          نصب برنامه
        </button>

        <button
          className="gcm-install-dismiss"
          type="button"
          onClick={dismiss}
          aria-label="بستن پیشنهاد نصب"
        >
          <X size={18} />
        </button>
      </aside>

      {helpOpen && (
        <div className="gcm-install-backdrop" role="presentation" onClick={() => setHelpOpen(false)}>
          <section
            className="gcm-install-help"
            dir="rtl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="gcm-install-help-title"
            onClick={event => event.stopPropagation()}
          >
            <div className="gcm-install-help-head">
              <div className="gcm-install-icon"><Share size={21} /></div>
              <button
                type="button"
                className="gcm-install-dismiss"
                onClick={() => setHelpOpen(false)}
                aria-label="بستن راهنما"
              >
                <X size={18} />
              </button>
            </div>

            <h2 id="gcm-install-help-title">راهنمای نصب برنامه</h2>

            {isIOS ? (
              <ol>
                <li>این صفحه را در مرورگر Safari باز کنید.</li>
                <li>دکمه اشتراک‌گذاری (Share) را بزنید.</li>
                <li>گزینه Add to Home Screen را انتخاب کنید.</li>
                <li>در پایان Add را بزنید.</li>
              </ol>
            ) : (
              <ol>
                <li>منوی مرورگر را باز کنید (سه‌نقطه).</li>
                <li>گزینه Install app یا Add to Home screen را انتخاب کنید.</li>
                <li>نصب را تأیید کنید تا آیکون برنامه به صفحه اصلی اضافه شود.</li>
              </ol>
            )}

            <p>برای نصب، گوشی باید به اینترنت متصل باشد.</p>
            <button className="gcm-install-action gcm-install-help-close" type="button" onClick={() => setHelpOpen(false)}>
              متوجه شدم
            </button>
          </section>
        </div>
      )}
    </>
  )
}
