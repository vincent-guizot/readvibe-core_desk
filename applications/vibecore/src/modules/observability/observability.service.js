import db from '../../../models';
import { ENV } from '../../config/env';

export class ObservabilityService {
  static async health() {
    let dbConnected = false;
    try {
      await db.sequelize.authenticate();
      dbConnected = true;
    } catch {
      dbConnected = false;
    }
    return {
      status: dbConnected ? 'UP' : 'DOWN',
      service: 'VibeCore API',
      db: dbConnected ? 'CONNECTED' : 'DISCONNECTED',
      provider: ENV.DB_PROVIDER,
      environment: ENV.NODE_ENV,
      timestamp: new Date().toISOString(),
    };
  }

  static version() {
    return {
      service: 'VibeCore API',
      version: '1.0.0',
      node: process.version,
      environment: ENV.NODE_ENV,
    };
  }

  static publicInfo() {
    return {
      service: 'VibeCore API',
      version: '1.0.0',
      docs: '/api/docs',
      openapi: '/api/openapi.json',
      originsAllowed: ENV.CORS_ORIGIN,
    };
  }

  static async monitoring() {
    const health = await this.health();
    const memory = process.memoryUsage();
    const [books, authors, members, reviews] = health.db === 'CONNECTED'
      ? await Promise.all([
          db.book.count(),
          db.author.count(),
          db.user.count({ where: { role: 'Member' } }),
          db.reading_activity.count({ where: { publicReview: { [db.Sequelize.Op.ne]: null } } }),
        ])
      : [0, 0, 0, 0];

    return {
      ...health,
      uptimeSeconds: Math.floor(process.uptime()),
      memoryMb: {
        rss: Math.round(memory.rss / 1024 / 1024),
        heapUsed: Math.round(memory.heapUsed / 1024 / 1024),
        heapTotal: Math.round(memory.heapTotal / 1024 / 1024),
      },
      counts: { books, authors, members, reviews },
    };
  }

  static async activities() {
    const [books, members, readings, wishlists] = await Promise.all([
      db.book.findAll({
        attributes: ['id', 'title', 'createdAt'],
        order: [['createdAt', 'DESC']],
        limit: 5,
      }),
      db.user.findAll({
        attributes: ['id', 'role', 'createdAt'],
        where: { role: 'Member' },
        order: [['createdAt', 'DESC']],
        limit: 5,
      }),
      db.reading_activity.findAll({
        attributes: ['id', 'status', 'updatedAt'],
        order: [['updatedAt', 'DESC']],
        limit: 5,
      }),
      db.wishlist.findAll({
        attributes: ['id', 'priority', 'createdAt'],
        order: [['createdAt', 'DESC']],
        limit: 5,
      }),
    ]);

    const feed = [
      ...books.map((b) => ({
        id: `book_${b.id}`,
        type: 'BOOK_CREATED',
        summary: `Book cataloged: ${b.title}`,
        createdAt: b.createdAt,
      })),
      ...members.map((m) => ({
        id: `user_${m.id}`,
        type: 'MEMBER_REGISTERED',
        summary: `New ${m.role} account registered`,
        createdAt: m.createdAt,
      })),
      ...readings.map((r) => ({
        id: `reading_${r.id}`,
        type: 'READING_ACTIVITY',
        summary: `Reading activity status: ${r.status}`,
        createdAt: r.updatedAt,
      })),
      ...wishlists.map((w) => ({
        id: `wishlist_${w.id}`,
        type: 'WISHLIST_ADDED',
        summary: `Wishlist entry created (${w.priority})`,
        createdAt: w.createdAt,
      })),
    ];

    return feed
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 30);
  }
}
