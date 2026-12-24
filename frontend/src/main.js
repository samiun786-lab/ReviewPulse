import './style.css';
import axios from 'axios';
import Chart from 'chart.js/auto';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const state = {
  view: 'buyer',
  token: localStorage.getItem('token') || '',
  user: JSON.parse(localStorage.getItem('user') || 'null'),
  products: [],
  selectedProductId: '',
  reviews: [],
  insights: { topicCounts: [], sentimentCounts: [], weeklyTrend: [] },
  isRegister: false
};

let trendChartInstance = null;
let topicChartInstance = null;

async function init() {
  await fetchProducts();
  render();
}

async function fetchProducts() {
  try {
    const res = await axios.get(API + '/products');
    state.products = res.data;
    if (state.products.length > 0 && !state.selectedProductId) {
      state.selectedProductId = state.products[0]._id;
    }
    if (state.selectedProductId) {
      await fetchReviews();
      if (state.token && state.view === 'dashboard') {
        await fetchInsights();
      }
    }
  } catch (err) {
    console.error('Error loading products:', err);
  }
}

async function fetchReviews() {
  if (!state.selectedProductId) return;
  try {
    const res = await axios.get(API + '/reviews/product/' + state.selectedProductId);
    state.reviews = res.data;
  } catch (err) {
    console.error('Error loading reviews:', err);
  }
}

async function fetchInsights() {
  if (!state.selectedProductId || !state.token) return;
  try {
    const res = await axios.get(API + '/reviews/insights/' + state.selectedProductId, {
      headers: { Authorization: 'Bearer ' + state.token }
    });
    state.insights = res.data;
  } catch (err) {
    console.error('Error loading insights:', err);
  }
}

function getSentimentClass(sentiment) {
  if (sentiment === 'Positive') return 'badge badge-positive';
  if (sentiment === 'Negative') return 'badge badge-negative';
  return 'badge badge-neutral';
}

function render() {
  const app = document.getElementById('app');
  const selectedProduct = state.products.find((p) => p._id === state.selectedProductId);

  const navButtonsHtml = state.token
    ? '<button id="nav-dashboard" class="btn btn-outline ' + (state.view === 'dashboard' ? 'active' : '') + '">Seller Dashboard</button>' +
      '<button id="nav-logout" class="btn btn-danger">Logout</button>'
    : '<button id="nav-auth" class="btn btn-outline ' + (state.view === 'auth' ? 'active' : '') + '">Seller Login</button>';

  let productSelectorHtml = '';
  if (state.view !== 'auth') {
    if (state.products.length === 0) {
      productSelectorHtml = '<div class="card"><label style="font-weight:700; display:block; margin-bottom:6px;">Select Product:</label><p style="color:#64748b;">No products yet. Click <b>Seller Login</b> -> Sign Up to add your first product!</p></div>';
    } else {
      const optionsHtml = state.products
        .map((p) => '<option value="' + p._id + '" ' + (p._id === state.selectedProductId ? 'selected' : '') + '>' + p.name + '</option>')
        .join('');
      const descHtml = selectedProduct
        ? '<p style="margin-top:8px; color:#475569; font-size:0.9rem;">' + selectedProduct.description + '</p>'
        : '';
      productSelectorHtml =
        '<div class="card">' +
        '<label style="font-weight:700; display:block; margin-bottom:6px;">Select Product:</label>' +
        '<select id="product-select" class="form-control">' + optionsHtml + '</select>' +
        descHtml +
        '</div>';
    }
  }

  let mainContentHtml = '';
  if (state.view === 'buyer') mainContentHtml = renderBuyerView();
  if (state.view === 'auth') mainContentHtml = renderAuthView();
  if (state.view === 'dashboard' && state.token) mainContentHtml = renderDashboardView();

  app.innerHTML =
    '<nav class="navbar">' +
      '<div class="brand">ReviewPulse</div>' +
      '<div class="nav-buttons">' +
        '<button id="nav-buyer" class="btn btn-outline ' + (state.view === 'buyer' ? 'active' : '') + '">Buyer Reviews</button>' +
        navButtonsHtml +
      '</div>' +
    '</nav>' +
    '<div class="container">' +
      productSelectorHtml +
      mainContentHtml +
    '</div>';

  attachEvents();
  if (state.view === 'dashboard' && state.token) {
    renderCharts();
  }
}

