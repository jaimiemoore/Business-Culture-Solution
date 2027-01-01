import { NextResponse } from 'next/server'
import { Resend } from 'resend'

const RECAPTCHA_ACTION = 'website_inquiry'
const RECAPTCHA_MIN_SCORE = 0.5

type RecaptchaResponse = {
  success: boolean
  score?: number
  action?: string
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
    }
    const { name, email, details, website, recaptchaToken } = body

    // Honeypot fields are invisible to people but are commonly filled by bots.
    if (website) {
      return NextResponse.json({ success: true })
    }

    // Validate required fields
    if (![name, email, details, recaptchaToken].every((value) => typeof value === 'string' && value.trim())) {
      return NextResponse.json(
        { error: 'All fields are required' },
        { status: 400 }
      )
    }

    if (name.length > 100 || email.length > 254 || details.length > 3000) {
      return NextResponse.json({ error: 'One or more fields are too long' }, { status: 400 })
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return NextResponse.json({ error: 'Please enter a valid email address' }, { status: 400 })
    }

    const recaptchaSecret = process.env.RECAPTCHA_SECRET_KEY
    if (!recaptchaSecret) {
      console.error('RECAPTCHA_SECRET_KEY is not configured')
      return NextResponse.json({ error: 'Spam protection is unavailable' }, { status: 500 })
    }

    const verificationBody = new URLSearchParams({
      secret: recaptchaSecret,
      response: recaptchaToken,
    })
    const verificationResponse = await fetch('https://www.google.com/recaptcha/api/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: verificationBody,
      cache: 'no-store',
    })
    const verification = await verificationResponse.json() as RecaptchaResponse

    if (
      !verification.success ||
      verification.action !== RECAPTCHA_ACTION ||
      (verification.score ?? 0) < RECAPTCHA_MIN_SCORE
    ) {
      console.warn('Website inquiry rejected by reCAPTCHA', {
        success: verification.success,
        action: verification.action,
        score: verification.score,
      })
      return NextResponse.json({ error: 'Unable to verify submission' }, { status: 403 })
    }

    const apiKey = process.env.RESEND_API_KEY
    if (!apiKey) {
      console.error('RESEND_API_KEY is not configured')
      return NextResponse.json({ error: 'Email service is unavailable' }, { status: 500 })
    }

    const resend = new Resend(apiKey)

    const recipient = process.env.WEBSITE_INQUIRY_RECIPIENT
    if (!recipient) {
      return NextResponse.json({ error: 'Email service is unavailable' }, { status: 500 })
    }

    const { error } = await resend.emails.send({
      from: 'Business Culture Solution <info@businessculturesolution.com>',
      to: recipient,
      replyTo: email.trim(),
      subject: 'Website inquiry from Business Culture Solution',
      text: `Name: ${name.trim()}\nEmail: ${email.trim()}\n\nProject details:\n${details.trim()}`,
    })

    if (error) {
      console.error('Resend error:', error)
      return NextResponse.json(
        { error: 'Failed to send email' },
        { status: 500 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('API error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

