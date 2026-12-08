class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    Object.assign(this, { status, code, details });
  }
}
const notFound = () => new AppError(404, 'notFound', 'Record not found');
const conflict = (message) => new AppError(409, 'conflict', message);
module.exports = { AppError, notFound, conflict };
