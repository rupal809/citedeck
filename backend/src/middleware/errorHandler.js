export function errorHandler(err, _req, res, _next) {
  if (err?.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: 'Uploaded file exceeds the allowed size limit.' });
    }
    return res.status(400).json({ error: err.message || 'File upload failed.' });
  }

  if (err?.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid resource ID format.' });
  }

  if (err?.name === 'ValidationError') {
    const messages = Object.values(err.errors || {}).map((e) => e.message);
    return res.status(400).json({ error: messages.join(' ') || 'Validation failed.' });
  }

  if (err?.code === 11000) {
    return res.status(409).json({ error: 'A record with those unique details already exists.' });
  }

  const status = err.status || err.statusCode || 500;
  if (status >= 500) {
    console.error('[CiteDeck Error]', err);
  }
  return res.status(status).json({
    error: status >= 500 ? 'Something went wrong on the server.' : err.message,
  });
}

export function notFoundHandler(_req, res) {
  res.status(404).json({ error: 'API endpoint not found.' });
}
