const express = require('express');
const { 
  getUserProfile, 
  updateProfile, 
  searchUsers 
} = require('../controllers/userController');
const { auth } = require('../middleware/auth');

const router = express.Router();

router.get('/search', auth, searchUsers);
router.get('/:id', auth, getUserProfile);
router.put('/profile', auth, updateProfile);

module.exports = router;