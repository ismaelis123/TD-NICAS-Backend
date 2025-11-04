const Post = require('../models/Post');
const User = require('../models/User');

// Crear nuevo post
exports.createPost = async (req, res) => {
  try {
    const { caption } = req.body;
    
    if (!req.file) {
      return res.status(400).json({ 
        success: false,
        message: 'Se requiere una imagen' 
      });
    }

    // Convertir imagen a base64 para almacenar en MongoDB
    const imageBase64 = req.file.buffer.toString('base64');
    const image = `data:${req.file.mimetype};base64,${imageBase64}`;

    const post = new Post({
      user: req.user.id,
      image,
      caption: caption || ''
    });

    await post.save();
    await post.populate('user', 'username profilePicture');

    res.status(201).json({
      success: true,
      message: 'Post creado exitosamente',
      post
    });
  } catch (error) {
    console.error('Create post error:', error);
    
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(err => err.message);
      return res.status(400).json({
        success: false,
        message: 'Error de validación',
        errors: messages
      });
    }
    
    res.status(500).json({
      success: false,
      message: 'Error al crear post',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// Obtener todos los posts
exports.getPosts = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const posts = await Post.find()
      .populate('user', 'username profilePicture')
      .populate('comments.user', 'username profilePicture')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const total = await Post.countDocuments();

    // Enriquecer posts con información adicional
    const enrichedPosts = posts.map(post => ({
      ...post,
      likesCount: post.likes.length,
      funReactionsCount: post.funReactions.length,
      commentsCount: post.comments.length,
      hasLiked: post.likes.some(like => like.toString() === req.user.id),
      hasFunReacted: post.funReactions.some(reaction => reaction.toString() === req.user.id)
    }));

    res.json({
      success: true,
      posts: enrichedPosts,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalPosts: total,
        hasNext: page < Math.ceil(total / limit),
        hasPrev: page > 1
      }
    });
  } catch (error) {
    console.error('Get posts error:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener posts',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// Obtener posts de un usuario específico
exports.getUserPosts = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const posts = await Post.find({ user: req.params.userId })
      .populate('user', 'username profilePicture')
      .populate('comments.user', 'username profilePicture')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const total = await Post.countDocuments({ user: req.params.userId });

    // Enriquecer posts
    const enrichedPosts = posts.map(post => ({
      ...post,
      likesCount: post.likes.length,
      funReactionsCount: post.funReactions.length,
      commentsCount: post.comments.length,
      hasLiked: post.likes.some(like => like.toString() === req.user.id),
      hasFunReacted: post.funReactions.some(reaction => reaction.toString() === req.user.id)
    }));

    res.json({
      success: true,
      posts: enrichedPosts,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalPosts: total,
        hasNext: page < Math.ceil(total / limit),
        hasPrev: page > 1
      }
    });
  } catch (error) {
    console.error('Get user posts error:', error);
    
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'ID de usuario no válido'
      });
    }
    
    res.status(500).json({
      success: false,
      message: 'Error al obtener posts del usuario',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// Obtener un post específico
exports.getPost = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id)
      .populate('user', 'username profilePicture')
      .populate('comments.user', 'username profilePicture')
      .lean();

    if (!post) {
      return res.status(404).json({ 
        success: false,
        message: 'Post no encontrado' 
      });
    }

    // Enriquecer post
    const enrichedPost = {
      ...post,
      likesCount: post.likes.length,
      funReactionsCount: post.funReactions.length,
      commentsCount: post.comments.length,
      hasLiked: post.likes.some(like => like.toString() === req.user.id),
      hasFunReacted: post.funReactions.some(reaction => reaction.toString() === req.user.id)
    };

    res.json({
      success: true,
      post: enrichedPost
    });
  } catch (error) {
    console.error('Get post error:', error);
    
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'ID de post no válido'
      });
    }
    
    res.status(500).json({
      success: false,
      message: 'Error al obtener post',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// Dar like a un post
exports.likePost = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    
    if (!post) {
      return res.status(404).json({ 
        success: false,
        message: 'Post no encontrado' 
      });
    }

    const hasLiked = post.likes.includes(req.user.id);
    
    if (hasLiked) {
      // Quitar like
      post.likes = post.likes.filter(
        userId => userId.toString() !== req.user.id
      );
    } else {
      // Dar like
      post.likes.push(req.user.id);
      // Quitar de me divierte si está ahí
      post.funReactions = post.funReactions.filter(
        userId => userId.toString() !== req.user.id
      );
    }

    await post.save();
    
    res.json({
      success: true,
      message: hasLiked ? 'Like removido' : 'Like agregado',
      likes: post.likes,
      funReactions: post.funReactions,
      likesCount: post.likes.length,
      funReactionsCount: post.funReactions.length,
      hasLiked: !hasLiked,
      hasFunReacted: post.funReactions.includes(req.user.id)
    });
  } catch (error) {
    console.error('Like post error:', error);
    
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'ID de post no válido'
      });
    }
    
    res.status(500).json({
      success: false,
      message: 'Error al dar like',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// Reacción "Me divierte"
exports.funReaction = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    
    if (!post) {
      return res.status(404).json({ 
        success: false,
        message: 'Post no encontrado' 
      });
    }

    const hasReacted = post.funReactions.includes(req.user.id);
    
    if (hasReacted) {
      // Quitar reacción
      post.funReactions = post.funReactions.filter(
        userId => userId.toString() !== req.user.id
      );
    } else {
      // Agregar reacción
      post.funReactions.push(req.user.id);
      // Quitar like si está ahí
      post.likes = post.likes.filter(
        userId => userId.toString() !== req.user.id
      );
    }

    await post.save();
    
    res.json({
      success: true,
      message: hasReacted ? 'Reacción removida' : 'Reacción agregada',
      funReactions: post.funReactions,
      likes: post.likes,
      funReactionsCount: post.funReactions.length,
      likesCount: post.likes.length,
      hasFunReacted: !hasReacted,
      hasLiked: post.likes.includes(req.user.id)
    });
  } catch (error) {
    console.error('Fun reaction error:', error);
    
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'ID de post no válido'
      });
    }
    
    res.status(500).json({
      success: false,
      message: 'Error al agregar reacción',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// Comentar en un post
exports.addComment = async (req, res) => {
  try {
    const { text } = req.body;
    
    if (!text || text.trim().length === 0) {
      return res.status(400).json({ 
        success: false,
        message: 'El comentario no puede estar vacío' 
      });
    }

    const post = await Post.findById(req.params.id);
    
    if (!post) {
      return res.status(404).json({ 
        success: false,
        message: 'Post no encontrado' 
      });
    }

    const comment = {
      user: req.user.id,
      text: text.trim()
    };

    post.comments.push(comment);
    await post.save();
    
    // Populate el comentario recién agregado
    const updatedPost = await Post.findById(req.params.id)
      .populate('comments.user', 'username profilePicture');

    const newComment = updatedPost.comments[updatedPost.comments.length - 1];

    res.status(201).json({
      success: true,
      message: 'Comentario agregado',
      comment: newComment,
      commentsCount: updatedPost.comments.length
    });
  } catch (error) {
    console.error('Add comment error:', error);
    
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'ID de post no válido'
      });
    }
    
    res.status(500).json({
      success: false,
      message: 'Error al agregar comentario',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// Eliminar comentario
exports.deleteComment = async (req, res) => {
  try {
    const { commentId } = req.params;
    
    const post = await Post.findById(req.params.id);
    
    if (!post) {
      return res.status(404).json({ 
        success: false,
        message: 'Post no encontrado' 
      });
    }

    const comment = post.comments.id(commentId);
    if (!comment) {
      return res.status(404).json({ 
        success: false,
        message: 'Comentario no encontrado' 
      });
    }

    // Verificar que el usuario es el dueño del comentario o es admin
    if (comment.user.toString() !== req.user.id && !req.user.isAdmin) {
      return res.status(403).json({ 
        success: false,
        message: 'No tienes permiso para eliminar este comentario' 
      });
    }

    comment.deleteOne();
    await post.save();

    res.json({
      success: true,
      message: 'Comentario eliminado exitosamente',
      commentsCount: post.comments.length
    });
  } catch (error) {
    console.error('Delete comment error:', error);
    
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'ID no válido'
      });
    }
    
    res.status(500).json({
      success: false,
      message: 'Error al eliminar comentario',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// Eliminar post
exports.deletePost = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    
    if (!post) {
      return res.status(404).json({ 
        success: false,
        message: 'Post no encontrado' 
      });
    }

    // Verificar que el usuario es el dueño del post o es admin
    if (post.user.toString() !== req.user.id && !req.user.isAdmin) {
      return res.status(403).json({ 
        success: false,
        message: 'No tienes permiso para eliminar este post' 
      });
    }

    await Post.findByIdAndDelete(req.params.id);
    
    res.json({ 
      success: true,
      message: 'Post eliminado exitosamente' 
    });
  } catch (error) {
    console.error('Delete post error:', error);
    
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'ID de post no válido'
      });
    }
    
    res.status(500).json({
      success: false,
      message: 'Error al eliminar post',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};