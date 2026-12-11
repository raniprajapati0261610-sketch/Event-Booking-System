const express = require('express');
const db = require('../db/database');
const { authenticate, requireAdmin } = require('../middleware/auth.middleware');

const router = express.Router();

// All event routes require authentication
router.use(authenticate);

// POST /api/events (Admin only)
router.post('/', requireAdmin, (req, res) => {
  const { event_code, name, venue, category, date_time, ticket_price, seats_available } = req.body;

  if (
    !event_code ||
    !name ||
    !venue ||
    !category ||
    !date_time ||
    ticket_price === undefined ||
    seats_available === undefined
  ) {
    return res.status(400).json({ error: 'All event fields are required.' });
  }

  const existing = db.prepare('SELECT id FROM events WHERE event_code = ?').get(event_code);
  if (existing) {
    return res.status(400).json({ error: 'Event code already exists.' });
  }

  const result = db
    .prepare(
      `INSERT INTO events (event_code, name, venue, category, date_time, ticket_price, seats_available)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(event_code, name, venue, category, date_time, Number(ticket_price), Number(seats_available));

  const created = db.prepare('SELECT * FROM events WHERE id = ?').get(result.lastInsertRowid);
  return res.status(201).json(created);
});

// GET /api/events (Upcoming events)
router.get('/', (req, res) => {
  const now = new Date().toISOString();
  const events = db
    .prepare('SELECT * FROM events WHERE date_time > ? ORDER BY date_time ASC')
    .all(now);
  return res.status(200).json(events);
});

// GET /api/events/search (Search by name, venue, category, date range, price range)
router.get('/search', (req, res) => {
  const { name, venue, category, startDate, endDate, minPrice, maxPrice } = req.query;

  let query = 'SELECT * FROM events WHERE 1=1';
  const params = [];

  if (name) {
    query += ' AND LOWER(name) LIKE LOWER(?)';
    params.push(`%${name}%`);
  }
  if (venue) {
    query += ' AND LOWER(venue) LIKE LOWER(?)';
    params.push(`%${venue}%`);
  }
  if (category) {
    query += ' AND LOWER(category) = LOWER(?)';
    params.push(category);
  }
  if (startDate) {
    query += ' AND date_time >= ?';
    params.push(startDate);
  }
  if (endDate) {
    query += ' AND date_time <= ?';
    params.push(endDate);
  }
  if (minPrice !== undefined && minPrice !== '') {
    query += ' AND ticket_price >= ?';
    params.push(Number(minPrice));
  }
  if (maxPrice !== undefined && maxPrice !== '') {
    query += ' AND ticket_price <= ?';
    params.push(Number(maxPrice));
  }

  query += ' ORDER BY date_time ASC';
  const events = db.prepare(query).all(...params);
  return res.status(200).json(events);
});

// PUT /api/events/:id (Admin only)
router.put('/:id', requireAdmin, (req, res) => {
  const event = db.prepare('SELECT * FROM events WHERE id = ?').get(req.params.id);
  if (!event) {
    return res.status(404).json({ error: 'Event not found.' });
  }

  const {
    event_code = event.event_code,
    name = event.name,
    venue = event.venue,
    category = event.category,
    date_time = event.date_time,
    ticket_price = event.ticket_price,
    seats_available = event.seats_available,
  } = req.body;

  if (event_code !== event.event_code) {
    const duplicate = db
      .prepare('SELECT id FROM events WHERE event_code = ? AND id != ?')
      .get(event_code, event.id);
    if (duplicate) {
      return res.status(400).json({ error: 'Event code already exists.' });
    }
  }

  db.prepare(
    `UPDATE events
     SET event_code = ?, name = ?, venue = ?, category = ?, date_time = ?, ticket_price = ?, seats_available = ?
     WHERE id = ?`
  ).run(
    event_code,
    name,
    venue,
    category,
    date_time,
    Number(ticket_price),
    Number(seats_available),
    event.id
  );

  const updated = db.prepare('SELECT * FROM events WHERE id = ?').get(event.id);
  return res.status(200).json(updated);
});

// DELETE /api/events/:id (Admin only)
router.delete('/:id', requireAdmin, (req, res) => {
  const result = db.prepare('DELETE FROM events WHERE id = ?').run(req.params.id);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Event not found.' });
  }
  return res.status(200).json({ message: 'Event deleted successfully.' });
});

module.exports = router;