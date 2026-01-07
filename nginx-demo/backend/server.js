const express = require('express');
const cors = require('cors');
const os = require('os');

const app = express();
const PORT = process.env.PORT || 3001;
const INSTANCE_ID = process.env.INSTANCE_ID || `instance-${PORT}`;

// Middleware
app.use(cors());
app.use(express.json());

// Request counter for this instance
let requestCount = 0;

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    instance: INSTANCE_ID,
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
});

// Info endpoint - returns instance details
app.get('/api/info', (req, res) => {
  requestCount++;
  
  const info = {
    instance: INSTANCE_ID,
    hostname: os.hostname(),
    port: PORT,
    platform: os.platform(),
    nodeVersion: process.version,
    requestCount: requestCount,
    timestamp: new Date().toISOString(),
    headers: {
      'x-forwarded-for': req.headers['x-forwarded-for'],
      'x-real-ip': req.headers['x-real-ip'],
      'user-agent': req.headers['user-agent']
    }
  };

  // Add some artificial delay to simulate processing
  const delay = Math.random() * 100;
  setTimeout(() => {
    res.json(info);
  }, delay);
});

// Endpoint to simulate load/stress
app.get('/api/slow', (req, res) => {
  const delay = parseInt(req.query.delay) || 2000;
  setTimeout(() => {
    res.json({
      instance: INSTANCE_ID,
      message: 'Slow response completed',
      delay: delay,
      timestamp: new Date().toISOString()
    });
  }, delay);
});

// Endpoint to simulate failure
app.get('/api/fail', (req, res) => {
  const shouldFail = Math.random() > 0.5;
  
  if (shouldFail) {
    res.status(500).json({
      instance: INSTANCE_ID,
      error: 'Simulated failure',
      timestamp: new Date().toISOString()
    });
  } else {
    res.json({
      instance: INSTANCE_ID,
      message: 'Request succeeded',
      timestamp: new Date().toISOString()
    });
  }
});

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    message: 'NGINX Load Balancing Demo Backend',
    instance: INSTANCE_ID,
    endpoints: [
      'GET /api/health - Health check',
      'GET /api/info - Instance information',
      'GET /api/slow?delay=2000 - Simulate slow response',
      'GET /api/fail - Random success/failure'
    ]
  });
});

app.listen(PORT, () => {
  console.log(`🚀 Server ${INSTANCE_ID} running on port ${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/api/health`);
  console.log(`ℹ️  Info endpoint: http://localhost:${PORT}/api/info`);
});
