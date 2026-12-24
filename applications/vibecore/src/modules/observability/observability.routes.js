import { Router } from 'express';
import { ApiResponse } from '../../utils/api-response';
import { authentication } from '../../middlewares/authentication';
import { authorization } from '../../middlewares/authorization';
import { STAFF_ROLES } from '../../constants';
import { ObservabilityService } from './observability.service';

const router = Router();

router.get('/health', async (_req, res) => {
  const data = await ObservabilityService.health();
  return ApiResponse.success(res, data, data.status === 'UP' ? 'Service is healthy.' : 'Service degraded.', 200);
});

router.get('/version', (_req, res) => {
  return ApiResponse.success(res, ObservabilityService.version(), 'Service version retrieved.');
});

router.get('/public', (_req, res) => {
  return ApiResponse.success(res, ObservabilityService.publicInfo(), 'Public API information retrieved.');
});

router.get('/monitoring', authentication, authorization(STAFF_ROLES), async (_req, res, next) => {
  try {
    const data = await ObservabilityService.monitoring();
    return ApiResponse.success(res, data, 'Monitoring snapshot retrieved.');
  } catch (err) {
    next(err);
  }
});

router.get('/activities', authentication, authorization(STAFF_ROLES), async (_req, res, next) => {
  try {
    const data = await ObservabilityService.activities();
    return ApiResponse.success(res, data, 'Recent activities retrieved.');
  } catch (err) {
    next(err);
  }
});

export default router;
