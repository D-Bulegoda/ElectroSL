import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PortalStatusPill } from '../portal/PortalPageHeader';
import { CheckIcon, ShieldCheckIcon } from '../portal/PortalIcons';
import { getCheckoutSummary, processPayment } from '../../services/mockPaymentService';
import { formatCardCvv, formatCardExpiry, formatCardNumber, validateMockCard } from './cardUtils';

export default function MockPaymentGateway({ jobId = 1, onSuccess }) {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState('OnlineCard');
  const [cardholderName, setCardholderName] = useState('K. Perera');
  const [cardNumber, setCardNumber] = useState('4532 1100 2299 8844');
  const [cardExpiry, setCardExpiry] = useState('12/28');
  const [cardCvv, setCardCvv] = useState('123');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState(null);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getCheckoutSummary(jobId);
      setSummary(data);
      if (!data.isPaymentEligible) {
        setError(data.ineligibilityReason || 'Job is not eligible for payment.');
      }
    } catch (err) {
      setError(err.message || 'Failed to load authoritative checkout summary.');
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadSummary();
    });
    return () => { active = false; };
  }, [loadSummary]);

  const handlePayment = async (e) => {
    e.preventDefault();
    setError('');

    if (!summary || !summary.isPaymentEligible) {
      setError('Payment cannot proceed: Job is not eligible for checkout.');
      return;
    }

    if (paymentMethod === 'OnlineCard') {
      const cardValidationError = validateMockCard({
        cardholderName,
        cardNumber,
        cardExpiry,
        cardCvv,
      });
      if (cardValidationError) {
        setError(cardValidationError);
        return;
      }
    }

    setSubmitting(true);
    try {
      const result = await processPayment({
        jobId: Number(jobId),
        paymentMethod,
        ...(paymentMethod === 'OnlineCard'
          ? { cardholderName, cardNumber, cardExpiry, cardCvv }
          : {}),
      });

      setReceipt(result);
      if (onSuccess) onSuccess(result);
    } catch (err) {
      setError(err.message || 'Payment processing failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (receipt) {
    const isCash = String(receipt.paymentMethod).toLowerCase() === 'cash';
    return (
      <div className="portal-pin-card" style={{ maxWidth: '520px' }}>
        <div className="portal-card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <ShieldCheckIcon size={18} color="#0A192F" />
            <h3 className="portal-card-title">Digital Payment Receipt</h3>
          </div>
          <PortalStatusPill status="Paid" label="PAID" />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.84rem', marginBottom: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Transaction Reference</span>
            <strong style={{ color: '#000000' }}>#{receipt.transactionId}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Payment Method</span>
            <strong style={{ color: '#000000' }}>
              {isCash ? 'Cash On-Site' : `Online Card${receipt.cardLast4 ? ` (**** ${receipt.cardLast4})` : ''}`}
            </strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Agreed Labour Charge</span>
            <strong>LKR {Number(receipt.labourCharge || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Approved Equipment</span>
            <strong>LKR {Number(receipt.equipmentTotal || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #CBD5E1', paddingTop: '0.5rem', fontSize: '0.95rem' }}>
            <strong style={{ color: '#0A192F' }}>Grand Total</strong>
            <strong style={{ color: '#000000' }}>LKR {Number(receipt.grossJobValue || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong>
          </div>
          <div style={{ padding: '0.65rem 0.85rem', background: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '6px', marginTop: '0.25rem' }}>
            {isCash ? (
              <div>
                Platform 15% commission (<strong>-LKR {Number(receipt.platformCommission || 0).toFixed(2)}</strong>) deducted from technician wallet.
              </div>
            ) : (
              <div>
                Technician 85% net share (<strong>+LKR {Number(receipt.electricianEarnings || 0).toFixed(2)}</strong>) credited to technician wallet.
              </div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
          <Link to={`/customer/review?jobId=${receipt.jobId}`} className="portal-btn portal-btn-primary">
            Rate &amp; Review Electrician
          </Link>
          <Link to={`/customer/jobs?jobId=${receipt.jobId}`} className="portal-btn portal-btn-secondary">
            Back to Job Tracking
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handlePayment} className="portal-card" style={{ maxWidth: '500px' }}>
      <div className="portal-card-header">
        <div>
          <h3 className="portal-card-title">ElectroSL Mock Payment Gateway</h3>
          <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.76rem', color: '#0b2545' }}>
            Authoritative Job #{jobId} Settlement
          </p>
        </div>
        <PortalStatusPill status={summary?.jobStatus || 'Pending'} />
      </div>

      {loading ? (
        <p style={{ fontSize: '0.82rem', color: '#0b2545' }}>Loading authoritative checkout invoice...</p>
      ) : summary ? (
        <div style={{ background: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '6px', padding: '0.85rem', marginBottom: '1rem', fontSize: '0.82rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
            <span>Agreed Labour Charge</span>
            <strong>{summary.labourCharge != null ? `LKR ${Number(summary.labourCharge).toFixed(2)}` : 'Pending Quote'}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
            <span>Approved Equipment</span>
            <strong>LKR {Number(summary.billableEquipmentTotal || 0).toFixed(2)}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, borderTop: '1px solid #CBD5E1', paddingTop: '0.45rem', color: '#000000' }}>
            <span>Grand Total</span>
            <span>LKR {Number(summary.grossJobValue || 0).toFixed(2)}</span>
          </div>
        </div>
      ) : null}

      {error && (
        <div className="portal-banner portal-banner-alert" style={{ marginBottom: '1rem' }}>
          <span>{error}</span>
        </div>
      )}

      <div className="portal-form-group">
        <label className="portal-label">Select Payment Method</label>
        <select
          className="portal-select"
          value={paymentMethod}
          onChange={(e) => {
            setPaymentMethod(e.target.value);
            setError('');
          }}
          disabled={submitting || (summary && !summary.isPaymentEligible)}
        >
          <option value="OnlineCard">Online Card Payment (+85% Technician Credit)</option>
          <option value="Cash">Cash On-Site (-15% Commission Debit)</option>
        </select>
      </div>

      {paymentMethod === 'OnlineCard' && (
        <>
          <div className="portal-form-group">
            <label className="portal-label">Cardholder Name</label>
            <input
              className="portal-input"
              type="text"
              value={cardholderName}
              onChange={(e) => setCardholderName(e.target.value)}
              disabled={submitting}
              required
            />
          </div>

          <div className="portal-form-group">
            <label className="portal-label">Card Number (XXXX XXXX XXXX XXXX)</label>
            <input
              className="portal-input"
              type="text"
              inputMode="numeric"
              value={cardNumber}
              onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
              maxLength={19}
              disabled={submitting}
              required
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1rem' }}>
            <div className="portal-form-group" style={{ marginBottom: 0 }}>
              <label className="portal-label">Expiry (MM/YY)</label>
              <input
                className="portal-input"
                type="text"
                inputMode="numeric"
                value={cardExpiry}
                onChange={(e) => setCardExpiry(formatCardExpiry(e.target.value))}
                maxLength={5}
                disabled={submitting}
                required
              />
            </div>
            <div className="portal-form-group" style={{ marginBottom: 0 }}>
              <label className="portal-label">CVV (3 digits)</label>
              <input
                className="portal-input"
                type="password"
                inputMode="numeric"
                value={cardCvv}
                onChange={(e) => setCardCvv(formatCardCvv(e.target.value))}
                maxLength={3}
                disabled={submitting}
                required
              />
            </div>
          </div>
        </>
      )}

      <button
        type="submit"
        className="portal-btn portal-btn-primary portal-btn-lg"
        style={{ width: '100%' }}
        disabled={submitting || loading || !summary?.isPaymentEligible}
      >
        <CheckIcon size={15} color="#FFFFFF" />
        <span>
          {submitting
            ? 'Processing Settlement...'
            : paymentMethod === 'Cash'
            ? `Record Cash On-Site (LKR ${Number(summary?.grossJobValue || 0).toFixed(2)})`
            : `Pay LKR ${Number(summary?.grossJobValue || 0).toFixed(2)} via Card`}
        </span>
      </button>
    </form>
  );
}
