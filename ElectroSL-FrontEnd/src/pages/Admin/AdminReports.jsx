import { useCallback, useEffect, useMemo, useState } from 'react';
import adminService from '../../services/adminService';
import { formatCurrency, formatDateTime } from '../../utils/formattingHelpers';
import {
  JobStatusDistributionChart,
  JobTrendChart
} from '../../components/admin/AdminCharts';
import {
  DownloadIcon,
  PrinterIcon,
  RefreshCwIcon,
  CreditCardIcon,
  BriefcaseIcon,
  UsersCheckIcon,
  TrendingUpIcon,
  AlertTriangleIcon
} from '../../components/admin/AdminIcons';
import './admin.css';

const DATE_RANGE_OPTIONS = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: 'Last 7 days' },
  { id: '30d', label: 'Last 30 days' },
  { id: 'this_month', label: 'This month' },
  { id: 'custom', label: 'Custom date range' }
];

const JOB_STATUS_OPTIONS = [
  'All',
  'Pending',
  'Assigned',
  'InProgress',
  'Completed',
  'Cancelled',
  'Disputed'
];

const toYmd = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const resolveApiRangeParams = (rangeId, cFrom, cTo) => {
  const now = new Date();
  if (rangeId === 'today') {
    const today = toYmd(now);
    return { range: 'custom', from: today, to: today };
  }
  if (rangeId === 'this_month') {
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    return { range: 'custom', from: toYmd(firstDay), to: toYmd(now) };
  }
  if (rangeId === 'custom') {
    return { range: 'custom', from: cFrom || null, to: cTo || null };
  }
  return { range: rangeId, from: null, to: null };
};

