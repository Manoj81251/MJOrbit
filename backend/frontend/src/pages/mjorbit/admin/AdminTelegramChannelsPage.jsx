import { Download, Pencil, Plus, Power, RefreshCcw, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';

import { createTelegramChannel, deleteTelegramChannel, getTelegramChannels, runTelegramChannelImport, updateTelegramChannel } from '../../../services/api';
import { downloadWorkbook } from '../../../services/exportExcel';

const initialForm = {
  channel_name: '',
  channel_link: '',
  source_type: 'telegram',
  status: 'active'
};

export default function AdminTelegramChannelsPage() {
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState('');

  const load = () => getTelegramChannels().then((response) => setRows(response.data || []));

  useEffect(() => {
    load().catch(() => setRows([]));
  }, []);

  return (
    <div className="dashboard-shell">
      <div className="dashboard-heading-row">
        <div>
          <div className="workspace-heading">Multiple Telegram Channels Supported</div>
          <p className="dashboard-page-copy mb-0">
            Add channels, control active status, run imports, and track imported, duplicate, and rejected counts per channel.
          </p>
        </div>
        <div className="dashboard-actions">
          <button className="dashboard-action-btn white" onClick={() => runTelegramChannelImport().then(load)} type="button">
            <RefreshCcw size={16} />
            <span>Run Import Now</span>
          </button>
          <button className="dashboard-action-btn primary" onClick={() => downloadWorkbook({ rows, sheetName: 'Telegram Channels', fileName: 'mjorbit-telegram-channels.xlsx' })} type="button">
            <Download size={16} />
            <span>Export Excel</span>
          </button>
        </div>
      </div>

      {message ? <div className="inline-toast success">{message}</div> : null}

      <div className="admin-panel-grid">
        <form className="reference-table-card d-grid gap-3" onSubmit={(event) => {
          event.preventDefault();
          const action = editingId ? updateTelegramChannel(editingId, form) : createTelegramChannel(form);
          action.then(() => {
            setEditingId(null);
            setForm(initialForm);
            setMessage(editingId ? 'Telegram channel updated successfully.' : 'Telegram channel created successfully.');
            load();
          });
        }}>
          <h5 className="section-title mb-0">{editingId ? 'Edit Channel' : 'Add Channel'}</h5>
          <input className="form-control form-input" placeholder="Channel Name" value={form.channel_name} onChange={(event) => setForm((current) => ({ ...current, channel_name: event.target.value }))} />
          <input className="form-control form-input" placeholder="Channel Username/Link" value={form.channel_link} onChange={(event) => setForm((current) => ({ ...current, channel_link: event.target.value }))} />
          <select className="form-select form-select-base" value={form.source_type} onChange={(event) => setForm((current) => ({ ...current, source_type: event.target.value }))}>
            <option value="telegram">Telegram</option>
            <option value="manual">Manual</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="slack">Slack</option>
          </select>
          <select className="form-select form-select-base" value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <button className="dashboard-action-btn primary justify-content-center" type="submit">
            <Plus size={16} />
            <span>{editingId ? 'Update Channel' : 'Add Channel'}</span>
          </button>
        </form>

        <div className="reference-table-card">
          <h5 className="section-title mb-3">Telegram Channels</h5>
          <div className="table-responsive">
            <table className="table reference-table align-middle mb-0">
              <thead>
                <tr>
                  <th>Channel Name</th>
                  <th>Channel Username/Link</th>
                  <th>Source Type</th>
                  <th>Status</th>
                  <th>Last Synced</th>
                  <th>Total Imported</th>
                  <th>Total Duplicates</th>
                  <th>Total Rejected</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.channel_name}</td>
                    <td>{row.channel_link}</td>
                    <td>{row.source_type}</td>
                    <td>{row.status}</td>
                    <td>{row.last_synced_at ? new Date(row.last_synced_at).toLocaleString() : '-'}</td>
                    <td>{row.total_imported || 0}</td>
                    <td>{row.total_duplicates || 0}</td>
                    <td>{row.total_rejected || 0}</td>
                    <td>
                      <div className="table-action-row">
                        <button className="table-icon-action" onClick={() => runTelegramChannelImport(row.id).then(() => {
                          setMessage('Telegram import status refreshed.');
                          load();
                        })} type="button"><RefreshCcw size={15} /></button>
                        <button className="table-icon-action edit" onClick={() => {
                          setEditingId(row.id);
                          setForm({
                            channel_name: row.channel_name || '',
                            channel_link: row.channel_link || '',
                            source_type: row.source_type || 'telegram',
                            status: row.status || 'active'
                          });
                        }} type="button"><Pencil size={15} /></button>
                        <button className="table-icon-action toggle" onClick={() => updateTelegramChannel(row.id, { ...row, status: row.status === 'active' ? 'inactive' : 'active' }).then(load)} type="button"><Power size={15} /></button>
                        <button className="table-icon-action delete" onClick={() => deleteTelegramChannel(row.id).then(load)} type="button"><Trash2 size={15} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!rows.length ? <tr><td className="text-center text-muted py-4" colSpan="9">No Telegram channels yet. Add a channel to track last fetched status and imported project counts.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
