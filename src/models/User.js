const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const logger = require('../utils/logger');

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  password_hash: {
    type: String,
    required: true
  },
  full_name: {
    type: String,
    required: true,
    trim: true
  },
  phone: {
    type: String,
    trim: true
  },
  role: {
    type: String,
    enum: ['user', 'admin'],
    default: 'user'
  },
  last_login: {
    type: Date
  }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

// Index for performance
userSchema.index({ role: 1 });

class User {
  static async create(userData) {
    try {
      const {
        email,
        password,
        full_name,
        phone,
        role = 'user'
      } = userData;

      // Hash password
      const saltRounds = 12;
      const hashedPassword = await bcrypt.hash(password, saltRounds);

      const UserModel = mongoose.model('User', userSchema);
      const user = new UserModel({
        email,
        password_hash: hashedPassword,
        full_name,
        phone,
        role
      });

      const savedUser = await user.save();
      
      logger.info(`User created: ${savedUser.email}`);
      
      // Return user without password hash
      return {
        id: savedUser._id,
        email: savedUser.email,
        full_name: savedUser.full_name,
        phone: savedUser.phone,
        role: savedUser.role,
        created_at: savedUser.created_at
      };
    } catch (error) {
      if (error.code === 11000) {
        throw new Error('Email already exists');
      }
      throw error;
    }
  }

  static async findByEmail(email) {
    try {
      const UserModel = mongoose.model('User', userSchema);
      const user = await UserModel.findOne({ email }).lean();
      
      if (!user) return null;
      
      return {
        id: user._id,
        email: user.email,
        password_hash: user.password_hash,
        full_name: user.full_name,
        phone: user.phone,
        role: user.role,
        created_at: user.created_at
      };
    } catch (error) {
      throw error;
    }
  }

  static async findById(id) {
    try {
      const UserModel = mongoose.model('User', userSchema);
      const user = await UserModel.findById(id).lean();
      
      if (!user) return null;
      
      return {
        id: user._id,
        email: user.email,
        full_name: user.full_name,
        phone: user.phone,
        role: user.role,
        created_at: user.created_at,
        updated_at: user.updated_at
      };
    } catch (error) {
      throw error;
    }
  }

  static async validatePassword(plainPassword, hashedPassword) {
    return await bcrypt.compare(plainPassword, hashedPassword);
  }

  static async updateProfile(id, updateData) {
    try {
      const { full_name, phone } = updateData;
      
      const UserModel = mongoose.model('User', userSchema);
      const user = await UserModel.findByIdAndUpdate(
        id,
        {
          ...(full_name && { full_name }),
          ...(phone && { phone }),
          updated_at: new Date()
        },
        { new: true, lean: true }
      );

      if (!user) {
        throw new Error('User not found');
      }
      
      logger.info(`User profile updated: ${id}`);
      
      return {
        id: user._id,
        email: user.email,
        full_name: user.full_name,
        phone: user.phone,
        role: user.role,
        updated_at: user.updated_at
      };
    } catch (error) {
      throw error;
    }
  }

  static async changePassword(id, newPassword) {
    try {
      const saltRounds = 12;
      const password_hash = await bcrypt.hash(newPassword, saltRounds);
      
      const UserModel = mongoose.model('User', userSchema);
      const user = await UserModel.findByIdAndUpdate(
        id,
        {
          password_hash,
          updated_at: new Date()
        },
        { new: true, lean: true }
      );

      if (!user) {
        throw new Error('User not found');
      }
      
      logger.info(`Password changed for user: ${id}`);
      
      return {
        id: user._id,
        email: user.email
      };
    } catch (error) {
      throw error;
    }
  }
}

// Register the model
mongoose.model('User', userSchema);

module.exports = User;