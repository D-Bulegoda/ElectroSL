import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import PortalPageHeader, { PortalStatusPill } from '../../components/portal/PortalPageHeader';
import { CheckIcon, ShieldCheckIcon } from '../../components/portal/PortalIcons';
import {
  formatCardCvv,
  formatCardExpiry,
  formatCardNumber,
  validateMockCard,
} from '../../components/payments/cardUtils';
import { getCheckoutSummary, processPayment } from '../../services/mockPaymentService';
import { formatDateTime } from '../../utils/formattingHelpers';

export default function CheckoutPayment() {
  const { jobId: paramJobId } = useParams();
  const [searchParams] = useSearchParams();
  const location = useLocation();

  const resolvedJobId = Number(
    paramJobId || searchParams.get('jobId') || location.state?.jobId || 0
  );
  const [jobId] = useState(resolvedJobId);

  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Supported gateway modes: "OnlineCard" | "Cash"
  const [paymentMethod, setPaymentMethod] = useState('OnlineCard');
  const [cardholderName, setCardholderName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState(null);

  const loadCheckoutSummary = useCallback(async (targetJobId) => {
    if (!targetJobId) {
      setError('No service job ID provided for checkout.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    setReceipt(null);

    try {
      const data = await getCheckoutSummary(targetJobId);
      setSummary(data);
      if (data?.customerName && !cardholderName) {
        setCardholderName(data.customerName);
      }
      if (!data.isPaymentEligible) {
        setError(data.ineligibilityReason || 'This job is currently ineligible for payment.');
      }
    } catch (err) {
      setError(err.message || 'Failed to load checkout summary. Ensure you are signed in as the job customer.');
      setSummary(null);
    } finally {
      setLoading(false);
    }
  }, [cardholderName]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadCheckoutSummary(jobId);
    });
    return () => { active = false; };
  }, [jobId, loadCheckoutSummary]);

  const handlePayment = async (event) => {
    event?.preventDefault();
    if (!summary || !summary.isPaymentEligible) {
      setError(error || 'This job is not eligible for payment.');
      return;
    }

    if (paymentMethod === 'OnlineCard') {
      const cardError = validateMockCard({
        cardholderName,
        cardNumber,
        cardExpiry,
        cardCvv,
      });
      if (cardError) {
        setError(cardError);
        return;
      }
    }

    setSubmitting(true);
    setError('');

    try {
      const result = await processPayment({
        jobId: summary.jobId,
        paymentMethod,
        ...(paymentMethod === 'OnlineCard'
          ? { cardholderName, cardNumber, cardExpiry, cardCvv }
          : {}),
      });
      setReceipt(result);
    } catch (err) {
      setError(err.message || 'Payment processing failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', maxWidth: '1080px' }}>
      <PortalPageHeader
        backTo={jobId ? `/customer/jobs?jobId=${jobId}` : '/customer/dashboard'}
        backLabel="Back"
        title="Checkout & Mock Payment Gateway"
        status={receipt ? 'Paid' : summary?.jobStatus || 'Pending'}
        statusLabel={receipt ? 'PAID' : summary?.jobStatus}
        subtitle={`Job Reference: JOB-${String(jobId).padStart(4, '0')} • Agreed Labour + Approved Equipment Invoice`}
      />

      {loading ? (
        <div className="portal-card" style={{ textAlign: 'center', padding: '2.5rem', color: '#0b2545' }}>
          Loading authoritative checkout invoice...
        </div>
      ) : error && !summary ? (
        <div className="portal-card">
          <div className="portal-banner portal-banner-alert" style={{ marginBottom: '1rem' }}>
            <span>{error}</span>
          </div>
          <button
            type="button"
            className="portal-btn portal-btn-primary"
            onClick={() => loadCheckoutSummary(jobId)}
          >
            Retry
          </button>
        </div>
      ) : summary ? (
        <div className="portal-grid-2" style={{ alignItems: 'start' }}>
          {/* Left Column: Itemized Service Invoice */}
          <section className="portal-card">
            <div className="portal-card-header">
              <h2 className="portal-card-title">Itemized Invoice Summary</h2>
              <PortalStatusPill status={summary.jobStatus} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1rem', padding: '0.85rem', background: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '6px' }}>
              <div>
                <div className="portal-kpi-label">Job Reference</div>
                <strong style={{ color: '#000000' }}>JOB-{String(summary.jobId).padStart(4, '0')}</strong>
              </div>
              <div>
                <div className="portal-kpi-label">Assigned Electrician</div>
                <strong style={{ color: '#000000' }}>{summary.electricianName || 'Pending Assignment'}</strong>
              </div>
              <div>
                <div className="portal-kpi-label">Customer</div>
                <strong style={{ color: '#000000' }}>{summary.customerName}</strong>
              </div>
              <div>
                <div className="portal-kpi-label">Service Status</div>
                <strong style={{ color: '#0A192F' }}>{summary.jobStatus}</strong>
              </div>
            </div>

            {!summary.isPaymentEligible && !receipt && (
              <div className="portal-banner portal-banner-alert" style={{ marginBottom: '1rem' }}>
                <div>
                  <strong style={{ display: 'block' }}>Checkout Ineligible</strong>
                  <span style={{ fontSize: '0.8125rem' }}>{summary.ineligibilityReason}</span>
                </div>
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', fontSize: '0.84rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '0.5rem', borderBottom: '1px solid #CBD5E1' }}>
                <span>Agreed Labour Charge</span>
                <strong style={{ color: '#000000' }}>
                  {summary.labourCharge != null
                    ? `LKR ${Number(summary.labourCharge).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                    : 'Pending Admin Quote'}
                </strong>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '0.5rem', borderBottom: '1px solid #CBD5E1' }}>
                <span>Approved Equipment &amp; Site Materials</span>
                <strong style={{ color: '#000000' }}>
                  LKR {Number(summary.billableEquipmentTotal).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </strong>
              </div>

              {summary.equipmentItems && summary.equipmentItems.length > 0 && (
                <div style={{ padding: '0.5rem 0.75rem', background: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '6px' }}>
                  <div className="portal-kpi-label" style={{ marginBottom: '0.35rem' }}>
                    Approved / Claimed Materials Breakdown
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                    {summary.equipmentItems.map((item) => (
                      <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
                        <span>{item.itemName} (x{item.quantity}) — {item.status}</span>
                        <strong style={{ color: '#000000' }}>LKR {Number(item.totalPrice).toFixed(2)}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#0b2545' }}>
                <span>Platform Commission ({Math.round(summary.platformCommissionRate * 100)}%)</span>
                <strong>LKR {Number(summary.platformCommission).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#0b2545', paddingBottom: '0.6rem', borderBottom: '1px solid #CBD5E1' }}>
                <span>Technician Net Share ({Math.round((1 - summary.platformCommissionRate) * 100)}%)</span>
                <strong>LKR {Number(summary.electricianEarnings).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '0.35rem', fontSize: '1.05rem' }}>
                <strong style={{ color: '#0A192F' }}>Grand Total Payable</strong>
                <strong style={{ color: '#000000', fontSize: '1.25rem' }}>
                  LKR {Number(summary.grossJobValue).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </strong>
              </div>
            </div>
          </section>

          {/* Right Column: Mock Gateway Form OR Digital Payment Receipt */}
          {receipt ? (
            <section className="portal-pin-card">
              <div className="portal-card-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <ShieldCheckIcon size={18} color="#0A192F" />
                  <h2 className="portal-card-title">Digital Payment Receipt</h2>
                </div>
                <PortalStatusPill status="Paid" label="CONFIRMED" />
              </div>

              <div className="portal-banner portal-banner-navy" style={{ marginBottom: '1rem' }}>
                <div>
                  <strong style={{ display: 'block', fontSize: '0.95rem' }}>
                    Payment Completed — Receipt #{receipt.transactionId}
                  </strong>
                  <span style={{ fontSize: '0.78rem', color: '#CBD5E1' }}>
                    Processed: {receipt.processedAtUtc ? formatDateTime(receipt.processedAtUtc) : 'Just now'}
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', fontSize: '0.84rem', marginBottom: '1.15rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Method</span>
                  <strong style={{ color: '#000000' }}>
                    {receipt.paymentMethod === 'Cash'
                      ? 'Cash On-Site (Direct to Technician)'
                      : `Online Card${receipt.cardLast4 ? ` (**** ${receipt.cardLast4})` : ''}`}
                  </strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Agreed Labour</span>
                  <strong>LKR {Number(receipt.labourCharge || 0).toFixed(2)}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Approved Equipment</span>
                  <strong>LKR {Number(receipt.equipmentTotal || 0).toFixed(2)}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #CBD5E1', paddingTop: '0.5rem' }}>
                  <strong style={{ color: '#0A192F' }}>Grand Total</strong>
                  <strong style={{ color: '#000000' }}>LKR {Number(receipt.grossJobValue || 0).toFixed(2)}</strong>
                </div>
                <div style={{ padding: '0.75rem', background: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '6px', marginTop: '0.25rem' }}>
                  {receipt.paymentMethod === 'Cash' ? (
                    <span>
                      Paid directly in cash to electrician. Platform 15% commission (<strong>-LKR {Number(receipt.platformCommission || 0).toFixed(2)}</strong>) deducted from technician wallet.
                    </span>
                  ) : (
                    <span>
                      Paid online via Mock Gateway. Technician credited 85% net share (<strong>+LKR {Number(receipt.electricianEarnings || 0).toFixed(2)}</strong>) directly to their wallet.
                    </span>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
                <Link to={`/customer/review?jobId=${receipt.jobId}`} className="portal-btn portal-btn-primary">
                  Rate &amp; Review Electrician
                </Link>
                <Link to={`/customer/jobs?jobId=${receipt.jobId}`} className="portal-btn portal-btn-secondary">
                  View Job Tracking
                </Link>
              </div>
            </section>
          ) : (
            <form onSubmit={handlePayment} className="portal-card">
              <div className="portal-card-header">
                <h2 className="portal-card-title">Select Payment Method</h2>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1rem' }}>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '0.75rem',
                    padding: '0.9rem',
                    borderRadius: '6px',
                    border: paymentMethod === 'OnlineCard' ? '2px solid #0A192F' : '1px solid #CBD5E1',
                    background: paymentMethod === 'OnlineCard' ? '#F8FAFC' : '#FFFFFF',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="OnlineCard"
                    checked={paymentMethod === 'OnlineCard'}
                    onChange={() => {
                      setPaymentMethod('OnlineCard');
                      setError('');
                    }}
                    disabled={submitting}
                    style={{ marginTop: '3px', accentColor: '#0A192F' }}
                  />
                  <div style={{ flex: 1 }}>
                    <strong style={{ color: '#000000' }}>Online Card Payment (Mock Gateway)</strong>
                    <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.78rem', color: '#0b2545' }}>
                      Pay LKR {Number(summary.grossJobValue).toLocaleString(undefined, { minimumFractionDigits: 2 })} via Visa/Mastercard. Technician wallet receives +85% (LKR {Number(summary.electricianEarnings).toFixed(2)}).
                    </p>
                  </div>
                </label>

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '0.75rem',
                    padding: '0.9rem',
                    borderRadius: '6px',
                    border: paymentMethod === 'Cash' ? '2px solid #0A192F' : '1px solid #CBD5E1',
                    background: paymentMethod === 'Cash' ? '#F8FAFC' : '#FFFFFF',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="Cash"
                    checked={paymentMethod === 'Cash'}
                    onChange={() => {
                      setPaymentMethod('Cash');
                      setError('');
                    }}
                    disabled={submitting}
                    style={{ marginTop: '3px', accentColor: '#0A192F' }}
                  />
                  <div style={{ flex: 1 }}>
                    <strong style={{ color: '#000000' }}>Cash On-Site (Direct to Technician)</strong>
                    <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.78rem', color: '#0b2545' }}>
                      Pay LKR {Number(summary.grossJobValue).toLocaleString(undefined, { minimumFractionDigits: 2 })} cash directly on-site. 15% platform commission (-LKR {Number(summary.platformCommission).toFixed(2)}) is deducted from technician wallet.
                    </p>
                  </div>
                </label>
              </div>

              {paymentMethod === 'OnlineCard' && (
                <div style={{ padding: '1rem', background: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '6px', marginBottom: '1rem' }}>
                  <div className="portal-form-group">
                    <label className="portal-label">Cardholder Name</label>
                    <input
                      className="portal-input"
                      type="text"
                      placeholder="Name on Card"
                      value={cardholderName}
                      onChange={(e) => setCardholderName(e.target.value)}
                      disabled={submitting}
                      required
                    />
                  </div>

                  <div className="portal-form-group">
                    <label className="portal-label">16-Digit Card Number</label>
                    <input
                      className="portal-input"
                      type="text"
                      inputMode="numeric"
                      placeholder="4532 1100 2299 8844"
                      value={cardNumber}
                      onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                      maxLength={19}
                      disabled={submitting}
                      required
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                    <div className="portal-form-group" style={{ marginBottom: 0 }}>
                      <label className="portal-label">Expiry (MM/YY)</label>
                      <input
                        className="portal-input"
                        type="text"
                        inputMode="numeric"
                        placeholder="12/28"
                        value={cardExpiry}
                        onChange={(e) => setCardExpiry(formatCardExpiry(e.target.value))}
                        maxLength={5}
                        disabled={submitting}
                        required
                      />
                    </div>
                    <div className="portal-form-group" style={{ marginBottom: 0 }}>
                      <label className="portal-label">CVV</label>
                      <input
                        className="portal-input"
                        type="password"
                        inputMode="numeric"
                        placeholder="123"
                        value={cardCvv}
                        onChange={(e) => setCardCvv(formatCardCvv(e.target.value))}
                        maxLength={3}
                        disabled={submitting}
                        required
                      />
                    </div>
                  </div>
                </div>
              )}

              {error && (
                <div className="portal-banner portal-banner-alert" style={{ marginBottom: '1rem' }}>
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                className="portal-btn portal-btn-primary portal-btn-lg"
                disabled={submitting || !summary.isPaymentEligible}
                style={{ width: '100%' }}
              >
                <CheckIcon size={15} color="#FFFFFF" />
                <span>
                  {submitting
                    ? 'Processing Payment...'
                    : paymentMethod === 'Cash'
                    ? `Confirm Cash On-Site (LKR ${Number(summary.grossJobValue).toLocaleString()})`
                    : `Pay Online via Card (LKR ${Number(summary.grossJobValue).toLocaleString()})`}
                </span>
              </button>

              <p style={{ margin: '0.85rem 0 0 0', fontSize: '0.74rem', color: '#0b2545' }}>
                All amounts are computed server-side from agreed labour charges and approved equipment claims.
              </p>
            </form>
          )}
        </div>
      ) : null}
    </div>
  );
}