function renderBuyerView() {
  const reviewsListHtml =
    state.reviews.length === 0
      ? '<p style="color:#64748b;">No reviews for this product yet.</p>'
      : state.reviews
          .map((rev) => {
            const topicsHtml = (rev.topics || [])
              .map((t) => '<span class="badge badge-topic">#' + t + '</span>')
              .join('');
            return (
              '<div class="review-item">' +
                '<div style="display:flex; justify-content:space-between;">' +
                  '<strong>' + rev.buyerName + '</strong>' +
                  '<span style="color:#eab308; font-weight:700;">' + rev.rating + '/5 ★</span>' +
                '</div>' +
                '<p style="margin:6px 0;">' + rev.comment + '</p>' +
                '<div>' +
                  '<span class="' + getSentimentClass(rev.sentiment) + '">AI Mood: ' + rev.sentiment + ' (' + rev.aiScore + '/5)</span>' +
                  topicsHtml +
                '</div>' +
              '</div>'
            );
          })
          .join('');

  return (
    '<div class="grid-2">' +
      '<div class="card">' +
        '<h2>Write a Product Review</h2>' +
        '<form id="review-form">' +
          '<div class="form-group">' +
            '<label>Your Name</label>' +
            '<input id="buyer-name" class="form-control" required placeholder="e.g., Arjun" />' +
          '</div>' +
          '<div class="form-group">' +
            '<label>Rating (1 to 5 Stars)</label>' +
            '<select id="buyer-rating" class="form-control">' +
              '<option value="5">5 - Excellent</option>' +
              '<option value="4">4 - Good</option>' +
              '<option value="3">3 - Average</option>' +
              '<option value="2">2 - Poor</option>' +
              '<option value="1">1 - Terrible</option>' +
            '</select>' +
          '</div>' +
          '<div class="form-group">' +
            '<label>Your Review</label>' +
            '<textarea id="buyer-comment" class="form-control" rows="4" required placeholder="Share your thoughts on quality, delivery, price..."></textarea>' +
          '</div>' +
          '<button id="submit-review-btn" class="btn btn-primary" type="submit">Submit Review</button>' +
        '</form>' +
      '</div>' +
      '<div class="card">' +
        '<h2>Customer Reviews (' + state.reviews.length + ')</h2>' +
        reviewsListHtml +
      '</div>' +
    '</div>'
  );
}

function renderAuthView() {
  const nameFieldHtml = state.isRegister
    ? '<div class="form-group"><label>Full Name</label><input id="auth-name" class="form-control" required /></div>'
    : '';

  return (
    '<div class="card" style="max-width:440px; margin:2rem auto;">' +
      '<h2>' + (state.isRegister ? 'Create Seller Account' : 'Seller Login') + '</h2>' +
      '<form id="auth-form">' +
        nameFieldHtml +
        '<div class="form-group"><label>Email</label><input id="auth-email" type="email" class="form-control" required /></div>' +
        '<div class="form-group"><label>Password</label><input id="auth-password" type="password" class="form-control" required /></div>' +
        '<button class="btn btn-primary" type="submit" style="width:100%;">' + (state.isRegister ? 'Sign Up' : 'Login') + '</button>' +
      '</form>' +
      '<p style="margin-top:1rem; text-align:center; font-size:0.9rem;">' +
        (state.isRegister ? 'Already have an account? ' : "Don't have a seller account? ") +
        '<button id="toggle-auth" class="link-btn">' + (state.isRegister ? 'Login' : 'Sign Up') + '</button>' +
      '</p>' +
    '</div>'
  );
}

