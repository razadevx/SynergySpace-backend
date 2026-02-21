const express = require('express');
const router = express.Router();
const { protect, companyIsolation, hasPermission } = require('../middleware/auth');

router.use(protect);
router.use(companyIsolation);

// Sale Invoice routes
router.get('/sales', hasPermission('cash.view'), async (req, res) => {
  const SaleInvoice = require('../models/SaleInvoice');
  const { customer, status, from, to, page = 1, limit = 50 } = req.query;
  
  const query = { companyId: req.companyId };
  if (customer) query.customer = customer;
  if (status) query.status = status;
  if (from || to) {
    query.invoiceDate = {};
    if (from) query.invoiceDate.$gte = new Date(from);
    if (to) query.invoiceDate.$lte = new Date(to);
  }
  
  const invoices = await SaleInvoice.find(query)
    .populate('customer', 'name businessName')
    .sort({ invoiceDate: -1 })
    .limit(limit * 1)
    .skip((page - 1) * limit);
  
  const count = await SaleInvoice.countDocuments(query);
  
  res.json({
    success: true,
    data: invoices,
    pagination: { page: parseInt(page), limit: parseInt(limit), total: count, pages: Math.ceil(count / limit) }
  });
});

router.post('/sales', hasPermission('cash.create'), async (req, res) => {
  const SaleInvoice = require('../models/SaleInvoice');
  const invoice = await SaleInvoice.create({
    ...req.body,
    companyId: req.companyId,
    createdBy: req.user._id
  });
  res.status(201).json({ success: true, message: 'Sale invoice created', data: invoice });
});

router.get('/sales/:id', hasPermission('cash.view'), async (req, res) => {
  const SaleInvoice = require('../models/SaleInvoice');
  const invoice = await SaleInvoice.findOne({ _id: req.params.id, companyId: req.companyId })
    .populate('customer', 'name businessName address')
    .populate('items.finishedGood', 'name code');
  if (!invoice) return res.status(404).json({ success: false, message: 'Invoice not found' });
  res.json({ success: true, data: invoice });
});

router.post('/sales/:id/payment', hasPermission('cash.edit'), async (req, res) => {
  const SaleInvoice = require('../models/SaleInvoice');
  const { amount, method, reference, notes } = req.body;
  
  const invoice = await SaleInvoice.findOne({ _id: req.params.id, companyId: req.companyId });
  if (!invoice) return res.status(404).json({ success: false, message: 'Invoice not found' });
  
  invoice.paymentsReceived.push({
    date: new Date(),
    amount,
    method,
    reference,
    notes
  });
  
  invoice.payment.paidAmount += amount;
  invoice.payment.lastPaymentDate = new Date();
  
  if (invoice.payment.paidAmount >= invoice.summary.grandTotal) {
    invoice.payment.status = 'paid';
    invoice.status = 'paid';
  } else {
    invoice.payment.status = 'partial';
  }
  
  await invoice.save();
  res.json({ success: true, message: 'Payment recorded', data: invoice });
});

// Purchase Invoice routes
router.get('/purchases', hasPermission('cash.view'), async (req, res) => {
  const PurchaseInvoice = require('../models/PurchaseInvoice');
  const { supplier, status, from, to, page = 1, limit = 50 } = req.query;
  
  const query = { companyId: req.companyId };
  if (supplier) query.supplier = supplier;
  if (status) query.status = status;
  if (from || to) {
    query.invoiceDate = {};
    if (from) query.invoiceDate.$gte = new Date(from);
    if (to) query.invoiceDate.$lte = new Date(to);
  }
  
  const invoices = await PurchaseInvoice.find(query)
    .populate('supplier', 'businessName')
    .sort({ invoiceDate: -1 })
    .limit(limit * 1)
    .skip((page - 1) * limit);
  
  const count = await PurchaseInvoice.countDocuments(query);
  
  res.json({
    success: true,
    data: invoices,
    pagination: { page: parseInt(page), limit: parseInt(limit), total: count, pages: Math.ceil(count / limit) }
  });
});

router.post('/purchases', hasPermission('cash.create'), async (req, res) => {
  const PurchaseInvoice = require('../models/PurchaseInvoice');
  const invoice = await PurchaseInvoice.create({
    ...req.body,
    companyId: req.companyId,
    createdBy: req.user._id
  });
  res.status(201).json({ success: true, message: 'Purchase invoice created', data: invoice });
});

// Cash Transaction routes
router.get('/transactions', hasPermission('cash.view'), async (req, res) => {
  const CashTransaction = require('../models/CashTransaction');
  const { type, from, to, page = 1, limit = 50 } = req.query;
  
  const query = { companyId: req.companyId };
  if (type) query.type = type;
  if (from || to) {
    query.transactionDate = {};
    if (from) query.transactionDate.$gte = new Date(from);
    if (to) query.transactionDate.$lte = new Date(to);
  }
  
  const transactions = await CashTransaction.find(query)
    .populate('cashAccount', 'name')
    .sort({ transactionDate: -1 })
    .limit(limit * 1)
    .skip((page - 1) * limit);
  
  const count = await CashTransaction.countDocuments(query);
  
  res.json({
    success: true,
    data: transactions,
    pagination: { page: parseInt(page), limit: parseInt(limit), total: count, pages: Math.ceil(count / limit) }
  });
});

router.post('/transactions', hasPermission('cash.create'), async (req, res) => {
  const CashTransaction = require('../models/CashTransaction');
  const transaction = await CashTransaction.create({
    ...req.body,
    companyId: req.companyId,
    createdBy: req.user._id
  });
  res.status(201).json({ success: true, message: 'Transaction created', data: transaction });
});

module.exports = router;
