const { 
  Section, Unit, MaterialType, RawMaterial, 
  Worker, Supplier, Customer, FinishedGood 
} = require('../models');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const logger = require('../config/logger');

// ============ SECTIONS ============

// Transform section for frontend (add status, flatten name)
const transformSection = (s) => {
  const doc = s && typeof s.toObject === 'function' ? s.toObject() : (s || {});
  return {
    ...doc,
    _id: doc._id,
    companyId: doc.companyId,
    code: doc.code,
    sectionGroup: doc.sectionGroup || doc.name?.en || '',
    mainSection: doc.mainSection || '',
    subSection: doc.subSection || '',
    isNonMaterial: doc.isNonMaterial || false,
    description: doc.description?.en || doc.description,
    status: doc.isActive !== false ? 'active' : 'inactive',
  };
};

exports.getSections = asyncHandler(async (req, res) => {
  const { page = 1, limit = 50, search, type } = req.query;
  const query = { isActive: true };
  if (req.companyId) query.companyId = req.companyId;
  
  if (type) query.type = type;
  if (search) {
    query.$or = [
      { 'name.en': { $regex: search, $options: 'i' } },
      { code: { $regex: search, $options: 'i' } },
      { sectionGroup: { $regex: search, $options: 'i' } },
      { mainSection: { $regex: search, $options: 'i' } },
      { subSection: { $regex: search, $options: 'i' } }
    ];
  }
  
  const sections = await Section.find(query)
    .sort({ createdAt: -1 })
    .limit(limit * 1)
    .skip((page - 1) * limit)
    .lean();
  
  const count = await Section.countDocuments(query);
  const transformed = sections.map((s) => transformSection(s));
  
  res.status(200).json({
    success: true,
    data: transformed,
    pagination: { page: parseInt(page), limit: parseInt(limit), total: count, pages: Math.ceil(count / limit) }
  });
});

exports.getSection = asyncHandler(async (req, res, next) => {
  const q = { _id: req.params.id };
  if (req.companyId) q.companyId = req.companyId;
  const section = await Section.findOne(q);
  if (!section) return next(new AppError('Section not found', 404));
  res.status(200).json({ success: true, data: transformSection(section) });
});

exports.createSection = asyncHandler(async (req, res) => {
  const payload = {
    ...req.body,
    companyId: req.companyId,
    createdBy: req.user._id,
    sectionGroup: req.body.sectionGroup,
    mainSection: req.body.mainSection,
    subSection: req.body.subSection,
    isNonMaterial: req.body.isNonMaterial || false,
    name: req.body.mainSection ? { en: req.body.mainSection } : { en: req.body.subSection || 'Section' }
  };
  if (!payload.code) payload.code = `SEC${Date.now().toString(36).toUpperCase()}`;
  const section = await Section.create(payload);
  logger.info(`Section created: ${section.code} by ${req.user.email}`);
  res.status(201).json({ success: true, message: 'Section created successfully', data: transformSection(section) });
});

exports.updateSection = asyncHandler(async (req, res, next) => {
  const q = { _id: req.params.id };
  if (req.companyId) q.companyId = req.companyId;
  const section = await Section.findOneAndUpdate(
    q,
    { ...req.body, sectionGroup: req.body.sectionGroup, mainSection: req.body.mainSection, subSection: req.body.subSection, isNonMaterial: req.body.isNonMaterial, updatedBy: req.user._id },
    { new: true, runValidators: true }
  );
  if (!section) return next(new AppError('Section not found', 404));
  res.status(200).json({ success: true, message: 'Section updated successfully', data: transformSection(section) });
});

exports.deleteSection = asyncHandler(async (req, res, next) => {
  const q = { _id: req.params.id };
  if (req.companyId) q.companyId = req.companyId;
  const section = await Section.findOneAndUpdate(
    q,
    { isActive: false, updatedBy: req.user._id },
    { new: true }
  );
  if (!section) return next(new AppError('Section not found', 404));
  res.status(200).json({ success: true, message: 'Section deleted successfully' });
});

// ============ UNITS ============

exports.getUnits = asyncHandler(async (req, res) => {
  const { type } = req.query;
  const query = { companyId: req.companyId, isActive: true };
  if (type) query.type = type;
  
  const units = await Unit.find(query).sort({ type: 1, name: 1 });
  res.status(200).json({ success: true, data: units });
});

exports.createUnit = asyncHandler(async (req, res) => {
  const unit = await Unit.create({
    ...req.body,
    companyId: req.companyId,
    createdBy: req.user._id
  });
  res.status(201).json({ success: true, message: 'Unit created successfully', data: unit });
});

