const errResp = (description, code, exampleMessage) => ({
  description,
  headers: { 'X-Request-Id': { schema: { type: 'string' } } },
  content: {
    'application/json': {
      schema: { $ref: '#/components/schemas/ErrorEnvelope' },
      example: {
        success: false,
        message: exampleMessage || description,
        data: null,
        meta: null,
        error: { code, details: [] },
        requestId: 'req_example',
      },
    },
  },
});

const okResp = (schemaRef, description = 'Operation completed successfully.', paginated = false) => ({
  description,
  headers: { 'X-Request-Id': { schema: { type: 'string' } } },
  content: {
    'application/json': {
      schema: {
        type: 'object',
        required: ['success', 'message', 'data', 'meta', 'error', 'requestId'],
        properties: {
          success: { type: 'boolean', const: true },
          message: { type: 'string' },
          data:
            schemaRef === 'Empty'
              ? { type: ['object', 'null'] }
              : paginated
                ? { type: 'array', items: { $ref: `#/components/schemas/${schemaRef}` } }
                : { $ref: `#/components/schemas/${schemaRef}` },
          meta: paginated
            ? {
                type: 'object',
                properties: { pagination: { $ref: '#/components/schemas/PaginationMeta' } },
              }
            : { type: 'null' },
          error: { type: 'null' },
          requestId: { type: 'string' },
        },
      },
    },
  },
});

const listResp = (schemaRef, description = 'List retrieved successfully.') => ({
  description,
  headers: { 'X-Request-Id': { schema: { type: 'string' } } },
  content: {
    'application/json': {
      schema: {
        type: 'object',
        required: ['success', 'message', 'data', 'meta', 'error', 'requestId'],
        properties: {
          success: { type: 'boolean', const: true },
          message: { type: 'string' },
          data: { type: 'array', items: { $ref: `#/components/schemas/${schemaRef}` } },
          meta: { type: ['object', 'null'] },
          error: { type: 'null' },
          requestId: { type: 'string' },
        },
      },
    },
  },
});

const idParam = (name = 'id', desc = 'Resource identifier') => ({
  name,
  in: 'path',
  required: true,
  description: desc,
  schema: { type: 'integer', minimum: 1 },
});

const strParam = (name, desc = 'String parameter') => ({
  name,
  in: 'path',
  required: true,
  description: desc,
  schema: { type: 'string' },
});

const pageQueryParams = [
  { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
  { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 } },
  { name: 'search', in: 'query', schema: { type: 'string' } },
];

const reqJson = (schema, example) => ({
  required: true,
  content: { 'application/json': { schema, ...(example ? { example } : {}) } },
});

const baseResponses = (codes = []) => {
  const map = {
    400: errResp('Validation or bad request error', 'VALIDATION_ERROR'),
    401: errResp('Authentication required or invalid token', 'UNAUTHORIZED'),
    403: errResp('Forbidden for current role', 'FORBIDDEN'),
    404: errResp('Resource not found', 'NOT_FOUND'),
    409: errResp('Resource conflict', 'CONFLICT'),
    422: errResp('Unprocessable business rule', 'INVALID_TRANSITION'),
    500: errResp('Internal server error', 'INTERNAL_SERVER_ERROR'),
  };
  return Object.fromEntries(codes.filter((c) => map[c]).map((c) => [String(c), map[c]]));
};

const op = (tag, summary, { auth = 'public', params, body, query, ok, status = 200, errors = [] } = {}) => {
  const security = auth === 'public' ? [] : [{ bearerAuth: [] }];
  const roleNote =
    auth === 'admin'
      ? 'Requires **Admin** role.'
      : auth === 'staff'
        ? 'Requires **Admin** or **Librarian** role.'
        : auth === 'auth'
          ? 'Requires authenticated session.'
          : 'Public endpoint.';
  const errSet = new Set([500, ...errors]);
  if (auth !== 'public') errSet.add(401);
  if (auth === 'admin' || auth === 'staff') errSet.add(403);
  if (body) errSet.add(400);

  return {
    tags: [tag],
    summary,
    description: roleNote,
    security,
    ...(params ? { parameters: params } : query ? { parameters: query } : {}),
    ...(body ? { requestBody: body } : {}),
    responses: {
      [String(status)]: ok || okResp('GenericObject'),
      ...baseResponses([...errSet]),
    },
  };
};

