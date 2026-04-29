const mongoose = require('mongoose');

const farmerBuyerProfileSchema = new mongoose.Schema({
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
  supplyCapacity: { type: String, default: '' },
  cropQuality: { type: String, default: '' },
  cropType: { type: String, default: '' },
  pricing: { type: String, default: '' },
  experience: { type: String, default: '' },
  logisticsStorage: { type: String, default: '' },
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

farmerBuyerProfileSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('FarmerBuyerProfile', farmerBuyerProfileSchema);

