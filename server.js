const express = require('express');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(__dirname));

const db = {
  hubs: [
    {
      id: 1,
      name: 'Origen Roasters',
      location: 'Miraflores',
      time: '9:00 AM - 12:00 PM',
      price: 35,
      slots: 15,
      booked: 12,
      date: 'Mañana, 15 de Mayo',
      img: 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&q=80&w=600&h=400'
    },
    {
      id: 2,
      name: 'Puku Puku',
      location: 'Barranco',
      time: '9:00 AM - 12:00 PM',
      price: 30,
      slots: 15,
      booked: 14,
      date: 'Jueves, 16 de Mayo',
      img: 'https://images.unsplash.com/photo-1497935586351-b67a49e012bf?auto=format&fit=crop&q=80&w=600&h=400'
    },
    {
      id: 3,
      name: 'The Coffee Road',
      location: 'San Isidro',
      time: '9:00 AM - 12:00 PM',
      price: 35,
      slots: 15,
      booked: 5,
      date: 'Viernes, 17 de Mayo',
      img: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&q=80&w=600&h=400'
    }
  ],
  attendees: [
    { id: 101, name: 'Carlos Mendoza', role: 'Frontend Developer', interests: ['React', 'JavaScript', 'Startups'] },
    { id: 102, name: 'Lucía Santos', role: 'UX/UI Designer', interests: ['Figma', 'Investigación', 'Startups'] },
    { id: 103, name: 'Martín Torres', role: 'Growth Hacker', interests: ['Marketing', 'SEO', 'Datos'] },
    { id: 104, name: 'Andrea Ruiz', role: 'Product Manager', interests: ['Agile', 'Estrategia', 'React'] }
  ],
  users: [],
  bookings: [],
  feedback: [],
  connections: [],
  messages: [],
  savedContacts: []
};

let nextUserId = 1;
let nextBookingId = 1;
let nextConnectionId = 1;
let nextMessageId = 1;
let nextSavedContactId = 1;

function findPersonById(personId) {
  return db.users.find((u) => u.id === personId) || db.attendees.find((a) => a.id === personId) || null;
}

function buildConnectionView(connection, currentUserId) {
  const isRequester = connection.requesterId === currentUserId;
  const otherPersonId = isRequester ? connection.receiverId : connection.requesterId;
  const otherPerson = findPersonById(otherPersonId);

  return {
    id: connection.id,
    hubId: connection.hubId,
    status: connection.status,
    createdAt: connection.createdAt,
    initialMessage: connection.initialMessage,
    requesterId: connection.requesterId,
    receiverId: connection.receiverId,
    isRequester,
    otherPerson: otherPerson
      ? {
          id: otherPerson.id,
          name: otherPerson.name,
          role: otherPerson.role,
          interests: otherPerson.interests
        }
      : null
  };
}

app.get('/api/hubs', (req, res) => {
  res.json(db.hubs);
});

app.get('/api/hubs/:id/attendees', (req, res) => {
  const hubId = Number(req.params.id);
  const hub = db.hubs.find((h) => h.id === hubId);

  if (!hub) {
    return res.status(404).json({ error: 'Hub no encontrado' });
  }

  const bookingUserIds = db.bookings
    .filter((b) => b.hubId === hubId)
    .map((b) => b.userId);

  const bookingUsers = db.users
    .filter((u) => bookingUserIds.includes(u.id))
    .map((u) => ({ id: u.id, name: u.name, role: u.role, interests: u.interests }));

  return res.json([...bookingUsers, ...db.attendees]);
});

app.post('/api/auth/register', (req, res) => {
  const { name, role, interests } = req.body;

  if (!name || !role || !Array.isArray(interests)) {
    return res.status(400).json({ error: 'Datos de perfil invalidos' });
  }

  const user = {
    id: nextUserId++,
    name,
    role,
    interests: interests.filter(Boolean)
  };

  db.users.push(user);
  return res.status(201).json(user);
});

