import { Bell, BriefcaseBusiness, CheckCheck, CircleAlert, LifeBuoy, Search, ShieldCheck, Trash2, UserPlus2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import {
  clearReadNotifications,
  deleteNotification,
  getNotifications,
  getNotificationRecipients,
  markAllNotificationsRead,
  markNotificationRead,
  sendNotification
} from '../../services/api';
import { getCurrentAdmin } from '../../services/authSession';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'unread', label: 'Unread' },
  { key: 'read', label: 'Read' },
  { key: 'applications', label: 'Applications' },
  { key: 'jobs', label: 'Jobs' },
  { key: 'help_requests', label: 'Help Requests' },
  { key: 'system', label: 'System' }
];

function getNotificationIcon(type) {
  if (type?.includes('JOB') || type?.includes('EXPORT')) {
    return BriefcaseBusiness;
  }

  if (type?.includes('APPLICATION') || type?.includes('RESUME') || type?.includes('STATUS')) {
    return Bell;
  }

  if (type?.includes('PASSWORD') || type?.includes('HELP')) {
    return LifeBuoy;
  }

  if (type?.includes('ADMIN')) {
    return UserPlus2;
  }

  if (type === 'SYSTEM') {
    return ShieldCheck;
  }

  return CircleAlert;
}

function getFilterParams(activeFilter, search) {
  const params = { limit: 200 };

  if (activeFilter === 'unread' || activeFilter === 'read') {
    params.status = activeFilter;
  } else if (activeFilter !== 'all') {
    params.category = activeFilter;
  }

  if (search.trim()) {
    params.search = search.trim();
  }

  return params;
}

function formatNotificationTime(value) {
  if (!value) {
    return '';
  }

  const date = new Date(value);
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(date);
}

