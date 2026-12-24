import express from 'express';
import swaggerUi from 'swagger-ui-express';
import { requestId } from './middlewares/request-id';
import { corsMiddleware } from './config/cors';
import { rateLimit } from './middlewares/rate-limit';
import { notFound } from './middlewares/not-found';
import { errorHandler } from './middlewares/error-handler';
import { ApiResponse } from './utils/api-response';
import { ENV } from './config/env';
import { buildOpenApiDocument } from './docs/openapi';
import routes from './routes';

const app = express();
const openApiDoc = buildOpenApiDocument();

// Global Middlewares
app.use(requestId);
app.use(corsMiddleware);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(rateLimit(500, 60 * 1000)); // 500 requests per minute

// Root info (6-key envelope)
app.get('/', (_req, res) => {
  return ApiResponse.success(res, {
    service: 'VibeCore API',
    status: 'online',
    docs: '/api/docs',
    openapi: '/api/openapi.json',
    originsAllowed: ENV.CORS_ORIGIN,
    port: ENV.PORT,
  }, 'VibeCore API is online.');
});

// Swagger / OpenAPI
app.get('/api/openapi.json', (_req, res) => res.json(openApiDoc));
app.get('/api/docs.json', (_req, res) => res.json(openApiDoc));
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiDoc, { customSiteTitle: 'VibeCore API Docs' }));

// Mount Routes
app.use(routes);

// 404 & Error Handling
app.use(notFound);
app.use(errorHandler);

export default app;
