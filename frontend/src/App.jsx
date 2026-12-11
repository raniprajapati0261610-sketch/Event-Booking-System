import { useState, useEffect } from 'react';
import { apiRequest } from './api';

export default function App() {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('user');
    return saved ? JSON.parse(saved) : null;
  });
  const [authMode, setAuthMode] = useState('login');
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '', role: 'user' });
  const [tab, setTab] = useState('events');
  const [events, setEvents] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [filters, setFilters] = useState({
    name: '',
    venue: '',
    category: '',
    startDate: '',
    endDate: '',
    minPrice: '',
    maxPrice: '',
  });
  const [bookingEvent, setBookingEvent] = useState(null);
  const [ticketCount, setTicketCount] = useState(1);
  const [editingEvent, setEditingEvent] = useState(null);
  const [eventForm, setEventForm] = useState({
    event_code: '',
    name: '',
    venue: '',
    category: 'concert',
    date_time: '',
    ticket_price: '',
    seats_available: '',
  });
  const [message, setMessage] = useState({ type: '', text: '' });

  const showMsg = (type, text) => {
    setMessage({ type, text });
    setTimeout(() => setMessage({ type: '', text: '' }), 4000);
  };

  const fetchEvents = async () => {
    try {
      const data = await apiRequest('/events');
      setEvents(data);
    } catch (err) {
      showMsg('error', err.message);
    }
  };

  const fetchBookings = async () => {
    try {
      const data = await apiRequest('/bookings/me');
      setBookings(data);
    } catch (err) {
      showMsg('error', err.message);
    }
  };

  useEffect(() => {
    if (user) {
      fetchEvents();
      fetchBookings();
    }
  }, [user]);

  const handleAuth = async (e) => {
    e.preventDefault();
    try {
      const endpoint = authMode === 'login' ? '/auth/login' : '/auth/register';
      const body =
        authMode === 'login'
          ? { email: authForm.email, password: authForm.password }
          : authForm;
      const data = await apiRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      setUser(data.user);
      setAuthForm({ name: '', email: '', password: '', role: 'user' });
      showMsg('success', `Welcome, ${data.user.name}!`);
    } catch (err) {
      showMsg('error', err.message);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    setEvents([]);
    setBookings([]);
    setTab('events');
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v) params.append(k, v);
    });
    try {
      const data = await apiRequest(`/events/search?${params.toString()}`);
      setEvents(data);
    } catch (err) {
      showMsg('error', err.message);
    }
  };

  const handleResetFilters = () => {
    setFilters({
      name: '',
      venue: '',
      category: '',
      startDate: '',
      endDate: '',
      minPrice: '',
      maxPrice: '',
    });
    fetchEvents();
  };

  const handleBookTickets = async (e) => {
    e.preventDefault();
    try {
      await apiRequest(`/events/${bookingEvent.id}/book`, {
        method: 'POST',
        body: JSON.stringify({ tickets: Number(ticketCount) }),
      });
      showMsg('success', `Booked ${ticketCount} ticket(s) for ${bookingEvent.name}!`);
      setBookingEvent(null);
      setTicketCount(1);
      fetchEvents();
      fetchBookings();
    } catch (err) {
      showMsg('error', err.message);
    }
  };

  const handleCancelBooking = async (bookingId) => {
    try {
      await apiRequest(`/bookings/${bookingId}/cancel`, { method: 'POST' });
      showMsg('success', 'Booking cancelled and seats restored.');
      fetchEvents();
      fetchBookings();
    } catch (err) {
      showMsg('error', err.message);
    }
  };

  const handleSaveEvent = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...eventForm,
        date_time: new Date(eventForm.date_time).toISOString(),
        ticket_price: Number(eventForm.ticket_price),
        seats_available: Number(eventForm.seats_available),
      };
      if (editingEvent) {
        await apiRequest(`/events/${editingEvent.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        showMsg('success', 'Event updated successfully!');
      } else {
        await apiRequest('/events', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showMsg('success', 'Event created successfully!');
      }
      setEditingEvent(null);
      setEventForm({
        event_code: '',
        name: '',
        venue: '',
        category: 'concert',
        date_time: '',
        ticket_price: '',
        seats_available: '',
      });
      setTab('events');
      fetchEvents();
    } catch (err) {
      showMsg('error', err.message);
    }
  };

  const handleDeleteEvent = async (id) => {
    try {
      await apiRequest(`/events/${id}`, { method: 'DELETE' });
      showMsg('success', 'Event deleted.');
      fetchEvents();
    } catch (err) {
      showMsg('error', err.message);
    }
  };

  const handleAddSeats = async (id) => {
    const input = prompt('How many seats do you want to add?', '20');
    if (!input) return;
    const seats = Number(input);
    try {
      await apiRequest(`/events/${id}/add-seats`, {
        method: 'POST',
        body: JSON.stringify({ seats }),
      });
      showMsg('success', `Added ${seats} seats!`);
      fetchEvents();
    } catch (err) {
      showMsg('error', err.message);
    }
  };

  const startEditEvent = (ev) => {
    setEditingEvent(ev);
    const localDt = new Date(ev.date_time).toISOString().slice(0, 16);
    setEventForm({
      event_code: ev.event_code,
      name: ev.name,
      venue: ev.venue,
      category: ev.category,
      date_time: localDt,
      ticket_price: ev.ticket_price,
      seats_available: ev.seats_available,
    });
    setTab('admin');
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-lg p-8 w-full max-w-md">
          <h1 className="text-2xl font-bold text-slate-800 text-center mb-2">EventPass</h1>
          <p className="text-sm text-slate-500 text-center mb-6">
            {authMode === 'login' ? 'Sign in to book tickets' : 'Create a new account'}
          </p>

          {message.text && (
            <div
              className={`mb-4 p-3 rounded-lg text-sm ${
                message.type === 'error'
                  ? 'bg-red-50 text-red-700 border border-red-200'
                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              }`}
            >
              {message.text}
            </div>
          )}

          <form onSubmit={handleAuth} className="space-y-4">
            {authMode === 'register' && (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={authForm.name}
                  onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="Rani Prajapati"
                />
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
              <input
                type="email"
                required
                value={authForm.email}
                onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="you@example.com"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
              <input
                type="password"
                required
                value={authForm.password}
                onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="••••••••"
              />
            </div>
            {authMode === 'register' && (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Role</label>
                <select
                  value={authForm.role}
                  onChange={(e) => setAuthForm({ ...authForm, role: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="user">User</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
            )}
            <button
              type="submit"
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-2.5 rounded-lg transition cursor-pointer"
            >
              {authMode === 'login' ? 'Login' : 'Register'}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-slate-600">
            {authMode === 'login' ? "Don't have an account? " : 'Already have an account? '}
            <button
              type="button"
              onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}
              className="text-indigo-600 font-medium hover:underline cursor-pointer"
            >
              {authMode === 'login' ? 'Register' : 'Login'}
            </button>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      {/* Navbar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <span className="text-xl font-bold text-indigo-600">EventPass</span>
            <nav className="flex gap-2">
              <button
                onClick={() => setTab('events')}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium cursor-pointer ${
                  tab === 'events' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Upcoming Events
              </button>
              <button
                onClick={() => setTab('bookings')}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium cursor-pointer ${
                  tab === 'bookings' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                My Bookings
              </button>
              {user.role === 'admin' && (
                <button
                  onClick={() => {
                    setEditingEvent(null);
                    setTab('admin');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium cursor-pointer ${
                    tab === 'admin' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Admin Panel
                </button>
              )}
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-slate-600">
              {user.name}{' '}
              <span className="ml-1 px-2 py-0.5 text-xs rounded-full bg-slate-200 uppercase font-semibold">
                {user.role}
              </span>
            </span>
            <button
              onClick={handleLogout}
              className="px-3 py-1.5 text-sm bg-slate-100 hover:bg-slate-200 rounded-lg font-medium cursor-pointer"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6">
        {message.text && (
          <div
            className={`mb-5 p-3.5 rounded-xl text-sm font-medium ${
              message.type === 'error'
                ? 'bg-red-50 text-red-700 border border-red-200'
                : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
            }`}
          >
            {message.text}
          </div>
        )}

        {/* EVENTS TAB */}
        {tab === 'events' && (
          <div className="space-y-6">
            <form
              onSubmit={handleSearch}
              className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
            >
              <input
                type="text"
                placeholder="Search event name..."
                value={filters.name}
                onChange={(e) => setFilters({ ...filters, name: e.target.value })}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
              <input
                type="text"
                placeholder="Venue..."
                value={filters.venue}
                onChange={(e) => setFilters({ ...filters, venue: e.target.value })}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
              <select
                value={filters.category}
                onChange={(e) => setFilters({ ...filters, category: e.target.value })}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value="">All Categories</option>
                <option value="concert">Concert</option>
                <option value="conference">Conference</option>
                <option value="sports">Sports</option>
                <option value="theatre">Theatre</option>
              </select>
              <div className="flex gap-2">
                <input
                  type="number"
                  placeholder="Min ₹"
                  value={filters.minPrice}
                  onChange={(e) => setFilters({ ...filters, minPrice: e.target.value })}
                  className="w-1/2 px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
                <input
                  type="number"
                  placeholder="Max ₹"
                  value={filters.maxPrice}
                  onChange={(e) => setFilters({ ...filters, maxPrice: e.target.value })}
                  className="w-1/2 px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <input
                type="date"
                value={filters.startDate}
                onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
              <input
                type="date"
                value={filters.endDate}
                onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
              <div className="flex gap-2 sm:col-span-2">
                <button
                  type="submit"
                  className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium py-2 rounded-lg cursor-pointer"
                >
                  Search & Filter
                </button>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium py-2 rounded-lg cursor-pointer"
                >
                  Reset
                </button>
              </div>
            </form>

            {events.length === 0 ? (
              <div className="bg-white p-10 rounded-xl text-center text-slate-500 border border-slate-200">
                No upcoming events found.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {events.map((ev) => {
                  const isPast = new Date(ev.date_time) <= new Date();
                  const isSoldOut = ev.seats_available <= 0;
                  return (
                    <div
                      key={ev.id}
                      className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-xs font-mono px-2 py-0.5 bg-slate-100 text-slate-600 rounded">
                            {ev.event_code}
                          </span>
                          <span className="text-xs font-semibold px-2.5 py-0.5 bg-indigo-50 text-indigo-700 rounded-full capitalize">
                            {ev.category}
                          </span>
                        </div>
                        <h3 className="text-lg font-bold text-slate-800">{ev.name}</h3>
                        <p className="text-sm text-slate-500 mt-1">{ev.venue}</p>
                        <p className="text-sm text-slate-600 mt-2">
                          {new Date(ev.date_time).toLocaleString()}
                        </p>
                      </div>

                      <div className="mt-4 pt-4 border-t border-slate-100">
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-lg font-bold text-slate-900">₹{ev.ticket_price}</span>
                          <span
                            className={`text-xs font-medium px-2 py-1 rounded ${
                              isSoldOut ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {isSoldOut ? 'Sold Out' : `${ev.seats_available} seats left`}
                          </span>
                        </div>

                        <button
                          disabled={isSoldOut || isPast}
                          onClick={() => {
                            setBookingEvent(ev);
                            setTicketCount(1);
                          }}
                          className="w-full py-2 rounded-lg text-sm font-medium bg-indigo-600 hover:bg-indigo-700 text-white disabled:bg-slate-300 disabled:cursor-not-allowed cursor-pointer"
                        >
                          {isPast ? 'Event Started' : isSoldOut ? 'Sold Out' : 'Book'}
                        </button>

                        {user.role === 'admin' && (
                          <div className="flex gap-2 mt-2">
                            <button
                              onClick={() => handleAddSeats(ev.id)}
                              className="flex-1 py-1.5 text-xs bg-amber-50 hover:bg-amber-100 text-amber-800 rounded-lg font-medium cursor-pointer"
                            >
                              + Seats
                            </button>
                            <button
                              onClick={() => startEditEvent(ev)}
                              className="flex-1 py-1.5 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-medium cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleDeleteEvent(ev.id)}
                              className="flex-1 py-1.5 text-xs bg-red-50 hover:bg-red-100 text-red-700 rounded-lg font-medium cursor-pointer"
                            >
                              Delete
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* MY BOOKINGS TAB */}
        {tab === 'bookings' && (
          <div className="space-y-4">
            <h2 className="text-xl font-bold text-slate-800">My Bookings</h2>
            {bookings.length === 0 ? (
              <div className="bg-white p-10 rounded-xl text-center text-slate-500 border border-slate-200">
                You have no bookings yet.
              </div>
            ) : (
              <div className="space-y-3">
                {bookings.map((b) => {
                  const canCancel =
                    b.status === 'confirmed' && new Date(b.date_time) > new Date();
                  return (
                    <div
                      key={b.id}
                      className="bg-white p-5 rounded-xl shadow-sm border border-slate-200 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-800">{b.event_name}</span>
                          <span className="text-xs font-mono px-2 py-0.5 bg-slate-100 rounded">
                            {b.event_code}
                          </span>
                          <span
                            className={`text-xs font-semibold px-2 py-0.5 rounded-full capitalize ${
                              b.status === 'confirmed'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-red-50 text-red-700'
                            }`}
                          >
                            {b.status}
                          </span>
                        </div>
                        <p className="text-sm text-slate-500 mt-1">
                          {b.venue} • {new Date(b.date_time).toLocaleString()}
                        </p>
                        <p className="text-sm text-slate-700 mt-1">
                          Tickets: <strong>{b.tickets}</strong> • Total Price:{' '}
                          <strong>₹{b.total_price}</strong>
                        </p>
                      </div>
                      {canCancel && (
                        <button
                          onClick={() => handleCancelBooking(b.id)}
                          className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-medium rounded-lg cursor-pointer"
                        >
                          Cancel Booking
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ADMIN TAB */}
        {tab === 'admin' && user.role === 'admin' && (
          <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 max-w-2xl">
            <h2 className="text-xl font-bold text-slate-800 mb-4">
              {editingEvent ? 'Update Event' : 'Create New Event'}
            </h2>
            <form onSubmit={handleSaveEvent} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Event Code</label>
                <input
                  type="text"
                  required
                  placeholder="EVT-101"
                  value={eventForm.event_code}
                  onChange={(e) => setEventForm({ ...eventForm, event_code: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Event Name</label>
                <input
                  type="text"
                  required
                  placeholder="Live Rock Concert"
                  value={eventForm.name}
                  onChange={(e) => setEventForm({ ...eventForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Venue</label>
                <input
                  type="text"
                  required
                  placeholder="Mumbai Arena"
                  value={eventForm.venue}
                  onChange={(e) => setEventForm({ ...eventForm, venue: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Category</label>
                <select
                  value={eventForm.category}
                  onChange={(e) => setEventForm({ ...eventForm, category: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  <option value="concert">Concert</option>
                  <option value="conference">Conference</option>
                  <option value="sports">Sports</option>
                  <option value="theatre">Theatre</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Date & Time</label>
                <input
                  type="datetime-local"
                  required
                  value={eventForm.date_time}
                  onChange={(e) => setEventForm({ ...eventForm, date_time: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Ticket Price (₹)</label>
                <input
                  type="number"
                  min="0"
                  required
                  value={eventForm.ticket_price}
                  onChange={(e) => setEventForm({ ...eventForm, ticket_price: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Seats Available</label>
                <input
                  type="number"
                  min="0"
                  required
                  value={eventForm.seats_available}
                  onChange={(e) => setEventForm({ ...eventForm, seats_available: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="sm:col-span-2 flex gap-3 pt-2">
                <button
                  type="submit"
                  className="px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg cursor-pointer"
                >
                  {editingEvent ? 'Update Event' : 'Create Event'}
                </button>
                {editingEvent && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingEvent(null);
                      setEventForm({
                        event_code: '',
                        name: '',
                        venue: '',
                        category: 'concert',
                        date_time: '',
                        ticket_price: '',
                        seats_available: '',
                      });
                    }}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium rounded-lg cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
            </form>
          </div>
        )}
      </main>

      {/* BOOKING MODAL */}
      {bookingEvent && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-xl">
            <h3 className="text-lg font-bold text-slate-800">{bookingEvent.name}</h3>
            <p className="text-sm text-slate-500 mb-4">
              Available seats: {bookingEvent.seats_available} • ₹{bookingEvent.ticket_price}/ticket
            </p>
            <form onSubmit={handleBookTickets} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Number of Tickets
                </label>
                <input
                  type="number"
                  min="1"
                  max={bookingEvent.seats_available}
                  required
                  value={ticketCount}
                  onChange={(e) => setTicketCount(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <p className="text-sm font-semibold text-slate-800">
                Total: ₹{Number(ticketCount || 0) * bookingEvent.ticket_price}
              </p>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white py-2 rounded-lg text-sm font-medium cursor-pointer"
                >
                  Confirm Booking
                </button>
                <button
                  type="button"
                  onClick={() => setBookingEvent(null)}
                  className="px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 py-2 rounded-lg text-sm font-medium cursor-pointer"
                >
                  Close
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
