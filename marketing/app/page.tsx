import { WaitlistForm } from '../components/WaitlistForm';
import { ReceiptIllustration } from '../components/ReceiptIllustration';
import { Wordmark } from '../components/Wordmark';
import { ThemeToggle } from '../components/ThemeToggle';
import { ScrollReveal } from '../components/ScrollReveal';
import { FAQ } from '../components/FAQ';

export default function Home() {
  return (
    <>
      {/* Top bar */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 10,
          backdropFilter: 'blur(20px) saturate(1.4)',
          WebkitBackdropFilter: 'blur(20px) saturate(1.4)',
          background: 'var(--header-bg)',
          color: 'var(--header-fg)',
          borderBottom: '1px solid var(--header-border)',
          transition: 'background 0.3s ease, border-color 0.3s ease',
        }}
      >
        <div
          className="container"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            height: 64,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <ThemeToggle />
            <Wordmark size={20} />
          </div>
          <a href="#waitlist" className="btn" style={{ 
            padding: '8px 16px', 
            fontSize: 13,
            background: 'var(--header-btn-bg)',
            color: 'var(--header-btn-fg)',
            boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
          }}>
            Join the waitlist
          </a>
        </div>
      </header>

      <main>
        {/* HERO */}
        <section
          style={{
            paddingTop: 'clamp(60px, 10vw, 120px)',
            paddingBottom: 'clamp(60px, 8vw, 120px)',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <div className="container">
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(0, 1fr)',
                gap: 'var(--s-7)',
                alignItems: 'center',
              }}
              className="hero-grid"
            >
              <div>
                <div
                  className="reveal reveal-1"
                  style={{ display: 'inline-block', marginBottom: 'var(--s-5)' }}
                >
                  <span className="stamp-mark">
                    Form 1040 · Schedule C
                  </span>
                </div>

                <h1 className="reveal reveal-2">
                  All your receipts.
                  <br />
                  <em
                    style={{
                      fontStyle: 'italic',
                      color: 'var(--stamp)',
                      fontWeight: 500,
                    }}
                  >
                    One careful place.
                  </em>
                </h1>

                <p
                  className="reveal reveal-3"
                  style={{
                    fontSize: 'clamp(17px, 2vw, 20px)',
                    lineHeight: 1.5,
                    color: 'var(--ink-soft)',
                    maxWidth: '52ch',
                    marginTop: 'var(--s-5)',
                    fontFamily: 'var(--serif)',
                    fontWeight: 400,
                  }}
                >
                  Tax Shoebox is the year-round home for every business expense
                  and 1099 dollar — so January isn't a panic. Photograph
                  receipts as you go, get a clean Schedule C summary your
                  accountant will love.
                </p>

                <div
                  className="reveal reveal-4"
                  style={{
                    marginTop: 'var(--s-7)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 'var(--s-3)',
                    alignItems: 'center',
                  }}
                >
                  <a href="#waitlist" className="btn">
                    Join the waitlist
                    <span style={{ fontSize: 18, lineHeight: 1 }}>→</span>
                  </a>
                  <a
                    href="#how"
                    style={{
                      color: 'var(--ink)',
                      fontWeight: 600,
                      fontSize: 14,
                      padding: '14px 16px',
                      letterSpacing: '0.01em',
                    }}
                  >
                    See how it works
                  </a>
                </div>

                <p
                  className="reveal reveal-5"
                  style={{
                    fontSize: 13,
                    color: 'var(--ink-faint)',
                    marginTop: 'var(--s-5)',
                  }}
                >
                  Built for 1099 workers · Launching iOS first · Beta this spring
                </p>
              </div>

              <div
                className="reveal reveal-3"
                style={{
                  display: 'flex',
                  justifyContent: 'center',
                  position: 'relative',
                }}
              >
                <ReceiptIllustration />
              </div>
            </div>
          </div>

          {/* Decorative lines on the page edge */}
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              top: 0,
              right: 0,
              bottom: 0,
              width: 4,
              background:
                'repeating-linear-gradient(to bottom, var(--stamp) 0 4px, transparent 4px 12px)',
              opacity: 0.15,
            }}
          />
        </section>

        {/* PROBLEM */}
        <section
          style={{
            background: 'var(--paper-deep)',
            padding: 'var(--s-9) 0',
            borderTop: '1px solid var(--rule)',
            borderBottom: '1px solid var(--rule)',
          }}
        >
          <div className="container">
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(0, 1fr)',
                gap: 'var(--s-7)',
              }}
              className="two-col"
            >
              <ScrollReveal delay={0}>
                <div>
                  <p className="label label-stamp">The shoebox problem</p>
                  <h2 style={{ marginTop: 'var(--s-3)' }}>
                    You shouldn't be losing money to forgotten paperwork.
                  </h2>
                </div>
              </ScrollReveal>
              <ScrollReveal delay={0.2}>
                <div
                  style={{
                    fontFamily: 'var(--serif)',
                    fontSize: 18,
                    lineHeight: 1.55,
                    color: 'var(--ink-soft)',
                  }}
                >
                  <p style={{ marginBottom: 'var(--s-4)' }}>
                    The IRS estimates self-employed Americans overpay by{' '}
                    <strong style={{ color: 'var(--ink)' }}>
                      billions every year
                    </strong>{' '}
                    in deductions they didn't substantiate — coffee meetings,
                    parking stubs, a cable that died in March, the laptop bag
                    bought in October.
                  </p>
                  <p>
                    Most apps try to bolt expense tracking onto invoicing
                    software a freelancer doesn't need. Tax Shoebox does one
                    thing: it remembers receipts, so you can do the rest of your
                    job.
                  </p>
                </div>
              </ScrollReveal>
            </div>
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section id="how" style={{ padding: 'var(--s-9) 0' }}>
          <div className="container">
            <div
              className="line-divider"
              style={{ marginTop: 0 }}
            >
              Part II · How it works
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(0, 1fr)',
                gap: 'var(--s-6)',
              }}
              className="three-col"
            >
              <ScrollReveal delay={0.1}>
                <Step
                  lineNo="01"
                  title="Snap, don't sort"
                  body="Photograph any receipt — coffee, gas, software subscription — and Tax Shoebox reads the vendor, total, and date in seconds."
                />
              </ScrollReveal>
              <ScrollReveal delay={0.2}>
                <Step
                  lineNo="02"
                  title="Auto-categorized"
                  body="Each expense lands on the right Schedule C line automatically. The more you use it, the smarter it gets — vendor corrections stick."
                />
              </ScrollReveal>
              <ScrollReveal delay={0.3}>
                <Step
                  lineNo="03"
                  title="Hand it off in January"
                  body="Export a one-page Schedule C summary or a full CSV. Hand it to your accountant or import to TurboTax. Done."
                />
              </ScrollReveal>
            </div>
          </div>
        </section>

        {/* WHO IT'S FOR */}
        <section
          style={{
            padding: 'var(--s-9) 0',
          }}
        >
          <div className="container">
            <div
              style={{
                maxWidth: 720,
              }}
            >
              <ScrollReveal>
                <p
                  className="label"
                  style={{ color: 'var(--stamp-soft)' }}
                >
                  Built for one person
                </p>
                <h2
                  style={{
                    color: 'var(--ink)',
                    marginTop: 'var(--s-4)',
                    marginBottom: 'var(--s-5)',
                  }}
                >
                  The 1099 worker who keeps meaning to get organized.
                </h2>
                <p
                  style={{
                    fontFamily: 'var(--serif)',
                    fontSize: 19,
                    lineHeight: 1.55,
                    color: 'var(--ink-soft)',
                    marginBottom: 'var(--s-6)',
                  }}
                >
                  Rideshare driver. Wedding photographer. Etsy seller.
                  Substack writer. Real estate agent. The plumber whose books
                  live on the back of a Quickbooks subscription nobody opens.
                  You don't need accounting software. You need the receipt to
                  show up in the right place when you need it.
                </p>
              </ScrollReveal>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(0, 1fr)',
                  gap: 'var(--s-5)',
                  paddingTop: 'var(--s-5)',
                  borderTop: '1px solid var(--rule)',
                }}
                className="stat-grid"
              >
                <ScrollReveal delay={0.1}>
                  <Stat number="60M+" label="Americans with 1099 income" />
                </ScrollReveal>
                <ScrollReveal delay={0.2}>
                  <Stat number="$3,000" label="Average overpaid in deductions per filer" />
                </ScrollReveal>
                <ScrollReveal delay={0.3}>
                  <Stat number="14 hrs" label="Annual hours filing self-employment taxes" />
                </ScrollReveal>
              </div>
            </div>
          </div>
        </section>

        {/* WAITLIST */}
        <section id="waitlist" style={{ padding: 'var(--s-9) 0' }}>
          <div className="container">
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(0, 1fr)',
                gap: 'var(--s-7)',
                alignItems: 'start',
              }}
              className="two-col"
            >
              <ScrollReveal delay={0.1}>
                <div>
                  <span className="stamp-mark">Closed Beta · Spring 2026</span>
                  <h2
                    style={{
                      marginTop: 'var(--s-5)',
                    }}
                  >
                    Get early access.
                  </h2>
                  <p
                    style={{
                      fontFamily: 'var(--serif)',
                      fontSize: 19,
                      lineHeight: 1.55,
                      color: 'var(--ink-soft)',
                      marginTop: 'var(--s-4)',
                      marginBottom: 'var(--s-5)',
                    }}
                  >
                    We're starting with a small group of beta users to make
                    sure the product is right before opening up. Drop your
                    email — we'll let you in early.
                  </p>

                  <ul
                    style={{
                      listStyle: 'none',
                      padding: 0,
                      fontFamily: 'var(--sans)',
                      fontSize: 15,
                      color: 'var(--ink-soft)',
                      lineHeight: 1.4,
                    }}
                  >
                    {[
                      '100% Free Forever',
                      'Direct line to the team for feedback',
                      'Priority onboarding',
                    ].map((item) => (
                      <li
                        key={item}
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: 12,
                          marginBottom: 10,
                        }}
                      >
                        <span
                          style={{
                            color: 'var(--stamp)',
                            fontWeight: 700,
                            fontSize: 16,
                            marginTop: 1,
                          }}
                        >
                          ✓
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </ScrollReveal>
              <ScrollReveal delay={0.3}>
                <WaitlistForm />
              </ScrollReveal>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section
          style={{
            padding: 'var(--s-9) 0',
            background: 'var(--paper-deep)',
            borderTop: '1px solid var(--rule)',
          }}
        >
          <div className="container">
            <div className="line-divider" style={{ marginTop: 0 }}>
              Common questions
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(0, 1fr)',
                gap: 'var(--s-5)',
              }}
              className="faq-grid"
            >
              <ScrollReveal delay={0.1}>
                <FAQ
                  q="When does it launch?"
                  a="Closed beta begins Spring 2026 on iOS first. Android follows after we've validated the iOS experience. Web export already works for everyone via the beta."
                />
              </ScrollReveal>
              <ScrollReveal delay={0.2}>
                <FAQ
                  q="How much will it cost?"
                  a="Tax Shoebox is 100% free forever. We believe you shouldn't have to pay to keep your own tax receipts organized."
                />
              </ScrollReveal>
              <ScrollReveal delay={0.3}>
                <FAQ
                  q="Will my data be private?"
                  a="Yes. Your receipts are stored encrypted and accessible only to you. We never sell data, and we use a privacy-respecting OCR provider that doesn't train on your content."
                />
              </ScrollReveal>
              <ScrollReveal delay={0.4}>
                <FAQ
                  q="Is this a replacement for an accountant?"
                  a="No — and we don't pretend to be. Tax Shoebox does the year-round substantiation work so your accountant has clean inputs in January. They'll thank you."
                />
              </ScrollReveal>
              <ScrollReveal delay={0.5}>
                <FAQ
                  q="What about mileage?"
                  a="Mileage tracking ships in v1.1 alongside email-receipt forwarding. We're shipping receipts-first because that's the expense category most people drop the ball on."
                />
              </ScrollReveal>
              <ScrollReveal delay={0.6}>
                <FAQ
                  q="Is this another QuickBooks?"
                  a="No. QuickBooks is for businesses with employees, payroll, and invoices. Tax Shoebox is for solo earners who just need the receipts to be ready when tax time arrives."
                />
              </ScrollReveal>
            </div>
          </div>
        </section>

        {/* FOOTER */}
        <footer
          style={{
            padding: 'var(--s-7) 0 var(--s-6)',
            borderTop: '1px solid var(--rule)',
          }}
        >
          <div
            className="container"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 'var(--s-4)',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <Wordmark size={18} />
            <p
              style={{
                fontSize: 12,
                color: 'var(--ink-faint)',
              }}
            >
              © {new Date().getFullYear()} Tax Shoebox · Made for the
              self-employed.
            </p>
          </div>
        </footer>
      </main>

      {/* Inline responsive overrides — simpler than a CSS module for this */}
      <style>{`
        @media (min-width: 768px) {
          .hero-grid { grid-template-columns: 1.1fr 1fr !important; }
          .two-col { grid-template-columns: 1fr 1.4fr !important; }
          .three-col { grid-template-columns: repeat(3, 1fr) !important; }
          .stat-grid { grid-template-columns: repeat(3, 1fr) !important; }
        }
      `}</style>
    </>
  );
}

