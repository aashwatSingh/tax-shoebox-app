import { SiteHeader } from '../components/SiteHeader';
import { SiteFooter } from '../components/SiteFooter';
import { FeaturePanel } from '../src/design/FeaturePanel';
import { SampleLedger } from '../components/SampleLedger';
import { WaitlistForm } from '../components/WaitlistForm';
import { FAQ } from '../components/FAQ';
import styles from './page.module.css';

export default function Home() {
  return (
    <>
      <a className={styles.skip} href="#main">
        Skip to content
      </a>
      <SiteHeader />

      <main id="main">
        {/* HERO */}
        <section className={styles.hero}>
          <div className="wrap">
            <div className={styles.heroTop}>
              <p className={styles.meta}>Tax receipts / Schedule C</p>
              <p className={styles.available}>
                <i aria-hidden="true" />
                Private beta — waitlist open
              </p>
            </div>

            <h1 className={styles.name}>
              <span>Receipts,</span>
              <span>
                sorted<em className={styles.period}>.</em>
              </span>
            </h1>

            <div className={styles.heroBottom}>
              <p className={styles.tagline}>
                Drop one in and it&apos;s read, filed on the right Schedule C line, and waiting for
                January.
              </p>
              <div className={styles.intro}>
                <p>
                  Tax Shoebox is a web app for 1099 workers and small landlords. Photograph, drop,
                  paste or forward receipts; the reading and sorting happen in the background, and
                  every field stays yours to correct.
                </p>
                <div className={styles.ctas}>
                  <a className={styles.primary} href="#waitlist">
                    Join the waitlist <span aria-hidden="true">↓</span>
                  </a>
                  <a className={styles.secondary} href="/app">
                    Try the demo <span aria-hidden="true">→</span>
                  </a>
                </div>
              </div>
            </div>

            <div className={styles.heroFoot}>
              <span>Built for 1099 workers and small landlords</span>
              <span>Scroll to explore ↓</span>
            </div>
          </div>
        </section>

        {/* WAYS IN */}
        <section id="ways" className={styles.work}>
          <div className="wrap">
            <div className={styles.sectionHeading}>
              <h2>
                <span>01 /</span>Four ways in
              </h2>
              <p className={styles.note}>However a receipt shows up, it lands in the same place.</p>
            </div>

            <div className={styles.grid}>
              <div className={`${styles.reveal} ${styles.cell}`}>
                <FeaturePanel
                  metaLeft="</>"
                  metaRight="Way 01"
                  title="Drop"
                  footLeft="Desktop · batch"
                  kind="Drag and drop"
                  heading="Drop a whole folder"
                  tags={['JPG', 'PNG', 'HEIC', 'PDF']}
                >
                  Drag forty photos onto the window at once. Each one uploads with its own progress,
                  and processing carries on while you do something else.
                </FeaturePanel>
              </div>
              <div className={`${styles.reveal} ${styles.cell}`}>
                <FeaturePanel
                  metaLeft="</>"
                  metaRight="Way 02"
                  title="Paste"
                  footLeft="Desktop · clipboard"
                  kind="Clipboard"
                  heading="Paste a screenshot"
                  tags={['⌘V', 'Ctrl+V', 'Screenshots']}
                >
                  Press paste anywhere in the app and whatever is on your clipboard becomes a
                  receipt. Handy for the ones that only ever arrive as a screenshot.
                </FeaturePanel>
              </div>
              <div className={`${styles.reveal} ${styles.cell}`}>
                <FeaturePanel
                  metaLeft="</>"
                  metaRight="Way 03"
                  title="Snap"
                  footLeft="Phone · camera"
                  kind="Mobile web"
                  heading="Snap it on your phone"
                  tags={['Camera', 'Runs in the browser']}
                >
                  On a phone the camera is the big button, not something buried in a menu. There is
                  nothing to download from an app store.
                </FeaturePanel>
              </div>
              <div className={`${styles.reveal} ${styles.cell}`}>
                <FeaturePanel
                  metaLeft="</>"
                  metaRight="Way 04"
                  title="Forward"
                  footLeft="Email · forwarding"
                  kind="Email forwarding"
                  heading="Forward the email"
                  tags={['Amazon', 'Uber', 'Lyft', 'DoorDash', 'Apple', 'Stripe']}
                >
                  Every account gets its own forwarding address. Receipts from those senders are read
                  straight from the email body, and attached PDFs are read like any other receipt.
                </FeaturePanel>
              </div>
            </div>
          </div>
        </section>

        {/* SAMPLE */}
        <section id="sample" className={styles.about}>
          <div className="wrap">
            <div className={styles.sectionHeading}>
              <h2>
                <span>02 /</span>What you get
              </h2>
              <p className={styles.note}>Sample data, for illustration.</p>
            </div>

            <div className={`${styles.aboutGrid} ${styles.sampleGrid}`}>
              <div className={styles.reveal}>
                <h3>Read, filed, and yours to correct.</h3>
                <p>
                  Each receipt is read for merchant, date, total and tax, then matched to a Schedule C
                  line. Merchants you&apos;ve corrected before are remembered, so the same coffee
                  shop never needs fixing twice.
                </p>
                <p>
                  Anything the reader isn&apos;t sure about is flagged for review, with a label and
                  an icon rather than just a color, and the receipt stays next to its fields so you
                  can check it.
                </p>
              </div>
              <div className={styles.reveal}>
                <SampleLedger />
              </div>
            </div>
          </div>
        </section>

        {/* WAITLIST */}
        <section id="waitlist" className={styles.contactSection}>
          <div className="wrap">
            <div className={`${styles.contact} ts-walnut`}>
              <div className={styles.contactCopy}>
                <p className={styles.deepMeta}>Private beta</p>
                <h2>Get on the list.</h2>
                <p>
                  Access opens in small groups. Leave your email and, if you like, what kind of work
                  you do, so the categories we start with fit.
                </p>
              </div>
              <WaitlistForm />
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className={styles.about}>
          <div className="wrap">
            <div className={styles.sectionHeading}>
              <h2>
                <span>03 /</span>Questions
              </h2>
            </div>
            <div className={styles.aboutGrid}>
              <div>
                <h3>Straight answers.</h3>
                <p>What it does, what it doesn&apos;t, and where your receipts go.</p>
              </div>
              <div>
                <FAQ
                  q="What does it cost?"
                  a="Nothing during the private beta. Pricing hasn't been decided yet."
                />
                <FAQ
                  q="Is there an iPhone app?"
                  a="No. Tax Shoebox is a web app rather than an App Store app. On a phone it runs in the browser, with the camera as the main button."
                />
                <FAQ
                  q="Who can see my receipts?"
                  a="Receipts sit in a private storage bucket, and every database row is locked to your account, so other users can't see them. To read a receipt, the image goes to our OCR provider, Mindee. To categorize it, only the merchant name and amount go to Anthropic's Claude. We don't sell your data."
                />
                <FAQ
                  q="Is this a replacement for an accountant?"
                  a="No, and it doesn't pretend to be. Tax Shoebox does the year-round substantiation work so your accountant has clean inputs in January."
                />
                <FAQ
                  q="What about mileage?"
                  a="It isn't part of this version. A browser can't log trips in the background, so mileage tracking doesn't fit a web app. Vehicle costs like gas, repairs and insurance still work as ordinary receipts."
                />
                <FAQ
                  q="Is this another QuickBooks?"
                  a="No. QuickBooks is built for businesses with employees, payroll and invoices. Tax Shoebox is for people working alone who just need their receipts ready when tax time arrives."
                />
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
