import { useState, useEffect, useCallback } from 'react';
import adminService from '../../services/adminService';
import { formatDateTime } from '../../utils/formattingHelpers';
import {
  HistoryIcon,
  RefreshCwIcon,
  FilterIcon,
  EyeIcon,
  XIcon,
  AlertTriangleIcon
} from '../../components/admin/AdminIcons';
import './admin.css';

const EMPTY_FILTERS = {
  search: '',
  actionType: '',
  entityType: '',
  adminUserId: '',
  startDateUtc: '',
  endDateUtc: ''
};

const ACTION_LABELS = {
  UserActivated: 'User Activated',
  UserDeactivated: 'User Deactivated',
  UserSuspended: 'User Suspended',
  UserRestored: 'User Restored',
  TechnicianApproved: 'Technician Approved',
  SimulatorOverrideApproved: 'Technician Approved (Override)',
  TechnicianRejected: 'Technician Rejected',
  TechnicianRevoked: 'Technician Revoked',
  CatalogItemCreated: 'Equipment Added',
  CatalogItemUpdated: 'Equipment Updated',
  CatalogPriceChanged: 'Equipment Price Changed',
  CatalogItemDeactivated: 'Equipment Deactivated',
  CatalogItemActivated: 'Equipment Activated',
  ClaimApproved: 'Claim Approved',
  ClaimRejected: 'Claim Rejected',
  JobAssigned: 'Job Assigned',
  JobReassigned: 'Job Reassigned',
  JobCancelled: 'Job Cancelled',
  JobDisputeResolved: 'Dispute Resolved',
  JobAgreedLabourSet: 'Agreed Labour Updated',
  PayoutRecorded: 'Payout Recorded',
  PayoutReversed: 'Payout Cancelled',
  WalletAdjustedCredit: 'Balance Added',
  WalletAdjustedDebit: 'Balance Deducted'
};

const ENTITY_LABELS = {
  User: 'User',
  ElectricianProfile: 'Technician',
  EquipmentCatalog: 'Equipment',
  JobUsedEquipment: 'Equipment Claim',
  Job: 'Job',
  TechnicianPayoutRecord: 'Payout',
  WalletTransaction: 'Balance Adjustment'
};

