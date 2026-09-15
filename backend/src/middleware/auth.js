const jwt = require("jsonwebtoken");
const prisma = require("../prisma");

// Feature areas that can be individually granted to district_team / state_team.
const PERMISSION_KEYS = [
  "members",
  "users-list",
  "sahyog",
  "sahyog-list",
  "kanyadan",
  "messages",
  "gallery",
  "payments",
  "newsletter",
  "locations",
  "campaigns"
];

function getTokenFromHeader(req) {
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ")) return header.slice(7);
  return null;
}

/** Attaches req.user if a valid token is present; does not reject otherwise. */
function attachUser(req, _res, next) {
  const token = getTokenFromHeader(req);
  if (token) {
    try {
      req.user = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      req.user = null;
    }
  }
  next();
}

/** Rejects the request if there's no valid, signed-in user. */
function requireAuth(req, res, next) {
  const token = getTokenFromHeader(req);
  if (!token) return res.status(401).json({ error: "Unauthorized" });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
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
      if (admin && Array.isArray(admin.permissions) && admin.permissions.includes(key)) {
        return next();
      }
      return res.status(403).json({ error: "You don't have permission to manage this section." });
    } catch {
      return res.status(500).json({ error: "Permission check failed" });
    }
  };
}

module.exports = { attachUser, requireAuth, requireRole, requirePermission, PERMISSION_KEYS };
