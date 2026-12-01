import { useState, useEffect, useCallback } from 'react';
import adminService from '../../services/adminService';
import { formatCurrency, formatDateTime } from '../../utils/formattingHelpers';
import {
  CreditCardIcon,
  WalletIcon,
  TrendingUpIcon,
  ArrowUpRightIcon,
  ArrowDownLeftIcon,
  DollarSignIcon,
  RefreshCwIcon,
  CheckIcon,
  XIcon,
  AlertTriangleIcon,
  FilterIcon
} from '../../components/admin/AdminIcons';
import './admin.css';

const MASKED_ACCOUNT_REGEX = /^[*X]{3,}[0-9]{3,}$|^[0-9]{3,4}$|^[*]{2,}[0-9]{3,4}$/;
const MIN_PAYOUT_AMOUNT = 1000;

const EMPTY_LEDGER_FILTERS = {
  searchQuery: '',
  transactionType: '',
  electricianProfileId: '',
  startDateUtc: '',
  endDateUtc: ''
};

const AdminFinancialManagement = () => {
  // Navigation tabs: 'overview' | 'ledger' | 'technicians' | 'payouts' | 'adjustments'
  const [activeTab, setActiveTab] = useState('overview');

  // Global Financial Summary
  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState(null);

  // Approved Technicians Directory (for dropdowns)
  const [technicians, setTechnicians] = useState([]);
  const [, setTechLoading] = useState(false);

  // Transactions State
  const [ledgerItems, setLedgerItems] = useState([]);
  const [ledgerPagination, setLedgerPagination] = useState({
    page: 1,
    pageSize: 15,
    totalCount: 0,
    totalPages: 0,
    hasPreviousPage: false,
    hasNextPage: false
  });
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [ledgerFilters, setLedgerFilters] = useState(EMPTY_LEDGER_FILTERS);

  // Technician Balances State
  const [selectedTechId, setSelectedTechId] = useState('');
  const [techWallet, setTechWallet] = useState(null);
  const [techWalletLoading, setTechWalletLoading] = useState(false);
  const [techWalletError, setTechWalletError] = useState(null);

  // Record a Technician Payment Form State
  const [payoutForm, setPayoutForm] = useState({
    electricianProfileId: '',
    amount: '',
    bankName: '',
    accountNumberMasked: '',
    bankTransferReference: '',
    adminNotes: '',
    confirmBankTransferCompleted: false
  });
  const [payoutSubmitting, setPayoutSubmitting] = useState(false);
  const [payoutSuccess, setPayoutSuccess] = useState(null);
  const [payoutError, setPayoutError] = useState(null);

  // Cancel a Payout Modal State
  const [reversalModalOpen, setReversalModalOpen] = useState(false);
  const [payoutToReverse, setPayoutToReverse] = useState(null);
  const [reversalForm, setReversalForm] = useState({
    reversalReason: '',
    bankNoticeReference: ''
  });
  const [reversalSubmitting, setReversalSubmitting] = useState(false);
  const [reversalError, setReversalError] = useState(null);
  const [reversalSuccess, setReversalSuccess] = useState(null);

  // Correct Technician Balance Form State
  const [adjustmentForm, setAdjustmentForm] = useState({
    electricianProfileId: '',
    type: 'Credit',
    amount: '',
    reason: '',
    externalReferenceNumber: ''
  });
  const [adjustmentSubmitting, setAdjustmentSubmitting] = useState(false);
  const [adjustmentSuccess, setAdjustmentSuccess] = useState(null);
  const [adjustmentError, setAdjustmentError] = useState(null);
  const [adjustmentConfirmOpen, setAdjustmentConfirmOpen] = useState(false);

  // ---------------------------------------------------------------------------
  // Data Fetching
  // ---------------------------------------------------------------------------

  const fetchSummary = useCallback(async () => {
    try {
      setSummaryLoading(true);
      setSummaryError(null);
      const data = await adminService.getFinancialSummary();
      setSummary(data);
    } catch (err) {
      console.error('Failed to load financial summary:', err);
      setSummaryError(err.message || 'Failed to load financial summary.');
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  const fetchTechnicians = useCallback(async () => {
    try {
      setTechLoading(true);
      const list = await adminService.getApplications('Approved');
      setTechnicians(list || []);
    } catch (err) {
      console.error('Failed to load approved technicians:', err);
    } finally {
      setTechLoading(false);
    }
  }, []);

  const fetchLedger = useCallback(async (page = 1, overrideFilters = null) => {
    const activeFilters = overrideFilters || ledgerFilters;
    try {
      setLedgerLoading(true);
      const res = await adminService.getFinancialTransactions({
        page,
        pageSize: ledgerPagination.pageSize,
        electricianProfileId: activeFilters.electricianProfileId || null,
        transactionType: activeFilters.transactionType || '',
        startDateUtc: activeFilters.startDateUtc || '',
        endDateUtc: activeFilters.endDateUtc || '',
        searchQuery: activeFilters.searchQuery || ''
      });

      if (res) {
        setLedgerItems(res.items || []);
        setLedgerPagination({
          page: res.page || page,
          pageSize: res.pageSize || 15,
          totalCount: res.totalCount || 0,
          totalPages: res.totalPages || 0,
          hasPreviousPage: res.hasPreviousPage || false,
          hasNextPage: res.hasNextPage || false
        });
      }
    } catch (err) {
      console.error('Failed to load transactions:', err);
    } finally {
      setLedgerLoading(false);
    }
  }, [ledgerPagination.pageSize, ledgerFilters]);

  const fetchTechnicianWallet = useCallback(async (profileId) => {
    if (!profileId) {
      setTechWallet(null);
      return;
    }
    try {
      setTechWalletLoading(true);
      setTechWalletError(null);
      const data = await adminService.getTechnicianWallet(profileId);
      setTechWallet(data);
    } catch (err) {
      console.error('Failed to load technician balance:', err);
      setTechWalletError(err.message || 'Unable to load technician balance details.');
      setTechWallet(null);
    } finally {
      setTechWalletLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      fetchSummary();
      fetchTechnicians();
    });
    return () => { active = false; };
  }, [fetchSummary, fetchTechnicians]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      if (activeTab === 'ledger') {
        fetchLedger(1);
      } else if (activeTab === 'overview') {
        fetchSummary();
      }
    });
    return () => { active = false; };
  }, [activeTab, fetchLedger, fetchSummary]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active && selectedTechId) {
        fetchTechnicianWallet(selectedTechId);
      }
    });
    return () => { active = false; };
  }, [selectedTechId, fetchTechnicianWallet]);

  // ---------------------------------------------------------------------------
  // Action Handlers
  // ---------------------------------------------------------------------------

  const handleRecordPayout = async (e) => {
    e.preventDefault();
    setPayoutError(null);
    setPayoutSuccess(null);

    const profileId = parseInt(payoutForm.electricianProfileId, 10);
    const amount = parseFloat(payoutForm.amount);

    if (!profileId) {
      setPayoutError('Please select a technician.');
      return;
    }
    if (isNaN(amount) || amount <= 0) {
      setPayoutError('Payment amount must be greater than zero.');
      return;
    }
    if (amount < MIN_PAYOUT_AMOUNT) {
      setPayoutError(`Minimum payout amount is ${formatCurrency(MIN_PAYOUT_AMOUNT)}.`);
      return;
    }
    if (!payoutForm.bankName.trim()) {
      setPayoutError('Bank name is required.');
      return;
    }
    if (!MASKED_ACCOUNT_REGEX.test(payoutForm.accountNumberMasked.trim())) {
      setPayoutError('Please enter a masked account number (e.g. ****1234 or XXXX5678). Never enter a full account number.');
      return;
    }
    if (payoutForm.bankTransferReference.trim().length < 3) {
      setPayoutError('Bank transfer reference must be at least 3 characters.');
      return;
    }
    if (payoutForm.adminNotes.trim().length < 5) {
      setPayoutError('Please enter a short note (at least 5 characters).');
      return;
    }
    if (!payoutForm.confirmBankTransferCompleted) {
      setPayoutError('Please confirm that the bank transfer has already been sent.');
      return;
    }

    if (techWallet && techWallet.profileId === profileId) {
      if (techWallet.outstandingCommissionDebt > 0) {
        setPayoutError(`Cannot record payment: Technician owes ${formatCurrency(techWallet.outstandingCommissionDebt)} in commission. Commission must be cleared before payouts.`);
        return;
      }
      if (amount > techWallet.availablePayoutBalance) {
        setPayoutError(`Payment amount (${formatCurrency(amount)}) exceeds available balance (${formatCurrency(techWallet.availablePayoutBalance)}).`);
        return;
      }
    }

    try {
      setPayoutSubmitting(true);
      const res = await adminService.recordPayout({
        electricianProfileId: profileId,
        amount,
        bankName: payoutForm.bankName.trim(),
        accountNumberMasked: payoutForm.accountNumberMasked.trim(),
        bankTransferReference: payoutForm.bankTransferReference.trim(),
        adminNotes: payoutForm.adminNotes.trim(),
        confirmBankTransferCompleted: true
      });

      setPayoutSuccess(`Payment #${res.payoutId} recorded for ${formatCurrency(amount)}. Updated balance: ${formatCurrency(res.newWalletBalance)}.`);
      setPayoutForm({
        electricianProfileId: '',
        amount: '',
        bankName: '',
        accountNumberMasked: '',
        bankTransferReference: '',
        adminNotes: '',
        confirmBankTransferCompleted: false
      });

      fetchSummary();
      if (selectedTechId && parseInt(selectedTechId, 10) === profileId) {
        fetchTechnicianWallet(profileId);
      }
    } catch (err) {
      console.error('Failed to record payout:', err);
      setPayoutError(err.message || 'Failed to record payment.');
    } finally {
      setPayoutSubmitting(false);
    }
  };

  const handleOpenReversalModal = (payout) => {
    setPayoutToReverse(payout);
    setReversalForm({ reversalReason: '', bankNoticeReference: '' });
    setReversalError(null);
    setReversalSuccess(null);
    setReversalModalOpen(true);
  };

  const handleConfirmReversal = async (e) => {
    e.preventDefault();
    if (!payoutToReverse) return;

    if (reversalForm.reversalReason.trim().length < 10) {
      setReversalError('Please enter a reason of at least 10 characters.');
      return;
    }

    try {
      setReversalSubmitting(true);
      setReversalError(null);
      const res = await adminService.reversePayout(payoutToReverse.payoutId, {
        reversalReason: reversalForm.reversalReason.trim(),
        bankNoticeReference: reversalForm.bankNoticeReference.trim() || null
      });

      const reversedId = payoutToReverse.payoutId;
      const reversedAmt = payoutToReverse.amount;
      setReversalModalOpen(false);
      setPayoutToReverse(null);

      fetchSummary();
      if (selectedTechId) {
        fetchTechnicianWallet(selectedTechId);
      }
      if (activeTab === 'ledger') {
        fetchLedger(ledgerPagination.page);
      }

      setReversalSuccess(
        `Payout #${reversedId} cancelled. ${formatCurrency(reversedAmt)} has been returned to the technician's balance` +
        (res?.newWalletBalance !== undefined ? ` (New balance: ${formatCurrency(res.newWalletBalance)}).` : '.')
      );
    } catch (err) {
      console.error('Failed to cancel payout:', err);
      setReversalError(err.message || 'Failed to cancel payout.');
    } finally {
      setReversalSubmitting(false);
    }
  };

  const handleInitiateAdjustment = (e) => {
    e.preventDefault();
    setAdjustmentError(null);
    setAdjustmentSuccess(null);

    const profileId = parseInt(adjustmentForm.electricianProfileId, 10);
    const amount = parseFloat(adjustmentForm.amount);

    if (!profileId) {
      setAdjustmentError('Please select a technician.');
      return;
    }
    if (isNaN(amount) || amount <= 0) {
      setAdjustmentError('Amount must be greater than zero.');
      return;
    }
    if (adjustmentForm.reason.trim().length < 10) {
      setAdjustmentError('Please provide a reason of at least 10 characters.');
      return;
    }

    setAdjustmentConfirmOpen(true);
  };

  const handleExecuteAdjustment = async () => {
    const profileId = parseInt(adjustmentForm.electricianProfileId, 10);
    const amount = parseFloat(adjustmentForm.amount);

    try {
      setAdjustmentSubmitting(true);
      setAdjustmentError(null);
      const res = await adminService.adjustWallet(profileId, {
        type: adjustmentForm.type,
        amount,
        reason: adjustmentForm.reason.trim(),
        externalReferenceNumber: adjustmentForm.externalReferenceNumber.trim() || null
      });

      const actionWord = adjustmentForm.type === 'Credit' ? 'Added' : 'Deducted';
      setAdjustmentSuccess(
        `Balance updated (${actionWord} ${formatCurrency(amount)}). Previous balance: ${formatCurrency(res.previousBalance)}, New balance: ${formatCurrency(res.newWalletBalance)}.`
      );
      setAdjustmentConfirmOpen(false);
      setAdjustmentForm({
        electricianProfileId: '',
        type: 'Credit',
        amount: '',
        reason: '',
        externalReferenceNumber: ''
      });

      fetchSummary();
      if (selectedTechId && parseInt(selectedTechId, 10) === profileId) {
        fetchTechnicianWallet(profileId);
      }
    } catch (err) {
      console.error('Failed to update balance:', err);
      setAdjustmentError(err.message || 'Failed to update technician balance.');
      setAdjustmentConfirmOpen(false);
    } finally {
      setAdjustmentSubmitting(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Display Helpers
  // ---------------------------------------------------------------------------

  const renderTransactionBadge = (typeName) => {
    switch (typeName) {
      case 'DigitalJobEarning':
        return (
          <span className="finance-badge finance-badge-green">
            <ArrowDownLeftIcon size={12} color="#166534" />
            Online Payment
          </span>
        );
      case 'CashJobCommissionDebit':
        return (
          <span className="finance-badge finance-badge-red">
            <ArrowUpRightIcon size={12} color="#991b1b" />
            Cash Job Commission
          </span>
        );
      case 'PayoutDisbursed':
        return (
          <span className="finance-badge finance-badge-blue">
            <ArrowUpRightIcon size={12} color="#1d4ed8" />
            Technician Payout
          </span>
        );
      case 'PayoutReversal':
        return (
          <span className="finance-badge finance-badge-orange">
            <RefreshCwIcon size={12} color="#9a3412" />
            Payout Reversal
          </span>
        );
      case 'AdminAdjustmentCredit':
        return (
          <span className="finance-badge finance-badge-green">
            Balance Correction (+)
          </span>
        );
      case 'AdminAdjustmentDebit':
        return (
          <span className="finance-badge finance-badge-red">
            Balance Correction (-)
          </span>
        );
      default:
        return (
          <span className="finance-badge finance-badge-neutral">
            {typeName}
          </span>
        );
    }
  };

  const renderSignedAmount = (item) => {
    const isCredit =
      item.transactionTypeName === 'DigitalJobEarning' ||
      item.transactionTypeName === 'PayoutReversal' ||
      item.transactionTypeName === 'AdminAdjustmentCredit' ||
      (item.amount > 0 &&
        item.transactionTypeName !== 'PayoutDisbursed' &&
        item.transactionTypeName !== 'AdminAdjustmentDebit' &&
        item.transactionTypeName !== 'CashJobCommissionDebit');

    const color = isCredit ? '#16a34a' : '#dc2626';
    const sign = isCredit ? '+' : '-';

    return (
      <span style={{ fontWeight: 700, color }}>
        {sign} {formatCurrency(Math.abs(item.amount))}
      </span>
    );
  };

  const renderTransactionDetails = (item) => {
    let summaryText = item.description;

    if (item.transactionTypeName === 'CashJobCommissionDebit' && item.jobId) {
      summaryText = `15% commission recorded for Job #${item.jobId}.`;
    } else if (item.transactionTypeName === 'DigitalJobEarning' && item.jobId) {
      summaryText = `85% technician earnings credited for Job #${item.jobId}.`;
    }

    return (
      <div style={{ fontSize: '0.78rem', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
        <div style={{ color: '#0f172a', fontWeight: 500 }}>{summaryText}</div>
        {item.commissionDebtRecovered > 0 && (
          <div style={{ color: '#1d4ed8', fontSize: '0.72rem', fontWeight: 600 }}>
            Commission Recovery: {formatCurrency(item.commissionDebtRecovered)}
          </div>
        )}
        {item.externalReferenceNumber && (
          <div style={{ color: '#64748b', fontSize: '0.72rem' }}>
            Ref:{' '}
            <code style={{ backgroundColor: '#f1f5f9', padding: '0.1rem 0.3rem', borderRadius: '3px' }}>
              {item.externalReferenceNumber}
            </code>
          </div>
        )}
        {item.initiatedByAdminName && (
          <div style={{ color: '#64748b', fontSize: '0.72rem' }}>
            By: {item.initiatedByAdminName}
          </div>
        )}
      </div>
    );
  };

  const getTechnicianName = (profileId) => {
    const match = technicians.find((t) => String(t.profileId ?? t.id) === String(profileId));
    return match?.name || `Technician #${profileId}`;
  };

  const isTechPayoutLocked =
    techWallet &&
    (techWallet.outstandingCommissionDebt > 0 || (techWallet.availablePayoutBalance || 0) < MIN_PAYOUT_AMOUNT);

  const tabs = [
    { id: 'overview', label: 'Overview', icon: <TrendingUpIcon size={15} /> },
    { id: 'ledger', label: 'Transactions', icon: <DollarSignIcon size={15} /> },
    { id: 'technicians', label: 'Technician Balances', icon: <WalletIcon size={15} /> },
    { id: 'payouts', label: 'Payouts', icon: <ArrowUpRightIcon size={15} /> },
    { id: 'adjustments', label: 'Adjustments', icon: <CreditCardIcon size={15} /> }
  ];

  return (
    <div className="finance-page">
      {/* Page Header */}
      <div className="admin-page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="admin-page-title">Finance Management</h1>
          <p className="admin-page-subtitle">
            Manage payments, technician balances, commissions and payouts.
          </p>
        </div>

        <button
          type="button"
          className="admin-btn admin-btn-secondary"
          onClick={() => {
            fetchSummary();
            if (activeTab === 'ledger') fetchLedger(ledgerPagination.page);
            if (selectedTechId) fetchTechnicianWallet(selectedTechId);
          }}
          disabled={summaryLoading || ledgerLoading || techWalletLoading}
        >
          <RefreshCwIcon size={14} />
          Refresh
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="finance-tabs" role="tablist" aria-label="Finance Management sections">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`finance-tab-btn${isActive ? ' active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.icon}
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ========================================================================
          TAB 1: OVERVIEW
          ======================================================================== */}
      {activeTab === 'overview' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {summaryError && (
            <div className="finance-alert finance-alert-error">
              <AlertTriangleIcon size={16} color="#dc2626" />
              <span>{summaryError}</span>
            </div>
          )}

          {/* 4 Main Summary Cards */}
          <div className="finance-summary-grid">
            <div className="finance-stat-card">
              <div className="finance-stat-label">
                <span>Total Job Value</span>
                <TrendingUpIcon size={16} color="#2563eb" />
              </div>
              <div className="finance-stat-value primary">
                {formatCurrency(summary?.totalGrossJobValue || 0)}
              </div>
              <div className="finance-stat-hint">All completed jobs</div>
            </div>

            <div className="finance-stat-card">
              <div className="finance-stat-label">
                <span>ElectroSL Earnings (15%)</span>
                <DollarSignIcon size={16} color="#16a34a" />
              </div>
              <div className="finance-stat-value positive">
                {formatCurrency(summary?.totalPlatformCommission || 0)}
              </div>
              <div className="finance-stat-hint">Platform commission earned</div>
            </div>

            <div className="finance-stat-card">
              <div className="finance-stat-label">
                <span>Commission Owed</span>
                <AlertTriangleIcon size={16} color={summary?.totalOutstandingCommissionDebt > 0 ? '#dc2626' : '#64748b'} />
              </div>
              <div className={`finance-stat-value ${summary?.totalOutstandingCommissionDebt > 0 ? 'negative' : ''}`}>
                {formatCurrency(summary?.totalOutstandingCommissionDebt || 0)}
              </div>
              <div className="finance-stat-hint">Unpaid cash job commission</div>
            </div>

            <div className="finance-stat-card">
              <div className="finance-stat-label">
                <span>Available for Payout</span>
                <WalletIcon size={16} color="#2563eb" />
              </div>
              <div className="finance-stat-value positive">
                {formatCurrency(summary?.totalWithdrawableLiability || 0)}
              </div>
              <div className="finance-stat-hint">Ready to pay to technicians</div>
            </div>
          </div>

          {/* Payment Breakdown + Important Information */}
          <div className="finance-two-col">
            {/* Simple Payment Breakdown */}
            <div className="admin-card">
              <div className="admin-card-header">
                <h2 className="admin-card-title">Payment Breakdown</h2>
              </div>
              <div className="finance-breakdown-list">
                <div className="finance-breakdown-row">
                  <span style={{ color: '#334155' }}>Online Payments</span>
                  <strong style={{ color: '#0f172a' }}>
                    {formatCurrency(summary?.totalCollectedOnline || 0)}
                  </strong>
                </div>
                <div className="finance-breakdown-row">
                  <span style={{ color: '#334155' }}>Cash Payments</span>
                  <strong style={{ color: '#0f172a' }}>
                    {formatCurrency(summary?.totalDirectCashToElectricians || 0)}
                  </strong>
                </div>
                <div className="finance-breakdown-row">
                  <span style={{ color: '#334155' }}>Technician Earnings</span>
                  <strong style={{ color: '#16a34a' }}>
                    {formatCurrency(summary?.totalElectricianEarnings || 0)}
                  </strong>
                </div>
                <div className="finance-breakdown-row">
                  <span style={{ color: '#334155' }}>Total Payouts Sent</span>
                  <strong style={{ color: '#2563eb' }}>
                    {formatCurrency(summary?.netDisbursedPayouts || 0)}
                  </strong>
                </div>
              </div>
            </div>

            {/* Important Information & Quick Actions */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div className="admin-card">
                <div className="admin-card-header">
                  <h2 className="admin-card-title">Important Information</h2>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {summary?.totalOutstandingCommissionDebt > 0 ? (
                    <div className="finance-alert finance-alert-warning">
                      <AlertTriangleIcon size={16} color="#d97706" style={{ flexShrink: 0, marginTop: '0.1rem' }} />
                      <div>
                        <strong>
                          {formatCurrency(summary.totalOutstandingCommissionDebt)} in commission is currently owed by technicians.
                        </strong>
                        <div style={{ marginTop: '0.25rem' }}>
                          Payouts are locked for technicians with unpaid commission until it is recovered from future online jobs.
                        </div>
                        <button
                          type="button"
                          className="admin-btn admin-btn-secondary admin-btn-sm"
                          style={{ marginTop: '0.5rem' }}
                          onClick={() => {
                            const updated = { ...EMPTY_LEDGER_FILTERS, transactionType: 'CashJobCommissionDebit' };
                            setLedgerFilters(updated);
                            setActiveTab('ledger');
                            fetchLedger(1, updated);
                          }}
                        >
                          View Commission Charges
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="finance-alert finance-alert-success">
                      <CheckIcon size={16} color="#16a34a" style={{ flexShrink: 0, marginTop: '0.1rem' }} />
                      <span>All technician commissions are up to date. No commission is currently owed.</span>
                    </div>
                  )}

                  {summary?.totalNegativeWalletBalances > 0 && (
                    <div className="finance-alert finance-alert-error">
                      <AlertTriangleIcon size={16} color="#dc2626" style={{ flexShrink: 0, marginTop: '0.1rem' }} />
                      <span>
                        Total negative technician balances: <strong>{formatCurrency(summary.totalNegativeWalletBalances)}</strong>.
                      </span>
                    </div>
                  )}

                  <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                    {summary?.techniciansWithPositiveBalanceCount || 0} of {summary?.totalTechnicianCount || 0} technicians currently have a positive balance.
                  </div>
                </div>
              </div>

              {/* Quick Actions */}
              <div className="admin-card">
                <div className="admin-card-header" style={{ marginBottom: '0.75rem', paddingBottom: '0.6rem' }}>
                  <h2 className="admin-card-title">Quick Actions</h2>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem' }}>
                  <button
                    type="button"
                    className="admin-btn admin-btn-primary"
                    onClick={() => setActiveTab('technicians')}
                  >
                    <WalletIcon size={14} color="#ffffff" />
                    View Technician Balances
                  </button>
                  <button
                    type="button"
                    className="admin-btn admin-btn-secondary"
                    onClick={() => setActiveTab('payouts')}
                  >
                    <ArrowUpRightIcon size={14} />
                    Manage Payouts
                  </button>
                  <button
                    type="button"
                    className="admin-btn admin-btn-secondary"
                    onClick={() => setActiveTab('ledger')}
                  >
                    <DollarSignIcon size={14} />
                    View Transactions
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================
          TAB 2: TRANSACTIONS
          ======================================================================== */}
      {activeTab === 'ledger' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {/* Filters Toolbar */}
          <div className="admin-card" style={{ padding: '1rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem', alignItems: 'end' }}>
              <div className="admin-form-group">
                <label className="admin-label">Search</label>
                <input
                  type="text"
                  className="admin-input"
                  placeholder="Search technician, details, ref..."
                  value={ledgerFilters.searchQuery}
                  onChange={(e) => setLedgerFilters({ ...ledgerFilters, searchQuery: e.target.value })}
                />
              </div>

              <div className="admin-form-group">
                <label className="admin-label">Transaction</label>
                <select
                  className="admin-select"
                  value={ledgerFilters.transactionType}
                  onChange={(e) => setLedgerFilters({ ...ledgerFilters, transactionType: e.target.value })}
                >
                  <option value="">All Transactions</option>
                  <option value="DigitalJobEarning">Online Payment (+)</option>
                  <option value="CashJobCommissionDebit">Cash Job Commission (-)</option>
                  <option value="PayoutDisbursed">Technician Payout (-)</option>
                  <option value="PayoutReversal">Payout Reversal (+)</option>
                  <option value="AdminAdjustmentCredit">Balance Correction (+)</option>
                  <option value="AdminAdjustmentDebit">Balance Correction (-)</option>
                </select>
              </div>

              <div className="admin-form-group">
                <label className="admin-label">Technician</label>
                <select
                  className="admin-select"
                  value={ledgerFilters.electricianProfileId}
                  onChange={(e) => setLedgerFilters({ ...ledgerFilters, electricianProfileId: e.target.value })}
                >
                  <option value="">All Technicians</option>
                  {technicians.map((t) => {
                    const pid = t.profileId ?? t.id;
                    return (
                      <option key={pid} value={pid}>
                        {t.name || `Technician #${pid}`}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  className="admin-btn admin-btn-primary"
                  style={{ flex: 1 }}
                  onClick={() => fetchLedger(1)}
                  disabled={ledgerLoading}
                >
                  <FilterIcon size={14} color="#ffffff" />
                  Apply
                </button>
                <button
                  type="button"
                  className="admin-btn admin-btn-secondary"
                  onClick={() => {
                    setLedgerFilters(EMPTY_LEDGER_FILTERS);
                    fetchLedger(1, EMPTY_LEDGER_FILTERS);
                  }}
                >
                  Reset
                </button>
              </div>
            </div>
          </div>

          {/* Transactions Table */}
          <div className="admin-table-wrapper">
            <div className="finance-table-scroll">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th style={{ width: '110px' }}>Transaction ID</th>
                    <th style={{ width: '150px' }}>Date</th>
                    <th>Technician</th>
                    <th style={{ width: '95px' }}>Job</th>
                    <th style={{ width: '175px' }}>Transaction</th>
                    <th style={{ textAlign: 'right', width: '130px' }}>Amount</th>
                    <th style={{ textAlign: 'right', width: '155px' }}>Balance After</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {ledgerLoading ? (
                    <tr>
                      <td colSpan="8" style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                        Loading transactions...
                      </td>
                    </tr>
                  ) : ledgerItems.length === 0 ? (
                    <tr>
                      <td colSpan="8" style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>
                        No transactions found matching your filters.
                      </td>
                    </tr>
                  ) : (
                    ledgerItems.map((item) => (
                      <tr key={item.transactionId}>
                        <td style={{ fontWeight: 600, color: '#0f172a' }}>
                          #{item.transactionId}
                        </td>
                        <td style={{ fontSize: '0.78rem', color: '#64748b', whiteSpace: 'nowrap' }}>
                          {formatDateTime(item.createdAtUtc)}
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, color: '#0f172a' }}>
                            {item.electricianName || `Technician #${item.electricianProfileId}`}
                          </div>
                        </td>
                        <td>
                          {item.jobId ? (
                            <span className="finance-badge finance-badge-neutral">
                              Job #{item.jobId}
                            </span>
                          ) : (
                            <span style={{ color: '#cbd5e1' }}>—</span>
                          )}
                        </td>
                        <td>{renderTransactionBadge(item.transactionTypeName)}</td>
                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                          {renderSignedAmount(item)}
                        </td>
                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                          <div style={{ fontWeight: 700, color: item.balanceAfter < 0 ? '#dc2626' : '#0f172a' }}>
                            {formatCurrency(item.balanceAfter)}
                          </div>
                          <div style={{ fontSize: '0.7rem', color: '#64748b' }}>
                            Before: {formatCurrency(item.balanceBefore)}
                          </div>
                        </td>
                        <td>{renderTransactionDetails(item)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem 1rem', borderTop: '1px solid #e2e8f0', backgroundColor: '#f8fafc', flexWrap: 'wrap', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
                Page {ledgerPagination.page} of {Math.max(1, ledgerPagination.totalPages)} ({ledgerPagination.totalCount} transactions)
              </span>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  className="admin-btn admin-btn-secondary admin-btn-sm"
                  disabled={!ledgerPagination.hasPreviousPage || ledgerLoading}
                  onClick={() => fetchLedger(ledgerPagination.page - 1)}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="admin-btn admin-btn-secondary admin-btn-sm"
                  disabled={!ledgerPagination.hasNextPage || ledgerLoading}
                  onClick={() => fetchLedger(ledgerPagination.page + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================
          TAB 3: TECHNICIAN BALANCES
          ======================================================================== */}
      {activeTab === 'technicians' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Technician Selector */}
          <div className="admin-card">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'flex-end', justifyContent: 'space-between' }}>
              <div className="admin-form-group" style={{ minWidth: '280px', flex: 1 }}>
                <label className="admin-label">Select Technician</label>
                <select
                  className="admin-select"
                  value={selectedTechId}
                  onChange={(e) => {
                    setSelectedTechId(e.target.value);
                    setReversalSuccess(null);
                  }}
                >
                  <option value="">-- Choose a Technician --</option>
                  {technicians.map((t) => {
                    const pid = t.profileId ?? t.id;
                    return (
                      <option key={pid} value={pid}>
                        {t.name} ({t.specialization || 'General'})
                      </option>
                    );
                  })}
                </select>
              </div>

              {selectedTechId && techWallet && (
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="admin-btn admin-btn-primary"
                    onClick={() => {
                      setPayoutForm((prev) => ({ ...prev, electricianProfileId: selectedTechId }));
                      setActiveTab('payouts');
                    }}
                  >
                    <ArrowUpRightIcon size={14} color="#ffffff" />
                    Record Payment
                  </button>
                  <button
                    type="button"
                    className="admin-btn admin-btn-secondary"
                    onClick={() => {
                      setAdjustmentForm((prev) => ({ ...prev, electricianProfileId: selectedTechId }));
                      setActiveTab('adjustments');
                    }}
                  >
                    <CreditCardIcon size={14} />
                    Correct Balance
                  </button>
                </div>
              )}
            </div>
          </div>

          {reversalSuccess && (
            <div className="finance-alert finance-alert-success">
              <CheckIcon size={16} color="#16a34a" style={{ flexShrink: 0, marginTop: '0.1rem' }} />
              <span>{reversalSuccess}</span>
            </div>
          )}

          {techWalletLoading && (
            <div className="admin-card" style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>
              Loading technician balance details...
            </div>
          )}

          {techWalletError && (
            <div className="finance-alert finance-alert-error">
              <AlertTriangleIcon size={16} color="#dc2626" />
              <span>{techWalletError}</span>
            </div>
          )}

          {techWallet && !techWalletLoading && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {/* Technician Summary & Balance */}
              <div className="finance-three-col">
                {/* Technician Info */}
                <div className="admin-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.75rem' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.5rem' }}>
                      <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>
                        Technician
                      </span>
                      {isTechPayoutLocked ? (
                        <span className="finance-badge finance-badge-orange">Payout Locked</span>
                      ) : (
                        <span className="finance-badge finance-badge-green">Eligible for Payout</span>
                      )}
                    </div>
                    <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a', margin: '0 0 0.25rem 0' }}>
                      {techWallet.name}
                    </h2>
                    <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                      {techWallet.email} • {techWallet.phone}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: '#334155', marginTop: '0.5rem' }}>
                      {techWallet.specialization || 'General Electrician'}
                    </div>
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b', borderTop: '1px solid #f1f5f9', paddingTop: '0.5rem' }}>
                    {techWallet.outstandingCommissionDebt > 0
                      ? 'Payouts locked until commission owed is cleared.'
                      : (techWallet.availablePayoutBalance || 0) < MIN_PAYOUT_AMOUNT
                        ? `Minimum payout is ${formatCurrency(MIN_PAYOUT_AMOUNT)}.`
                        : 'Ready for bank payout.'}
                  </div>
                </div>

                {/* Navy Balance Card */}
                <div className="finance-balance-hero">
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase' }}>
                        Current Balance
                      </span>
                      <WalletIcon size={18} color="#38bdf8" />
                    </div>
                    <div
                      style={{
                        fontSize: '2rem',
                        fontWeight: 700,
                        color: techWallet.currentWalletBalance < 0 ? '#f87171' : '#ffffff',
                        margin: '0.4rem 0'
                      }}
                    >
                      {formatCurrency(techWallet.currentWalletBalance)}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', borderTop: '1px solid rgba(255,255,255,0.14)', paddingTop: '0.65rem', fontSize: '0.8rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: '#cbd5e1' }}>Commission Owed</span>
                      <strong style={{ color: techWallet.outstandingCommissionDebt > 0 ? '#f87171' : '#cbd5e1' }}>
                        {formatCurrency(techWallet.outstandingCommissionDebt || 0)}
                      </strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: '#cbd5e1' }}>Available to Withdraw</span>
                      <strong style={{ color: techWallet.outstandingCommissionDebt > 0 ? '#fbbf24' : '#4ade80' }}>
                        {techWallet.outstandingCommissionDebt > 0
                          ? formatCurrency(0)
                          : formatCurrency(techWallet.availablePayoutBalance || 0)}
                      </strong>
                    </div>
                  </div>
                </div>

                {/* Earnings & Payouts Breakdown */}
                <div className="admin-card">
                  <div className="finance-breakdown-list">
                    <div className="finance-breakdown-row">
                      <span style={{ color: '#64748b' }}>Total Job Earnings</span>
                      <strong style={{ color: '#16a34a' }}>
                        {formatCurrency(techWallet.lifetimeDigitalEarnings || 0)}
                      </strong>
                    </div>
                    <div className="finance-breakdown-row">
                      <span style={{ color: '#64748b' }}>Total Payouts</span>
                      <strong style={{ color: '#0f172a' }}>
                        {formatCurrency(techWallet.lifetimeGrossPayouts || 0)}
                      </strong>
                    </div>
                    <div className="finance-breakdown-row">
                      <span style={{ color: '#64748b' }}>Cancelled Payouts</span>
                      <strong style={{ color: '#d97706' }}>
                        {formatCurrency(techWallet.lifetimeReversedPayouts || 0)}
                      </strong>
                    </div>
                    <div className="finance-breakdown-row">
                      <span style={{ color: '#64748b' }}>Completed Payouts</span>
                      <strong style={{ color: '#2563eb' }}>
                        {formatCurrency(techWallet.lifetimeNetPayouts || 0)}
                      </strong>
                    </div>
                    <div className="finance-breakdown-row">
                      <span style={{ color: '#64748b' }}>Balance Corrections</span>
                      <strong
                        style={{
                          color:
                            (techWallet.lifetimeAdjustmentsCredit || 0) >= (techWallet.lifetimeAdjustmentsDebit || 0)
                              ? '#16a34a'
                              : '#dc2626'
                        }}
                      >
                        {formatCurrency((techWallet.lifetimeAdjustmentsCredit || 0) - (techWallet.lifetimeAdjustmentsDebit || 0))}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>

              {/* Recent Transactions */}
              <div className="admin-table-wrapper">
                <div style={{ padding: '0.85rem 1.25rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 className="admin-card-title">
                    Recent Transactions ({techWallet.recentTransactions?.length || 0})
                  </h3>
                </div>
                <div className="finance-table-scroll">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th style={{ width: '110px' }}>Transaction ID</th>
                        <th style={{ width: '145px' }}>Date</th>
                        <th style={{ width: '90px' }}>Job</th>
                        <th style={{ width: '175px' }}>Transaction</th>
                        <th style={{ textAlign: 'right', width: '125px' }}>Amount</th>
                        <th style={{ textAlign: 'right', width: '150px' }}>Balance After</th>
                        <th>Details</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(!techWallet.recentTransactions || techWallet.recentTransactions.length === 0) ? (
                        <tr>
                          <td colSpan="7" style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                            No transactions recorded for this technician yet.
                          </td>
                        </tr>
                      ) : (
                        techWallet.recentTransactions.map((tx) => (
                          <tr key={tx.transactionId}>
                            <td style={{ fontWeight: 600, color: '#0f172a' }}>#{tx.transactionId}</td>
                            <td style={{ fontSize: '0.78rem', color: '#64748b', whiteSpace: 'nowrap' }}>
                              {formatDateTime(tx.createdAtUtc)}
                            </td>
                            <td>
                              {tx.jobId ? (
                                <span className="finance-badge finance-badge-neutral">Job #{tx.jobId}</span>
                              ) : (
                                <span style={{ color: '#cbd5e1' }}>—</span>
                              )}
                            </td>
                            <td>{renderTransactionBadge(tx.transactionTypeName)}</td>
                            <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{renderSignedAmount(tx)}</td>
                            <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                              <div style={{ fontWeight: 700, color: tx.balanceAfter < 0 ? '#dc2626' : '#0f172a' }}>
                                {formatCurrency(tx.balanceAfter)}
                              </div>
                              <div style={{ fontSize: '0.7rem', color: '#64748b' }}>
                                Before: {formatCurrency(tx.balanceBefore)}
                              </div>
                            </td>
                            <td>{renderTransactionDetails(tx)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Previous Payouts */}
              {techWallet.recentPayouts && techWallet.recentPayouts.length > 0 && (
                <div className="admin-table-wrapper">
                  <div style={{ padding: '0.85rem 1.25rem', borderBottom: '1px solid #e2e8f0' }}>
                    <h3 className="admin-card-title">
                      Previous Payouts ({techWallet.recentPayouts.length})
                    </h3>
                  </div>
                  <div className="finance-table-scroll">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th style={{ width: '90px' }}>Payout ID</th>
                          <th style={{ width: '145px' }}>Date</th>
                          <th style={{ textAlign: 'right', width: '125px' }}>Amount</th>
                          <th>Bank Account</th>
                          <th>Reference</th>
                          <th>Notes</th>
                          <th style={{ width: '110px' }}>Status</th>
                          <th style={{ width: '130px', textAlign: 'center' }}>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {techWallet.recentPayouts.map((po) => (
                          <tr key={po.payoutId}>
                            <td style={{ fontWeight: 600 }}>#{po.payoutId}</td>
                            <td style={{ fontSize: '0.78rem', color: '#64748b', whiteSpace: 'nowrap' }}>
                              {formatDateTime(po.disbursedAtUtc)}
                            </td>
                            <td style={{ textAlign: 'right', fontWeight: 700, color: po.isReversed ? '#64748b' : '#0f172a' }}>
                              {formatCurrency(po.amount)}
                            </td>
                            <td style={{ fontSize: '0.78rem' }}>
                              <strong>{po.bankName}</strong>
                              <div style={{ color: '#64748b' }}>{po.accountNumberMasked}</div>
                            </td>
                            <td style={{ fontSize: '0.78rem' }}>
                              <code style={{ backgroundColor: '#f1f5f9', padding: '0.15rem 0.35rem', borderRadius: '3px' }}>
                                {po.bankTransferReference}
                              </code>
                            </td>
                            <td style={{ fontSize: '0.78rem', color: '#334155' }}>
                              {po.adminNotes}
                              {po.isReversed && (
                                <div style={{ color: '#991b1b', marginTop: '0.2rem' }}>
                                  <strong>Cancelled:</strong> {po.reversalReason}
                                </div>
                              )}
                            </td>
                            <td>
                              {po.isReversed ? (
                                <span className="finance-badge finance-badge-red">Cancelled</span>
                              ) : (
                                <span className="finance-badge finance-badge-green">Completed</span>
                              )}
                            </td>
                            <td style={{ textAlign: 'center' }}>
                              {!po.isReversed ? (
                                <button
                                  type="button"
                                  className="admin-btn admin-btn-danger admin-btn-sm"
                                  onClick={() => handleOpenReversalModal(po)}
                                >
                                  Cancel Payout
                                </button>
                              ) : (
                                <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Cancelled</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {!selectedTechId && !techWalletLoading && (
            <div className="admin-card" style={{ textAlign: 'center', padding: '3rem 1rem', color: '#64748b' }}>
              <WalletIcon size={32} color="#94a3b8" style={{ marginBottom: '0.6rem' }} />
              <div style={{ fontSize: '0.95rem', fontWeight: 600, color: '#0f172a' }}>
                Select a Technician
              </div>
              <div style={{ fontSize: '0.8125rem', marginTop: '0.25rem' }}>
                Choose a technician above to view their current balance, commission owed, payouts, and transactions.
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================
          TAB 4: PAYOUTS
          ======================================================================== */}
      {activeTab === 'payouts' && (
        <div className="finance-two-col">
          {/* Record a Technician Payment Form */}
          <div className="admin-card">
            <div className="admin-card-header">
              <h2 className="admin-card-title">Record a Technician Payment</h2>
            </div>

            <p style={{ fontSize: '0.8125rem', color: '#64748b', marginTop: 0, marginBottom: '1rem' }}>
              Enter the details of a bank payment that you have already sent to the technician.
            </p>

            {payoutSuccess && (
              <div className="finance-alert finance-alert-success" style={{ marginBottom: '1rem' }}>
                <CheckIcon size={16} color="#16a34a" style={{ flexShrink: 0, marginTop: '0.1rem' }} />
                <span>{payoutSuccess}</span>
              </div>
            )}

            {payoutError && (
              <div className="finance-alert finance-alert-error" style={{ marginBottom: '1rem' }}>
                <AlertTriangleIcon size={16} color="#dc2626" style={{ flexShrink: 0, marginTop: '0.1rem' }} />
                <span>{payoutError}</span>
              </div>
            )}

            <form onSubmit={handleRecordPayout} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="admin-form-group">
                <label className="admin-label">Technician *</label>
                <select
                  className="admin-select"
                  value={payoutForm.electricianProfileId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    setPayoutForm({ ...payoutForm, electricianProfileId: pid });
                    if (pid) fetchTechnicianWallet(pid);
                  }}
                  required
                >
                  <option value="">-- Select Technician --</option>
                  {technicians.map((t) => {
                    const pid = t.profileId ?? t.id;
                    return (
                      <option key={pid} value={pid}>
                        {t.name}
                      </option>
                    );
                  })}
                </select>
                {techWallet && String(techWallet.profileId) === String(payoutForm.electricianProfileId) && (
                  <div style={{ marginTop: '0.35rem', padding: '0.6rem 0.75rem', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '4px', fontSize: '0.78rem', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                    <div>
                      Current Balance: <strong>{formatCurrency(techWallet.currentWalletBalance)}</strong>
                    </div>
                    {techWallet.outstandingCommissionDebt > 0 && (
                      <div style={{ color: '#dc2626', fontWeight: 600 }}>
                        Commission Owed: {formatCurrency(techWallet.outstandingCommissionDebt)} (Payout Locked)
                      </div>
                    )}
                    <div style={{ color: techWallet.outstandingCommissionDebt > 0 ? '#d97706' : '#16a34a', fontWeight: 600 }}>
                      Available to Withdraw:{' '}
                      {techWallet.outstandingCommissionDebt > 0
                        ? formatCurrency(0)
                        : formatCurrency(techWallet.availablePayoutBalance)}
                    </div>
                  </div>
                )}
              </div>

              <div className="admin-form-group">
                <label className="admin-label">Payment Amount (LKR) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="1000"
                  className="admin-input"
                  placeholder="Minimum LKR 1,000.00"
                  value={payoutForm.amount}
                  onChange={(e) => setPayoutForm({ ...payoutForm, amount: e.target.value })}
                  required
                />
              </div>

              <div className="admin-form-group">
                <label className="admin-label">Bank Name *</label>
                <input
                  type="text"
                  className="admin-input"
                  placeholder="e.g. Commercial Bank / Bank of Ceylon"
                  value={payoutForm.bankName}
                  onChange={(e) => setPayoutForm({ ...payoutForm, bankName: e.target.value })}
                  required
                />
              </div>

              <div className="admin-form-group">
                <label className="admin-label">Masked Account Number *</label>
                <input
                  type="text"
                  className="admin-input"
                  placeholder="e.g. ****1234"
                  value={payoutForm.accountNumberMasked}
                  onChange={(e) => setPayoutForm({ ...payoutForm, accountNumberMasked: e.target.value })}
                  required
                />
              </div>

              <div className="admin-form-group">
                <label className="admin-label">Bank Transfer Reference *</label>
                <input
                  type="text"
                  className="admin-input"
                  placeholder="e.g. CEFT-20261121-889102"
                  value={payoutForm.bankTransferReference}
                  onChange={(e) => setPayoutForm({ ...payoutForm, bankTransferReference: e.target.value })}
                  required
                />
              </div>

              <div className="admin-form-group">
                <label className="admin-label">Notes *</label>
                <textarea
                  className="admin-textarea"
                  rows="2"
                  placeholder="Short note about this bank transfer..."
                  value={payoutForm.adminNotes}
                  onChange={(e) => setPayoutForm({ ...payoutForm, adminNotes: e.target.value })}
                  required
                />
              </div>

              <div style={{ padding: '0.75rem', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '4px' }}>
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', cursor: 'pointer', fontSize: '0.8125rem', color: '#0f172a' }}>
                  <input
                    type="checkbox"
                    checked={payoutForm.confirmBankTransferCompleted}
                    onChange={(e) => setPayoutForm({ ...payoutForm, confirmBankTransferCompleted: e.target.checked })}
                    style={{ marginTop: '0.2rem' }}
                    required
                  />
                  <span>
                    <strong>Confirm Bank Transfer:</strong> I confirm that this bank payment has already been sent.
                  </span>
                </label>
              </div>

              <button
                type="submit"
                className="admin-btn admin-btn-primary"
                style={{ padding: '0.65rem 1rem' }}
                disabled={payoutSubmitting || !payoutForm.confirmBankTransferCompleted}
              >
                {payoutSubmitting ? 'Recording Payment...' : 'Record Payment'}
              </button>
            </form>
          </div>

          {/* Payout Guidelines & Cancel a Payout Info */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="finance-alert finance-alert-warning">
              <AlertTriangleIcon size={16} color="#d97706" style={{ flexShrink: 0, marginTop: '0.1rem' }} />
              <div>
                <strong>Important</strong>
                <div style={{ marginTop: '0.25rem' }}>
                  Only record payments that have already been transferred. Never enter a full bank account number.
                </div>
              </div>
            </div>

            <div className="admin-card">
              <div className="admin-card-header">
                <h3 className="admin-card-title">Payout Rules</h3>
              </div>
              <ul style={{ fontSize: '0.8125rem', color: '#475569', paddingLeft: '1.2rem', lineHeight: 1.7, margin: 0 }}>
                <li>Minimum payout amount is <strong>{formatCurrency(MIN_PAYOUT_AMOUNT)}</strong>.</li>
                <li>Payment cannot exceed the technician&apos;s available balance.</li>
                <li>Technicians who owe commission cannot receive payouts until the commission is cleared.</li>
              </ul>
            </div>

            <div className="admin-card">
              <div className="admin-card-header">
                <h3 className="admin-card-title">Cancel a Payout</h3>
              </div>
              <p style={{ fontSize: '0.8125rem', color: '#475569', lineHeight: 1.6, margin: '0 0 0.75rem 0' }}>
                If a bank transfer failed or bounced, go to <strong>Technician Balances</strong>, select the technician, and click <strong>Cancel Payout</strong> next to the payment.
              </p>
              <button
                type="button"
                className="admin-btn admin-btn-secondary admin-btn-sm"
                onClick={() => setActiveTab('technicians')}
              >
                Go to Technician Balances
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================
          TAB 5: ADJUSTMENTS
          ======================================================================== */}
      {activeTab === 'adjustments' && (
        <div className="finance-two-col">
          {/* Correct Technician Balance Form */}
          <div className="admin-card">
            <div className="admin-card-header">
              <h2 className="admin-card-title">Correct Technician Balance</h2>
            </div>

            <p style={{ fontSize: '0.8125rem', color: '#64748b', marginTop: 0, marginBottom: '1rem' }}>
              Use this option to correct a technician&apos;s balance when there is a verified mistake or an approved reimbursement.
            </p>

            {adjustmentSuccess && (
              <div className="finance-alert finance-alert-success" style={{ marginBottom: '1rem' }}>
                <CheckIcon size={16} color="#16a34a" style={{ flexShrink: 0, marginTop: '0.1rem' }} />
                <span>{adjustmentSuccess}</span>
              </div>
            )}

            {adjustmentError && (
              <div className="finance-alert finance-alert-error" style={{ marginBottom: '1rem' }}>
                <AlertTriangleIcon size={16} color="#dc2626" style={{ flexShrink: 0, marginTop: '0.1rem' }} />
                <span>{adjustmentError}</span>
              </div>
            )}

            <form onSubmit={handleInitiateAdjustment} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="admin-form-group">
                <label className="admin-label">Technician *</label>
                <select
                  className="admin-select"
                  value={adjustmentForm.electricianProfileId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    setAdjustmentForm({ ...adjustmentForm, electricianProfileId: pid });
                    if (pid) fetchTechnicianWallet(pid);
                  }}
                  required
                >
                  <option value="">-- Select Technician --</option>
                  {technicians.map((t) => {
                    const pid = t.profileId ?? t.id;
                    return (
                      <option key={pid} value={pid}>
                        {t.name}
                      </option>
                    );
                  })}
                </select>
                {techWallet && String(techWallet.profileId) === String(adjustmentForm.electricianProfileId) && (
                  <div style={{ fontSize: '0.78rem', color: '#2563eb', fontWeight: 600, marginTop: '0.2rem' }}>
                    Current Balance: {formatCurrency(techWallet.currentWalletBalance)}
                  </div>
                )}
              </div>

              <div className="admin-form-group">
                <label className="admin-label">Adjustment Type *</label>
                <div style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer', fontSize: '0.85rem' }}>
                    <input
                      type="radio"
                      name="adjustmentType"
                      value="Credit"
                      checked={adjustmentForm.type === 'Credit'}
                      onChange={() => setAdjustmentForm({ ...adjustmentForm, type: 'Credit' })}
                    />
                    <strong style={{ color: '#16a34a' }}>Add Money (+)</strong>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer', fontSize: '0.85rem' }}>
                    <input
                      type="radio"
                      name="adjustmentType"
                      value="Debit"
                      checked={adjustmentForm.type === 'Debit'}
                      onChange={() => setAdjustmentForm({ ...adjustmentForm, type: 'Debit' })}
                    />
                    <strong style={{ color: '#dc2626' }}>Deduct Money (-)</strong>
                  </label>
                </div>
              </div>

              <div className="admin-form-group">
                <label className="admin-label">Amount (LKR) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  className="admin-input"
                  placeholder="e.g. 2500.00"
                  value={adjustmentForm.amount}
                  onChange={(e) => setAdjustmentForm({ ...adjustmentForm, amount: e.target.value })}
                  required
                />
              </div>

              <div className="admin-form-group">
                <label className="admin-label">Reason for Adjustment *</label>
                <textarea
                  className="admin-textarea"
                  rows="3"
                  placeholder="Explain why this balance correction is needed (at least 10 characters)..."
                  value={adjustmentForm.reason}
                  onChange={(e) => setAdjustmentForm({ ...adjustmentForm, reason: e.target.value })}
                  required
                />
                <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                  {adjustmentForm.reason.trim().length}/10 characters minimum
                </span>
              </div>

              <div className="admin-form-group">
                <label className="admin-label">Reference Number (Optional)</label>
                <input
                  type="text"
                  className="admin-input"
                  placeholder="e.g. TICKET-44829"
                  value={adjustmentForm.externalReferenceNumber}
                  onChange={(e) => setAdjustmentForm({ ...adjustmentForm, externalReferenceNumber: e.target.value })}
                />
              </div>

              {techWallet &&
                String(techWallet.profileId) === String(adjustmentForm.electricianProfileId) &&
                adjustmentForm.amount &&
                !isNaN(parseFloat(adjustmentForm.amount)) && (
                  <div style={{ padding: '0.75rem', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '4px', fontSize: '0.8rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                      <span style={{ color: '#64748b' }}>Current Balance</span>
                      <strong>{formatCurrency(techWallet.currentWalletBalance)}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                      <span style={{ color: '#64748b' }}>Adjustment</span>
                      <strong style={{ color: adjustmentForm.type === 'Credit' ? '#16a34a' : '#dc2626' }}>
                        {adjustmentForm.type === 'Credit' ? '+' : '-'} {formatCurrency(parseFloat(adjustmentForm.amount))}
                      </strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '0.35rem', borderTop: '1px solid #cbd5e1' }}>
                      <span style={{ fontWeight: 600, color: '#0f172a' }}>New Balance</span>
                      <strong style={{ color: '#0f172a' }}>
                        {formatCurrency(
                          adjustmentForm.type === 'Credit'
                            ? techWallet.currentWalletBalance + parseFloat(adjustmentForm.amount)
                            : techWallet.currentWalletBalance - parseFloat(adjustmentForm.amount)
                        )}
                      </strong>
                    </div>
                  </div>
                )}

              <button
                type="submit"
                className="admin-btn admin-btn-primary"
                style={{ padding: '0.65rem 1rem' }}
                disabled={adjustmentSubmitting}
              >
                Continue & Confirm
              </button>
            </form>
          </div>

          {/* Adjustment Notes */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="finance-alert finance-alert-info">
              <AlertTriangleIcon size={16} color="#1e40af" style={{ flexShrink: 0, marginTop: '0.1rem' }} />
              <span>Every balance correction is recorded for administrative tracking.</span>
            </div>

            <div className="admin-card">
              <div className="admin-card-header">
                <h3 className="admin-card-title">Important Rules</h3>
              </div>
              <ul style={{ fontSize: '0.8125rem', color: '#475569', paddingLeft: '1.2rem', lineHeight: 1.7, margin: 0 }}>
                <li>Balance corrections only change the technician&apos;s wallet balance.</li>
                <li>They never remove or change any commission owed to ElectroSL.</li>
                <li>A deduction cannot reduce a technician&apos;s balance below zero.</li>
                <li>Your admin name, timestamp, and reason are saved in the transaction history.</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================
          MODAL: CANCEL A PAYOUT
          ======================================================================== */}
      {reversalModalOpen && payoutToReverse && (
        <div className="finance-modal-backdrop">
          <div className="finance-modal-card">
            <div className="admin-card-header">
              <h3 className="admin-card-title" style={{ color: '#991b1b', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <AlertTriangleIcon size={17} color="#dc2626" />
                Cancel a Payout
              </h3>
              <button
                type="button"
                className="admin-btn admin-btn-ghost admin-btn-sm"
                onClick={() => setReversalModalOpen(false)}
              >
                <XIcon size={16} />
              </button>
            </div>

            <p style={{ fontSize: '0.8125rem', color: '#334155', margin: '0 0 0.75rem 0' }}>
              You are cancelling payout <strong>#{payoutToReverse.payoutId}</strong> for{' '}
              <strong>{formatCurrency(payoutToReverse.amount)}</strong>.
            </p>

            <div className="finance-alert finance-alert-error" style={{ marginBottom: '1rem' }}>
              <span>
                The full amount will be returned to the technician&apos;s balance and recorded in the transaction history. This cannot be undone.
              </span>
            </div>

            {reversalError && (
              <div className="finance-alert finance-alert-error" style={{ marginBottom: '1rem' }}>
                <span>{reversalError}</span>
              </div>
            )}

            <form onSubmit={handleConfirmReversal} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div className="admin-form-group">
                <label className="admin-label">Reason for Cancellation (Min 10 chars) *</label>
                <textarea
                  className="admin-textarea"
                  rows="3"
                  placeholder="e.g. Bank transfer bounced due to closed account..."
                  value={reversalForm.reversalReason}
                  onChange={(e) => setReversalForm({ ...reversalForm, reversalReason: e.target.value })}
                  required
                />
              </div>

              <div className="admin-form-group">
                <label className="admin-label">Bank Notice Reference (Optional)</label>
                <input
                  type="text"
                  className="admin-input"
                  placeholder="e.g. SLIPS-BOUNCE-99281"
                  value={reversalForm.bankNoticeReference}
                  onChange={(e) => setReversalForm({ ...reversalForm, bankNoticeReference: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', gap: '0.65rem', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  className="admin-btn admin-btn-secondary"
                  onClick={() => setReversalModalOpen(false)}
                  disabled={reversalSubmitting}
                >
                  Keep Payout
                </button>
                <button
                  type="submit"
                  className="admin-btn admin-btn-danger"
                  disabled={reversalSubmitting || reversalForm.reversalReason.trim().length < 10}
                >
                  {reversalSubmitting ? 'Cancelling...' : 'Confirm Cancel Payout'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================
          MODAL: CONFIRM BALANCE CORRECTION
          ======================================================================== */}
      {adjustmentConfirmOpen && (
        <div className="finance-modal-backdrop">
          <div className="finance-modal-card">
            <div className="admin-card-header">
              <h3 className="admin-card-title">Confirm Balance Correction</h3>
              <button
                type="button"
                className="admin-btn admin-btn-ghost admin-btn-sm"
                onClick={() => setAdjustmentConfirmOpen(false)}
              >
                <XIcon size={16} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1.25rem', fontSize: '0.825rem' }}>
              <p style={{ margin: 0, color: '#334155' }}>
                Please review the details below before updating the technician&apos;s balance:
              </p>

              <div style={{ padding: '0.85rem', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '4px', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                <div>
                  <strong>Technician:</strong> {getTechnicianName(adjustmentForm.electricianProfileId)}
                </div>
                <div>
                  <strong>Type:</strong>{' '}
                  <span style={{ color: adjustmentForm.type === 'Credit' ? '#16a34a' : '#dc2626', fontWeight: 700 }}>
                    {adjustmentForm.type === 'Credit' ? 'Add Money (+)' : 'Deduct Money (-)'}
                  </span>
                </div>
                <div>
                  <strong>Amount:</strong> {formatCurrency(parseFloat(adjustmentForm.amount))}
                </div>
                <div>
                  <strong>Reason:</strong> {adjustmentForm.reason}
                </div>
                {adjustmentForm.externalReferenceNumber && (
                  <div>
                    <strong>Reference:</strong> {adjustmentForm.externalReferenceNumber}
                  </div>
                )}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.65rem', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="admin-btn admin-btn-secondary"
                onClick={() => setAdjustmentConfirmOpen(false)}
                disabled={adjustmentSubmitting}
              >
                Back
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-primary"
                onClick={handleExecuteAdjustment}
                disabled={adjustmentSubmitting}
              >
                {adjustmentSubmitting ? 'Saving...' : 'Confirm & Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminFinancialManagement;