exports.updateUnit = asyncHandler(async (req, res, next) => {
  const unit = await Unit.findOneAndUpdate(
    { _id: req.params.id, companyId: req.companyId },
    { ...req.body, updatedBy: req.user._id },
    { new: true, runValidators: true }
  );
  if (!unit) return next(new AppError('Unit not found', 404));
  res.status(200).json({ success: true, message: 'Unit updated successfully', data: unit });
});

exports.deleteUnit = asyncHandler(async (req, res, next) => {
  const unit = await Unit.findOneAndUpdate(
    { _id: req.params.id, companyId: req.companyId },
    { isActive: false, updatedBy: req.user._id },
    { new: true }
  );
  if (!unit) return next(new AppError('Unit not found', 404));
  res.status(200).json({ success: true, message: 'Unit deleted successfully' });
});

// ============ MATERIAL TYPES ============

exports.getMaterialTypes = asyncHandler(async (req, res) => {
  const { category } = req.query;
  const query = { companyId: req.companyId, isActive: true };
  if (category) query.category = category;
  
  const types = await MaterialType.find(query).sort({ category: 1, name: 1 });
  res.status(200).json({ success: true, data: types });
});

exports.createMaterialType = asyncHandler(async (req, res) => {
  const type = await MaterialType.create({
    ...req.body,
    companyId: req.companyId,
    createdBy: req.user._id
  });
  res.status(201).json({ success: true, message: 'Material type created successfully', data: type });
});

exports.updateMaterialType = asyncHandler(async (req, res, next) => {
  const type = await MaterialType.findOneAndUpdate(
    { _id: req.params.id, companyId: req.companyId },
    { ...req.body, updatedBy: req.user._id },
    { new: true, runValidators: true }
  );
  if (!type) return next(new AppError('Material type not found', 404));
  res.status(200).json({ success: true, message: 'Material type updated successfully', data: type });
});

exports.deleteMaterialType = asyncHandler(async (req, res, next) => {
  const type = await MaterialType.findOneAndUpdate(
    { _id: req.params.id, companyId: req.companyId },
    { isActive: false, updatedBy: req.user._id },
    { new: true }
  );
  if (!type) return next(new AppError('Material type not found', 404));
  res.status(200).json({ success: true, message: 'Material type deleted successfully' });
});

// ============ RAW MATERIALS ============

exports.getRawMaterials = asyncHandler(async (req, res) => {
  const { page = 1, limit = 50, search, materialType, lowStock } = req.query;
  const query = { isActive: true };
  if (req.companyId) query.companyId = req.companyId;
  
  if (materialType) query.materialType = materialType;
  if (search) {
    query.$or = [
      { 'name.en': { $regex: search, $options: 'i' } },
      { code: { $regex: search, $options: 'i' } }
    ];
  }
  
  const materials = await RawMaterial.find(query)
    .populate('materialType', 'name category')
    .populate('unit', 'symbol')
    .sort({ createdAt: -1 })
    .limit(limit * 1)
    .skip((page - 1) * limit);
  
  const count = await RawMaterial.countDocuments(query);
  
  res.status(200).json({
    success: true,
    data: materials,
    pagination: { page: parseInt(page), limit: parseInt(limit), total: count, pages: Math.ceil(count / limit) }
  });
});

exports.getRawMaterial = asyncHandler(async (req, res, next) => {
  const material = await RawMaterial.findOne({ _id: req.params.id, companyId: req.companyId })
    .populate('materialType', 'name category')
    .populate('unit', 'name symbol');
  if (!material) return next(new AppError('Raw material not found', 404));
  res.status(200).json({ success: true, data: material });
});

exports.createRawMaterial = asyncHandler(async (req, res) => {
  const material = await RawMaterial.create({
    ...req.body,
    companyId: req.companyId,
    createdBy: req.user._id
  });
  res.status(201).json({ success: true, message: 'Raw material created successfully', data: material });
});

exports.updateRawMaterial = asyncHandler(async (req, res, next) => {
  const material = await RawMaterial.findOneAndUpdate(
    { _id: req.params.id, companyId: req.companyId },
    { ...req.body, updatedBy: req.user._id },
    { new: true, runValidators: true }
  );
  if (!material) return next(new AppError('Raw material not found', 404));
  res.status(200).json({ success: true, message: 'Raw material updated successfully', data: material });
});

exports.deleteRawMaterial = asyncHandler(async (req, res, next) => {
  const material = await RawMaterial.findOneAndUpdate(
    { _id: req.params.id, companyId: req.companyId },
    { isActive: false, updatedBy: req.user._id },
    { new: true }
  );
  if (!material) return next(new AppError('Raw material not found', 404));
  res.status(200).json({ success: true, message: 'Raw material deleted successfully' });
});

// ============ WORKERS ============