app.post('/api/bookings', (req, res) => {
  const { userId, hubId } = req.body;

  const user = db.users.find((u) => u.id === userId);
  const hub = db.hubs.find((h) => h.id === hubId);

  if (!user || !hub) {
    return res.status(404).json({ error: 'Usuario o hub no encontrado' });
  }

  const alreadyBooked = db.bookings.some((b) => b.userId === userId && b.hubId === hubId);
  if (alreadyBooked) {
    return res.status(409).json({ error: 'Ya tienes una reserva en este hub' });
  }

  if (hub.booked >= hub.slots) {
    return res.status(409).json({ error: 'No hay cupos disponibles' });
  }

  hub.booked += 1;
  const booking = {
    id: nextBookingId++,
    userId,
    hubId,
    status: 'booked'
  };

  db.bookings.push(booking);
  return res.status(201).json(booking);
});

app.get('/api/users/:id/bookings', (req, res) => {
  const userId = Number(req.params.id);

  const user = db.users.find((u) => u.id === userId);
  if (!user) {
    return res.status(404).json({ error: 'Usuario no encontrado' });
  }

  const bookings = db.bookings.filter((b) => b.userId === userId);
  return res.json(bookings);
});

app.post('/api/checkins', (req, res) => {
  const { userId, hubId } = req.body;

  const booking = db.bookings.find((b) => b.userId === userId && b.hubId === hubId);
  if (!booking) {
    return res.status(404).json({ error: 'Reserva no encontrada' });
  }

  booking.status = 'checked_in';
  return res.json(booking);
});

app.post('/api/checkout', (req, res) => {
  const { userId, hubId } = req.body;

  const booking = db.bookings.find((b) => b.userId === userId && b.hubId === hubId);
  if (!booking) {
    return res.status(404).json({ error: 'Reserva no encontrada' });
  }

  booking.status = 'completed';
  return res.json(booking);
});

app.post('/api/feedback', (req, res) => {
  const { userId, hubId, rating, text } = req.body;

  if (!userId || !hubId || !rating) {
    return res.status(400).json({ error: 'Feedback incompleto' });
  }

  const item = {
    userId,
    hubId,
    rating,
    text: text || '',
    createdAt: new Date().toISOString()
  };

  db.feedback.push(item);
  return res.status(201).json(item);
});

app.post('/api/connections/request', (req, res) => {
  const { userId, targetUserId, hubId, message } = req.body;

  const requester = findPersonById(userId);
  const receiver = findPersonById(targetUserId);
  const hub = db.hubs.find((h) => h.id === hubId);

  if (!requester || !receiver || !hub) {
    return res.status(404).json({ error: 'Datos de conexion invalidos' });
  }

  if (userId === targetUserId) {
    return res.status(400).json({ error: 'No puedes conectarte contigo mismo' });
  }

  const existing = db.connections.find(
    (c) =>
      c.hubId === hubId &&
      ((c.requesterId === userId && c.receiverId === targetUserId) ||
        (c.requesterId === targetUserId && c.receiverId === userId)) &&
      c.status !== 'rejected'
  );

  if (existing) {
    return res.status(200).json(existing);
  }

  const connection = {
    id: nextConnectionId++,
    hubId,
    requesterId: userId,
    receiverId: targetUserId,
    status: 'pending',
    initialMessage: message || '',
    createdAt: new Date().toISOString()
  };

  db.connections.push(connection);
  return res.status(201).json(connection);
});

app.post('/api/connections/:id/respond', (req, res) => {
  const connectionId = Number(req.params.id);
  const { userId, action } = req.body;
  const connection = db.connections.find((c) => c.id === connectionId);

  if (!connection) {
    return res.status(404).json({ error: 'Conexion no encontrada' });
  }

  if (connection.receiverId !== userId) {
    return res.status(403).json({ error: 'No autorizado para responder esta conexion' });
  }

  if (!['accept', 'reject'].includes(action)) {
    return res.status(400).json({ error: 'Accion invalida' });
  }

  connection.status = action === 'accept' ? 'accepted' : 'rejected';
  connection.respondedAt = new Date().toISOString();
  return res.json(connection);
});

app.get('/api/connections/today', (req, res) => {
  const userId = Number(req.query.userId);
  const hubId = req.query.hubId ? Number(req.query.hubId) : null;

  if (!userId) {
    return res.status(400).json({ error: 'userId es requerido' });
  }

  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const todayConnections = db.connections.filter((c) => {
    const inHub = hubId ? c.hubId === hubId : true;
    const belongsToUser = c.requesterId === userId || c.receiverId === userId;
    const isToday = new Date(c.createdAt) >= startOfDay;
    return inHub && belongsToUser && isToday;
  });

  return res.json(todayConnections.map((c) => buildConnectionView(c, userId)));
});

