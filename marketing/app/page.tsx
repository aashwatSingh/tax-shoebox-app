import Link from 'next/link';
import { Closing } from '@/components/Closing';
import { FAQ } from '../components/FAQ';
import { ReceiptSpread } from '../components/ReceiptSpread';
import { SampleLedger } from '../components/SampleLedger';
import { SiteFooter } from '../components/SiteFooter';
import { SiteHeader } from '../components/SiteHeader';
import { isDemoSite } from '../src/site';
import styles from './page.module.css';

const WAYS = [
  {
    title: 'Drop a whole folder',
    text: 'Drag forty photos onto the window at once. Each one uploads with its own progress, and processing carries on while you do something else.',
    takes: 'JPG, PNG, HEIC, PDF',
  },
  {
    title: 'Paste a screenshot',
    text: 'Press paste anywhere in the app and whatever is on your clipboard becomes a receipt. Handy for the ones that only ever arrive as a screenshot.',
    takes: '⌘V or Ctrl+V',
  },
  {
    title: 'Snap it on your phone',
    text: 'On a phone the camera is the big button, not something buried in a menu. There is nothing to download from an app store.',
    takes: 'Any phone browser',
  },
  {
    title: 'Forward the email',
    text: 'Every account gets its own forwarding address. Receipts from the senders below are read straight from the email body, and attached PDFs are read like any other receipt.',
    takes: 'Amazon, Uber, Lyft, DoorDash, Apple, Stripe',
  },
];

const QUESTIONS = [
  {
    q: 'What does it cost?',
    a: "Nothing during the private beta. Pricing hasn't been decided yet.",
  },
  {
    q: 'Is there an iPhone app?',
    a: 'No. Tax Shoebox is a web app rather than an App Store app. On a phone it runs in the browser, with the camera as the main button.',
  },
  {
    q: 'Who can see my receipts?',
    a: "Receipts sit in a private storage bucket, and every database row is locked to your account, so other users can't see them. To read a receipt, the image goes to our OCR provider, Mindee. To categorize it, only the merchant name and amount go to Anthropic's Claude. We don't sell your data.",
  },
  {
    q: 'Is this a replacement for an accountant?',
    a: "No, and it doesn't pretend to be. Tax Shoebox does the year-round substantiation work so your accountant has clean inputs in January.",
  },
  {
    q: 'What about mileage?',
    a: "It isn't part of this version. A browser can't log trips in the background, so mileage tracking doesn't fit a web app. Vehicle costs like gas, repairs and insurance still work as ordinary receipts.",
  },
  {
    q: 'Is this another QuickBooks?',
    a: 'No. QuickBooks is built for businesses with employees, payroll and invoices. Tax Shoebox is for people working alone who just need their receipts ready when tax time arrives.',
  },
];

export default function Home() {
  return (
    <>
      <a className="ts-skip" href="#main">
        Skip to content
      </a>
      <SiteHeader />

      <main id="main" className={styles.main}>
        <div className={`ts-hero ${styles.hero}`}>
          <p className="ts-byline">{isDemoSite ? 'A portfolio demo with sample data' : 'Private beta, waitlist open'}</p>
          <h1>Receipts, sorted</h1>
          <p className={styles.lede}>
            Drop a receipt in and it&apos;s read, filed on the right Schedule C line, and waiting for January. Tax
            Shoebox is a web app for 1099 workers and small landlords, and every field stays yours to correct.
          </p>
          <div className={styles.actions}>
            <Link className="ts-btn ts-btn-primary" href="/app">
              Try the demo{' '}
              <span className="ts-arrow" aria-hidden="true">
                →
              </span>
            </Link>
            {isDemoSite ? (
              <a className="ts-btn ts-btn-secondary" href="#built">
                How it works
              </a>
            ) : (
              <a className="ts-btn ts-btn-secondary" href="#waitlist">
                Join the waitlist
              </a>
            )}
          </div>
        </div>

        <ReceiptSpread />

        <section id="ways" className={styles.section}>
          <h2 className="ts-rv">Four ways in</h2>
          <p className="ts-rv">However a receipt shows up, it lands in the same place.</p>
          <ul className={`ts-panel ts-rv ${styles.ways}`}>
            {WAYS.map((way) => (
              <li key={way.title}>
                <h3>{way.title}</h3>
                <p>{way.text}</p>
                <p className={styles.takes}>{way.takes}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="sample" className={styles.section}>
          <h2 className="ts-rv">What you get</h2>
          <p className="ts-rv">
            Each receipt is read for merchant, date, total and tax, then matched to a Schedule C line. Merchants
            you&apos;ve corrected before are remembered, so the same coffee shop never needs fixing twice.
          </p>
          <p className="ts-rv">
            Anything the reader isn&apos;t sure about is flagged for review, with a label and an icon rather than just a
            color, and the receipt stays next to its fields so you can check it.
          </p>
          <SampleLedger />
        </section>

        <Closing />

        <section id="faq" className={styles.section}>
          <h2 className="ts-rv">Questions</h2>
          <ul className={`ts-panel ts-rv ${styles.faq}`}>
            {QUESTIONS.map((item) => (
              <FAQ key={item.q} {...item} />
            ))}
          </ul>
        </section>

        <SiteFooter />
      </main>
    </>
  );
}
