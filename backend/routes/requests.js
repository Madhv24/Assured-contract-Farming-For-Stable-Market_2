const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const Request = require('../models/Request');
const Landowner = require('../models/Landowner');
const Farmer = require('../models/Farmer');
const Buyer = require('../models/Buyer');
const { getIO, emitAvailabilityUpdate, emitProfileStatusChanged } = require('../socket');
const { createNotification } = require('./notifications');

const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

const auth = async (req, res, next) => {
	try {
		const token = req.header('Authorization')?.replace('Bearer ', '');
		if (!token) return res.status(401).json({ message: 'Access denied. No token provided.' });
		const decoded = jwt.verify(token, JWT_SECRET);
		req.user = decoded;
		next();
	} catch (e) {
		res.status(400).json({ message: 'Invalid token.' });
	}
};

function getModelByRole(role) {
	switch (role) {
		case 'landowner': return Landowner;
		case 'farmer': return Farmer;
		case 'buyer': return Buyer;
		default: return null;
	}
}

// POST /api/requests/send
// body: { receiverRole, receiverProfileId }
router.post('/send', auth, async (req, res) => {
	try {
		const senderRole = req.user.role;
		const senderUserId = req.user.userId;
		const senderModel = getModelByRole(senderRole);
		if (!senderModel) return res.status(400).json({ message: 'Invalid sender role' });

		const senderProfile = await senderModel.findOne({ userId: senderUserId });
		if (!senderProfile) return res.status(404).json({ message: 'Sender profile not found' });

		const { receiverRole, receiverProfileId } = req.body;
		const receiverModel = getModelByRole(receiverRole);
		if (!receiverModel) return res.status(400).json({ message: 'Invalid receiver role' });
		const receiverProfile = await receiverModel.findById(receiverProfileId);
		if (!receiverProfile) return res.status(404).json({ message: 'Receiver profile not found' });
		if (!receiverProfile.isAvailable) return res.status(400).json({ message: 'Receiver is not available' });

		const request = new Request({
			senderUserId,
			senderRole,
			senderProfileId: senderProfile._id,
			receiverUserId: receiverProfile.userId,
			receiverRole,
			receiverProfileId,
			status: 'pending'
		});
		await request.save();

		receiverProfile.requests.push({ requestId: request._id, fromRole: senderRole, fromProfileId: senderProfile._id, status: 'pending' });
		await receiverProfile.save();

		// Create notification
		await createNotification(receiverProfile.userId, {
			type: 'business_request',
			title: 'New Business Request',
			message: `You have received a business request from ${senderProfile.name || senderProfile.companyName || 'a ' + senderRole}`,
			senderId: senderUserId,
			senderRole: senderRole,
			senderName: senderProfile.name || senderProfile.companyName,
			link: '/dashboard?tab=requests',
			relatedId: request._id
		});

		res.json({ message: 'Request sent', requestId: request._id });
	} catch (error) {
		console.error('Send request error:', error);
		res.status(500).json({ message: 'Server error' });
	}
});

