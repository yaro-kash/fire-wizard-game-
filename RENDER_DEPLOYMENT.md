# Deploying to Render

## Quick Deploy

### 1. Create a GitHub Repository
First, push your code to GitHub:
```bash
# Initialize git if not already done
git init
git add .
git commit -m "Initial commit - Wizard Fireball Game"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/wizard-fireball-game.git
git push -u origin main
```

### 2. Deploy on Render

1. Go to [Render.com](https://render.com) and sign up (free account)
2. Click **"New"** → **"Web Service"**
3. Select **"Deploy an existing repository"**
4. Connect your GitHub account and select the `wizard-fireball-game` repository
5. Fill in the settings:
   - **Name**: `wizard-fireball-game` (or your choice)
   - **Environment**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `node server.js`
   - **Instance Type**: Free (sufficient for testing)

6. Click **"Create Web Service"**
7. Wait for deployment to complete (2-3 minutes)

### 3. Play Online
Once deployed, Render gives you a URL like:
```
https://wizard-fireball-game-xxxx.onrender.com
```

Share this link with friends to play together from anywhere in the world!

## Important Notes

- **Free tier limitations**: Render's free tier spins down after 15 minutes of inactivity, so the server may take a few seconds to start
- **Custom domain**: You can add a custom domain in Render's dashboard (requires DNS configuration)
- **Scaling**: For more players, upgrade to a paid plan

## Environment Variables

The server automatically uses the `PORT` environment variable that Render provides. No additional configuration needed!

## Troubleshooting

- **Connection refused**: Make sure the server is fully deployed (check Render dashboard for status)
- **WebSocket connection fails**: Render supports WebSockets - ensure your browser supports them
- **Game feels slow**: Render free tier has limited CPU; upgrade for better performance

## Next Steps

After deploying:
1. Test with multiple devices/browsers
2. Monitor server logs in Render dashboard
3. Update code and push to GitHub for automatic redeploys
