const express = require('express');
const router = express.Router();
const { protect, companyIsolation, hasPermission } = require('../middleware/auth');

router.use(protect);
router.use(companyIsolation);

// Worker Activity routes
router.get('/activities', hasPermission('workers.view'), async (req, res) => {
  const WorkerActivity = require('../models/WorkerActivity');
  const { workerId, date, from, to, page = 1, limit = 50 } = req.query;
  
  const query = { companyId: req.companyId };
  if (workerId) query.workerId = workerId;
  if (date) query.date = new Date(date);
  if (from || to) {
    query.date = {};
    if (from) query.date.$gte = new Date(from);
    if (to) query.date.$lte = new Date(to);
  }
  
  const activities = await WorkerActivity.find(query)
    .populate('workerId', 'firstName lastName code')
    .populate('production.batchId', 'batchNumber')
    .sort({ date: -1 })
    .limit(limit * 1)
    .skip((page - 1) * limit);
  
  const count = await WorkerActivity.countDocuments(query);
  
  res.json({
    success: true,
    data: activities,
    pagination: { page: parseInt(page), limit: parseInt(limit), total: count, pages: Math.ceil(count / limit) }
  });
});

router.post('/activities', hasPermission('workers.create'), async (req, res) => {
  const WorkerActivity = require('../models/WorkerActivity');
  const activity = await WorkerActivity.create({
    ...req.body,
    companyId: req.companyId,
    createdBy: req.user._id
  });
  res.status(201).json({ success: true, message: 'Activity recorded', data: activity });
});

router.put('/activities/:id/approve', hasPermission('workers.edit'), async (req, res) => {
  const WorkerActivity = require('../models/WorkerActivity');
  const activity = await WorkerActivity.findOneAndUpdate(
    { _id: req.params.id, companyId: req.companyId },
    { status: 'approved', approvedBy: req.user._id, approvedAt: new Date() },
    { new: true }
  );
  if (!activity) return res.status(404).json({ success: false, message: 'Activity not found' });
  res.json({ success: true, message: 'Activity approved', data: activity });
});

// Worker Payment routes
router.get('/payments', hasPermission('workers.view'), async (req, res) => {
  const WorkerPayment = require('../models/WorkerPayment');
  const { workerId, period, status, page = 1, limit = 50 } = req.query;
  
  const query = { companyId: req.companyId };
  if (workerId) query.workerId = workerId;
  if (status) query.status = status;
  
  const payments = await WorkerPayment.find(query)
    .populate('workerId', 'firstName lastName code')
    .sort({ paymentDate: -1 })
    .limit(limit * 1)
    .skip((page - 1) * limit);
  
  const count = await WorkerPayment.countDocuments(query);
  
  res.json({
    success: true,
    data: payments,
    pagination: { page: parseInt(page), limit: parseInt(limit), total: count, pages: Math.ceil(count / limit) }
  });
});

router.post('/payments', hasPermission('workers.create'), async (req, res) => {
  const WorkerPayment = require('../models/WorkerPayment');
  const payment = await WorkerPayment.create({
    ...req.body,
    companyId: req.companyId,
    createdBy: req.user._id
  });
  res.status(201).json({ success: true, message: 'Payment created', data: payment });
});

router.put('/payments/:id/pay', hasPermission('workers.edit'), async (req, res) => {
  const WorkerPayment = require('../models/WorkerPayment');
  const payment = await WorkerPayment.findOneAndUpdate(
    { _id: req.params.id, companyId: req.companyId },
    { status: 'paid', paidBy: req.user._id, paidAt: new Date() },
    { new: true }
  );
  if (!payment) return res.status(404).json({ success: false, message: 'Payment not found' });
  res.json({ success: true, message: 'Payment marked as paid', data: payment });
});

module.exports = router;
