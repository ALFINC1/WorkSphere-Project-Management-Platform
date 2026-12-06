export const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse({ body: req.body, params: req.params, query: req.query });
  if (!result.success) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: result.error.issues.map((issue) => ({
        field: issue.path.filter((part) => part !== 'body').join('.') || 'request',
        message: issue.message
      }))
    });
  }
  req.body = result.data.body ?? req.body;
  next();
};
