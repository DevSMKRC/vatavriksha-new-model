import { Router } from 'express';
import * as c from './persons.controller.js';
import { requireAuth, requireRole } from '../../middleware/authenticate.js';

export const personsRouter = Router();
personsRouter.use(requireAuth); // authenticated; RBAC + family-group scope + RLS in service/DB. No public.

personsRouter.post('/', c.create);
personsRouter.get('/', c.list);
personsRouter.get('/search', c.search);
personsRouter.get('/:uuid', c.get);
personsRouter.patch('/:uuid', c.update);
// no hard DELETE; archive retention (PRD). 
personsRouter.post('/:uuid/archive', c.archive);
// admin-only safeguards (no self-approval/admin-assign) reinforced in approvals/uam; admin listing:
personsRouter.get('/admin/all', requireRole('SUPER_ADMIN', 'ADMIN'), c.list);
