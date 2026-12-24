import { Router } from 'express';
import { ApiResponse } from '../utils/api-response';
import { ENV } from '../config/env';
import observabilityRoutes from '../modules/observability/observability.routes';
import authRoutes from '../modules/auth/auth.routes';
import bookRoutes from '../modules/books/book.routes';
import recommendationRoutes from '../modules/recommendations/recommendation.routes';
import readingRoutes from '../modules/reading/reading.routes';
import wishlistRoutes from '../modules/wishlists/wishlist.routes';
import reviewRoutes from '../modules/reviews/review.routes';
import moodRoutes from '../modules/moods/mood.routes';
import editorialRoutes from '../modules/editorial/editorial.routes';
import authorRoutes from '../modules/authors/author.routes';
import categoryRoutes from '../modules/categories/category.routes';
import memberRoutes from '../modules/members/member.routes';
import moderationRoutes from '../modules/moderation/moderation.routes';
import analyticsRoutes from '../modules/analytics/analytics.routes';
import staffRoutes from '../modules/staff/staff.routes';
import settingsRoutes from '../modules/settings/settings.routes';
import googleBooksRoutes from '../integrations/google-books/google-books.routes';

const router = Router();

// Base status check (6-key envelope)
router.get('/api', (_req, res) => {
  return ApiResponse.success(res, {
    status: 'online',
    service: 'VibeCore API',
    version: '1.0.0',
    docs: '/api/docs',
    openapi: '/api/openapi.json',
    originsAllowed: ENV.CORS_ORIGIN,
    port: ENV.PORT,
  }, 'VibeCore API is online.');
});

// Observability routes (/api/health, /api/version, /api/public, /api/monitoring, /api/activities)
router.use('/api', observabilityRoutes);

// Module routes
router.use('/api/auth', authRoutes);
router.use('/api/books', bookRoutes);
router.use('/api/recommendations', recommendationRoutes);
router.use('/api/ai', recommendationRoutes); // Alias
router.use('/api/reading', readingRoutes);
router.use('/api/reading-activities', readingRoutes); // Alias
router.use('/api/wishlists', wishlistRoutes);
router.use('/api/wishlist', wishlistRoutes); // Alias
router.use('/api/reviews', reviewRoutes);
router.use('/api/moods', moodRoutes);
router.use('/api/editorial', editorialRoutes);
router.use('/api/editorial-picks', editorialRoutes); // Alias
router.use('/api/authors', authorRoutes);
router.use('/api/categories', categoryRoutes);
router.use('/api/genres', categoryRoutes); // Alias
router.use('/api/members', memberRoutes);
router.use('/api/users', memberRoutes); // Alias
router.use('/api/moderation', moderationRoutes);
router.use('/api/analytics', analyticsRoutes);
router.use('/api/staff', staffRoutes);
router.use('/api/settings', settingsRoutes);
router.use('/api/integrations/google-books', googleBooksRoutes);

export default router;