function renderDashboardView() {
  const posCount = state.insights.sentimentCounts.find((s) => s._id === 'Positive')?.count || 0;
  const neuCount = state.insights.sentimentCounts.find((s) => s._id === 'Neutral')?.count || 0;
  const negCount = state.insights.sentimentCounts.find((s) => s._id === 'Negative')?.count || 0;
  const negativeReviews = state.reviews.filter((r) => r.sentiment === 'Negative' || r.rating <= 2);

  const trendHtml =
    state.insights.weeklyTrend.length === 0
      ? '<p style="color:#64748b;">Add reviews to see weekly trend chart.</p>'
      : '<canvas id="trendChart"></canvas>';

  const topicHtml =
    state.insights.topicCounts.length === 0
      ? '<p style="color:#64748b;">Add reviews to see topic count chart.</p>'
      : '<canvas id="topicChart"></canvas>';

  const negReviewsHtml =
    negativeReviews.length === 0
      ? '<p style="color:#64748b;">No negative reviews yet! Post a 1-star or 2-star review to test AI suggested replies.</p>'
      : negativeReviews
          .map(
            (rev) =>
              '<div class="reply-box">' +
                '<div style="display:flex; justify-content:space-between;">' +
                  '<strong>' + rev.buyerName + ' (' + rev.rating + '/5 ★)</strong>' +
                  '<span class="badge badge-negative">Needs Reply</span>' +
                '</div>' +
                '<p style="margin:6px 0; font-style:italic;">"' + rev.comment + '"</p>' +
                '<label style="font-size:0.85rem; font-weight:600;">AI Suggested Polite Reply (Edit & Save):</label>' +
                '<textarea id="reply-text-' + rev._id + '" class="form-control" rows="2" style="margin-top:6px; margin-bottom:8px;">' + (rev.suggestedReply || '') + '</textarea>' +
                '<button class="btn btn-success save-reply-btn" data-id="' + rev._id + '">Save Reply</button>' +
              '</div>'
          )
          .join('');

  return (
    '<div class="card">' +
      '<h3>Add New Product (Welcome, ' + (state.user?.name || 'Seller') + ')</h3>' +
      '<form id="add-product-form" class="grid-2">' +
        '<input id="prod-name" class="form-control" placeholder="Product Name (e.g., Wireless Earbuds Pro)" required />' +
        '<div style="display:flex; gap:8px;">' +
          '<input id="prod-desc" class="form-control" placeholder="Short Description" required />' +
          '<button class="btn btn-primary" type="submit">Add</button>' +
        '</div>' +
      '</form>' +
    '</div>' +
    '<div class="stats-row">' +
      '<div class="stat-card"><h4>Total Reviews</h4><p>' + state.reviews.length + '</p></div>' +
      '<div class="stat-card"><h4>Positive</h4><p style="color:#16a34a;">' + posCount + '</p></div>' +
      '<div class="stat-card"><h4>Neutral</h4><p style="color:#ca8a04;">' + neuCount + '</p></div>' +
      '<div class="stat-card"><h4>Negative</h4><p style="color:#dc2626;">' + negCount + '</p></div>' +
    '</div>' +
    '<div class="grid-2">' +
      '<div class="card">' +
        '<h3>Sentiment Score Trend (Weekly)</h3>' +
        trendHtml +
      '</div>' +
      '<div class="card">' +
        '<h3>Top Mentioned Topics</h3>' +
        topicHtml +
      '</div>' +
    '</div>' +
    '<div class="card">' +
      '<h3>Negative Reviews & AI Suggested Replies</h3>' +
      negReviewsHtml +
    '</div>'
  );
}

function renderCharts() {
  const trendCanvas = document.getElementById('trendChart');
  if (trendCanvas && state.insights.weeklyTrend.length > 0) {
    if (trendChartInstance) trendChartInstance.destroy();
    trendChartInstance = new Chart(trendCanvas, {
      type: 'line',
      data: {
        labels: state.insights.weeklyTrend.map((w) => 'Week ' + w._id.week + ' (' + w._id.year + ')'),
        datasets: [
          {
            label: 'Avg AI Sentiment Score (1-5)',
            data: state.insights.weeklyTrend.map((w) => Number(w.avgScore.toFixed(2))),
            borderColor: '#16a34a',
            backgroundColor: 'rgba(22, 163, 74, 0.2)',
            tension: 0.3,
            fill: true
          }
        ]
      },
      options: { scales: { y: { min: 0, max: 5 } } }
    });
  }

  const topicCanvas = document.getElementById('topicChart');
  if (topicCanvas && state.insights.topicCounts.length > 0) {
    if (topicChartInstance) topicChartInstance.destroy();
    topicChartInstance = new Chart(topicCanvas, {
      type: 'bar',
      data: {
        labels: state.insights.topicCounts.map((t) => t._id.toUpperCase()),
        datasets: [
          {
            label: 'Mentions Count',
            data: state.insights.topicCounts.map((t) => t.count),
            backgroundColor: '#2563eb',
            borderRadius: 6
          }
        ]
      }
    });
  }
}

