import type { Request, Response, NextFunction } from 'express';
import { PersonSchema } from './persons.schemas.js';
import * as svc from './persons.service.js';
import { HttpError } from './persons.service.js';

function rid(req: Request) { return (req as Request & { requestId?: string }).requestId; }
const uid = (req: Request) => req.auth!.userUuid;

export async function create(req: Request, res: Response, next: NextFunction) { try { const p = PersonSchema.safeParse(req.body); if (!p.success) return res.status(400).json({ ok: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input', details: p.error.issues, requestId: rid(req) } }); res.status(201).json({ ok: true, data: await svc.createMember(uid(req), p.data), meta: { requestId: rid(req) } }); } catch (e) { next(e); } }
export async function get(req: Request, res: Response, next: NextFunction) { try { res.json({ ok: true, data: await svc.getMember(req.params.uuid, uid(req)), meta: { requestId: rid(req) } }); } catch (e) { next(e); } }
export async function list(req: Request, res: Response, next: NextFunction) { try { const data = await svc.listMembers(uid(req), { take: req.query.take ? Number(req.query.take) : undefined, cursor: req.query.cursor ? String(req.query.cursor) : undefined, familyGroupId: req.query.familyGroupId ? Number(req.query.familyGroupId) : null }); res.json({ ok: true, data, meta: { requestId: rid(req), pagination: { hasMore: data.length >= (req.query.take ? Number(req.query.take) : 50) } } }); } catch (e) { next(e); } }
export async function update(req: Request, res: Response, next: NextFunction) { try { const p = PersonSchema.partial().safeParse(req.body); if (!p.success) return res.status(400).json({ ok: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input', details: p.error.issues, requestId: rid(req) } }); res.json({ ok: true, data: await svc.updateMember(uid(req), req.params.uuid, p.data), meta: { requestId: rid(req) } }); } catch (e) { next(e); } }
export async function archive(req: Request, res: Response, next: NextFunction) { try { res.json({ ok: true, data: await svc.archiveMember(uid(req), req.params.uuid), meta: { requestId: rid(req) } }); } catch (e) { next(e); } }
export async function search(req: Request, res: Response, next: NextFunction) { try { res.json({ ok: true, data: await svc.searchMembers(String(req.query.q ?? ''), req.query.take ? Number(req.query.take) : undefined), meta: { requestId: rid(req) } }); } catch (e) { next(e); } }
export { HttpError };
