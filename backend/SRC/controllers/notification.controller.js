const pool = require('../config/db');
const {
  NOTIFICATION_TYPES,
  buildNotificationsQuery,
  buildScopeClause,
  createNotificationsForUsers
} = require('../services/notification.service');

function buildScopedNotificationByIdClause(user, notificationId) {
  const { clause, values } = buildScopeClause(user);
  values.push(Number.parseInt(notificationId, 10));

  return {
    whereClause: `${clause} AND n.id = $${values.length}`,
    values
  };
}

exports.getNotifications = async (req, res) => {
  try {
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit || '50', 10), 1), 100);
    const offset = Math.max(Number.parseInt(req.query.offset || '0', 10), 0);
    const { whereClause, values } = buildNotificationsQuery(req.user, {
      status: req.query.status,
      category: req.query.category,
      search: req.query.search
    });

    const dataResult = await pool.query(
      `SELECT
         n.*,
         actor.name AS actor_name
       FROM notifications n
       LEFT JOIN admins actor ON actor.id = n.actor_id
       WHERE ${whereClause}
       ORDER BY n.created_at DESC, n.id DESC
       LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, limit, offset]
    );

    const countResult = await pool.query(
      `SELECT COUNT(*)::int AS total
       FROM notifications n
       WHERE ${whereClause}`,
      values
    );

    res.json({
      data: dataResult.rows,
      total: countResult.rows[0]?.total || 0
    });
  } catch (error) {
    console.error('getNotifications error:', error);
    res.status(500).json({ error: 'Failed to load notifications' });
  }
};

exports.getUnreadCount = async (req, res) => {
  try {
    const { whereClause, values } = buildNotificationsQuery(req.user, { status: 'unread' });
    const result = await pool.query(
      `SELECT COUNT(*)::int AS unread_count
       FROM notifications n
       WHERE ${whereClause}`,
      values
    );

    res.json({ unreadCount: result.rows[0]?.unread_count || 0 });
  } catch (error) {
    console.error('getUnreadCount error:', error);
    res.status(500).json({ error: 'Failed to load unread count' });
  }
};

exports.markNotificationRead = async (req, res) => {
  try {
    const scope = buildScopedNotificationByIdClause(req.user, req.params.id);

    const result = await pool.query(
      `UPDATE notifications
       SET is_read = true,
           updated_at = CURRENT_TIMESTAMP
       WHERE id IN (
         SELECT n.id
         FROM notifications n
         WHERE ${scope.whereClause}
       )
       RETURNING *`,
      scope.values
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Notification not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('markNotificationRead error:', error);
    res.status(500).json({ error: 'Failed to update notification' });
  }
};

exports.markAllNotificationsRead = async (req, res) => {
  try {
    const scope = buildScopeClause(req.user);

    await pool.query(
      `UPDATE notifications
       SET is_read = true,
           updated_at = CURRENT_TIMESTAMP
       WHERE id IN (
         SELECT n.id
         FROM notifications n
         WHERE ${scope.clause}
       )`,
      scope.values
    );

    res.json({ success: true });
  } catch (error) {
    console.error('markAllNotificationsRead error:', error);
    res.status(500).json({ error: 'Failed to mark notifications as read' });
  }
};

exports.deleteNotification = async (req, res) => {
  try {
    const scope = buildScopedNotificationByIdClause(req.user, req.params.id);

    const result = await pool.query(
      `DELETE FROM notifications
       WHERE id IN (
         SELECT n.id
         FROM notifications n
         WHERE ${scope.whereClause}
       )
       RETURNING id`,
      scope.values
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Notification not found' });
    }

    res.json({ success: true });
  } catch (error) {
    console.error('deleteNotification error:', error);
    res.status(500).json({ error: 'Failed to delete notification' });
  }
};

exports.clearReadNotifications = async (req, res) => {
  try {
    const scope = buildScopeClause(req.user);

    await pool.query(
      `DELETE FROM notifications
       WHERE id IN (
         SELECT n.id
         FROM notifications n
         WHERE ${scope.clause}
           AND n.is_read = true
       )`,
      scope.values
    );

    res.json({ success: true });
  } catch (error) {
    console.error('clearReadNotifications error:', error);
    res.status(500).json({ error: 'Failed to clear read notifications' });
  }
};

exports.getNotificationRecipients = async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name, email, phone, role, status
       FROM admins
       WHERE status = 'active'
       ORDER BY
         CASE WHEN role = 'super_admin' THEN 0 ELSE 1 END,
         name ASC,
         id ASC`
    );

    res.json(result.rows);
  } catch (error) {
    console.error('getNotificationRecipients error:', error);
    res.status(500).json({ error: 'Failed to load notification recipients' });
  }
};

exports.sendNotification = async (req, res) => {
  try {
    if (req.user.role !== 'super_admin') {
      return res.status(403).json({ error: 'Only super admins can send notifications' });
    }

    const title = req.body.title?.trim() || '';
    const message = req.body.message?.trim() || '';
    const targetType = req.body.targetType?.trim() || '';
    const targetUserId = Number.parseInt(req.body.targetUserId, 10);

    if (!title || !message) {
      return res.status(400).json({ error: 'Title and message are required' });
    }

    let recipientsResult;
    let roleScope = 'SUPER_ADMIN';

    if (targetType === 'specific_user') {
      if (!Number.isInteger(targetUserId)) {
        return res.status(400).json({ error: 'A valid recipient is required' });
      }

      recipientsResult = await pool.query(
        `SELECT id, role
         FROM admins
         WHERE id = $1
           AND status = 'active'
         LIMIT 1`,
        [targetUserId]
      );

      if (!recipientsResult.rows[0]) {
        return res.status(404).json({ error: 'Recipient not found' });
      }

      roleScope = recipientsResult.rows[0].role === 'super_admin' ? 'SUPER_ADMIN' : 'ADMIN';
    } else if (targetType === 'all_recruiters') {
      recipientsResult = await pool.query(
        `SELECT id
         FROM admins
         WHERE role = 'admin'
           AND status = 'active'
         ORDER BY id ASC`
      );
      roleScope = 'ADMIN';
    } else if (targetType === 'all_super_admins') {
      recipientsResult = await pool.query(
        `SELECT id
         FROM admins
         WHERE role = 'super_admin'
           AND status = 'active'
         ORDER BY id ASC`
      );
      roleScope = 'SUPER_ADMIN';
    } else if (targetType === 'all_users') {
      recipientsResult = await pool.query(
        `SELECT id
         FROM admins
         WHERE status = 'active'
         ORDER BY id ASC`
      );
      roleScope = 'ADMIN';
    } else {
      return res.status(400).json({ error: 'Unsupported notification target' });
    }

    const recipientIds = (recipientsResult.rows || []).map((row) => row.id);

    if (!recipientIds.length) {
      return res.status(400).json({ error: 'No recipients available for the selected target' });
    }

    const notifications = await createNotificationsForUsers({
      actorId: req.user.id,
      title,
      message,
      type: NOTIFICATION_TYPES.SYSTEM,
      entityType: 'notification',
      userIds: recipientIds,
      roleScope
    });

    res.status(201).json({
      success: true,
      count: notifications.length
    });
  } catch (error) {
    console.error('sendNotification error:', error);
    res.status(500).json({ error: 'Failed to send notification' });
  }
};
