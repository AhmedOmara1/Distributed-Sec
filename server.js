const express = require('express');
const amqp = require('amqplib');
const db = require('./db');

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;
const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://localhost';
const QUEUE_NAME = 'ticket_queue';

let channel;

async function setupRabbitMQ() {
  try {
    const connection = await amqp.connect(RABBITMQ_URL);
    channel = await connection.createChannel();
    await channel.assertQueue(QUEUE_NAME, { durable: true });
    console.log('Connected to RabbitMQ');
  } catch (error) {
    console.error('Error connecting to RabbitMQ:', error);
    // Exit if RabbitMQ is not available initially to avoid silent failures in this demo
    // Alternatively, implement retry logic
  }
}

app.post('/tickets', async (req, res) => {
  const { requester_name, requester_email, title, description, category, priority, assigned_team } = req.body;

  // 1. Validate request
  if (!requester_name || !requester_email || !title || !description) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  try {
    // 2. Store ticket in database
    // 3. Set ticket status to queued (handled by default value in DB schema)
    const query = `
      INSERT INTO tickets (requester_name, requester_email, title, description, category, priority, assigned_team)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `;
    const values = [requester_name, requester_email, title, description, category, priority, assigned_team];
    const result = await db.query(query, values);
    const newTicket = result.rows[0];

    // 4. Send message to RabbitMQ
    if (channel) {
      const message = JSON.stringify({ ticketId: newTicket.id });
      channel.sendToQueue(QUEUE_NAME, Buffer.from(message), { persistent: true });
      console.log(`[Producer] Ticket #${newTicket.id} enqueued`);
    } else {
      console.warn('[Producer] RabbitMQ channel not ready, message not queued!');
    }

    // 5. Return response immediately
    res.status(201).json({
      message: 'Ticket submitted successfully',
      ticket: newTicket,
    });
  } catch (error) {
    console.error('Error creating ticket:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

async function startServer() {
  await db.initializeDatabase();
  await setupRabbitMQ();
  
  app.listen(PORT, () => {
    console.log(`Ticket API running on http://localhost:${PORT}`);
  });
}

startServer();
