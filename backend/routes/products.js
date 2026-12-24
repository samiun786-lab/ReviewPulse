const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const Product = require('../models/Product');

// 1. Add a new product (Seller only - logged in)
router.post('/', auth, async (req, res) => {
  try {
    const { name, description } = req.body;
    const product = new Product({
      name,
      description,
      sellerId: req.user.id
    });
    await product.save();
    res.json(product);
  } catch (err) {
    res.status(500).json({ msg: 'Error creating product' });
  }
});

// 2. Get all products (Public - so buyers can view & leave reviews)
router.get('/', async (req, res) => {
  try {
    const products = await Product.find().sort({ createdAt: -1 });
    res.json(products);
  } catch (err) {
    res.status(500).json({ msg: 'Error fetching products' });
  }
});

module.exports = router;
