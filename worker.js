require('dotenv').config();
const amqp = require('amqplib');
const db = require('./db');

const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://localhost';
const QUEUE_NAME = 'ticket_queue';

// Simulation Configuration
const DELAY_MS = process.env.WORKER_DELAY || 3000;
const FAILURE_RATE = process.env.WORKER_FAILURE_RATE || 0.2; // 20% chance of failure

async function processTicket(ticketId) {
  try {
    // Wait to simulate long-running work
    if (DELAY_MS > 0) {
      console.log(`[Worker] Simulating delay of ${DELAY_MS}ms for ticket #${ticketId}`);
      await new Promise(resolve => setTimeout(resolve, DELAY_MS));
    }

    // Attempt to process
    if (Math.random() < FAILURE_RATE) {
      throw new Error('Random simulated failure occurred');
    }

    // Success
    await db.query(
      "UPDATE tickets SET status = 'completed', updated_at = CURRENT_TIMESTAMP WHERE id = $1",
      [ticketId]
    );
    console.log(`[Worker] Ticket #${ticketId} processed successfully.`);
    return true; // Used to ACK message
  } catch (error) {
    console.error(`[Worker] Ticket #${ticketId} processing failed:`, error.message);
    // Failure
    await db.query(
      "UPDATE tickets SET status = 'failed', error_message = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2",
      [error.message, ticketId]
    );
    return false; // Decide later if we ACK or NACK
  }
}

async function startWorker() {
  await db.initializeDatabase();

  let connection;
  try {
    connection = await amqp.connect(RABBITMQ_URL);
  } catch (err) {
    console.error(`[Worker] Failed to connect to RabbitMQ at ${RABBITMQ_URL}`);
    process.exit(1);
  }
  
  const channel = await connection.createChannel();
  await channel.assertQueue(QUEUE_NAME, { durable: true });
  
  // The worker should process one message at a time
  channel.prefetch(1);

  console.log('[Worker] Waiting for messages in %s. To exit press CTRL+C', QUEUE_NAME);

  channel.consume(QUEUE_NAME, async (msg) => {
    if (msg !== null) {
      const content = JSON.parse(msg.content.toString());
      console.log(`[Worker] Received message for ticket #${content.ticketId}`);

      // 1. Update status to 'processing'
      await db.query(
        "UPDATE tickets SET status = 'processing', updated_at = CURRENT_TIMESTAMP WHERE id = $1",
        [content.ticketId]
      );

      // Process it
      const success = await processTicket(content.ticketId);

      // Ack the message. We ack even if it fails because we recorded the failure in the database,
      // and we don't want it to randomly retry forever in this basic setup unless told otherwise.
      // If we wanted to retry, we could channel.nack(msg, false, true);
      channel.ack(msg);
      
    }
  }, {
    // automatic acknowledgment is disabled
    noAck: false
  });
}

startWorker().catch(err => {
  console.error('[Worker] Fatal error:', err);
  process.exit(1);
});