const AdminAuditLogs = () => {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: 20,
    totalCount: 0,
    totalPages: 0,
    hasPreviousPage: false,
    hasNextPage: false
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState(EMPTY_FILTERS);

  const [selectedLog, setSelectedLog] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  const fetchAuditLogs = useCallback(async (page = 1, overrideFilters = null) => {
    const activeFilters = overrideFilters || filters;
    try {
      setLoading(true);
      setError(null);
      const res = await adminService.getAdminAuditLogs({
        page,
        pageSize: pagination.pageSize,
        search: activeFilters.search.trim(),
        actionType: activeFilters.actionType,
        entityType: activeFilters.entityType,
        adminUserId: activeFilters.adminUserId ? parseInt(activeFilters.adminUserId, 10) : null,
        startDateUtc: activeFilters.startDateUtc,
        endDateUtc: activeFilters.endDateUtc
      });

      if (res) {
        setLogs(res.items || []);
        setPagination({
          page: res.page || page,
          pageSize: res.pageSize || 20,
          totalCount: res.totalCount || 0,
          totalPages: res.totalPages || 0,
          hasPreviousPage: res.hasPreviousPage || false,
          hasNextPage: res.hasNextPage || false
        });
      }
    } catch (err) {
      console.error('Failed to load audit logs:', err);
      setError(err.message || 'Unable to load audit logs.');
    } finally {
      setLoading(false);
    }
  }, [pagination.pageSize, filters]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) fetchAuditLogs(1);
    });
    return () => { active = false; };
  }, [fetchAuditLogs]);

  const handleResetFilters = () => {
    setFilters(EMPTY_FILTERS);
    fetchAuditLogs(1, EMPTY_FILTERS);
  };

  const getActionBadgeClass = (actionType) => {
    if (
      actionType === 'UserActivated' ||
      actionType === 'UserRestored' ||
      actionType === 'TechnicianApproved' ||
      actionType === 'SimulatorOverrideApproved' ||
      actionType === 'CatalogItemActivated' ||
      actionType === 'ClaimApproved' ||
      actionType === 'WalletAdjustedCredit'
    ) {
      return 'finance-badge finance-badge-green';
    }
    if (
      actionType === 'UserDeactivated' ||
      actionType === 'UserSuspended' ||
      actionType === 'TechnicianRejected' ||
      actionType === 'TechnicianRevoked' ||
      actionType === 'CatalogItemDeactivated' ||
      actionType === 'ClaimRejected' ||
      actionType === 'JobCancelled' ||
      actionType === 'PayoutReversed' ||
      actionType === 'WalletAdjustedDebit'
    ) {
      return 'finance-badge finance-badge-red';
    }
    if (actionType === 'CatalogPriceChanged' || actionType === 'JobDisputeResolved') {
      return 'finance-badge finance-badge-orange';
    }
    return 'finance-badge finance-badge-blue';
  };

  const renderActionBadge = (actionType) => (
    <span className={getActionBadgeClass(actionType)}>
      {ACTION_LABELS[actionType] || actionType}
    </span>
  );

  const renderStateSnapshot = (jsonString) => {
    if (!jsonString) {
      return <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>None</span>;
    }
    try {
      const parsed = JSON.parse(jsonString);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const entries = Object.entries(parsed);
        if (entries.length === 0) {
          return <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>None</span>;
        }
        return (
          <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '4px', padding: '0.5rem 0.75rem', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
            {entries.map(([key, val]) => (
              <div key={key} style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', fontSize: '0.78rem' }}>
                <span style={{ color: '#64748b', fontWeight: 500 }}>{key}</span>
                <span style={{ color: '#0f172a', fontWeight: 600, textAlign: 'right', wordBreak: 'break-word' }}>
                  {val === null || val === undefined ? '—' : typeof val === 'object' ? JSON.stringify(val) : String(val)}
                </span>
              </div>
            ))}
          </div>
        );
      }
      return (
        <pre style={{ margin: 0, padding: '0.6rem 0.75rem', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '4px', fontSize: '0.75rem', overflowX: 'auto' }}>
          {JSON.stringify(parsed, null, 2)}
        </pre>
      );
    } catch {
      return (
        <div style={{ padding: '0.6rem 0.75rem', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '4px', fontSize: '0.78rem', color: '#334155' }}>
          {jsonString}
        </div>
      );
    }
  };

  return (
    <div className="finance-page">
      {/* Page Header */}
      <div className="admin-page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="admin-page-title">Audit Logs</h1>
          <p className="admin-page-subtitle">
            View a record of administrative actions across the platform.
          </p>
        </div>

        <button
          type="button"
          className="admin-btn admin-btn-secondary"
          onClick={() => fetchAuditLogs(pagination.page)}
          disabled={loading}
        >
          <RefreshCwIcon size={14} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="finance-alert finance-alert-error">
          <AlertTriangleIcon size={16} color="#dc2626" style={{ flexShrink: 0, marginTop: '0.1rem' }} />
          <span>{error}</span>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="admin-card" style={{ padding: '1rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem', alignItems: 'end' }}>
          <div className="admin-form-group">
            <label className="admin-label">Search</label>
            <input
              type="text"
              className="admin-input"
              placeholder="Search admin, description, reason..."
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              onKeyDown={(e) => { if (e.key === 'Enter') fetchAuditLogs(1); }}
            />
          </div>

          <div className="admin-form-group">
            <label className="admin-label">Action</label>
            <select
              className="admin-select"
              value={filters.actionType}
              onChange={(e) => setFilters({ ...filters, actionType: e.target.value })}
            >
              <option value="">All Actions</option>
              <optgroup label="Users">
                <option value="UserActivated">User Activated</option>
                <option value="UserDeactivated">User Deactivated</option>
                <option value="UserSuspended">User Suspended</option>
                <option value="UserRestored">User Restored</option>
              </optgroup>
              <optgroup label="Technicians">
                <option value="TechnicianApproved">Technician Approved</option>
                <option value="SimulatorOverrideApproved">Technician Approved (Override)</option>
                <option value="TechnicianRejected">Technician Rejected</option>
                <option value="TechnicianRevoked">Technician Revoked</option>
              </optgroup>
              <optgroup label="Equipment &amp; Claims">
                <option value="CatalogItemCreated">Equipment Added</option>
                <option value="CatalogItemUpdated">Equipment Updated</option>
                <option value="CatalogPriceChanged">Equipment Price Changed</option>
                <option value="CatalogItemDeactivated">Equipment Deactivated</option>
                <option value="CatalogItemActivated">Equipment Activated</option>
                <option value="ClaimApproved">Claim Approved</option>
                <option value="ClaimRejected">Claim Rejected</option>
              </optgroup>
              <optgroup label="Jobs">
                <option value="JobAssigned">Job Assigned</option>
                <option value="JobReassigned">Job Reassigned</option>
                <option value="JobCancelled">Job Cancelled</option>
                <option value="JobDisputeResolved">Dispute Resolved</option>
                <option value="JobAgreedLabourSet">Agreed Labour Updated</option>
              </optgroup>
              <optgroup label="Finance">
                <option value="PayoutRecorded">Payout Recorded</option>
                <option value="PayoutReversed">Payout Cancelled</option>
                <option value="WalletAdjustedCredit">Balance Added</option>
                <option value="WalletAdjustedDebit">Balance Deducted</option>
              </optgroup>
            </select>
          </div>

          <div className="admin-form-group">
            <label className="admin-label">Category</label>
            <select
              className="admin-select"
              value={filters.entityType}
              onChange={(e) => setFilters({ ...filters, entityType: e.target.value })}
            >
              <option value="">All Categories</option>
              <option value="User">Users</option>
              <option value="ElectricianProfile">Technicians</option>
              <option value="EquipmentCatalog">Equipment</option>
              <option value="JobUsedEquipment">Equipment Claims</option>
              <option value="Job">Jobs</option>
              <option value="TechnicianPayoutRecord">Payouts</option>
              <option value="WalletTransaction">Balance Adjustments</option>
            </select>
          </div>

          <div className="admin-form-group">
            <label className="admin-label">From Date</label>
            <input
              type="date"
              className="admin-input"
              value={filters.startDateUtc}
              onChange={(e) => setFilters({ ...filters, startDateUtc: e.target.value })}
            />
          </div>

          <div className="admin-form-group">
            <label className="admin-label">To Date</label>
            <input
              type="date"
              className="admin-input"
              value={filters.endDateUtc}
              onChange={(e) => setFilters({ ...filters, endDateUtc: e.target.value })}
            />
          </div>

          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              type="button"
              className="admin-btn admin-btn-primary"
              style={{ flex: 1 }}
              onClick={() => fetchAuditLogs(1)}
              disabled={loading}
            >
              <FilterIcon size={14} color="#ffffff" />
              Apply
            </button>
            <button
              type="button"
              className="admin-btn admin-btn-secondary"
              onClick={handleResetFilters}
            >
              Reset
            </button>
          </div>
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="admin-table-wrapper">
        <div className="finance-table-scroll">
          <table className="admin-table">
            <thead>
              <tr>
                <th style={{ width: '85px' }}>ID</th>
                <th style={{ width: '155px' }}>Date</th>
                <th style={{ width: '175px' }}>Admin</th>
                <th style={{ width: '175px' }}>Action</th>
                <th style={{ width: '145px' }}>Target</th>
                <th>Details</th>
                <th style={{ width: '90px', textAlign: 'center' }}>View</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                    Loading audit logs...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>
                    No audit records found matching your filters.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.auditLogId}>
                    <td style={{ fontWeight: 600, color: '#0f172a' }}>
                      #{log.auditLogId}
                    </td>
                    <td style={{ fontSize: '0.78rem', color: '#64748b', whiteSpace: 'nowrap' }}>
                      {formatDateTime(log.createdAtUtc)}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, color: '#0f172a' }}>
                        {log.adminName || log.AdminName || `Admin #${log.adminUserId ?? log.AdminUserId}`}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                        {log.adminEmail || log.AdminEmail || `User #${log.adminUserId ?? log.AdminUserId}`}
                      </div>
                    </td>
                    <td>{renderActionBadge(log.actionType)}</td>
                    <td style={{ fontSize: '0.78rem' }}>
                      <div style={{ fontWeight: 600, color: '#0f172a' }}>
                        {ENTITY_LABELS[log.entityType] || log.entityType}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                        #{log.entityId}
                      </div>
                    </td>
                    <td style={{ fontSize: '0.78rem' }}>
                      <div style={{ color: '#0f172a', fontWeight: 500 }}>{log.description}</div>
                      {log.reason && (
                        <div style={{ color: '#64748b', fontSize: '0.72rem', marginTop: '0.2rem' }}>
                          <strong>Reason:</strong> {log.reason}
                        </div>
                      )}
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <button
                        type="button"
                        className="admin-btn admin-btn-secondary admin-btn-sm"
                        onClick={() => {
                          setSelectedLog(log);
                          setModalOpen(true);
                        }}
                      >
                        <EyeIcon size={13} />
                        View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem 1rem', borderTop: '1px solid #e2e8f0', backgroundColor: '#f8fafc', flexWrap: 'wrap', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
            Page {pagination.page} of {Math.max(1, pagination.totalPages)} ({pagination.totalCount} records)
          </span>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              type="button"
              className="admin-btn admin-btn-secondary admin-btn-sm"
              disabled={!pagination.hasPreviousPage || loading}
              onClick={() => fetchAuditLogs(pagination.page - 1)}
            >
              Previous
            </button>
            <button
              type="button"
              className="admin-btn admin-btn-secondary admin-btn-sm"
              disabled={!pagination.hasNextPage || loading}
              onClick={() => fetchAuditLogs(pagination.page + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Detail Modal */}
      {modalOpen && selectedLog && (
        <div className="finance-modal-backdrop">
          <div
            className="finance-modal-card"
            style={{ maxWidth: '640px', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}
          >
            <div className="admin-card-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <HistoryIcon size={17} color="#2563eb" />
                <h3 className="admin-card-title">Audit Record #{selectedLog.auditLogId}</h3>
              </div>
              <button
                type="button"
                className="admin-btn admin-btn-ghost admin-btn-sm"
                onClick={() => setModalOpen(false)}
              >
                <XIcon size={16} />
              </button>
            </div>

            <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem', fontSize: '0.8125rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem', padding: '0.75rem', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '4px' }}>
                <div>
                  <span style={{ fontSize: '0.7rem', color: '#64748b', textTransform: 'uppercase', display: 'block' }}>Admin</span>
                  <strong>{selectedLog.adminName || `Admin #${selectedLog.adminUserId}`}</strong>
                  <div style={{ fontSize: '0.72rem', color: '#64748b' }}>{selectedLog.adminEmail}</div>
                </div>
                <div>
                  <span style={{ fontSize: '0.7rem', color: '#64748b', textTransform: 'uppercase', display: 'block' }}>Action</span>
                  <div style={{ marginTop: '0.15rem' }}>{renderActionBadge(selectedLog.actionType)}</div>
                </div>
                <div>
                  <span style={{ fontSize: '0.7rem', color: '#64748b', textTransform: 'uppercase', display: 'block' }}>Target</span>
                  <strong>{ENTITY_LABELS[selectedLog.entityType] || selectedLog.entityType}</strong> #{selectedLog.entityId}
                </div>
                <div>
                  <span style={{ fontSize: '0.7rem', color: '#64748b', textTransform: 'uppercase', display: 'block' }}>Date</span>
                  <span>{formatDateTime(selectedLog.createdAtUtc)}</span>
                </div>
                {selectedLog.ipAddress && (
                  <div>
                    <span style={{ fontSize: '0.7rem', color: '#64748b', textTransform: 'uppercase', display: 'block' }}>IP Address</span>
                    <code>{selectedLog.ipAddress}</code>
                  </div>
                )}
              </div>

              <div>
                <span className="admin-label" style={{ display: 'block', marginBottom: '0.25rem' }}>Description</span>
                <div style={{ padding: '0.55rem 0.75rem', backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '4px' }}>
                  {selectedLog.description}
                </div>
              </div>

              {selectedLog.reason && (
                <div>
                  <span className="admin-label" style={{ display: 'block', marginBottom: '0.25rem' }}>Reason</span>
                  <div className="finance-alert finance-alert-warning" style={{ padding: '0.55rem 0.75rem' }}>
                    {selectedLog.reason}
                  </div>
                </div>
              )}

              <div>
                <span className="admin-label" style={{ display: 'block', marginBottom: '0.25rem' }}>Previous Values</span>
                {renderStateSnapshot(selectedLog.oldValues)}
              </div>

              <div>
                <span className="admin-label" style={{ display: 'block', marginBottom: '0.25rem' }}>New Values</span>
                {renderStateSnapshot(selectedLog.newValues)}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem', paddingTop: '0.75rem', borderTop: '1px solid #e2e8f0' }}>
              <button
                type="button"
                className="admin-btn admin-btn-secondary"
                onClick={() => setModalOpen(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminAuditLogs;
