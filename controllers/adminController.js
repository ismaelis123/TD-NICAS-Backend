const User = require('../models/User');
const Post = require('../models/Post');

// Obtener todos los usuarios
exports.getAllUsers = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const users = await User.find()
      .select('-password')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const total = await User.countDocuments();

    // Enriquecer usuarios con estadísticas
    const enrichedUsers = await Promise.all(
      users.map(async (user) => {
        const postCount = await Post.countDocuments({ user: user._id });
        return {
          ...user,
          postCount
        };
      })
    );

    res.json({
      success: true,
      users: enrichedUsers,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalUsers: total,
        hasNext: page < Math.ceil(total / limit),
        hasPrev: page > 1
      }
    });
  } catch (error) {
    console.error('Get all users error:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener usuarios',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// Bloquear/Desbloquear usuario
exports.toggleBlockUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    
    if (!user) {
      return res.status(404).json({ 
        success: false,
        message: 'Usuario no encontrado' 
      });
    }

    // No permitir bloquear a otros admins
    if (user.isAdmin && req.user.id !== user._id.toString()) {
      return res.status(403).json({ 
        success: false,
        message: 'No puedes bloquear a otro administrador' 
      });
    }

    user.isBlocked = !user.isBlocked;
    await user.save();

    res.json({
      success: true,
      message: `Usuario ${user.isBlocked ? 'bloqueado' : 'desbloqueado'} exitosamente`,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        isAdmin: user.isAdmin,
        isBlocked: user.isBlocked,
        createdAt: user.createdAt
      }
    });
  } catch (error) {
    console.error('Toggle block user error:', error);
    
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'ID de usuario no válido'
      });
    }
    
    res.status(500).json({
      success: false,
      message: 'Error al bloquear/desbloquear usuario',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// Eliminar usuario
exports.deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    
    if (!user) {
      return res.status(404).json({ 
        success: false,
        message: 'Usuario no encontrado' 
      });
    }

    // No permitir eliminar a otros admins
    if (user.isAdmin) {
      return res.status(403).json({ 
        success: false,
        message: 'No puedes eliminar a otro administrador' 
      });
    }

    // No permitir auto-eliminación para admins
    if (user._id.toString() === req.user.id) {
      return res.status(403).json({ 
        success: false,
        message: 'No puedes eliminarte a ti mismo' 
      });
    }

    // Eliminar todos los posts del usuario
    await Post.deleteMany({ user: user._id });
    await User.findByIdAndDelete(user._id);

    res.json({ 
      success: true,
      message: 'Usuario y sus posts eliminados exitosamente' 
    });
  } catch (error) {
    console.error('Delete user error:', error);
    
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'ID de usuario no válido'
      });
    }
    
    res.status(500).json({
      success: false,
      message: 'Error al eliminar usuario',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// Obtener todos los posts (vista admin)
exports.getAllPosts = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const posts = await Post.find()
      .populate('user', 'username email profilePicture')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const total = await Post.countDocuments();

    // Enriquecer posts
    const enrichedPosts = posts.map(post => ({
      ...post,
      likesCount: post.likes.length,
      funReactionsCount: post.funReactions.length,
      commentsCount: post.comments.length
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
    console.error('Get all posts error:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener posts',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// Eliminar post (admin)
exports.deletePostAdmin = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    
    if (!post) {
      return res.status(404).json({ 
        success: false,
        message: 'Post no encontrado' 
      });
    }

    await Post.findByIdAndDelete(req.params.id);
    
    res.json({ 
      success: true,
      message: 'Post eliminado exitosamente por administrador' 
    });
  } catch (error) {
    console.error('Delete post admin error:', error);
    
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

// Obtener estadísticas
exports.getStats = async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const totalPosts = await Post.countDocuments();
    const totalAdmins = await User.countDocuments({ isAdmin: true });
    const blockedUsers = await User.countDocuments({ isBlocked: true });
    const activeUsers = totalUsers - blockedUsers;

    // Posts por día (últimos 7 días)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const postsLast7Days = await Post.aggregate([
      {
        $match: {
          createdAt: { $gte: sevenDaysAgo }
        }
      },
      {
        $group: {
          _id: {
            $dateToString: { format: "%Y-%m-%d", date: "$createdAt" }
          },
          count: { $sum: 1 }
        }
      },
      {
        $sort: { _id: 1 }
      }
    ]);

    // Usuarios nuevos por día (últimos 7 días)
    const usersLast7Days = await User.aggregate([
      {
        $match: {
          createdAt: { $gte: sevenDaysAgo }
        }
      },
      {
        $group: {
          _id: {
            $dateToString: { format: "%Y-%m-%d", date: "$createdAt" }
          },
          count: { $sum: 1 }
        }
      },
      {
        $sort: { _id: 1 }
      }
    ]);

    // Posts más populares
    const popularPosts = await Post.aggregate([
      {
        $project: {
          user: 1,
          caption: 1,
          image: 1,
          createdAt: 1,
          totalReactions: { $add: [{ $size: "$likes" }, { $size: "$funReactions" }] },
          totalComments: { $size: "$comments" }
        }
      },
      {
        $sort: { totalReactions: -1, totalComments: -1 }
      },
      {
        $limit: 5
      },
      {
        $lookup: {
          from: 'users',
          localField: 'user',
          foreignField: '_id',
          as: 'user'
        }
      },
      {
        $unwind: '$user'
      },
      {
        $project: {
          'user.password': 0,
          'user.email': 0
        }
      }
    ]);

    res.json({
      success: true,
      stats: {
        totalUsers,
        totalPosts,
        totalAdmins,
        blockedUsers,
        activeUsers,
        postsLast7Days,
        usersLast7Days,
        popularPosts
      }
    });
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener estadísticas',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};