# ✨ ReviewPulse — AI-Powered Product Review Insights Platform

**ReviewPulse** is a full-stack SaaS & E-commerce review analytics tool built for sellers. Buyers submit product reviews with ratings, and **Gemini AI** automatically analyzes each review using Structured JSON Output to extract sentiment, mood score (1–5), key topics, and draft polite replies for negative reviews.

🔗 **Live Demo:** https://review-pulse-906r7tdgo-samiun-nehmaths-projects.vercel.app/  
⚙️ **Backend API:** https://reviewpulse-backend-zrlr.onrender.com  

---

## 📸 Screenshots

### Buyer Review & AI Sentiment Tagging
![Buyer Reviews](screenshots/buyer-reviews.png)

### Seller Analytics Dashboard & AI Suggested Replies
![Seller Dashboard](screenshots/seller-dashboard.png)

---

## 🚀 Core Features
1. **JWT Seller Authentication:** Secure seller sign-up and login with `bcryptjs` password hashing and `jsonwebtoken` (JWT).
2. **Product & Review Management:** Buyers select a product and post ratings (1–5 stars) with comments stored in MongoDB Atlas.
3. **Gemini AI Structured Output (JSON):** Automatically extracts `sentiment` (Positive/Neutral/Negative), `aiScore` (1–5), and 1–3 key `topics` (e.g., delivery, quality, price) on every review.
4. **MongoDB Aggregation + Chart.js Insights:**
   - **Sentiment Score Trend Chart:** Tracks weekly average AI sentiment score over time.
   - **Top Mentioned Topics Chart:** Displays topic mention counts across all product reviews.
5. **AI Suggested Replies for Negative Reviews:** Automatically drafts polite, empathetic responses for negative reviews that sellers can edit and save.

---

## 🧠 How the AI Part Works
1. When a buyer submits a review, the Express backend sends the review text and star rating to **Google Gemini (`gemini-3.5-flash-lite`)** using `responseMimeType: "application/json"` and a strict `responseSchema`.
2. Gemini returns clean JSON containing `sentiment`, `aiScore`, `topics`, and `suggestedReply` (generated for negative reviews).
3. These AI fields are saved alongside the review in MongoDB Atlas.
4. MongoDB Aggregation Pipelines (`$match`, `$unwind`, `$group`, `$isoWeek`) compute topic counts and weekly average scores, which are rendered on the Seller Dashboard using **Chart.js**.

---

## 🛠️ Tech Stack
- **Frontend:** Vanilla JavaScript (Vite), HTML5, CSS3, Chart.js, Axios
- **Backend:** Node.js, Express.js, JWT, bcryptjs
- **Database:** MongoDB Atlas, Mongoose, MongoDB Aggregation
- **AI:** Google Gemini API (`@google/genai` with Structured Output JSON)
- **Deployment:** Vercel (Frontend) & Render (Backend)

---

## 💻 How to Run Locally

### 1. Clone the repository
```bash
git clone https://github.com
cd ReviewPulse
```

### 2. Setup Backend
```bash
cd backend
npm install
```
Create a `.env` file inside `backend/`:
```env
PORT=5000
MONGO_URI=your_mongodb_atlas_uri
GEMINI_API_KEY=your_gemini_api_key
JWT_SECRET=your_jwt_secret
```
Start the backend server:
```bash
node server.js
```

### 3. Setup Frontend
```bash
cd ../frontend
npm install
```
Create a `.env` file inside `frontend/`:
```env
VITE_API_URL=http://localhost:5000/api
```
Start the frontend:
```bash
npm run dev
```
