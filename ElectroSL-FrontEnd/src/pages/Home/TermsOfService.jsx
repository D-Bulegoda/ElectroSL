import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';

const TERMS_SECTIONS = [
  {
    number: '01',
    title: 'Scope of the ElectroSL Platform',
    paragraphs: [
      'ElectroSL operates as an on-demand electrical service dispatch and workflow platform connecting residential and commercial Customers in Sri Lanka with independent, NVQ-qualified Electricians.',
      'By registering an account, posting a service request, or accepting a job dispatch, you agree to comply with these Terms of Service and the ElectroSL Safety Policy.',
    ],
  },
  {
    number: '02',
    title: 'Account Registration, KYC & Eligibility',
    paragraphs: [
      'Customers must provide accurate contact details, a valid +94 mobile number, and an accurate service location for each electrical request.',
      'Electricians must submit authentic Sri Lankan National Identity Card (NIC) documentation, valid NVQ qualifications, and complete the 230V 2D Circuit Simulator test. ElectroSL reserves the right to reject, suspend, or revoke approval for inaccurate or expired credentials.',
    ],
  },
  {
    number: '03',
    title: 'Job Dispatch, GPS Tracking & 6-Digit OTP Verification',
    paragraphs: [
      'Customers may post open electrical requests or select an available verified technician for direct dispatch. Active technicians share live GPS coordinates during dispatch to provide accurate arrival tracking.',
      'Each job is governed by a 6-digit Start Verification PIN. Entering the Start PIN confirms on-site technician arrival and authorizes work commencement under the agreed labour estimate.',
    ],
  },
  {
    number: '04',
    title: 'Equipment Bills, Checkout & 85% / 15% Commission Settlement',
    paragraphs: [
      'Total job charges consist of the Agreed Labour Amount plus any itemized Equipment Bill submitted by the electrician and digitally approved by the Customer prior to checkout.',
      'Customers may settle invoices via Online Card Payment (ElectroSL Payment Gateway) or Cash On-Site. ElectroSL retains a 15% platform service commission on the gross job total, while 85% represents net technician earnings.',
      'For Online Card payments, 85% net earnings are credited directly to the technician’s ElectroSL Wallet. For Cash On-Site jobs where the technician collects 100% of the total bill directly from the Customer, the 15% platform commission is debited from the technician’s ElectroSL Wallet. Technicians must maintain zero outstanding commission debt (Zero-Debt Gate) before requesting bank payouts.',
    ],
  },
  {
    number: '05',
    title: 'Cancellations, Equipment Disputes & Reviews',
    paragraphs: [
      'Customers may cancel a Pending job request at no charge before a technician arrives on-site and verifies the Start PIN. If a Customer rejects an unapproved equipment list, both parties must agree on revised materials before installation proceeds.',
      'Upon job completion and payment settlement, Customers may submit a verified 1–5 star rating and review, which updates the technician’s public ElectroSL Digital Portfolio.',
    ],
  },
  {
    number: '06',
    title: 'Limitation of Liability & Governing Law',
    paragraphs: [
      'ElectroSL verifies technician credentials and enforces structured digital safety workflows, while independent electricians remain directly responsible for on-site workmanship and compliance with Sri Lankan electrical codes.',
      'These Terms of Service are governed by and construed in accordance with the laws of the Democratic Socialist Republic of Sri Lanka.',
    ],
  },
];