exports.getWorkers = asyncHandler(async (req, res) => {
  const { page = 1, limit = 50, search, department, status, workerType } = req.query;
  const query = {};
  if (req.companyId) query.companyId = req.companyId;
  
  if (department) query.department = department;
  if (status) query.status = status;
  if (workerType) query.workerType = workerType;
  if (search) {
    query.$or = [
      { firstName: { $regex: search, $options: 'i' } },
      { lastName: { $regex: search, $options: 'i' } },
      { code: { $regex: search, $options: 'i' } },
      { cnic: { $regex: search, $options: 'i' } }
    ];
  }
  
  const workers = await Worker.find(query)
    .populate('department', 'name code')
    .sort({ createdAt: -1 })
    .limit(limit * 1)
    .skip((page - 1) * limit);
  
  const count = await Worker.countDocuments(query);
  
  res.status(200).json({
    success: true,
    data: workers,
    pagination: { page: parseInt(page), limit: parseInt(limit), total: count, pages: Math.ceil(count / limit) }
  });
});

exports.getWorker = asyncHandler(async (req, res, next) => {
  const worker = await Worker.findOne({ _id: req.params.id, companyId: req.companyId })
    .populate('department', 'name code');
  if (!worker) return next(new AppError('Worker not found', 404));
  res.status(200).json({ success: true, data: worker });
});

exports.createWorker = asyncHandler(async (req, res) => {
  const worker = await Worker.create({
    ...req.body,
    companyId: req.companyId,
    createdBy: req.user._id
  });
  res.status(201).json({ success: true, message: 'Worker created successfully', data: worker });
});

exports.updateWorker = asyncHandler(async (req, res, next) => {
  const worker = await Worker.findOneAndUpdate(
    { _id: req.params.id, companyId: req.companyId },
    { ...req.body, updatedBy: req.user._id },
    { new: true, runValidators: true }
  );
  if (!worker) return next(new AppError('Worker not found', 404));
  res.status(200).json({ success: true, message: 'Worker updated successfully', data: worker });
});

exports.deleteWorker = asyncHandler(async (req, res, next) => {
  const worker = await Worker.findOneAndUpdate(
    { _id: req.params.id, companyId: req.companyId },
    { isActive: false, status: 'terminated', updatedBy: req.user._id },
    { new: true }
  );
  if (!worker) return next(new AppError('Worker not found', 404));
  res.status(200).json({ success: true, message: 'Worker deleted successfully' });
});

// ============ SUPPLIERS ============

exports.getSuppliers = asyncHandler(async (req, res) => {
  const { page = 1, limit = 50, search, type } = req.query;
  const query = { isActive: true };
  if (req.companyId) query.companyId = req.companyId;
  
  if (type) query.type = type;
  if (search) {
    query.$or = [
      { businessName: { $regex: search, $options: 'i' } },
      { code: { $regex: search, $options: 'i' } },
      { 'contactPerson.name': { $regex: search, $options: 'i' } }
    ];
  }
  
  const suppliers = await Supplier.find(query)
    .sort({ businessName: 1 })
    .limit(limit * 1)
    .skip((page - 1) * limit);
  
  const count = await Supplier.countDocuments(query);
  
  res.status(200).json({
    success: true,
    data: suppliers,
    pagination: { page: parseInt(page), limit: parseInt(limit), total: count, pages: Math.ceil(count / limit) }
  });
});

exports.getSupplier = asyncHandler(async (req, res, next) => {
  const supplier = await Supplier.findOne({ _id: req.params.id, companyId: req.companyId });
  if (!supplier) return next(new AppError('Supplier not found', 404));
  res.status(200).json({ success: true, data: supplier });
});

exports.createSupplier = asyncHandler(async (req, res) => {
  const supplier = await Supplier.create({
    ...req.body,
    companyId: req.companyId,
    createdBy: req.user._id
  });
  res.status(201).json({ success: true, message: 'Supplier created successfully', data: supplier });
});

exports.updateSupplier = asyncHandler(async (req, res, next) => {
  const supplier = await Supplier.findOneAndUpdate(
    { _id: req.params.id, companyId: req.companyId },
    { ...req.body, updatedBy: req.user._id },
    { new: true, runValidators: true }
  );
  if (!supplier) return next(new AppError('Supplier not found', 404));
  res.status(200).json({ success: true, message: 'Supplier updated successfully', data: supplier });
});

exports.deleteSupplier = asyncHandler(async (req, res, next) => {
  const supplier = await Supplier.findOneAndUpdate(
    { _id: req.params.id, companyId: req.companyId },
    { isActive: false, updatedBy: req.user._id },
    { new: true }
  );
  if (!supplier) return next(new AppError('Supplier not found', 404));
  res.status(200).json({ success: true, message: 'Supplier deleted successfully' });
});

