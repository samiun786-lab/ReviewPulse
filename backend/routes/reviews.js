const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const { GoogleGenAI, Type } = require('@google/genai');
const Review = require('../models/Review');
const auth = require('../middleware/auth');

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Helper: Analyze review using Gemini Structured Output (JSON)
async function analyzeReviewWithAI(comment, rating) {
  try {
    const prompt = `Analyze this product review (Rating: ${rating}/5): "${comment}".
    Return:
    - sentiment: "Positive", "Neutral", or "Negative"
    - aiScore: a number from 1 to 5 based on the text mood
    - topics: 1 to 3 short topic tags (like "delivery", "quality", "price", "packaging", "support")
    - suggestedReply: If sentiment is "Negative" (or rating <= 2), write a polite, empathetic seller apology and resolution reply. Otherwise return an empty string "".`;

    const response = await ai.models.generateContent({
     model: 'gemini-3.5-flash-lite',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            sentiment: { type: Type.STRING, enum: ['Positive', 'Neutral', 'Negative'] },
            aiScore: { type: Type.INTEGER },
            topics: { type: Type.ARRAY, items: { type: Type.STRING } },
            suggestedReply: { type: Type.STRING }
          },
          required: ['sentiment', 'aiScore', 'topics', 'suggestedReply']
        }
      }
    });

    return JSON.parse(response.text);
  } catch (error) {
    console.error('Gemini AI Error:', error.message);
    return {
      sentiment: rating >= 4 ? 'Positive' : rating <= 2 ? 'Negative' : 'Neutral',
      aiScore: rating,
      topics: ['general'],
      suggestedReply: rating <= 2 ? 'We sincerely apologize for your experience. Please reach out to our support team so we can make this right.' : ''
    };
  }
}

// 1. Post a new review (Buyer) -> Runs Gemini AI & saves to MongoDB
router.post('/', async (req, res) => {
  try {
    const { productId, buyerName, rating, comment } = req.body;
    const aiResult = await analyzeReviewWithAI(comment, Number(rating));

    const review = new Review({
      productId,
      buyerName,
      rating: Number(rating),
      comment,
      sentiment: aiResult.sentiment,
      aiScore: aiResult.aiScore,
      topics: aiResult.topics.map(t => t.toLowerCase()),
      suggestedReply: aiResult.suggestedReply
    });

    await review.save();
    res.json(review);
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Error saving review' });
  }
});

// 2. Get all reviews for a product
router.get('/product/:productId', async (req, res) => {
  try {
    const reviews = await Review.find({ productId: req.params.productId }).sort({ createdAt: -1 });
    res.json(reviews);
  } catch (err) {
    res.status(500).json({ msg: 'Error fetching reviews' });
  }
});

// 3. MongoDB Aggregation Insights for Seller Dashboard (Charts data)
router.get('/insights/:productId', auth, async (req, res) => {
  try {
    const productObjId = new mongoose.Types.ObjectId(req.params.productId);

    // Count by Topic
    const topicCounts = await Review.aggregate([
      { $match: { productId: productObjId } },
      { $unwind: '$topics' },
      { $group: { _id: '$topics', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    // Count by Sentiment
    const sentimentCounts = await Review.aggregate([
      { $match: { productId: productObjId } },
      { $group: { _id: '$sentiment', count: { $sum: 1 } } }
    ]);

    // Average Score by Week
    const weeklyTrend = await Review.aggregate([
      { $match: { productId: productObjId } },
      {
        $group: {
          _id: {
            year: { $isoWeekYear: '$createdAt' },
            week: { $isoWeek: '$createdAt' }
          },
          avgScore: { $avg: '$aiScore' },
          avgRating: { $avg: '$rating' },
          count: { $sum: 1 }
        }
      },
      { $sort: { '_id.year': 1, '_id.week': 1 } }
    ]);

    res.json({ topicCounts, sentimentCounts, weeklyTrend });
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Error generating insights' });
  }
});

// 4. Seller updates/edits suggested reply
router.put('/:reviewId/reply', auth, async (req, res) => {
  try {
    const { suggestedReply } = req.body;
    const review = await Review.findByIdAndUpdate(
      req.params.reviewId,
      { suggestedReply },
      { new: true }
    );
    res.json(review);
  } catch (err) {
    res.status(500).json({ msg: 'Error updating reply' });
  }
});

module.exports = router;
