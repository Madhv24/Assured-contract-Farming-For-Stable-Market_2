const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  type: {
    type: String,
    enum: [
      'business_request',
      'request_accepted',
      'request_rejected',
      'contract_request',
      'contract_created',
      'contract_approved',
      'progress_update',
      'new_message',
      'contract_completed'
    ],
    required: true
  },
  title: {
    type: String,
    required: true
  },
  message: {
    type: String,
    required: true
  },
  senderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  senderRole: {
    type: String,
    enum: ['farmer', 'landowner', 'buyer']
  },
  senderName: {
    type: String
  },
  link: {
    type: String // URL to relevant screen
  },
  relatedId: {
    type: mongoose.Schema.Types.ObjectId // ID of related entity (contract, request, etc.)
  },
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
notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);

