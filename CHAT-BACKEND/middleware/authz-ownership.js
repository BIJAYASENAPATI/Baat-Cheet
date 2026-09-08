/**
 * Ownership middleware — defense-in-depth.
 *
 * Ensures the route parameter matches the authenticated user,
 * preventing one user from acting on another user's resource.
 *
 * Usage:
 *   router.put("/user/:id", authN, ownerOnly("id"), handler);
 */

const ownerOnly = (paramName = "id") => (req, res, next) => {
  const paramValue = req.params[paramName];

  if (!paramValue) {
    return res.status(400).json({ error: `Missing route parameter: ${paramName}` });
  }

  if (paramValue !== req.user.phone_number) {
    return res.status(403).json({ error: "You can only access your own resource" });
  }

  next();
};

module.exports = ownerOnly;
