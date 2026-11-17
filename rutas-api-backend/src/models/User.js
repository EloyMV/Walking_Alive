import mongoose from 'mongoose';
import { imageUrlArrayField } from '../utils/urlImage.js';
import { stripUserSecrets } from '../utils/user.js';

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String, trim: true, lowercase: true, minlength: 3, maxlength: 50,
      match: /^[a-z0-9_.-]+$/, unique: true, sparse: true
    },
    roleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Role',
      required: true
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150
    },
    lastName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 150
    },
    passwordHash: {
      type: String,
      required: true,
      select: false
    },
    phone: {
      type: String,
      trim: true,
      default: null,
      maxlength: 30
    },
    url_image: imageUrlArrayField,
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 300
    },
    status: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
      default: 'enabled'
    },
    isActive: {
      type: Boolean,
      default: true
    },
    deletedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true,
    toJSON: { getters: true, transform: stripUserSecrets },
    toObject: { getters: true, transform: stripUserSecrets }
  }
);

export const User = mongoose.model('User', userSchema);