// POST /api/requests/accept
// body: { requestId }
router.post('/accept', auth, async (req, res) => {
	try {
		const { requestId } = req.body;
		const request = await Request.findById(requestId);
		if (!request) return res.status(404).json({ message: 'Request not found' });

		const senderModel = getModelByRole(request.senderRole);
		const receiverModel = getModelByRole(request.receiverRole);
		const senderProfile = await senderModel.findById(request.senderProfileId);
		const receiverProfile = await receiverModel.findById(request.receiverProfileId);
		if (!senderProfile || !receiverProfile) return res.status(404).json({ message: 'Profiles not found' });

		const userId = String(req.user.userId);
		const isReceiverAction = request.status === 'pending' && String(request.receiverUserId) === userId;
		const isSenderConfirmation = request.status === 'awaiting_sender' && String(request.senderUserId) === userId;

		if (!isReceiverAction && !isSenderConfirmation) {
			return res.status(403).json({ message: 'Not authorized to accept this request' });
		}

		if (isReceiverAction) {
			request.status = 'awaiting_sender';
			await request.save();

			receiverProfile.requests = (receiverProfile.requests || []).map(r => {
				if (String(r.requestId) === String(request._id)) {
					r.status = 'awaiting_sender';
				}
				return r;
			});
			await receiverProfile.save();

			await createNotification(request.senderUserId, {
				type: 'request_receiver_accepted',
				title: 'Business Request Accepted',
				message: `${receiverProfile.name || receiverProfile.companyName || 'The ' + request.receiverRole} accepted your request. Please confirm to finalize.`,
				senderId: receiverProfile.userId,
				senderRole: request.receiverRole,
				senderName: receiverProfile.name || receiverProfile.companyName,
				link: '/dashboard?tab=requests',
				relatedId: request._id
			});

			return res.json({ message: 'Request accepted. Waiting for sender confirmation.' });
		}

		// Sender confirming after receiver acceptance
		request.status = 'accepted';
		await request.save();

		receiverProfile.requests = (receiverProfile.requests || []).map(r => {
			if (String(r.requestId) === String(request._id)) {
				r.status = 'accepted';
			}
			return r;
		});

		// Update availability and status strings only for landowner-farmer matches
		if (request.senderRole === 'farmer' && request.receiverRole === 'landowner') {
			senderProfile.isAvailable = false;
			receiverProfile.isAvailable = false;
			senderProfile.status = 'Not Available';
			receiverProfile.status = 'Not Available';
		} else if (request.senderRole === 'landowner' && request.receiverRole === 'farmer') {
			senderProfile.isAvailable = false;
			receiverProfile.isAvailable = false;
			senderProfile.status = 'Not Available';
			receiverProfile.status = 'Not Available';
		}
		// For buyer-farmer requests, don't change availability to preserve existing functionality

		// Set matched refs
		if (request.senderRole === 'farmer' && request.receiverRole === 'landowner') {
			senderProfile.matchedLandowner = receiverProfile._id;
			receiverProfile.matchedFarmer = senderProfile._id;
		}
		if (request.senderRole === 'landowner' && request.receiverRole === 'farmer') {
			receiverProfile.matchedLandowner = senderProfile._id;
			senderProfile.matchedFarmer = receiverProfile._id;
		}
		if (request.senderRole === 'farmer' && request.receiverRole === 'buyer') {
			senderProfile.matchedBuyer = receiverProfile._id;
			receiverProfile.matchedFarmer = receiverProfile._id;
		}
		if (request.senderRole === 'buyer' && request.receiverRole === 'farmer') {
			receiverProfile.matchedBuyer = senderProfile._id;
			senderProfile.matchedFarmer = receiverProfile._id;
		}

		await senderProfile.save();
		await receiverProfile.save();

		await createNotification(receiverProfile.userId, {
			type: 'request_fully_accepted',
			title: 'Business Request Confirmed',
			message: `${senderProfile.name || senderProfile.companyName || 'The ' + request.senderRole} confirmed your business request.`,
			senderId: senderProfile.userId,
			senderRole: request.senderRole,
			senderName: senderProfile.name || senderProfile.companyName,
			link: '/dashboard',
			relatedId: request._id
		});

		// Emit socket events only for landowner-farmer matches
		try {
			const io = getIO();
			if (io && (request.senderRole === 'farmer' || request.senderRole === 'landowner')) {
				emitAvailabilityUpdate(request.senderRole, senderProfile._id.toString(), false);
				emitAvailabilityUpdate(request.receiverRole, receiverProfile._id.toString(), false);
				emitProfileStatusChanged(request.senderRole, senderProfile._id.toString(), senderProfile.status, senderProfile.isAvailable);
				emitProfileStatusChanged(request.receiverRole, receiverProfile._id.toString(), receiverProfile.status, receiverProfile.isAvailable);
			}
		} catch (e) {}

		return res.json({ message: 'Request confirmed by both parties.' });
	} catch (error) {
		console.error('Accept request error:', error);
		res.status(500).json({ message: 'Server error' });
	}
});

