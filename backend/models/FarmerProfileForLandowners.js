const mongoose = require('mongoose');

const farmerProfileForLandownersSchema = new mongoose.Schema({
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
  experience: {
    type: Number,
    default: 0,
    min: 0
  },
  crop: {
    type: String,
    trim: true,
    default: ''
  },
  landWorkCapacity: {
    size: { type: Number, default: 0 },
    unit: { type: String, enum: ['acres', 'hectares', 'sqft'], default: 'acres' }
  },
  toolsMachinery: [{
    type: String,
    trim: true
  }],
  duration: {
    type: String,
    default: ''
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

farmerProfileForLandownersSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('FarmerProfileForLandowners', farmerProfileForLandownersSchema);

