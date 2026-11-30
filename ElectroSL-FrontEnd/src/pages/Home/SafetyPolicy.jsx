import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';

const SAFETY_SECTIONS = [
  {
    number: '01',
    title: 'Technician Vetting, KYC & 2D Circuit Simulator Clearance',
    points: [
      'Every electrician on ElectroSL undergoes strict identity and credential verification, including Sri Lankan National Identity Card (NIC) validation and NVQ Level 3, Level 4, or Level 5 trade certificate review by platform administrators.',
      'Before accepting live customer dispatches, technicians must pass the ElectroSL 230V 2D Circuit Simulator assessment covering phase/neutral polarity, MCB/RCD protection, and fault isolation.',
      'Unapproved or suspended technician accounts are strictly blocked from receiving customer jobs or Emergency SOS alerts.',
    ],
  },
  {
    number: '02',
    title: '230V AC On-Site Electrical Compliance & Isolation Protocol',
    points: [
      'All residential and commercial electrical work must comply with Sri Lanka 230V AC (50 Hz) single-phase / 400V three-phase wiring regulations and SLSI safety standards.',
      'Technicians must isolate power at the main distribution board (DB), verify zero voltage with a calibrated tester, and secure breakers before servicing live circuits or replacing switchgear.',
      'Proper insulated tools, voltage-rated footwear, and personal protective equipment (PPE) are mandatory on every job site.',
    ],
  },
  {
    number: '03',
    title: '6-Digit OTP Arrival & Work Verification',
    points: [
      'Customers receive a unique 6-digit Start Verification PIN upon electrician dispatch. Never grant property access unless the technician matches the assigned profile name, specialization, and +94 contact number shown on your dashboard.',
      'Work officially commences only after the technician enters your 6-digit Start PIN on-site, creating an auditable timestamped safety log.',
    ],
  },
  {
    number: '04',
    title: 'Standardized Equipment & Material Safety',
    points: [
      'Replacement breakers (MCBs, RCCBs, RCBOs), cables, isolators, and accessories billed through ElectroSL are referenced against the Admin-verified Equipment Price Catalog.',
      'Technicians must submit itemized equipment lists for explicit Customer digital approval before final billing, preventing substandard or unapproved components from being installed.',
    ],
  },
  {
    number: '05',
    title: '24/7 Emergency SOS & Life-Safety Escalation',
    points: [
      'Use the ElectroSL Emergency SOS feature for urgent indoor power trips, DB failures, burning odors, or localized short circuits requiring rapid certified dispatch.',
      'For downed overhead utility lines, transformer explosions, or active electrical fires, immediately evacuate the area and contact Ceylon Electricity Board (1987), LECO (1910), or Fire & Rescue (110) before requesting technician support.',
    ],
  },
  {
    number: '06',
    title: 'Zero-Tolerance Policy & Incident Reporting',
    points: [
      'Subcontracting jobs to unverified third parties, bypassing main-breaker isolation, falsifying equipment bills, or soliciting off-platform cash payments outside ElectroSL records results in immediate permanent removal.',
      'Customers and technicians can report any on-site safety hazard directly through the Live Job Tracking portal for immediate administrative intervention.',
    ],
  },
];

export default function SafetyPolicy() {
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
            230V AC Certified Service Network • Sri Lanka
          </div>
          <h1 style={{ margin: '0 0 12px', fontSize: '32px', fontWeight: 800, letterSpacing: '-0.02em' }}>
            Safety Policy &amp; Electrical Compliance
          </h1>
          <p style={{ margin: 0, maxWidth: '720px', color: '#CBD5E1', fontSize: '15px', lineHeight: 1.65 }}>
            ElectroSL enforces strict technician verification, 230V AC isolation procedures, and OTP-audited job execution to protect homeowners, businesses, and certified electricians across Sri Lanka.
          </p>
        </div>
      </section>

      {/* Content Cards */}
      <main style={{ flex: 1, padding: '40px 24px 64px' }}>
        <div style={{ maxWidth: '1040px', margin: '0 auto', display: 'grid', gap: '20px' }}>
          {SAFETY_SECTIONS.map((section) => (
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

              <ul style={{ margin: 0, paddingLeft: '20px', color: '#000000', fontSize: '14.5px', lineHeight: 1.7 }}>
                {section.points.map((point, index) => (
                  <li key={index} style={{ marginBottom: index === section.points.length - 1 ? 0 : '8px' }}>
                    {point}
                  </li>
                ))}
              </ul>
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
            <Link to="/safety-policy" style={{ color: '#FFFFFF', fontWeight: 600, textDecoration: 'underline' }}>
              Safety Policy
            </Link>
            <Link to="/terms-of-service" style={{ color: '#CBD5E1', textDecoration: 'underline' }}>
              Terms of Service
            </Link>
          </div>
          <span>230V AC Certified Service Network</span>
        </div>
      </footer>
    </div>
  );
}