// POST /api/requests/reject
// body: { requestId }
router.post('/reject', auth, async (req, res) => {
	try {
		const { requestId } = req.body;
		const request = await Request.findById(requestId);
		if (!request) return res.status(404).json({ message: 'Request not found' });

		const senderModel = getModelByRole(request.senderRole);
		const receiverModel = getModelByRole(request.receiverRole);
		const senderProfile = await senderModel.findById(request.senderProfileId);
		const receiverProfile = await receiverModel.findById(request.receiverProfileId);

		const userId = String(req.user.userId);
		const isReceiverAction = request.status === 'pending' && String(request.receiverUserId) === userId;
		const isSenderAction = request.status === 'awaiting_sender' && String(request.senderUserId) === userId;

		if (!isReceiverAction && !isSenderAction) {
			return res.status(403).json({ message: 'Not authorized to reject this request' });
		}

		request.status = 'rejected';
		await request.save();

		if (receiverProfile) {
			receiverProfile.requests = (receiverProfile.requests || []).map(r => {
				if (String(r.requestId) === String(request._id)) r.status = 'rejected';
				return r;
			});
			await receiverProfile.save();
		}

		const notifyUserId = isReceiverAction ? request.senderUserId : request.receiverUserId;
		const notifierProfile = isReceiverAction ? receiverProfile : senderProfile;
		const message =
			isReceiverAction
				? `${notifierProfile?.name || notifierProfile?.companyName || 'The receiver'} rejected your business request.`
				: `${notifierProfile?.name || notifierProfile?.companyName || 'The sender'} declined after your acceptance.`;

		if (notifyUserId) {
			await createNotification(notifyUserId, {
				type: 'request_rejected',
				title: 'Business Request Declined',
				message,
				senderId: notifierProfile?.userId,
				senderRole: isReceiverAction ? request.receiverRole : request.senderRole,
				senderName: notifierProfile?.name || notifierProfile?.companyName,
				link: '/dashboard?tab=requests',
				relatedId: request._id
			});
		}

		res.json({ message: 'Request rejected' });
	} catch (error) {
		console.error('Reject request error:', error);
		res.status(500).json({ message: 'Server error' });
	}
});

// Get requests that need action/visibility for the logged-in user
router.get('/incoming', auth, async (req, res) => {
  try {
    const userId = String(req.user.userId);
    const requests = await Request.find({
      $or: [
        { receiverUserId: userId },
        { senderUserId: userId, status: 'awaiting_sender' }
      ]
    })
      .sort({ createdAt: -1 })
      .lean();

    const result = [];
    for (const r of requests) {
      const senderModel = getModelByRole(r.senderRole);
      const receiverModel = getModelByRole(r.receiverRole);
      const senderProfile = await senderModel.findById(r.senderProfileId).select('name companyName contactInfo').lean();
      const receiverProfile = await receiverModel.findById(r.receiverProfileId).select('name companyName contactInfo').lean();

      const isReceiverPerspective = String(r.receiverUserId) === userId;
      const actionRequired =
        isReceiverPerspective && r.status === 'pending'
          ? 'receiver_accept'
          : (!isReceiverPerspective && r.status === 'awaiting_sender'
            ? 'sender_confirm'
            : null);
      const actionLabel = actionRequired === 'sender_confirm' ? 'Confirm' : actionRequired ? 'Accept' : null;

      let statusText = r.status;
      if (r.status === 'pending') {
        statusText = isReceiverPerspective ? 'Awaiting your decision' : 'Waiting for receiver';
      } else if (r.status === 'awaiting_sender') {
        statusText = isReceiverPerspective ? 'Waiting for sender confirmation' : 'Awaiting your confirmation';
      }

      result.push({
        ...r,
        senderProfile,
        receiverProfile,
        displayRole: isReceiverPerspective ? r.senderRole : r.receiverRole,
        displayProfile: isReceiverPerspective ? senderProfile : receiverProfile,
        isReceiverPerspective,
        actionRequired,
        actionLabel,
        statusText
      });
    }

    res.json({ requests: result });
  } catch (error) {
    console.error('Incoming requests error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;