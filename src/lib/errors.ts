export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}
export const badRequest = (m: string, d?: unknown) => new AppError(400, "INPUT_TIDAK_VALID", m, d);
export const unauthorized = (m = "Silakan masuk terlebih dahulu.") => new AppError(401, "BELUM_LOGIN", m);
export const forbidden = (m = "Anda tidak memiliki izin untuk tindakan ini.") => new AppError(403, "TIDAK_BERIZIN", m);
export const notFound = (what = "Data") => new AppError(404, "TIDAK_DITEMUKAN", `${what} tidak ditemukan.`);
export const conflict = (code: string, m: string, d?: unknown) => new AppError(409, code, m, d);
export const unprocessable = (code: string, m: string) => new AppError(422, code, m);