export default function TermsOfService() {
  const navigate = useNavigate();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: '#F8FAFC', color: '#000000' }}>
      {/* Top Navigation Bar */}
      <header
        style={{
          backgroundColor: '#0A192F',
          color: '#FFFFFF',
          borderBottom: '1px solid rgba(203, 213, 225, 0.16)',
          padding: '16px 24px',
        }}
      >
        <div
          style={{
            maxWidth: '1040px',
            margin: '0 auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
            flexWrap: 'wrap',
          }}
        >
          <Link
            to="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '10px',
              color: '#FFFFFF',
              textDecoration: 'none',
              fontSize: '20px',
              fontWeight: 800,
              letterSpacing: '-0.02em',
            }}
          >
            <span
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                backgroundColor: '#FFFFFF',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" fill="#0A192F" />
              </svg>
            </span>
            ElectroSL
          </Link>

          <button
            type="button"
            onClick={() => navigate('/')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '8px 16px',
              backgroundColor: '#FFFFFF',
              color: '#0A192F',
              border: '1px solid #CBD5E1',
              borderRadius: '8px',
              fontSize: '13px',
              fontWeight: 700,
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#F8FAFC';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#FFFFFF';
            }}
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M19 12H5" />
              <path d="M12 19l-7-7 7-7" />
            </svg>
            Back to Home
          </button>
        </div>
      </header>

      {/* Hero Banner */}
      <section
        style={{
          backgroundColor: '#0A192F',
          color: '#FFFFFF',
          padding: '44px 24px 52px',
          borderBottom: '1px solid #CBD5E1',
        }}
      >
        <div style={{ maxWidth: '1040px', margin: '0 auto' }}>
          <div
            style={{
              display: 'inline-block',
              padding: '5px 12px',
              borderRadius: '999px',
              border: '1px solid rgba(203, 213, 225, 0.35)',
              backgroundColor: 'rgba(255, 255, 255, 0.06)',
              color: '#CBD5E1',
              fontSize: '12px',
              fontWeight: 600,
              marginBottom: '14px',
            }}
          >
            Effective Date: November 2026 • Sri Lanka
          </div>
          <h1 style={{ margin: '0 0 12px', fontSize: '32px', fontWeight: 800, letterSpacing: '-0.02em' }}>
            Terms of Service
          </h1>
          <p style={{ margin: 0, maxWidth: '720px', color: '#CBD5E1', fontSize: '15px', lineHeight: 1.65 }}>
            Please review these terms governing service requests, technician verification, equipment bill approvals, and digital wallet settlements on the ElectroSL platform.
          </p>
        </div>
      </section>

      {/* Content Cards */}
      <main style={{ flex: 1, padding: '40px 24px 64px' }}>
        <div style={{ maxWidth: '1040px', margin: '0 auto', display: 'grid', gap: '20px' }}>
          {TERMS_SECTIONS.map((section) => (
            <article
              key={section.number}
              style={{
                backgroundColor: '#FFFFFF',
                border: '1px solid #CBD5E1',
                borderRadius: '12px',
                padding: '24px 28px',
                boxShadow: '0 1px 3px rgba(10, 25, 47, 0.04)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minWidth: '34px',
                    height: '28px',
                    padding: '0 8px',
                    borderRadius: '6px',
                    backgroundColor: '#0A192F',
                    color: '#FFFFFF',
                    fontSize: '12px',
                    fontWeight: 700,
                  }}
                >
                  {section.number}
                </span>
                <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: '#0A192F' }}>
                  {section.title}
                </h2>
              </div>

              <div style={{ display: 'grid', gap: '10px', color: '#000000', fontSize: '14.5px', lineHeight: 1.7 }}>
                {section.paragraphs.map((text, index) => (
                  <p key={index} style={{ margin: 0 }}>
                    {text}
                  </p>
                ))}
              </div>
            </article>
          ))}
        </div>
      </main>

      {/* Footer */}
      <footer
        style={{
          backgroundColor: '#0A192F',
          color: '#CBD5E1',
          padding: '20px 24px',
          fontSize: '13px',
        }}
      >
        <div
          style={{
            maxWidth: '1040px',
            margin: '0 auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>
            <span>© {new Date().getFullYear()} ElectroSL. All rights reserved.</span>
            <Link to="/safety-policy" style={{ color: '#CBD5E1', textDecoration: 'underline' }}>
              Safety Policy
            </Link>
            <Link to="/terms-of-service" style={{ color: '#FFFFFF', fontWeight: 600, textDecoration: 'underline' }}>
              Terms of Service
            </Link>
          </div>
          <span>230V AC Certified Service Network</span>
        </div>
      </footer>
    </div>
  );
}