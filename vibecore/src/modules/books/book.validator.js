import { validateBookMetadata } from './book.metadata';

const isNonNegativeInteger = (value) => Number.isInteger(Number(value)) && Number(value) >= 0;

const validateBookFields = (payload, { requireTitle }) => {
  const { title, stock, year, page, moodIds } = payload;
  if (requireTitle && (!title || typeof title !== 'string' || title.trim() === '')) {
    return 'Judul buku wajib diisi.';
  }
  if (!requireTitle && title !== undefined && (typeof title !== 'string' || title.trim() === '')) {
    return 'Judul buku tidak boleh kosong.';
  }
  if (stock !== undefined && !isNonNegativeInteger(stock)) return 'Stok buku harus berupa angka bulat nol atau lebih.';
  if (year !== undefined && !isNonNegativeInteger(year)) return 'Tahun terbit harus berupa angka bulat nol atau lebih.';
  if (page !== undefined && !isNonNegativeInteger(page)) return 'Jumlah halaman harus berupa angka bulat nol atau lebih.';
  if (moodIds !== undefined && (!Array.isArray(moodIds) || moodIds.some((id) =>
    !['number', 'string'].includes(typeof id) || !/^[1-9]\d*$/.test(String(id)) || Number(id) > 2147483647
  ) || new Set(moodIds.map(Number)).size !== moodIds.length)) return 'moodIds harus berupa daftar ID mood positif yang unik.';
  return validateBookMetadata(payload);
};

export const validateBookPayload = (req) => validateBookFields(req.body, { requireTitle: true });

export const validateBookUpdatePayload = (req) => validateBookFields(req.body, { requireTitle: false });
