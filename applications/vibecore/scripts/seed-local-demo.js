'use strict';

require('dotenv').config();
const bcrypt = require('bcryptjs');
const { createHash } = require('node:crypto');
const assert = require('node:assert/strict');
const db = require('../models');
const { Op } = db.Sequelize;

const accounts = [
  ['vincent@owner.com', 'vincent', 'Vincent', 'Admin'],
  ['admin@mail.com', 'admin_mail', 'Admin', 'Admin'],
  ['tests@mail.com', 'tests', 'Tests Admin', 'Admin'],
  ['dino@mail.com', 'dino', 'Dino', 'Member'],
  ['dina@mail.com', 'dina', 'Dina', 'Member'],
  ['librarian@vibedesk.app', 'librarian', 'Librarian Sarah', 'Librarian'],
];
const bookTitles = ['Filosofi Teras', 'Atomic Habits', 'Laut Bercerita', 'Sapiens: Riwayat Singkat Umat Manusia', 'The Midnight Library', 'Meditations'];

async function seed() {
  const config = db.sequelize.config;
  assert(process.env.NODE_ENV !== 'production', 'Seed demo tidak boleh dijalankan dalam mode production.');
  assert(['localhost', '127.0.0.1', '::1'].includes(config.host) && Number(config.port) === 1000 && config.database === 'readvibe', 'Seed ini hanya untuk database readvibe di localhost:1000.');
  db.sequelize.options.logging = false;

  return db.sequelize.transaction(async (transaction) => {
    const options = { transaction };
    const books = [];
    for (const title of bookTitles) {
      const book = await db.book.findOne({ where: { title }, ...options });
      assert(book, `Buku ${title} belum tersedia. Jalankan db:migrate dan db:seed:all terlebih dahulu.`);
      books.push(book);
    }

    const users = [];
    for (const [email, username, fullname, role] of accounts) {
      const matches = await db.user.findAll({ where: db.Sequelize.where(db.Sequelize.fn('lower', db.Sequelize.col('email')), email), lock: transaction.LOCK.UPDATE, ...options });
      assert(matches.length <= 1, `Email duplikat: ${email}`);
      let user = matches[0];
      if (!user) {
        let candidate = username;
        for (let suffix = 2; await db.user.findOne({ where: { username: candidate }, ...options }); suffix++) candidate = `${username}_${suffix}`;
        const profile = await db.profile.create({ fullname }, options);
        user = await db.user.create({ email, username: candidate, password: await bcrypt.hash('123', 10), role, status: 'Active', profileId: profile.id }, options);
      } else {
        const updates = { email, role, status: 'Active' };
        const passwordMatches = await bcrypt.compare('123', user.password);
        if (!passwordMatches) updates.password = await bcrypt.hash('123', 10);
        if (!passwordMatches || user.role !== role) updates.tokenVersion = (user.tokenVersion || 0) + 1;
        if (!user.profileId || !await db.profile.findByPk(user.profileId, options)) {
          updates.profileId = (await db.profile.create({ fullname }, options)).id;
        }
        await user.update(updates, options);
      }
      users.push(user);
    }

    const [vincent, , , dino, dina] = users;
    const removed = await db.user.findAll({ where: { id: { [Op.notIn]: users.map(user => user.id) } }, ...options });
    const removedIds = removed.map(user => user.id);
    if (removedIds.length) {
      for (const model of [db.book, db.author, db.genre]) {
        await model.update({ userId: vincent.id }, { where: { userId: { [Op.in]: removedIds } }, ...options });
      }
      await db.application_setting.update({ updatedBy: vincent.id }, { where: { updatedBy: { [Op.in]: removedIds } }, ...options });
      await db.reading_activity.update({ moderatedBy: vincent.id }, { where: { moderatedBy: { [Op.in]: removedIds } }, ...options });
      // PostgreSQL cascades private reading, wishlist and reset records of deleted users.
      await db.user.destroy({ where: { id: { [Op.in]: removedIds } }, ...options });
    }
    await db.sequelize.query('DELETE FROM profiles p WHERE NOT EXISTS (SELECT 1 FROM users u WHERE u."profileId" = p.id) AND NOT EXISTS (SELECT 1 FROM authors a WHERE a."profileId" = p.id)', options);

    const wishlistRows = [
      [dino, books[1], 'High', 'Public', 'Ingin membangun kebiasaan membaca setiap pagi.'],
      [dino, books[5], 'Low', 'Private', 'Disimpan untuk bacaan refleksi akhir pekan.'],
      [dina, books[3], 'Medium', 'Public', 'Ingin mengenal sejarah manusia dari sudut pandang baru.'],
      [dina, books[4], 'High', 'Private', 'Pilihan novel untuk waktu santai berikutnya.'],
    ];
    for (const [user, book, priority, visibility, reason] of wishlistRows) {
      await db.wishlist.findOrCreate({ where: { userId: user.id, bookId: book.id }, defaults: { priority, visibility, reason }, ...options });
    }

    const finished = (book, rating, reviewTitle, publicReview) => ({ status: 'Finished', currentPage: book.page, startDate: new Date('2026-11-01'), finishDate: new Date('2026-11-15'), rating, reviewTitle, publicReview, reviewVisibility: 'Public', moderationStatus: 'Approved', privateNote: 'Catatan demo untuk menguji jurnal membaca.' });
    const readingRows = [
      [dino, books[0], finished(books[0], 5, 'Membaca dengan lebih tenang', 'Penjelasannya mudah diikuti dan membantu saya merefleksikan kebiasaan sehari-hari.')],
      [dino, books[4], { status: 'Reading', currentPage: 96, startDate: new Date('2026-12-01'), privateNote: 'Lanjutkan membaca bab berikutnya akhir pekan ini.' }],
      [dino, books[3], { status: 'Want to Read', currentPage: 0 }],
      [dina, books[2], finished(books[2], 4, 'Cerita yang membekas', 'Alurnya membuat saya ingin terus membaca. Cocok untuk bahan diskusi bersama teman.')],
      [dina, books[1], { status: 'Reading', currentPage: 64, startDate: new Date('2026-12-02'), privateNote: 'Coba terapkan satu kebiasaan kecil minggu ini.' }],
      [dina, books[5], finished(books[5], 5, 'Teman refleksi', 'Saya menikmati membacanya perlahan sambil mencatat bagian yang relevan dengan keseharian.')],
    ];
    for (const [user, book, defaults] of readingRows) {
      await db.reading_activity.findOrCreate({ where: { userId: user.id, bookId: book.id }, defaults, ...options });
    }

    await db.editorial_pick.findOrCreate({ where: { bookId: books[1].id }, defaults: { tagline: 'Langkah kecil untuk kebiasaan baru', curatorNotes: 'Pilihan demo untuk pembaca yang ingin membangun rutinitas.', curationWeight: 85, isActive: true }, ...options });
    await db.application_setting.findOrCreate({ where: { id: 'backoffice' }, defaults: { updatedBy: vincent.id, value: { curationWeightBonus: 0.15, moodMatchBaseScore: 0.7, minMatchScoreThreshold: 0.3, enableGeminiExplanations: false, googleBooksEnabled: true } }, ...options });

    // Historical fixtures are expired; none can reset an account password.
    for (const [index, user] of [vincent, dino, dina].entries()) {
      const tokenHash = createHash('sha256').update(`readvibe-local-expired-reset-${index}`).digest('hex');
      await db.password_reset_token.findOrCreate({ where: { tokenHash }, defaults: { userId: user.id, expiresAt: new Date('2026-11-01'), usedAt: index === 0 ? null : new Date('2026-10-31') }, ...options });
    }

    assert.equal(await db.user.count(options), accounts.length);
    for (const user of users) assert(await bcrypt.compare('123', user.password));
    const counts = {};
    for (const model of [db.user, db.profile, db.author, db.genre, db.book, db.mood_tag, db.book_mood, db.editorial_pick, db.wishlist, db.reading_activity, db.password_reset_token]) {
      counts[model.getTableName()] = await model.count(options);
      assert(counts[model.getTableName()] >= 3, `${model.getTableName()} belum berisi minimal 3 baris.`);
    }
    counts.application_settings = await db.application_setting.count(options);
    return { removedUsers: removed.map(user => user.email), users: users.map(({ email, role }) => ({ email, role })), counts };
  });
}

seed().then(result => console.log(JSON.stringify(result, null, 2))).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
}).finally(() => db.sequelize.close());
