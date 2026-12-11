const request = require('supertest');
const fs = require('fs');
const path = require('path');

process.env.DB_PATH = path.join(__dirname, '../data/test_events.db');
process.env.JWT_SECRET = 'test_secret_key';

const app = require('../src/app');
const db = require('../src/db/database');

let adminToken;
let userToken;

beforeEach(async () => {
  db.exec('DELETE FROM bookings; DELETE FROM events; DELETE FROM users;');

  const adminRes = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Admin', email: 'admin@test.com', password: '123', role: 'admin' });
  adminToken = adminRes.body.token;

  const userRes = await request(app)
    .post('/api/auth/register')
    .send({ name: 'User', email: 'user@test.com', password: '123', role: 'user' });
  userToken = userRes.body.token;
});

afterAll(() => {
  db.close();
  if (fs.existsSync(process.env.DB_PATH)) {
    fs.unlinkSync(process.env.DB_PATH);
  }
});

describe('Events API', () => {
  const sampleEvent = {
    event_code: 'EVT-101',
    name: 'Rock Concert',
    venue: 'Mumbai Arena',
    category: 'concert',
    date_time: '2027-05-20T19:00:00.000Z',
    ticket_price: 1500,
    seats_available: 100,
  };

  test('POST /api/events - admin can create event', async () => {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(sampleEvent);

    expect(res.statusCode).toBe(201);
    expect(res.body.event_code).toBe('EVT-101');
  });

  test('POST /api/events - regular user is forbidden (403)', async () => {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${userToken}`)
      .send(sampleEvent);

    expect(res.statusCode).toBe(403);
  });

  test('POST /api/events - rejects duplicate event_code', async () => {
    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(sampleEvent);

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ...sampleEvent, name: 'Another Concert' });

    expect(res.statusCode).toBe(400);
  });

  test('GET /api/events - lists upcoming events for logged-in user', async () => {
    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(sampleEvent);

    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ...sampleEvent, event_code: 'EVT-OLD', date_time: '2020-01-01T10:00:00.000Z' });

    const res = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.length).toBe(1);
    expect(res.body[0].event_code).toBe('EVT-101');
  });

  test('GET /api/events/search - filters by category and price range', async () => {
    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(sampleEvent);

    const res = await request(app)
      .get('/api/events/search?category=concert&maxPrice=2000')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.length).toBe(1);
  });

  test('PUT /api/events/:id & DELETE /api/events/:id - admin can update and delete', async () => {
    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(sampleEvent);

    const id = createRes.body.id;

    const updateRes = await request(app)
      .put(`/api/events/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Updated Concert' });

    expect(updateRes.statusCode).toBe(200);
    expect(updateRes.body.name).toBe('Updated Concert');

    const delRes = await request(app)
      .delete(`/api/events/${id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(delRes.statusCode).toBe(200);
  });
});