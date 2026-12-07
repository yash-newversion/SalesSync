function errorHandler(err, req, res, next) {
  console.error(err);

  if (err.code === '23505') {
    return res.status(409).json({
      error: 'A record with this unique value already exists.',
      detail: err.detail || undefined,
    });
  }

  if (err.code === '23503') {
    return res.status(400).json({
      error: 'Referenced record does not exist.',
    });
  }

  if (err.code === '23514') {
    return res.status(400).json({
      error: 'Invalid field value provided.',
      detail: err.detail || undefined,
    });
  }

  const status = err.status || 500;
  res.status(status).json({
    error: err.message || 'Internal server error',
  });
}

module.exports = errorHandler;

