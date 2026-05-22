import express from 'express';
import { getPublishedPosts, getPostBySlug, getAllPosts, createPost, updatePost, togglePostPublish, deletePost } from '../controllers/postController.js';
import { verifyToken } from '../middleware/verifyToken.js';
import { uploadBlog } from '../middleware/upload.js';

const router = express.Router();

router.get('/', getPublishedPosts);
router.get('/all', verifyToken, getAllPosts);
router.get('/:slug', getPostBySlug);
router.post('/', verifyToken, uploadBlog, createPost);
router.put('/:id', verifyToken, uploadBlog, updatePost);
router.patch('/:id/publish', verifyToken, togglePostPublish);
router.delete('/:id', verifyToken, deletePost);

export default router;
