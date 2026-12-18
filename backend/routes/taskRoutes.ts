import { Router } from 'express';
import {
  createTask,
  deleteTask,
  getTaskById,
  listTasks,
  updateTask,
} from '../controllers/taskController.ts';
import { asyncHandler } from '../middleware/asyncHandler.ts';

const router = Router();

router.get('/', asyncHandler(listTasks));
router.get('/:id', asyncHandler(getTaskById));
router.post('/', asyncHandler(createTask));
router.put('/:id', asyncHandler(updateTask));
router.patch('/:id', asyncHandler(updateTask));
router.delete('/:id', asyncHandler(deleteTask));

export default router;
