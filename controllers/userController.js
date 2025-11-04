const User = require('../models/User');
const Post = require('../models/Post');

// Obtener perfil de usuario por ID
exports.getUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .select('-password -email')
      .lean();
    
    if (!user) {
      return res.status(404).json({ 
        success: false,
        message: 'Usuario no encontrado' 
      });
    }

    // Obtener posts del usuario
    const posts = await Post.find({ user: req.params.id })
      .populate('user', 'username profilePicture')
      .sort({ createdAt: -1 })
      .lean();

    // Obtener estadísticas
    const postCount = await Post.countDocuments({ user: req.params.id });
    const totalLikes = posts.reduce((sum, post) => sum + post.likes.length, 0);
    const totalFunReactions = posts.reduce((sum, post) => sum + post.funReactions.length, 0);

    res.json({
      success: true,
      user: {
        ...user,
        stats: {
          postCount,
          totalLikes,
          totalFunReactions
        }
      },
      posts
    });
  } catch (error) {
    console.error('Get user profile error:', error);
    
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'ID de usuario no válido'
      });
    }
    
    res.status(500).json({
      success: false,
      message: 'Error al obtener perfil de usuario',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// Actualizar perfil de usuario
exports.updateProfile = async (req, res) => {
  try {
    const { username, bio } = req.body;
    const updates = {};

    if (username !== undefined) updates.username = username;
    if (bio !== undefined) updates.bio = bio;

    // Verificar si el username ya existe (excluyendo el usuario actual)
    if (username) {
      const existingUser = await User.findOne({ 
        username, 
        _id: { $ne: req.user.id } 
      });
      
      if (existingUser) {
        return res.status(400).json({
          success: false,
          message: 'El nombre de usuario ya está en uso'
        });
      }
    }

    const user = await User.findByIdAndUpdate(
      req.user.id,
      updates,
      { new: true, runValidators: true }
    ).select('-password');

    res.json({
      success: true,
      message: 'Perfil actualizado exitosamente',
      user
    });
  } catch (error) {
    console.error('Update profile error:', error);
    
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
      message: 'Error al actualizar perfil',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// Buscar usuarios
exports.searchUsers = async (req, res) => {
  try {
    const { query } = req.query;
    
    if (!query || query.length < 2) {
      return res.status(400).json({
        success: false,
        message: 'La búsqueda debe tener al menos 2 caracteres'
      });
    }

    const users = await User.find({
      $or: [
        { username: { $regex: query, $options: 'i' } },
        { bio: { $regex: query, $options: 'i' } }
      ],
      isBlocked: false
    })
    .select('username profilePicture bio createdAt')
    .limit(20)
    .lean();

    res.json({
      success: true,
      users,
      count: users.length
    });
  } catch (error) {
    console.error('Search users error:', error);
    res.status(500).json({
      success: false,
      message: 'Error al buscar usuarios',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};