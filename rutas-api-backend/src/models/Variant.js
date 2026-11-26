import mongoose from 'mongoose';
import { imageUrlArrayField } from '../utils/urlImage.js';

const variantSchema = new mongoose.Schema(
  {
    routeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Route',
      required: true
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: 10000
    },
    sku: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 100
    },
    price: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
      validate: (value) => value != null && /^\d+(\.\d+)?$/.test(value.toString())
    },
    currency: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      match: /^[A-Z]{3}$/
    },
    capacity: {
      type: Number,
      min: 0,
      validate: Number.isInteger,
      required: true
    },
    distanceKm: { type: Number, min: 0.1 },
    difficulty: { type: String, enum: ['fácil', 'moderada', 'difícil'] },
    durationMinutes: { type: Number, min: 1, validate: (value) => value == null || Number.isInteger(value) },
    minimumAge: {
      type: Number,
      min: 0,
      validate: Number.isInteger,
      default: 0
    },
    includesTransport: {
      type: Boolean,
      default: false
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
      default: 'available'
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
    toJSON: { getters: true },
    toObject: { getters: true }
  }
);

// Buscar las variantes disponibles de cada producto y ordenarlas por precio.
variantSchema.index({ routeId: 1, currency: 1, status: 1, isActive: 1, deletedAt: 1, price: 1 });

export const Variant = mongoose.model('Variant', variantSchema);