function Step({
  lineNo,
  title,
  body,
}: {
  lineNo: string;
  title: string;
  body: string;
}) {
  return (
    <div
      style={{
        background: 'var(--paper-elevated)',
        border: '1px solid var(--rule)',
        borderRadius: 'var(--r-lg)',
        padding: 'var(--s-6)',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: -12,
          right: -16,
          fontFamily: 'var(--serif)',
          fontSize: 96,
          fontWeight: 600,
          color: 'var(--rule)',
          fontStyle: 'italic',
          opacity: 0.7,
          lineHeight: 1,
          pointerEvents: 'none',
        }}
        aria-hidden="true"
      >
        {lineNo}
      </div>
      <div
        style={{
          fontFamily: 'var(--mono)',
          fontSize: 11,
          fontWeight: 600,
          letterSpacing: '0.16em',
          color: 'var(--stamp)',
          textTransform: 'uppercase',
          marginBottom: 'var(--s-3)',
          position: 'relative',
        }}
      >
        Step {lineNo}
      </div>
      <h3
        style={{
          marginBottom: 'var(--s-3)',
          fontSize: 22,
          position: 'relative',
        }}
      >
        {title}
      </h3>
      <p
        style={{
          color: 'var(--ink-soft)',
          fontSize: 15,
          lineHeight: 1.55,
          position: 'relative',
        }}
      >
        {body}
      </p>
    </div>
  );
}

function Stat({ number, label }: { number: string; label: string }) {
  return (
    <div>
      <div
        style={{
          fontFamily: 'var(--serif)',
          fontSize: 'clamp(36px, 5vw, 56px)',
          fontWeight: 600,
          color: 'var(--ink)',
          letterSpacing: '-0.02em',
          lineHeight: 1,
          marginBottom: 'var(--s-2)',
        }}
      >
        {number}
      </div>
      <div
        style={{
          fontSize: 13,
          color: 'var(--ink-faint)',
          fontFamily: 'var(--sans)',
        }}
      >
        {label}
      </div>
    </div>
  );
}