export default function AdminReports() {
  const [activeTab, setActiveTab] = useState('overview');
  const [dateRange, setDateRange] = useState('30d');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [jobStatusFilter, setJobStatusFilter] = useState('All');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [exporting, setExporting] = useState(false);

  // Real backend data states
  const [analytics, setAnalytics] = useState(null);
  const [advancedAnalytics, setAdvancedAnalytics] = useState(null);
  const [financialSummary, setFinancialSummary] = useState(null);
  const [jobSummary, setJobSummary] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [customers, setCustomers] = useState([]);

  const loadReportData = useCallback(async (rangeId = dateRange, cFrom = customFrom, cTo = customTo) => {
    try {
      setRefreshing(true);
      setError(null);

      const { range, from, to } = resolveApiRangeParams(rangeId, cFrom, cTo);

      const [
        analyticsData,
        advAnalyticsData,
        finSummaryData,
        jobSummaryData,
        jobsData,
        appsData,
        customerUsersData
      ] = await Promise.all([
        adminService.getDashboardAnalytics(range, from, to).catch(() => null),
        adminService.getAdvancedAnalytics(range, from, to).catch(() => null),
        adminService.getFinancialSummary().catch(() => null),
        adminService.getJobOperationalSummary().catch(() => null),
        adminService.getAdminJobs({ pageSize: 100 }).catch(() => ({ items: [] })),
        adminService.getApplications('all').catch(() => []),
        adminService.getUsers('Customer').catch(() => [])
      ]);

      setAnalytics(analyticsData);
      setAdvancedAnalytics(advAnalyticsData);
      setFinancialSummary(finSummaryData);
      setJobSummary(jobSummaryData);
      setJobs(jobsData?.items || []);
      setApplications(appsData || []);
      setCustomers(customerUsersData || []);
    } catch (err) {
      console.error('Failed to load report data:', err);
      setError('Unable to load report data. Please try refreshing.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [dateRange, customFrom, customTo]);

  useEffect(() => {
    if (dateRange === 'custom') return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadReportData(dateRange, '', '');
    });
    return () => { active = false; };
  }, [dateRange, loadReportData]);

  const handleApplyCustomRange = (e) => {
    e.preventDefault();
    if (!customFrom || !customTo) return;
    if (new Date(customFrom) > new Date(customTo)) {
      setError("Invalid custom date range: 'From' date cannot be later than 'To' date.");
      return;
    }
    setError(null);
    loadReportData('custom', customFrom, customTo);
  };

  // Backend export supports: financial, jobs, technicians, equipment, audits
  const canExportCurrentTab = activeTab !== 'customers';

  const handleExport = async (format) => {
    if (!canExportCurrentTab) return;

    try {
      setExporting(true);
      setError(null);

      const tabMap = {
        overview: 'financial',
        jobs: 'jobs',
        technicians: 'technicians',
        financial: 'financial'
      };
      const reportType = tabMap[activeTab] || 'financial';
      const { range, from, to } = resolveApiRangeParams(dateRange, customFrom, customTo);

      if (dateRange === 'custom' && (!from || !to)) {
        setError('Please select and apply a custom date range before exporting.');
        setExporting(false);
        return;
      }
      if (from && to && new Date(from) > new Date(to)) {
        setError("Invalid custom date range: 'From' date cannot be later than 'To' date.");
        setExporting(false);
        return;
      }

      const exportResponse = await adminService.exportReportBlob(reportType, range, format, from, to);
      const actualBlob = exportResponse?.blob ?? exportResponse;

      const ext = format === 'xlsx' ? 'xlsx' : format === 'pdf' ? 'pdf' : 'csv';
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = `ElectroSL_${reportType.toUpperCase()}_Report_${timestamp}.${ext}`;

      const mimeType =
        format === 'xlsx'
          ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
          : format === 'pdf'
            ? 'application/pdf'
            : 'text/csv;charset=utf-8;';

      const blob = new Blob([actualBlob], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error(`Export failed for format ${format}:`, err);
      setError(`Failed to export report in ${format.toUpperCase()} format.`);
    } finally {
      setExporting(false);
    }
  };

  // Filtered jobs for Job Reports table (by selected date window & status)
  const filteredJobs = useMemo(() => {
    const { from, to } = resolveApiRangeParams(dateRange, customFrom, customTo);
    let fromDate = null;
    let toDate = null;

    if (dateRange === '7d') {
      fromDate = new Date();
      fromDate.setDate(fromDate.getDate() - 7);
    } else if (dateRange === '30d') {
      fromDate = new Date();
      fromDate.setDate(fromDate.getDate() - 30);
    } else if (from || to) {
      if (from) fromDate = new Date(`${from}T00:00:00`);
      if (to) toDate = new Date(`${to}T23:59:59`);
    }

    return jobs.filter((job) => {
      if (jobStatusFilter !== 'All' && job.status !== jobStatusFilter) {
        return false;
      }
      if (job.createdAt) {
        const created = new Date(job.createdAt);
        if (fromDate && created < fromDate) return false;
        if (toDate && created > toDate) return false;
      }
      return true;
    });
  }, [jobs, jobStatusFilter, dateRange, customFrom, customTo]);

  // Merge technician applications with leaderboard metrics (completed jobs & wallet balance)
  const technicianRows = useMemo(() => {
    const leaderboardMap = new Map();
    const leaderboard = advancedAnalytics?.technicians?.leaderboard || [];
    leaderboard.forEach((item) => {
      leaderboardMap.set(item.profileId, item);
    });

    return applications.map((app) => {
      const lb = leaderboardMap.get(app.profileId);
      return {
        ...app,
        completedJobs: lb?.completedJobs ?? 0,
        jobsHandled: lb?.jobsHandled ?? 0,
        walletBalance: lb?.appWalletBalance ?? null
      };
    });
  }, [applications, advancedAnalytics]);

  // Customer job request counts computed from loaded jobs
  const customerJobCounts = useMemo(() => {
    const countsById = new Map();
    const countsByName = new Map();
    jobs.forEach((job) => {
      const cid = job.customerId ?? job.customer?.userId;
      if (cid) {
        countsById.set(cid, (countsById.get(cid) || 0) + 1);
      } else if (job.customerName) {
        countsByName.set(job.customerName, (countsByName.get(job.customerName) || 0) + 1);
      }
    });
    return { countsById, countsByName };
  }, [jobs]);

  const activeCustomerCount = useMemo(
    () => customers.filter((c) => c.accountStatus === 'Active' || c.isActive).length,
    [customers]
  );

  const customersWithJobsCount = useMemo(() => {
    return customers.filter((c) => {
      const byId = customerJobCounts.countsById.get(c.userId) || 0;
      const byName = customerJobCounts.countsByName.get(c.name) || 0;
      return byId + byName > 0;
    }).length;
  }, [customers, customerJobCounts]);

  const getJobStatusBadgeClass = (status) => {
    switch (status) {
      case 'Completed':
        return 'finance-badge finance-badge-green';
      case 'Cancelled':
      case 'Disputed':
        return 'finance-badge finance-badge-red';
      case 'Pending':
        return 'finance-badge finance-badge-orange';
      case 'Assigned':
      case 'InProgress':
        return 'finance-badge finance-badge-blue';
      default:
        return 'finance-badge finance-badge-neutral';
    }
  };

  const tabs = [
    { id: 'overview', label: 'Overview', icon: <TrendingUpIcon size={15} /> },
    { id: 'jobs', label: 'Job Reports', icon: <BriefcaseIcon size={15} /> },
    { id: 'technicians', label: 'Technician Reports', icon: <UsersCheckIcon size={15} /> },
    { id: 'customers', label: 'Customer Reports', icon: <UsersCheckIcon size={15} /> },
    { id: 'financial', label: 'Financial Reports', icon: <CreditCardIcon size={15} /> }
  ];

  const selectedPeriodLabel = DATE_RANGE_OPTIONS.find((r) => r.id === dateRange)?.label || 'Last 30 days';

  return (
    <div className="finance-page">
      {/* Printable Header */}
      <div className="print-only" style={{ borderBottom: '2px solid #0b1528', paddingBottom: '1rem', marginBottom: '1rem' }}>
        <h1 style={{ fontSize: '1.35rem', fontWeight: 700, margin: 0, color: '#0b1528' }}>
          ElectroSL — Reports & Insights
        </h1>
        <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.25rem' }}>
          Section: {tabs.find((t) => t.id === activeTab)?.label} • Period: {selectedPeriodLabel} • Generated: {new Date().toLocaleString()}
        </div>
      </div>

      {/* Page Header */}
      <div className="admin-page-header no-print" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="admin-page-title">Reports &amp; Insights</h1>
          <p className="admin-page-subtitle">
            View service activity, technician performance and platform statistics.
          </p>
        </div>

        {/* Export & Refresh Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => handleExport('xlsx')}
            disabled={loading || exporting || !canExportCurrentTab}
            className="admin-btn admin-btn-secondary"
            title={canExportCurrentTab ? 'Export Excel (.xlsx)' : 'Export is not available for Customer Reports'}
          >
            <DownloadIcon size={14} color="#16a34a" />
            <span>{exporting ? 'Exporting...' : 'Excel'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleExport('pdf')}
            disabled={loading || exporting || !canExportCurrentTab}
            className="admin-btn admin-btn-primary"
            title={canExportCurrentTab ? 'Export PDF (.pdf)' : 'Export is not available for Customer Reports'}
          >
            <DownloadIcon size={14} color="#ffffff" />
            <span>{exporting ? 'Exporting...' : 'PDF'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleExport('csv')}
            disabled={loading || exporting || !canExportCurrentTab}
            className="admin-btn admin-btn-secondary"
            title={canExportCurrentTab ? 'Export CSV (.csv)' : 'Export is not available for Customer Reports'}
          >
            <DownloadIcon size={14} color="#64748b" />
            <span>CSV</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            disabled={loading}
            className="admin-btn admin-btn-secondary"
          >
            <PrinterIcon size={14} color="#475569" />
            <span>Print</span>
          </button>

          <button
            type="button"
            onClick={() => loadReportData(dateRange, customFrom, customTo)}
            disabled={refreshing}
            className="admin-btn admin-btn-secondary"
          >
            <RefreshCwIcon size={14} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* Category Tabs */}
      <div className="finance-tabs no-print" role="tablist" aria-label="Report categories">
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

      {/* Date Range Filter Bar */}
      <div className="admin-card no-print" style={{ padding: '0.85rem 1rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#64748b' }}>Date Range:</span>
            {DATE_RANGE_OPTIONS.map((opt) => {
              const active = dateRange === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setError(null);
                    setDateRange(opt.id);
                  }}
                  className={`admin-btn admin-btn-sm ${active ? 'admin-btn-primary' : 'admin-btn-secondary'}`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {!canExportCurrentTab && (
            <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
              Note: File export is available for Overview, Job, Technician, and Financial reports.
            </span>
          )}
        </div>

        {dateRange === 'custom' && (
          <form
            onSubmit={handleApplyCustomRange}
            style={{
              marginTop: '0.75rem',
              paddingTop: '0.75rem',
              borderTop: '1px solid #f1f5f9',
              display: 'flex',
              alignItems: 'flex-end',
              gap: '0.75rem',
              flexWrap: 'wrap'
            }}
          >
            <div className="admin-form-group" style={{ minWidth: '160px' }}>
              <label className="admin-label">From</label>
              <input
                type="date"
                className="admin-input"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                required
              />
            </div>
            <div className="admin-form-group" style={{ minWidth: '160px' }}>
              <label className="admin-label">To</label>
              <input
                type="date"
                className="admin-input"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="admin-btn admin-btn-primary">
              Apply Range
            </button>
          </form>
        )}
      </div>

      {error && (
        <div className="finance-alert finance-alert-error">
          <AlertTriangleIcon size={16} color="#dc2626" style={{ flexShrink: 0, marginTop: '0.1rem' }} />
          <span>{error}</span>
        </div>
      )}

      {/* ======================================================================
          A. OVERVIEW
          ====================================================================== */}
      {activeTab === 'overview' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Max 6 Summary Cards */}
          <div className="finance-three-col">
            <div className="finance-stat-card">
              <div className="finance-stat-label">
                <span>Total Jobs</span>
                <BriefcaseIcon size={16} color="#2563eb" />
              </div>
              <div className="finance-stat-value primary">
                {analytics?.jobStatuses?.total ?? jobSummary?.totalJobs ?? 0}
              </div>
              <div className="finance-stat-hint">All jobs in selected period</div>
            </div>

            <div className="finance-stat-card">
              <div className="finance-stat-label">
                <span>Completed Jobs</span>
              </div>
              <div className="finance-stat-value positive">
                {analytics?.jobStatuses?.completed ?? jobSummary?.completedJobs ?? 0}
              </div>
              <div className="finance-stat-hint">Successfully finished</div>
            </div>

            <div className="finance-stat-card">
              <div className="finance-stat-label">
                <span>Pending Jobs</span>
              </div>
              <div className="finance-stat-value" style={{ color: '#d97706' }}>
                {analytics?.jobStatuses?.pending ?? jobSummary?.pendingJobs ?? 0}
              </div>
              <div className="finance-stat-hint">Waiting for assignment</div>
            </div>

            <div className="finance-stat-card">
              <div className="finance-stat-label">
                <span>Registered Customers</span>
                <UsersCheckIcon size={16} color="#2563eb" />
              </div>
              <div className="finance-stat-value primary">
                {analytics?.totalCustomers ?? customers.length}
              </div>
              <div className="finance-stat-hint">Total customer accounts</div>
            </div>

            <div className="finance-stat-card">
              <div className="finance-stat-label">
                <span>Registered Technicians</span>
              </div>
              <div className="finance-stat-value primary">
                {analytics?.totalTechnicians ?? analytics?.technicianStats?.total ?? applications.length}
              </div>
              <div className="finance-stat-hint">All technician profiles</div>
            </div>

            <div className="finance-stat-card">
              <div className="finance-stat-label">
                <span>Approved Technicians</span>
              </div>
              <div className="finance-stat-value positive">
                {analytics?.technicianStats?.approved ?? 0}
              </div>
              <div className="finance-stat-hint">Verified and eligible for jobs</div>
            </div>
          </div>

          {/* Two Useful Charts */}
          <div className="finance-two-col">
            <div className="admin-card">
              <div className="admin-card-header">
                <h2 className="admin-card-title">Jobs Over Time</h2>
                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>{selectedPeriodLabel}</span>
              </div>
              <JobTrendChart data={analytics?.jobTrends || []} height={210} />
            </div>

            <div className="admin-card">
              <div className="admin-card-header">
                <h2 className="admin-card-title">Job Status Breakdown</h2>
                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>{selectedPeriodLabel}</span>
              </div>
              <JobStatusDistributionChart jobStatuses={analytics?.jobStatuses} />
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================
          B. JOB REPORTS
          ====================================================================== */}
      {activeTab === 'jobs' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Job Summary Cards */}
          <div className="finance-summary-grid">
            <div className="finance-stat-card">
              <div className="finance-stat-label"><span>Total Jobs</span></div>
              <div className="finance-stat-value primary">
                {analytics?.jobStatuses?.total ?? jobSummary?.totalJobs ?? 0}
              </div>
            </div>
            <div className="finance-stat-card">
              <div className="finance-stat-label"><span>Completed Jobs</span></div>
              <div className="finance-stat-value positive">
                {analytics?.jobStatuses?.completed ?? jobSummary?.completedJobs ?? 0}
              </div>
            </div>
            <div className="finance-stat-card">
              <div className="finance-stat-label"><span>Pending Jobs</span></div>
              <div className="finance-stat-value" style={{ color: '#d97706' }}>
                {analytics?.jobStatuses?.pending ?? jobSummary?.pendingJobs ?? 0}
              </div>
            </div>
            <div className="finance-stat-card">
              <div className="finance-stat-label"><span>Cancelled Jobs</span></div>
              <div className="finance-stat-value negative">
                {analytics?.jobStatuses?.cancelled ?? jobSummary?.cancelledJobs ?? 0}
              </div>
            </div>
          </div>

          {/* Charts */}
          <div className="finance-two-col">
            <div className="admin-card">
              <div className="admin-card-header">
                <h2 className="admin-card-title">Jobs by Status</h2>
              </div>
              <JobStatusDistributionChart jobStatuses={analytics?.jobStatuses} />
            </div>

            <div className="admin-card">
              <div className="admin-card-header">
                <h2 className="admin-card-title">Job Activity Over Time</h2>
              </div>
              <JobTrendChart data={analytics?.jobTrends || []} height={210} />
            </div>
          </div>

          {/* Job List Table with Status Filter */}
          <div className="admin-table-wrapper">
            <div style={{ padding: '0.85rem 1.25rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
              <h2 className="admin-card-title">Job Activity ({filteredJobs.length})</h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <label className="admin-label" style={{ margin: 0 }}>Status:</label>
                <select
                  className="admin-select"
                  style={{ width: 'auto', minWidth: '150px' }}
                  value={jobStatusFilter}
                  onChange={(e) => setJobStatusFilter(e.target.value)}
                >
                  {JOB_STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st === 'All' ? 'All Statuses' : st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="finance-table-scroll">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th style={{ width: '90px' }}>Job ID</th>
                    <th>Service Type</th>
                    <th>Customer</th>
                    <th>Technician</th>
                    <th style={{ width: '130px' }}>Status</th>
                    <th style={{ width: '160px' }}>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredJobs.length === 0 ? (
                    <tr>
                      <td colSpan="6" style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                        No jobs found for the selected date range and status.
                      </td>
                    </tr>
                  ) : (
                    filteredJobs.map((j) => (
                      <tr key={j.jobId}>
                        <td style={{ fontWeight: 600, color: '#0f172a' }}>#{j.jobId}</td>
                        <td>
                          <span style={{ fontWeight: 600, color: '#0f172a' }}>{j.jobType}</span>
                          {j.isEmergency && (
                            <span className="finance-badge finance-badge-red" style={{ marginLeft: '0.4rem' }}>
                              Emergency
                            </span>
                          )}
                        </td>
                        <td>{j.customerName || j.customer?.name || 'Customer'}</td>
                        <td>
                          {j.electricianName || j.electrician?.name || (
                            <span style={{ color: '#94a3b8' }}>Unassigned</span>
                          )}
                        </td>
                        <td>
                          <span className={getJobStatusBadgeClass(j.status)}>{j.status}</span>
                        </td>
                        <td style={{ fontSize: '0.78rem', color: '#64748b', whiteSpace: 'nowrap' }}>
                          {formatDateTime(j.createdAt)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================
          C. TECHNICIAN REPORTS
          ====================================================================== */}
      {activeTab === 'technicians' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="finance-summary-grid">
            <div className="finance-stat-card">
              <div className="finance-stat-label"><span>Approved Technicians</span></div>
              <div className="finance-stat-value positive">
                {analytics?.technicianStats?.approved ?? 0}
              </div>
              <div className="finance-stat-hint">Verified to accept jobs</div>
            </div>

            <div className="finance-stat-card">
              <div className="finance-stat-label"><span>Active Technicians</span></div>
              <div className="finance-stat-value primary">
                {advancedAnalytics?.technicians?.activeTechniciansWithJobs ?? 0}
              </div>
              <div className="finance-stat-hint">Handled jobs in selected period</div>
            </div>

            <div className="finance-stat-card">
              <div className="finance-stat-label"><span>Pending Approval</span></div>
              <div className="finance-stat-value" style={{ color: '#d97706' }}>
                {analytics?.technicianStats?.pending ?? 0}
              </div>
              <div className="finance-stat-hint">Awaiting verification</div>
            </div>

            <div className="finance-stat-card">
              <div className="finance-stat-label"><span>Inactive / Suspended</span></div>
              <div className="finance-stat-value negative">
                {analytics?.technicianStats?.suspendedOrInactive ?? 0}
              </div>
              <div className="finance-stat-hint">Not currently active</div>
            </div>
          </div>

          <div className="admin-table-wrapper">
            <div style={{ padding: '0.85rem 1.25rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 className="admin-card-title">Technician Performance ({technicianRows.length})</h2>
              <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                Skill ratings are assigned by administrators during assessment.
              </span>
            </div>

            <div className="finance-table-scroll">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Technician</th>
                    <th>Specialization</th>
                    <th style={{ width: '120px' }}>Status</th>
                    <th style={{ textAlign: 'right', width: '130px' }}>Jobs Completed</th>
                    <th style={{ textAlign: 'right', width: '140px' }}>Current Balance</th>
                    <th style={{ textAlign: 'center', width: '150px' }}>Admin Skill Rating</th>
                  </tr>
                </thead>
                <tbody>
                  {technicianRows.length === 0 ? (
                    <tr>
                      <td colSpan="6" style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                        No technicians found.
                      </td>
                    </tr>
                  ) : (
                    technicianRows.map((tech) => (
                      <tr key={tech.profileId}>
                        <td>
                          <div style={{ fontWeight: 600, color: '#0f172a' }}>{tech.name}</div>
                          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{tech.email}</div>
                        </td>
                        <td>{tech.specialization || 'General Electrician'}</td>
                        <td>
                          <span
                            className={
                              tech.verificationStatus === 'Approved'
                                ? 'finance-badge finance-badge-green'
                                : tech.verificationStatus === 'Rejected'
                                  ? 'finance-badge finance-badge-red'
                                  : 'finance-badge finance-badge-orange'
                            }
                          >
                            {tech.verificationStatus}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 600 }}>
                          {tech.completedJobs}
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 600 }}>
                          {tech.walletBalance !== null ? formatCurrency(tech.walletBalance) : '—'}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          {tech.technicalSkillRating ? (
                            <span className="finance-badge finance-badge-blue">
                              {tech.technicalSkillRating} / 5
                            </span>
                          ) : (
                            <span style={{ color: '#94a3b8', fontSize: '0.78rem' }}>Not rated</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================
          D. CUSTOMER REPORTS
          ====================================================================== */}
      {activeTab === 'customers' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="finance-summary-grid">
            <div className="finance-stat-card">
              <div className="finance-stat-label"><span>Registered Customers</span></div>
              <div className="finance-stat-value primary">
                {advancedAnalytics?.growth?.totalCustomers ?? analytics?.totalCustomers ?? customers.length}
              </div>
              <div className="finance-stat-hint">Total customer accounts</div>
            </div>

            <div className="finance-stat-card">
              <div className="finance-stat-label"><span>New Registrations</span></div>
              <div className="finance-stat-value positive">
                {advancedAnalytics?.growth?.newCustomersInPeriod ?? 0}
              </div>
              <div className="finance-stat-hint">{selectedPeriodLabel}</div>
            </div>

            <div className="finance-stat-card">
              <div className="finance-stat-label"><span>Active Accounts</span></div>
              <div className="finance-stat-value positive">{activeCustomerCount}</div>
              <div className="finance-stat-hint">Currently active customers</div>
            </div>

            <div className="finance-stat-card">
              <div className="finance-stat-label"><span>Customers with Jobs</span></div>
              <div className="finance-stat-value primary">{customersWithJobsCount}</div>
              <div className="finance-stat-hint">Based on recent jobs</div>
            </div>
          </div>

          <div className="admin-table-wrapper">
            <div style={{ padding: '0.85rem 1.25rem', borderBottom: '1px solid #e2e8f0' }}>
              <h2 className="admin-card-title">Customer Activity ({customers.length})</h2>
            </div>

            <div className="finance-table-scroll">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>District</th>
                    <th style={{ width: '120px' }}>Status</th>
                    <th style={{ textAlign: 'right', width: '130px' }}>Jobs Requested</th>
                    <th style={{ width: '160px' }}>Joined</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.length === 0 ? (
                    <tr>
                      <td colSpan="5" style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                        No customer records found.
                      </td>
                    </tr>
                  ) : (
                    customers.map((cust) => {
                      const jobCount =
                        customerJobCounts.countsById.get(cust.userId) ??
                        customerJobCounts.countsByName.get(cust.name) ??
                        0;
                      return (
                        <tr key={cust.userId}>
                          <td>
                            <div style={{ fontWeight: 600, color: '#0f172a' }}>{cust.name}</div>
                            <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{cust.email}</div>
                          </td>
                          <td>{cust.permanentDistrict || '—'}</td>
                          <td>
                            <span
                              className={
                                cust.accountStatus === 'Active'
                                  ? 'finance-badge finance-badge-green'
                                  : cust.accountStatus === 'Suspended'
                                    ? 'finance-badge finance-badge-red'
                                    : 'finance-badge finance-badge-neutral'
                              }
                            >
                              {cust.accountStatus || (cust.isActive ? 'Active' : 'Inactive')}
                            </span>
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 600 }}>{jobCount}</td>
                          <td style={{ fontSize: '0.78rem', color: '#64748b', whiteSpace: 'nowrap' }}>
                            {cust.createdAt ? formatDateTime(cust.createdAt) : '—'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================
          E. FINANCIAL REPORTS
          ====================================================================== */}
      {activeTab === 'financial' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="finance-three-col">
            <div className="finance-stat-card">
              <div className="finance-stat-label"><span>Total Job Value</span></div>
              <div className="finance-stat-value primary">
                {formatCurrency(analytics?.totalGmv ?? financialSummary?.totalGrossJobValue ?? 0)}
              </div>
              <div className="finance-stat-hint">{selectedPeriodLabel}</div>
            </div>

            <div className="finance-stat-card">
              <div className="finance-stat-label"><span>ElectroSL Commission (15%)</span></div>
              <div className="finance-stat-value positive">
                {formatCurrency(analytics?.platformCommission ?? financialSummary?.totalPlatformCommission ?? 0)}
              </div>
              <div className="finance-stat-hint">{selectedPeriodLabel}</div>
            </div>

            <div className="finance-stat-card">
              <div className="finance-stat-label"><span>Online Payments</span></div>
              <div className="finance-stat-value primary">
                {formatCurrency(
                  analytics
                    ? (analytics.fullDigitalOnlineCollections || 0) + (analytics.cashSplitOnlineCollections || 0)
                    : financialSummary?.totalCollectedOnline || 0
                )}
              </div>
              <div className="finance-stat-hint">{selectedPeriodLabel}</div>
            </div>

            <div className="finance-stat-card">
              <div className="finance-stat-label"><span>Cash Payments</span></div>
              <div className="finance-stat-value primary">
                {formatCurrency(
                  analytics?.directCashPaidToElectricians ?? financialSummary?.totalDirectCashToElectricians ?? 0
                )}
              </div>
              <div className="finance-stat-hint">{selectedPeriodLabel}</div>
            </div>

            <div className="finance-stat-card">
              <div className="finance-stat-label"><span>Outstanding Commission</span></div>
              <div
                className={`finance-stat-value ${(financialSummary?.totalOutstandingCommissionDebt || 0) > 0 ? 'negative' : ''}`}
              >
                {formatCurrency(financialSummary?.totalOutstandingCommissionDebt || 0)}
              </div>
              <div className="finance-stat-hint">Current total owed by technicians</div>
            </div>

            <div className="finance-stat-card">
              <div className="finance-stat-label"><span>Technician Payouts</span></div>
              <div className="finance-stat-value positive">
                {formatCurrency(analytics?.totalRecordedPayouts ?? financialSummary?.netDisbursedPayouts ?? 0)}
              </div>
              <div className="finance-stat-hint">{selectedPeriodLabel}</div>
            </div>
          </div>

          {/* Revenue Breakdown Table */}
          <div className="admin-table-wrapper">
            <div style={{ padding: '0.85rem 1.25rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 className="admin-card-title">Revenue Breakdown</h2>
              <span style={{ fontSize: '0.75rem', color: '#64748b' }}>{selectedPeriodLabel}</span>
            </div>

            <div className="finance-table-scroll">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Period</th>
                    <th style={{ textAlign: 'right' }}>Total Job Value</th>
                    <th style={{ textAlign: 'right' }}>ElectroSL Commission (15%)</th>
                    <th style={{ textAlign: 'right' }}>Technician Earnings (85%)</th>
                    <th style={{ textAlign: 'center' }}>Payments</th>
                  </tr>
                </thead>
                <tbody>
                  {!analytics?.financialTrends || analytics.financialTrends.length === 0 ? (
                    <tr>
                      <td colSpan="5" style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                        No payments recorded in the selected date range.
                      </td>
                    </tr>
                  ) : (
                    analytics.financialTrends.map((pt, idx) => (
                      <tr key={`ft-${idx}`}>
                        <td style={{ fontWeight: 600, color: '#0f172a' }}>{pt.period}</td>
                        <td style={{ textAlign: 'right', fontWeight: 600 }}>{formatCurrency(pt.gmv)}</td>
                        <td style={{ textAlign: 'right', color: '#16a34a', fontWeight: 600 }}>
                          {formatCurrency(pt.commission)}
                        </td>
                        <td style={{ textAlign: 'right', color: '#0f172a' }}>
                          {formatCurrency(pt.electricianEarnings)}
                        </td>
                        <td style={{ textAlign: 'center' }}>{pt.transactionCount}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
