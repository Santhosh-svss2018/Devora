import { db } from './db.js';

/**
 * Shared repository access control helper used by both REST endpoints and Git Smart HTTP.
 *
 * @param {object} repo - Row from `repositories` table (`id`, `owner_id`, `visibility`).
 * @param {object|null} user - Authenticated user object (`id`, `username`) or null.
 * @param {'read'|'write'|'admin'} requiredRole
 * @returns {boolean}
 */
export function canAccessRepo(repo, user, requiredRole = 'read') {
  if (!repo) return false;

  // Owner always has full access (read / write / admin)
  if (user && Number(user.id) === Number(repo.owner_id)) {
    return true;
  }

  // Public repositories allow read access for everyone
  if (requiredRole === 'read' && repo.visibility === 'public') {
    return true;
  }

  // Unauthenticated users cannot access private repos or perform write/admin actions
  if (!user) return false;

  const collab = db
    .prepare('SELECT role FROM collaborators WHERE repo_id = ? AND user_id = ?')
    .get(repo.id, user.id);

  if (!collab) return false;

  if (requiredRole === 'read') return true;
  if (requiredRole === 'write') return collab.role === 'write' || collab.role === 'admin';
  if (requiredRole === 'admin') return collab.role === 'admin';
  return false;
}
