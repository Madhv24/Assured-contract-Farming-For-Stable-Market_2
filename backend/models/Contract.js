const mongoose = require('mongoose');

const progressUpdateSchema = new mongoose.Schema({
  step: {
    type: Number,
    required: true,
    min: 1,
    max: 7
  },
  title: {
    type: String,
    required: true
  },
  description: {
    type: String,
    default: ''
  },
  notes: {
    type: String,
    default: ''
  },
  files: [{
    filename: String,
    originalName: String,
    path: String,
    uploadedAt: {
      type: Date,
      default: Date.now
    }
  }],
  status: {
    type: String,
    enum: ['Pending', 'In Progress', 'Completed'],
    default: 'Pending'
  },
  updatedAt: {
    type: Date,
    default: Date.now
  },
  comments: [{
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    role: {
      type: String,
      enum: ['farmer', 'buyer']
    },
    comment: String,
    approvalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending'
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  }]
});

const contractSchema = new mongoose.Schema({
  // Generic parties (optional; for future extensibility across roles)
  partyAId: {
    type: mongoose.Schema.Types.ObjectId,
    refPath: 'roleARef',
  },
  partyBId: {
    type: mongoose.Schema.Types.ObjectId,
    refPath: 'roleBRef',
  },
  roleA: { type: String, enum: ['Farmer', 'Buyer', 'Landowner'] },
  roleB: { type: String, enum: ['Farmer', 'Buyer', 'Landowner'] },
  // Internal refs for dynamic population
  roleARef: { type: String, enum: ['Farmer', 'Buyer', 'Landowner'] },
  roleBRef: { type: String, enum: ['Farmer', 'Buyer', 'Landowner'] },
  title: {
    type: String,
  },
  description: {
    type: String,
  },
  farmerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Farmer',
    required: true
  },
  buyerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Buyer',
    required: true
  },
  documentUrl: {
    type: String,
  },
  cropName: {
    type: String,
    required: true
  },
  quantity: {
    type: Number,
    required: true
  },
  unit: {
    type: String,
    enum: ['kg', 'tons', 'quintals'],
    default: 'kg'
  },
  price: {
    type: Number,
    required: true
  },
  priceUnit: {
    type: String,
    enum: ['per kg', 'per ton', 'per quintal'],
    default: 'per kg'
  },
  contractDate: {
    type: Date,
    default: Date.now
  },
  expectedDeliveryDate: {
    type: Date,
    required: true
  },
  agreementDate: {
    type: Date,
  },
  contractFile: {
    type: String,
  },
  farmerApproved: {
    type: Boolean,
    default: false
  },
  buyerApproved: {
    type: Boolean,
    default: false
  },
  status: {
    type: String,
    enum: ['Pending', 'Active', 'Completed', 'Cancelled'],
    default: 'Pending'
  },
  progressUpdates: [progressUpdateSchema],
  // Additional parameters for Farmer → Buyer
  farmerParameters: {
    cropQualityGrade: {
      type: String,
      enum: ['A', 'B', 'C', 'Premium'],
      default: 'A'
    },
    moisturePercentage: Number,
    cropSize: String,
    harvestDate: Date,
    harvestMethod: {
      type: String,
      enum: ['manual', 'mechanical', 'mixed'],
      default: 'manual'
    },
    packagingType: {
      type: String,
      enum: ['jute_bags', 'plastic_crates', 'loose', 'custom'],
      default: 'jute_bags'
    },
    storageRequirements: {
      hasStorage: Boolean,
      storageDuration: Number, // in days
      storageConditions: String
    },
    transportationResponsibility: {
      type: String,
      enum: ['farmer', 'buyer', 'shared'],
      default: 'buyer'
    }
  },
  // Additional parameters for Buyer → Farmer
  buyerParameters: {
    priceLockGuarantee: {
      type: String,
      enum: ['fixed_price', 'market_based', 'hybrid'],
      default: 'fixed_price'
    },
    qualityVerificationConditions: String,
    deliveryLocation: {
      type: String,
      enum: ['farm_pickup', 'warehouse_drop', 'mandi_delivery'],
      default: 'warehouse_drop'
    },
    deliveryLocationDetails: String,
    paymentMode: {
      type: String,
      enum: ['cash', 'bank_transfer', 'cheque', 'part_payment'],
      default: 'bank_transfer'
    },
    paymentSchedule: String,
    returnPolicy: String
  },
  contractDocuments: [{
    filename: String,
    originalName: String,
    path: String,
    uploadedAt: {
      type: Date,
      default: Date.now
    }
  }],
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

contractSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('Contract', contractSchema);

