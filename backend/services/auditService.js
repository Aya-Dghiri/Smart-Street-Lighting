const AuditLog = require("../models/AuditLog");

async function recordAudit(req, data) {
  try {
    const user = req && req.user ? req.user : {};

    await AuditLog.create({
      actorId: data.actorId || user.userId || null,
      actorEmail: data.actorEmail || user.email || null,
      actorRole: data.actorRole || user.role || null,

      action: data.action,
      resourceType: data.resourceType,
      resourceId: data.resourceId || null,

      details: data.details || {},
      outcome: data.outcome || "SUCCESS",

      ipAddress: req
        ? req.ip || req.socket?.remoteAddress || null
        : null,

      userAgent: req
        ? req.get("user-agent") || null
        : null
    });
  } catch (error) {
    console.error("Audit logging error:", error.message);
  }
}

module.exports = { recordAudit };