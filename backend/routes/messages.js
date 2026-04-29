const express = require('express');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const Message = require('../models/Message');
const Contract = require('../models/Contract');
const LandownerContract = require('../models/LandownerContract');
const { getIO } = require('../socket');

const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

const auth = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    if (!token) {
      return res.status(401).json({ message: 'Access denied. No token provided.' });
    }
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    res.status(400).json({ message: 'Invalid token.' });
  }
};

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../uploads/messages');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'message-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|pdf|doc|docx/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    if (mimetype && extname) return cb(null, true);
    cb(new Error('Only image and document files are allowed'));
  }
});

// Get messages for a contract
router.get('/contract/:contractId/:contractType', auth, async (req, res) => {
  try {
    const { contractId, contractType } = req.params;
    const { userId, role } = req.user;

    // Verify user has access to this contract
    let contract;
    if (contractType === 'Contract') {
      contract = await Contract.findById(contractId);
      if (!contract) return res.status(404).json({ message: 'Contract not found' });
      // Verify user is farmer or buyer
      const Farmer = require('../models/Farmer');
      const Buyer = require('../models/Buyer');
      const farmer = await Farmer.findById(contract.farmerId);
      const buyer = await Buyer.findById(contract.buyerId);
      if (farmer?.userId.toString() !== userId && buyer?.userId.toString() !== userId) {
        return res.status(403).json({ message: 'Access denied' });
      }
    } else if (contractType === 'LandownerContract') {
      contract = await LandownerContract.findById(contractId);
      if (!contract) return res.status(404).json({ message: 'Contract not found' });
      // Verify user is farmer or landowner
      const Farmer = require('../models/Farmer');
      const Landowner = require('../models/Landowner');
      const farmer = await Farmer.findById(contract.farmerId);
      const landowner = await Landowner.findById(contract.landownerId);
      if (farmer?.userId.toString() !== userId && landowner?.userId.toString() !== userId) {
        return res.status(403).json({ message: 'Access denied' });
      }
    } else {
      return res.status(400).json({ message: 'Invalid contract type' });
    }

    const messages = await Message.find({ contractId, contractType })
      .populate('senderId', 'email')
      .populate('receiverId', 'email')
      .sort({ createdAt: 1 });

    res.json({ messages });
  } catch (error) {
    console.error('Get messages error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Send a message
router.post('/send', auth, upload.array('attachments', 5), async (req, res) => {
  try {
    const { contractId, contractType, receiverId, receiverRole, message } = req.body;
    const { userId, role } = req.user;

    if (!contractId || !contractType || !receiverId || !receiverRole || !message) {
      return res.status(400).json({ message: 'Missing required fields' });
    }

    // Verify contract exists and user has access
    let contract;
    if (contractType === 'Contract') {
      contract = await Contract.findById(contractId);
      if (!contract) return res.status(404).json({ message: 'Contract not found' });
    } else if (contractType === 'LandownerContract') {
      contract = await LandownerContract.findById(contractId);
      if (!contract) return res.status(404).json({ message: 'Contract not found' });
    } else {
      return res.status(400).json({ message: 'Invalid contract type' });
    }

    // Process attachments
    const attachments = req.files ? req.files.map(file => {
      const ext = path.extname(file.originalname).toLowerCase();
      let fileType = 'image';
      if (ext === '.pdf') fileType = 'pdf';
      else if (['.doc', '.docx'].includes(ext)) fileType = 'document';

      return {
        filename: file.filename,
        originalName: file.originalname,
        path: `/uploads/messages/${file.filename}`,
        fileType,
        uploadedAt: new Date()
      };
    }) : [];

    const newMessage = new Message({
      contractId,
      contractType,
      senderId: userId,
      senderRole: role,
      receiverId,
      receiverRole,
      message,
      attachments
    });

    await newMessage.save();

    // Emit socket event
    try {
      const io = getIO();
      if (io) {
        io.to(`user_${receiverId}`).emit('new_message', {
          message: newMessage,
          contractId,
          contractType
        });
      }
    } catch (e) {}

    res.json({ message: newMessage });
  } catch (error) {
    console.error('Send message error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Mark messages as read
router.put('/read/:contractId/:contractType', auth, async (req, res) => {
  try {
    const { contractId, contractType } = req.params;
    const { userId } = req.user;

    await Message.updateMany(
      { contractId, contractType, receiverId: userId, isRead: false },
      { isRead: true, readAt: new Date() }
    );

    res.json({ message: 'Messages marked as read' });
  } catch (error) {
    console.error('Mark read error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get unread message count
router.get('/unread-count', auth, async (req, res) => {
  try {
    const { userId } = req.user;
    const count = await Message.countDocuments({ receiverId: userId, isRead: false });
    res.json({ count });
  } catch (error) {
    console.error('Get unread count error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;

