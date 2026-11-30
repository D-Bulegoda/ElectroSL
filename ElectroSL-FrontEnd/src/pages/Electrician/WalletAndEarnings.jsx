import { useCallback, useEffect, useState } from 'react';
import PortalPageHeader, { PortalStatusPill } from '../../components/portal/PortalPageHeader';
import { AlertTriangleIcon, CheckIcon, WalletIcon } from '../../components/portal/PortalIcons';
import { fetchWithAuth } from '../../services/api';
import { formatDateTime } from '../../utils/formattingHelpers';

const formatSignedLkr = (val) => {
  const num = Number(val) || 0;
  const abs = Math.abs(num).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return num < 0 ? `- LKR ${abs}` : `LKR ${abs}`;
};

const getLedgerCategoryLabel = (transactionType, amount) => {
  if (transactionType === 'DigitalJobEarning') return '+85% Card Job Credit';
  if (transactionType === 'CashJobCommissionDebit') return '-15% Cash Job Commission';
  if (transactionType === 'PayoutDisbursed') return 'Bank Payout Disbursed';
  if (transactionType === 'PayoutReversal') return 'Bank Payout Reversal';
  if (transactionType === 'AdminAdjustmentCredit') return 'Admin Credit';
  if (transactionType === 'AdminAdjustmentDebit') return 'Admin Debit';
  return Number(amount) >= 0 ? 'Credit' : 'Debit';
};

