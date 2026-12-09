export const validateRecommendationQuery = (req) => {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) return 'Body rekomendasi harus berupa objek.';
  const { moodTags = [], queryText = '' } = req.body;
  if (!Array.isArray(moodTags) || moodTags.some((mood) => typeof mood !== 'string' || !mood.trim())) {
    return 'moodTags harus berupa daftar teks mood yang tidak kosong.';
  }
  if (typeof queryText !== 'string') return 'queryText harus berupa teks.';

  if ((!moodTags || moodTags.length === 0) && (!queryText || queryText.trim() === '')) {
    return 'Pilih setidaknya satu mood tag atau tuliskan suasana hatimu saat ini.';
  }

  return null;
};
