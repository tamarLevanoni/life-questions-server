import { Router } from 'express';
import * as UsersController from './users.controller';

const router = Router();

router.post('/', UsersController.createUser);
router.get('/google/:googleId', UsersController.getUserByGoogleId);
router.patch('/profile/:id', UsersController.updateUserProfile);
router.patch('/preferences/:id', UsersController.updateMarketingPreferences);
router.delete('/:id', UsersController.deleteAccount);

export { router as usersRouter };