function attachEvents() {
  document.getElementById('nav-buyer')?.addEventListener('click', () => {
    state.view = 'buyer';
    render();
  });

  document.getElementById('nav-auth')?.addEventListener('click', () => {
    state.view = 'auth';
    render();
  });

  document.getElementById('nav-dashboard')?.addEventListener('click', async () => {
    state.view = 'dashboard';
    await fetchReviews();
    await fetchInsights();
    render();
  });

  document.getElementById('nav-logout')?.addEventListener('click', () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    state.token = '';
    state.user = null;
    state.view = 'buyer';
    render();
  });

  document.getElementById('product-select')?.addEventListener('change', async (e) => {
    state.selectedProductId = e.target.value;
    await fetchReviews();
    if (state.token && state.view === 'dashboard') {
      await fetchInsights();
    }
    render();
  });

  document.getElementById('review-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.selectedProductId) return alert('Please select a product first!');
    const btn = document.getElementById('submit-review-btn');
    btn.disabled = true;
    btn.textContent = 'Analyzing with Gemini AI...';

    try {
      await axios.post(API + '/reviews', {
        productId: state.selectedProductId,
        buyerName: document.getElementById('buyer-name').value,
        rating: Number(document.getElementById('buyer-rating').value),
        comment: document.getElementById('buyer-comment').value
      });
      await fetchReviews();
      alert('Review submitted and analyzed by Gemini AI!');
      render();
    } catch (err) {
      alert('Error submitting review');
      btn.disabled = false;
      btn.textContent = 'Submit Review';
    }
  });

  document.getElementById('toggle-auth')?.addEventListener('click', () => {
    state.isRegister = !state.isRegister;
    render();
  });

  document.getElementById('auth-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const endpoint = state.isRegister ? '/auth/register' : '/auth/login';
      const payload = state.isRegister
        ? {
            name: document.getElementById('auth-name').value,
            email: document.getElementById('auth-email').value,
            password: document.getElementById('auth-password').value
          }
        : {
            email: document.getElementById('auth-email').value,
            password: document.getElementById('auth-password').value
          };

      const res = await axios.post(API + endpoint, payload);
      localStorage.setItem('token', res.data.token);
      localStorage.setItem('user', JSON.stringify(res.data.user));
      state.token = res.data.token;
      state.user = res.data.user;
      state.view = 'dashboard';
      await fetchInsights();
      render();
    } catch (err) {
      alert(err.response?.data?.msg || 'Authentication failed');
    }
  });

  document.getElementById('add-product-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await axios.post(
        API + '/products',
        {
          name: document.getElementById('prod-name').value,
          description: document.getElementById('prod-desc').value
        },
        { headers: { Authorization: 'Bearer ' + state.token } }
      );
      await fetchProducts();
      state.selectedProductId = res.data._id;
      await fetchReviews();
      await fetchInsights();
      alert('Product added!');
      render();
    } catch (err) {
      alert('Error adding product');
    }
  });

  document.querySelectorAll('.save-reply-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const reviewId = btn.getAttribute('data-id');
      const suggestedReply = document.getElementById('reply-text-' + reviewId).value;
      try {
        await axios.put(
          API + '/reviews/' + reviewId + '/reply',
          { suggestedReply },
          { headers: { Authorization: 'Bearer ' + state.token } }
        );
        await fetchReviews();
        alert('Seller reply saved!');
        render();
      } catch (err) {
        alert('Error saving reply');
      }
    });
  });
}

init();