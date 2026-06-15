const pool = require('../config/db');

function mapJobRoute(userRole) {
  return userRole === 'super_admin' ? '/super-admin/jobs' : '/admin/jobs';
}

function mapProfileRoute(userRole, id) {
  return userRole === 'super_admin' ? `/super-admin/candidates/${id}` : `/admin/profiles/${id}`;
}

exports.globalSearch = async (req, res) => {
  try {
    const query = req.query.q?.trim() || '';

    if (query.length < 2) {
      return res.json({
        query,
        results: {
          jobs: [],
          profiles: [],
          users: [],
          helpRequests: []
        }
      });
    }

    const normalizedQuery = `%${query}%`;
    const isSuperAdmin = req.user.role === 'super_admin';
    const jobsWhere = isSuperAdmin
      ? `(creator.role = 'admin' OR creator.id = $1)`
      : 'j.admin_id = $1';

    const jobsPromise = pool.query(
      `SELECT
         j.id,
         j.job_title,
         COALESCE(NULLIF(TRIM(j.job_role), ''), 'General') AS job_role,
         j.location,
         j.status,
         creator.name AS admin_name
       FROM jobs j
       LEFT JOIN admins creator ON creator.id = j.admin_id
       WHERE ${jobsWhere}
         AND (
           j.job_title ILIKE $2
           OR COALESCE(NULLIF(TRIM(j.job_role), ''), 'General') ILIKE $2
           OR COALESCE(j.location, '') ILIKE $2
           OR COALESCE(creator.name, '') ILIKE $2
         )
       ORDER BY j.updated_at DESC, j.id DESC
       LIMIT 6`,
      [req.user.id, normalizedQuery]
    );

    const profilesPromise = pool.query(
      `SELECT
         c.id,
         c.full_name,
         c.job_title,
         c.status,
         COALESCE(a.name, '') AS admin_name
       FROM candidates c
       LEFT JOIN admins a ON a.id = c.admin_id
       WHERE ${isSuperAdmin ? '1=1' : 'c.admin_id = $1'}
         AND (
           c.full_name ILIKE $${isSuperAdmin ? 1 : 2}
           OR COALESCE(c.job_title, '') ILIKE $${isSuperAdmin ? 1 : 2}
           OR COALESCE(a.name, '') ILIKE $${isSuperAdmin ? 1 : 2}
           OR COALESCE(c.phone, '') ILIKE $${isSuperAdmin ? 1 : 2}
         )
       ORDER BY c.created_at DESC, c.id DESC
       LIMIT 6`,
      isSuperAdmin ? [normalizedQuery] : [req.user.id, normalizedQuery]
    );

    const usersPromise = isSuperAdmin
      ? pool.query(
        `SELECT
           id,
           name,
           email,
           phone,
           role,
           status
         FROM admins
         WHERE
           name ILIKE $1
           OR COALESCE(email, '') ILIKE $1
           OR phone ILIKE $1
           OR role ILIKE $1
         ORDER BY
           CASE WHEN role = 'super_admin' THEN 0 ELSE 1 END,
           name ASC
         LIMIT 6`,
        [normalizedQuery]
      )
      : Promise.resolve({ rows: [] });

    const helpRequestsPromise = isSuperAdmin
      ? pool.query(
        `SELECT
           hr.id,
           hr.subject,
           hr.request_type,
           hr.status,
           COALESCE(hr.requester_name, a.name, 'Recruiter') AS requester_name
         FROM help_requests hr
         LEFT JOIN admins a ON a.id = hr.admin_id
         WHERE
           hr.subject ILIKE $1
           OR hr.message ILIKE $1
           OR COALESCE(hr.requester_name, '') ILIKE $1
           OR COALESCE(a.name, '') ILIKE $1
         ORDER BY hr.created_at DESC, hr.id DESC
         LIMIT 6`,
        [normalizedQuery]
      )
      : Promise.resolve({ rows: [] });

    const [jobsResult, profilesResult, usersResult, helpRequestsResult] = await Promise.all([
      jobsPromise,
      profilesPromise,
      usersPromise,
      helpRequestsPromise
    ]);

    res.json({
      query,
      results: {
        jobs: jobsResult.rows.map((job) => ({
          id: job.id,
          title: job.job_title,
          subtitle: `${job.job_role || 'General'} - ${job.location || 'No location'}`,
          meta: job.admin_name || '',
          route: mapJobRoute(req.user.role)
        })),
        profiles: profilesResult.rows.map((profile) => ({
          id: profile.id,
          title: profile.full_name,
          subtitle: `${profile.job_title || 'No job title'} - ${profile.status || 'New'}`,
          meta: profile.admin_name || '',
          route: mapProfileRoute(req.user.role, profile.id)
        })),
        users: usersResult.rows.map((user) => ({
          id: user.id,
          title: user.name,
          subtitle: `${user.role === 'super_admin' ? 'Super Admin' : 'Recruiter'} - ${user.status}`,
          meta: user.phone || user.email || '',
          route: '/super-admin/admins'
        })),
        helpRequests: helpRequestsResult.rows.map((request) => ({
          id: request.id,
          title: request.subject,
          subtitle: `${request.request_type} - ${request.status}`,
          meta: request.requester_name || '',
          route: '/help-center'
        }))
      }
    });
  } catch (error) {
    console.error('globalSearch error:', error);
    res.status(500).json({ error: 'Failed to search workspace data' });
  }
};
