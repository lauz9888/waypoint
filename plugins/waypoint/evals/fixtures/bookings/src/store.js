'use strict';

/** In-memory store for classes and bookings. Production wires the same interface to the database. */
function createStore({ classes = [] } = {}) {
  const classMap = new Map(classes.map((c) => [c.id, { ...c }]));
  const bookings = new Map();
  let nextId = 1;

  return {
    getClass(id) {
      return classMap.get(id) || null;
    },
    activeBookingCount(classId) {
      let n = 0;
      for (const b of bookings.values()) if (b.classId === classId && b.status === 'active') n += 1;
      return n;
    },
    addBooking(fields) {
      const booking = { id: String(nextId++), status: 'active', ...fields };
      bookings.set(booking.id, booking);
      return { ...booking };
    },
    getBooking(id) {
      const b = bookings.get(id);
      return b ? { ...b } : null;
    },
    updateBooking(id, changes) {
      const b = bookings.get(id);
      if (!b) return null;
      Object.assign(b, changes);
      return { ...b };
    },
  };
}

module.exports = { createStore };
