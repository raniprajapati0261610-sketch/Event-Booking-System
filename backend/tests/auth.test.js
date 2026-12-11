const request = require('supertest');
const fs = require('fs');
const path = require('path');

process.env.DB_PATH = path.join(__dirname, '../data/test.db');
process.env.JWT_SECRET = 'test_secret_key';

const app = require('../src/app');
const db = require('../src/db/database');

beforeEach(() => {
  db.exec('DELETE FROM users;');
});

afterAll(() => {
  db.close();
  if (fs.existsSync(process.env.DB_PATH)) {
    fs.unlinkSync(process.env.DB_PATH);
  }
});

describe('Auth API', () => {
  test('POST /api/auth/register - should register a new user and return token', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Rahul', email: 'rahul@example.com', password: 'password123' });

    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty('token');
    expect(res.body.user.email).toBe('rahul@example.com');
    expect(res.body.user.role).toBe('user');
  });

  test('POST /api/auth/register - should reject duplicate email', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ name: 'Rahul', email: 'rahul@example.com', password: 'password123' });

    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Rahul 2', email: 'rahul@example.com', password: 'password123' });

    expect(res.statusCode).toBe(400);
    expect(res.body).toHaveProperty('error');
  });

  test('POST /api/auth/login - should login existing user and return token', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ name: 'Rahul', email: 'rahul@example.com', password: 'password123' });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'rahul@example.com', password: 'password123' });

    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('token');
  });

  test('POST /api/auth/login - should reject wrong password', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ name: 'Rahul', email: 'rahul@example.com', password: 'password123' });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'rahul@example.com', password: 'wrongpassword' });

    expect(res.statusCode).toBe(401);
  });
});