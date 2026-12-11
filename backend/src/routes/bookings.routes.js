const express = require('express');
const db = require('../db/database');
const { authenticate } = require('../middleware/auth.middleware');

const router = express.Router();

router.use(authenticate);

// GET /api/bookings/me
router.get('/me', (req, res) => {
  const bookings = db
    .prepare(
      `SELECT b.*, e.event_code, e.name AS event_name, e.venue, e.category, e.date_time, e.ticket_price
       FROM bookings b
       JOIN events e ON b.event_id = e.id
       WHERE b.user_id = ?
       ORDER BY b.booked_at DESC, b.id DESC`
    )
    .all(req.user.id);

  return res.status(200).json(bookings);
});

// POST /api/bookings/:id/cancel
router.post('/:id/cancel', (req, res) => {
  const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(req.params.id);
  if (!booking) {
    return res.status(404).json({ error: 'Booking not found.' });
  }

  if (booking.user_id !== req.user.id) {
    return res.status(403).json({ error: 'You can only cancel your own bookings.' });
  }

  if (booking.status === 'cancelled') {
    return res.status(400).json({ error: 'Booking is already cancelled.' });
  }

  const event = db.prepare('SELECT * FROM events WHERE id = ?').get(booking.event_id);
  if (event && new Date(event.date_time) <= new Date()) {
    return res.status(400).json({ error: 'Cannot cancel booking after the event has started.' });
  }

  const cancelTx = db.transaction(() => {
    db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?").run(booking.id);
    db.prepare('UPDATE events SET seats_available = seats_available + ? WHERE id = ?').run(
      booking.tickets,
      booking.event_id
    );
  });

  cancelTx();

  const updated = db.prepare('SELECT * FROM bookings WHERE id = ?').get(booking.id);
  return res.status(200).json(updated);
});

module.exports = router;
