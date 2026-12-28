const target = `http://localhost:${process.env.API_PORT ?? 3002}`;

module.exports = {
  '/api': { target, changeOrigin: true },
  '/v1': { target, changeOrigin: true },
  '/v2': { target, changeOrigin: true },
};
