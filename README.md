# Wizard Fireball Game - Online Multiplayer Setup

## Installation & Running Locally

1. **Install Node.js** from https://nodejs.org (if you don't have it already)

2. **Install Dependencies**
   Open PowerShell in the game directory and run:
   ```powershell
   npm install
   ```

3. **Start the Server**
   ```powershell
   npm start
   ```
   
   You should see: `Wizard Fireball Server running on http://localhost:8080`

4. **Access the Game**
   - Locally: Open http://localhost:8080 in your browser
   - From another computer on your network: Use your computer's IP address
     - Find your IP: Run `ipconfig` in PowerShell, look for "IPv4 Address" (usually 192.168.x.x)
     - Other players access: http://YOUR_IP:8080

## Playing Online

### Local Network (Same WiFi)
1. Start the server on one computer
2. Other players connect using the server computer's IP address + port 8080

### Over the Internet
To allow players from anywhere to connect, you need to:
1. **Port Forward** - Set up port forwarding on your router to forward port 8080 to your computer
2. **Get Your Public IP** - Visit https://whatismyipaddress.com
3. **Share the Connection** - Give players your public IP: `http://YOUR_PUBLIC_IP:8080`

**Note:** For production deployment, consider using:
- Cloud hosting (Heroku, Railway, Replit)
- Hosting services (AWS, DigitalOcean, Render)
- A proper domain name with HTTPS

## Controls
- **Player 1:** Arrow Keys to move, Arrow Up to jump, Space to shoot
- **Player 2:** A/D to move, W to jump, F to shoot
- **Restart:** R key after game over

## Architecture
- **server.js** - Node.js WebSocket server that manages game state
- **script-client.js** - Client-side game code that connects to the server
- **index.html** - HTML page
- **style.css** - Styles

The server handles all game logic and broadcasts state to connected clients 60 times per second.