export default function NotificationsPage() {
  const admin = getCurrentAdmin();
  const isSuperAdmin = admin?.role === 'super_admin';
  const [activeFilter, setActiveFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [notifications, setNotifications] = useState([]);
  const [recipients, setRecipients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState(null);
  const [composeForm, setComposeForm] = useState({
    targetType: 'specific_user',
    targetUserId: '',
    title: '',
    message: ''
  });

  const headerTitle = useMemo(
    () => (admin?.role === 'super_admin' ? 'Notifications' : 'My Notifications'),
    [admin?.role]
  );

  const loadNotifications = async () => {
    setLoading(true);

    try {
      const response = await getNotifications(getFilterParams(activeFilter, search));
      setNotifications(response.data?.data || []);
    } catch (_error) {
      setNotifications([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, [activeFilter]);

  useEffect(() => {
    if (!isSuperAdmin) {
      return undefined;
    }

    async function loadRecipients() {
      try {
        const response = await getNotificationRecipients();
        setRecipients(response.data || []);
      } catch (_error) {
        setRecipients([]);
      }
    }

    loadRecipients();
    return undefined;
  }, [isSuperAdmin]);

  const handleSearchSubmit = async (event) => {
    event.preventDefault();
    await loadNotifications();
  };

  const handleMarkSingleRead = async (id) => {
    setBusyId(id);
    try {
      await markNotificationRead(id);
      setNotifications((items) => items.map((item) => (
        item.id === id ? { ...item, is_read: true } : item
      )));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id) => {
    setBusyId(id);
    try {
      await deleteNotification(id);
      setNotifications((items) => items.filter((item) => item.id !== id));
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkAllRead = async () => {
    setBusyId('all');
    try {
      await markAllNotificationsRead();
      setNotifications((items) => items.map((item) => ({ ...item, is_read: true })));
    } finally {
      setBusyId(null);
    }
  };

  const handleClearRead = async () => {
    setBusyId('clear');
    try {
      await clearReadNotifications();
      setNotifications((items) => items.filter((item) => !item.is_read));
    } finally {
      setBusyId(null);
    }
  };

  const handleSendNotification = async (event) => {
    event.preventDefault();
    setSending(true);
    setNotice(null);

    try {
      await sendNotification(composeForm);
      setComposeForm((current) => ({
        ...current,
        title: '',
        message: ''
      }));
      setNotice({ type: 'success', message: 'Notification sent successfully.' });
      await loadNotifications();
    } catch (error) {
      setNotice({ type: 'error', message: error?.response?.data?.error || 'Unable to send notification.' });
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="notifications-page-shell d-grid gap-4">
      <div className="glass-card page-hero-card notifications-hero-card">
        <div className="notifications-hero-head">
          <div>
            <p className="eyebrow mb-2">Notifications Center</p>
            <h1 className="page-title mb-2">{headerTitle}</h1>
            <p className="section-copy mb-0">
              Track hiring activity, exports, requests, and system updates in one place.
            </p>
          </div>

          <div className="notifications-hero-actions">
            <button className="ghost-btn" disabled={busyId === 'all'} onClick={handleMarkAllRead} type="button">
              <CheckCheck size={16} />
              <span>Mark all as read</span>
            </button>
            <button className="ghost-btn" disabled={busyId === 'clear'} onClick={handleClearRead} type="button">
              <Trash2 size={16} />
              <span>Clear read</span>
            </button>
          </div>
        </div>
      </div>

      {isSuperAdmin ? (
        <div className="glass-card notifications-toolbar-card">
          <div className="saved-jobs-head">
            <div>
              <h5 className="section-title mb-1">Send Notification</h5>
              <p className="section-copy mb-0">Send updates to one user, all recruiters, all super admins, or all users.</p>
            </div>
          </div>

          {notice ? <div className={`inline-toast mt-3 ${notice.type === 'error' ? 'error' : 'success'}`}>{notice.message}</div> : null}

          <form className="mt-3" onSubmit={handleSendNotification}>
            <div className="row g-3">
              <div className="col-12 col-md-4">
                <label className="reference-label">Target</label>
                <select
                  className="form-select form-select-base"
                  value={composeForm.targetType}
                  onChange={(event) => setComposeForm((current) => ({
                    ...current,
                    targetType: event.target.value,
                    targetUserId: ''
                  }))}
                >
                  <option value="specific_user">Specific Recruiter/User</option>
                  <option value="all_recruiters">All Recruiters</option>
                  <option value="all_super_admins">All Super Admins</option>
                  <option value="all_users">All Users</option>
                </select>
              </div>

              {composeForm.targetType === 'specific_user' ? (
                <div className="col-12 col-md-8">
                  <label className="reference-label">Recipient</label>
                  <select
                    className="form-select form-select-base"
                    value={composeForm.targetUserId}
                    onChange={(event) => setComposeForm((current) => ({
                      ...current,
                      targetUserId: event.target.value
                    }))}
                  >
                    <option value="">Select recipient</option>
                    {recipients.map((recipient) => (
                      <option key={recipient.id} value={recipient.id}>
                        {recipient.name} ({recipient.role === 'super_admin' ? 'Super Admin' : 'Recruiter'})
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              <div className="col-12 col-md-6">
                <label className="reference-label">Title</label>
                <input
                  className="form-control form-input"
                  value={composeForm.title}
                  onChange={(event) => setComposeForm((current) => ({
                    ...current,
                    title: event.target.value
                  }))}
                />
              </div>

              <div className="col-12">
                <label className="reference-label">Message</label>
                <textarea
                  className="form-control form-textarea"
                  rows="4"
                  value={composeForm.message}
                  onChange={(event) => setComposeForm((current) => ({
                    ...current,
                    message: event.target.value
                  }))}
                />
              </div>
            </div>

            <button className="dashboard-action-btn primary mt-3" disabled={sending} type="submit">
              <span>{sending ? 'Saving changes...' : 'Send Notification'}</span>
            </button>
          </form>
        </div>
      ) : null}

      <div className="glass-card notifications-toolbar-card">
        <div className="notifications-toolbar">
          <div className="notifications-filters">
            {FILTERS.map((filter) => (
              <button
                className={`filter-chip ${activeFilter === filter.key ? 'active' : ''}`}
                key={filter.key}
                onClick={() => setActiveFilter(filter.key)}
                type="button"
              >
                {filter.label}
              </button>
            ))}
          </div>

          <form className="notification-search" onSubmit={handleSearchSubmit}>
            <Search size={16} />
            <input
              placeholder="Search notifications"
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </form>
        </div>
      </div>

      <div className="notifications-page-list">
        {loading ? (
          <div className="glass-card empty-state-card">
            <p className="section-copy mb-0">Loading notifications...</p>
          </div>
        ) : notifications.length ? (
          notifications.map((item) => {
            const Icon = getNotificationIcon(item.type);

            return (
              <article
                className={`notification-card ${item.is_read ? 'is-read' : 'is-unread'}`}
                key={item.id}
              >
                <div className="notification-card-icon">
                  <Icon size={18} />
                </div>

                <div className="notification-card-body">
                  <div className="notification-card-head">
                    <div>
                      <h3>{item.title}</h3>
                      <p>{item.message}</p>
                    </div>
                    <div className="notification-meta">
                      <span className={`badge ${item.is_read ? 'badge-neutral' : 'badge-info'}`}>
                        {item.is_read ? 'Read' : 'Unread'}
                      </span>
                      <time>{formatNotificationTime(item.created_at)}</time>
                    </div>
                  </div>

                  <div className="notification-card-actions">
                    {!item.is_read ? (
                      <button
                        className="ghost-btn"
                        disabled={busyId === item.id}
                        onClick={() => handleMarkSingleRead(item.id)}
                        type="button"
                      >
                        <CheckCheck size={15} />
                        <span>Mark read</span>
                      </button>
                    ) : null}
                    <button
                      className="ghost-btn danger"
                      disabled={busyId === item.id}
                      onClick={() => handleDelete(item.id)}
                      type="button"
                    >
                      <Trash2 size={15} />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })
        ) : (
          <div className="glass-card empty-state-card">
            <p className="section-copy mb-0">No notifications found for the selected filter.</p>
          </div>
        )}
      </div>
    </section>
  );
}
