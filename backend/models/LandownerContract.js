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
      enum: ['farmer', 'landowner']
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

const landownerContractSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true
  },
  description: {
    type: String,
    required: true
  },
  farmerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Farmer',
    required: true
  },
  landownerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Landowner',
    required: true
  },
  landDetails: {
    size: Number,
    unit: {
      type: String,
      enum: ['acres', 'hectares', 'sqft'],
      default: 'acres'
    },
    location: String,
    soilType: String
  },
  contractTerms: {
    duration: Number, // in months
    startDate: Date,
    endDate: Date,
    rentAmount: Number,
    rentUnit: {
      type: String,
      enum: ['per month', 'per acre', 'per hectare'],
      default: 'per month'
    }
  },
  // Additional parameters for Farmer → Landowner
  farmerParameters: {
    typeOfCropPlanned: String,
    irrigationResponsibility: {
      type: String,
      enum: ['farmer', 'landowner', 'shared'],
      default: 'farmer'
    },
    soilPreparationResponsibility: {
      type: String,
      enum: ['farmer', 'landowner', 'shared'],
      default: 'farmer'
    },
    profitSharingAgreement: {
      type: String,
      enum: ['fixed_rent', 'percentage_sharing'],
      default: 'fixed_rent'
    },
    profitSharingPercentage: Number, // if percentage_sharing
    requiredMachineryTools: [String]
  },
  // Additional parameters for Landowner → Farmer
  landownerParameters: {
    landFertilitySoilReport: String,
    landUsageRestrictions: String,
    accessBoundariesMap: String,
    waterAvailabilityGuarantee: String,
    compensationTermsForDamage: String
  },
  contractFile: {
    filename: String,
    originalName: String,
    path: String
  },
  farmerApproved: {
    type: Boolean,
    default: false
  },
  landownerApproved: {
    type: Boolean,
    default: false
  },
  status: {
    type: String,
    enum: ['Pending', 'Active', 'Completed', 'Cancelled'],
    default: 'Pending'
  },
  progressUpdates: [progressUpdateSchema],
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Update timestamp on save
landownerContractSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('LandownerContract', landownerContractSchema);