export function buildOpenApiDocument() {
  return {
    openapi: '3.1.0',
    info: {
      title: 'VibeCore REST API',
      version: '1.0.0',
      description:
        'Backend API for the **ReadVibe** reader web app (`:3350`) and **VibeDesk** CMS (`:3355`). All responses follow the standard 6-key envelope `{ success, message, data, meta, error, requestId }` with `X-Request-Id` header.',
    },
    servers: [
      { url: 'http://localhost:3360', description: 'Local VibeCore API (:3360)' },
    ],
    tags: [
      { name: 'Observability', description: 'Health, version, monitoring, and audit activities' },
      { name: 'Auth', description: 'Registration, login, profile, password reset, and account settings' },
      { name: 'Books', description: 'Book catalog and cover image management' },
      { name: 'Authors', description: 'Author directory and management' },
      { name: 'Categories', description: 'Book genres and categories' },
      { name: 'Moods', description: 'Mood tags for recommendations' },
      { name: 'Editorial', description: 'Curated editorial picks' },
      { name: 'Recommendations', description: 'AI / mood-based book matcher' },
      { name: 'Reading', description: 'Reading activities, progress tracking, and vibe cards' },
      { name: 'Wishlists', description: 'User wishlists (private & public)' },
      { name: 'Reviews', description: 'Book reviews and content reports' },
      { name: 'Moderation', description: 'Staff review moderation queue' },
      { name: 'Members', description: 'Admin member management' },
      { name: 'Staff', description: 'Admin staff & role management (Admin / Librarian)' },
      { name: 'Analytics', description: 'Backoffice KPIs and reading/wishlist analytics' },
      { name: 'Settings', description: 'Backoffice recommendation & integration settings' },
      { name: 'Google Books', description: 'Google Books metadata search integration' },
    ],
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      },
      schemas: {
        GenericObject: { type: 'object', additionalProperties: true },
        PaginationMeta: {
          type: 'object',
          properties: {
            page: { type: 'integer', example: 1 },
            limit: { type: 'integer', example: 20 },
            total: { type: 'integer', example: 42 },
            currentPage: { type: 'integer', example: 1 },
            itemsPerPage: { type: 'integer', example: 20 },
            totalItems: { type: 'integer', example: 42 },
            totalPages: { type: 'integer', example: 3 },
            hasNextPage: { type: 'boolean', example: true },
            hasPrevPage: { type: 'boolean', example: false },
          },
        },
        ErrorEnvelope: {
          type: 'object',
          required: ['success', 'message', 'data', 'meta', 'error', 'requestId'],
          properties: {
            success: { type: 'boolean', const: false },
            message: { type: 'string' },
            data: { type: 'null' },
            meta: { type: 'null' },
            error: {
              type: 'object',
              properties: {
                code: { type: 'string', example: 'VALIDATION_ERROR' },
                details: { type: 'array', items: { type: 'object', additionalProperties: true } },
              },
            },
            requestId: { type: 'string' },
          },
        },
        Health: {
          type: 'object',
          properties: {
            status: { type: 'string', enum: ['UP', 'DOWN'] },
            service: { type: 'string', example: 'VibeCore API' },
            db: { type: 'string', enum: ['CONNECTED', 'DISCONNECTED'] },
            provider: { type: 'string', example: 'local' },
            environment: { type: 'string', example: 'development' },
            timestamp: { type: 'string', format: 'date-time' },
          },
        },
        Version: {
          type: 'object',
          properties: {
            service: { type: 'string' },
            version: { type: 'string' },
            node: { type: 'string' },
            environment: { type: 'string' },
          },
        },
        PublicInfo: {
          type: 'object',
          properties: {
            service: { type: 'string' },
            version: { type: 'string' },
            docs: { type: 'string', example: '/api/docs' },
            openapi: { type: 'string', example: '/api/openapi.json' },
            originsAllowed: { type: 'array', items: { type: 'string' } },
          },
        },
        Monitoring: {
          type: 'object',
          properties: {
            status: { type: 'string', enum: ['UP', 'DOWN'] },
            db: { type: 'string', enum: ['CONNECTED', 'DISCONNECTED'] },
            uptimeSeconds: { type: 'integer' },
            memoryMb: {
              type: 'object',
              properties: {
                rss: { type: 'integer' },
                heapUsed: { type: 'integer' },
                heapTotal: { type: 'integer' },
              },
            },
            counts: {
              type: 'object',
              properties: {
                books: { type: 'integer' },
                authors: { type: 'integer' },
                members: { type: 'integer' },
                reviews: { type: 'integer' },
              },
            },
          },
        },
        ActivityItem: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            type: { type: 'string' },
            summary: { type: 'string' },
            createdAt: { type: 'string', format: 'date-time' },
          },
        },
        Profile: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            fullname: { type: 'string' },
            image: { type: ['string', 'null'] },
            bio: { type: ['string', 'null'] },
            location: { type: ['string', 'null'] },
            age: { type: ['integer', 'null'] },
            nationality: { type: ['string', 'null'] },
            gender: { type: ['string', 'null'] },
          },
        },
        User: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            username: { type: 'string' },
            email: { type: 'string', format: 'email' },
            role: { type: 'string', enum: ['Admin', 'Librarian', 'Member'] },
            status: { type: 'string', enum: ['Active', 'Suspended'] },
            profile: { $ref: '#/components/schemas/Profile' },
            createdAt: { type: 'string', format: 'date-time' },
          },
        },
        AuthSession: {
          type: 'object',
          properties: {
            token: { type: 'string' },
            user: { $ref: '#/components/schemas/User' },
          },
        },
        Author: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            pen_name: { type: 'string' },
            name: { type: 'string' },
            bio: { type: ['string', 'null'] },
            profileId: { type: ['integer', 'null'] },
          },
        },
        Category: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            name: { type: 'string' },
            description: { type: ['string', 'null'] },
          },
        },
        MoodTag: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            name: { type: 'string' },
            description: { type: ['string', 'null'] },
            color: { type: ['string', 'null'], example: '#4F6D7A' },
          },
        },
        Book: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            title: { type: 'string' },
            subtitle: { type: ['string', 'null'] },
            isbn: { type: ['string', 'null'] },
            publisher: { type: ['string', 'null'] },
            language: { type: ['string', 'null'] },
            format: { type: ['string', 'null'] },
            year: { type: ['integer', 'null'] },
            page: { type: ['integer', 'null'] },
            stock: { type: 'integer' },
            status: { type: 'string' },
            synopsis: { type: ['string', 'null'] },
            coverImage: { type: ['string', 'null'] },
            authorId: { type: ['integer', 'null'] },
            genreId: { type: ['integer', 'null'] },
            author: { $ref: '#/components/schemas/Author' },
            genre: { $ref: '#/components/schemas/Category' },
            moods: { type: 'array', items: { $ref: '#/components/schemas/MoodTag' } },
          },
        },
        EditorialPick: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            bookId: { type: 'integer' },
            tagline: { type: ['string', 'null'] },
            curatorNotes: { type: ['string', 'null'] },
            curationWeight: { type: 'integer' },
            isActive: { type: 'boolean' },
            book: { $ref: '#/components/schemas/Book' },
          },
        },
        ReadingActivity: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            userId: { type: 'integer' },
            bookId: { type: 'integer' },
            status: { type: 'string', enum: ['Want to Read', 'Reading', 'Finished'] },
            currentPage: { type: 'integer' },
            rating: { type: ['integer', 'null'], minimum: 1, maximum: 5 },
            reviewTitle: { type: ['string', 'null'] },
            publicReview: { type: ['string', 'null'] },
            reviewVisibility: { type: 'string', enum: ['Public', 'Private'] },
            moderationStatus: { type: 'string', enum: ['Pending', 'Approved', 'Rejected', 'Flagged', 'Removed'] },
            privateNote: { type: ['string', 'null'] },
            startDate: { type: ['string', 'null'], format: 'date-time' },
            finishDate: { type: ['string', 'null'], format: 'date-time' },
            book: { $ref: '#/components/schemas/Book' },
          },
        },
        WishlistItem: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            userId: { type: 'integer' },
            bookId: { type: 'integer' },
            priority: { type: 'string', enum: ['Low', 'Medium', 'High'] },
            visibility: { type: 'string', enum: ['Public', 'Private'] },
            reason: { type: ['string', 'null'] },
            book: { $ref: '#/components/schemas/Book' },
          },
        },
        Settings: {
          type: 'object',
          properties: {
            curationWeightBonus: { type: 'number', example: 0.15 },
            moodMatchBaseScore: { type: 'number', example: 0.7 },
            minMatchScoreThreshold: { type: 'number', example: 0.3 },
            enableGeminiExplanations: { type: 'boolean', example: false },
            googleBooksEnabled: { type: 'boolean', example: true },
          },
        },
      },
    },
    paths: {
      // Observability
      '/api': { get: op('Observability', 'API root status', { ok: okResp('PublicInfo') }) },
      '/api/health': { get: op('Observability', 'Health check (always HTTP 200)', { ok: okResp('Health') }) },
      '/api/version': { get: op('Observability', 'API version metadata', { ok: okResp('Version') }) },
      '/api/public': { get: op('Observability', 'Public service metadata', { ok: okResp('PublicInfo') }) },
      '/api/monitoring': { get: op('Observability', 'Server metrics & counts', { auth: 'staff', ok: okResp('Monitoring') }) },
      '/api/activities': { get: op('Observability', 'Recent audit activity feed', { auth: 'staff', ok: listResp('ActivityItem') }) },

      // Auth
      '/api/auth/register': {
        post: op('Auth', 'Register new Member account', {
          status: 201,
          body: reqJson(
            {
              type: 'object',
              required: ['username', 'email', 'password'],
              properties: {
                username: { type: 'string' },
                email: { type: 'string', format: 'email' },
                password: { type: 'string', minLength: 6 },
                fullname: { type: 'string' },
              },
            },
            { username: 'reader_demo', email: 'reader@example.com', password: 'password123', fullname: 'Reader Demo' },
          ),
          ok: okResp('AuthSession', 'Account registered'),
          errors: [409],
        }),
      },
      '/api/auth/login': {
        post: op('Auth', 'Login with email & password', {
          body: reqJson(
            {
              type: 'object',
              required: ['email', 'password'],
              properties: { email: { type: 'string', format: 'email' }, password: { type: 'string' } },
            },
            { email: 'vincent@owner.com', password: '123' },
          ),
          ok: okResp('AuthSession', 'Logged in'),
          errors: [401, 403],
        }),
      },
      '/api/auth/forgot-password': {
        post: op('Auth', 'Request password reset email', {
          body: reqJson({ type: 'object', required: ['email'], properties: { email: { type: 'string', format: 'email' } } }),
          ok: okResp('Empty', 'Reset link requested'),
        }),
      },
      '/api/auth/reset-password': {
        post: op('Auth', 'Reset password with token', {
          body: reqJson({
            type: 'object',
            required: ['token', 'password'],
            properties: { token: { type: 'string' }, password: { type: 'string', minLength: 8 } },
          }),
          ok: okResp('Empty', 'Password reset'),
        }),
      },
      '/api/auth/me': { get: op('Auth', 'Get current authenticated user', { auth: 'auth', ok: okResp('User') }) },
      '/api/auth/profile': {
        put: op('Auth', 'Update current user profile', {
          auth: 'auth',
          body: reqJson({ $ref: '#/components/schemas/Profile' }),
          ok: okResp('Profile'),
        }),
      },
      '/api/auth/public/{username}': {
        get: op('Auth', 'Get public reader profile by username', {
          params: [strParam('username', 'Unique username')],
          ok: okResp('GenericObject'),
          errors: [404],
        }),
      },
      '/api/auth/password': {
        put: op('Auth', 'Change current user password', {
          auth: 'auth',
          body: reqJson({
            type: 'object',
            required: ['currentPassword', 'newPassword'],
            properties: { currentPassword: { type: 'string' }, newPassword: { type: 'string', minLength: 8 } },
          }),
          ok: okResp('Empty'),
        }),
      },
      '/api/auth/account': {
        patch: op('Auth', 'Update current account email', {
          auth: 'auth',
          body: reqJson({
            type: 'object',
            required: ['email', 'password'],
            properties: { email: { type: 'string', format: 'email' }, password: { type: 'string' } },
          }),
          ok: okResp('User'),
          errors: [409],
        }),
        delete: op('Auth', 'Delete own account', {
          auth: 'auth',
          body: reqJson({ type: 'object', required: ['password'], properties: { password: { type: 'string' } } }),
          ok: okResp('Empty'),
        }),
      },

      // Books
      '/api/books': {
        get: op('Books', 'List books (paginated)', {
          query: [
            ...pageQueryParams,
            { name: 'genreId', in: 'query', schema: { type: 'integer' } },
            { name: 'authorId', in: 'query', schema: { type: 'integer' } },
            { name: 'moodId', in: 'query', schema: { type: 'integer' } },
            { name: 'status', in: 'query', schema: { type: 'string' } },
          ],
          ok: okResp('Book', 'Books retrieved', true),
          errors: [400],
        }),
        post: op('Books', 'Create book', {
          auth: 'staff',
          status: 201,
          body: reqJson({ $ref: '#/components/schemas/Book' }, { title: 'Deep Work', stock: 10, year: 2016, page: 304 }),
          ok: okResp('Book', 'Book created'),
        }),
      },
      '/api/books/covers': {
        post: op('Books', 'Upload book cover image (multipart/form-data)', {
          auth: 'staff',
          status: 201,
          body: {
            required: true,
            content: {
              'multipart/form-data': {
                schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } },
              },
            },
          },
          ok: okResp('GenericObject', 'Cover uploaded'),
        }),
      },
      '/api/books/covers/{filename}': {
        get: op('Books', 'Serve uploaded book cover image', {
          params: [strParam('filename', 'Cover filename')],
          ok: { description: 'Image binary stream' },
          errors: [404],
        }),
      },
      '/api/books/{id}': {
        get: op('Books', 'Get book detail', { params: [idParam()], ok: okResp('Book'), errors: [404] }),
        put: op('Books', 'Update book', {
          auth: 'staff',
          params: [idParam()],
          body: reqJson({ $ref: '#/components/schemas/Book' }),
          ok: okResp('Book'),
          errors: [404],
        }),
        delete: op('Books', 'Delete book', { auth: 'staff', params: [idParam()], ok: okResp('Empty'), errors: [404] }),
      },

      // Authors
      '/api/authors': {
        get: op('Authors', 'List authors', { query: pageQueryParams, ok: listResp('Author') }),
        post: op('Authors', 'Create author', {
          auth: 'staff',
          status: 201,
          body: reqJson({ type: 'object', required: ['name'], properties: { name: { type: 'string' }, bio: { type: 'string' } } }),
          ok: okResp('Author'),
        }),
      },
      '/api/authors/{id}': {
        get: op('Authors', 'Get author detail', { params: [idParam()], ok: okResp('Author'), errors: [404] }),
        put: op('Authors', 'Update author', {
          auth: 'staff',
          params: [idParam()],
          body: reqJson({ type: 'object', properties: { name: { type: 'string' }, bio: { type: 'string' } } }),
          ok: okResp('Author'),
          errors: [404],
        }),
        delete: op('Authors', 'Delete author', { auth: 'staff', params: [idParam()], ok: okResp('Empty'), errors: [404] }),
      },

      // Categories
      '/api/categories': {
        get: op('Categories', 'List categories / genres', { query: pageQueryParams, ok: listResp('Category') }),
        post: op('Categories', 'Create category', {
          auth: 'staff',
          status: 201,
          body: reqJson({ type: 'object', required: ['name'], properties: { name: { type: 'string' }, description: { type: 'string' } } }),
          ok: okResp('Category'),
        }),
      },
      '/api/categories/{id}': {
        get: op('Categories', 'Get category detail', { params: [idParam()], ok: okResp('Category'), errors: [404] }),
        put: op('Categories', 'Update category', {
          auth: 'staff',
          params: [idParam()],
          body: reqJson({ type: 'object', properties: { name: { type: 'string' }, description: { type: 'string' } } }),
          ok: okResp('Category'),
          errors: [404],
        }),
        delete: op('Categories', 'Delete category', { auth: 'staff', params: [idParam()], ok: okResp('Empty'), errors: [404] }),
      },

      // Moods
      '/api/moods': {
        get: op('Moods', 'List mood tags', { query: pageQueryParams, ok: listResp('MoodTag') }),
        post: op('Moods', 'Create mood tag', {
          auth: 'staff',
          status: 201,
          body: reqJson({
            type: 'object',
            required: ['name'],
            properties: { name: { type: 'string' }, description: { type: 'string' }, color: { type: 'string', pattern: '^#[0-9A-Fa-f]{6}$' } },
          }),
          ok: okResp('MoodTag'),
        }),
      },
      '/api/moods/{id}': {
        get: op('Moods', 'Get mood tag detail', { params: [idParam()], ok: okResp('MoodTag'), errors: [404] }),
        put: op('Moods', 'Update mood tag', {
          auth: 'staff',
          params: [idParam()],
          body: reqJson({ type: 'object', properties: { name: { type: 'string' }, description: { type: 'string' }, color: { type: 'string' } } }),
          ok: okResp('MoodTag'),
          errors: [404],
        }),
        delete: op('Moods', 'Delete mood tag', { auth: 'staff', params: [idParam()], ok: okResp('Empty'), errors: [404] }),
      },

      // Editorial Picks
      '/api/editorial': {
        get: op('Editorial', 'List editorial picks', { ok: listResp('EditorialPick') }),
        post: op('Editorial', 'Create editorial pick', {
          auth: 'staff',
          status: 201,
          body: reqJson({
            type: 'object',
            required: ['bookId'],
            properties: {
              bookId: { type: 'integer' },
              tagline: { type: 'string' },
              curatorNotes: { type: 'string' },
              curationWeight: { type: 'integer' },
              isActive: { type: 'boolean' },
            },
          }),
          ok: okResp('EditorialPick'),
        }),
      },
      '/api/editorial/{id}': {
        put: op('Editorial', 'Update editorial pick', {
          auth: 'staff',
          params: [idParam()],
          body: reqJson({ type: 'object', properties: { tagline: { type: 'string' }, curatorNotes: { type: 'string' }, curationWeight: { type: 'integer' }, isActive: { type: 'boolean' } } }),
          ok: okResp('EditorialPick'),
          errors: [404],
        }),
        delete: op('Editorial', 'Delete editorial pick', { auth: 'staff', params: [idParam()], ok: okResp('Empty'), errors: [404] }),
      },

      // Recommendations
      '/api/recommendations': {
        post: op('Recommendations', 'AI mood & query book recommendation matcher (alias)', {
          body: reqJson(
            {
              type: 'object',
              properties: { moodTags: { type: 'array', items: { type: 'string' } }, queryText: { type: 'string' } },
            },
            { moodTags: ['Reflective', 'Calm'], queryText: 'stoic philosophy for daily life' },
          ),
          ok: listResp('Book'),
        }),
      },
      '/api/recommendations/match': {
        post: op('Recommendations', 'AI mood & query book recommendation matcher', {
          body: reqJson(
            {
              type: 'object',
              properties: { moodTags: { type: 'array', items: { type: 'string' } }, queryText: { type: 'string' } },
            },
            { moodTags: ['Reflective', 'Calm'], queryText: 'stoic philosophy for daily life' },
          ),
          ok: listResp('Book'),
        }),
      },
      '/api/recommendations/editorial': {
        get: op('Recommendations', 'Get editorial recommendations', { ok: listResp('EditorialPick') }),
      },

      // Reading
      '/api/reading/user/{userId}/finished': {
        get: op('Reading', 'List finished reads for a user', { params: [idParam('userId')], ok: listResp('ReadingActivity') }),
      },
      '/api/reading/vibe-card/{id}': {
        get: op('Reading', 'Get vibe card data for a reading activity', { params: [idParam()], ok: okResp('GenericObject'), errors: [404] }),
      },
      '/api/reading/{id}/vibecard': {
        get: op('Reading', 'Get vibe card data for a reading activity (alias)', { params: [idParam()], ok: okResp('GenericObject'), errors: [404] }),
      },
      '/api/reading': {
        get: op('Reading', 'List current user reading activities', { auth: 'auth', query: pageQueryParams, ok: okResp('ReadingActivity', 'Reading list retrieved', true) }),
        post: op('Reading', 'Start reading a book', {
          auth: 'auth',
          status: 201,
          body: reqJson({ type: 'object', required: ['bookId'], properties: { bookId: { type: 'integer' }, currentPage: { type: 'integer', minimum: 0 } } }),
          ok: okResp('ReadingActivity'),
        }),
      },
      '/api/reading/start': {
        post: op('Reading', 'Start reading a book (alias)', {
          auth: 'auth',
          status: 201,
          body: reqJson({ type: 'object', required: ['bookId'], properties: { bookId: { type: 'integer' }, currentPage: { type: 'integer', minimum: 0 } } }),
          ok: okResp('ReadingActivity'),
        }),
      },
      '/api/reading/finish': {
        post: op('Reading', 'Finish reading a book and optionally post review', {
          auth: 'auth',
          body: reqJson({
            type: 'object',
            required: ['bookId'],
            properties: {
              bookId: { type: 'integer' },
              currentPage: { type: 'integer' },
              rating: { type: 'integer', minimum: 1, maximum: 5 },
              reviewTitle: { type: 'string' },
              publicReview: { type: 'string' },
            },
          }),
          ok: okResp('ReadingActivity'),
        }),
      },
      '/api/reading/{id}': {
        put: op('Reading', 'Update reading activity (full)', {
          auth: 'auth',
          params: [idParam()],
          body: reqJson({ $ref: '#/components/schemas/ReadingActivity' }),
          ok: okResp('ReadingActivity'),
          errors: [404],
        }),
        patch: op('Reading', 'Update reading progress or private note', {
          auth: 'auth',
          params: [idParam()],
          body: reqJson({
            type: 'object',
            properties: { currentPage: { type: 'integer', minimum: 0 }, privateNote: { type: 'string' } },
          }),
          ok: okResp('ReadingActivity'),
          errors: [404],
        }),
        delete: op('Reading', 'Delete reading activity', { auth: 'auth', params: [idParam()], ok: okResp('Empty'), errors: [404] }),
      },

      // Wishlists
      '/api/wishlists/user/{userId}': {
        get: op('Wishlists', 'List public wishlist by userId', { params: [idParam('userId')], ok: listResp('WishlistItem') }),
      },
      '/api/wishlists/public/{userId}': {
        get: op('Wishlists', 'List public wishlist by userId (alias)', { params: [idParam('userId')], ok: listResp('WishlistItem') }),
      },
      '/api/wishlists/username/{username}': {
        get: op('Wishlists', 'List public wishlist by username', { params: [strParam('username')], ok: listResp('WishlistItem') }),
      },
      '/api/wishlists': {
        get: op('Wishlists', 'List current user wishlist', { auth: 'auth', ok: listResp('WishlistItem') }),
        post: op('Wishlists', 'Add book to wishlist', {
          auth: 'auth',
          status: 201,
          body: reqJson({
            type: 'object',
            required: ['bookId'],
            properties: {
              bookId: { type: 'integer' },
              priority: { type: 'string', enum: ['Low', 'Medium', 'High'] },
              visibility: { type: 'string', enum: ['Public', 'Private'] },
              reason: { type: 'string' },
            },
          }),
          ok: okResp('WishlistItem'),
        }),
      },
      '/api/wishlists/{id}': {
        put: op('Wishlists', 'Update wishlist item', {
          auth: 'auth',
          params: [idParam()],
          body: reqJson({
            type: 'object',
            properties: {
              priority: { type: 'string', enum: ['Low', 'Medium', 'High'] },
              visibility: { type: 'string', enum: ['Public', 'Private'] },
              reason: { type: ['string', 'null'] },
            },
          }),
          ok: okResp('WishlistItem'),
          errors: [404],
        }),
        delete: op('Wishlists', 'Remove wishlist item', { auth: 'auth', params: [idParam()], ok: okResp('Empty'), errors: [404] }),
      },

      // Reviews
      '/api/reviews/book/{bookId}': {
        get: op('Reviews', 'List public reviews for a book', { params: [idParam('bookId')], ok: listResp('ReadingActivity') }),
      },
      '/api/reviews': {
        post: op('Reviews', 'Submit or update review for a book', {
          auth: 'auth',
          status: 201,
          body: reqJson({
            type: 'object',
            required: ['bookId', 'publicReview'],
            properties: {
              bookId: { type: 'integer' },
              rating: { type: 'integer', minimum: 1, maximum: 5 },
              reviewTitle: { type: 'string' },
              publicReview: { type: 'string' },
              isSpoiler: { type: 'boolean' },
            },
          }),
          ok: okResp('ReadingActivity'),
        }),
      },
      '/api/reviews/{id}/report': {
        post: op('Reviews', 'Report a review for moderation', {
          auth: 'auth',
          params: [idParam()],
          body: reqJson({ type: 'object', required: ['reason'], properties: { reason: { type: 'string' } } }),
          ok: okResp('Empty'),
        }),
      },

      // Moderation
      '/api/moderation/reviews': {
        get: op('Moderation', 'List reviews for moderation queue', { auth: 'staff', query: pageQueryParams, ok: okResp('ReadingActivity', 'Queue retrieved', true) }),
      },
      '/api/moderation/reviews/{id}': {
        get: op('Moderation', 'Get review moderation detail', { auth: 'staff', params: [idParam()], ok: okResp('ReadingActivity'), errors: [404] }),
        patch: op('Moderation', 'Submit moderation decision', {
          auth: 'staff',
          params: [idParam()],
          body: reqJson({
            type: 'object',
            required: ['status', 'reason'],
            properties: {
              status: { type: 'string', enum: ['Approved', 'Rejected', 'Flagged', 'Removed'] },
              reason: { type: 'string' },
            },
          }),
          ok: okResp('ReadingActivity'),
          errors: [404],
        }),
        put: op('Moderation', 'Submit moderation decision (PUT alias)', {
          auth: 'staff',
          params: [idParam()],
          body: reqJson({
            type: 'object',
            required: ['status', 'reason'],
            properties: {
              status: { type: 'string', enum: ['Approved', 'Rejected', 'Flagged', 'Removed'] },
              reason: { type: 'string' },
            },
          }),
          ok: okResp('ReadingActivity'),
          errors: [404],
        }),
      },

      // Members
      '/api/members': {
        get: op('Members', 'List member accounts (paginated)', { auth: 'admin', query: pageQueryParams, ok: okResp('User', 'Members retrieved', true) }),
      },
      '/api/members/{id}': {
        get: op('Members', 'Get member detail', { auth: 'admin', params: [idParam()], ok: okResp('User'), errors: [404] }),
        delete: op('Members', 'Delete member account', { auth: 'admin', params: [idParam()], ok: okResp('Empty'), errors: [404] }),
      },
      '/api/members/{id}/status': {
        patch: op('Members', 'Suspend or activate member', {
          auth: 'admin',
          params: [idParam()],
          body: reqJson({ type: 'object', required: ['status'], properties: { status: { type: 'string', enum: ['Active', 'Suspended'] } } }),
          ok: okResp('User'),
          errors: [404],
        }),
        put: op('Members', 'Suspend or activate member (PUT alias)', {
          auth: 'admin',
          params: [idParam()],
          body: reqJson({ type: 'object', required: ['status'], properties: { status: { type: 'string', enum: ['Active', 'Suspended'] } } }),
          ok: okResp('User'),
          errors: [404],
        }),
      },

      // Staff
      '/api/staff': {
        get: op('Staff', 'List staff accounts (Admin & Librarian)', { auth: 'admin', ok: listResp('User') }),
        post: op('Staff', 'Create staff account', {
          auth: 'admin',
          status: 201,
          body: reqJson({
            type: 'object',
            required: ['username', 'email', 'password', 'role'],
            properties: {
              username: { type: 'string', minLength: 3 },
              email: { type: 'string', format: 'email' },
              password: { type: 'string', minLength: 12 },
              role: { type: 'string', enum: ['Admin', 'Librarian'] },
              status: { type: 'string', enum: ['Active', 'Suspended'] },
            },
          }),
          ok: okResp('User'),
          errors: [409],
        }),
      },
      '/api/staff/{id}': {
        get: op('Staff', 'Get staff detail', { auth: 'admin', params: [idParam()], ok: okResp('User'), errors: [404] }),
        put: op('Staff', 'Update staff role or status', {
          auth: 'admin',
          params: [idParam()],
          body: reqJson({
            type: 'object',
            properties: {
              role: { type: 'string', enum: ['Admin', 'Librarian'] },
              status: { type: 'string', enum: ['Active', 'Suspended'] },
            },
          }),
          ok: okResp('User'),
          errors: [404, 422],
        }),
        delete: op('Staff', 'Delete staff account', { auth: 'admin', params: [idParam()], ok: okResp('Empty'), errors: [404, 422] }),
      },
      '/api/staff/{id}/role': {
        patch: op('Staff', 'Update staff role/status (patch)', {
          auth: 'admin',
          params: [idParam()],
          body: reqJson({
            type: 'object',
            properties: {
              role: { type: 'string', enum: ['Admin', 'Librarian'] },
              status: { type: 'string', enum: ['Active', 'Suspended'] },
            },
          }),
          ok: okResp('User'),
          errors: [404, 422],
        }),
        put: op('Staff', 'Update staff role/status (PUT alias)', {
          auth: 'admin',
          params: [idParam()],
          body: reqJson({
            type: 'object',
            properties: {
              role: { type: 'string', enum: ['Admin', 'Librarian'] },
              status: { type: 'string', enum: ['Active', 'Suspended'] },
            },
          }),
          ok: okResp('User'),
          errors: [404, 422],
        }),
      },

      // Analytics
      '/api/analytics/overview': { get: op('Analytics', 'Backoffice KPI overview', { auth: 'staff', ok: okResp('GenericObject') }) },
      '/api/analytics/wishlist-intelligence': { get: op('Analytics', 'Wishlist intelligence metrics', { auth: 'staff', ok: okResp('GenericObject') }) },
      '/api/analytics/reading': { get: op('Analytics', 'Reading activity analytics', { auth: 'staff', ok: okResp('GenericObject') }) },
      '/api/analytics/top-wishlisted': { get: op('Analytics', 'Top wishlisted books', { auth: 'staff', ok: listResp('GenericObject') }) },
      '/api/analytics/mood-distribution': { get: op('Analytics', 'Mood tag distribution', { auth: 'staff', ok: listResp('GenericObject') }) },

      // Settings
      '/api/settings': {
        get: op('Settings', 'Get backoffice settings', { auth: 'admin', ok: okResp('Settings') }),
        put: op('Settings', 'Update backoffice settings', {
          auth: 'admin',
          body: reqJson({ $ref: '#/components/schemas/Settings' }),
          ok: okResp('Settings'),
        }),
      },
      '/api/settings/health': { get: op('Settings', 'Integration health status', { auth: 'admin', ok: okResp('GenericObject') }) },
      '/api/settings/preview': {
        post: op('Settings', 'Preview recommendation weights', {
          auth: 'admin',
          body: reqJson({ $ref: '#/components/schemas/Settings' }),
          ok: okResp('GenericObject'),
        }),
      },

      // Google Books integration
      '/api/integrations/google-books/search': {
        get: op('Google Books', 'Search Google Books metadata', {
          auth: 'staff',
          query: [{ name: 'q', in: 'query', required: true, schema: { type: 'string' } }],
          ok: listResp('GenericObject'),
        }),
      },
    },
  };
}
