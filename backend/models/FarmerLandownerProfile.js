const mongoose = require('mongoose');

const farmerLandownerProfileSchema = new mongoose.Schema({
  farmerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Farmer',
    required: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  name: { type: String, required: true, trim: true },
  experience: { type: String, default: '' },
  primaryCrop: { type: String, default: '' },
  landCapacity: {
    size: { type: Number, default: 0 },
    unit: { type: String, enum: ['acres', 'hectares', 'sqft'], default: 'acres' }
  },
  workCapacity: { type: String, default: '' },
  toolsMachinery: [{ type: String }],
  availabilityDuration: { type: String, default: '' },
  documents: {
    type: [{
      filename: String,
      originalName: String,
      path: String,
      uploadedAt: { type: Date, default: Date.now }
    }],
    default: []
  },
  notes: { type: String, default: '' },
  status: {
    type: String,
    enum: ['Available', 'Contracted'],
    default: 'Available'
  },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

farmerLandownerProfileSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('FarmerLandownerProfile', farmerLandownerProfileSchema);

