const jwt = require('jsonwebtoken');

function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = payload;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

function verifyWebhookSecret(req, res, next) {
  const configuredSecret = process.env.AI_WEBHOOK_SECRET;
  if (!configuredSecret) {
    return next();
  }

  const provided = req.headers['x-webhook-secret'] || req.query.secret;
  if (!provided || provided !== configuredSecret) {
    return res.status(401).json({ error: 'Invalid webhook secret' });
  }
  next();
}

module.exports = {
  authenticateToken,
  verifyWebhookSecret,
};

