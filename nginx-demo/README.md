# NGINX Load Balancing Demo

A hands-on project to understand NGINX reverse proxy and load balancing concepts for SRE interviews.

## 📚 Project Overview

This demo creates a complete load balancing environment with:

- **NGINX** as a reverse proxy and load balancer
- **3 Backend instances** (Node.js/Express) running in Docker containers
- **TanStack frontend** to visualize load distribution in real-time

## 🏗️ Architecture

```
┌─────────────┐
│   Client    │
│ (Browser)   │
└──────┬──────┘
       │
       │ HTTP Requests
       ▼
┌─────────────┐
│    NGINX    │  ← Reverse Proxy & Load Balancer
│   (Port 80) │
└──────┬──────┘
       │
       ├─────────┬─────────┐
       ▼         ▼         ▼
   ┌────────┐ ┌────────┐ ┌────────┐
   │Backend1│ │Backend2│ │Backend3│
   │Port:   │ │Port:   │ │Port:   │
   │ 3000   │ │ 3000   │ │ 3000   │
   └────────┘ └────────┘ └────────┘
```

## 🚀 Quick Start

### Prerequisites

- Docker and Docker Compose installed
- Node.js 20+ (for local development)

### 1. Start the Load Balancer

```bash
cd nginx-demo
docker-compose up --build
```

This will start:

- NGINX load balancer on `http://localhost:80`
- 3 backend instances (backend-1, backend-2, backend-3)

### 2. Test the Load Balancer

Open your browser and visit:

- `http://localhost/api/info` - Get instance information (refresh to see different backends)
- `http://localhost/api/health` - Health check endpoint
- `http://localhost/nginx-status` - NGINX statistics

### 3. Visualize Load Distribution

In the TanStack app directory:

```bash
cd ../my-tanstack-app
npm run dev
```

Visit `http://localhost:3000` and click the buttons to see real-time load distribution!

## 🔍 Key NGINX Concepts for SRE Interviews

### 1. **Reverse Proxy**

NGINX sits between clients and backend servers, forwarding requests and responses.

**Benefits:**

- Hides backend server details
- Single entry point for clients
- SSL/TLS termination
- Request/response transformation

