# Distributed Support Ticket Platform - Setup Guide

This project demonstrates a distributed support ticket processing platform using RabbitMQ, PostgreSQL, Express, and Node.js.

## Prerequisites

To run this project on a new PC, you **must** have the following installed:
1. **[Node.js](https://nodejs.org/)** (v18 or higher recommended)
2. **[Docker Desktop](https://www.docker.com/products/docker-desktop/)** (Must be installed and **Running**)
3. **Git** (optional, but helpful for cloning the code)

## Step 1: Clone or Copy the Code

Copy the entire project folder to the new PC. The folder should contain:
- `server.js` (The API Producer)
- `worker.js` (The Consumer Service)
- `db.js` (Database connection logic)
- `docker-compose.yml` (Infrastructure setup)
- `.env` (Environment variables)
- `package.json` & `package-lock.json` (Node.js dependencies)

## Step 2: Install Node Dependencies

Open a terminal (Command Prompt, PowerShell, or Git Bash) inside the project folder and run:

```bash
npm install
```

## Step 3: Start the Databases (PostgreSQL & RabbitMQ)

Ensure **Docker Desktop is open and running**. Then, in the same terminal, start the background infrastructure:

```bash
docker compose up -d
```
*(Note: It may take a couple of minutes the first time as it downloads the database images).*

## Step 4: Run the Demonstration Scenarios

You will need **two separate terminal windows** open side-by-side to see the Producer (API) and Consumer (Worker) interact.

### 📝 Scenario 1: Normal Processing
1. In Terminal 1, start the API server:
   ```bash
   node server.js
   ```
2. In Terminal 2, start the worker:
   ```bash
   node worker.js
   ```
3. Use a tool like **Postman** or **PowerShell** to submit a test ticket to the API (`http://localhost:3000/tickets`):
   **PowerShell Example:**
   ```powershell
   Invoke-RestMethod -Uri "http://localhost:3000/tickets" -Method Post -ContentType "application/json" -Body '{"requester_name":"Test User","requester_email":"test@example.com","title":"Test Issue","description":"Description","category":"technical"}'
   ```
4. Watch Terminal 2 to see the worker pick up and process the ticket!

---

### 🛑 Scenario 2: Worker Unavailable
1. Stop the worker in Terminal 2 by pressing `CTRL+C`.
2. Submit 2-3 new tickets using the PowerShell command from Scenario 1.
3. Notice that the tickets stay in a "queued" state and are not processed.
4. Restart the worker (`node worker.js`) in Terminal 2 and watch it instantly drain the accumulated backlog from RabbitMQ!

---

### 🐢 Scenario 3: Slow Worker
1. Keep both the Server and Worker running.
2. The worker is hardcoded to simulate a 3-second delay per ticket.
3. Open a 3rd Terminal and submit 10 tickets rapidly:
   **PowerShell Example:**
   ```powershell
   for ($i=1; $i -le 10; $i++) { $body = @{ requester_name="User $i"; requester_email="test@test.com"; title="Issue $i"; description="Test"; category="technical" } | ConvertTo-Json; Invoke-RestMethod -Uri "http://localhost:3000/tickets" -Method Post -ContentType "application/json" -Body $body | Out-Null; Write-Host "Submitted Ticket $i" }
   ```
4. Watch Terminal 2 process them one by one, keeping them safely buffered in RabbitMQ while it catches up.

---

### 💥 Scenario 4: Failure Handling
The worker script (`worker.js`) has a built-in 20% simulated failure rate.
1. Submit multiple tickets.
2. Watch Terminal 2 until you see an error: `Ticket #X processing failed: Random simulated failure occurred`.
3. The worker handles this gracefully and marks the ticket as `failed` in the PostgreSQL database.

## Troubleshooting

- **Database Connection Error (`28P01` / Password Auth Failed)**: This means your PC might already have PostgreSQL running on port 5432. We mapped the Docker port to `5433` in `docker-compose.yml` and `.env` to avoid this. If it still fails, run `docker compose down -v` and then `docker compose up -d` to recreate the fresh database.
- **Docker Desktop**: If `docker compose` says "error during connect" or "file specified", make sure Docker Desktop is launched and the whale icon is in your system tray.
