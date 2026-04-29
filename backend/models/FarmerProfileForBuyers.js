const mongoose = require('mongoose');

const farmerProfileForBuyersSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  name: {
    type: String,
    trim: true,
    required: true
  },
  supplyCapacity: {
    quantity: { type: Number, default: 0 },
    unit: { type: String, enum: ['kg', 'tons', 'quintals'], default: 'kg' }
  },
  cropQualityType: {
    type: String,
    trim: true,
    default: ''
  },
  pricing: {
    min: { type: Number, default: 0 },
    max: { type: Number, default: 0 },
    unit: { type: String, enum: ['per kg', 'per ton', 'per quintal'], default: 'per kg' }
  },
  experience: {
    type: Number,
    default: 0,
    min: 0
  },
  logisticsStorage: {
    hasStorage: { type: Boolean, default: false },
    storageCapacity: { type: Number, default: 0 },
    storageUnit: { type: String, enum: ['kg', 'tons', 'quintals'], default: 'kg' },
    hasTransport: { type: Boolean, default: false }
  },
  documents: [{
    filename: String,
    originalName: String,
    path: String,
    uploadedAt: {
      type: Date,
      default: Date.now
    }
  }],
  images: [{
    filename: String,
    originalName: String,
    path: String,
    uploadedAt: {
      type: Date,
      default: Date.now
    }
  }],
  notes: {
    type: String,
    default: ''
  },
  isAvailable: {
    type: Boolean,
    default: true
  },
  hasActiveContract: {
    type: Boolean,
    default: false
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

farmerProfileForBuyersSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('FarmerProfileForBuyers', farmerProfileForBuyersSchema);