app.get('/api/connections/:id/messages', (req, res) => {
  const connectionId = Number(req.params.id);
  const userId = Number(req.query.userId);
  const connection = db.connections.find((c) => c.id === connectionId);

  if (!connection) {
    return res.status(404).json({ error: 'Conexion no encontrada' });
  }

  const isMember = connection.requesterId === userId || connection.receiverId === userId;
  if (!isMember) {
    return res.status(403).json({ error: 'No autorizado para ver mensajes' });
  }

  const messages = db.messages
    .filter((m) => m.connectionId === connectionId)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

  return res.json(messages);
});

app.post('/api/connections/:id/messages', (req, res) => {
  const connectionId = Number(req.params.id);
  const { userId, text } = req.body;
  const connection = db.connections.find((c) => c.id === connectionId);

  if (!connection) {
    return res.status(404).json({ error: 'Conexion no encontrada' });
  }

  if (connection.status !== 'accepted') {
    return res.status(409).json({ error: 'Solo puedes enviar mensajes en conexiones aceptadas' });
  }

  const isMember = connection.requesterId === userId || connection.receiverId === userId;
  if (!isMember) {
    return res.status(403).json({ error: 'No autorizado para enviar mensajes' });
  }

  if (!text || !String(text).trim()) {
    return res.status(400).json({ error: 'El mensaje no puede estar vacio' });
  }

  const message = {
    id: nextMessageId++,
    connectionId,
    senderId: userId,
    text: String(text).trim(),
    createdAt: new Date().toISOString()
  };

  db.messages.push(message);
  return res.status(201).json(message);
});

app.post('/api/contacts/save', (req, res) => {
  const { userId, contactUserId, hubId, note } = req.body;
  const user = findPersonById(userId);
  const contactUser = findPersonById(contactUserId);

  if (!user || !contactUser) {
    return res.status(404).json({ error: 'Usuario o contacto no encontrado' });
  }

  const existing = db.savedContacts.find((c) => c.userId === userId && c.contactUserId === contactUserId && c.hubId === hubId);
  if (existing) {
    return res.status(200).json(existing);
  }

  const saved = {
    id: nextSavedContactId++,
    userId,
    contactUserId,
    hubId,
    note: note || '',
    createdAt: new Date().toISOString()
  };

  db.savedContacts.push(saved);
  return res.status(201).json(saved);
});

app.get('/api/contacts', (req, res) => {
  const userId = Number(req.query.userId);

  if (!userId) {
    return res.status(400).json({ error: 'userId es requerido' });
  }

  const contacts = db.savedContacts
    .filter((c) => c.userId === userId)
    .map((c) => {
      const contactUser = findPersonById(c.contactUserId);
      const hub = db.hubs.find((h) => h.id === c.hubId);
      return {
        ...c,
        contact: contactUser
          ? {
              id: contactUser.id,
              name: contactUser.name,
              role: contactUser.role,
              interests: contactUser.interests
            }
          : null,
        hubName: hub ? hub.name : 'Hub'
      };
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  return res.json(contacts);
});

app.get('/api/metrics/overview', (req, res) => {
  const hubId = req.query.hubId ? Number(req.query.hubId) : null;
  const activeBookings = db.bookings.filter((b) => b.status === 'checked_in' && (hubId ? b.hubId === hubId : true));
  const activeUserIds = [...new Set(activeBookings.map((b) => b.userId))];
  const acceptedConnections = db.connections.filter((c) => c.status === 'accepted' && (hubId ? c.hubId === hubId : true));

  const activeNow = activeUserIds.length;
  const averageConnections = activeNow > 0 ? Number((acceptedConnections.length / activeNow).toFixed(2)) : 0;

  return res.json({
    activeNow,
    averageConnections,
    totalAcceptedConnections: acceptedConnections.length
  });
});

app.listen(PORT, () => {
  console.log(`PopWork backend running on http://localhost:${PORT}`);
});
