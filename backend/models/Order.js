const mongoose = require('mongoose');

const OrderSchema = new mongoose.Schema({
  date: { type: Date, required: true },
  orders: { type: Number, required: true },
  product: { type: String, default: 'General' },
  region: { type: String, default: 'Central' },
  warehouse: { type: String, default: 'WH-A' },
  status: { type: String, enum: ['pending', 'in-transit', 'delivered'], default: 'pending' }
}, { timestamps: true });

module.exports = mongoose.model('Order', OrderSchema);
