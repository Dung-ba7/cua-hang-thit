// Kiểm tra dữ liệu vào bằng zod. Dữ liệu đã kiểm nằm ở req.valid.body / req.valid.query / req.valid.params.
//   router.post('/login', validate({ body: loginSchema }), handler)
export const validate = (schemas) => (req, res, next) => {
  req.valid = req.valid ?? {}
  for (const part of ['params', 'query', 'body']) {
    if (schemas[part]) req.valid[part] = schemas[part].parse(req[part] ?? {})
  }
  next()
}