// ============ CUSTOMERS ============

exports.getCustomers = asyncHandler(async (req, res) => {
  const { page = 1, limit = 50, search, customerType, category } = req.query;
  const query = { isActive: true };
  if (req.companyId) query.companyId = req.companyId;
  
  if (customerType) query.customerType = customerType;
  if (category) query.category = category;
  if (search) {
    query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { businessName: { $regex: search, $options: 'i' } },
      { code: { $regex: search, $options: 'i' } },
      { mobile: { $regex: search, $options: 'i' } }
    ];
  }
  
  const customers = await Customer.find(query)
    .sort({ name: 1 })
    .limit(limit * 1)
    .skip((page - 1) * limit);
  
  const count = await Customer.countDocuments(query);
  
  res.status(200).json({
    success: true,
    data: customers,
    pagination: { page: parseInt(page), limit: parseInt(limit), total: count, pages: Math.ceil(count / limit) }
  });
});

exports.getCustomer = asyncHandler(async (req, res, next) => {
  const customer = await Customer.findOne({ _id: req.params.id, companyId: req.companyId });
  if (!customer) return next(new AppError('Customer not found', 404));
  res.status(200).json({ success: true, data: customer });
});

exports.createCustomer = asyncHandler(async (req, res) => {
  const customer = await Customer.create({
    ...req.body,
    companyId: req.companyId,
    createdBy: req.user._id
  });
  res.status(201).json({ success: true, message: 'Customer created successfully', data: customer });
});

exports.updateCustomer = asyncHandler(async (req, res, next) => {
  const customer = await Customer.findOneAndUpdate(
    { _id: req.params.id, companyId: req.companyId },
    { ...req.body, updatedBy: req.user._id },
    { new: true, runValidators: true }
  );
  if (!customer) return next(new AppError('Customer not found', 404));
  res.status(200).json({ success: true, message: 'Customer updated successfully', data: customer });
});

exports.deleteCustomer = asyncHandler(async (req, res, next) => {
  const customer = await Customer.findOneAndUpdate(
    { _id: req.params.id, companyId: req.companyId },
    { isActive: false, updatedBy: req.user._id },
    { new: true }
  );
  if (!customer) return next(new AppError('Customer not found', 404));
  res.status(200).json({ success: true, message: 'Customer deleted successfully' });
});

// ============ FINISHED GOODS ============

exports.getFinishedGoods = asyncHandler(async (req, res) => {
  const { page = 1, limit = 50, search, category } = req.query;
  const query = { isActive: true };
  if (req.companyId) query.companyId = req.companyId;
  
  if (category) query.category = category;
  if (search) {
    query.$or = [
      { 'name.en': { $regex: search, $options: 'i' } },
      { code: { $regex: search, $options: 'i' } }
    ];
  }
  
  const products = await FinishedGood.find(query)
    .populate('unit', 'symbol')
    .sort({ createdAt: -1 })
    .limit(limit * 1)
    .skip((page - 1) * limit);
  
  const count = await FinishedGood.countDocuments(query);
  
  res.status(200).json({
    success: true,
    data: products,
    pagination: { page: parseInt(page), limit: parseInt(limit), total: count, pages: Math.ceil(count / limit) }
  });
});

exports.getFinishedGood = asyncHandler(async (req, res, next) => {
  const product = await FinishedGood.findOne({ _id: req.params.id, companyId: req.companyId })
    .populate('unit', 'name symbol')
    .populate('production.composition', 'name');
  if (!product) return next(new AppError('Finished good not found', 404));
  res.status(200).json({ success: true, data: product });
});

exports.createFinishedGood = asyncHandler(async (req, res) => {
  const product = await FinishedGood.create({
    ...req.body,
    companyId: req.companyId,
    createdBy: req.user._id
  });
  res.status(201).json({ success: true, message: 'Finished good created successfully', data: product });
});

exports.updateFinishedGood = asyncHandler(async (req, res, next) => {
  const product = await FinishedGood.findOneAndUpdate(
    { _id: req.params.id, companyId: req.companyId },
    { ...req.body, updatedBy: req.user._id },
    { new: true, runValidators: true }
  );
  if (!product) return next(new AppError('Finished good not found', 404));
  res.status(200).json({ success: true, message: 'Finished good updated successfully', data: product });
});

exports.deleteFinishedGood = asyncHandler(async (req, res, next) => {
  const product = await FinishedGood.findOneAndUpdate(
    { _id: req.params.id, companyId: req.companyId },
    { isActive: false, status: 'discontinued', updatedBy: req.user._id },
    { new: true }
  );
  if (!product) return next(new AppError('Finished good not found', 404));
  res.status(200).json({ success: true, message: 'Finished good deleted successfully' });
});
