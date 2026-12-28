const { createProxyMiddleware } = require('./proxy.js');

function getDemoConfig(_req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    companyId: process.env.VITE_COMPANY_ID || null,
  });
}

function setupRoutes(app) {
  app.get('/api/demo-config', getDemoConfig);
  app.use(/^\/v\d+/, createProxyMiddleware());
}

module.exports = { setupRoutes };
