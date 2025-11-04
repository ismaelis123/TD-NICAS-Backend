const express = require('express');
const { 
  createPost, 
  getPosts, 
  getUserPosts, 
  getPost,
  likePost, 
  funReaction, 
  addComment, 
  deleteComment,
  deletePost 
} = require('../controllers/postController');
const { auth } = require('../middleware/auth');
const { upload, handleUploadError } = require('../middleware/upload');

const router = express.Router();

router.post('/', auth, upload.single('image'), handleUploadError, createPost);
router.get('/', auth, getPosts);
router.get('/user/:userId', auth, getUserPosts);
router.get('/:id', auth, getPost);
router.post('/:id/like', auth, likePost);
router.post('/:id/fun', auth, funReaction);
router.post('/:id/comment', auth, addComment);
router.delete('/:id/comment/:commentId', auth, deleteComment);
router.delete('/:id', auth, deletePost);

module.exports = router;