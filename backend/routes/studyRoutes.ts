import { Router } from 'express';
import {
  createStudySession,
  deleteStudySession,
  listStudySessions,
  updateStudySession,
} from '../controllers/studyController.ts';
import { asyncHandler } from '../middleware/asyncHandler.ts';

const router = Router();

router.get('/', asyncHandler(listStudySessions));
router.post('/', asyncHandler(createStudySession));
router.put('/:id', asyncHandler(updateStudySession));
router.patch('/:id', asyncHandler(updateStudySession));
router.delete('/:id', asyncHandler(deleteStudySession));

export default router;
