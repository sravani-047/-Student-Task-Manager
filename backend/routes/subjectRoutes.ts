import { Router } from 'express';
import {
  createSubject,
  deleteSubject,
  getSubjectById,
  listSubjects,
  updateSubject,
} from '../controllers/subjectController.ts';
import { asyncHandler } from '../middleware/asyncHandler.ts';

const router = Router();

router.get('/', asyncHandler(listSubjects));
router.get('/:id', asyncHandler(getSubjectById));
router.post('/', asyncHandler(createSubject));
router.put('/:id', asyncHandler(updateSubject));
router.patch('/:id', asyncHandler(updateSubject));
router.delete('/:id', asyncHandler(deleteSubject));

export default router;