**Configuration in [nginx.conf](nginx.conf#L61-L91):**

```nginx
location /api/ {
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_pass http://backend_servers;
}
```

### 2. **Load Balancing Algorithms**

Edit [nginx.conf](nginx.conf#L6-L32) to test different algorithms:

#### a) **Round Robin (Default)**

Distributes requests evenly across all servers.

```nginx
upstream backend_servers {
    server backend1:3000;
    server backend2:3000;
    server backend3:3000;
}
```

#### b) **Least Connections**

Routes to server with fewest active connections (best for varying request processing times).

```nginx
upstream backend_servers {
    least_conn;
    server backend1:3000;
    server backend2:3000;
    server backend3:3000;
}
```

#### c) **IP Hash (Session Persistence)**

Same client IP always goes to same backend (maintains session state).

```nginx
upstream backend_servers {
    ip_hash;
    server backend1:3000;
    server backend2:3000;
    server backend3:3000;
}
```

#### d) **Weighted Round Robin**

Distribute more traffic to more powerful servers.

```nginx
upstream backend_servers {
    server backend1:3000 weight=3;  # Gets 3x more traffic
    server backend2:3000 weight=2;
    server backend3:3000 weight=1;
}
```

### 3. **Health Checks**

NGINX performs **passive health checks** (monitors actual request failures):

```nginx
server backend1:3000 max_fails=3 fail_timeout=30s;
```

- `max_fails=3`: Mark unhealthy after 3 consecutive failures
- `fail_timeout=30s`: Wait 30s before retrying failed server

**Active health checks** (NGINX Plus feature) continuously probe backends even without client requests.

### 4. **High Availability Features**

#### Connection Pooling

```nginx
upstream backend_servers {
    keepalive 32;  # Reuse 32 connections to backends
}
```

#### Failover & Retries

```nginx
proxy_next_upstream error timeout http_500 http_502 http_503;
proxy_next_upstream_tries 2;
```

### 5. **Rate Limiting**

Protect backends from traffic spikes:

```nginx
limit_req_zone $binary_remote_addr zone=api_limit:10m rate=10r/s;

location /api/ {
    limit_req zone=api_limit burst=20 nodelay;
}
```

- Rate: 10 requests/second per IP
- Burst: Allow up to 20 requests in burst
- `nodelay`: Process burst immediately (no queuing)

### 6. **Observability**

#### Custom Logging

See which backend handled each request:

```nginx
log_format upstreamlog '$remote_addr - $remote_user [$time_local] '
                       '"$request" $status $body_bytes_sent '
                       'upstream: $upstream_addr '
                       'response_time: $upstream_response_time '
                       'request_time: $request_time';
```

View logs:

```bash
docker-compose logs nginx
docker exec nginx-lb tail -f /var/log/nginx/access.log
```

#### Monitoring Endpoint

```bash
curl http://localhost/nginx-status
```

Output:

```
Active connections: 1
server accepts handled requests
 10 10 15
Reading: 0 Writing: 1 Waiting: 0
```

## 🧪 Testing Scenarios

### Scenario 1: Observe Load Distribution

Make multiple requests and observe round-robin distribution:

```bash
for i in {1..10}; do curl http://localhost/api/info; echo ""; done | grep instance
```

### Scenario 2: Test Failover

Stop one backend and observe NGINX routing around it:

```bash
# Stop backend-2
docker stop backend-2

# Make requests - should only hit backend-1 and backend-3
curl http://localhost:8080/api/info

# Restart
docker start backend-2
```

### Scenario 3: Test Rate Limiting

Exceed the rate limit:

```bash
# This should trigger rate limiting (current limit: 10 req/sec)
for i in {1..30}; do curl -w "%{http_code}\n" http://localhost:8080/api/info; done
```

You'll see `503` errors when limit is exceeded.

### Scenario 4: Simulate Slow Backend

```bash
# Slow response (2 second delay)
curl http://localhost:8080/api/slow?delay=2000

# With multiple requests, least_conn will avoid the slow backend
```

### Scenario 5: Test Different Load Balancing Algorithms

1. Edit [nginx.conf](nginx.conf#L6-L32) and uncomment different algorithms
2. Reload NGINX: `docker-compose restart nginx`
3. Make requests and observe different distribution patterns

### Scenario 6: Scale Backends

Scale to 5 instances:

```bash
docker-compose up --scale backend1=2 --scale backend2=2 --scale backend3=1 -d
```

Note: You'll need to update nginx.conf to include the new instances or use DNS-based service discovery.

## 📊 Metrics to Monitor (SRE Interview Topics)

### Request-Level Metrics

- **Request rate**: Requests per second
- **Error rate**: 4xx/5xx responses
- **Response time**: P50, P95, P99 latencies

### Backend Health

- **Active connections**: Per backend
- **Failed backends**: Count of unhealthy instances
- **Failover events**: Frequency of backend failures

### NGINX Performance

- **Connection handling**: Accept/handled/requests ratio
- **Memory usage**: Track over time
- **CPU usage**: Should be low for proxying

### Load Distribution

- **Request distribution**: % to each backend
- **Backend latency**: Response time per backend
- **Queue depth**: Waiting connections

## 🎯 SRE Interview Talking Points

### 1. **Why use NGINX?**

- High performance (event-driven, non-blocking)
- Low memory footprint
- Battle-tested reliability
- Rich feature set (proxy, cache, SSL termination)
- Active community and ecosystem

### 2. **When to use different load balancing algorithms?**

- **Round Robin**: Evenly distributed, stateless apps
- **Least Connections**: Varying request processing times
- **IP Hash**: Session persistence required (e.g., WebSockets)
- **Weighted**: Mixed hardware capabilities

### 3. **How to handle backend failures?**

- Passive health checks (monitor actual requests)
- Automatic failover with `proxy_next_upstream`
- Graceful degradation (remove unhealthy backends)
- Circuit breaker pattern (fail_timeout)
- Monitoring and alerting on failure rates

### 4. **Scaling strategies**

- **Horizontal**: Add more backend instances
- **Vertical**: Increase backend resources
- **Auto-scaling**: Based on CPU/memory/request rate
- **Geographic distribution**: Multiple NGINX instances in different regions

### 5. **Security considerations**

- Rate limiting (DDoS protection)
- Request size limits
- Header filtering/validation
- SSL/TLS termination
- Hide backend implementation details

## 📁 Project Structure

```
nginx-demo/
├── backend/
│   ├── server.js           # Express backend with demo endpoints
│   ├── package.json        # Node.js dependencies
│   ├── Dockerfile          # Multi-stage Docker build
│   └── .dockerignore
├── nginx.conf              # NGINX configuration with detailed comments
├── docker-compose.yml      # Orchestration for NGINX + 3 backends
└── README.md              # This file
```

## 🔧 Troubleshooting

### Containers won't start

```bash
# Check logs
docker-compose logs

# Ensure ports 80, 3000-3003 are available
lsof -i :80
```

### Can't connect to load balancer

```bash
# Verify NGINX is running
docker ps | grep nginx-lb

# Check NGINX config syntax
docker exec nginx-lb nginx -t

# View NGINX error logs
docker-compose logs nginx
```

### Backend not receiving requests

```bash
# Check backend health
curl http://localhost/api/health

# Verify backend is in upstream pool
docker exec nginx-lb cat /etc/nginx/nginx.conf
```

## 🚀 Advanced Topics (Beyond This Demo)

### Topics to research further:

1. **NGINX Plus** - Commercial version with active health checks, dynamic configuration, advanced metrics
2. **SSL/TLS Termination** - Handling HTTPS at NGINX layer
3. **Caching** - Using NGINX as a cache layer
4. **WebSocket Proxying** - Handling WebSocket connections
5. **Service Mesh** - Envoy, Istio for microservices
6. **CDN Integration** - Edge caching strategies
7. **A/B Testing** - Traffic splitting for deployments
8. **Circuit Breakers** - Advanced failure handling

## 📚 Additional Resources

- [NGINX Documentation](https://nginx.org/en/docs/)
- [NGINX Load Balancing Guide](https://docs.nginx.com/nginx/admin-guide/load-balancer/)
- [Docker Compose Documentation](https://docs.docker.com/compose/)
- [SRE Book by Google](https://sre.google/books/)

## 🎓 Interview Preparation Checklist

- [ ] Understand reverse proxy vs load balancer
- [ ] Know at least 3 load balancing algorithms
- [ ] Explain passive vs active health checks
- [ ] Describe failover and retry mechanisms
- [ ] Discuss rate limiting strategies
- [ ] Explain connection pooling benefits
- [ ] Know key metrics to monitor
- [ ] Understand when to use different algorithms
- [ ] Can explain trade-offs (consistency vs availability)
- [ ] Familiar with SSL/TLS termination

---

**Good luck with your SRE interview! 🚀**
