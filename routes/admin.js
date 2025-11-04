const express = require('express');
const { 
  getAllUsers, 
  toggleBlockUser, 
  deleteUser,
  getAllPosts,
  deletePostAdmin,
  getStats 
} = require('../controllers/adminController');
const { auth, adminAuth } = require('../middleware/auth');

const router = express.Router();

// Todas las rutas requieren autenticación y ser admin
router.use(auth, adminAuth);

router.get('/users', getAllUsers);
router.put('/users/:id/block', toggleBlockUser);
router.delete('/users/:id', deleteUser);
router.get('/posts', getAllPosts);
router.delete('/posts/:id', deletePostAdmin);
router.get('/stats', getStats);

module.exports = router;