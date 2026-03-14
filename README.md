# Distributed Support Ticket Platform

Welcome to the Distributed Support Ticket Platform! This project shows how large systems handle tasks in the background using message queues instead of doing everything at once.

## What You Need to Run This
Before starting, make sure your computer has:
1. **Node.js**: The program that runs the code.
2. **Docker Desktop**: The program that runs our databases (PostgreSQL and RabbitMQ). Make sure Docker is open and running!

---

## 🚀 How to Start the System

### Step 1: Install the Code Packages
Open a terminal in this folder and type:
```bash
npm install
```

### Step 2: Start the Databases
In the same terminal, start the background databases (PostgreSQL and RabbitMQ) by typing:
```bash
docker compose up -d
```
*(If it's your first time, wait a minute for it to finish downloading).*

### Step 3: Open Two Terminals
You need two different terminal windows open side-by-side:
- **Terminal 1 (The API Server)**: Type `node server.js`
- **Terminal 2 (The Background Worker)**: Type `node worker.js`

You are now ready to demonstrate the 4 scenarios!

---

## 🎬 Demonstration Guide for the Instructor

Here are the 4 scenarios your instructor asked for, and exactly how to show them. Keep both Terminal 1 and Terminal 2 visible.

### Scenario 1: Normal Processing
**The Goal:** Show a single ticket being created and processed instantly.
1. Open a **3rd Terminal** (PowerShell).
2. Copy and paste this command to submit a ticket:
   ```powershell
   Invoke-RestMethod -Uri "http://localhost:3000/tickets" -Method Post -ContentType "application/json" -Body '{"requester_name":"Ali Hassan","requester_email":"ali@example.com","title":"Login Issue","description":"Cannot access portal","category":"technical"}'
   ```
3. Look at **Terminal 2**. You will see the worker instantly pick up "Ticket 1", wait 3 seconds, and say "processed successfully". 

### Scenario 2: Worker Unavailable
**The Goal:** Show that if the worker breaks or goes offline, we don't lose the tickets. They stay safely in the queue until the worker comes back.
1. In **Terminal 2**, press `CTRL+C` to kill the background worker. 
2. In your 3rd Terminal, paste the ticket submission command from Scenario 1 a few times to create 3 new tickets.
3. Look! The API is still accepting tickets, but no workers are processing them. They are sitting in the RabbitMQ queue.
4. **Restart the worker** by typing `node worker.js` in Terminal 2 again. 
5. Watch the worker instantly grab all 3 waiting tickets and start processing them!

### Scenario 3: Slow Worker
**The Goal:** Show that a massive spike in tickets won't break the system, the queue will just grow and the worker will catch up.
1. Leave the worker running in Terminal 2. 
2. We are going to submit 10 tickets extremely fast (10 tickets in 1 second). Run this code in your 3rd Terminal:
   ```powershell
   for ($i=1; $i -le 10; $i++) { $body = @{ requester_name="User $i"; requester_email="test@test.com"; title="Issue $i"; description="Test"; category="technical" } | ConvertTo-Json; Invoke-RestMethod -Uri "http://localhost:3000/tickets" -Method Post -ContentType "application/json" -Body $body | Out-Null; Write-Host "Submitted Ticket $i" }
   ```
3. Watch **Terminal 2**. Because the worker takes 3 seconds per ticket, it can't keep up. But the system doesn't crash! It just adds them to the queue and processes them slowly one by one.

### Scenario 4: Failure Handling
**The Goal:** Real systems have random errors. We simulate a 20% random error rate to show what happens when a ticket fails.
1. By the time the 10 tickets from Scenario 3 finish, you will likely see a red error in Terminal 2 saying: `Random simulated failure occurred`.
2. To prove the system recorded this failure gracefully, run this database check in your 3rd Terminal:
   ```powershell
   docker exec dist-postgres-1 psql -U user -d tickets_db -c "SELECT id, requester_name, status, error_message FROM tickets ORDER BY id;"
   ```
3. Point out to your instructor that the successful tickets say `completed`, but the failed tickets say `failed` and have safely recorded the error message!
