'use strict';

/** In-memory store of shifts, volunteers and sign-ups. Production passes the same interface over the food bank's database. */
function createStore({ shifts = [], volunteers = [] } = {}) {
  const shiftMap = new Map(shifts.map((s) => [s.id, { ...s }]));
  const volunteerMap = new Map(volunteers.map((v) => [v.id, { ...v }]));
  let signUps = []; // in sign-up order

  return {
    getShift: (id) => (shiftMap.has(id) ? { ...shiftMap.get(id) } : null),
    getVolunteer: (id) => (volunteerMap.has(id) ? { ...volunteerMap.get(id) } : null),
    signUpsFor: (shiftId) => signUps.filter((x) => x.shiftId === shiftId).map((x) => ({ ...x })),
    signUpsBy: (volunteerId) => signUps.filter((x) => x.volunteerId === volunteerId).map((x) => ({ ...x })),
    addSignUp(signUp) {
      signUps.push({ ...signUp });
      return { ...signUp };
    },
    removeSignUp(shiftId, volunteerId) {
      const removed = signUps.find((x) => x.shiftId === shiftId && x.volunteerId === volunteerId);
      signUps = signUps.filter((x) => x !== removed);
      return { ...removed };
    },
  };
}

module.exports = { createStore };