export default function WalletAndEarnings() {
  const [wallet, setWallet] = useState(null);
  const [userId, setUserId] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [payoutAmount, setPayoutAmount] = useState('');
  const [bankName, setBankName] = useState('Commercial Bank of Ceylon');
  const [accountNumber, setAccountNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [submittingPayout, setSubmittingPayout] = useState(false);
  const [payoutFeedback, setPayoutFeedback] = useState(null);

  const loadWallet = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const storedUser = localStorage.getItem('user');
      if (!storedUser) {
        setLoading(false);
        return;
      }
      const user = JSON.parse(storedUser);
      const id = Number(user.userId || user.id || 0);
      if (!id) {
        setLoading(false);
        return;
      }
      setUserId(id);

      const data = await fetchWithAuth(`/ElectricianProfile/${id}/wallet`);
      setWallet(data);
    } catch (err) {
      setError(err.message || 'Failed to load wallet details.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadWallet();
    });
    return () => { active = false; };
  }, [loadWallet]);

  const currentBalance = Number(wallet?.currentWalletBalance || 0);
  const commissionDebt = Number(wallet?.outstandingCommissionDebt || 0);
  const availablePayout = Number(wallet?.availablePayoutBalance || 0);
  const minPayoutAmount = Number(wallet?.minPayoutAmount || 1000);
  const isPayoutLocked = Boolean(wallet?.isPayoutLocked || commissionDebt > 0);
  const canRequestPayout = !isPayoutLocked && availablePayout >= minPayoutAmount;
  const transactions = wallet?.transactions || [];
  const payoutRequests = wallet?.payoutRequests || [];
  const payoutRecords = wallet?.payoutRecords || [];

  const handlePayoutSubmit = async (e) => {
    e.preventDefault();
    if (!userId) return;
    setPayoutFeedback(null);

    const parsedAmount = Number(payoutAmount);
    if (!Number.isFinite(parsedAmount) || parsedAmount < minPayoutAmount) {
      setPayoutFeedback({
        type: 'error',
        text: `Minimum payout request amount is LKR ${minPayoutAmount.toLocaleString()}.`,
      });
      return;
    }

    setSubmittingPayout(true);
    try {
      const res = await fetchWithAuth(`/Electrician/${userId}/payout-request`, {
        method: 'POST',
        body: JSON.stringify({
          amount: parsedAmount,
          bankName: bankName.trim(),
          accountNumber: accountNumber.trim(),
          notes: notes.trim() || 'Wallet payout withdrawal request',
        }),
      });
      setPayoutAmount('');
      setAccountNumber('');
      setNotes('');
      setPayoutFeedback({
        type: 'success',
        text: res.message || 'Payout request submitted for Administration bank disbursement.',
      });
      await loadWallet();
    } catch (err) {
      setPayoutFeedback({
        type: 'error',
        text: err.message || 'Unable to submit payout request.',
      });
    } finally {
      setSubmittingPayout(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', maxWidth: '1120px' }}>
      <PortalPageHeader
        backTo="/electrician/dashboard"
        backLabel="Back"
        title="Wallet & Commission Ledger"
        status={isPayoutLocked || currentBalance < 0 ? 'Rejected' : 'Verified'}
        statusLabel={
          currentBalance < 0
            ? 'NEGATIVE BALANCE (COMMISSION DUE)'
            : isPayoutLocked
            ? 'DEBT LOCKED'
            : 'SETTLED'
        }
        subtitle="Track +85% Card job credits, -15% Cash job commission deductions, and bank payout requests."
      />

      {error && (
        <div className="portal-banner portal-banner-alert">
          <span>{error}</span>
        </div>
      )}

      {!loading && isPayoutLocked && (
        <div className="portal-banner portal-banner-alert">
          <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'flex-start' }}>
            <AlertTriangleIcon size={18} color="#000000" />
            <div>
              <strong style={{ display: 'block', marginBottom: '0.2rem' }}>
                Withdrawals Blocked — Zero-Debt Gate Active
              </strong>
              <span style={{ fontSize: '0.82rem' }}>
                You currently owe <strong>LKR {commissionDebt.toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong> in 15% platform commissions from Cash On-Site jobs. Future Card payments (+85% net share) will recover this debt automatically before payouts unlock.
              </span>
            </div>
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div className="portal-kpi-grid" style={{ marginBottom: 0 }}>
        <div className="portal-kpi-card">
          <div className="portal-kpi-label">Live Wallet Balance</div>
          <div className="portal-kpi-value" style={{ color: currentBalance < 0 ? '#000000' : '#000000' }}>
            {loading ? '...' : formatSignedLkr(currentBalance)}
          </div>
          <div className="portal-kpi-sub">
            {currentBalance < 0 ? 'Negative balance from cash commissions' : '+85% card credits minus -15% cash fees'}
          </div>
        </div>

        <div className="portal-kpi-card">
          <div className="portal-kpi-label">Outstanding Commission Debt</div>
          <div className="portal-kpi-value">
            {loading ? '...' : `LKR ${commissionDebt.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          </div>
          <div className="portal-kpi-sub">15% platform fees owed from cash jobs</div>
        </div>

        <div className="portal-kpi-card">
          <div className="portal-kpi-label">Available Withdrawable Balance</div>
          <div className="portal-kpi-value">
            {loading ? '...' : `LKR ${availablePayout.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          </div>
          <div className="portal-kpi-sub">
            {isPayoutLocked ? 'Locked until commission debt reaches LKR 0.00' : `Min request LKR ${minPayoutAmount.toLocaleString()}`}
          </div>
        </div>
      </div>

      {/* Payout Request Card & Payout History */}
      <div className="portal-grid-2" style={{ alignItems: 'start' }}>
        <form onSubmit={handlePayoutSubmit} className="portal-card">
          <div className="portal-card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <WalletIcon size={16} color="#0A192F" />
              <h2 className="portal-card-title">Request Bank Payout</h2>
            </div>
            <PortalStatusPill
              status={canRequestPayout ? 'Approved' : 'Pending'}
              label={canRequestPayout ? 'ELIGIBLE' : 'LOCKED / BELOW MIN'}
            />
          </div>

          <div className="portal-form-group">
            <label className="portal-label">Payout Amount (LKR)</label>
            <input
              className="portal-input"
              type="number"
              step="0.01"
              min={minPayoutAmount}
              max={availablePayout > 0 ? availablePayout : undefined}
              placeholder={`Min LKR ${minPayoutAmount.toLocaleString()}`}
              value={payoutAmount}
              onChange={(e) => setPayoutAmount(e.target.value)}
              disabled={!canRequestPayout || submittingPayout}
              required
            />
          </div>

          <div className="portal-form-group">
            <label className="portal-label">Sri Lankan Bank Name</label>
            <input
              className="portal-input"
              type="text"
              placeholder="Commercial Bank of Ceylon / BOC / Sampath"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              disabled={!canRequestPayout || submittingPayout}
              required
            />
          </div>

          <div className="portal-form-group">
            <label className="portal-label">Bank Account Number (Stored Masked ****XXXX)</label>
            <input
              className="portal-input"
              type="text"
              placeholder="Enter account digits (only last 4 digits are retained)"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              disabled={!canRequestPayout || submittingPayout}
              required
            />
          </div>

          <div className="portal-form-group">
            <label className="portal-label">Settlement Note (Optional)</label>
            <input
              className="portal-input"
              type="text"
              placeholder="Weekly settlement transfer"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={!canRequestPayout || submittingPayout}
            />
          </div>

          {payoutFeedback && (
            <div
              className={`portal-banner ${payoutFeedback.type === 'success' ? 'portal-banner-navy' : 'portal-banner-alert'}`}
              style={{ marginBottom: '1rem' }}
            >
              <span>{payoutFeedback.text}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={!canRequestPayout || submittingPayout}
            className="portal-btn portal-btn-primary"
            style={{ width: '100%' }}
          >
            <CheckIcon size={15} color="#FFFFFF" />
            <span>
              {submittingPayout
                ? 'Submitting Payout Request...'
                : canRequestPayout
                ? 'Submit Payout Request to Admin'
                : isPayoutLocked
                ? 'Locked Under Zero-Debt Gate'
                : `Requires >= LKR ${minPayoutAmount.toLocaleString()} Available`}
            </span>
          </button>
        </form>

        {/* Payout Requests & Disbursed Transfers */}
        <section className="portal-card">
          <div className="portal-card-header">
            <h2 className="portal-card-title">Payout Requests &amp; Disbursements</h2>
          </div>

          {payoutRequests.length === 0 && payoutRecords.length === 0 ? (
            <p style={{ margin: 0, color: '#0b2545' }}>
              No bank payout requests or disbursements recorded yet.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              {payoutRequests.map((req) => (
                <div
                  key={`req-${req.payoutRequestId}`}
                  style={{
                    padding: '0.75rem 0.9rem',
                    border: '1px solid #CBD5E1',
                    borderRadius: '6px',
                    background: '#F8FAFC',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.5rem',
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <strong style={{ color: '#000000' }}>
                      Request #{req.payoutRequestId} — LKR {Number(req.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </strong>
                    <div style={{ fontSize: '0.75rem', color: '#0b2545' }}>
                      {req.bankName} ({req.accountNumberMasked}) • {formatDateTime(req.requestedAtUtc)}
                      {req.bankTransferReference ? ` • Ref: ${req.bankTransferReference}` : ''}
                    </div>
                  </div>
                  <PortalStatusPill
                    status={req.status === 'Disbursed' ? 'Approved' : 'Pending'}
                    label={req.status}
                  />
                </div>
              ))}

              {payoutRecords.map((pr) => (
                <div
                  key={`rec-${pr.payoutId}`}
                  style={{
                    padding: '0.75rem 0.9rem',
                    border: '1px solid #CBD5E1',
                    borderRadius: '6px',
                    background: '#FFFFFF',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.5rem',
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <strong style={{ color: '#000000' }}>
                      Bank Transfer #{pr.payoutId} — LKR {Number(pr.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </strong>
                    <div style={{ fontSize: '0.75rem', color: '#0b2545' }}>
                      {pr.bankName} ({pr.accountNumberMasked}) • Ref: {pr.bankTransferReference} • {formatDateTime(pr.disbursedAtUtc)}
                    </div>
                  </div>
                  <PortalStatusPill
                    status={pr.isReversed ? 'Rejected' : 'Paid'}
                    label={pr.isReversed ? 'REVERSED' : 'DISBURSED'}
                  />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Itemized Wallet & Commission Ledger */}
      <section className="portal-card">
        <div className="portal-card-header">
          <h2 className="portal-card-title">Wallet &amp; Commission Ledger History</h2>
        </div>

        {loading ? (
          <p style={{ color: '#0b2545', margin: 0 }}>Loading wallet ledger...</p>
        ) : transactions.length === 0 ? (
          <p style={{ color: '#0b2545', margin: 0 }}>No wallet transactions recorded yet.</p>
        ) : (
          <div className="portal-table-container">
            <table className="portal-table">
              <thead>
                <tr>
                  <th>Tx ID</th>
                  <th>Category</th>
                  <th>Job</th>
                  <th>Amount</th>
                  <th>Balance After</th>
                  <th>Debt Recovered</th>
                  <th>Description</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => (
                  <tr key={tx.transactionId}>
                    <td><strong style={{ color: '#000000' }}>#{tx.transactionId}</strong></td>
                    <td>
                      <PortalStatusPill
                        status={tx.amount >= 0 ? 'Approved' : 'Rejected'}
                        label={getLedgerCategoryLabel(tx.transactionType, tx.amount)}
                      />
                    </td>
                    <td>{tx.jobId ? `Job #${tx.jobId}` : '—'}</td>
                    <td style={{ fontWeight: 700, color: '#000000', whiteSpace: 'nowrap' }}>
                      {tx.amount >= 0
                        ? `+ ${formatSignedLkr(tx.amount)}`
                        : formatSignedLkr(tx.amount)}
                    </td>
                    <td style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                      {formatSignedLkr(tx.balanceAfter)}
                    </td>
                    <td>
                      {tx.commissionDebtRecovered > 0 ? formatSignedLkr(tx.commissionDebtRecovered) : '—'}
                    </td>
                    <td style={{ color: '#0b2545' }}>{tx.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
