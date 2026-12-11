const request = require('supertest');
const fs = require('fs');
const path = require('path');

process.env.DB_PATH = path.join(__dirname, '../data/test_bookings.db');
process.env.JWT_SECRET = 'test_secret_key';

const app = require('../src/app');
const db = require('../src/db/database');

let adminToken;
let userToken;
let otherUserToken;
let futureEventId;
let pastEventId;

beforeEach(async () => {
  db.exec('DELETE FROM bookings; DELETE FROM events; DELETE FROM users;');

  const adminRes = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Admin', email: 'admin@test.com', password: '123', role: 'admin' });
  adminToken = adminRes.body.token;

  const userRes = await request(app)
    .post('/api/auth/register')
    .send({ name: 'User1', email: 'user1@test.com', password: '123' });
  userToken = userRes.body.token;

  const otherRes = await request(app)
    .post('/api/auth/register')
    .send({ name: 'User2', email: 'user2@test.com', password: '123' });
  otherUserToken = otherRes.body.token;

  const futureRes = await request(app)
    .post('/api/events')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      event_code: 'EVT-FUT',
      name: 'Future Tech Conf',
      venue: 'Delhi',
      category: 'conference',
      date_time: '2027-08-15T10:00:00.000Z',
      ticket_price: 500,
      seats_available: 10,
    });
  futureEventId = futureRes.body.id;

  const pastRes = await request(app)
    .post('/api/events')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      event_code: 'EVT-PAST',
      name: 'Old Concert',
      venue: 'Pune',
      category: 'concert',
      date_time: '2020-01-01T10:00:00.000Z',
      ticket_price: 500,
      seats_available: 10,
    });
  pastEventId = pastRes.body.id;
});

afterAll(() => {
  db.close();
  if (fs.existsSync(process.env.DB_PATH)) {
    fs.unlinkSync(process.env.DB_PATH);
  }
});

describe('Bookings API', () => {
  test('POST /api/events/:id/book - books tickets and reduces seats_available', async () => {
    const res = await request(app)
      .post(`/api/events/${futureEventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });

    expect(res.statusCode).toBe(201);
    expect(res.body.tickets).toBe(2);
    expect(res.body.total_price).toBe(1000);
    expect(res.body.status).toBe('confirmed');

    const eventRow = db.prepare('SELECT seats_available FROM events WHERE id = ?').get(futureEventId);
    expect(eventRow.seats_available).toBe(8);
  });

  test('POST /api/events/:id/book - rejects invalid ticket counts (0, decimal, > available)', async () => {
    for (const bad of [0, -1, 1.5, 50]) {
      const res = await request(app)
        .post(`/api/events/${futureEventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: bad });
      expect(res.statusCode).toBe(400);
    }

    const eventRow = db.prepare('SELECT seats_available FROM events WHERE id = ?').get(futureEventId);
    expect(eventRow.seats_available).toBe(10);
  });

  test('POST /api/events/:id/book - rejects booking for past events', async () => {
    const res = await request(app)
      .post(`/api/events/${pastEventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });

    expect(res.statusCode).toBe(400);
  });

  test('POST /api/events/:id/add-seats - admin can add seats, user is forbidden', async () => {
    const userRes = await request(app)
      .post(`/api/events/${futureEventId}/add-seats`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ seats: 5 });
    expect(userRes.statusCode).toBe(403);

    const adminRes = await request(app)
      .post(`/api/events/${futureEventId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 5 });
    expect(adminRes.statusCode).toBe(200);
    expect(adminRes.body.seats_available).toBe(15);
  });

  test('GET /api/bookings/me - returns logged-in user bookings', async () => {
    await request(app)
      .post(`/api/events/${futureEventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });

    const res = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.length).toBe(1);
    expect(res.body[0].tickets).toBe(3);
  });

  test('POST /api/bookings/:id/cancel - owner cancels once and restores seats; blocks others & double cancel', async () => {
    const bookRes = await request(app)
      .post(`/api/events/${futureEventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 4 });
    const bookingId = bookRes.body.id;

    // Another user cannot cancel
    const otherCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${otherUserToken}`);
    expect(otherCancel.statusCode).toBe(403);

    // Owner cancels
    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(cancelRes.statusCode).toBe(200);
    expect(cancelRes.body.status).toBe('cancelled');

    const eventRow = db.prepare('SELECT seats_available FROM events WHERE id = ?').get(futureEventId);
    expect(eventRow.seats_available).toBe(10);

    // Cannot cancel twice
    const doubleCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(doubleCancel.statusCode).toBe(400);
  });
});
