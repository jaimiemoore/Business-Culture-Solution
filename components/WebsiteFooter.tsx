import { FormEvent, useRef, useState } from 'react'
import GradientButton from './GradientButton'

export default function WebsiteFooter({ siteKey }: { siteKey?: string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (status === 'sending') return
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    setStatus('sending')
    try {
      const captcha = window.grecaptcha
      if (!captcha || !siteKey) throw new Error()
      const recaptchaToken = await new Promise<string>((resolve, reject) => {
        captcha.ready(() => {
          captcha.execute(siteKey, { action: 'website_inquiry' }).then(resolve, reject)
        })
      })
      const response = await fetch('/api/website-inquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...fields, recaptchaToken }),
      })
      if (!response.ok) throw new Error()
      setStatus('sent')
    } catch {
      setStatus('error')
    }
  }

  const field = 'block w-full rounded-md border border-gray-300 p-3 mt-1 focus:outline-gold-end'

  return (
    <footer className="flex flex-wrap justify-center items-center gap-x-6 px-6 py-5 bg-soft-grey text-sm text-primary-grey">
      <span>© {new Date().getFullYear()} Business Culture Solution</span>
      <button type="button" aria-haspopup="dialog" className="py-2 underline decoration-gold-end underline-offset-4 hover:text-black"
        onClick={() => dialog.current?.showModal()}>
        Website by Jaimie Moore
      </button>
      <dialog ref={dialog} aria-labelledby="inquiry-title"
        className="m-auto w-[92%] max-w-md rounded-xl p-6 text-charcoal-grey backdrop:bg-black/60"
        onClose={() => { if (status === 'sent') setStatus('idle') }}>
        <div className="flex items-center justify-between gap-3">
          <h2 id="inquiry-title" className="font-serif text-2xl font-bold">Website project inquiry</h2>
          <button type="button" className="p-2" onClick={() => dialog.current?.close()}>Close</button>
        </div>
        <div role="status" className="mt-4">
          {status === 'sent' && <p>Thank you. Your inquiry was sent to Jaimie Moore.</p>}
          {status === 'error' && <p className="text-red-800">Your inquiry could not be sent. Please try again.</p>}
        </div>
        {status !== 'sent' && (
          <form onSubmit={submit}>
            <fieldset disabled={status === 'sending'} className="space-y-4">
              <label className="block">Name
                <input className={field} name="name" autoComplete="name" required maxLength={100} />
              </label>
              <label className="block">Email
                <input className={field} name="email" type="email" autoComplete="email" required maxLength={254} />
              </label>
              <label className="block">Project details
                <textarea className={field} name="details" rows={4} required maxLength={3000} />
              </label>
              <input name="website" hidden tabIndex={-1} autoComplete="off" />
              <GradientButton type="submit" disabled={status === 'sending'}>
                {status === 'sending' ? 'Sending…' : 'Send inquiry'}
              </GradientButton>
            </fieldset>
          </form>
        )}
      </dialog>
    </footer>
  )
}
