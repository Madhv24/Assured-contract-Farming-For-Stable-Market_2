const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  contractId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    refPath: 'contractType'
  },
  contractType: {
    type: String,
    enum: ['Contract', 'LandownerContract'],
    required: true
  },
  senderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  senderRole: {
    type: String,
    enum: ['farmer', 'landowner', 'buyer'],
    required: true
  },
  receiverId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  receiverRole: {
    type: String,
    enum: ['farmer', 'landowner', 'buyer'],
    required: true
  },
  message: {
    type: String,
    required: true,
    trim: true
  },
  attachments: [{
    filename: String,
    originalName: String,
    path: String,
    fileType: {
      type: String,
      enum: ['image', 'pdf', 'document'],
      default: 'image'
    },
    uploadedAt: {
      type: Date,
      default: Date.now
    }
  }],
  isRead: {
    type: Boolean,
    default: false
  },
  readAt: {
    type: Date
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Index for efficient querying
messageSchema.index({ contractId: 1, createdAt: -1 });
messageSchema.index({ receiverId: 1, isRead: 1 });

module.exports = mongoose.model('Message', messageSchema);

