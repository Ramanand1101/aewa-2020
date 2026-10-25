const jwt = require("jsonwebtoken");
const prisma = require("../prisma");

// Feature areas that can be individually granted to district/division/state
// team admins — only ones whose API routes actually honour the permission.
// Messages, gallery, payments, newsletter and locations are super_admin-only
// on the server, so granting them used to show a team admin pages that just
// failed with 403; a key stored from back then is simply ignored.
const PERMISSION_KEYS = ["members", "users-list", "sahyog", "sahyog-list", "kanyadan", "campaigns"];

function getTokenFromHeader(req) {
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ")) return header.slice(7);
  return null;
}

// A token is valid for 30 days, but the role inside it is only a snapshot —
// the account's current role is re-read on every request, so a demoted or
// deleted account loses access straight away instead of when the token
// expires. Returns null for a bad token or a user who no longer exists.
async function userFromToken(token) {
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return null;
  }
  const current = await prisma.user.findUnique({ where: { id: payload.id }, select: { id: true, role: true } });
  return current ? { ...payload, role: current.role } : null;
}

/** Attaches req.user if a valid token is present; does not reject otherwise. */
async function attachUser(req, _res, next) {
  const token = getTokenFromHeader(req);
  try {
    if (token) req.user = await userFromToken(token);
    next();
  } catch (err) {
    next(err);
  }
}

/** Rejects the request if there's no valid, signed-in user. */
async function requireAuth(req, res, next) {
  const token = getTokenFromHeader(req);
  if (!token) return res.status(401).json({ error: "Unauthorized" });
  try {
    req.user = await userFromToken(token);
  } catch (err) {
    return next(err);
  }
  if (!req.user) return res.status(401).json({ error: "Invalid or expired token" });
  next();
}

/** Rejects unless req.user.role is one of the allowed roles. */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: "Unauthorized" });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: "Forbidden" });
    }
    next();
  };
}

/**
 * Rejects unless the signed-in admin may manage `key` (a PERMISSION_KEYS value).
 * super_admin always passes; district_team / state_team pass only if the key is
 * in their assigned `permissions`. Must run after requireAuth.
 */
function requirePermission(key) {
  return requireAnyPermission(key);
}

/** Like requirePermission, but any one of `keys` is enough. */
function requireAnyPermission(...keys) {
  return async (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: "Unauthorized" });
    if (req.user.role === "super_admin") return next();
    if (!["district_team","division_team","state_team"].includes(req.user.role)) {
      return res.status(403).json({ error: "Forbidden" });
    }
    try {
      const admin = await prisma.user.findUnique({
        where: { id: req.user.id },
        select: { permissions: true }
      });
      if (admin && Array.isArray(admin.permissions) && keys.some((k) => admin.permissions.includes(k))) {
        return next();
      }
      return res.status(403).json({ error: "You don't have permission to manage this section." });
    } catch {
      return res.status(500).json({ error: "Permission check failed" });
    }
  };
}

module.exports = { attachUser, requireAuth, requireRole, requirePermission, requireAnyPermission, PERMISSION_KEYS };
